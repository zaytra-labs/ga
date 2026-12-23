import { type GAPlatformAdapter } from '../types/platform';
import {
  type AnalyticsClientHooks,
  type AnalyticsStateSnapshot,
  type ConsentState,
  type EventPayload,
  type FlushOptions,
  type GA4Config,
  type GtagCommand,
  type TrackOptions,
} from '../types/common';
import { canTrack } from '../utils/canTrack';
import { DebugChannel } from '../utils/debugChannel';
import { sanitizeParameters, normalizeError } from '../utils/sanitize';
import {
  validateEventName,
  validateMeasurementId,
  validateParameters,
} from '../utils/validation';
import { DEFAULT_BATCH_SIZE, DEFAULT_BATCH_TIMEOUT_MS } from './constants';
import { RetryController } from './RetryController';
import { EventQueue } from './EventQueue';
import {
  type AnalyticsClientOptions,
  type AnalyticsInternalState,
  type RetryStrategy,
} from '../types/core';

/**
 * Main client for Google Analytics 4 event tracking.
 *
 * @remarks
 * Provides a high-level API for tracking events with batching, retries, and
 * queue management. Handles initialization, event validation, sanitization,
 * and error handling.
 *
 * **Thread Safety & Race Conditions:**
 * - `init()` serializes concurrent calls using a promise cache to ensure
 *   initialization happens exactly once, even when called concurrently
 * - Multiple concurrent `init()` calls return the same promise and share
 *   the initialization result
 *
 * @example
 * ```typescript
 * const adapter = createPlatformAdapter();
 * const client = new AnalyticsClient(adapter, {
 *   measurementId: 'G-XXXXXXXXXX'
 * });
 *
 * await client.init();
 * await client.track({
 *   name: 'page_view',
 *   params: { page_path: '/home' }
 * });
 * ```
 *
 * @public
 */
export class AnalyticsClient {
  private readonly hooks: AnalyticsClientHooks;
  private readonly logger: Pick<Console, 'warn' | 'error' | 'info'>;
  private readonly debugChannel: DebugChannel;
  private batchSize: number;
  private batchTimeoutMs: number;
  private retryStrategy: RetryStrategy;
  private readonly state: AnalyticsInternalState = {
    status: 'idle',
  };
  private readonly eventQueue: EventQueue;
  private initPromise?: Promise<void>;
  private readonly pending = new Set<Promise<void>>();
  private identityUpdate?: Promise<void>;

  /**
   * Creates a new AnalyticsClient instance.
   *
   * @param adapter - Platform adapter for sending events.
   * @param config - GA4 configuration.
   * @param options - Optional client configuration.
   * @throws {ValidationError} If measurement ID is invalid.
   */
  constructor(
    private readonly adapter: GAPlatformAdapter,
    private config: GA4Config,
    options: AnalyticsClientOptions = {}
  ) {
    validateMeasurementId(config.measurementId);
    this.hooks = options.hooks ?? {};
    this.logger = options.logger ?? console;
    this.batchSize =
      options.batchSize ??
      config.features?.batching?.size ??
      DEFAULT_BATCH_SIZE;
    this.batchTimeoutMs =
      options.batchTimeoutMs ??
      config.features?.batching?.timeoutMs ??
      DEFAULT_BATCH_TIMEOUT_MS;
    this.retryStrategy =
      options.retryStrategy ??
      new RetryController({
        maxAttempts:
          config.features?.retries?.enabled === false
            ? 0
            : config.features?.retries?.maxAttempts,
        delayMs: config.features?.retries?.delayMs,
        jitterRatio: config.features?.retries?.jitterRatio,
      });
    this.debugChannel = options.debugChannel ?? new DebugChannel();
    this.eventQueue = new EventQueue(
      {
        batchSize: this.batchSize,
        batchTimeoutMs: this.batchTimeoutMs,
        batchingEnabled: this.isBatchingEnabled(),
      },
      {
        canFlush: () => this.state.status === 'ready' && !this.config.disabled,
        send: (payload) => this.sendWithRetry(payload),
        onEvent: (payload) => this.hooks.onEvent?.(payload),
        onFlush: (count) => this.hooks.onFlush?.(count),
        debugChannel: this.debugChannel,
        handleError: (error) => this.handleError(error),
      }
    );
  }

  /**
   * Gets the debug channel for subscribing to debug events.
   *
   * @returns Debug channel instance.
   */
  getDebugChannel() {
    return this.debugChannel;
  }

  /**
   * Gets the current state snapshot of the analytics client.
   *
   * @returns Current state including status, disabled flag, and measurement ID.
   */
  getState(): AnalyticsStateSnapshot {
    return {
      status: this.state.status,
      disabled: Boolean(this.config.disabled),
      measurementId: this.config.measurementId,
      isReady: this.state.status === 'ready',
    };
  }

  /**
   * Gets the current configuration.
   *
   * @returns The configuration the client was created or last updated with.
   */
  getConfig(): Readonly<GA4Config> {
    return this.config;
  }

