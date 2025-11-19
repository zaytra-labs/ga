import { type AnalyticsClient } from '../core/AnalyticsClient';
import {
  buildVideoStartEvent,
  buildVideoProgressEvent,
  buildVideoCompleteEvent,
} from '../domain/videoTracking';
import { type VideoEventParams } from '../types/events';
import { getMeasurementId } from './utils';

type VideoEventParamsWithoutMeasurementId = Omit<
  VideoEventParams,
  'measurementId'
> & {
  measurementId?: string;
};

/**
 * Tracker for video events (start, progress, complete).
 *
 * @public
 */
export class VideoTracker {
  constructor(private readonly client: AnalyticsClient) {}

  /**
   * Tracks a video start event.
   *
   * @param params - Video parameters including title and URL.
   * @returns Promise that resolves when event is tracked.
   */
  videoStart(
    params: VideoEventParamsWithoutMeasurementId & {
      video_title: string;
      video_url: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: VideoEventParams = { ...params, measurementId };
    return this.client.track(buildVideoStartEvent(fullParams));
  }

  /**
   * Tracks a video progress event.
   *
   * @param params - Video parameters including title and URL.
   * @returns Promise that resolves when event is tracked.
   */
  videoProgress(
    params: VideoEventParamsWithoutMeasurementId & {
      video_title: string;
      video_url: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: VideoEventParams = { ...params, measurementId };
    return this.client.track(buildVideoProgressEvent(fullParams));
  }

  /**
   * Tracks a video complete event.
   *
   * @param params - Video parameters including title and URL.
   * @returns Promise that resolves when event is tracked.
   */
  videoComplete(
    params: VideoEventParamsWithoutMeasurementId & {
      video_title: string;
      video_url: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: VideoEventParams = { ...params, measurementId };
    return this.client.track(buildVideoCompleteEvent(fullParams));
  }
}
