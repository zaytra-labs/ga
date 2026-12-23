import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  buildPageViewEvent,
  buildPurchaseEvent,
  buildAddToCartEvent,
  buildRemoveFromCartEvent,
  buildViewCartEvent,
  buildBeginCheckoutEvent,
  buildAddPaymentInfoEvent,
  buildAddShippingInfoEvent,
  buildViewItemEvent,
  buildViewItemListEvent,
  buildSelectItemEvent,
  buildViewPromotionEvent,
  buildSelectPromotionEvent,
  buildAddToWishlistEvent,
  buildGenerateLeadEvent,
  buildEngagementEvent,
  buildLoginEvent,
  buildSignUpEvent,
  buildSearchEvent,
  buildShareEvent,
  buildVideoStartEvent,
  buildVideoProgressEvent,
  buildVideoCompleteEvent,
  buildExceptionEvent,
  buildTimingCompleteEvent,
  normalizeItems,
  sanitizeNumeric,
  TransactionRegistry,
} from './index';

describe('domain functions', () => {
  let registry: TransactionRegistry;

  beforeEach(() => {
    registry = new TransactionRegistry();
  });

  describe('buildPageViewEvent', () => {
    it('builds page view event with all params', () => {
      const event = buildPageViewEvent({
        measurementId: 'G-TEST123',
        title: 'Home Page',
        path: '/home',
        location: 'https://example.com/home',
        referrer: 'https://google.com',
        language: 'en-US',
      });

      expect(event).toEqual({
        name: 'page_view',
        measurementId: 'G-TEST123',
        params: {
          page_title: 'Home Page',
          page_location: 'https://example.com/home',
          page_path: '/home',
          page_referrer: 'https://google.com',
          language: 'en-US',
        },
      });
    });

    it('uses path as location fallback', () => {
      const event = buildPageViewEvent({
        measurementId: 'G-TEST123',
        path: '/about',
      });

      expect(event.params?.page_location).toBe('/about');
    });

    it('throws if measurementId is missing', () => {
      expect(() =>
        buildPageViewEvent({
          path: '/home',
        } as any)
      ).toThrow('measurementId is required');
    });
  });

  describe('buildPurchaseEvent', () => {
    it('builds purchase event with all params', () => {
      const event = buildPurchaseEvent({
        measurementId: 'G-TEST123',
        transactionId: 'T12345',
        currency: 'EUR',
        value: 99.99,
        tax: 9.99,
        shipping: 5.0,
        coupon: 'SAVE10',
        affiliation: 'Online Store',
        items: [
          {
            item_id: 'SKU123',
            item_name: 'Product',
            price: 99.99,
            quantity: 1,
          },
        ],
      });

      expect(event).toMatchObject({
        name: 'purchase',
        measurementId: 'G-TEST123',
        params: {
          transaction_id: 'T12345',
          currency: 'EUR',
          value: 99.99,
          tax: 9.99,
          shipping: 5.0,
          coupon: 'SAVE10',
          affiliation: 'Online Store',
        },
      });
    });

    it('defaults currency to USD', () => {
      const event = buildPurchaseEvent({
        measurementId: 'G-TEST123',
        transactionId: 'T12345',
        items: [{ item_id: 'SKU123' }],
      });

      expect(event.params?.currency).toBe('USD');
    });

    it('normalizes items', () => {
      const event = buildPurchaseEvent(
        {
          measurementId: 'G-TEST123',
          transactionId: 'T12345',
          items: [{ item_id: 'SKU123', price: 99.999, quantity: 2.7 }],
        },
        registry
      );

      const items = event.params?.items as any[];
      expect(items[0].price).toBe(100);
      expect(items[0].quantity).toBe(2);
    });

    it('throws if measurementId is missing', () => {
      expect(() =>
        buildPurchaseEvent({
          transactionId: 'T12345',
          items: [],
        } as any)
      ).toThrow('measurementId is required');
    });

    it('throws if transactionId is missing', () => {
      expect(() =>
        buildPurchaseEvent({
          measurementId: 'G-TEST123',
          items: [],
        } as any)
      ).toThrow('transactionId is required');
    });

    it('guards against duplicate transactions', () => {
      const warn = vi.fn();
      buildPurchaseEvent(
        {
          measurementId: 'G-TEST123',
          transactionId: 'T12345',
          items: [],
        },
        registry,
        warn
      );
      buildPurchaseEvent(
        {
          measurementId: 'G-TEST123',
          transactionId: 'T12345',
          items: [],
        },
        registry,
        warn
      );

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('duplicate transaction')
      );
    });

    it('includes extra params', () => {
      const event = buildPurchaseEvent(
        {
          measurementId: 'G-TEST123',
          transactionId: 'T12345',
          items: [],
          extraParams: { custom: 'value' },
        },
        registry
      );

      expect(event.params).toMatchObject({ custom: 'value' });
    });
  });

  describe('buildAddToCartEvent', () => {
    it('builds add to cart event', () => {
      const event = buildAddToCartEvent({
        measurementId: 'G-TEST123',
        currency: 'USD',
        value: 49.99,
        items: [{ item_id: 'SKU123', quantity: 1 }],
      });

      expect(event).toMatchObject({
        name: 'add_to_cart',
        measurementId: 'G-TEST123',
        params: {
          currency: 'USD',
          value: 49.99,
        },
      });
    });

    it('defaults currency to USD', () => {
      const event = buildAddToCartEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
      });

      expect(event.params?.currency).toBe('USD');
    });

    it('throws if measurementId is missing', () => {
      expect(() =>
        buildAddToCartEvent({
          items: [],
        } as any)
      ).toThrow('measurementId is required');
    });
  });

  describe('buildRemoveFromCartEvent', () => {
    it('builds remove from cart event', () => {
      const event = buildRemoveFromCartEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
      });

      expect(event.name).toBe('remove_from_cart');
      expect(event.measurementId).toBe('G-TEST123');
    });
  });

  describe('buildEngagementEvent', () => {
    it('builds engagement event with all params', () => {
      const event = buildEngagementEvent({
        measurementId: 'G-TEST123',
        engagementType: 'scroll',
        value: 5000,
        method: 'auto',
        metadata: { depth: '75%' },
      });

      expect(event).toEqual({
        name: 'user_engagement',
        measurementId: 'G-TEST123',
        params: {
          engagement_time_msec: 5000,
          engagement_type: 'scroll',
          method: 'auto',
          metadata: { depth: '75%' },
        },
      });
    });

    it('throws if measurementId is missing', () => {
      expect(() => buildEngagementEvent({} as any)).toThrow(
        'measurementId is required'
      );
    });
  });

  describe('buildLoginEvent', () => {
    it('builds login event', () => {
      const event = buildLoginEvent({
        measurementId: 'G-TEST123',
        method: 'google',
      });

      expect(event).toEqual({
        name: 'login',
        measurementId: 'G-TEST123',
        params: { method: 'google' },
      });
    });

    it('throws if measurementId is missing', () => {
      expect(() => buildLoginEvent({ method: 'email' } as any)).toThrow(
        'measurementId is required'
      );
    });
  });

  describe('buildSignUpEvent', () => {
    it('builds sign up event', () => {
      const event = buildSignUpEvent({
        measurementId: 'G-TEST123',
        method: 'email',
      });

      expect(event).toEqual({
        name: 'sign_up',
        measurementId: 'G-TEST123',
        params: { method: 'email' },
      });
    });

    it('throws if measurementId is missing', () => {
      expect(() => buildSignUpEvent({ method: 'email' } as any)).toThrow(
        'measurementId is required'
      );
    });
  });

  describe('normalizeItems', () => {
    it('normalizes quantities', () => {
      const items = normalizeItems([
        { item_id: '1', quantity: 2.7 },
        { item_id: '2', quantity: 0 },
        { item_id: '3', quantity: -5 },
        { item_id: '4' }, // undefined
      ]);

      expect(items[0].quantity).toBe(2);
      expect(items[1].quantity).toBe(1); // min 1
      expect(items[2].quantity).toBe(1); // min 1
      expect(items[3].quantity).toBe(1); // default 1
    });

    it('normalizes prices', () => {
      const items = normalizeItems([
        { item_id: '1', price: 99.999 },
        { item_id: '2', price: 10.1 },
        { item_id: '3', price: Infinity },
        { item_id: '4' }, // undefined
      ]);

      expect(items[0].price).toBe(100);
      expect(items[1].price).toBe(10.1);
      expect(items[2].price).toBeUndefined();
      expect(items[3].price).toBeUndefined();
    });

    it('preserves other properties', () => {
      const items = normalizeItems([
        {
          item_id: 'SKU123',
          item_name: 'Product',
          currency: 'USD',
          discount: 10,
          custom_prop: 'value',
        },
      ]);

      expect(items[0]).toMatchObject({
        item_id: 'SKU123',
        item_name: 'Product',
        currency: 'USD',
        discount: 10,
        custom_prop: 'value',
      });
    });
  });

  describe('sanitizeNumeric', () => {
    it('extracts finite numbers', () => {
      const result = sanitizeNumeric({ value: 99.99, tax: 10, shipping: 5 }, [
        'value',
        'tax',
        'shipping',
      ]);

      expect(result).toEqual({
        value: 99.99,
        tax: 10,
        shipping: 5,
      });
    });

    it('filters out non-numeric values', () => {
      const result = sanitizeNumeric(
        {
          value: 99.99,
          invalid: 'string',
          infinity: Infinity,
          nan: NaN,
        },
        ['value', 'invalid', 'infinity', 'nan']
      );

      expect(result).toEqual({ value: 99.99 });
    });

    it('handles missing keys', () => {
      const result = sanitizeNumeric(
        { value: 99.99 } as Record<string, unknown>,
        ['value', 'missing' as any]
      );

      expect(result).toEqual({ value: 99.99 });
    });
  });

  describe('TransactionRegistry', () => {
    it('warns on duplicate transaction', () => {
      const warn = vi.fn();
      registry.guard('T123', warn);
      registry.guard('T123', warn);

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('duplicate transaction')
      );
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('T123'));
    });

    it('keeps claimed transactions in the given storage', () => {
      const store = new Map<string, string>();
      const storage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      };
      expect(new TransactionRegistry(undefined, storage).claim('T1')).toBe(
        true
      );
      // A new registry, as after a page reload, reads the stored ID
      expect(new TransactionRegistry(undefined, storage).claim('T1')).toBe(
        false
      );
    });

    it('merges newer IDs before persisting and expires them without background timers', () => {
      vi.useFakeTimers();
      try {
        let data = '{}';
        const storage = {
          getItem: () => data,
          setItem: (_key: string, value: string) => {
            data = value;
          },
        };
        const first = new TransactionRegistry(100, storage);
        const second = new TransactionRegistry(100, storage);
        first.add('first');
        vi.advanceTimersByTime(60);
        second.add('second');
        first.add('third');
        expect(Object.keys(JSON.parse(data)).sort()).toEqual([
          'first',
          'second',
          'third',
        ]);
        vi.advanceTimersByTime(50);
        second.add('fourth');
        expect(Object.keys(JSON.parse(data)).sort()).toEqual([
          'fourth',
          'second',
          'third',
        ]);
        expect(first.has('first')).toBe(false);
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('does not warn on unique transactions', () => {
      const warn = vi.fn();
      registry.guard('T123', warn);
      registry.guard('T456', warn);

      expect(warn).not.toHaveBeenCalled();
    });

    it('uses console.warn by default', () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      registry.guard('T123');
      registry.guard('T123');

      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });

    it('has() checks for transaction', () => {
      expect(registry.has('T123')).toBe(false);
      registry.add('T123');
      expect(registry.has('T123')).toBe(true);
    });

    it('clear() removes all transactions', () => {
      registry.add('T123');
      registry.add('T456');
      registry.clear();
      expect(registry.has('T123')).toBe(false);
      expect(registry.has('T456')).toBe(false);
    });
  });

  describe('buildViewCartEvent', () => {
    it('builds view cart event', () => {
      const event = buildViewCartEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123', price: 29.99 }],
        value: 29.99,
      });

      expect(event.name).toBe('view_cart');
      expect(event.measurementId).toBe('G-TEST123');
      expect(event.params?.currency).toBe('USD');
    });
  });

  describe('buildBeginCheckoutEvent', () => {
    it('builds begin checkout event', () => {
      const event = buildBeginCheckoutEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
        value: 99.99,
        coupon: 'SAVE10',
      });

      expect(event.name).toBe('begin_checkout');
      expect(event.params?.value).toBe(99.99);
      expect(event.params?.coupon).toBe('SAVE10');
    });
  });

  describe('buildAddPaymentInfoEvent', () => {
    it('builds add payment info event', () => {
      const event = buildAddPaymentInfoEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
        payment_type: 'credit_card',
        value: 99.99,
      });

      expect(event.name).toBe('add_payment_info');
      expect(event.params?.payment_type).toBe('credit_card');
    });
  });

  describe('buildAddShippingInfoEvent', () => {
    it('builds add shipping info event', () => {
      const event = buildAddShippingInfoEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
        shipping_tier: 'express',
        value: 10.0,
      });

      expect(event.name).toBe('add_shipping_info');
      expect(event.params?.shipping_tier).toBe('express');
    });
  });

  describe('buildViewItemEvent', () => {
    it('builds view item event', () => {
      const event = buildViewItemEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123', item_name: 'Product' }],
        value: 49.99,
      });

      expect(event.name).toBe('view_item');
      expect(event.measurementId).toBe('G-TEST123');
    });
  });

  describe('buildViewItemListEvent', () => {
    it('builds view item list event', () => {
      const event = buildViewItemListEvent({
        measurementId: 'G-TEST123',
        item_list_id: 'related_products',
        item_list_name: 'Related Products',
        items: [{ item_id: 'SKU123' }, { item_id: 'SKU456' }],
      });

      expect(event.name).toBe('view_item_list');
      expect(event.params?.item_list_id).toBe('related_products');
      expect(event.params?.item_list_name).toBe('Related Products');
    });
  });

  describe('buildSelectItemEvent', () => {
    it('builds select item event', () => {
      const event = buildSelectItemEvent({
        measurementId: 'G-TEST123',
        item_list_id: 'search_results',
        items: [{ item_id: 'SKU123' }],
      });

      expect(event.name).toBe('select_item');
      expect(event.params?.item_list_id).toBe('search_results');
    });
  });

  describe('buildViewPromotionEvent', () => {
    it('builds view promotion event', () => {
      const event = buildViewPromotionEvent({
        measurementId: 'G-TEST123',
        promotion_id: 'PROMO123',
        promotion_name: 'Summer Sale',
        creative_name: 'banner_1',
      });

      expect(event.name).toBe('view_promotion');
      expect(event.params?.promotion_id).toBe('PROMO123');
      expect(event.params?.promotion_name).toBe('Summer Sale');
    });
  });

  describe('buildSelectPromotionEvent', () => {
    it('builds select promotion event', () => {
      const event = buildSelectPromotionEvent({
        measurementId: 'G-TEST123',
        promotion_id: 'PROMO123',
        promotion_name: 'Summer Sale',
      });

      expect(event.name).toBe('select_promotion');
      expect(event.params?.promotion_id).toBe('PROMO123');
    });
  });

  describe('buildAddToWishlistEvent', () => {
    it('builds add to wishlist event', () => {
      const event = buildAddToWishlistEvent({
        measurementId: 'G-TEST123',
        items: [{ item_id: 'SKU123' }],
        value: 59.99,
      });

      expect(event.name).toBe('add_to_wishlist');
      expect(event.measurementId).toBe('G-TEST123');
    });
  });

  describe('buildGenerateLeadEvent', () => {
    it('builds generate lead event', () => {
      const event = buildGenerateLeadEvent({
        measurementId: 'G-TEST123',
        value: 100,
        currency: 'USD',
      });

      expect(event.name).toBe('generate_lead');
      expect(event.params?.value).toBe(100);
      expect(event.params?.currency).toBe('USD');
    });
  });

  describe('buildSearchEvent', () => {
    it('builds search event', () => {
      const event = buildSearchEvent({
        measurementId: 'G-TEST123',
        search_term: 'laptop',
        number_of_results: 42,
        search_category: 'electronics',
      });

      expect(event.name).toBe('search');
      expect(event.params?.search_term).toBe('laptop');
      expect(event.params?.number_of_results).toBe(42);
    });
  });

  describe('buildShareEvent', () => {
    it('builds share event', () => {
      const event = buildShareEvent({
        measurementId: 'G-TEST123',
        content_type: 'article',
        content_id: 'article_123',
        method: 'twitter',
      });

      expect(event.name).toBe('share');
      expect(event.params?.content_type).toBe('article');
      expect(event.params?.method).toBe('twitter');
    });
  });

  describe('buildVideoStartEvent', () => {
    it('builds video start event', () => {
      const event = buildVideoStartEvent({
        measurementId: 'G-TEST123',
        video_title: 'Product Demo',
        video_url: 'https://example.com/video.mp4',
        video_duration: 120,
      });

      expect(event.name).toBe('video_start');
      expect(event.params?.video_title).toBe('Product Demo');
      expect(event.params?.video_url).toBe('https://example.com/video.mp4');
    });
  });

  describe('buildVideoProgressEvent', () => {
    it('builds video progress event', () => {
      const event = buildVideoProgressEvent({
        measurementId: 'G-TEST123',
        video_title: 'Product Demo',
        video_url: 'https://example.com/video.mp4',
        video_current_time: 30,
        video_percent: 25,
      });

      expect(event.name).toBe('video_progress');
      expect(event.params?.video_current_time).toBe(30);
      expect(event.params?.video_percent).toBe(25);
    });
  });

  describe('buildVideoCompleteEvent', () => {
    it('builds video complete event', () => {
      const event = buildVideoCompleteEvent({
        measurementId: 'G-TEST123',
        video_title: 'Product Demo',
        video_url: 'https://example.com/video.mp4',
      });

      expect(event.name).toBe('video_complete');
      expect(event.measurementId).toBe('G-TEST123');
    });
  });

  describe('buildExceptionEvent', () => {
    it('builds exception event', () => {
      const event = buildExceptionEvent({
        measurementId: 'G-TEST123',
        description: 'Network error',
        fatal: true,
      });

      expect(event.name).toBe('exception');
      expect(event.params?.description).toBe('Network error');
      expect(event.params?.fatal).toBe(true);
    });

    it('defaults fatal to false', () => {
      const event = buildExceptionEvent({
        measurementId: 'G-TEST123',
        description: 'Minor issue',
      });

      expect(event.params?.fatal).toBe(false);
    });
  });

  describe('buildTimingCompleteEvent', () => {
    it('builds timing complete event', () => {
      const event = buildTimingCompleteEvent({
        measurementId: 'G-TEST123',
        name: 'page_load',
        value: 1234,
        event_category: 'performance',
        event_label: 'homepage',
      });

      expect(event.name).toBe('timing_complete');
      expect(event.params?.name).toBe('page_load');
      expect(event.params?.value).toBe(1234);
      expect(event.params?.event_category).toBe('performance');
    });
  });
});