  /**
   * Updates the client configuration.
   *
   * @param patch - Partial configuration to merge with existing config.
   * @remarks
   * Updates batching and retry settings dynamically. If batching settings change,
   * the event queue is updated accordingly. If retry settings change, a new
   * retry strategy is created (existing retries are not aborted).
   */
  updateConfig(patch: Partial<GA4Config>): void {
    const nextFeatures = {
      ...this.config.features,
      ...patch.features,
      batching: {
        ...this.config.features?.batching,
        ...patch.features?.batching,
      },
      retries: {
        ...this.config.features?.retries,
        ...patch.features?.retries,
      },
    };

    this.config = {
      ...this.config,
      ...patch,
      features: nextFeatures,
    };

    if (patch.disabled) {
      this.eventQueue.clear(new Error('Analytics disabled'));
    }
    if (patch.features?.batching) {
      this.batchSize = patch.features.batching.size ?? this.batchSize;
      this.batchTimeoutMs =
        patch.features.batching.timeoutMs ?? this.batchTimeoutMs;
      this.eventQueue.updateSettings({
        batchSize: this.batchSize,
        batchTimeoutMs: this.batchTimeoutMs,
        batchingEnabled: this.isBatchingEnabled(),
      });
    }
    if (patch.features?.retries) {
      // Replace strategy for new operations without aborting in-flight retries
      this.retryStrategy = new RetryController({
        maxAttempts:
          nextFeatures.retries.enabled === false
            ? 0
            : nextFeatures.retries.maxAttempts,
        delayMs: nextFeatures.retries.delayMs,
        jitterRatio: nextFeatures.retries.jitterRatio,
      });
    }
  }

  /**
   * Initializes the analytics client.
   *
   * @returns Promise that resolves when initialization completes.
   * @throws {Error} If client is destroyed or initialization fails.
   *
   * @remarks
   * Loads the platform adapter and flushes any queued events. If analytics
   * is disabled, initialization is skipped. Multiple calls are safe and
   * will be ignored if already initialized.
   *
   * **Race Condition Prevention:**
   * Uses `initPromise` to serialize concurrent initialization calls. When
   * multiple `init()` calls occur simultaneously, they all receive the same
   * promise and share the initialization result. This ensures the adapter
   * is loaded exactly once, preventing duplicate initialization and race
   * conditions.
   */
  async init(): Promise<void> {
    if (this.config.disabled) {
      this.logger.info('[GA] Analytics disabled; skipping init');
      return;
    }
    if (this.state.status === 'destroyed') {
      throw new Error('Analytics client was destroyed');
    }

    // Prevent race condition: serialize concurrent init calls
    // If init is already in progress, return the existing promise
    if (this.initPromise) {
      return this.initPromise;
    }

    // If already initialized, return immediately
    if (this.state.status === 'ready') {
      return;
    }

    // Only proceed if status is 'idle'
    if (this.state.status !== 'idle') {
      return;
    }

    // Create and store promise to serialize concurrent calls
    this.initPromise = (async () => {
      this.state.status = 'loading';
      try {
        await this.adapter.load(this.config);
        this.assertCanTrack();
        if (this.config.disabled) {
          this.state.status = 'idle';
          return;
        }
        this.state.status = 'ready';
        this.hooks.onReady?.();
        this.debugChannel.emit({ type: 'ready' });
        await this.flush({ force: true });
      } catch (error) {
        if (this.getState().status !== 'destroyed') {
          this.state.status = 'idle';
          this.eventQueue.clear(normalizeError(error));
          this.handleError(normalizeError(error));
        }
        throw error;
      } finally {
        // Clear promise after completion to allow re-initialization if needed
        this.initPromise = undefined;
      }
    })();

    return this.initPromise;
  }

  /**
   * Tracks an analytics event.
   *
   * @param payload - Event payload containing name and parameters.
   * @param options - Tracking options.
   * @param options.skipQueue - If true, sends event immediately without queuing (requires client to be ready).
   * @param options.forceFlush - If true, flushes queue after enqueuing this event.
   * @returns Promise that resolves when event is tracked.
   * @throws {Error} If client is destroyed, validation fails, or skipQueue is used when client is not ready.
   *
   * @remarks
   * Validates and sanitizes event parameters. Merges default parameters from config.
   * Events are queued unless skipQueue is true and client is ready. If client is
   * not ready, events are queued and sent after initialization.
   *
   * @example
   * ```typescript
   * await client.track({
   *   name: 'button_click',
   *   params: { button_name: 'submit' }
   * });
   *
   * // Skip queue for critical events
   * await client.track({
   *   name: 'purchase',
   *   params: { transaction_id: '123' }
   * }, { skipQueue: true });
   * ```
   */
  async track(
    payload: EventPayload,
    options: TrackOptions = {}
  ): Promise<void> {
    this.assertCanTrack();
    if (this.config.disabled) {
      return;
    }
    let normalized: EventPayload;
    try {
      normalized = this.normalizePayload(payload);
    } catch (error) {
      this.handleError(normalizeError(error));
      throw error;
    }

    const beforeSend = this.identityUpdate;
    const sending = options.skipQueue
      ? this.sendImmediately(normalized, beforeSend)
      : new Promise<void>((resolve, reject) => {
          this.eventQueue.enqueue({
            payload: normalized,
            beforeSend,
            resolve,
            reject,
          });
          if (options.forceFlush) {
            this.flush({ force: true }).catch(reject);
          }
        });
    this.pending.add(sending);
    try {
      await sending;
    } finally {
      this.pending.delete(sending);
    }
  }

