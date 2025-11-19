import { type EventPayload } from '../types/common';

/**
 * Debug event types emitted by the debug channel.
 * @public
 */
export type DebugEvent =
  | { type: 'ready' }
  | { type: 'flush'; count: number }
  | { type: 'error'; error: Error }
  | { type: 'event'; payload: EventPayload };

/**
 * Channel for subscribing to debug events from analytics client.
 *
 * @remarks
 * Provides a simple pub/sub mechanism for debugging analytics events.
 * Listeners are called synchronously when events are emitted.
 *
 * @example
 * ```typescript
 * const channel = new DebugChannel();
 * const unsubscribe = channel.subscribe((event) => {
 *   console.log('Debug event:', event);
 * });
 * ```
 *
 * @public
 */
export class DebugChannel {
  private readonly listeners = new Set<(event: DebugEvent) => void>();

  /**
   * Emits a debug event to all subscribers.
   *
   * @param event - Debug event to emit.
   * @remarks
   * Errors in listeners are caught and ignored to prevent interference
   * with analytics operations.
   */
  emit(event: DebugEvent) {
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Listener errors should not interfere with analytics
      }
    });
  }

  /**
   * Subscribes to debug events.
   *
   * @param listener - Callback function called for each event.
   * @returns Unsubscribe function.
   *
   * @example
   * ```typescript
   * const unsubscribe = channel.subscribe((event) => {
   *   console.log(event);
   * });
   * // Later...
   * unsubscribe();
   * ```
   */
  subscribe(listener: (event: DebugEvent) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
