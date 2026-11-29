import { auth } from './firebase';
import type {
  CartItem,
  OrderAddressDetails,
  PaymentMethodType,
  PaymentSettingsConfig,
  PaymentStatus,
} from '../types';

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => {
      open: () => void;
      on: (event: string, handler: (response: unknown) => void) => void;
    };
  }
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: 'INR';
  name: string;
  description?: string;
  image?: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  config?: {
    display?: {
      hide?: Array<{ method: string }>;
    };
  };
  modal?: {
    ondismiss?: () => void;
    confirm_close?: boolean;
  };
  handler: (response: RazorpaySuccessResponse) => void;
}

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailedPayload {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

export interface PublicPaymentConfigResponse {
  ok: boolean;
  razorpayConfigured: boolean;
  keyId: string | null;
  mode: 'test' | 'live';
  settings: Partial<PaymentSettingsConfig>;
}

export interface PaymentDiagnosticsResponse {
  ok: boolean;
  razorpayConfigured: boolean;
  razorpayApiReachable: boolean;
  razorpayApiError: string | null;
  mode: 'test' | 'live';
  maskedKeyId: string | null;
  webhookSecretConfigured: boolean;
  webhookEndpointPath: string;
  sourceNote: string;
  emailProvider: 'Brevo' | 'Resend' | 'None';
  emailReady: boolean;
  settings: Partial<PaymentSettingsConfig>;
  recentWebhookEvents: Array<{
    eventId: string;
    eventType: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpayRefundId?: string;
    orderId?: string;
    amountPaise?: number;
    status: string;
    verified: boolean;
    processed: boolean;
    summary: string;
    createdAt: string;
  }>;
  requestId?: string;
}

export interface CreateRazorpayOrderPayload {
  orderId: string;
  items: CartItem[];
  customerName: string;
  customerEmail: string;
  phone?: string;
  organization?: string;
  shippingAddress?: OrderAddressDetails;
}

export interface CreateRazorpayOrderResponse {
  ok: boolean;
  orderId: string;
  keyId: string;
  mode: 'test' | 'live';
  razorpayOrderId: string;
  currency: 'INR';
  amountPaise: number;
  pricing: {
    subtotal: number;
    shippingFee: number;
    codFee: number;
    taxLabel: string;
    taxPercent: number;
    taxAmount: number;
    totalAmount: number;
    totalUnits: number;
  };
  verifiedItems: Array<{
    productId: string;
    name: string;
    sku: string;
    variant: string;
    size: string;
    colorName: string;
    colorHex: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    imageUrl?: string;
  }>;
  settings: {
    legalBusinessName: string;
    checkoutThemeColor: string;
    enabledMethods: PaymentSettingsConfig['enabledMethods'];
  };
}

export interface CreateOfflineOrderResponse {
  ok: boolean;
  orderId: string;
  paymentMethod: 'COD' | 'Bank Transfer';
  paymentStatus: PaymentStatus;
  pricing: {
    subtotal: number;
    shippingFee: number;
    codFee: number;
    taxLabel: string;
    taxPercent: number;
    taxAmount: number;
    totalAmount: number;
    totalUnits: number;
  };
  verifiedItems: CreateRazorpayOrderResponse['verifiedItems'];
}

export interface VerifyPaymentResponse {
  ok: boolean;
  orderId: string;
  quotationId?: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  verified: boolean;
  status: string;
  method: string;
  amount: number;
  amountPaise: number;
  currency: 'INR';
  paidAt: string;
  invoiceNumber: string;
  invoiceDate: string;
  emailSent: boolean;
  mode: 'test' | 'live';
  fee?: number;
  tax?: number;
  acquirerData?: Record<string, unknown>;
}

export interface ReconcilePaymentResponse {
  ok: boolean;
  found: boolean;
  paid?: boolean;
  status?: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  method?: string;
  amount?: number;
  amountPaise?: number;
  paidAt?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  mode?: 'test' | 'live';
  message?: string;
}

export interface QuotationCreateOrderResponse {
  ok: boolean;
  quotationId: string;
  quoteNumber: string;
  paymentType: 'deposit' | 'balance' | 'full';
  keyId: string;
  mode: 'test' | 'live';
  razorpayOrderId: string;
  currency: 'INR';
  amountPaise: number;
  amount: number;
  grandTotal: number;
  paidBefore: number;
  balanceAfter: number;
  legalBusinessName: string;
  checkoutThemeColor: string;
}

export interface RefundPaymentResponse {
  ok: boolean;
  refundId: string;
  razorpayRefundId: string;
  razorpayPaymentId: string;
  orderId: string;
  amount: number;
  amountPaise: number;
  isFullRefund: boolean;
  newPaymentStatus: PaymentStatus;
  status: string;
  emailSent: boolean;
  createdAt: string;
  mode: 'test' | 'live';
}

let razorpayScriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (razorpayScriptPromise) {
    return razorpayScriptPromise;
  }

  razorpayScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          razorpayScriptPromise = null;
          reject(new Error('Failed to load Razorpay Checkout SDK.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(
        new Error(
          'Unable to load Razorpay Checkout SDK. Please verify your internet connection or disable strict script blockers.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return razorpayScriptPromise;
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in first.');
  }
  return user.getIdToken();
}

async function apiJson<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    requireAuth?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.requireAuth !== false) {
    headers.Authorization = `Bearer ${await getBearerToken()}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(`Unexpected non-JSON response (${res.status}) from ${url}.`);
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed.error === 'string' && parsed.error.trim()
        ? parsed.error.trim()
        : `Request failed with HTTP ${res.status}.`;
    throw new Error(errMsg);
  }

  return parsed as unknown as T;
}

export async function fetchPublicPaymentConfig(): Promise<PublicPaymentConfigResponse> {
  return apiJson<PublicPaymentConfigResponse>('/api/payments/config', {
    method: 'GET',
    requireAuth: false,
  });
}

export async function fetchPaymentDiagnostics(): Promise<PaymentDiagnosticsResponse> {
  return apiJson<PaymentDiagnosticsResponse>('/api/payments/status', {
    method: 'GET',
    requireAuth: true,
  });
}

export async function createServerRazorpayOrder(
  payload: CreateRazorpayOrderPayload
): Promise<CreateRazorpayOrderResponse> {
  return apiJson<CreateRazorpayOrderResponse>('/api/payments/create-order', {
    method: 'POST',
    body: payload,
  });
}

export async function createServerOfflineOrder(payload: {
  orderId: string;
  items: CartItem[];
  paymentMethod: 'COD' | 'Bank Transfer';
  customerName: string;
  customerEmail: string;
  phone?: string;
  bankTransferReference?: string;
}): Promise<CreateOfflineOrderResponse> {
  return apiJson<CreateOfflineOrderResponse>('/api/payments/create-offline-order', {
    method: 'POST',
    body: payload,
  });
}

export async function createQuotationRazorpayOrder(payload: {
  quotationId: string;
  paymentType: 'deposit' | 'balance' | 'full';
}): Promise<QuotationCreateOrderResponse> {
  return apiJson<QuotationCreateOrderResponse>('/api/payments/quotation-create-order', {
    method: 'POST',
    body: payload,
  });
}

export async function generateQuotationPaymentLink(payload: {
  quotationId: string;
  paymentType?: 'deposit' | 'balance' | 'full';
  description?: string;
}): Promise<{
  ok: boolean;
  paymentLinkId: string;
  paymentLinkUrl: string;
  amount: number;
  status: string;
  mode: 'test' | 'live';
}> {
  return apiJson('/api/payments/quotation-link', {
    method: 'POST',
    body: payload,
  });
}

export async function verifyRazorpayPaymentOnServer(payload: {
  orderId?: string;
  quotationId?: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  customerEmail?: string;
  customerName?: string;
}): Promise<VerifyPaymentResponse> {
  return apiJson<VerifyPaymentResponse>('/api/payments/verify', {
    method: 'POST',
    body: payload,
  });
}

export async function reconcileRazorpayOrderOnServer(payload: {
  orderId?: string;
  razorpayOrderId: string;
  customerEmail?: string;
}): Promise<ReconcilePaymentResponse> {
  return apiJson<ReconcilePaymentResponse>('/api/payments/reconcile', {
    method: 'POST',
    body: payload,
  });
}

export async function issueRazorpayRefundOnServer(payload: {
  orderId: string;
  razorpayPaymentId: string;
  amount?: number;
  reason?: string;
  customerEmail?: string;
  customerName?: string;
}): Promise<RefundPaymentResponse> {
  return apiJson<RefundPaymentResponse>('/api/payments/refund', {
    method: 'POST',
    body: payload,
  });
}

export async function sendOrderTransactionalEmail(payload: {
  toEmail: string;
  toName: string;
  orderId: string;
  templateType:
    | 'order-placed'
    | 'order-shipped'
    | 'order-delivered'
    | 'order-cancelled'
    | 'status-update';
  amount?: number;
  status?: string;
  trackingNumber?: string;
  courierName?: string;
  paymentMethod?: PaymentMethodType;
}): Promise<{ ok: boolean; emailSent: boolean; error?: string }> {
  try {
    return await apiJson('/api/email/transactional', {
      method: 'POST',
      body: payload,
    });
  } catch (err) {
    return {
      ok: false,
      emailSent: false,
      error: err instanceof Error ? err.message : 'Unable to send notification email.',
    };
  }
}

export function buildHiddenMethodsConfig(
  enabled?: Partial<PaymentSettingsConfig['enabledMethods']>
): Array<{ method: string }> {
  if (!enabled) return [];
  const hidden: Array<{ method: string }> = [];
  if (enabled.upi === false) hidden.push({ method: 'upi' });
  if (enabled.cards === false) hidden.push({ method: 'card' });
  if (enabled.netbanking === false) hidden.push({ method: 'netbanking' });
  if (enabled.wallets === false) hidden.push({ method: 'wallet' });
  if (enabled.emi === false) hidden.push({ method: 'emi' });
  if (enabled.paylater === false) hidden.push({ method: 'paylater' });
  return hidden;
}

export async function openRazorpayModal(params: {
  keyId: string;
  amountPaise: number;
  razorpayOrderId: string;
  businessName: string;
  description: string;
  themeColor?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  enabledMethods?: Partial<PaymentSettingsConfig['enabledMethods']>;
}): Promise<
  | { status: 'success'; response: RazorpaySuccessResponse }
  | { status: 'failed'; reason: string; code?: string; paymentId?: string }
  | { status: 'dismissed' }
> {
  await loadRazorpayCheckoutScript();
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK could not initialize.');
  }

  return new Promise((resolve) => {
    let settled = false;
    const hideList = buildHiddenMethodsConfig(params.enabledMethods);

    const rzp = new window.Razorpay!({
      key: params.keyId,
      amount: params.amountPaise,
      currency: 'INR',
      name: params.businessName || 'CHOUDHARY & SONS',
      description: params.description,
      image: `${window.location.origin}/favicon-192x192.png`,
      order_id: params.razorpayOrderId,
      prefill: params.prefill,
      notes: params.notes,
      theme: {
        color: params.themeColor || '#000000',
      },
      ...(hideList.length > 0 ? { config: { display: { hide: hideList } } } : {}),
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (!settled) {
            settled = true;
            resolve({ status: 'dismissed' });
          }
        },
      },
      handler: (response) => {
        if (!settled) {
          settled = true;
          resolve({ status: 'success', response });
        }
      },
    });

    rzp.on('payment.failed', (rawPayload) => {
      const payload = (rawPayload || {}) as RazorpayFailedPayload;
      if (!settled) {
        settled = true;
        resolve({
          status: 'failed',
          reason:
            payload.error?.description ||
            payload.error?.reason ||
            'Payment was declined or interrupted by the bank.',
          code: payload.error?.code,
          paymentId: payload.error?.metadata?.payment_id,
        });
      }
    });

    rzp.open();
  });
}
