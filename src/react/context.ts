import { createContext } from 'react';
import { type AnalyticsClient } from '../core/AnalyticsClient';
import { type GATracker } from '../trackers/GATracker';
import { type DebugChannel } from '../utils/debugChannel';

/**
 * Value provided by GAContext.
 * @public
 */
export interface GAContextValue {
  /**
   * Analytics client instance.
   */
  client: AnalyticsClient;
  /**
   * High-level tracker for GA4 events.
   */
  tracker: GATracker;
  /**
   * Debug channel for subscribing to debug events.
   */
  debugChannel: DebugChannel;
}

/**
 * React context for Google Analytics.
 *
 * @remarks
 * Provides access to analytics client, tracker, and debug channel.
 * Must be used within a GAProvider.
 *
 * @public
 */
export const GAContext = createContext<GAContextValue | null>(null);
