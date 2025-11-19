import { type AnalyticsClient } from '../core/AnalyticsClient';
import { buildPageViewEvent } from '../domain/pageTracking';
import { type PageEventParams } from '../types/events';
import { getMeasurementId } from './utils';

/**
 * Tracker for page view events.
 *
 * @public
 */
export class PageTracker {
  constructor(private readonly client: AnalyticsClient) {}

  /**
   * Tracks a page view event.
   *
   * @param params - Page view parameters.
   * @returns Promise that resolves when event is tracked.
   */
  async trackPageView(
    params: Omit<PageEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: PageEventParams = {
      ...params,
      measurementId,
    };
    return this.client.track(buildPageViewEvent(fullParams));
  }
}
