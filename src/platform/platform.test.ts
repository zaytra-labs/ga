import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { BrowserGtagAdapter } from './browserGtag';
import { ServerNoopAdapter } from './serverNoop';
import { createPlatformAdapter } from './createAdapter';
import { AdapterError } from './errors';
import { GA4Config } from '../types/common';

describe('platform adapters', () => {
  describe('ServerNoopAdapter', () => {
    it('loads without errors', async () => {
      const adapter = new ServerNoopAdapter();
      const config: GA4Config = { measurementId: 'G-TEST123' };
      await expect(adapter.load(config)).resolves.toBeUndefined();
    });

    it('is never ready', () => {
      const adapter = new ServerNoopAdapter();
      expect(adapter.isReady()).toBe(false);
    });

    it('send is a no-op', async () => {
      const adapter = new ServerNoopAdapter();
      await expect(
        adapter.send({
          name: 'test',
          measurementId: 'G-TEST123',
        })
      ).resolves.toBeUndefined();
    });

    it('destroy is a no-op', () => {
      const adapter = new ServerNoopAdapter();
      expect(() =>
        adapter.destroy({ measurementId: 'G-TEST123' })
      ).not.toThrow();
    });
  });

  describe('BrowserGtagAdapter', () => {
    let originalWindow: typeof globalThis.window;
    let originalDocument: typeof globalThis.document;

    beforeEach(() => {
      // Save originals
      originalWindow = global.window;
      originalDocument = global.document;

      // Mock DOM
      global.window = {
        gtag: undefined,
        dataLayer: undefined,
      } as any;

      global.document = {
        createElement: vi.fn(() => ({
          async: false,
          src: '',
          onload: null,
          onerror: null,
        })),
        head: {
          appendChild: vi.fn(),
        },
      } as any;
    });

    afterEach(() => {
      global.window = originalWindow;
      global.document = originalDocument;
    });

    it('throws if DOM is not available', async () => {
      global.window = undefined as any;
      const adapter = new BrowserGtagAdapter();
      const config: GA4Config = { measurementId: 'G-TEST123' };

      await expect(adapter.load(config)).rejects.toThrow(AdapterError);
      await expect(adapter.load(config)).rejects.toThrow(
        'DOM is not available'
      );
    });

    it('isReady returns false by default', () => {
      const adapter = new BrowserGtagAdapter();
      expect(adapter.isReady()).toBe(false);
    });

    it('queues gtag calls as Arguments objects', () => {
      const adapter = new BrowserGtagAdapter();
      void adapter.load({ measurementId: 'G-TEST123' }).catch(() => {});

      window.gtag?.('event', 'test_event', { a: 1 });

      const entry = (window.dataLayer ?? []).at(-1);
      expect(Array.isArray(entry)).toBe(false);
      expect(Object.prototype.toString.call(entry)).toBe('[object Arguments]');
    });

    it('queues set commands before the script loads', () => {
      const adapter = new BrowserGtagAdapter();

      adapter.command({ measurementId: 'G-TEST456' }, 'set', {
        user_id: 'u1',
      });

      const entry = (window.dataLayer ?? []).at(-1) as ArrayLike<unknown>;
      expect(Array.from(entry)).toEqual(['set', { user_id: 'u1' }]);
    });

    it('send throws if not ready', async () => {
      const adapter = new BrowserGtagAdapter();

      await expect(
        adapter.send({
          name: 'test',
          measurementId: 'G-TEST123',
        })
      ).rejects.toThrow(AdapterError);
    });
  });

  describe('createPlatformAdapter', () => {
    let originalWindow: typeof globalThis.window;
    let originalDocument: typeof globalThis.document;

    beforeEach(() => {
      originalWindow = global.window;
      originalDocument = global.document;
    });

    afterEach(() => {
      global.window = originalWindow;
      global.document = originalDocument;
    });

    it('returns ServerNoopAdapter in server environment', () => {
      global.window = undefined as any;
      global.document = undefined as any;

      const adapter = createPlatformAdapter();
      expect(adapter).toBeInstanceOf(ServerNoopAdapter);
    });

    it('returns BrowserGtagAdapter in browser environment', () => {
      global.window = {} as any;
      global.document = {} as any;

      const adapter = createPlatformAdapter();
      expect(adapter).toBeInstanceOf(BrowserGtagAdapter);
    });
  });

  describe('AdapterError', () => {
    it('creates error with measurement ID and operation', () => {
      const error = new AdapterError('Test error', 'G-TEST123', 'load');

      expect(error.message).toBe('Test error');
      expect(error.name).toBe('AdapterError');
      expect(error.measurementId).toBe('G-TEST123');
      expect(error.operation).toBe('load');
    });

    it('creates error without operation', () => {
      const error = new AdapterError('Test error', 'G-TEST123');

      expect(error.measurementId).toBe('G-TEST123');
      expect(error.operation).toBeUndefined();
    });
  });
});
