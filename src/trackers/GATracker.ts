import { type AnalyticsClient } from '../core/AnalyticsClient';
import { buildEngagementEvent } from '../domain/engagementTracking';
import { buildLoginEvent, buildSignUpEvent } from '../domain/authTracking';
import { getMeasurementId } from './utils';
import {
  type AuthEventParams,
  type CartEventParams,
  type EngagementEventParams,
  type PageEventParams,
  type PurchaseEventParams,
  type ViewCartEventParams,
  type CheckoutEventParams,
  type PaymentInfoEventParams,
  type ShippingInfoEventParams,
  type ViewItemEventParams,
  type ViewItemListEventParams,
  type SelectItemEventParams,
  type PromotionEventParams,
  type WishlistEventParams,
  type LeadEventParams,
  type SearchEventParams,
  type ShareEventParams,
  type VideoEventParams,
  type ExceptionEventParams,
  type TimingEventParams,
  type CommerceItemInput,
} from '../types/events';
import { type ConsentState, type TrackOptions } from '../types/common';
import { CommerceTracker } from './CommerceTracker';
import { PageTracker } from './PageTracker';
import { ContentTracker } from './ContentTracker';
import { VideoTracker } from './VideoTracker';
import { ErrorTracker } from './ErrorTracker';

/**
 * High-level tracker for Google Analytics 4 events.
 *
 * @remarks
 * Provides convenient methods for tracking common GA4 events including
 * page views, commerce events, content events, video events, and errors.
 * Composes specialized trackers for different event categories.
 *
 * @example
 * ```typescript
 * const tracker = new GATracker(client);
 * await tracker.pageView({ path: '/home' });
 * await tracker.purchase({
 *   transactionId: '123',
 *   value: 99.99,
 *   currency: 'USD',
 *   items: [{ item_id: 'item1', price: 99.99, quantity: 1 }]
 * });
 * ```
 *
 * @public
 */
export class GATracker {
  private readonly pageTracker: PageTracker;
  private readonly commerceTracker: CommerceTracker;
  private readonly contentTracker: ContentTracker;
  private readonly videoTracker: VideoTracker;
  private readonly errorTracker: ErrorTracker;
  private readonly logger: Pick<Console, 'warn'>;

  /**
   * Creates a new GATracker instance.
   *
   * @param client - Analytics client instance.
   * @param logger - Optional logger for warnings.
   */
  constructor(
    private readonly client: AnalyticsClient,
    logger?: Pick<Console, 'warn'>
  ) {
    this.logger = logger ?? console;
    this.pageTracker = new PageTracker(client);
    this.commerceTracker = new CommerceTracker(client, (msg) =>
      this.logger.warn(msg)
    );
    this.contentTracker = new ContentTracker(client);
    this.videoTracker = new VideoTracker(client);
    this.errorTracker = new ErrorTracker(client);
  }

  /**
   * Tracks a page view event.
   *
   * @param params - Page view parameters.
   * @returns Promise that resolves when event is tracked.
   */
  pageView(
    params: Omit<PageEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    return this.pageTracker.trackPageView(params);
  }

