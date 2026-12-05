import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GATracker, PageTracker, CommerceTracker } from './index';
import { AnalyticsClient } from '../core/AnalyticsClient';
import { GAPlatformAdapter } from '../types/platform';
import { EventPayload, GA4Config } from '../types/common';

class MemoryAdapter implements GAPlatformAdapter {
  private loaded = false;
  private readonly events: EventPayload[] = [];

  async load(_config: GA4Config): Promise<void> {
    this.loaded = true;
  }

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
}

describe('trackers', () => {
  let adapter: MemoryAdapter;
  let client: AnalyticsClient;
  let config: GA4Config;

  beforeEach(async () => {
    adapter = new MemoryAdapter();
    config = { measurementId: 'G-TEST123' };
    client = new AnalyticsClient(adapter, config);
    await client.init();
  });

  describe('PageTracker', () => {
    it('tracks page view with all params', async () => {
      const tracker = new PageTracker(client);
      await tracker.trackPageView({
        title: 'Home',
        path: '/home',
        location: 'https://example.com/home',
      });

      const events = adapter.sentEvents();
      expect(events).toHaveLength(1);
      expect(events[0].name).toBe('page_view');
      expect(events[0].params).toMatchObject({
        page_title: 'Home',
        page_path: '/home',
      });
    });

    it('uses client measurement ID by default', async () => {
      const tracker = new PageTracker(client);
      await tracker.trackPageView({ path: '/about' });

      const events = adapter.sentEvents();
      expect(events[0].measurementId).toBe('G-TEST123');
    });

    it('allows override of measurement ID', async () => {
      const tracker = new PageTracker(client);
      await tracker.trackPageView({
        path: '/home',
        measurementId: 'G-OVERRIDE',
      });

      const events = adapter.sentEvents();
      expect(events[0].measurementId).toBe('G-OVERRIDE');
    });
  });

  describe('CommerceTracker', () => {
    it('tracks purchase', async () => {
      const tracker = new CommerceTracker(client);
      await tracker.purchase({
        transactionId: 'T123',
        value: 99.99,
        items: [{ item_id: 'SKU123', quantity: 1 }],
      });

      const events = adapter.sentEvents();
      expect(events).toHaveLength(1);
      expect(events[0].name).toBe('purchase');
      expect(events[0].params).toMatchObject({
        transaction_id: 'T123',
        value: 99.99,
      });
    });

    it('tracks add to cart', async () => {
      const tracker = new CommerceTracker(client);
      await tracker.addToCart({
        items: [{ item_id: 'SKU123', quantity: 1 }],
        value: 49.99,
      });

      const events = adapter.sentEvents();
      expect(events).toHaveLength(1);
      expect(events[0].name).toBe('add_to_cart');
    });

    it('tracks remove from cart', async () => {
      const tracker = new CommerceTracker(client);
      await tracker.removeFromCart({
        items: [{ item_id: 'SKU123', quantity: 1 }],
      });

      const events = adapter.sentEvents();
      expect(events).toHaveLength(1);
      expect(events[0].name).toBe('remove_from_cart');
    });

    it('warns on duplicate purchase', async () => {
      const warn = vi.fn();
      const tracker = new CommerceTracker(client, warn);

      await tracker.purchase({
        transactionId: 'T123',
        items: [],
      });
      await tracker.purchase({
        transactionId: 'T123',
        items: [],
      });

      expect(warn).toHaveBeenCalled();
      expect(adapter.sentEvents()).toHaveLength(1);
    });

    it('uses client measurement ID by default', async () => {
      const tracker = new CommerceTracker(client);
      await tracker.purchase({
        transactionId: 'T123',
        items: [],
      });

      const events = adapter.sentEvents();
      expect(events[0].measurementId).toBe('G-TEST123');
    });
  });

  describe('GATracker', () => {
    it('tracks page view', async () => {
      const tracker = new GATracker(client);
      await tracker.pageView({ path: '/home' });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('page_view');
    });

    it('tracks purchase', async () => {
      const tracker = new GATracker(client);
      await tracker.purchase({
        transactionId: 'T123',
        items: [],
      });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('purchase');
    });

    it('trackPurchase is deprecated but works', async () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const tracker = new GATracker(client);

      await tracker.trackPurchase({
        transactionId: 'T123',
        items: [],
      });

      expect(spy).toHaveBeenCalledWith(expect.stringContaining('deprecated'));
      expect(adapter.sentEvents()[0].name).toBe('purchase');
      spy.mockRestore();
    });

    it('tracks add to cart', async () => {
      const tracker = new GATracker(client);
      await tracker.addToCart({
        items: [{ item_id: 'SKU123' }],
      });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('add_to_cart');
    });

    it('tracks remove from cart', async () => {
      const tracker = new GATracker(client);
      await tracker.removeFromCart({
        items: [{ item_id: 'SKU123' }],
      });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('remove_from_cart');
    });

    it('tracks engagement', async () => {
      const tracker = new GATracker(client);
      await tracker.engagement({
        engagementType: 'scroll',
        value: 5000,
      });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('user_engagement');
      expect(events[0].params).toMatchObject({
        engagement_time_msec: 5000,
        engagement_type: 'scroll',
      });
    });

    it('tracks auth events', async () => {
      const tracker = new GATracker(client);

      await tracker.trackAuth('login', { method: 'google' });
      await tracker.trackAuth('sign_up', { method: 'email' });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('login');
      expect(events[0].params).toEqual({ method: 'google' });
      expect(events[1].name).toBe('sign_up');
      expect(events[1].params).toEqual({ method: 'email' });
    });

    it('tracks custom events', async () => {
      const tracker = new GATracker(client);
      await tracker.trackEvent('custom_event', { foo: 'bar' });

      const events = adapter.sentEvents();
      expect(events[0].name).toBe('custom_event');
      expect(events[0].params).toMatchObject({ foo: 'bar' });
    });

    it('provides access to analytics client', () => {
      const tracker = new GATracker(client);
      expect(tracker.getAnalyticsClient()).toBe(client);
    });

    it('uses measurement ID from params or client', async () => {
      const tracker = new GATracker(client);

      await tracker.pageView({ path: '/', measurementId: 'G-OVERRIDE' });
      await tracker.engagement({ value: 100 });

      const events = adapter.sentEvents();
      expect(events[0].measurementId).toBe('G-OVERRIDE');
      expect(events[1].measurementId).toBe('G-TEST123');
    });
  });
});
