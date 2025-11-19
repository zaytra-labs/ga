import { type AnalyticsStateSnapshot } from '../types/common';

/**
 * Checks if analytics tracking is possible given the current state.
 *
 * @param state - Analytics state snapshot.
 * @returns True if tracking is possible, false otherwise.
 *
 * @remarks
 * Returns false if:
 * - Analytics is disabled
 * - Client is destroyed
 * - Running in SSR (window is undefined)
 * - Client is not ready
 *
 * @public
 */
export function canTrack(state: AnalyticsStateSnapshot) {
  if (state.disabled) {
    return false;
  }
  if (state.status === 'destroyed') {
    return false;
  }
  // Check window only in browser environment
  // This allows the function to be called safely in SSR contexts
  // The actual tracking will fail gracefully if window is undefined
  if (typeof window === 'undefined') {
    return false;
  }
  return state.isReady;
}
