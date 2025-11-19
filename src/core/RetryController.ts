import {
  DEFAULT_MAX_RETRY_ATTEMPTS,
  DEFAULT_RETRY_DELAY_MS,
  DEFAULT_RETRY_JITTER_RATIO,
} from './constants';

const ABORT_ERROR_MESSAGE = 'RetryController has been aborted';

interface ActiveDelay {
  timer: ReturnType<typeof setTimeout>;
  reject: (error: Error) => void;
}

/**
 * Configuration options for retry controller.
 * @public
 */
export interface RetryControllerOptions {
  /**
   * Maximum number of retry attempts (excluding initial attempt).
   * @defaultValue 3
   */
  maxAttempts?: number;
  /**
   * Base delay in milliseconds between retry attempts.
   * Uses exponential backoff: delay = delayMs * 2^(attempt - 1)
   * @defaultValue 500
   */
  delayMs?: number;
  /**
   * Jitter ratio (0-1) to add randomness to retry delays.
   * Helps prevent thundering herd problem.
   * @defaultValue 0.2
   */
  jitterRatio?: number;
}

/**
 * Controller for managing retry logic with exponential backoff and jitter.
 *
 * @remarks
 * Implements exponential backoff strategy with configurable jitter to prevent
 * synchronized retries. Supports aborting in-flight retries.
 *
 * **Thread Safety & Race Conditions:**
 * - `abort()` and `execute()` are synchronized to prevent race conditions
 * - Active delays are tracked in a Set and cleaned up atomically
 * - Multiple checks for `aborted` state prevent operations from starting
 *   after abort has been called
 * - Timer cleanup happens synchronously to prevent memory leaks
 *
 * @example
 * ```typescript
 * const controller = new RetryController({
 *   maxAttempts: 3,
 *   delayMs: 500,
 *   jitterRatio: 0.2
 * });
 *
 * await controller.execute(async () => {
 *   return await sendEvent();
 * });
 * ```
 *
 * @public
 */
export class RetryController {
  private aborted = false;
  private readonly activeDelays = new Set<ActiveDelay>();

  constructor(private readonly options: RetryControllerOptions = {}) {}

  /**
   * Executes an operation with retry logic.
   *
   * @param operation - Function to execute. Can be async or sync.
   * @returns Promise that resolves with the operation result.
   * @throws Error if operation fails after all retry attempts or if controller is aborted.
   *
   * @example
   * ```typescript
   * const result = await retryController.execute(async () => {
   *   return await fetch('/api/events');
   * });
   * ```
   */
  async execute<T>(operation: () => Promise<T> | T): Promise<T> {
    if (this.aborted) {
      throw this.createAbortError();
    }

    const maxRetries = this.options.maxAttempts ?? DEFAULT_MAX_RETRY_ATTEMPTS;
    const baseDelay = this.options.delayMs ?? DEFAULT_RETRY_DELAY_MS;
    const jitterRatio = this.options.jitterRatio ?? DEFAULT_RETRY_JITTER_RATIO;

    let attempt = 0;

    // First attempt + maxRetries retries = maxRetries + 1 total attempts
    while (attempt <= maxRetries) {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (this.aborted) {
        throw this.createAbortError();
      }

      try {
        return await operation();
      } catch (error) {
        if (attempt >= maxRetries) {
          throw error;
        }
        attempt += 1;
        const delay = baseDelay * Math.pow(2, attempt - 1);
        const jitter = delay * jitterRatio * Math.random();

        // Check aborted state before creating timer to prevent race condition
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (this.aborted) {
          throw this.createAbortError();
        }

        await new Promise<void>((resolve, reject) => {
          const delayEntry: ActiveDelay = {
            timer: undefined as unknown as ReturnType<typeof setTimeout>,
            reject: (error: Error) => reject(error),
          };

          delayEntry.timer = setTimeout(() => {
            this.clearDelay(delayEntry);
            if (this.aborted) {
              reject(this.createAbortError());
            } else {
              resolve();
            }
          }, delay + jitter);

          // Add timer to set synchronously immediately after creation
          // This must happen before any async operations to prevent race conditions
          this.activeDelays.add(delayEntry);

          // Double-check aborted state after adding timer
          // If aborted, clean up timer synchronously to prevent memory leak
          if (this.aborted) {
            this.rejectDelay(delayEntry);
          }
        });
      }
    }

    // This should never be reached, but TypeScript needs it
    throw new Error('Max retry attempts reached');
  }

  /**
   * Aborts all in-flight retry operations.
   *
   * @remarks
   * Cancels all active retry timers and prevents new retries from starting.
   * Any pending operations will be rejected with an abort error to avoid
   * hanging promises during backoff delays.
   *
   * **Race Condition Prevention:**
   * Sets `aborted` flag first, then iterates over active delays. The `execute()`
   * method checks `aborted` state multiple times (before operation, before
   * creating timer, after adding timer) to ensure operations are aborted
   * even if `abort()` is called during timer setup.
   */
  abort(): void {
    this.aborted = true;
    // Cancel all active timers and reject pending delays
    for (const delay of this.activeDelays) {
      this.rejectDelay(delay);
    }
    this.activeDelays.clear();
  }

  private createAbortError(): Error {
    return new Error(ABORT_ERROR_MESSAGE);
  }

  private clearDelay(delay: ActiveDelay) {
    clearTimeout(delay.timer);
    this.activeDelays.delete(delay);
  }

  private rejectDelay(delay: ActiveDelay) {
    this.clearDelay(delay);
    delay.reject(this.createAbortError());
  }
}
