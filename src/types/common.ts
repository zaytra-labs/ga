/**
 * Current status of the analytics client.
 * @public
 */
export type AnalyticsStatus = 'idle' | 'loading' | 'ready' | 'destroyed';

/**
 * Feature configuration for GA4 client.
 * @public
 */
export interface GA4Features {
  /**
   * Event batching configuration.
   */
  batching?: {
    /**
     * Enable event batching.
     * @defaultValue true
     */
    enabled?: boolean;
    /**
     * Maximum number of events in a batch.
     * @defaultValue 10
     */
    size?: number;
    /**
     * Timeout in milliseconds before flushing a batch.
     * @defaultValue 1500
     */
    timeoutMs?: number;
  };
  /**
   * Retry configuration for failed event sends.
   */
  retries?: {
    /**
     * Enable retries for failed sends.
     * @defaultValue true
     */
    enabled?: boolean;
    /**
     * Maximum number of retry attempts.
     * @defaultValue 3
     */
    maxAttempts?: number;
    /**
     * Base delay in milliseconds between retries.
     * @defaultValue 500
     */
    delayMs?: number;
    /**
     * Jitter ratio (0-1) for retry delays.
     * @defaultValue 0.2
     */
    jitterRatio?: number;
  };
}

/**
 * Consent Mode v2 state, as passed to `gtag('consent', 'default' | 'update', state)`.
 * @public
 */
export interface ConsentState {
  ad_storage?: 'granted' | 'denied';
  ad_user_data?: 'granted' | 'denied';
  ad_personalization?: 'granted' | 'denied';
  analytics_storage?: 'granted' | 'denied';
  functionality_storage?: 'granted' | 'denied';
  personalization_storage?: 'granted' | 'denied';
  security_storage?: 'granted' | 'denied';
  /**
   * Milliseconds gtag waits for a consent update before sending (default state only).
   */
  wait_for_update?: number;
}

/**
 * gtag commands the client sends besides events.
 * @public
 */
export type GtagCommand = 'consent' | 'set';

/**
 * Configuration for Google Analytics 4 client.
 * @public
 */
export interface GA4Config {
  /**
   * GA4 measurement ID (format: G-XXXXXXXXXX).
   */
  measurementId: string;
  /**
   * Custom dataLayer name (defaults to 'dataLayer').
   */
  dataLayerName?: string;
  /**
   * Default parameters to include with all events.
   */
  defaultParams?: Record<string, unknown>;
  /**
   * Parameters of `gtag('config', measurementId, ...)`, e.g. `send_page_view: false`.
   * They are not added to events.
   */
  gtagConfig?: Record<string, unknown>;
  /**
   * Consent Mode v2 default state, sent before `config`. Without it gtag applies
   * no consent default.
   */
  consent?: ConsentState;
  /**
   * Storage of purchase transaction IDs, e.g. `window.localStorage`, so that a
   * reloaded confirmation page does not send a purchase again. In memory by default.
   */
  transactionStorage?: Pick<Storage, 'getItem' | 'setItem'>;
  /**
   * Disable analytics tracking.
   * @defaultValue false
   */
  disabled?: boolean;
  /**
   * Feature configuration.
   */
  features?: GA4Features;
}

/**
 * Event payload for tracking analytics events.
 * @public
 */
export interface EventPayload {
  /**
   * Event name (must match GA4 event naming conventions).
   */
  name: string;
  /**
   * Optional measurement ID (overrides default from config).
   */
  measurementId?: string;
  /**
   * Event parameters.
   */
  params?: Record<string, unknown>;
}

/**
 * Options for tracking events.
 * @public
 */
export interface TrackOptions {
  /**
   * Skip queue and send immediately (requires client to be ready).
   * @defaultValue false
   */
  skipQueue?: boolean;
  /**
   * Force flush queue after enqueuing this event.
   * @defaultValue false
   */
  forceFlush?: boolean;
}

/**
 * Options for flushing queued events.
 * @public
 */
export interface FlushOptions {
  /**
   * Force flush even if another flush is in progress.
   * @defaultValue false
   */
  force?: boolean;
}

/**
 * Lifecycle hooks for analytics client.
 * @public
 */
export interface AnalyticsClientHooks {
  /**
   * Called when client is ready to track events.
   */
  onReady?: () => void;
  /**
   * Called when events are flushed.
   * @param count - Number of events flushed.
   */
  onFlush?: (count: number) => void;
  /**
   * Called when an error occurs.
   * @param error - The error that occurred.
   */
  onError?: (error: Error) => void;
  /**
   * Called when an event is tracked.
   * @param payload - The event payload that was tracked.
   */
  onEvent?: (payload: EventPayload) => void;
}

/**
 * Snapshot of analytics client state.
 * @public
 */
export interface AnalyticsStateSnapshot {
  /**
   * Current status of the client.
   */
  status: AnalyticsStatus;
  /**
   * Whether analytics is disabled.
   */
  disabled: boolean;
  /**
   * Measurement ID being used.
   */
  measurementId: string;
  /**
   * Whether client is ready to track events.
   */
  isReady: boolean;
}
