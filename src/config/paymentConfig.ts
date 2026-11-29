import { BrandSettings, OrderStatus, PaymentSettingsConfig } from '../types';

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettingsConfig = {
  version: 1,
  razorpayEnabled: true,
  checkoutMode: 'test',
  currency: 'INR',
  enabledMethods: {
    upi: true,
    cards: true,
    netbanking: true,
    wallets: true,
    emi: false,
    paylater: false,
  },
  codEnabled: false,
  codMaxAmount: 15000,
  codFee: 0,
  bankTransferEnabled: true,
  bankTransferInstructions:
    'Institutional NEFT / RTGS / IMPS accepted against Proforma Invoice. Share the 12-digit UTR reference during checkout or in My Orders for finance team reconciliation.',
  shippingFee: 0,
  freeShippingThreshold: 0,
  taxLabel: 'GST',
  taxPercent: 0,
  defaultHsnCode: '6205',
  legalBusinessName: 'CHOUDHARY & SONS',
  businessGstin: '',
  businessPan: '',
  businessState: 'Delhi',
  businessAddress: 'Industrial Apparel Division, New Delhi, India',
  invoicePrefix: 'CS-INV',
  invoiceTerms:
    '1. Goods remain subject to institutional specification and size-set approval.\n2. All disputes subject to Delhi jurisdiction.\n3. Please retain this GST Tax Invoice for warranty, returns, and accounting audit.',
  checkoutThemeColor: '#000000',
  checkoutSuccessHeadline: 'Order & Payment Confirmed',
  checkoutSuccessMessage:
    'Thank you for ordering with CHOUDHARY & SONS. Your payment is verified and our production desk has queued your order.',
  checkoutFailureMessage:
    'Your payment was not completed. No funds were captured, or if debited by your bank, they will auto-refund within 3–5 business days. You may safely retry payment now.',
  paymentInstructions:
    'Pay seamlessly via UPI (Google Pay, PhonePe, Paytm, BHIM), Credit/Debit Cards, NetBanking, or Corporate Bank Transfer.',
  cancellationPolicySummary:
    'Orders may be requested for cancellation prior to dispatch from our manufacturing facility.',
  refundPolicySummary:
    'Verified online payments are refunded directly back to the original payment method via Razorpay within 5–7 business days of approval.',
};