  private normalizePayload(payload: EventPayload): EventPayload {
    const measurementId = payload.measurementId ?? this.config.measurementId;
    validateMeasurementId(measurementId);
    validateEventName(payload.name);
    const sanitizedParams = sanitizeParameters({
      ...(this.config.defaultParams ?? {}),
      ...(payload.params ?? {}),
    });
    validateParameters(sanitizedParams);

    return {
      ...payload,
      measurementId,
      params: sanitizedParams,
    };
  }

  private async sendImmediately(
    normalized: EventPayload,
    beforeSend?: Promise<void>
  ) {
    if (!canTrack(this.getState())) {
      throw new Error('Analytics client is not ready');
    }
    if (beforeSend) {
      await beforeSend;
    }
    try {
      await this.sendWithRetry(normalized);
      this.hooks.onEvent?.(normalized);
      this.debugChannel.emit({ type: 'event', payload: normalized });
    } catch (error) {
      this.handleError(normalizeError(error));
      throw error;
    }
  }

  /**
   * Updates Consent Mode state (`gtag('consent', 'update', state)`).
   *
   * @param state - Consent state chosen by the user.
   */
  updateConsent(state: ConsentState): void {
    this.command('consent', 'update', state);
  }

  /**
   * Sets the GA4 user ID for subsequent events; `null` clears it.
   *
   * @param userId - Stable, non-personal user identifier.
   */
  setUserId(userId: string | null): void {
    this.setIdentity({ user_id: userId });
  }

  /**
   * Sets GA4 user properties for subsequent events; a `null` value clears one.
   *
   * @param properties - User properties by name.
   */
  setUserProperties(
    properties: Record<string, string | number | boolean | null>
  ): void {
    this.setIdentity('user_properties', { ...properties });
  }

  /**
   * Flushes queued events.
   *
   * @param options - Flush options.
   * @param options.force - If true, flushes even if another flush is in progress.
   * @returns Promise that resolves when flush completes.
   */
  async flush(options: FlushOptions = {}): Promise<void> {
    await this.eventQueue.flush(options);
  }

  /**
   * Destroys the analytics client.
   *
   * @remarks
   * Clears the event queue, aborts retries, and cleans up platform adapter.
   * Client cannot be used after destruction. Safe to call multiple times.
   */
  destroy(): void {
    if (this.state.status === 'destroyed') {
      return;
    }
    this.state.status = 'destroyed';
    this.eventQueue.clear();
    this.retryStrategy.abort?.();
    try {
      this.adapter.destroy(this.config);
    } catch (error) {
      this.handleError(normalizeError(error));
    }
  }

  private command(command: GtagCommand, ...args: unknown[]) {
    if (this.config.disabled || this.state.status === 'destroyed') {
      return;
    }
    try {
      this.adapter.command?.(this.config, command, ...args);
    } catch (error) {
      this.handleError(normalizeError(error));
    }
  }

  // Keep identity changes between the events that precede and follow them.
  // Consent updates must take effect immediately, even during retries.
  private setIdentity(...args: unknown[]): void {
    if (this.config.disabled || this.state.status === 'destroyed') {
      return;
    }
    if (!this.pending.size && !this.identityUpdate) {
      this.command('set', ...args);
      return;
    }
    const earlier = [...this.pending];
    // The next identity change only needs to wait for this update and newer events.
    this.pending.clear();
    if (this.identityUpdate) {
      earlier.push(this.identityUpdate);
    }
    const update = Promise.allSettled(earlier).then(() => {
      this.command('set', ...args);
      if (this.identityUpdate === update) {
        this.identityUpdate = undefined;
      }
    });
    this.identityUpdate = update;
    void this.flush({ force: true }).catch(() => {
      // The queue reports failures through the error hook.
    });
  }

  private isBatchingEnabled() {
    return this.config.features?.batching?.enabled ?? true;
  }

  private async sendWithRetry(payload: EventPayload) {
    await this.retryStrategy.execute(async () => {
      this.assertCanTrack();
      if (this.config.disabled) {
        throw new Error('Analytics disabled');
      }
      await this.adapter.send(payload);
    });
  }

  private handleError(error: Error) {
    this.logger.error('[GA]', error);
    this.hooks.onError?.(error);
    this.debugChannel.emit({ type: 'error', error });
  }

  private assertCanTrack() {
    if (this.state.status === 'destroyed') {
      throw new Error('Analytics client is destroyed');
    }
  }
}
