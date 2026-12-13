import type { ProductSizeKey, ProductSizeOption } from '../shared/productSizes';

export type OrderStatus = import('../shared/accountOrderRules').FulfilmentStatus;

export interface RibbonBouquet {
  id: string;
  title: string;
  price: number;
  originalPrice?: number;
  deliveryCost?: number;
  stockLeft?: number;
  parcelHeightCm?: number;
  parcelWidthCm?: number;
  parcelLengthCm?: number;
  parcelWeightGrams?: number;
  imageUrl: string;
  description: string;
  seoTitle?: string;
  seoDescription?: string;
  imageAlt?: string;
  ribbonColors: string[];
  ribbonMaterial: string;
  flowerCount: number;
  sizeOptions?: ProductSizeOption[];
  category: string;
  whatsInside?: string[];
  featured?: boolean;
  featuredSize?: ProductSizeKey;
  inStock: boolean;
  createdAt: string;
}

export interface CartItem {
  bouquet: RibbonBouquet;
  quantity: number;
  selectedSize?: ProductSizeKey;
}

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  alternativePhone?: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  deliveryDate: string;
  deliveryTimeSlot?: string;
  specialInstructions?: string;
  giftNote?: string;
}

export interface CustomOrderDetails {
  size?: ProductSizeKey;
  occasion: string;
  flowerCount: number;
  flowerColors: string;
  wrapperColor: string;
  wrapperType: 'paper' | 'net' | 'waterproof' | 'mixed' | 'other';
  wrapperCount?: number;
  decorations?: Record<'gypsy' | 'glitter' | 'customMessage' | 'customDecoration', boolean>;
  customDecoration?: string;
  customMessage?: string;
  callTimeSlot?: string;
  deliveryCharge?: number;
  finalPrice?: number;
  finalPriceSetAt?: string;
  quoteConsent?: import('../shared/orderConsent').CustomQuoteConsent;
  referenceImageUrl?: string;
  referenceImagePublicId?: string;
  referenceImageExpiresAt?: string;
  gypsy: boolean;
  glitter: boolean;
  extraNotes: string;
  estimatedMin: number;
  estimatedMax: number;
  pricingEstimateComplete?: boolean;
}

