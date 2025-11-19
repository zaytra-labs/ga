import { type EventPayload } from '../types/common';
import { type SearchEventParams, type ShareEventParams } from '../types/events';

export function buildSearchEvent(params: SearchEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for search events');
  }

  return {
    name: 'search',
    measurementId: params.measurementId,
    params: {
      search_term: params.search_term,
      number_of_results: params.number_of_results,
      search_category: params.search_category,
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildShareEvent(params: ShareEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for share events');
  }

  return {
    name: 'share',
    measurementId: params.measurementId,
    params: {
      content_type: params.content_type,
      content_id: params.content_id,
      method: params.method,
      ...(params.extraParams ?? {}),
    },
  };
}
