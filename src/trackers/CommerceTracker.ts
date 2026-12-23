import { type AnalyticsClient } from '../core/AnalyticsClient';
import {
  buildAddToCartEvent,
  buildPurchaseEvent,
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
} from '../domain/commerceTracking';
import {
  type CartEventParams,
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
  type CommerceItemInput,
} from '../types/events';
import { TransactionRegistry } from '../domain/TransactionRegistry';
import { getMeasurementId } from './utils';

/**
 * Tracker for commerce/ecommerce events.
 *
 * @remarks
 * Handles all GA4 ecommerce events including purchases, cart operations,
 * checkout steps, item views, promotions, and leads. Manages transaction
 * registry to prevent duplicate purchase events.
 *
 * @public
 */
export class CommerceTracker {
  private readonly transactionRegistry: TransactionRegistry;
  private readonly pending = new Map<string, Promise<void>>();

  /**
   * Creates a new CommerceTracker instance.
   *
   * @param client - Analytics client instance.
   * @param onDuplicateWarning - Callback for duplicate transaction warnings.
   */
  constructor(
    private readonly client: AnalyticsClient,
    private readonly onDuplicateWarning: (
      message: string
    ) => void = console.warn
  ) {
    this.transactionRegistry = new TransactionRegistry(
      undefined,
      client.getConfig().transactionStorage
    );
  }

  /**
   * Tracks a purchase once per transaction ID; a duplicate within the TTL is not
   * sent. The queue is flushed at once: a redirect may follow the purchase.
   */
  async purchase(
    params: Omit<PurchaseEventParams, 'measurementId'> & {
      measurementId?: string;
      transactionId: string;
      items: CommerceItemInput[];
    }
  ) {
    if (this.client.getState().disabled) {
      return;
    }
    const { transactionId } = params;
    const pending = this.pending.get(transactionId);
    if (pending) {
      return pending;
    }
    if (this.transactionRegistry.has(transactionId)) {
      this.onDuplicateWarning(
        `[GA] duplicate transaction not sent: ${transactionId}`
      );
      return;
    }

    const payload = buildPurchaseEvent({
      ...params,
      measurementId: getMeasurementId(params, this.client),
    });
    const sending = this.client.track(payload, { forceFlush: true });
    this.pending.set(transactionId, sending);
    try {
      await sending;
      this.transactionRegistry.add(transactionId);
    } finally {
      this.pending.delete(transactionId);
    }
  }

  addToCart(
    params: Omit<CartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: CartEventParams = { ...params, measurementId };
    return this.client.track(buildAddToCartEvent(fullParams));
  }

  removeFromCart(
    params: Omit<CartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: CartEventParams = { ...params, measurementId };
    return this.client.track(buildRemoveFromCartEvent(fullParams));
  }

  viewCart(
    params: Omit<ViewCartEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ViewCartEventParams = { ...params, measurementId };
    return this.client.track(buildViewCartEvent(fullParams));
  }

  beginCheckout(
    params: Omit<CheckoutEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: CheckoutEventParams = { ...params, measurementId };
    return this.client.track(buildBeginCheckoutEvent(fullParams));
  }

  addPaymentInfo(
    params: Omit<PaymentInfoEventParams, 'measurementId'> & {
      measurementId?: string;
      payment_type: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: PaymentInfoEventParams = { ...params, measurementId };
    return this.client.track(buildAddPaymentInfoEvent(fullParams));
  }

  addShippingInfo(
    params: Omit<ShippingInfoEventParams, 'measurementId'> & {
      measurementId?: string;
      shipping_tier: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ShippingInfoEventParams = { ...params, measurementId };
    return this.client.track(buildAddShippingInfoEvent(fullParams));
  }

  viewItem(
    params: Omit<ViewItemEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ViewItemEventParams = { ...params, measurementId };
    return this.client.track(buildViewItemEvent(fullParams));
  }

  viewItemList(
    params: Omit<ViewItemListEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: ViewItemListEventParams = { ...params, measurementId };
    return this.client.track(buildViewItemListEvent(fullParams));
  }

  selectItem(
    params: Omit<SelectItemEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: SelectItemEventParams = { ...params, measurementId };
    return this.client.track(buildSelectItemEvent(fullParams));
  }

  viewPromotion(
    params: Omit<PromotionEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: PromotionEventParams = { ...params, measurementId };
    return this.client.track(buildViewPromotionEvent(fullParams));
  }

  selectPromotion(
    params: Omit<PromotionEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: PromotionEventParams = { ...params, measurementId };
    return this.client.track(buildSelectPromotionEvent(fullParams));
  }

  addToWishlist(
    params: Omit<WishlistEventParams, 'measurementId'> & {
      measurementId?: string;
      items: CommerceItemInput[];
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: WishlistEventParams = { ...params, measurementId };
    return this.client.track(buildAddToWishlistEvent(fullParams));
  }

  generateLead(
    params: Omit<LeadEventParams, 'measurementId'> & {
      measurementId?: string;
    }
  ) {
    const measurementId = getMeasurementId(params, this.client);
    const fullParams: LeadEventParams = { ...params, measurementId };
    return this.client.track(buildGenerateLeadEvent(fullParams));
  }

  /**
   * Destroys the tracker and clears transaction registry.
   */
  destroy(): void {
    this.transactionRegistry.clear();
  }
}