export function normalizePaymentSettingsConfig(
  raw?: Partial<PaymentSettingsConfig> | null,
  brandSettings?: Partial<BrandSettings> | null
): PaymentSettingsConfig {
  const input = raw || {};
  const fallbackTaxLabel =
    typeof input.taxLabel === 'string'
      ? input.taxLabel
      : typeof brandSettings?.defaultTaxLabel === 'string' && brandSettings.defaultTaxLabel.trim()
        ? brandSettings.defaultTaxLabel.trim()
        : DEFAULT_PAYMENT_SETTINGS.taxLabel;
  const fallbackTaxPercent =
    typeof input.taxPercent === 'number' && Number.isFinite(input.taxPercent)
      ? Math.max(0, Math.min(100, input.taxPercent))
      : typeof brandSettings?.defaultTaxPercent === 'number' &&
          Number.isFinite(brandSettings.defaultTaxPercent)
        ? Math.max(0, Math.min(100, brandSettings.defaultTaxPercent))
        : DEFAULT_PAYMENT_SETTINGS.taxPercent;

  return {
    version: 1,
    razorpayEnabled:
      typeof input.razorpayEnabled === 'boolean'
        ? input.razorpayEnabled
        : DEFAULT_PAYMENT_SETTINGS.razorpayEnabled,
    checkoutMode: input.checkoutMode === 'live' ? 'live' : 'test',
    currency: 'INR',
    enabledMethods: {
      upi: input.enabledMethods?.upi !== false,
      cards: input.enabledMethods?.cards !== false,
      netbanking: input.enabledMethods?.netbanking !== false,
      wallets: input.enabledMethods?.wallets !== false,
      emi: input.enabledMethods?.emi === true,
      paylater: input.enabledMethods?.paylater === true,
    },
    codEnabled: input.codEnabled === true,
    codMaxAmount:
      typeof input.codMaxAmount === 'number' && Number.isFinite(input.codMaxAmount)
        ? Math.max(0, input.codMaxAmount)
        : DEFAULT_PAYMENT_SETTINGS.codMaxAmount,
    codFee:
      typeof input.codFee === 'number' && Number.isFinite(input.codFee)
        ? Math.max(0, input.codFee)
        : DEFAULT_PAYMENT_SETTINGS.codFee,
    bankTransferEnabled:
      typeof input.bankTransferEnabled === 'boolean'
        ? input.bankTransferEnabled
        : DEFAULT_PAYMENT_SETTINGS.bankTransferEnabled,
    bankTransferInstructions:
      typeof input.bankTransferInstructions === 'string' && input.bankTransferInstructions.trim()
        ? input.bankTransferInstructions.trim()
        : DEFAULT_PAYMENT_SETTINGS.bankTransferInstructions,
    shippingFee:
      typeof input.shippingFee === 'number' && Number.isFinite(input.shippingFee)
        ? Math.max(0, input.shippingFee)
        : DEFAULT_PAYMENT_SETTINGS.shippingFee,
    freeShippingThreshold:
      typeof input.freeShippingThreshold === 'number' &&
      Number.isFinite(input.freeShippingThreshold)
        ? Math.max(0, input.freeShippingThreshold)
        : DEFAULT_PAYMENT_SETTINGS.freeShippingThreshold,
    taxLabel: fallbackTaxLabel,
    taxPercent: fallbackTaxPercent,
    defaultHsnCode:
      typeof input.defaultHsnCode === 'string' && input.defaultHsnCode.trim()
        ? input.defaultHsnCode.trim()
        : DEFAULT_PAYMENT_SETTINGS.defaultHsnCode,
    legalBusinessName:
      typeof input.legalBusinessName === 'string' && input.legalBusinessName.trim()
        ? input.legalBusinessName.trim()
        : DEFAULT_PAYMENT_SETTINGS.legalBusinessName,
    businessGstin:
      typeof input.businessGstin === 'string' ? input.businessGstin.trim().toUpperCase() : '',
    businessPan:
      typeof input.businessPan === 'string' ? input.businessPan.trim().toUpperCase() : '',
    businessState:
      typeof input.businessState === 'string' && input.businessState.trim()
        ? input.businessState.trim()
        : DEFAULT_PAYMENT_SETTINGS.businessState,
    businessAddress:
      typeof input.businessAddress === 'string' && input.businessAddress.trim()
        ? input.businessAddress.trim()
        : typeof brandSettings?.officeAddress === 'string' && brandSettings.officeAddress.trim()
          ? brandSettings.officeAddress.trim()
          : DEFAULT_PAYMENT_SETTINGS.businessAddress,
    invoicePrefix:
      typeof input.invoicePrefix === 'string' && input.invoicePrefix.trim()
        ? input.invoicePrefix.trim().toUpperCase()
        : DEFAULT_PAYMENT_SETTINGS.invoicePrefix,
    invoiceTerms:
      typeof input.invoiceTerms === 'string' && input.invoiceTerms.trim()
        ? input.invoiceTerms.trim()
        : DEFAULT_PAYMENT_SETTINGS.invoiceTerms,
    checkoutThemeColor:
      typeof input.checkoutThemeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(input.checkoutThemeColor)
        ? input.checkoutThemeColor
        : DEFAULT_PAYMENT_SETTINGS.checkoutThemeColor,
    checkoutSuccessHeadline:
      typeof input.checkoutSuccessHeadline === 'string' && input.checkoutSuccessHeadline.trim()
        ? input.checkoutSuccessHeadline.trim()
        : DEFAULT_PAYMENT_SETTINGS.checkoutSuccessHeadline,
    checkoutSuccessMessage:
      typeof input.checkoutSuccessMessage === 'string' && input.checkoutSuccessMessage.trim()
        ? input.checkoutSuccessMessage.trim()
        : DEFAULT_PAYMENT_SETTINGS.checkoutSuccessMessage,
    checkoutFailureMessage:
      typeof input.checkoutFailureMessage === 'string' && input.checkoutFailureMessage.trim()
        ? input.checkoutFailureMessage.trim()
        : DEFAULT_PAYMENT_SETTINGS.checkoutFailureMessage,
    paymentInstructions:
      typeof input.paymentInstructions === 'string' && input.paymentInstructions.trim()
        ? input.paymentInstructions.trim()
        : DEFAULT_PAYMENT_SETTINGS.paymentInstructions,
    cancellationPolicySummary:
      typeof input.cancellationPolicySummary === 'string' && input.cancellationPolicySummary.trim()
        ? input.cancellationPolicySummary.trim()
        : DEFAULT_PAYMENT_SETTINGS.cancellationPolicySummary,
    refundPolicySummary:
      typeof input.refundPolicySummary === 'string' && input.refundPolicySummary.trim()
        ? input.refundPolicySummary.trim()
        : DEFAULT_PAYMENT_SETTINGS.refundPolicySummary,
    updatedAt: input.updatedAt,
  };
}

