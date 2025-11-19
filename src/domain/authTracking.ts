import { type EventPayload } from '../types/common';
import { type AuthEventParams } from '../types/events';

export function buildLoginEvent(params: AuthEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for login');
  }
  return {
    name: 'login',
    measurementId: params.measurementId,
    params: { method: params.method },
  };
}

export function buildSignUpEvent(params: AuthEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for sign_up');
  }
  return {
    name: 'sign_up',
    measurementId: params.measurementId,
    params: { method: params.method },
  };
}
