/**
 * Parameters for page view events.
 * @public
 */
export interface PageEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Page title.
   */
  title?: string;
  /**
   * Page path.
   */
  path?: string;
  /**
   * Full page URL.
   */
  location?: string;
  /**
   * Referrer URL.
   */
  referrer?: string;
  /**
   * Page language.
   */
  language?: string;
  /**
   * Additional parameters, e.g. a page type.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for engagement events.
 * @public
 */
export interface EngagementEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Type of engagement.
   */
  engagementType?: string;
  /**
   * Engagement value.
   */
  value?: number;
  /**
   * Engagement method.
   */
  method?: string;
  /**
   * Additional metadata.
   */
  metadata?: Record<string, unknown>;
}

/**
 * Parameters for authentication events (login/sign_up).
 * @public
 */
export interface AuthEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Authentication method (e.g., 'email', 'google', 'facebook').
   */
  method: string;
}

/**
 * Input parameters for commerce items.
 * @public
 */
export interface CommerceItemInput extends Record<string, unknown> {
  /**
   * Unique item identifier.
   */
  item_id: string;
  /**
   * Item name.
   */
  item_name?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Discount amount.
   */
  discount?: number;
  /**
   * Item variant.
   */
  item_variant?: string;
  /**
   * Item price.
   */
  price?: number;
  /**
   * Item quantity.
   */
  quantity?: number;
  [key: string]: unknown;
}

/**
 * Commerce item with required quantity.
 * @public
 */
export interface CommerceItem extends CommerceItemInput {
  /**
   * Item quantity (required).
   */
  quantity: number;
  /**
   * Item price.
   */
  price?: number;
}

/**
 * Parameters for purchase events.
 * @public
 */
export interface PurchaseEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Unique transaction identifier.
   */
  transactionId: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Coupon code applied.
   */
  coupon?: string;
  /**
   * Store or affiliation name.
   */
  affiliation?: string;
  /**
   * Total transaction value.
   */
  value?: number;
  /**
   * Tax amount.
   */
  tax?: number;
  /**
   * Shipping cost.
   */
  shipping?: number;
  /**
   * Array of items purchased.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for add/remove from cart events.
 * @public
 */
export interface CartEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total cart value.
   */
  value?: number;
  /**
   * Array of items in cart.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for view cart events.
 * @public
 */
export interface ViewCartEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total cart value.
   */
  value?: number;
  /**
   * Array of items in cart.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for begin checkout events.
 * @public
 */
export interface CheckoutEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total checkout value.
   */
  value?: number;
  /**
   * Coupon code applied.
   */
  coupon?: string;
  /**
   * Array of items in checkout.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for add payment info events.
 * @public
 */
export interface PaymentInfoEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total value.
   */
  value?: number;
  /**
   * Coupon code applied.
   */
  coupon?: string;
  /**
   * Payment type (e.g., 'credit_card', 'paypal').
   */
  payment_type: string;
  /**
   * Array of items.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for add shipping info events.
 * @public
 */
export interface ShippingInfoEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total value.
   */
  value?: number;
  /**
   * Coupon code applied.
   */
  coupon?: string;
  /**
   * Shipping tier (e.g., 'standard', 'express').
   */
  shipping_tier: string;
  /**
   * Array of items.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for view item events.
 * @public
 */
export interface ViewItemEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Item value.
   */
  value?: number;
  /**
   * Array of items viewed.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for view item list events.
 * @public
 */
export interface ViewItemListEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Item list identifier.
   */
  item_list_id?: string;
  /**
   * Item list name.
   */
  item_list_name?: string;
  /**
   * Array of items in the list.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for select item events.
 * @public
 */
export interface SelectItemEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Item list identifier.
   */
  item_list_id?: string;
  /**
   * Item list name.
   */
  item_list_name?: string;
  /**
   * Array of selected items.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for promotion events (view/select).
 * @public
 */
export interface PromotionEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Promotion identifier.
   */
  promotion_id?: string;
  /**
   * Promotion name.
   */
  promotion_name?: string;
  /**
   * Creative name.
   */
  creative_name?: string;
  /**
   * Creative slot.
   */
  creative_slot?: string;
  /**
   * Location identifier.
   */
  location_id?: string;
  /**
   * Array of items (optional).
   */
  items?: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for add to wishlist events.
 * @public
 */
export interface WishlistEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Total wishlist value.
   */
  value?: number;
  /**
   * Array of items added to wishlist.
   */
  items: CommerceItemInput[];
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for generate lead events.
 * @public
 */
export interface LeadEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Currency code (ISO 4217 format, e.g., 'USD').
   */
  currency?: string;
  /**
   * Lead value.
   */
  value?: number;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for search events.
 * @public
 */
export interface SearchEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Search term.
   */
  search_term: string;
  /**
   * Number of search results.
   */
  number_of_results?: number;
  /**
   * Search category.
   */
  search_category?: string;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for share events.
 * @public
 */
export interface ShareEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Content type (e.g., 'article', 'video').
   */
  content_type: string;
  /**
   * Content identifier.
   */
  content_id: string;
  /**
   * Sharing method (e.g., 'twitter', 'facebook').
   */
  method: string;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for video events (start/progress/complete).
 * @public
 */
export interface VideoEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Video title.
   */
  video_title: string;
  /**
   * Video URL.
   */
  video_url: string;
  /**
   * Video duration in seconds.
   */
  video_duration?: number;
  /**
   * Current playback time in seconds.
   */
  video_current_time?: number;
  /**
   * Playback progress percentage (0-100).
   */
  video_percent?: number;
  /**
   * Video provider (e.g., 'youtube', 'vimeo').
   */
  video_provider?: string;
  /**
   * Whether video is visible.
   */
  visible?: boolean;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for exception/error events.
 * @public
 */
export interface ExceptionEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Error description.
   */
  description: string;
  /**
   * Whether the error is fatal.
   */
  fatal?: boolean;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}

/**
 * Parameters for timing events.
 * @public
 */
export interface TimingEventParams extends Record<string, unknown> {
  measurementId?: string;
  /**
   * Timing name.
   */
  name: string;
  /**
   * Timing value in milliseconds.
   */
  value: number;
  /**
   * Timing category.
   */
  event_category: string;
  /**
   * Timing label (optional).
   */
  event_label?: string;
  /**
   * Additional parameters.
   */
  extraParams?: Record<string, unknown>;
}
