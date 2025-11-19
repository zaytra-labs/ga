import { type EventPayload } from '../types/common';
import { type EngagementEventParams } from '../types/events';

export function buildEngagementEvent(
  params: EngagementEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for engagement events');
  }

  return {
    name: 'user_engagement',
    measurementId: params.measurementId,
    params: {
      engagement_time_msec: params.value,
      engagement_type: params.engagementType,
      method: params.method,
      metadata: params.metadata,
    },
  };
}
