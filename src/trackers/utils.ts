import { type AnalyticsClient } from '../core/AnalyticsClient';

/**
 * Gets measurementId from params or falls back to client's measurementId
 */
export function getMeasurementId(
  params: { measurementId?: string },
  client: AnalyticsClient
): string {
  return params.measurementId ?? client.getState().measurementId;
}
