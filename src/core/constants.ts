/**
 * Default batch size for event batching.
 * @public
 */
export const DEFAULT_BATCH_SIZE = 10;

/**
 * Default timeout in milliseconds before flushing a batch of events.
 * @public
 */
export const DEFAULT_BATCH_TIMEOUT_MS = 1500;

/**
 * Default maximum number of retry attempts for failed event sends.
 * @public
 */
export const DEFAULT_MAX_RETRY_ATTEMPTS = 3;

/**
 * Default base delay in milliseconds between retry attempts.
 * @public
 */
export const DEFAULT_RETRY_DELAY_MS = 500;

/**
 * Default jitter ratio for retry delays (0-1).
 * Adds randomness to prevent thundering herd problem.
 * @public
 */
export const DEFAULT_RETRY_JITTER_RATIO = 0.2;

/**
 * Default maximum queue size before rejecting new events.
 * @public
 */
export const DEFAULT_MAX_QUEUE_SIZE = 1000;
