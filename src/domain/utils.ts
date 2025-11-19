import { type CommerceItem, type CommerceItemInput } from '../types/events';

export function normalizeItems(items: CommerceItemInput[]): CommerceItem[] {
  return items.map((item) => ({
    ...item,
    quantity: normalizeQuantity(item.quantity),
    price: normalizePrice(item.price),
  }));
}

export function sanitizeNumeric<T extends Record<string, unknown>>(
  source: T,
  keys: Array<keyof T>
): Partial<Record<keyof T, number>> {
  const result: Partial<Record<keyof T, number>> = {};
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      result[key] = Number(value);
    }
  }
  return result;
}

function normalizeQuantity(quantity?: number) {
  if (typeof quantity !== 'number' || Number.isNaN(quantity)) {
    return 1;
  }
  return Math.max(1, Math.floor(quantity));
}

function normalizePrice(price?: number) {
  if (typeof price !== 'number' || !Number.isFinite(price)) {
    return undefined;
  }
  return Math.round(price * 100) / 100;
}
