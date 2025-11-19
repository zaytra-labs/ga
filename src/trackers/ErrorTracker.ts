import { type AnalyticsClient } from '../core/AnalyticsClient';
import {
  buildExceptionEvent,
  buildTimingCompleteEvent,
} from '../domain/errorTracking';
import {
  type ExceptionEventParams,
  type TimingEventParams,
} from '../types/events';
import { getMeasurementId } from './utils';

type ExceptionEventParamsWithoutMeasurementId = Omit<
  ExceptionEventParams,
  'measurementId'
> & {
  measurementId?: string;
};

type TimingEventParamsWithoutMeasurementId = Omit<
  TimingEventParams,
  'measurementId'
> & {
  measurementId?: string;
};

/**
 * Tracker for error and timing events.
 *
 * @public
 */
export class ErrorTracker {
  constructor(private readonly client: AnalyticsClient) {}

  /**
   * Tracks an exception/error event.
   *
   * @param params - Exception parameters including description.
   * @returns Promise that resolves when event is tracked.
   */
  exception(
    params: ExceptionEventParamsWithoutMeasurementId & {
      description: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ExceptionEventParams = { ...params, measurementId };
    return this.client.track(buildExceptionEvent(fullParams));
  }

  /**
   * Tracks a timing complete event.
   *
   * @param params - Timing parameters including name, value, and category.
   * @returns Promise that resolves when event is tracked.
   */
  timingComplete(
    params: TimingEventParamsWithoutMeasurementId & {
      name: string;
      value: number;
      event_category: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: TimingEventParams = { ...params, measurementId };
    return this.client.track(buildTimingCompleteEvent(fullParams));
  }
}
