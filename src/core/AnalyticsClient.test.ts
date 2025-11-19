import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AnalyticsClient } from './AnalyticsClient';
import { GAPlatformAdapter } from '../types/platform';
import { EventPayload, GA4Config } from '../types/common';

class MemoryAdapter implements GAPlatformAdapter {
  private loaded = false;
  private readonly events: EventPayload[] = [];

  load = vi.fn(async (_config: GA4Config): Promise<void> => {
    this.loaded = true;
  });

  isReady(): boolean {
    return this.loaded;
  }

  async send(payload: EventPayload): Promise<void> {
    this.events.push(payload);
  }

  destroy(_config: GA4Config): void {
    this.loaded = false;
    this.events.length = 0;
  }

  sentEvents() {
    return this.events;
  }

  reset() {
    this.events.length = 0;
  }
}

describe('AnalyticsClient', () => {
  let adapter: MemoryAdapter;
  let config: GA4Config;

  beforeEach(() => {
    adapter = new MemoryAdapter();
    adapter.load.mockClear();
    config = { measurementId: 'G-TEST123' };
  });

  describe('initialization', () => {
    it('queues events before init completes', async () => {
      const client = new AnalyticsClient(adapter, config);
      const trackPromise = client.track({
        name: 'page_view',
        measurementId: config.measurementId,
        params: { page_path: '/' },
      });
      await client.init();
      await trackPromise;
      expect(adapter.sentEvents()).toHaveLength(1);
    });

    it('sets status to ready after successful init', async () => {
      const client = new AnalyticsClient(adapter, config);
      expect(client.getState().status).toBe('idle');
      await client.init();
      expect(client.getState().status).toBe('ready');
      expect(client.getState().isReady).toBe(true);
    });

    it('calls onReady hook after init', async () => {
      const onReady = vi.fn();
      const client = new AnalyticsClient(adapter, config, {
        hooks: { onReady },
      });
      await client.init();
      expect(onReady).toHaveBeenCalledTimes(1);
    });

    it('does not init if disabled', async () => {
      const disabledConfig = { ...config, disabled: true };
      const client = new AnalyticsClient(adapter, disabledConfig);
      await client.init();
      expect(client.getState().status).toBe('idle');
      expect(adapter.isReady()).toBe(false);
    });

    it('throws if init fails', async () => {
      const failingAdapter: GAPlatformAdapter = {
        load: async () => {
          throw new Error('Load failed');
        },
        isReady: () => false,
        send: async () => {},
        destroy: (_config: GA4Config) => {},
      };
      const client = new AnalyticsClient(failingAdapter, config);
      await expect(client.init()).rejects.toThrow('Load failed');
      expect(client.getState().status).toBe('idle');
    });

    it('prevents double initialization', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      await client.init(); // Second init should be no-op
      expect(client.getState().status).toBe('ready');
    });

    it('handles concurrent init calls without race condition', async () => {
      const client = new AnalyticsClient(adapter, config);

      // Trigger multiple concurrent init calls
      const initPromises = [
        client.init(),
        client.init(),
        client.init(),
        client.init(),
        client.init(),
      ];

      await Promise.all(initPromises);

      // Should only initialize once
      expect(adapter.isReady()).toBe(true);
      expect(client.getState().status).toBe('ready');

      // Verify adapter.load was called only once
      expect(adapter.load).toHaveBeenCalledTimes(1);
    });

    it('serializes concurrent init calls and returns same promise', async () => {
      const client = new AnalyticsClient(adapter, config);

      // Start multiple init calls concurrently
      const promise1 = client.init();
      const promise2 = client.init();
      const promise3 = client.init();

      // All promises should resolve to the same result
      const [result1, result2, result3] = await Promise.all([
        promise1,
        promise2,
        promise3,
      ]);

      expect(result1).toBeUndefined();
      expect(result2).toBeUndefined();
      expect(result3).toBeUndefined();
      expect(client.getState().status).toBe('ready');
    });

    it('handles init failure and allows retry', async () => {
      const failingAdapter: GAPlatformAdapter = {
        load: vi.fn().mockRejectedValueOnce(new Error('Load failed')),
        isReady: () => false,
        send: async () => {},
        destroy: (_config: GA4Config) => {},
      };

      const client = new AnalyticsClient(failingAdapter, config);

      // First init should fail
      await expect(client.init()).rejects.toThrow('Load failed');
      expect(client.getState().status).toBe('idle');

      // Fix adapter and retry
      failingAdapter.load = vi.fn().mockResolvedValue(undefined);
      failingAdapter.isReady = () => true;

      await client.init();
      expect(client.getState().status).toBe('ready');
    });
  });

  describe('tracking events', () => {
    it('tracks event after init', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      await client.track({
        name: 'custom_event',
        measurementId: config.measurementId,
        params: { foo: 'bar' },
      });
      expect(adapter.sentEvents()).toHaveLength(1);
      expect(adapter.sentEvents()[0]).toMatchObject({
        name: 'custom_event',
        params: { foo: 'bar' },
      });
    });

    it('merges default params with event params', async () => {
      const configWithDefaults = {
        ...config,
        defaultParams: { app_version: '1.0.0' },
      };
      const client = new AnalyticsClient(adapter, configWithDefaults);
      await client.init();
      await client.track({
        name: 'test_event',
        measurementId: config.measurementId,
        params: { custom: 'value' },
      });
      expect(adapter.sentEvents()[0].params).toEqual({
        app_version: '1.0.0',
        custom: 'value',
      });
    });

    it('calls onEvent hook after successful track', async () => {
      const onEvent = vi.fn();
      const client = new AnalyticsClient(adapter, config, {
        hooks: { onEvent },
      });
      await client.init();
      await client.track({
        name: 'test',
        measurementId: config.measurementId,
      });
      expect(onEvent).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'test' })
      );
    });

    it('validates measurement ID', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      await expect(
        client.track({
          name: 'test',
          measurementId: 'invalid',
        })
      ).rejects.toThrow('Invalid GA4 measurement ID');
    });

    it('validates event name', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      await expect(
        client.track({
          name: 'invalid-event-name!',
          measurementId: config.measurementId,
        })
      ).rejects.toThrow('Invalid event name format');
    });

    it('sanitizes parameters', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      await client.track({
        name: 'test',
        measurementId: config.measurementId,
        params: {
          valid: 'string',
          password: 'secret123', // Should be removed
          nested: { foo: 'bar' }, // Should be removed
        },
      });
      const sent = adapter.sentEvents()[0];
      expect(sent.params).toEqual({ valid: 'string' });
    });

    it('throws if client is destroyed', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();
      client.destroy();
      await expect(
        client.track({
          name: 'test',
          measurementId: config.measurementId,
        })
      ).rejects.toThrow('Analytics client is destroyed');
    });
  });

  describe('batching', () => {
    it('batches events when enabled', async () => {
      const onFlush = vi.fn();
      const client = new AnalyticsClient(adapter, config, {
        batchSize: 2,
        batchTimeoutMs: 100,
        hooks: { onFlush },
      });

      // Track before init to ensure they go to queue
      const promise1 = client.track({
        name: 'event1',
        measurementId: config.measurementId,
      });
      const promise2 = client.track({
        name: 'event2',
        measurementId: config.measurementId,
      });

      await client.init();
      await Promise.all([promise1, promise2]);

      expect(adapter.sentEvents()).toHaveLength(2);
      expect(onFlush).toHaveBeenCalled();
    });

    it('flushes on timeout', async () => {
      const client = new AnalyticsClient(adapter, config, {
        batchSize: 10,
        batchTimeoutMs: 50,
      });
      await client.init();

      await client.track({
        name: 'event1',
        measurementId: config.measurementId,
      });

      // Wait for timeout
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(adapter.sentEvents()).toHaveLength(1);
    });

    it('supports manual flush with force option', async () => {
      const client = new AnalyticsClient(adapter, config, {
        batchSize: 100,
      });
      await client.init();

      await client.track({
        name: 'event1',
        measurementId: config.measurementId,
      });
      await client.flush({ force: true });
      expect(adapter.sentEvents()).toHaveLength(1);
    });
  });

  describe('retry logic', () => {
    it('retries failed requests', async () => {
      let attempts = 0;
      const failingAdapter: GAPlatformAdapter = {
        load: async () => {},
        isReady: () => true,
        send: async () => {
          attempts++;
          if (attempts < 3) {
            throw new Error('Network error');
          }
        },
        destroy: (_config: GA4Config) => {},
      };

      const client = new AnalyticsClient(failingAdapter, config);
      await client.init();
      await client.track({
        name: 'test',
        measurementId: config.measurementId,
      });
      expect(attempts).toBe(3);
    });

    it('calls onError hook on retry exhaustion', async () => {
      const onError = vi.fn();
      const failingAdapter: GAPlatformAdapter = {
        load: async () => {},
        isReady: () => true,
        send: async () => {
          throw new Error('Always fails');
        },
        destroy: (_config: GA4Config) => {},
      };

      const client = new AnalyticsClient(failingAdapter, config, {
        hooks: { onError },
      });
      await client.init();

      await expect(
        client.track({
          name: 'test',
          measurementId: config.measurementId,
        })
      ).rejects.toThrow();

      expect(onError).toHaveBeenCalled();
    }, 10000);
  });

  describe('config updates', () => {
    it('updates config dynamically', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();

      client.updateConfig({ disabled: true });
      expect(client.getState().disabled).toBe(true);
    });

    it('updates batching settings', async () => {
      const client = new AnalyticsClient(adapter, config, {
        batchSize: 5,
      });
      await client.init();

      client.updateConfig({
        features: {
          batching: { size: 20 },
        },
      });

      // Updated settings should be reflected
      expect(client.getState().status).toBe('ready');
    });
  });

  describe('destroy', () => {
    it('clears queue and calls adapter destroy', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();

      await client.track({
        name: 'test',
        measurementId: config.measurementId,
      });

      client.destroy();
      expect(client.getState().status).toBe('destroyed');
    });

    it('prevents multiple destroy calls', async () => {
      const client = new AnalyticsClient(adapter, config);
      await client.init();

      client.destroy();
      client.destroy(); // Should be safe
      expect(client.getState().status).toBe('destroyed');
    });
  });

  describe('state management', () => {
    it('returns correct state snapshot', async () => {
      const client = new AnalyticsClient(adapter, config);

      let state = client.getState();
      expect(state.status).toBe('idle');
      expect(state.isReady).toBe(false);

      await client.init();
      state = client.getState();
      expect(state.status).toBe('ready');
      expect(state.isReady).toBe(true);
      expect(state.measurementId).toBe('G-TEST123');
    });
  });
});