export interface Order {
  customerId?:string;authenticatedCustomer?:boolean;
  orderMailEvents?: import('../shared/orderMail').OrderMailEvent[];
  orderMailState?: Partial<Record<import('../shared/orderMail').OrderMailEvent,import('../shared/orderMail').OrderMailState>>;
  orderConsent?: import('../shared/orderConsent').OrderConsent;
  rewardGift?:{versionId:string;tierId:string;productId:string;title:string;size?:string};
  cancelledBy?:'customer'|'admin';cancelledAt?:string;cancellationReason?:string;refundPending?:boolean;stockReserved?:boolean;
  deliveredAt?:string;shippedAt?:string;
  deliveryFailure?:{state:'requesting_reattempt'|'reattempt_requested'|'needs_reconciliation'|'customer_rejection_verified';firstEventAt:string;firstCode:string;reattemptAt?:string;updatedAt:string;verificationNote?:string;secondEventAt?:string};
  delayedCancellation?:{kind?:'delay'|'failed_delivery'|'lost_parcel';status:import('../shared/accountOrderRules').DelayedCancelStatus;requestedAt:string;reviewDueAt:string;shippedAt?:string;previousKind?:'delay'|'failed_delivery'|'lost_parcel';paymentReviewRequired?:boolean;reason:string;updatedAt?:string;decisionReason?:string;rtoReference?:string;returnReceivedAt?:string;lostAt?:string;refundDueAt?:string;amount?:number;method?:'UPI'|'Bank transfer';transactionRef?:string;transferredAt?:string};
  refundPayout?:{version:string;method:'UPI'|'Bank transfer';masked:string;updatedAt:string};
  paymentProgress?:import('../shared/accountOrderRules').PaymentProgress;
  exchangeRequest?:{reason:string;details:string;status:import('../shared/accountOrderRules').ExchangeStatus;requestedAt:string;updatedAt?:string};
  refundRequest?:{kind?:'pre_dispatch';reason:string;details:string;status:import('../shared/accountOrderRules').RefundStatus;requestedAt:string;updatedAt?:string;reviewDueAt:string;pickupDueAt?:string;refundDueAt?:string;approvedAt?:string;pickedUpAt?:string;returnReceivedAt?:string;returnWaybill?:string;reverseBookingState?:'booking'|'booked'|'needs_reconciliation';reverseClientId?:string;reverseEnvironment?:string;reverseTrackingStatus?:string;reverseTrackingAt?:string;decisionReason?:string;evidenceReceived?:boolean;amount?:number;method?:'UPI'|'Bank transfer';transactionRef?:string;transferredAt?:string};
  returnRequest?:{reason:string;details:string;status:string;requestedAt:string};
  deliveryMode?: import('../shared/deliveryModes').DeliveryMode;
  shippingEstimate?: {deliveryMode?:import('../shared/deliveryModes').DeliveryMode;preparationDays?:number;transitDays?:number|null;estimatedDeliveryDate?:string|null;estimatedDispatchDate?:string;shippingCharge:number|null;localDelivery?:boolean;parcel?:import('../shared/parcelShipping').Parcel;chargeableWeightGrams:number;quotedAt:string};
  courierShipment?: {state:string;provider?:string;clientOrderId?:string;trackingCode?:string;trackingStatus?:string;trackingEventAt?:string;trackingHistory?:{code:string;label:string;at:string}[];promisedDeliveryDate?:string|null;waybill?:string;pickupId?:string;estimatedCourierFee:number;customerDeliveryFee:number;environment:string;parcel:import('../shared/parcelShipping').Parcel};
  orderType?: 'Standard' | 'Custom';
  customerEmail?: string;
  customDetails?: CustomOrderDetails;
  id: string;
  orderNumber: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  codHandlingCharge?: number;
  totalAmount: number;
  couponCode?: string;
  discountAmount?: number;
  customer: CustomerDetails;
  payment: {
    method: 'PREPAID' | 'CONTACT_LATER' | 'ONLINE' | 'COD' | 'UPI_QR' | 'UPI_ID';
    upiIdUsed?: string;
    transactionRef?: string;
    expiresAt?: string;
    submittedAt?: string;
    paymentStatus: 'Awaiting Payment' | 'Awaiting Confirmation' | 'Verified' | 'Refunded' | 'Pending on Delivery' | 'Not Required';
    paidAt: string;
  };
}

export interface UserAccount {
  marketingPreference?:import('../shared/marketingConsent').MarketingPreference;
  firstName?:string;lastName?:string;alternativePhone?:string;birthDate?:string;accountDeletion?:{requestedAt:string;dueAt:string};rewardRestriction?:{reason:string;restrictedAt?:string};
  avatarUrl?:string;
  bannedUntil?:string;customerId?:string;
  addresses?: string[];
  savedDeliveryAddresses?: import('../shared/deliveryAddress').SavedDeliveryAddress[];
  id: string;
  name: string;
  email: string;
  password?: string;
  isVerified?: boolean;
  phone?: string;
  address?: string;
  createdAt: string;
}

export interface Coupon {
  publicOffer?:boolean;
  singleUse?:boolean;
  batchId?:string;
  redeemedAt?:string;
  redeemedOrderId?:string;
  redeemedOrderNumber?:string;
  redeemedCustomerId?:string;
  redeemedCustomerEmail?:string;
  id: string;
  code: string;
  discountType: 'PERCENT' | 'AMOUNT' | 'SELL_AT';
  discountValue: number;
  expiresAt: string;
  applicableProductIds: string[];
  freeDelivery?: boolean;
  freeDeliveryPinCodes?: string[]; // Empty means all serviceable PIN codes.
  usageLimitPerCustomer?: number;
  firstOrderOnly?: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettings {
  logoUrl?: string;
  storeName: string;
  tagline: string;
  ownerEmail: string;
  upiId: string;
  upiName: string;
  prepaidPaymentHours?: number;
  prepaidQrUrl?: string;
  phone: string;
  whatsapp: string;
  city: string;
  address: string;
  deliveryFee: number;
  codHandlingCharge?: number;
  freeDeliveryThreshold: number;
  preparationDays?: number;
  standardDeliveryEnabled?: boolean;
  expressDeliveryEnabled?: boolean;
  customSizeFlowers?: Record<ProductSizeKey, number>;
  customPricing?: import('../shared/customPricing').CustomPricingSettings;
  productCategories?: string[];
}
