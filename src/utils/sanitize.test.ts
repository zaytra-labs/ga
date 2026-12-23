import { describe, it, expect } from 'vitest';
import { sanitizeParameters } from './sanitize';

describe('sanitizeParameters', () => {
  it('preserves primitive values', () => {
    const input = {
      string: 'hello',
      number: 42,
      boolean: true,
      null: null,
      undefined: undefined,
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({
      string: 'hello',
      number: 42,
      boolean: true,
      null: null,
    });
  });

  it('converts Date to ISO string', () => {
    const date = new Date('2024-01-01T00:00:00.000Z');
    const result = sanitizeParameters({ date });
    expect(result.date).toBe('2024-01-01T00:00:00.000Z');
  });

  it('sanitizes arrays of primitives', () => {
    const input = {
      numbers: [1, 2, 3],
      strings: ['a', 'b', 'c'],
      mixed: [1, 'two', true, null],
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({
      numbers: [1, 2, 3],
      strings: ['a', 'b', 'c'],
      mixed: [1, 'two', true, null],
    });
  });

  it('removes nested objects', () => {
    const input = {
      valid: 'string',
      nested: { foo: 'bar' },
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({ valid: 'string' });
  });

  it('removes nested objects from arrays', () => {
    const input = {
      array: [1, { nested: 'object' }, 'string'],
    };
    const result = sanitizeParameters(input);
    expect(result.array).toEqual([1, 'string']);
  });

  it('filters out sensitive keys', () => {
    const input = {
      username: 'john',
      password: 'secret123',
      token: 'abc123',
      secret: 'hidden',
      cardNumber: '1234',
      ssn: '123-45-6789',
      bearer: 'token123',
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({ username: 'john' });
  });

  it('is case-insensitive for sensitive keys', () => {
    const input = {
      PASSWORD: 'secret',
      Token: 'abc',
      SECRET_KEY: 'hidden',
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({});
  });

  it('removes functions', () => {
    const input = {
      valid: 'string',
      fn: () => {},
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({ valid: 'string' });
  });

  it('removes symbols', () => {
    const input = {
      valid: 'string',
      sym: Symbol('test'),
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({ valid: 'string' });
  });

  it('handles Infinity and NaN', () => {
    const input = {
      valid: 42,
      infinity: Infinity,
      negInfinity: -Infinity,
      nan: NaN,
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({ valid: 42 });
  });

  it('handles empty input', () => {
    const result = sanitizeParameters({});
    expect(result).toEqual({});
  });

  it('handles undefined input', () => {
    const result = sanitizeParameters(undefined);
    expect(result).toEqual({});
  });

  it('handles arrays with undefined values', () => {
    const input = {
      array: [1, undefined, 2, null, 3],
    };
    const result = sanitizeParameters(input);
    expect(result.array).toEqual([1, 2, null, 3]);
  });

  it('handles deeply nested arrays', () => {
    const input = {
      array: [
        [1, 2],
        [3, 4],
      ],
    };
    const result = sanitizeParameters(input);
    // Arrays of primitives are kept, including nested arrays
    expect(result).toEqual({
      array: [
        [1, 2],
        [3, 4],
      ],
    });
  });

  it('preserves empty strings', () => {
    const input = {
      emptyString: '',
      normalString: 'value',
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({
      emptyString: '',
      normalString: 'value',
    });
  });

  it('preserves zero values', () => {
    const input = {
      zero: 0,
      falsy: false,
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({
      zero: 0,
      falsy: false,
    });
  });

  it('handles complex real-world scenario', () => {
    const input = {
      user_id: '123',
      password: 'secret',
      page_path: '/home',
      timestamp: new Date('2024-01-01'),
      item_ids: [1, 2, 3],
      metadata: { nested: 'object' },
      tags: ['tag1', 'tag2'],
      price: 99.99,
      quantity: 0,
      enabled: false,
      token: 'bearer123',
    };
    const result = sanitizeParameters(input);
    expect(result).toEqual({
      user_id: '123',
      page_path: '/home',
      timestamp: '2024-01-01T00:00:00.000Z',
      item_ids: [1, 2, 3],
      tags: ['tag1', 'tag2'],
      price: 99.99,
      quantity: 0,
      enabled: false,
    });
  });

  it('keeps ecommerce items as flat objects', () => {
    const result = sanitizeParameters({
      items: [
        { item_id: 'a', price: 10, quantity: 2, nested: { x: 1 }, token: 't' },
        'not-an-item',
        { item_id: 'b', item_category: 'c' },
      ],
    });
    expect(result.items).toEqual([
      { item_id: 'a', price: 10, quantity: 2 },
      { item_id: 'b', item_category: 'c' },
    ]);
  });
});
