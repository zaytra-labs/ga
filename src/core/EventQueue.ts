import { type FlushOptions } from '../types/common';
import { type DebugChannel } from '../utils/debugChannel';
import { normalizeError } from '../utils/sanitize';
import { type PendingEvent, type EventQueueSettings } from '../types/core';
import { DEFAULT_MAX_QUEUE_SIZE } from './constants';

/**
 * @internal
 */
interface EventQueueDependencies {
  canFlush?: () => boolean;
  send: (payload: PendingEvent['payload']) => Promise<void>;
  onEvent?: (payload: PendingEvent['payload']) => void;
  onFlush?: (count: number) => void;
  debugChannel?: DebugChannel;
  handleError: (error: Error) => void;
}

/**
 * Manages queuing and batching of analytics events.
 *
 * @remarks
 * Handles event batching with configurable size and timeout. Supports both
 * sequential and parallel event processing. Automatically flushes events
 * when batch size is reached or timeout expires.
 *
 * **Thread Safety & Race Conditions:**
 * - `scheduleFlush()` uses check-then-set pattern which is safe in JavaScript's
 *   single-threaded event loop when called synchronously
 * - `flush()` serializes concurrent calls using promise chaining to prevent
 *   duplicate processing of events
 * - Timer management is atomic: timer is set immediately after check to prevent
 *   concurrent calls from creating duplicate timers
 *
 * @public
 */
export class EventQueue {
  private readonly queue: PendingEvent[] = [];
  private flushTimer?: ReturnType<typeof setTimeout>;
  private isFlushing = false;
  private flushPromise: Promise<void> = Promise.resolve();

  constructor(
    private settings: EventQueueSettings,
    private readonly deps: EventQueueDependencies
  ) {}

  /**
   * Adds an event to the queue.
   *
   * @param event - Pending event to enqueue.
   * @remarks
   * If batching is enabled, schedules automatic flush. Otherwise, flushes immediately.
   * Rejects the event promise if queue is full.
   */
  enqueue(event: PendingEvent) {
    const maxSize = this.settings.maxQueueSize ?? DEFAULT_MAX_QUEUE_SIZE;

    // Reject if queue is full
    if (this.queue.length >= maxSize) {
      const error = new Error(`Event queue is full (max: ${maxSize})`);
      event.reject(error);
      this.deps.handleError(error);
      return;
    }

    this.queue.push(event);
    // Initialization will explicitly drain the queue once the adapter is ready.
    if (this.deps.canFlush?.() === false) {
      return;
    }
    if (this.settings.batchingEnabled) {
      this.scheduleFlush();
      return;
    }

    // Properly handle promise errors - return promise to prevent unhandled rejections
    this.flush({ force: true }).catch((error) => {
      this.deps.handleError(normalizeError(error));
    });
  }

  /**
   * Flushes queued events.
   *
   * @param options - Flush options.
   * @param options.force - If true, flushes even if another flush is in progress.
   * @returns Promise that resolves when flush completes.
   *
   * @remarks
   * Processes events in batches. If sequential processing is enabled, events
   * are processed one by one. Otherwise, they are processed in parallel.
   *
   * **Race Condition Prevention:**
   * Uses promise chaining to serialize concurrent flush calls. All flush
   * operations are queued and executed sequentially, ensuring events are
   * processed exactly once even when multiple flush calls occur concurrently.
   */
  async flush(options: FlushOptions = {}): Promise<void> {
    // Use catch to handle rejected promises and prevent blocking subsequent flushes
    // This ensures that if one flush fails, subsequent flushes can still execute
    const currentFlush = this.flushPromise
      .catch(() => {
        // Ignore previous errors - they were already handled
        // This allows subsequent flushes to proceed even if previous one failed
      })
      .then(async () => {
        if (this.isFlushing && !options.force) {
          return;
        }

        if (!this.queue.length || this.deps.canFlush?.() === false) {
          return;
        }

        this.isFlushing = true;
        try {
          this.clearFlushTimer();
          const size = options.force
            ? this.queue.length
            : this.settings.batchSize;
          const batch = this.queue.splice(0, size);

          // Process events sequentially or in parallel based on settings
          if (this.settings.sequentialProcessing) {
            for (const event of batch) {
              await this.processEvent(event);
            }
          } else {
            await Promise.all(batch.map((event) => this.processEvent(event)));
          }

          this.deps.onFlush?.(batch.length);
          this.deps.debugChannel?.emit({ type: 'flush', count: batch.length });

          if (this.queue.length) {
            this.scheduleFlush();
          }
        } catch (error) {
          // Ensure errors are properly handled
          this.deps.handleError(normalizeError(error));
          throw error;
        } finally {
          this.isFlushing = false;
        }
      });

    // Update flushPromise to the current flush to serialize next operations
    this.flushPromise = currentFlush;
    return currentFlush;
  }

