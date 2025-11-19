import { useContext, useEffect, useRef, useState } from 'react';
import { type DebugEvent } from '../../utils/debugChannel';
import { GAContext } from '../context';

/**
 * Hook to stream debug events from the analytics client.
 *
 * @param limit - Maximum number of events to keep in the stream.
 * @defaultValue 50
 * @returns Array of debug events.
 * @throws {Error} If used outside of GAProvider.
 *
 * @remarks
 * Subscribes to the debug channel and maintains a rolling buffer of events.
 * Older events are automatically removed when the limit is exceeded.
 *
 * @example
 * ```tsx
 * function DebugPanel() {
 *   const events = useGADebugStream(100);
 *   return (
 *     <div>
 *       {events.map((event, i) => (
 *         <div key={i}>{JSON.stringify(event)}</div>
 *       ))}
 *     </div>
 *   );
 * }
 * ```
 *
 * @public
 */
export function useGADebugStream(limit = 50) {
  const context = useContext(GAContext);
  if (!context) {
    throw new Error('useGADebugStream must be used inside GAProvider');
  }

  // Validate limit
  const validLimit = Math.max(1, Math.floor(limit));

  const [events, setEvents] = useState<DebugEvent[]>([]);
  const limitRef = useRef(validLimit);

  // Update limit ref when it changes and trim events if needed
  useEffect(() => {
    limitRef.current = validLimit;
    setEvents((prev) => {
      if (prev.length > validLimit) {
        return prev.slice(-validLimit);
      }
      return prev;
    });
  }, [validLimit]);

  useEffect(() => {
    const unsubscribe = context.debugChannel.subscribe((event) => {
      setEvents((prev) => {
        const next = [...prev, event];
        const currentLimit = limitRef.current;
        // Ensure we don't exceed the limit
        if (next.length > currentLimit) {
          return next.slice(-currentLimit);
        }
        return next;
      });
    });
    return () => {
      unsubscribe();
    };
  }, [context.debugChannel]);

  return events;
}
