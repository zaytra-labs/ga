import { useContext } from 'react';
import { GAContext } from '../context';

/**
 * Hook to access the analytics client from GAContext.
 *
 * @returns Analytics client instance.
 * @throws {Error} If used outside of GAProvider.
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const client = useAnalyticsClient();
 *   await client.track({ name: 'custom_event' });
 * }
 * ```
 *
 * @public
 */
export function useAnalyticsClient() {
  const context = useContext(GAContext);
  if (!context) {
    throw new Error('useAnalyticsClient must be used inside GAProvider');
  }
  return context.client;
}

/**
 * Hook to access the GA tracker from GAContext.
 *
 * @returns GA tracker instance.
 * @throws {Error} If used outside of GAProvider.
 *
 * @example
 * ```tsx
 * function MyComponent() {
 *   const tracker = useGATracker();
 *   await tracker.pageView({ path: '/home' });
 * }
 * ```
 *
 * @public
 */
export function useGATracker() {
  const context = useContext(GAContext);
  if (!context) {
    throw new Error('useGATracker must be used inside GAProvider');
  }
  return context.tracker;
}
