import { type AnalyticsClient } from '../core/AnalyticsClient';
import { buildSearchEvent, buildShareEvent } from '../domain/contentTracking';
import { type SearchEventParams, type ShareEventParams } from '../types/events';
import { getMeasurementId } from './utils';

type SearchEventParamsWithoutMeasurementId = Omit<
  SearchEventParams,
  'measurementId'
> & {
  measurementId?: string;
};

type ShareEventParamsWithoutMeasurementId = Omit<
  ShareEventParams,
  'measurementId'
> & {
  measurementId?: string;
};

/**
 * Tracker for content-related events (search, share).
 *
 * @public
 */
export class ContentTracker {
  constructor(private readonly client: AnalyticsClient) {}

  /**
   * Tracks a search event.
   *
   * @param params - Search parameters including search term.
   * @returns Promise that resolves when event is tracked.
   */
  search(
    params: SearchEventParamsWithoutMeasurementId & {
      search_term: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: SearchEventParams = { ...params, measurementId };
    return this.client.track(buildSearchEvent(fullParams));
  }

  /**
   * Tracks a share event.
   *
   * @param params - Share parameters including content type, ID, and method.
   * @returns Promise that resolves when event is tracked.
   */
  share(
    params: ShareEventParamsWithoutMeasurementId & {
      content_type: string;
      content_id: string;
      method: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ShareEventParams = { ...params, measurementId };
    return this.client.track(buildShareEvent(fullParams));
  }
}
