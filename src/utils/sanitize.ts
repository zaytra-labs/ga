type Primitive = string | number | boolean | null | undefined;
type FlatRecord = Record<string, Primitive>;

/**
 * The one parameter GA4 accepts as an array of objects: the ecommerce items.
 */
export const ITEMS_PARAMETER = 'items';

const SENSITIVE_KEYS =
  /password|token|secret|card|ssn|bearer|api[_-]?key|auth|credential|private[_-]?key|access[_-]?token|refresh[_-]?token|session[_-]?id|authorization/i;

/**
 * Sanitizes event parameters by removing sensitive data and converting values.
 *
 * @param input - Parameters object to sanitize.
 * @returns Sanitized parameters object.
 *
 * @remarks
 * - Removes parameters with sensitive keys (password, token, secret, etc.)
 * - Converts Dates to ISO strings
 * - Filters out non-primitive values (except Dates and arrays of primitives)
 * - Keeps `items` as an array of flat objects, the GA4 ecommerce items
 * - Removes invalid numbers (NaN, Infinity)
 *
 * @public
 */
export function sanitizeParameters(
  input: Record<string, unknown> = {}
): Record<string, Primitive | Primitive[] | FlatRecord[]> {
  const result: Record<string, Primitive | Primitive[] | FlatRecord[]> = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEYS.test(key)) {
      continue;
    }
    if (key === ITEMS_PARAMETER && Array.isArray(value)) {
      result[key] = value.filter(isPlainObject).map(sanitizeItem);
      continue;
    }
    const sanitized = sanitizeValue(value);
    if (typeof sanitized !== 'undefined') {
      result[key] = sanitized;
    }
  }
  return result;
}

/**
 * An ecommerce item keeps its primitive fields; nested values and sensitive keys are dropped.
 */
function sanitizeItem(item: Record<string, unknown>): FlatRecord {
  const result: FlatRecord = {};
  for (const [key, value] of Object.entries(item)) {
    if (SENSITIVE_KEYS.test(key)) {
      continue;
    }
    const sanitized = sanitizeValue(value);
    if (typeof sanitized !== 'undefined' && !Array.isArray(sanitized)) {
      result[key] = sanitized;
    }
  }
  return result;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

function sanitizeValue(value: unknown): Primitive | Primitive[] | undefined {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    const cleaned = value
      .map(sanitizeValue)
      .filter((item): item is Primitive => typeof item !== 'undefined');
    return cleaned;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (isPrimitive(value)) {
    return value;
  }
  return undefined;
}

function isPrimitive(value: unknown): value is Primitive {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'undefined'
  );
}

/**
 * Normalizes any error value to an Error instance.
 *
 * @param error - Error value (Error, string, or other).
 * @returns Error instance.
 *
 * @public
 */
export function normalizeError(error: unknown): Error {
  if (error instanceof Error) {
    return error;
  }
  return new Error(String(error));
}
