import { describe, it, expect } from 'vitest';
import {
  ValidationError,
  validateMeasurementId,
  validateEventName,
  validateParameters,
  validateEventPayload,
} from './validation';

describe('validation', () => {
  describe('ValidationError', () => {
    it('creates error with context', () => {
      const error = new ValidationError('Test error', { foo: 'bar' });
      expect(error.message).toBe('Test error');
      expect(error.name).toBe('ValidationError');
      expect(error.context).toEqual({ foo: 'bar' });
    });
  });

  describe('validateMeasurementId', () => {
    it('accepts valid GA4 measurement IDs', () => {
      expect(() => validateMeasurementId('G-1234567890')).not.toThrow();
      expect(() => validateMeasurementId('G-ABCDEFGHIJ')).not.toThrow();
      expect(() => validateMeasurementId('G-ABC123XYZ')).not.toThrow();
      expect(() => validateMeasurementId('g-test123')).not.toThrow(); // Case insensitive
    });

    it('rejects invalid measurement IDs', () => {
      expect(() => validateMeasurementId('UA-123456')).toThrow(
        'Invalid GA4 measurement ID'
      );
      expect(() => validateMeasurementId('G-')).toThrow();
      expect(() => validateMeasurementId('G-123-456')).toThrow();
      expect(() => validateMeasurementId('1234567890')).toThrow();
      expect(() => validateMeasurementId('')).toThrow();
      expect(() => validateMeasurementId('G_1234567890')).toThrow();
    });

    it('throws ValidationError with context', () => {
      try {
        validateMeasurementId('invalid');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).context).toEqual({ id: 'invalid' });
      }
    });
  });

  describe('validateEventName', () => {
    it('accepts valid event names', () => {
      expect(() => validateEventName('page_view')).not.toThrow();
      expect(() => validateEventName('user_engagement')).not.toThrow();
      expect(() => validateEventName('custom_event_123')).not.toThrow();
      expect(() => validateEventName('CamelCaseEvent')).not.toThrow();
      expect(() => validateEventName('event_with_underscores')).not.toThrow();
    });

    it('rejects invalid event names', () => {
      expect(() => validateEventName('event-with-dashes')).toThrow(
        'Invalid event name format'
      );
      expect(() => validateEventName('event with spaces')).toThrow();
      expect(() => validateEventName('event!special')).toThrow();
      expect(() => validateEventName('123invalid')).toThrow(); // starts with number
      expect(() => validateEventName('')).toThrow();
      expect(() => validateEventName('event@mail')).toThrow();
    });

    it('throws ValidationError with context', () => {
      try {
        validateEventName('invalid-name');
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).context).toEqual({
          name: 'invalid-name',
        });
      }
    });
  });

  describe('validateParameters', () => {
    it('accepts primitive values', () => {
      expect(() =>
        validateParameters({
          string: 'value',
          number: 42,
          boolean: true,
          null: null,
        })
      ).not.toThrow();
    });

    it('accepts arrays', () => {
      expect(() =>
        validateParameters({
          array: [1, 2, 3],
          stringArray: ['a', 'b', 'c'],
        })
      ).not.toThrow();
    });

    it('accepts Date objects', () => {
      expect(() =>
        validateParameters({
          date: new Date(),
        })
      ).not.toThrow();
    });

    it('rejects nested objects', () => {
      expect(() =>
        validateParameters({
          nested: { foo: 'bar' },
        })
      ).toThrow('Parameter value must be a primitive');
    });

    it('rejects functions', () => {
      expect(() =>
        validateParameters({
          fn: () => {},
        })
      ).toThrow('Parameter value must be a primitive');
    });

    it('rejects symbols', () => {
      expect(() =>
        validateParameters({
          sym: Symbol('test'),
        })
      ).toThrow('Parameter value must be a primitive');
    });

    it('throws ValidationError with context', () => {
      try {
        validateParameters({
          invalid: { nested: 'object' },
        });
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).context).toHaveProperty('key');
      }
    });
  });

  describe('validateParameters page limits', () => {
    it('accepts a page_location up to 1000 characters', () => {
      expect(() =>
        validateParameters({ page_location: 'x'.repeat(1000) })
      ).not.toThrow();
    });

    it('rejects a page_location over 1000 characters', () => {
      expect(() =>
        validateParameters({ page_location: 'x'.repeat(1001) })
      ).toThrow('maximum length of 1000');
    });

    it('keeps the 100 character limit for other parameters', () => {
      expect(() => validateParameters({ label: 'x'.repeat(101) })).toThrow(
        'maximum length of 100'
      );
    });
  });

  describe('validateParameters items', () => {
    it('accepts an array of flat item objects', () => {
      expect(() =>
        validateParameters({
          items: [{ item_id: 'a', price: 1, quantity: 1 }],
        })
      ).not.toThrow();
    });

    it('rejects nested values inside an item', () => {
      expect(() =>
        validateParameters({ items: [{ item_id: 'a', extra: { x: 1 } }] })
      ).toThrow('Item parameter values must be primitives');
    });

    it('rejects more than 200 items', () => {
      const items = Array.from({ length: 201 }, (_, i) => ({
        item_id: String(i),
      }));
      expect(() => validateParameters({ items })).toThrow(
        'items exceeds maximum of 200'
      );
    });
  });

  describe('validateEventPayload', () => {
    it('validates complete payload', () => {
      expect(() =>
        validateEventPayload({
          name: 'test_event',
          measurementId: 'G-TEST123',
          params: { foo: 'bar' },
        })
      ).not.toThrow();
    });

    it('validates payload without params', () => {
      expect(() =>
        validateEventPayload({
          name: 'test_event',
          measurementId: 'G-TEST123',
        })
      ).not.toThrow();
    });

    it('throws on invalid measurement ID', () => {
      expect(() =>
        validateEventPayload({
          name: 'test_event',
          measurementId: 'invalid',
        })
      ).toThrow('Invalid GA4 measurement ID');
    });

    it('throws on invalid event name', () => {
      expect(() =>
        validateEventPayload({
          name: 'invalid-name',
          measurementId: 'G-TEST123',
        })
      ).toThrow('Invalid event name format');
    });

    it('throws on invalid params', () => {
      expect(() =>
        validateEventPayload({
          name: 'test_event',
          measurementId: 'G-TEST123',
          params: { nested: { foo: 'bar' } },
        })
      ).toThrow('Parameter value must be a primitive');
    });
  });
});
