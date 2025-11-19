import {
  type AnalyticsClientHooks,
  type AnalyticsStatus,
  type EventPayload,
} from './common';
import { type DebugChannel } from '../utils/debugChannel';

// Extend Window interface for Google Analytics gtag and dataLayer
declare global {
  interface Window {
    gtag?: (
      command: 'config' | 'event' | 'js' | 'set',
      targetId: string | Date,
      config?: Record<string, unknown>
    ) => void;
    dataLayer?: unknown[];
  }
}

/**
 * @internal
 */
export interface PendingEvent {
  payload: EventPayload;
  resolve: () => void;
  reject: (error: Error) => void;
}

/**
 * Strategy interface for retry logic.
 * @public
 */
export interface RetryStrategy {
  /**
   * Executes an operation with retry logic.
   */
  execute<T>(operation: () => Promise<T> | T): Promise<T>;
  /**
   * Aborts all in-flight retries.
   */
  abort?(): void;
}

/**
 * Options for creating an AnalyticsClient instance.
 * @public
 */
export interface AnalyticsClientOptions {
  /**
   * Lifecycle hooks.
   */
  hooks?: AnalyticsClientHooks;
  /**
   * Batch size for event batching.
   */
  batchSize?: number;
  /**
   * Batch timeout in milliseconds.
   */
  batchTimeoutMs?: number;
  /**
   * Custom retry strategy.
   */
  retryStrategy?: RetryStrategy;
  /**
   * Logger instance (defaults to console).
   */
  logger?: Pick<Console, 'warn' | 'error' | 'info'>;
  /**
   * Debug channel for subscribing to debug events.
   */
  debugChannel?: DebugChannel;
}

/**
 * @internal
 */
export interface AnalyticsInternalState {
  status: AnalyticsStatus;
}

/**
 * Settings for event queue.
 * @public
 */
export interface EventQueueSettings {
  /**
   * Maximum number of events in a batch.
   */
  batchSize: number;
  /**
   * Timeout in milliseconds before flushing a batch.
   */
  batchTimeoutMs: number;
  /**
   * Whether batching is enabled.
   */
  batchingEnabled: boolean;
  /**
   * Process events sequentially instead of in parallel.
   * @defaultValue false
   */
  sequentialProcessing?: boolean;
  /**
   * Maximum queue size before rejecting new events.
   */
  maxQueueSize?: number;
}