export interface OrderPricingSummary {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  codFee: number;
  taxableValue: number;
  taxLabel: string;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  totalPaise: number;
}

export function calculateOrderPricing(params: {
  subtotal: number;
  discountAmount?: number;
  paymentSettings: PaymentSettingsConfig;
  isCod?: boolean;
}): OrderPricingSummary {
  const subtotal = Math.max(0, Math.round(params.subtotal * 100) / 100);
  const discountAmount = Math.min(subtotal, Math.max(0, Math.round((params.discountAmount || 0) * 100) / 100));
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const freeThreshold = Math.max(0, params.paymentSettings.freeShippingThreshold || 0);
  const shippingFee =
    freeThreshold > 0 && afterDiscount >= freeThreshold
      ? 0
      : Math.max(0, Math.round((params.paymentSettings.shippingFee || 0) * 100) / 100);
  const codFee = params.isCod
    ? Math.max(0, Math.round((params.paymentSettings.codFee || 0) * 100) / 100)
    : 0;
  const taxableValue = Math.max(0, afterDiscount + shippingFee + codFee);
  const taxPercent = Math.max(0, Math.min(100, Number(params.paymentSettings.taxPercent || 0)));
  const taxAmount = Math.round(((taxableValue * taxPercent) / 100) * 100) / 100;
  const totalAmount = Math.round((taxableValue + taxAmount) * 100) / 100;
  const totalPaise = Math.round(totalAmount * 100);

  return {
    subtotal,
    discountAmount,
    shippingFee,
    codFee,
    taxableValue,
    taxLabel: params.paymentSettings.taxLabel || 'GST',
    taxPercent,
    taxAmount,
    totalAmount,
    totalPaise,
  };
}

export const ORDER_TIMELINE_STEPS: Array<{
  key: OrderStatus;
  label: string;
  shortDesc: string;
}> = [
  { key: 'Pending', label: 'Order Placed', shortDesc: 'Order received' },
  { key: 'Payment Confirmed', label: 'Payment Confirmed', shortDesc: 'Verified receipt' },
  { key: 'Processing', label: 'Processing', shortDesc: 'Order verification' },
  { key: 'In Production', label: 'In Production', shortDesc: 'Tailoring & QC' },
  { key: 'Packed', label: 'Packed', shortDesc: 'Ready for courier' },
  { key: 'Shipped', label: 'Shipped', shortDesc: 'In transit' },
  { key: 'Out for Delivery', label: 'Out for Delivery', shortDesc: 'Courier en route' },
  { key: 'Delivered', label: 'Delivered', shortDesc: 'Completed' },
];

export function resolveTimelineStepIndex(status: OrderStatus): number {
  if (status === 'Dispatched') return 5;
  const idx = ORDER_TIMELINE_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

export function canCustomerRequestCancellation(status: OrderStatus): boolean {
  return (
    status === 'Pending' ||
    status === 'Payment Confirmed' ||
    status === 'Processing' ||
    status === 'In Production'
  );
}

export function canCustomerRequestReturn(status: OrderStatus): boolean {
  return status === 'Delivered';
}
