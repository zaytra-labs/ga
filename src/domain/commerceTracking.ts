import { type EventPayload } from '../types/common';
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
} from '../types/events';
import { type TransactionRegistry } from './TransactionRegistry';
import { normalizeItems, sanitizeNumeric } from './utils';

export function buildPurchaseEvent(
  params: PurchaseEventParams,
  registry?: TransactionRegistry,
  onDuplicate: (message: string) => void = console.warn
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for purchase events');
  }
  if (!params.transactionId) {
    throw new Error('transactionId is required for purchase events');
  }

  if (registry) {
    registry.guard(params.transactionId, onDuplicate);
  }

  return {
    name: 'purchase',
    measurementId: params.measurementId,
    params: {
      transaction_id: params.transactionId,
      currency: params.currency ?? 'USD',
      coupon: params.coupon,
      affiliation: params.affiliation,
      ...sanitizeNumeric(params, ['value', 'tax', 'shipping']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildAddToCartEvent(params: CartEventParams): EventPayload {
  return buildCartEvent('add_to_cart', params);
}

export function buildRemoveFromCartEvent(
  params: CartEventParams
): EventPayload {
  return buildCartEvent('remove_from_cart', params);
}

function buildCartEvent(
  name: 'add_to_cart' | 'remove_from_cart',
  params: CartEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for cart events');
  }

  return {
    name,
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildViewCartEvent(params: ViewCartEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for view_cart events');
  }

  return {
    name: 'view_cart',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildBeginCheckoutEvent(
  params: CheckoutEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for begin_checkout events');
  }

  return {
    name: 'begin_checkout',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      coupon: params.coupon,
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildAddPaymentInfoEvent(
  params: PaymentInfoEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for add_payment_info events');
  }

  return {
    name: 'add_payment_info',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      payment_type: params.payment_type,
      coupon: params.coupon,
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildAddShippingInfoEvent(
  params: ShippingInfoEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for add_shipping_info events');
  }

  return {
    name: 'add_shipping_info',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      shipping_tier: params.shipping_tier,
      coupon: params.coupon,
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildViewItemEvent(params: ViewItemEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for view_item events');
  }

  return {
    name: 'view_item',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildViewItemListEvent(
  params: ViewItemListEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for view_item_list events');
  }

  return {
    name: 'view_item_list',
    measurementId: params.measurementId,
    params: {
      item_list_id: params.item_list_id,
      item_list_name: params.item_list_name,
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildSelectItemEvent(
  params: SelectItemEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for select_item events');
  }

  return {
    name: 'select_item',
    measurementId: params.measurementId,
    params: {
      item_list_id: params.item_list_id,
      item_list_name: params.item_list_name,
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildViewPromotionEvent(
  params: PromotionEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for view_promotion events');
  }

  return {
    name: 'view_promotion',
    measurementId: params.measurementId,
    params: {
      promotion_id: params.promotion_id,
      promotion_name: params.promotion_name,
      creative_name: params.creative_name,
      creative_slot: params.creative_slot,
      location_id: params.location_id,
      items: params.items ? normalizeItems(params.items) : undefined,
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildSelectPromotionEvent(
  params: PromotionEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for select_promotion events');
  }

  return {
    name: 'select_promotion',
    measurementId: params.measurementId,
    params: {
      promotion_id: params.promotion_id,
      promotion_name: params.promotion_name,
      creative_name: params.creative_name,
      creative_slot: params.creative_slot,
      location_id: params.location_id,
      items: params.items ? normalizeItems(params.items) : undefined,
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildAddToWishlistEvent(
  params: WishlistEventParams
): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for add_to_wishlist events');
  }

  return {
    name: 'add_to_wishlist',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      ...sanitizeNumeric(params, ['value']),
      items: normalizeItems(params.items),
      ...(params.extraParams ?? {}),
    },
  };
}

export function buildGenerateLeadEvent(params: LeadEventParams): EventPayload {
  if (!params.measurementId) {
    throw new Error('measurementId is required for generate_lead events');
  }

  return {
    name: 'generate_lead',
    measurementId: params.measurementId,
    params: {
      currency: params.currency ?? 'USD',
      ...sanitizeNumeric(params, ['value']),
      ...(params.extraParams ?? {}),
    },
  };
}
