import type { EventPayload } from '../types/common';
import { ITEMS_PARAMETER } from './sanitize';

/**
 * Error thrown when validation fails.
 *
 * @public
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly context?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

// GA4 limits
const MAX_EVENT_NAME_LENGTH = 40;
const MAX_PARAMETER_NAME_LENGTH = 40;
const MAX_PARAMETER_VALUE_LENGTH = 100;
/** GA4 accepts longer values for these page parameters. */
const PARAMETER_VALUE_LENGTH_BY_KEY: Readonly<Record<string, number>> = {
  page_location: 1000,
  page_referrer: 420,
  page_title: 300,
};
const MAX_ITEMS = 200;

const MEASUREMENT_ID_REGEX = /^[Gg]-[A-Za-z0-9]+$/;
const EVENT_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_.]*$/;
const PARAMETER_NAME_REGEX = /^[a-zA-Z][a-zA-Z0-9_]*$/;

/**
 * Validates a GA4 measurement ID.
 *
 * @param id - Measurement ID to validate.
 * @throws {ValidationError} If measurement ID is invalid.
 *
 * @remarks
 * Validates format: G-XXXXXXXXXX (G- followed by alphanumeric characters).
 *
 * @public
 */
export function validateMeasurementId(id: string) {
  if (!id || typeof id !== 'string') {
    throw new ValidationError('Measurement ID is required', { id });
  }
  if (!MEASUREMENT_ID_REGEX.test(id)) {
    throw new ValidationError('Invalid GA4 measurement ID format', { id });
  }
}

/**
 * Validates an event name.
 *
 * @param name - Event name to validate.
 * @throws {ValidationError} If event name is invalid.
 *
 * @remarks
 * Validates format: must start with letter, contain only letters, numbers,
 * underscores, and dots. Maximum length is 40 characters.
 *
 * @public
 */
export function validateEventName(name: string) {
  if (!name || typeof name !== 'string') {
    throw new ValidationError('Event name is required', { name });
  }
  if (name.length > MAX_EVENT_NAME_LENGTH) {
    throw new ValidationError(
      `Event name exceeds maximum length of ${MAX_EVENT_NAME_LENGTH}`,
      { name, length: name.length }
    );
  }
  if (!EVENT_NAME_REGEX.test(name)) {
    throw new ValidationError(
      'Invalid event name format (must start with letter, contain only letters, numbers, underscores, and dots)',
      { name }
    );
  }
}

/**
 * Validates event parameters.
 *
 * @param params - Parameters object to validate.
 * @throws {ValidationError} If any parameter is invalid.
 *
 * @remarks
 * Validates parameter names and values according to GA4 limits:
 * - Parameter names: max 40 chars, must start with letter
 * - Parameter values: max 100 chars for strings (page_location 1000,
 *   page_referrer 420, page_title 300), max nesting depth of 2
 * - Supports primitives, Dates, and arrays of primitives
 * - `items` is an array of at most 200 flat objects (GA4 ecommerce items)
 *
 * @public
 */
export function validateParameters(params: Record<string, unknown>) {
  Object.entries(params).forEach(([key, value]) => {
    // Validate parameter name
    if (key.length > MAX_PARAMETER_NAME_LENGTH) {
      throw new ValidationError(
        `Parameter name exceeds maximum length of ${MAX_PARAMETER_NAME_LENGTH}`,
        { key, length: key.length }
      );
    }
    if (!PARAMETER_NAME_REGEX.test(key)) {
      throw new ValidationError(
        'Invalid parameter name format (must start with letter, contain only letters, numbers, and underscores)',
        { key }
      );
    }

    if (key === ITEMS_PARAMETER) {
      validateItems(value);
      return;
    }

    // Validate parameter value
    validateParameterValue(key, value);
  });
}

/**
 * GA4 ecommerce items: at most 200 flat objects whose values are primitives.
 */
function validateItems(value: unknown) {
  if (value === null || value === undefined) {
    return;
  }
  if (!Array.isArray(value)) {
    throw new ValidationError('items must be an array', {
      key: ITEMS_PARAMETER,
    });
  }
  if (value.length > MAX_ITEMS) {
    throw new ValidationError(`items exceeds maximum of ${MAX_ITEMS}`, {
      key: ITEMS_PARAMETER,
      length: value.length,
    });
  }
  value.forEach((item, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ValidationError('Each item must be an object', {
        key: ITEMS_PARAMETER,
        index,
      });
    }
    Object.entries(item as Record<string, unknown>).forEach(
      ([field, fieldValue]) => {
        if (!PARAMETER_NAME_REGEX.test(field)) {
          throw new ValidationError('Invalid item parameter name format', {
            key: ITEMS_PARAMETER,
            index,
            field,
          });
        }
        if (!isPrimitive(fieldValue)) {
          throw new ValidationError(
            'Item parameter values must be primitives',
            {
              key: ITEMS_PARAMETER,
              index,
              field,
            }
          );
        }
        if (
          typeof fieldValue === 'string' &&
          fieldValue.length > MAX_PARAMETER_VALUE_LENGTH
        ) {
          throw new ValidationError(
            `Item parameter value exceeds maximum length of ${MAX_PARAMETER_VALUE_LENGTH}`,
            { key: ITEMS_PARAMETER, index, field, length: fieldValue.length }
          );
        }
      }
    );
  });
}

function validateParameterValue(key: string, value: unknown, depth = 0): void {
  // Prevent deep nesting
  if (depth > 2) {
    throw new ValidationError('Parameter nesting too deep', { key });
  }

  if (value === null || value === undefined) {
    return;
  }

  if (typeof value === 'string') {
    const maxLength =
      PARAMETER_VALUE_LENGTH_BY_KEY[key] ?? MAX_PARAMETER_VALUE_LENGTH;
    if (value.length > maxLength) {
      throw new ValidationError(
        `Parameter value exceeds maximum length of ${maxLength}`,
        { key, length: value.length }
      );
    }
    return;
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return;
  }

  if (value instanceof Date) {
    return;
  }

  if (Array.isArray(value)) {
    // Validate each array element
    value.forEach((item, index) => {
      if (!isPrimitive(item) && !(item instanceof Date)) {
        throw new ValidationError(
          'Array elements must be primitive values or Dates',
          { key, index, type: typeof item }
        );
      }
    });
    return;
  }

  // Reject objects and other non-primitive types
  throw new ValidationError(
    'Parameter value must be a primitive, Date, or array of primitives',
    { key, type: typeof value }
  );
}

/**
 * Validates a complete event payload.
 *
 * @param payload - Event payload to validate.
 * @throws {ValidationError} If payload is invalid.
 *
 * @public
 */
export function validateEventPayload(payload: EventPayload) {
  if (payload.measurementId) {
    validateMeasurementId(payload.measurementId);
  }
  validateEventName(payload.name);
  if (payload.params) {
    validateParameters(payload.params);
  }
}

function isPrimitive(
  value: unknown
): value is string | number | boolean | null | undefined {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}
