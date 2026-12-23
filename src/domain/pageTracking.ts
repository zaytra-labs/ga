import { type EventPayload } from '../types/common';
import { type PageEventParams } from '../types/events';

export function buildPageViewEvent(params: PageEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for page views');
  }

  return {
    name: 'page_view',
    measurementId: params.measurementId,
    params: {
      page_title: params.title,
      page_location: params.location ?? params.path,
      page_path: params.path,
      page_referrer: params.referrer,
      language: params.language,
      ...(params.extraParams ?? {}),
    },
  };
}
