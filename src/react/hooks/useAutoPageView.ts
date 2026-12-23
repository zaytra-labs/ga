import { useEffect, useRef } from 'react';
import { useGATracker } from './useAnalyticsClient';

interface RouterEvents {
  on?: (event: string, handler: (path: string) => void) => (() => void) | void;
  off?: (event: string, handler: (path: string) => void) => void;
}

/**
 * Router-like interface for auto page view tracking.
 * @public
 */
export interface RouterLike {
  /**
   * Router events API (e.g., Next.js router).
   */
  events?: RouterEvents;
  /**
   * Current path (fallback if events are not available).
   */
  currentPath?: string;
}

/**
 * Hook to automatically track page views on route changes.
 *
 * @param router - Optional router instance (e.g., Next.js router).
 * @remarks
 * Subscribes to route change events and tracks page views automatically.
 * Also tracks initial page view if router events are not available.
 * Compatible with Next.js and other routers that emit 'routeChangeComplete' events.
 *
 * @example
 * ```tsx
 * import { useRouter } from 'next/router';
 *
 * function MyApp() {
 *   const router = useRouter();
 *   useAutoPageView(router);
 *   return <div>App</div>;
 * }
 * ```
 *
 * @public
 */
export function useAutoPageView(router?: RouterLike) {
  const tracker = useGATracker();
  const trackerRef = useRef(tracker);

  // Keep tracker ref up to date
  useEffect(() => {
    trackerRef.current = tracker;
  }, [tracker]);

  useEffect(() => {
    if (!router?.events?.on) {
      return;
    }

    let active = true;
    let tracked = false;

    const handler = (path: string) => {
      void trackerRef.current.pageView({ path }).catch(() => {
        // Validation and delivery errors reach the client error hook.
      });
      tracked = true;
    };

    // Subscribe to route changes
    const unsubscribe = router.events.on('routeChangeComplete', handler);

    // Track initial page view after a microtask to ensure route change event
    // has a chance to fire first (if it's going to fire synchronously)
    void Promise.resolve().then(() => {
      if (active && !tracked) {
        const initialPath =
          router.currentPath ??
          (typeof window !== 'undefined' ? window.location.pathname : '/');
        handler(initialPath);
      }
    });

    return () => {
      active = false;
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      } else {
        router.events?.off?.('routeChangeComplete', handler);
      }
    };
  }, [router]);
}
