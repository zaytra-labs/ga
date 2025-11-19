import { type EventPayload } from '../types/common';
import {
  type ExceptionEventParams,
  type TimingEventParams,
} from '../types/events';

export function buildExceptionEvent(
  params: ExceptionEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for exception events');
  }

  return {
    name: 'exception',
    measurementId: params.measurementId,
    params: {
      description: params.description,
      fatal: params.fatal ?? false,
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildTimingCompleteEvent(
  params: TimingEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for timing_complete events');
  }

  return {
    name: 'timing_complete',
    measurementId: params.measurementId,
    params: {
      name: params.name,
      value: params.value,
      event_category: params.event_category,
      event_label: params.event_label,
      ...(params.extraParams ?? {}),
    },
  };
}