  /**
   * Updates queue settings.
   *
   * @param patch - Partial settings to update.
   * @remarks
   * If batching is disabled, immediately flushes any queued events.
   * Clears existing flush timer if timeout changes.
   */
  updateSettings(patch: Partial<EventQueueSettings>) {
    const wasBatchingEnabled = this.settings.batchingEnabled;
    // Clear existing timer if timeout changes
    if (patch.batchTimeoutMs !== undefined && this.flushTimer) {
      this.clearFlushTimer();
    }

    this.settings = {
      ...this.settings,
      ...patch,
    };

    // If batching has been disabled, ensure timers are cleared and flush immediately
    if (wasBatchingEnabled && this.settings.batchingEnabled === false) {
      this.clearFlushTimer();
      if (this.queue.length > 0) {
        this.flush({ force: true }).catch((error) => {
          this.deps.handleError(normalizeError(error));
        });
      }
      return;
    }

    // Reschedule flush if batching is still enabled and queue has items
    if (this.settings.batchingEnabled && this.queue.length > 0) {
      this.scheduleFlush();
    }
  }

  /**
   * Clears the queue and rejects all pending events.
   *
   * @remarks
   * Cancels any scheduled flushes and rejects all pending event promises
   * to prevent memory leaks.
   */
  clear(error = new Error('Queue cleared')) {
    this.clearFlushTimer();
    this.isFlushing = false;

    // Reject all pending events to prevent memory leaks
    // Silently reject to avoid unhandled rejection warnings
    for (const event of this.queue) {
      // Wrap in try-catch to prevent unhandled rejection warnings
      try {
        event.reject(error);
      } catch {
        // Ignore - event promise might already be consumed
      }
    }

    this.queue.length = 0;
  }

  /**
   * Schedules a flush after the configured timeout.
   *
   * @remarks
   * **Race Condition Prevention:**
   * Uses check-then-set pattern which is atomic in JavaScript's single-threaded
   * event loop when called synchronously. The timer is set immediately after
   * the check, preventing concurrent calls from creating duplicate timers.
   * If a timer already exists, the method returns early.
   */
  private scheduleFlush() {
    // Prevent race condition: check and set atomically
    // If timer already exists, return early to avoid creating duplicate timers
    if (this.flushTimer) {
      return;
    }

    // Atomically set timer to prevent concurrent calls from creating multiple timers
    // In JavaScript's single-threaded event loop, this check-then-set is safe
    // as long as scheduleFlush() is called synchronously
    this.flushTimer = setTimeout(() => {
      this.flushTimer = undefined; // Clear flag before async operation
      this.flush().catch((error) => {
        this.deps.handleError(normalizeError(error));
      });
    }, this.settings.batchTimeoutMs);
  }

  private clearFlushTimer() {
    if (!this.flushTimer) {
      return;
    }
    clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
  }

  private async processEvent(event: PendingEvent) {
    try {
      if (event.beforeSend) {
        await event.beforeSend;
      }
      await this.deps.send(event.payload);
      event.resolve();
      this.deps.onEvent?.(event.payload);
      this.deps.debugChannel?.emit({ type: 'event', payload: event.payload });
    } catch (error) {
      const normalized = normalizeError(error);
      event.reject(normalized);
      this.deps.handleError(normalized);
    }
  }
}
