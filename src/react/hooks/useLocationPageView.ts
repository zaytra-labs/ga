import { useEffect, useRef } from 'react';
import { type PageEventParams } from '../../types/events';
import { useGATracker } from './useAnalyticsClient';

/**
 * Tracks a page view each time `locationKey` changes, for routers without
 * route events (React Router, TanStack Router): pass `pathname + search`.
 *
 * @param locationKey - The current location; `null` skips tracking (e.g. while a
 * page loads and its parameters are not known yet).
 * @param getParams - Parameters of the page view, read when it is tracked.
 *
 * @example
 * ```tsx
 * const location = useLocation();
 * useLocationPageView(location.pathname + location.search, () => ({
 *   location: window.location.href,
 *   title: document.title,
 *   extraParams: { page_type: 'product' },
 * }));
 * ```
 *
 * @public
 */
export function useLocationPageView(
  locationKey: string | null,
  getParams: () => Omit<PageEventParams, 'measurementId'>
) {
  const tracker = useGATracker();
  const getParamsRef = useRef(getParams);
  getParamsRef.current = getParams;
  const trackedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (locationKey === null || trackedKeyRef.current === locationKey) {
      return;
    }
    trackedKeyRef.current = locationKey;
    void tracker.pageView(getParamsRef.current());
  }, [locationKey, tracker]);
}