  /**
   * Tracks a purchase event.
   *
   * @param params - Purchase parameters including transaction ID and items.
   * @returns Promise that resolves when event is tracked.
   */
  purchase(
    params: Omit<PurchaseEventParams, 'measurementId'> & {
      measurementId?: string;
      transactionId: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.purchase(params);
  }

  /**
   * Tracks a purchase event (deprecated).
   *
   * @deprecated Use {@link GATracker.purchase} instead.
   * @param params - Purchase parameters.
   * @returns Promise that resolves when event is tracked.
   */
  trackPurchase(
    params: Omit<PurchaseEventParams, 'measurementId'> & {
      measurementId?: string;
      transactionId: string;
      items: CommerceItemInput[];
    }
  ) {
    this.logger.warn('[GA] trackPurchase is deprecated. Use purchase()');
    return this.purchase(params);
  }

  addToCart(
    params: Omit<CartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.addToCart(params);
  }

  removeFromCart(
    params: Omit<CartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.removeFromCart(params);
  }

  engagement(
    params: Omit<EngagementEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    return this.client.track(
      buildEngagementEvent({ ...params, measurementId })
    );
  }

  async trackAuth(
    name: 'login' | 'sign_up',
    params: Omit<AuthEventParams, 'measurementId'> & {
      measurementId?: string;
      method: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: AuthEventParams = { ...params, measurementId };
    const builder = name === 'login' ? buildLoginEvent : buildSignUpEvent;
    return this.client.track(builder(fullParams));
  }

  /**
   * Sets the GA4 user ID for subsequent events; `null` clears it.
   */
  setUserId(userId: string | null) {
    this.client.setUserId(userId);
  }

  /**
   * Sets GA4 user properties for subsequent events.
   */
  setUserProperties(
    properties: Record<string, string | number | boolean | null>
  ) {
    this.client.setUserProperties(properties);
  }

  /**
   * Updates Consent Mode state.
   */
  updateConsent(state: ConsentState) {
    this.client.updateConsent(state);
  }

  trackEvent(
    name: string,
    params: Record<string, unknown>,
    options?: TrackOptions
  ) {
    return this.client.track(
      {
        name,
        measurementId: this.client.getState().measurementId,
        params,
      },
      options
    );
  }

  // Commerce events (extended)
  viewCart(
    params: Omit<ViewCartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.viewCart(params);
  }

  beginCheckout(
    params: Omit<CheckoutEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.beginCheckout(params);
  }

  addPaymentInfo(
    params: Omit<PaymentInfoEventParams, 'measurementId'> & {
      measurementId?: string;
      payment_type: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.addPaymentInfo(params);
  }

  addShippingInfo(
    params: Omit<ShippingInfoEventParams, 'measurementId'> & {
      measurementId?: string;
      shipping_tier: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.addShippingInfo(params);
  }

  viewItem(
    params: Omit<ViewItemEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.viewItem(params);
  }

  viewItemList(
    params: Omit<ViewItemListEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.viewItemList(params);
  }

  selectItem(
    params: Omit<SelectItemEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.selectItem(params);
  }

  viewPromotion(
    params: Omit<PromotionEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    return this.commerceTracker.viewPromotion(params);
  }

  selectPromotion(
    params: Omit<PromotionEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    return this.commerceTracker.selectPromotion(params);
  }

  addToWishlist(
    params: Omit<WishlistEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    return this.commerceTracker.addToWishlist(params);
  }

  generateLead(
    params: Omit<LeadEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    return this.commerceTracker.generateLead(params);
  }

  // Content events
  search(
    params: Omit<SearchEventParams, 'measurementId'> & {
      measurementId?: string;
      search_term: string;
    }
  ) {
    return this.contentTracker.search(params);
  }

  share(
    params: Omit<ShareEventParams, 'measurementId'> & {
      measurementId?: string;
      content_type: string;
      content_id: string;
      method: string;
    }
  ) {
    return this.contentTracker.share(params);
  }

  // Video events
  videoStart(
    params: Omit<VideoEventParams, 'measurementId'> & {
      measurementId?: string;
      video_title: string;
      video_url: string;
    }
  ) {
    return this.videoTracker.videoStart(params);
  }

  videoProgress(
    params: Omit<VideoEventParams, 'measurementId'> & {
      measurementId?: string;
      video_title: string;
      video_url: string;
    }
  ) {
    return this.videoTracker.videoProgress(params);
  }

  videoComplete(
    params: Omit<VideoEventParams, 'measurementId'> & {
      measurementId?: string;
      video_title: string;
      video_url: string;
    }
  ) {
    return this.videoTracker.videoComplete(params);
  }

  // Error and timing events
  exception(
    params: Omit<ExceptionEventParams, 'measurementId'> & {
      measurementId?: string;
      description: string;
    }
  ) {
    return this.errorTracker.exception(params);
  }

  timingComplete(
    params: Omit<TimingEventParams, 'measurementId'> & {
      measurementId?: string;
      name: string;
      value: number;
      event_category: string;
    }
  ) {
    return this.errorTracker.timingComplete(params);
  }

  /**
   * Gets the underlying analytics client.
   *
   * @returns Analytics client instance.
   */
  getAnalyticsClient() {
    return this.client;
  }

  /**
   * Destroys the tracker and cleans up resources.
   *
   * @remarks
   * Clears transaction registry and other internal state.
   */
  destroy(): void {
    this.commerceTracker.destroy();
  }
}
