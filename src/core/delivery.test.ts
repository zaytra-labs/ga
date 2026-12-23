import { describe, expect, it, vi } from 'vitest';
import { AnalyticsClient } from './AnalyticsClient';
import { GATracker } from '../trackers/GATracker';
import { type EventPayload, type GA4Config } from '../types/common';

const order = { transactionId: 'order-1', items: [{ item_id: 'sku' }] };

function setup(options: Partial<GA4Config> = {}) {
  const calls: unknown[] = [];
  const adapter = {
    load: vi.fn(async () => {
      calls.push('ready');
    }),
    isReady: () => true,
    send: vi.fn(async (event: EventPayload) => {
      calls.push(event.name);
    }),
    command: (_config: GA4Config, ...args: unknown[]) => calls.push(args),
    destroy: vi.fn(),
  };
  const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };
  const client = new AnalyticsClient(
    adapter,
    {
      measurementId: 'G-TEST123',
      features: { retries: { enabled: false } },
      ...options,
    },
    { logger }
  );
  return { client, tracker: new GATracker(client, logger), adapter, calls };
}

describe('delivery ordering', () => {
  it.each([true, false])(
    'waits for load even with forced flush and batching=%s',
    async (enabled) => {
      const { client, tracker, adapter } = setup({
        features: { batching: { enabled, timeoutMs: 1 } },
      });
      let finish!: () => void;
      adapter.load.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          })
      );
      const loading = client.init();
      const pending = tracker.purchase(order);
      await client.flush({ force: true });
      await new Promise((resolve) => setTimeout(resolve, 5));
      expect(adapter.send).not.toHaveBeenCalled();
      finish();
      await Promise.all([loading, pending]);
      expect(adapter.send).toHaveBeenCalledTimes(1);
    }
  );

  it('does not send or reserve a purchase while disabled', async () => {
    const { client, tracker, adapter } = setup({ disabled: true });
    await client.init();
    await tracker.purchase(order);
    await client.track({ name: 'custom' }, { forceFlush: true });
    client.updateConfig({ disabled: false });
    await client.init();
    expect(adapter.send).not.toHaveBeenCalled();
    await tracker.purchase(order);
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('drops queued events on disable and allows a later retry', async () => {
    const { client, tracker, adapter } = setup();
    await client.init();
    const pending = tracker.purchase(order);
    client.updateConfig({ disabled: true });
    await expect(pending).rejects.toThrow('disabled');
    expect(adapter.send).not.toHaveBeenCalled();
    client.updateConfig({ disabled: false });
    await tracker.purchase(order);
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('releases the transaction if loading fails and allows reinitialization', async () => {
    const { client, tracker, adapter } = setup();
    adapter.load.mockRejectedValueOnce(new Error('offline'));
    const pending = tracker.purchase(order);
    await expect(client.init()).rejects.toThrow('offline');
    await expect(pending).rejects.toThrow('offline');
    await client.init();
    await tracker.purchase(order);
    expect(adapter.send).toHaveBeenCalledTimes(1);
  });

  it('persists only confirmed sends and shares in-flight failures', async () => {
    const transactionStorage = { getItem: () => null, setItem: vi.fn() };
    const { client, tracker, adapter } = setup({ transactionStorage });
    await client.init();
    await expect(
      tracker.purchase({ ...order, items: [{ item_id: 'x'.repeat(101) }] })
    ).rejects.toThrow('maximum length');
    adapter.send.mockRejectedValueOnce(new Error('delivery failed'));
    const results = await Promise.allSettled([
      tracker.purchase(order),
      tracker.purchase(order),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
    ]);
    expect(adapter.send).toHaveBeenCalledTimes(1);
    expect(transactionStorage.setItem).not.toHaveBeenCalled();
    await Promise.all([tracker.purchase(order), tracker.purchase(order)]);
    await tracker.purchase(order);
    expect(transactionStorage.setItem).toHaveBeenCalledTimes(1);
    expect(adapter.send).toHaveBeenCalledTimes(2);
  });

  it('orders identity changes between batches, including pre-init and immediate events', async () => {
    const { client, tracker, calls } = setup();
    tracker.setUserId('A');
    const first = client.track({ name: 'first' });
    tracker.setUserId('B');
    const second = client.track({ name: 'second' });
    tracker.setUserProperties({ tier: 'new' });
    await client.init();
    await Promise.all([first, second]);
    const third = client.track({ name: 'third' });
    tracker.setUserId(null);
    await client.track({ name: 'last' }, { skipQueue: true });
    await third;
    expect(calls).toEqual([
      ['set', { user_id: 'A' }],
      'ready',
      'first',
      ['set', { user_id: 'B' }],
      'second',
      ['set', 'user_properties', { tier: 'new' }],
      'third',
      ['set', { user_id: null }],
      'last',
    ]);
  });

  it('does not delay consent updates behind an in-flight event or lose identity changes on failure', async () => {
    const { client, tracker, adapter, calls } = setup();
    await client.init();
    let fail!: (e: Error) => void;
    adapter.send.mockImplementationOnce(
      () =>
        new Promise<void>((_, reject) => {
          fail = reject;
        })
    );
    const sending = client.track({ name: 'first' }, { skipQueue: true });
    tracker.setUserId('B');
    tracker.updateConsent({ analytics_storage: 'denied' });
    expect(calls).toEqual([
      'ready',
      ['consent', 'update', { analytics_storage: 'denied' }],
    ]);
    fail(new Error('offline'));
    await expect(sending).rejects.toThrow('offline');
    await client.track({ name: 'next' }, { forceFlush: true });
    expect(calls.slice(-2)).toEqual([['set', { user_id: 'B' }], 'next']);
  });
});
