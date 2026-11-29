import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';

export interface VerifiedUserPayload {
  uid: string;
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
}

export interface PaymentServerRequest extends Request {
  adminUser?: VerifiedUserPayload;
  requestId?: string;
  rawBody?: Buffer;
}

export interface EmailProviderSnapshot {
  provider: 'Brevo' | 'Resend' | 'None';
  apiKey: string;
  fromEmail: string;
  fromEmailValid: boolean;
  fromName: string;
  replyTo: string;
  replyToValid: boolean;
}

export interface PaymentRoutesHelpers {
  ownerAdminEmail: string;
  resolveFirebaseConfig: () => { projectId: string; databaseId: string };
  requireVerifiedAdmin: (req: Request, res: Response, next: NextFunction) => void;
  requireSignedInUser: (req: Request, res: Response, next: NextFunction) => void;
  asyncHandler: (
    fn: (req: PaymentServerRequest, res: Response, next: NextFunction) => Promise<void> | void
  ) => (req: PaymentServerRequest, res: Response, next: NextFunction) => void;
  createRateLimiter: (
    bucketName: string,
    maxRequests: number,
    windowMs: number
  ) => (req: PaymentServerRequest, res: Response, next: NextFunction) => void;
  generateRequestId: () => string;
  sanitizeEnvSecret: (raw: string | undefined, varName: string) => string;
  getEmailProviderConfig: () => EmailProviderSnapshot;
  fetchWithServerTimeout: (
    url: string,
    init: RequestInit,
    timeoutMs?: number
  ) => Promise<globalThis.Response>;
  escapeHtml: (text: string) => string;
  sanitizeHttpsUrl: (raw: string) => string;
  isStrictEmailAddress: (raw: unknown) => raw is string;
}

interface RazorpayCreds {
  mode: 'test' | 'live';
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  configured: boolean;
  webhookConfigured: boolean;
  sourceNote: string;
}

interface PaymentPublicSettings {
  razorpayEnabled: boolean;
  checkoutMode: 'test' | 'live';
  currency: 'INR';
  enabledMethods: {
    upi: boolean;
    cards: boolean;
    netbanking: boolean;
    wallets: boolean;
    emi: boolean;
    paylater: boolean;
  };
  codEnabled: boolean;
  codMaxAmount: number;
  codFee: number;
  bankTransferEnabled: boolean;
  shippingFee: number;
  freeShippingThreshold: number;
  taxLabel: string;
  taxPercent: number;
  defaultHsnCode: string;
  legalBusinessName: string;
  businessGstin: string;
  invoicePrefix: string;
  checkoutThemeColor: string;
}

const DEFAULT_PUBLIC_PAYMENT_SETTINGS: PaymentPublicSettings = {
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
  shippingFee: 0,
  freeShippingThreshold: 0,
  taxLabel: 'GST',
  taxPercent: 0,
  defaultHsnCode: '6205',
  legalBusinessName: 'CHOUDHARY & SONS',
  businessGstin: '',
  invoicePrefix: 'CS-INV',
  checkoutThemeColor: '#000000',
};

interface CachedWebhookRecord {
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
}

const verifiedPaymentsCache = new Map<
  string,
  {
    razorpayPaymentId: string;
    razorpayOrderId: string;
    amountPaise: number;
    method: string;
    paidAt: string;
    invoiceNumber: string;
    invoiceDate: string;
    emailSent: boolean;
  }
>();
const activeRefundKeys = new Set<string>();
const processedWebhookEventIds = new Set<string>();
const recentWebhookEvents: CachedWebhookRecord[] = [];

function pushWebhookCache(entry: CachedWebhookRecord) {
  recentWebhookEvents.unshift(entry);
  if (recentWebhookEvents.length > 100) {
    recentWebhookEvents.length = 100;
  }
}

function decodeFirestoreValue(val: unknown): unknown {
  if (!val || typeof val !== 'object') return undefined;
  const obj = val as Record<string, unknown>;
  if ('stringValue' in obj) return obj.stringValue;
  if ('integerValue' in obj) return Number(obj.integerValue);
  if ('doubleValue' in obj) return Number(obj.doubleValue);
  if ('booleanValue' in obj) return Boolean(obj.booleanValue);
  if ('nullValue' in obj) return null;
  if ('timestampValue' in obj) return obj.timestampValue;
  if ('arrayValue' in obj) {
    const arrObj = obj.arrayValue as { values?: unknown[] } | undefined;
    return Array.isArray(arrObj?.values) ? arrObj.values.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in obj) {
    const mapObj = obj.mapValue as { fields?: Record<string, unknown> } | undefined;
    const out: Record<string, unknown> = {};
    if (mapObj?.fields) {
      for (const [k, v] of Object.entries(mapObj.fields)) {
        out[k] = decodeFirestoreValue(v);
      }
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDocument(docJson: { fields?: Record<string, unknown> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!docJson?.fields) return out;
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

function encodeFirestoreValue(val: unknown): Record<string, unknown> {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeFirestoreValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

async function fetchFirestoreDocumentRest(
  helpers: PaymentRoutesHelpers,
  collectionPath: string,
  docId: string,
  bearerToken?: string
): Promise<Record<string, unknown> | null> {
  const { projectId, databaseId } = helpers.resolveFirebaseConfig();
  const safePath = `${collectionPath}/${encodeURIComponent(docId)}`;
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${safePath}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  const res = await helpers.fetchWithServerTimeout(url, { method: 'GET', headers }, 8_000);
  if (res.status === 404) return null;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore read failed (${res.status}) on ${safePath}: ${text.slice(0, 140)}`);
  }
  const parsed = (await res.json()) as { fields?: Record<string, unknown> };
  return decodeFirestoreDocument(parsed);
}

async function getServiceAccountAccessToken(
  helpers: PaymentRoutesHelpers
): Promise<string | null> {
  const rawJson = helpers.sanitizeEnvSecret(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    'FIREBASE_SERVICE_ACCOUNT_JSON'
  );
  if (!rawJson) return null;
  try {
    const sa = JSON.parse(rawJson) as {
      client_email?: string;
      private_key?: string;
      token_uri?: string;
    };
    if (!sa.client_email || !sa.private_key) return null;

    const now = Math.floor(Date.now() / 1000);
    const headerB64 = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
    const claimB64 = Buffer.from(
      JSON.stringify({
        iss: sa.client_email,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 3600,
      })
    ).toString('base64url');

    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${headerB64}.${claimB64}`);
    signer.end();
    const sigB64 = signer.sign(sa.private_key).toString('base64url');
    const assertion = `${headerB64}.${claimB64}.${sigB64}`;

    const tokenRes = await helpers.fetchWithServerTimeout(
      sa.token_uri || 'https://oauth2.googleapis.com/token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion,
        }).toString(),
      },
      8_000
    );
    if (!tokenRes.ok) return null;
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    return tokenJson.access_token || null;
  } catch {
    return null;
  }
}

async function writeFirestoreDocWithServiceAccount(
  helpers: PaymentRoutesHelpers,
  collectionName: string,
  docId: string,
  fieldsObj: Record<string, unknown>
): Promise<boolean> {
  const token = await getServiceAccountAccessToken(helpers);
  if (!token) return false;
  const { projectId, databaseId } = helpers.resolveFirebaseConfig();
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents/${collectionName}/${encodeURIComponent(
    docId
  )}`;
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fieldsObj)) {
    if (v !== undefined) {
      fields[k] = k === 'createdAt' || k === 'updatedAt' ? { timestampValue: String(v) } : encodeFirestoreValue(v);
    }
  }
  try {
    const r = await helpers.fetchWithServerTimeout(
      url,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fields }),
      },
      8_000
    );
    return r.ok;
  } catch {
    return false;
  }
}

function resolveRazorpayCredentials(
  helpers: PaymentRoutesHelpers,
  requestedMode: 'test' | 'live'
): RazorpayCreds {
  const defaultKeyId = helpers.sanitizeEnvSecret(process.env.RAZORPAY_KEY_ID, 'RAZORPAY_KEY_ID');
  const defaultKeySecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_KEY_SECRET,
    'RAZORPAY_KEY_SECRET'
  );
  const defaultWebhookSecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_WEBHOOK_SECRET,
    'RAZORPAY_WEBHOOK_SECRET'
  );

  const testKeyId = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_TEST_KEY_ID,
    'RAZORPAY_TEST_KEY_ID'
  );
  const testKeySecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_TEST_KEY_SECRET,
    'RAZORPAY_TEST_KEY_SECRET'
  );
  const testWebhookSecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_TEST_WEBHOOK_SECRET,
    'RAZORPAY_TEST_WEBHOOK_SECRET'
  );

  const liveKeyId = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_LIVE_KEY_ID,
    'RAZORPAY_LIVE_KEY_ID'
  );
  const liveKeySecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_LIVE_KEY_SECRET,
    'RAZORPAY_LIVE_KEY_SECRET'
  );
  const liveWebhookSecret = helpers.sanitizeEnvSecret(
    process.env.RAZORPAY_LIVE_WEBHOOK_SECRET,
    'RAZORPAY_LIVE_WEBHOOK_SECRET'
  );

  if (requestedMode === 'live') {
    if (liveKeyId && liveKeySecret) {
      return {
        mode: 'live',
        keyId: liveKeyId,
        keySecret: liveKeySecret,
        webhookSecret: liveWebhookSecret || defaultWebhookSecret,
        configured: true,
        webhookConfigured: Boolean(liveWebhookSecret || defaultWebhookSecret),
        sourceNote: 'RAZORPAY_LIVE_KEY_ID / RAZORPAY_LIVE_KEY_SECRET',
      };
    }
    if (defaultKeyId.startsWith('rzp_live_') && defaultKeySecret) {
      return {
        mode: 'live',
        keyId: defaultKeyId,
        keySecret: defaultKeySecret,
        webhookSecret: defaultWebhookSecret,
        configured: true,
        webhookConfigured: Boolean(defaultWebhookSecret),
        sourceNote: 'RAZORPAY_KEY_ID (Live rzp_live_)',
      };
    }
    if (defaultKeyId && defaultKeySecret && !defaultKeyId.startsWith('rzp_test_')) {
      return {
        mode: 'live',
        keyId: defaultKeyId,
        keySecret: defaultKeySecret,
        webhookSecret: defaultWebhookSecret,
        configured: true,
        webhookConfigured: Boolean(defaultWebhookSecret),
        sourceNote: 'RAZORPAY_KEY_ID',
      };
    }
    return {
      mode: 'live',
      keyId: '',
      keySecret: '',
      webhookSecret: liveWebhookSecret || defaultWebhookSecret,
      configured: false,
      webhookConfigured: Boolean(liveWebhookSecret || defaultWebhookSecret),
      sourceNote:
        defaultKeyId.startsWith('rzp_test_')
          ? 'Checkout Mode is set to Live, but configured key starts with rzp_test_. Set RAZORPAY_LIVE_KEY_ID & RAZORPAY_LIVE_KEY_SECRET or switch RAZORPAY_KEY_ID to live credentials.'
          : 'RAZORPAY_LIVE_KEY_ID / RAZORPAY_KEY_ID not configured.',
    };
  }

  // Test mode
  if (testKeyId && testKeySecret) {
    return {
      mode: 'test',
      keyId: testKeyId,
      keySecret: testKeySecret,
      webhookSecret: testWebhookSecret || defaultWebhookSecret,
      configured: true,
      webhookConfigured: Boolean(testWebhookSecret || defaultWebhookSecret),
      sourceNote: 'RAZORPAY_TEST_KEY_ID / RAZORPAY_TEST_KEY_SECRET',
    };
  }
  if (defaultKeyId && defaultKeySecret) {
    return {
      mode: defaultKeyId.startsWith('rzp_live_') ? 'live' : 'test',
      keyId: defaultKeyId,
      keySecret: defaultKeySecret,
      webhookSecret: defaultWebhookSecret,
      configured: true,
      webhookConfigured: Boolean(defaultWebhookSecret),
      sourceNote: defaultKeyId.startsWith('rzp_live_')
        ? 'RAZORPAY_KEY_ID (Live key active)'
        : 'RAZORPAY_KEY_ID (Test key active)',
    };
  }
  return {
    mode: 'test',
    keyId: '',
    keySecret: '',
    webhookSecret: testWebhookSecret || defaultWebhookSecret,
    configured: false,
    webhookConfigured: Boolean(testWebhookSecret || defaultWebhookSecret),
    sourceNote: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not configured on server.',
  };
}

function getAllWebhookSecrets(helpers: PaymentRoutesHelpers): string[] {
  const candidates = [
    helpers.sanitizeEnvSecret(process.env.RAZORPAY_WEBHOOK_SECRET, 'RAZORPAY_WEBHOOK_SECRET'),
    helpers.sanitizeEnvSecret(
      process.env.RAZORPAY_TEST_WEBHOOK_SECRET,
      'RAZORPAY_TEST_WEBHOOK_SECRET'
    ),
    helpers.sanitizeEnvSecret(
      process.env.RAZORPAY_LIVE_WEBHOOK_SECRET,
      'RAZORPAY_LIVE_WEBHOOK_SECRET'
    ),
  ].filter(Boolean);
  return Array.from(new Set(candidates));
}

async function fetchPublicPaymentSettings(
  helpers: PaymentRoutesHelpers
): Promise<PaymentPublicSettings> {
  try {
    const doc = await fetchFirestoreDocumentRest(helpers, 'site_content', 'payment');
    const raw =
      doc?.paymentSettings && typeof doc.paymentSettings === 'object'
        ? (doc.paymentSettings as Record<string, unknown>)
        : {};
    const methods =
      raw.enabledMethods && typeof raw.enabledMethods === 'object'
        ? (raw.enabledMethods as Record<string, unknown>)
        : {};

    return {
      razorpayEnabled:
        typeof raw.razorpayEnabled === 'boolean'
          ? raw.razorpayEnabled
          : DEFAULT_PUBLIC_PAYMENT_SETTINGS.razorpayEnabled,
      checkoutMode: raw.checkoutMode === 'live' ? 'live' : 'test',
      currency: 'INR',
      enabledMethods: {
        upi: methods.upi !== false,
        cards: methods.cards !== false,
        netbanking: methods.netbanking !== false,
        wallets: methods.wallets !== false,
        emi: methods.emi === true,
        paylater: methods.paylater === true,
      },
      codEnabled: raw.codEnabled === true,
      codMaxAmount:
        typeof raw.codMaxAmount === 'number' && Number.isFinite(raw.codMaxAmount)
          ? Math.max(0, raw.codMaxAmount)
          : DEFAULT_PUBLIC_PAYMENT_SETTINGS.codMaxAmount,
      codFee:
        typeof raw.codFee === 'number' && Number.isFinite(raw.codFee)
          ? Math.max(0, raw.codFee)
          : 0,
      bankTransferEnabled:
        typeof raw.bankTransferEnabled === 'boolean'
          ? raw.bankTransferEnabled
          : DEFAULT_PUBLIC_PAYMENT_SETTINGS.bankTransferEnabled,
      shippingFee:
        typeof raw.shippingFee === 'number' && Number.isFinite(raw.shippingFee)
          ? Math.max(0, raw.shippingFee)
          : 0,
      freeShippingThreshold:
        typeof raw.freeShippingThreshold === 'number' &&
        Number.isFinite(raw.freeShippingThreshold)
          ? Math.max(0, raw.freeShippingThreshold)
          : 0,
      taxLabel:
        typeof raw.taxLabel === 'string' && raw.taxLabel.trim()
          ? raw.taxLabel.trim().slice(0, 60)
          : DEFAULT_PUBLIC_PAYMENT_SETTINGS.taxLabel,
      taxPercent:
        typeof raw.taxPercent === 'number' && Number.isFinite(raw.taxPercent)
          ? Math.max(0, Math.min(100, raw.taxPercent))
          : 0,
      defaultHsnCode:
        typeof raw.defaultHsnCode === 'string' && raw.defaultHsnCode.trim()
          ? raw.defaultHsnCode.trim().slice(0, 20)
          : '6205',
      legalBusinessName:
        typeof raw.legalBusinessName === 'string' && raw.legalBusinessName.trim()
          ? raw.legalBusinessName.trim().slice(0, 140)
          : 'CHOUDHARY & SONS',
      businessGstin:
        typeof raw.businessGstin === 'string' ? raw.businessGstin.trim().toUpperCase() : '',
      invoicePrefix:
        typeof raw.invoicePrefix === 'string' && raw.invoicePrefix.trim()
          ? raw.invoicePrefix.trim().toUpperCase().slice(0, 20)
          : 'CS-INV',
      checkoutThemeColor:
        typeof raw.checkoutThemeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.checkoutThemeColor)
          ? raw.checkoutThemeColor
          : '#000000',
    };
  } catch {
    return DEFAULT_PUBLIC_PAYMENT_SETTINGS;
  }
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  const cleanExpected = expectedHex.trim().toLowerCase();
  const cleanActual = actualHex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(cleanExpected) || !/^[0-9a-f]{64}$/.test(cleanActual)) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(cleanExpected, 'hex'),
    Buffer.from(cleanActual, 'hex')
  );
}

function computeRazorpayCheckoutSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  keySecret: string
): string {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

function verifyRazorpayCheckoutSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string,
  keySecret: string
): boolean {
  const expected = computeRazorpayCheckoutSignature(
    razorpayOrderId,
    razorpayPaymentId,
    keySecret
  );
  return timingSafeHexEqual(expected, signature);
}

function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signature: string,
  webhookSecret: string
): boolean {
  if (!webhookSecret || !signature) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return timingSafeHexEqual(expected, signature);
}

async function razorpayApiRequest<T>(
  helpers: PaymentRoutesHelpers,
  creds: RazorpayCreds,
  method: 'GET' | 'POST',
  apiPath: string,
  body?: Record<string, unknown>
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  if (!creds.configured) {
    return {
      ok: false,
      status: 503,
      error: creds.sourceNote || 'Razorpay credentials are not configured on the server.',
    };
  }
  const authToken = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const headers: Record<string, string> = {
    Authorization: `Basic ${authToken}`,
    Accept: 'application/json',
  };
  if (body) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const res = await helpers.fetchWithServerTimeout(
      `https://api.razorpay.com/v1${apiPath}`,
      {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      },
      12_000
    );
    const rawText = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      parsed = {};
    }

    if (!res.ok) {
      const rzpErr =
        parsed.error && typeof parsed.error === 'object'
          ? (parsed.error as { description?: string; reason?: string; code?: string })
          : undefined;
      const errMsg =
        rzpErr?.description ||
        rzpErr?.reason ||
        (typeof parsed.message === 'string' ? parsed.message : '') ||
        `Razorpay API error (HTTP ${res.status})`;
      return { ok: false, status: res.status, error: errMsg };
    }
    return { ok: true, data: parsed as unknown as T };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === 'AbortError'
          ? 'Razorpay gateway timed out. Please check status before retrying.'
          : err.message
        : 'Unable to reach Razorpay API.';
    return { ok: false, status: 502, error: msg };
  }
}

async function sendSingleTransactionalEmail(
  helpers: PaymentRoutesHelpers,
  params: {
    toEmail: string;
    toName: string;
    subject: string;
    headline: string;
    badge: string;
    bodyParagraphs: string[];
    summaryRows?: Array<{ label: string; value: string }>;
    ctaLabel?: string;
    ctaUrl?: string;
  }
): Promise<{ ok: boolean; error?: string }> {
  const cfg = helpers.getEmailProviderConfig();
  if (cfg.provider === 'None' || !cfg.apiKey || !cfg.fromEmailValid) {
    return { ok: false, error: 'Email provider is not configured.' };
  }
  if (!helpers.isStrictEmailAddress(params.toEmail)) {
    return { ok: false, error: 'Invalid recipient email address.' };
  }

  const rowsHtml =
    params.summaryRows && params.summaryRows.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;border:1px solid #E5E5E5;background:#FAFAFA;">
          ${params.summaryRows
            .map(
              (r) => `<tr>
                <td style="padding:10px 14px;border-bottom:1px solid #ECECEC;font-size:12px;color:#525252;">${helpers.escapeHtml(r.label)}</td>
                <td style="padding:10px 14px;border-bottom:1px solid #ECECEC;font-size:12px;font-weight:600;color:#000000;text-align:right;font-family:monospace;">${helpers.escapeHtml(r.value)}</td>
              </tr>`
            )
            .join('')}
        </table>`
      : '';

  const paragraphsHtml = params.bodyParagraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#262626;">${helpers.escapeHtml(p)}</p>`
    )
    .join('');

  const safeCta = params.ctaUrl ? helpers.sanitizeHttpsUrl(params.ctaUrl) : '';
  const ctaHtml =
    params.ctaLabel && safeCta
      ? `<p style="margin:22px 0 6px;"><a href="${helpers.escapeHtml(safeCta)}" style="display:inline-block;padding:12px 24px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">${helpers.escapeHtml(params.ctaLabel)}</a></p>`
      : '';

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#F5F5F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F5F5F5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E5E5;">
          <tr>
            <td style="background:#000000;color:#FFFFFF;padding:24px 32px;text-align:center;">
              <p style="margin:0;font-size:18px;letter-spacing:0.28em;font-weight:700;text-transform:uppercase;">CHOUDHARY &amp; SONS</p>
              <p style="margin:6px 0 0;font-size:10px;letter-spacing:0.18em;color:#A3A3A3;text-transform:uppercase;">${helpers.escapeHtml(params.badge)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 14px;font-size:22px;line-height:1.25;color:#000000;">${helpers.escapeHtml(params.headline)}</h1>
              ${paragraphsHtml}
              ${rowsHtml}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#FAFAFA;border-top:1px solid #E5E5E5;padding:18px 32px;font-size:11px;line-height:1.6;color:#737373;">
              <p style="margin:0 0 4px;color:#171717;font-weight:600;">CHOUDHARY &amp; SONS · Elite Apparel &amp; Uniform Manufacturing</p>
              <p style="margin:0;">This is a transactional service email regarding your order, quotation, or payment.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  try {
    if (cfg.provider === 'Brevo') {
      const r = await helpers.fetchWithServerTimeout(
        'https://api.brevo.com/v3/smtp/email',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'api-key': cfg.apiKey,
          },
          body: JSON.stringify({
            sender: { name: cfg.fromName, email: cfg.fromEmail },
            to: [{ email: params.toEmail.trim().toLowerCase(), name: params.toName || params.toEmail }],
            ...(cfg.replyToValid ? { replyTo: { email: cfg.replyTo, name: cfg.fromName } } : {}),
            subject: params.subject,
            htmlContent: html,
          }),
        },
        8_000
      );
      if (!r.ok) {
        const raw = await r.text().catch(() => '');
        return { ok: false, error: raw.slice(0, 200) || `Brevo HTTP ${r.status}` };
      }
      return { ok: true };
    } else {
      const r = await helpers.fetchWithServerTimeout(
        'https://api.resend.com/emails',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            from: `${cfg.fromName} <${cfg.fromEmail}>`,
            to: [params.toEmail.trim().toLowerCase()],
            ...(cfg.replyToValid ? { reply_to: cfg.replyTo } : {}),
            subject: params.subject,
            html,
          }),
        },
        8_000
      );
      if (!r.ok) {
        const raw = await r.text().catch(() => '');
        return { ok: false, error: raw.slice(0, 200) || `Resend HTTP ${r.status}` };
      }
      return { ok: true };
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Transactional email dispatch failed.',
    };
  }
}

function formatInrAmount(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function registerPaymentRoutes(app: Express, helpers: PaymentRoutesHelpers): void {
  const paymentLimiter = helpers.createRateLimiter('payments', 60, 60_000);
  const webhookLimiter = helpers.createRateLimiter('payments-webhook', 180, 60_000);

  // 1. Public non-secret checkout configuration
  app.get(
    '/api/payments/config',
    paymentLimiter,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        razorpayEnabled: settings.razorpayEnabled && creds.configured,
        gatewayConfigured: creds.configured,
        keyId: creds.configured ? creds.keyId : '',
        mode: creds.mode,
        currency: settings.currency,
        enabledMethods: settings.enabledMethods,
        codEnabled: settings.codEnabled,
        codMaxAmount: settings.codMaxAmount,
        codFee: settings.codFee,
        bankTransferEnabled: settings.bankTransferEnabled,
        shippingFee: settings.shippingFee,
        freeShippingThreshold: settings.freeShippingThreshold,
        taxLabel: settings.taxLabel,
        taxPercent: settings.taxPercent,
        checkoutThemeColor: settings.checkoutThemeColor,
        requestId,
      });
    })
  );

  // 2. Admin-only payment gateway & webhook readiness diagnostics
  app.get(
    '/api/payments/status',
    paymentLimiter,
    helpers.requireVerifiedAdmin,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
      const emailCfg = helpers.getEmailProviderConfig();

      const missingEnvVars: string[] = [];
      if (!creds.configured) {
        if (settings.checkoutMode === 'live') {
          missingEnvVars.push('RAZORPAY_LIVE_KEY_ID / RAZORPAY_LIVE_KEY_SECRET (or Live RAZORPAY_KEY_ID)');
        } else {
          missingEnvVars.push('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET');
        }
      }
      if (!creds.webhookConfigured) {
        missingEnvVars.push('RAZORPAY_WEBHOOK_SECRET');
      }

      let apiReachable = false;
      let apiCheckMessage = creds.configured
        ? 'Checking Razorpay API authentication...'
        : creds.sourceNote;

      if (creds.configured) {
        const probe = await razorpayApiRequest<{ items?: unknown[] }>(
          helpers,
          creds,
          'GET',
          '/orders?count=1'
        );
        if (probe.ok) {
          apiReachable = true;
          apiCheckMessage = `Authenticated with Razorpay (${creds.mode.toUpperCase()} mode).`;
        } else {
          apiReachable = false;
          apiCheckMessage = probe.error;
        }
      }

      const maskedKeyId = creds.keyId
        ? `${creds.keyId.slice(0, 12)}•••${creds.keyId.slice(-4)}`
        : '';

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        configured: creds.configured,
        apiReachable,
        mode: creds.mode,
        requestedMode: settings.checkoutMode,
        maskedKeyId,
        webhookSecretConfigured: creds.webhookConfigured,
        transactionalEmailConfigured: Boolean(emailCfg.apiKey && emailCfg.fromEmailValid),
        emailProvider: emailCfg.provider,
        serviceAccountConfigured: Boolean(
          helpers.sanitizeEnvSecret(
            process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
            'FIREBASE_SERVICE_ACCOUNT_JSON'
          )
        ),
        sourceNote: creds.sourceNote,
        statusMessage: apiCheckMessage,
        missingEnvVars,
        recentWebhooks: recentWebhookEvents.slice(0, 20),
        requestId,
      });
    })
  );

  // Shared server-authoritative cart pricing computation from Firestore product records
  async function computeAuthoritativeCart(
    rawItems: unknown,
    isCod: boolean,
    settings: PaymentPublicSettings
  ) {
    if (!Array.isArray(rawItems) || rawItems.length === 0) {
      throw Object.assign(new Error('Cart is empty.'), { status: 400, code: 'EMPTY_CART' });
    }
    if (rawItems.length > 100) {
      throw Object.assign(new Error('Maximum 100 line items per order.'), {
        status: 400,
        code: 'TOO_MANY_ITEMS',
      });
    }

    const parsedRequests = rawItems.map((entry, idx) => {
      const obj = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const productId = typeof obj.productId === 'string' ? obj.productId.trim() : '';
      const quantity = Math.floor(Number(obj.quantity) || 0);
      if (!productId || !/^[a-zA-Z0-9_-]{1,128}$/.test(productId)) {
        throw Object.assign(new Error(`Invalid product ID at item #${idx + 1}.`), {
          status: 400,
          code: 'INVALID_PRODUCT',
        });
      }
      if (quantity < 1 || quantity > 10000) {
        throw Object.assign(new Error(`Invalid quantity at item #${idx + 1}.`), {
          status: 400,
          code: 'INVALID_QUANTITY',
        });
      }
      return {
        productId,
        quantity,
        size: typeof obj.size === 'string' ? obj.size.trim().slice(0, 24) || 'M' : 'M',
        colorName:
          typeof obj.colorName === 'string'
            ? obj.colorName.trim().slice(0, 60) || 'Standard'
            : 'Standard',
        colorHex:
          typeof obj.colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(obj.colorHex)
            ? obj.colorHex
            : '#141414',
        imageUrl: typeof obj.imageUrl === 'string' ? obj.imageUrl.slice(0, 2048) : undefined,
      };
    });

    const uniqueIds = Array.from(new Set(parsedRequests.map((i) => i.productId)));
    const productDocs = new Map<string, Record<string, unknown>>();

    await Promise.all(
      uniqueIds.map(async (pid) => {
        const doc = await fetchFirestoreDocumentRest(helpers, 'products', pid);
        if (doc) productDocs.set(pid, doc);
      })
    );

    const qtyByProduct = new Map<string, number>();
    for (const item of parsedRequests) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }

    const validatedItems: Array<{
      productId: string;
      name: string;
      sku: string;
      categoryName: string;
      colorName: string;
      colorHex: string;
      size: string;
      quantity: number;
      unitPrice: number;
      lineTotal: number;
      hsnCode: string;
      imageUrl?: string;
    }> = [];

    let subtotal = 0;
    let totalUnits = 0;

    for (const reqItem of parsedRequests) {
      const pDoc = productDocs.get(reqItem.productId);
      if (!pDoc) {
        throw Object.assign(
          new Error(`Product "${reqItem.productId}" is no longer available in the catalog.`),
          { status: 400, code: 'PRODUCT_NOT_FOUND' }
        );
      }
      if (pDoc.published !== true) {
        throw Object.assign(
          new Error(`Product "${String(pDoc.name || reqItem.productId)}" is currently unavailable.`),
          { status: 400, code: 'PRODUCT_UNPUBLISHED' }
        );
      }
      const stock = typeof pDoc.stock === 'number' ? pDoc.stock : 0;
      const requestedForProduct = qtyByProduct.get(reqItem.productId) || reqItem.quantity;
      if (stock <= 0 || requestedForProduct > stock) {
        throw Object.assign(
          new Error(
            `Insufficient stock for "${String(pDoc.name || reqItem.productId)}" (available: ${stock}, requested: ${requestedForProduct}).`
          ),
          { status: 400, code: 'INSUFFICIENT_STOCK' }
        );
      }

      const regularPrice = typeof pDoc.price === 'number' && pDoc.price >= 0 ? pDoc.price : 0;
      const salePrice =
        typeof pDoc.salePrice === 'number' && pDoc.salePrice >= 0 ? pDoc.salePrice : null;
      const unitPrice =
        salePrice !== null && salePrice < regularPrice ? salePrice : regularPrice;
      const lineTotal = Math.round(unitPrice * reqItem.quantity * 100) / 100;

      subtotal += lineTotal;
      totalUnits += reqItem.quantity;

      const imgs = Array.isArray(pDoc.images) ? pDoc.images : [];
      const fallbackImg = typeof imgs[0] === 'string' ? imgs[0] : reqItem.imageUrl;

      validatedItems.push({
        productId: reqItem.productId,
        name: String(pDoc.name || 'Uniform Item').slice(0, 160),
        sku: String(pDoc.sku || reqItem.productId).slice(0, 64),
        categoryName: String(pDoc.categoryName || '').slice(0, 120),
        colorName: reqItem.colorName,
        colorHex: reqItem.colorHex,
        size: reqItem.size,
        quantity: reqItem.quantity,
        unitPrice,
        lineTotal,
        hsnCode: settings.defaultHsnCode || '6205',
        imageUrl: fallbackImg,
      });
    }

    subtotal = Math.round(subtotal * 100) / 100;
    const afterDiscount = subtotal;
    const shippingFee =
      settings.freeShippingThreshold > 0 && afterDiscount >= settings.freeShippingThreshold
        ? 0
        : Math.max(0, settings.shippingFee || 0);
    const codFee = isCod ? Math.max(0, settings.codFee || 0) : 0;
    const taxableValue = Math.max(0, afterDiscount + shippingFee + codFee);
    const taxPercent = Math.max(0, Math.min(100, settings.taxPercent || 0));
    const taxAmount = Math.round(((taxableValue * taxPercent) / 100) * 100) / 100;
    const totalAmount = Math.round((taxableValue + taxAmount) * 100) / 100;
    const amountPaise = Math.round(totalAmount * 100);

    return {
      validatedItems,
      totalUnits,
      pricing: {
        subtotal,
        discountAmount: 0,
        shippingFee,
        codFee,
        taxLabel: settings.taxLabel || 'GST',
        taxPercent,
        taxAmount,
        totalAmount,
        amountPaise,
      },
    };
  }

  // 3. Authoritative Checkout Pricing + Razorpay Order Creation (Retail / Cart)
  app.post(
    '/api/payments/create-order',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);

      if (!settings.razorpayEnabled) {
        res.status(400).json({
          ok: false,
          error: 'Online Razorpay checkout is currently disabled by the store administrator.',
          code: 'GATEWAY_DISABLED',
          requestId,
        });
        return;
      }

      if (!creds.configured) {
        res.status(503).json({
          ok: false,
          error: creds.sourceNote || 'Razorpay API keys are not configured on the server.',
          code: 'GATEWAY_NOT_CONFIGURED',
          requestId,
        });
        return;
      }

      let computed;
      try {
        computed = await computeAuthoritativeCart(req.body?.items, false, settings);
      } catch (err) {
        const e = err as Error & { status?: number; code?: string };
        res.status(e.status || 400).json({
          ok: false,
          error: e.message || 'Invalid cart items.',
          code: e.code || 'CART_VALIDATION_FAILED',
          requestId,
        });
        return;
      }

      if (computed.pricing.amountPaise < 100) {
        res.status(400).json({
          ok: false,
          error: 'Minimum online checkout amount is ₹1.00 (100 paise).',
          code: 'AMOUNT_TOO_LOW',
          requestId,
        });
        return;
      }

      const requestedOrderId =
        typeof req.body?.orderId === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(req.body.orderId)
          ? req.body.orderId.trim()
          : `ORD-${Date.now()}`;

      const rzpRes = await razorpayApiRequest<{
        id: string;
        amount: number;
        currency: string;
        receipt: string;
        status: string;
      }>(helpers, creds, 'POST', '/orders', {
        amount: computed.pricing.amountPaise,
        currency: 'INR',
        receipt: requestedOrderId.slice(0, 40),
        notes: {
          orderId: requestedOrderId,
          customerId: req.adminUser?.uid || '',
          customerEmail: req.adminUser?.email || '',
          source: 'storefront-checkout',
        },
      });

      if (!rzpRes.ok) {
        res.status(rzpRes.status >= 400 ? rzpRes.status : 502).json({
          ok: false,
          error: rzpRes.error,
          code: 'RAZORPAY_ORDER_CREATE_FAILED',
          requestId,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        orderId: requestedOrderId,
        keyId: creds.keyId,
        mode: creds.mode,
        razorpayOrderId: rzpRes.data.id,
        amountPaise: rzpRes.data.amount,
        currency: rzpRes.data.currency || 'INR',
        pricing: computed.pricing,
        totalUnits: computed.totalUnits,
        validatedItems: computed.validatedItems,
        checkoutThemeColor: settings.checkoutThemeColor,
        invoicePrefix: settings.invoicePrefix,
        requestId,
      });
    })
  );

  // 4. Authoritative Pricing Check for COD / Corporate Bank Transfer
  app.post(
    '/api/payments/create-offline-order',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const settings = await fetchPublicPaymentSettings(helpers);
      const method = req.body?.paymentMethod === 'COD' ? 'COD' : 'Bank Transfer';

      if (method === 'COD' && !settings.codEnabled) {
        res.status(400).json({
          ok: false,
          error: 'Cash on Delivery is currently disabled.',
          code: 'COD_DISABLED',
          requestId,
        });
        return;
      }
      if (method === 'Bank Transfer' && !settings.bankTransferEnabled) {
        res.status(400).json({
          ok: false,
          error: 'Bank Transfer / NEFT ordering is currently disabled.',
          code: 'BANK_TRANSFER_DISABLED',
          requestId,
        });
        return;
      }

      let computed;
      try {
        computed = await computeAuthoritativeCart(
          req.body?.items,
          method === 'COD',
          settings
        );
      } catch (err) {
        const e = err as Error & { status?: number; code?: string };
        res.status(e.status || 400).json({
          ok: false,
          error: e.message || 'Invalid cart items.',
          code: e.code || 'CART_VALIDATION_FAILED',
          requestId,
        });
        return;
      }

      if (
        method === 'COD' &&
        settings.codMaxAmount > 0 &&
        computed.pricing.totalAmount > settings.codMaxAmount
      ) {
        res.status(400).json({
          ok: false,
          error: `Cash on Delivery is permitted up to ${formatInrAmount(settings.codMaxAmount)}. Please use Razorpay Online Checkout or Bank Transfer.`,
          code: 'COD_LIMIT_EXCEEDED',
          requestId,
        });
        return;
      }

      const orderId =
        typeof req.body?.orderId === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(req.body.orderId)
          ? req.body.orderId.trim()
          : `ORD-${Date.now()}`;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        orderId,
        mode: settings.checkoutMode,
        pricing: computed.pricing,
        totalUnits: computed.totalUnits,
        validatedItems: computed.validatedItems,
        invoicePrefix: settings.invoicePrefix,
        requestId,
      });
    })
  );

  // 5. B2B Quotation Payment Order Creation
  app.post(
    '/api/payments/quotation-create-order',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const quotationId =
        typeof req.body?.quotationId === 'string' ? req.body.quotationId.trim() : '';
      const paymentStage =
        req.body?.paymentStage === 'deposit' || req.body?.paymentStage === 'balance'
          ? req.body.paymentStage
          : 'full';

      if (!quotationId || !/^[a-zA-Z0-9_-]{2,128}$/.test(quotationId)) {
        res.status(400).json({
          ok: false,
          error: 'Valid quotationId is required.',
          code: 'INVALID_QUOTATION_ID',
          requestId,
        });
        return;
      }

      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      let qDoc: Record<string, unknown> | null = null;
      try {
        qDoc = await fetchFirestoreDocumentRest(helpers, 'quotations', quotationId, idToken);
      } catch (err) {
        res.status(403).json({
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'You do not have permission to access this quotation.',
          code: 'QUOTATION_ACCESS_DENIED',
          requestId,
        });
        return;
      }

      if (!qDoc) {
        res.status(404).json({
          ok: false,
          error: 'Quotation not found.',
          code: 'QUOTATION_NOT_FOUND',
          requestId,
        });
        return;
      }

      const status = String(qDoc.status || 'Draft');
      if (status !== 'Sent' && status !== 'Accepted') {
        res.status(400).json({
          ok: false,
          error: `Quotation cannot be paid while status is "${status}".`,
          code: 'QUOTATION_NOT_PAYABLE',
          requestId,
        });
        return;
      }

      const grandTotal = typeof qDoc.grandTotal === 'number' ? qDoc.grandTotal : 0;
      const alreadyPaid = typeof qDoc.paidAmount === 'number' ? qDoc.paidAmount : 0;
      const balanceDue = Math.max(0, Math.round((grandTotal - alreadyPaid) * 100) / 100);
      const depositPercent = typeof qDoc.depositPercent === 'number' ? qDoc.depositPercent : 0;
      const configuredDeposit =
        typeof qDoc.depositAmount === 'number' && qDoc.depositAmount > 0
          ? qDoc.depositAmount
          : depositPercent > 0
            ? Math.round(((grandTotal * depositPercent) / 100) * 100) / 100
            : 0;

      let payableAmount = balanceDue;
      if (paymentStage === 'deposit' && alreadyPaid === 0 && configuredDeposit > 0) {
        payableAmount = Math.min(balanceDue, configuredDeposit);
      }

      const amountPaise = Math.round(payableAmount * 100);
      if (amountPaise < 100) {
        res.status(400).json({
          ok: false,
          error: 'No remaining balance due on this quotation.',
          code: 'NOTHING_DUE',
          requestId,
        });
        return;
      }

      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
      if (!settings.razorpayEnabled || !creds.configured) {
        res.status(503).json({
          ok: false,
          error: creds.sourceNote || 'Online payment gateway is unavailable.',
          code: 'GATEWAY_UNAVAILABLE',
          requestId,
        });
        return;
      }

      const quoteNumber = String(qDoc.quoteNumber || quotationId);
      const rzpRes = await razorpayApiRequest<{
        id: string;
        amount: number;
        currency: string;
      }>(helpers, creds, 'POST', '/orders', {
        amount: amountPaise,
        currency: 'INR',
        receipt: `${quoteNumber}-${Date.now().toString().slice(-5)}`.slice(0, 40),
        notes: {
          quotationId,
          quoteNumber,
          paymentStage,
          customerId: req.adminUser?.uid || '',
          customerEmail: req.adminUser?.email || '',
          source: 'b2b-quotation',
        },
      });

      if (!rzpRes.ok) {
        res.status(rzpRes.status >= 400 ? rzpRes.status : 502).json({
          ok: false,
          error: rzpRes.error,
          code: 'RAZORPAY_ORDER_CREATE_FAILED',
          requestId,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        quotationId,
        quoteNumber,
        keyId: creds.keyId,
        mode: creds.mode,
        razorpayOrderId: rzpRes.data.id,
        amountPaise: rzpRes.data.amount,
        payableAmount,
        currency: rzpRes.data.currency || 'INR',
        checkoutThemeColor: settings.checkoutThemeColor,
        invoicePrefix: settings.invoicePrefix,
        requestId,
      });
    })
  );

  // 6. Admin: Generate Official Razorpay Payment Link for Quotation
  app.post(
    '/api/payments/quotation-link',
    paymentLimiter,
    helpers.requireVerifiedAdmin,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const quotationId =
        typeof req.body?.quotationId === 'string' ? req.body.quotationId.trim() : '';
      const quoteNumber =
        typeof req.body?.quoteNumber === 'string' ? req.body.quoteNumber.trim() : quotationId;
      const amountRupees = Number(req.body?.amount) || 0;
      const customerName =
        typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : 'Customer';
      const customerEmail =
        typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim() : '';
      const customerPhone =
        typeof req.body?.customerPhone === 'string' ? req.body.customerPhone.trim() : '';

      const amountPaise = Math.round(amountRupees * 100);
      if (!quotationId || amountPaise < 100) {
        res.status(400).json({
          ok: false,
          error: 'Valid quotationId and amount (>= ₹1) are required.',
          code: 'INVALID_LINK_INPUT',
          requestId,
        });
        return;
      }

      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
      if (!creds.configured) {
        res.status(503).json({
          ok: false,
          error: creds.sourceNote || 'Razorpay credentials not configured.',
          code: 'GATEWAY_NOT_CONFIGURED',
          requestId,
        });
        return;
      }

      const payload: Record<string, unknown> = {
        amount: amountPaise,
        currency: 'INR',
        accept_partial: false,
        description: `CHOUDHARY & SONS Quotation ${quoteNumber}`,
        customer: {
          name: customerName.slice(0, 120),
          ...(helpers.isStrictEmailAddress(customerEmail) ? { email: customerEmail } : {}),
          ...(customerPhone.replace(/[^0-9+]/g, '').length >= 10
            ? { contact: customerPhone.replace(/[^0-9+]/g, '').slice(0, 16) }
            : {}),
        },
        notify: {
          sms: Boolean(customerPhone),
          email: helpers.isStrictEmailAddress(customerEmail),
        },
        notes: {
          quotationId,
          quoteNumber,
        },
      };

      const linkRes = await razorpayApiRequest<{
        id: string;
        short_url: string;
        status: string;
      }>(helpers, creds, 'POST', '/payment_links', payload);

      if (!linkRes.ok) {
        res.status(linkRes.status >= 400 ? linkRes.status : 502).json({
          ok: false,
          error: linkRes.error,
          code: 'PAYMENT_LINK_CREATE_FAILED',
          requestId,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        paymentLinkId: linkRes.data.id,
        paymentLinkUrl: linkRes.data.short_url,
        mode: creds.mode,
        requestId,
      });
    })
  );

  // 7. Server-Authoritative Razorpay Checkout Signature + Capture Verification
  app.post(
    '/api/payments/verify',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const razorpayOrderId =
        typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id.trim() : '';
      const razorpayPaymentId =
        typeof req.body?.razorpay_payment_id === 'string'
          ? req.body.razorpay_payment_id.trim()
          : '';
      const razorpaySignature =
        typeof req.body?.razorpay_signature === 'string'
          ? req.body.razorpay_signature.trim()
          : '';
      const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
      const customerEmail =
        typeof req.body?.customerEmail === 'string' &&
        helpers.isStrictEmailAddress(req.body.customerEmail)
          ? req.body.customerEmail.trim().toLowerCase()
          : req.adminUser?.email || '';
      const customerName =
        typeof req.body?.customerName === 'string' && req.body.customerName.trim()
          ? req.body.customerName.trim()
          : 'Valued Customer';

      if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
        res.status(400).json({
          ok: false,
          error: 'Missing Razorpay verification parameters.',
          code: 'MISSING_SIGNATURE_FIELDS',
          requestId,
        });
        return;
      }

      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
      if (!creds.configured) {
        res.status(503).json({
          ok: false,
          error: 'Razorpay credentials not configured on server.',
          code: 'GATEWAY_NOT_CONFIGURED',
          requestId,
        });
        return;
      }

      const sigValid = verifyRazorpayCheckoutSignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        creds.keySecret
      );
      if (!sigValid) {
        res.status(400).json({
          ok: false,
          error: 'Razorpay cryptographic signature verification failed.',
          code: 'INVALID_PAYMENT_SIGNATURE',
          requestId,
        });
        return;
      }

      const existingVerified = verifiedPaymentsCache.get(razorpayPaymentId);
      if (existingVerified && existingVerified.razorpayOrderId === razorpayOrderId) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          ok: true,
          verified: true,
          idempotent: true,
          razorpayOrderId,
          razorpayPaymentId,
          razorpaySignature,
          paymentMethod: existingVerified.method,
          mode: creds.mode,
          amountPaise: existingVerified.amountPaise,
          amount: Math.round(existingVerified.amountPaise) / 100,
          currency: 'INR',
          paidAt: existingVerified.paidAt,
          invoiceNumber: existingVerified.invoiceNumber,
          invoiceDate: existingVerified.invoiceDate,
          emailSent: existingVerified.emailSent,
          requestId,
        });
        return;
      }

      // Live confirmation directly with Razorpay Orders/Payments API
      const payFetch = await razorpayApiRequest<{
        id: string;
        order_id: string;
        amount: number;
        currency: string;
        status: string;
        method?: string;
        captured?: boolean;
        fee?: number;
        tax?: number;
      }>(helpers, creds, 'GET', `/payments/${encodeURIComponent(razorpayPaymentId)}`);

      if (!payFetch.ok) {
        res.status(payFetch.status >= 400 ? payFetch.status : 502).json({
          ok: false,
          error: `Unable to confirm payment with Razorpay: ${payFetch.error}`,
          code: 'RAZORPAY_PAYMENT_LOOKUP_FAILED',
          requestId,
        });
        return;
      }

      let paymentObj = payFetch.data;
      if (paymentObj.order_id !== razorpayOrderId) {
        res.status(400).json({
          ok: false,
          error: 'Payment does not match the created Razorpay order.',
          code: 'ORDER_ID_MISMATCH',
          requestId,
        });
        return;
      }

      if (paymentObj.status === 'authorized') {
        const capRes = await razorpayApiRequest<typeof paymentObj>(
          helpers,
          creds,
          'POST',
          `/payments/${encodeURIComponent(razorpayPaymentId)}/capture`,
          { amount: paymentObj.amount, currency: paymentObj.currency || 'INR' }
        );
        if (!capRes.ok) {
          res.status(402).json({
            ok: false,
            error: `Payment was authorized but capture failed: ${capRes.error}`,
            code: 'CAPTURE_FAILED',
            requestId,
          });
          return;
        }
        paymentObj = capRes.data;
      }

      if (paymentObj.status !== 'captured') {
        res.status(400).json({
          ok: false,
          error: `Payment status is "${paymentObj.status}", expected "captured".`,
          code: 'PAYMENT_NOT_CAPTURED',
          requestId,
        });
        return;
      }

      const expectedPaise = Number(req.body?.expectedAmountPaise) || 0;
      if (expectedPaise > 0 && Math.abs(paymentObj.amount - expectedPaise) > 0) {
        res.status(400).json({
          ok: false,
          error: `Captured amount (${paymentObj.amount} paise) does not match order total (${expectedPaise} paise).`,
          code: 'AMOUNT_MISMATCH',
          requestId,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const invoiceDate = nowIso.slice(0, 10);
      const invoiceNumber = `${settings.invoicePrefix}-${invoiceDate.replace(/-/g, '')}-${razorpayPaymentId.slice(-6).toUpperCase()}`;
      const methodLabel = (paymentObj.method || 'Razorpay').toUpperCase();
      const paidAmountRupees = Math.round(paymentObj.amount) / 100;

      let emailSent = false;
      if (customerEmail) {
        const mailRes = await sendSingleTransactionalEmail(helpers, {
          toEmail: customerEmail,
          toName: customerName,
          subject: `Order & Payment Confirmed — ${orderId || razorpayOrderId} | CHOUDHARY & SONS`,
          badge: 'Payment Receipt & Order Confirmation',
          headline: `Thank you, ${customerName}. Payment Verified.`,
          bodyParagraphs: [
            `We have received and verified your payment of ${formatInrAmount(paidAmountRupees)} via Razorpay (${methodLabel}).`,
            'Your order is now confirmed and queued with our uniform production & dispatch desk. You can download your GST Tax Invoice anytime from My Orders.',
          ],
          summaryRows: [
            ...(orderId ? [{ label: 'Order Reference', value: orderId }] : []),
            { label: 'Invoice Number', value: invoiceNumber },
            { label: 'Payment ID', value: razorpayPaymentId },
            { label: 'Payment Method', value: methodLabel },
            { label: 'Amount Paid', value: formatInrAmount(paidAmountRupees) },
            { label: 'Status', value: 'PAID · CONFIRMED' },
          ],
          ctaLabel: 'View Order & Download Invoice',
          ctaUrl: `${typeof req.body?.baseUrl === 'string' && req.body.baseUrl.startsWith('http') ? req.body.baseUrl : 'https://choudharyandsons.co.in'}/account`,
        });
        emailSent = mailRes.ok;
      }

      verifiedPaymentsCache.set(razorpayPaymentId, {
        razorpayPaymentId,
        razorpayOrderId,
        amountPaise: paymentObj.amount,
        method: methodLabel,
        paidAt: nowIso,
        invoiceNumber,
        invoiceDate,
        emailSent,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        verified: true,
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
        paymentMethod: methodLabel,
        mode: creds.mode,
        amountPaise: paymentObj.amount,
        amount: paidAmountRupees,
        currency: paymentObj.currency || 'INR',
        fee: typeof paymentObj.fee === 'number' ? paymentObj.fee / 100 : undefined,
        tax: typeof paymentObj.tax === 'number' ? paymentObj.tax / 100 : undefined,
        paidAt: nowIso,
        invoiceNumber,
        invoiceDate,
        emailSent,
        requestId,
      });
    })
  );

  // 8. Reconcile / Recover Razorpay Order Payment Status (handles browser tab drop or Admin re-sync)
  app.post(
    '/api/payments/reconcile',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const razorpayOrderId =
        typeof req.body?.razorpayOrderId === 'string' ? req.body.razorpayOrderId.trim() : '';
      if (!razorpayOrderId || !razorpayOrderId.startsWith('order_')) {
        res.status(400).json({
          ok: false,
          error: 'Valid razorpayOrderId is required for reconciliation.',
          code: 'INVALID_RAZORPAY_ORDER_ID',
          requestId,
        });
        return;
      }

      const settings = await fetchPublicPaymentSettings(helpers);
      const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
      if (!creds.configured) {
        res.status(503).json({
          ok: false,
          error: creds.sourceNote || 'Razorpay credentials not configured.',
          code: 'GATEWAY_NOT_CONFIGURED',
          requestId,
        });
        return;
      }

      const listRes = await razorpayApiRequest<{
        items?: Array<{
          id: string;
          order_id: string;
          amount: number;
          currency: string;
          status: string;
          method?: string;
          error_description?: string;
          amount_refunded?: number;
        }>;
      }>(helpers, creds, 'GET', `/orders/${encodeURIComponent(razorpayOrderId)}/payments`);

      if (!listRes.ok) {
        res.status(listRes.status >= 400 ? listRes.status : 502).json({
          ok: false,
          error: listRes.error,
          code: 'RECONCILE_FAILED',
          requestId,
        });
        return;
      }

      const items = Array.isArray(listRes.data.items) ? listRes.data.items : [];
      let captured = items.find((p) => p.status === 'captured' || p.status === 'refunded');
      if (!captured) {
        const authItem = items.find((p) => p.status === 'authorized');
        if (authItem) {
          const cap = await razorpayApiRequest<typeof authItem>(
            helpers,
            creds,
            'POST',
            `/payments/${encodeURIComponent(authItem.id)}/capture`,
            { amount: authItem.amount, currency: authItem.currency || 'INR' }
          );
          if (cap.ok) captured = cap.data;
        }
      }

      if (captured) {
        const sig = computeRazorpayCheckoutSignature(
          razorpayOrderId,
          captured.id,
          creds.keySecret
        );
        const nowIso = new Date().toISOString();
        const invoiceDate = nowIso.slice(0, 10);
        const invoiceNumber = `${settings.invoicePrefix}-${invoiceDate.replace(/-/g, '')}-${captured.id.slice(-6).toUpperCase()}`;

        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          ok: true,
          reconciledStatus: 'captured',
          razorpayOrderId,
          razorpayPaymentId: captured.id,
          razorpaySignature: sig,
          paymentMethod: (captured.method || 'Razorpay').toUpperCase(),
          mode: creds.mode,
          amountPaise: captured.amount,
          amount: Math.round(captured.amount) / 100,
          refundedAmount:
            typeof captured.amount_refunded === 'number'
              ? Math.round(captured.amount_refunded) / 100
              : 0,
          paidAt: nowIso,
          invoiceNumber,
          invoiceDate,
          requestId,
        });
        return;
      }

      const failed = items.find((p) => p.status === 'failed');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        reconciledStatus: failed ? 'failed' : 'pending',
        failureReason: failed?.error_description || 'No captured payment found yet.',
        attemptsCount: items.length,
        requestId,
      });
    })
  );

  // 9. Admin-Only Razorpay Refund Endpoint (Full or Partial)
  app.post(
    '/api/payments/refund',
    paymentLimiter,
    helpers.requireVerifiedAdmin,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const razorpayPaymentId =
        typeof req.body?.razorpayPaymentId === 'string'
          ? req.body.razorpayPaymentId.trim()
          : '';
      const orderId = typeof req.body?.orderId === 'string' ? req.body.orderId.trim() : '';
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 300)
          : 'Customer refund approved by CHOUDHARY & SONS';
      const amountRupees = Number(req.body?.amount) || 0;
      const customerEmail =
        typeof req.body?.customerEmail === 'string' &&
        helpers.isStrictEmailAddress(req.body.customerEmail)
          ? req.body.customerEmail.trim().toLowerCase()
          : '';
      const customerName =
        typeof req.body?.customerName === 'string' && req.body.customerName.trim()
          ? req.body.customerName.trim()
          : 'Customer';

      if (!razorpayPaymentId || !razorpayPaymentId.startsWith('pay_')) {
        res.status(400).json({
          ok: false,
          error: 'A valid Razorpay Payment ID (pay_...) is required to issue a gateway refund.',
          code: 'INVALID_PAYMENT_ID',
          requestId,
        });
        return;
      }
      if (amountRupees <= 0) {
        res.status(400).json({
          ok: false,
          error: 'Refund amount must be greater than zero.',
          code: 'INVALID_REFUND_AMOUNT',
          requestId,
        });
        return;
      }

      const lockKey = `${razorpayPaymentId}:${Math.round(amountRupees * 100)}`;
      if (activeRefundKeys.has(lockKey)) {
        res.status(409).json({
          ok: false,
          error: 'A matching refund request is already in progress.',
          code: 'REFUND_IN_PROGRESS',
          requestId,
        });
        return;
      }
      activeRefundKeys.add(lockKey);

      try {
        const settings = await fetchPublicPaymentSettings(helpers);
        const creds = resolveRazorpayCredentials(helpers, settings.checkoutMode);
        if (!creds.configured) {
          res.status(503).json({
            ok: false,
            error: creds.sourceNote || 'Razorpay credentials are not configured.',
            code: 'GATEWAY_NOT_CONFIGURED',
            requestId,
          });
          return;
        }

        const payInfo = await razorpayApiRequest<{
          id: string;
          amount: number;
          amount_refunded: number;
          status: string;
          currency: string;
        }>(helpers, creds, 'GET', `/payments/${encodeURIComponent(razorpayPaymentId)}`);

        if (!payInfo.ok) {
          res.status(payInfo.status >= 400 ? payInfo.status : 502).json({
            ok: false,
            error: payInfo.error,
            code: 'PAYMENT_LOOKUP_FAILED',
            requestId,
          });
          return;
        }

        const capturedPaise = payInfo.data.amount || 0;
        const alreadyRefundedPaise = payInfo.data.amount_refunded || 0;
        const remainingPaise = Math.max(0, capturedPaise - alreadyRefundedPaise);
        const requestedPaise = Math.round(amountRupees * 100);

        if (remainingPaise <= 0) {
          res.status(400).json({
            ok: false,
            error: 'This payment has already been fully refunded on Razorpay.',
            code: 'ALREADY_REFUNDED',
            requestId,
          });
          return;
        }

        const refundPaise = Math.min(remainingPaise, requestedPaise);
        if (refundPaise < 100) {
          res.status(400).json({
            ok: false,
            error: 'Minimum Razorpay refund amount is ₹1.00.',
            code: 'REFUND_BELOW_MIN',
            requestId,
          });
          return;
        }

        const refundRes = await razorpayApiRequest<{
          id: string;
          amount: number;
          currency: string;
          status: string;
        }>(helpers, creds, 'POST', `/payments/${encodeURIComponent(razorpayPaymentId)}/refund`, {
          amount: refundPaise,
          speed: 'normal',
          notes: {
            orderId,
            reason,
            initiatedBy: req.adminUser?.email || 'admin',
          },
        });

        if (!refundRes.ok) {
          res.status(refundRes.status >= 400 ? refundRes.status : 502).json({
            ok: false,
            error: refundRes.error,
            code: 'RAZORPAY_REFUND_FAILED',
            requestId,
          });
          return;
        }

        const refundedAmount = Math.round(refundRes.data.amount) / 100;
        const totalRefundedAfter = Math.round(alreadyRefundedPaise + refundRes.data.amount) / 100;
        const isFullRefund = alreadyRefundedPaise + refundRes.data.amount >= capturedPaise;

        let emailSent = false;
        if (customerEmail) {
          const mailRes = await sendSingleTransactionalEmail(helpers, {
            toEmail: customerEmail,
            toName: customerName,
            subject: `Refund Initiated — ${orderId || razorpayPaymentId} | CHOUDHARY & SONS`,
            badge: 'Refund Confirmation',
            headline: 'Your Refund Has Been Initiated',
            bodyParagraphs: [
              `We have processed a refund of ${formatInrAmount(refundedAmount)} against your Razorpay payment (${razorpayPaymentId}).`,
              'Depending on your bank or UPI provider, the credited funds typically reflect in 5–7 business days.',
            ],
            summaryRows: [
              ...(orderId ? [{ label: 'Order Reference', value: orderId }] : []),
              { label: 'Razorpay Refund ID', value: refundRes.data.id },
              { label: 'Refund Amount', value: formatInrAmount(refundedAmount) },
              { label: 'Reason', value: reason },
              { label: 'Refund Status', value: (refundRes.data.status || 'processed').toUpperCase() },
            ],
          });
          emailSent = mailRes.ok;
        }

        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          ok: true,
          razorpayRefundId: refundRes.data.id,
          razorpayPaymentId,
          refundedAmount,
          totalRefundedAmount: totalRefundedAfter,
          isFullRefund,
          status: refundRes.data.status === 'failed' ? 'Failed' : 'Processed',
          mode: creds.mode,
          emailSent,
          requestId,
        });
      } finally {
        activeRefundKeys.delete(lockKey);
      }
    })
  );

  // 10. Official Razorpay Webhook Handler (HMAC-SHA256 Verified on Raw Body)
  app.post(
    '/api/payments/webhook',
    webhookLimiter,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const sigHeader = String(req.headers['x-razorpay-signature'] || '').trim();
      if (!sigHeader) {
        res.status(400).json({
          ok: false,
          error: 'Missing X-Razorpay-Signature header.',
          code: 'MISSING_WEBHOOK_SIGNATURE',
          requestId,
        });
        return;
      }

      const secrets = getAllWebhookSecrets(helpers);
      if (secrets.length === 0) {
        res.status(503).json({
          ok: false,
          error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.',
          code: 'WEBHOOK_SECRET_MISSING',
          requestId,
        });
        return;
      }

      const rawPayload: Buffer | string =
        req.rawBody && req.rawBody.length > 0
          ? req.rawBody
          : typeof req.body === 'string'
            ? req.body
            : JSON.stringify(req.body || {});

      const verified = secrets.some((secret) =>
        verifyRazorpayWebhookSignature(rawPayload, sigHeader, secret)
      );
      if (!verified) {
        res.status(401).json({
          ok: false,
          error: 'Invalid Razorpay webhook signature.',
          code: 'INVALID_WEBHOOK_SIGNATURE',
          requestId,
        });
        return;
      }

      let payloadObj: {
        event?: string;
        payload?: {
          payment?: {
            entity?: {
              id?: string;
              order_id?: string;
              amount?: number;
              status?: string;
              method?: string;
              email?: string;
              error_description?: string;
              notes?: Record<string, string>;
            };
          };
          refund?: {
            entity?: {
              id?: string;
              payment_id?: string;
              amount?: number;
              status?: string;
              notes?: Record<string, string>;
            };
          };
        };
      } = {};
      try {
        payloadObj =
          req.body && typeof req.body === 'object'
            ? (req.body as typeof payloadObj)
            : JSON.parse(rawPayload.toString());
      } catch {
        payloadObj = {};
      }

      const eventType = String(payloadObj.event || 'unknown');
      const rzpEventHeader = String(req.headers['x-razorpay-event-id'] || '').trim();
      const payEntity = payloadObj.payload?.payment?.entity;
      const refundEntity = payloadObj.payload?.refund?.entity;
      const eventId =
        (rzpEventHeader ||
          `wh_${eventType.replace(/[^a-zA-Z0-9_-]/g, '_')}_${payEntity?.id || refundEntity?.id || Date.now()}`)
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 120);

      if (processedWebhookEventIds.has(eventId)) {
        res.status(200).json({ ok: true, duplicate: true, eventId, requestId });
        return;
      }
      processedWebhookEventIds.add(eventId);

      const orderId = payEntity?.notes?.orderId || refundEntity?.notes?.orderId || '';
      const nowIso = new Date().toISOString();
      const amountPaise = payEntity?.amount ?? refundEntity?.amount;
      const summary = `${eventType} · payment=${payEntity?.id || refundEntity?.payment_id || '-'} · order=${orderId || payEntity?.order_id || '-'}`;

      const record: CachedWebhookRecord = {
        eventId,
        eventType,
        razorpayOrderId: payEntity?.order_id,
        razorpayPaymentId: payEntity?.id || refundEntity?.payment_id,
        razorpayRefundId: refundEntity?.id,
        orderId: orderId || undefined,
        amountPaise,
        status: payEntity?.status || refundEntity?.status || 'received',
        verified: true,
        processed: true,
        summary,
        createdAt: nowIso,
      };
      pushWebhookCache(record);

      // Optional persistent write if FIREBASE_SERVICE_ACCOUNT_JSON is configured
      await writeFirestoreDocWithServiceAccount(helpers, 'webhook_events', eventId, {
        ...record,
      });

      // Notify customer via email if payment failed or refund processed via webhook
      const targetEmail = payEntity?.email || payEntity?.notes?.customerEmail || '';
      if (targetEmail && helpers.isStrictEmailAddress(targetEmail)) {
        if (eventType === 'payment.failed') {
          await sendSingleTransactionalEmail(helpers, {
            toEmail: targetEmail,
            toName: 'Customer',
            subject: `Payment Unsuccessful — ${orderId || payEntity?.order_id || 'Order'} | CHOUDHARY & SONS`,
            badge: 'Payment Alert',
            headline: 'Your Payment Could Not Be Completed',
            bodyParagraphs: [
              `Your payment attempt for ${orderId || payEntity?.order_id || 'your order'} did not go through (${payEntity?.error_description || 'declined by bank/gateway'}).`,
              'If your account was debited, your bank will automatically reverse the amount. You may safely retry checkout anytime from My Orders.',
            ],
            ctaLabel: 'Retry Payment in My Orders',
            ctaUrl: 'https://choudharyandsons.co.in/account',
          });
        }
      }

      res.status(200).json({ ok: true, received: true, eventId, eventType, requestId });
    })
  );

  // 11. Transactional Email Dispatch (Order Placed / Fulfillment Updates / Invoices)
  app.post(
    '/api/email/transactional',
    paymentLimiter,
    helpers.requireSignedInUser,
    helpers.asyncHandler(async (req, res) => {
      const requestId = req.requestId || helpers.generateRequestId();
      const userEmail = (req.adminUser?.email || '').toLowerCase();
      const isVerifiedAdmin =
        req.adminUser?.email_verified === true &&
        (userEmail === helpers.ownerAdminEmail.toLowerCase() || req.adminUser?.admin === true);

      const templateType = String(req.body?.templateType || '').trim();
      const toEmail = String(req.body?.toEmail || '').trim().toLowerCase();
      const toName = String(req.body?.toName || 'Customer').trim().slice(0, 120);
      const orderId = String(req.body?.orderId || '').trim().slice(0, 128);

      // Non-admin customers can only trigger receipts to their own account email
      if (!isVerifiedAdmin && toEmail !== userEmail) {
        res.status(403).json({
          ok: false,
          error: 'Only administrators may send status notifications to other customer emails.',
          code: 'FORBIDDEN_EMAIL_TARGET',
          requestId,
        });
        return;
      }

      const amount = Number(req.body?.amount) || 0;
      const status = String(req.body?.status || '').trim();
      const trackingNumber = String(req.body?.trackingNumber || '').trim();
      const courierName = String(req.body?.courierName || '').trim();
      const paymentMethod = String(req.body?.paymentMethod || '').trim();

      let subject = `Order Update — ${orderId} | CHOUDHARY & SONS`;
      let badge = 'Order Notification';
      let headline = `Update for Order ${orderId}`;
      let bodyParagraphs = [`Your order ${orderId} status has been updated to ${status || 'Updated'}.`];

      if (templateType === 'order-placed') {
        subject = `Order Received — ${orderId} | CHOUDHARY & SONS`;
        badge = 'Order Confirmation';
        headline = `Thank you, ${toName}. Order ${orderId} Received.`;
        bodyParagraphs = [
          `We have received your order ${orderId} (${paymentMethod || 'Standard Checkout'}).`,
          paymentMethod === 'Bank Transfer'
            ? 'Our finance desk will verify your NEFT/RTGS/IMPS reference and confirm production immediately.'
            : 'Our team is reviewing your order details and will send tracking details upon dispatch.',
        ];
      } else if (templateType === 'order-shipped') {
        subject = `Order Dispatched — ${orderId} | CHOUDHARY & SONS`;
        badge = 'Shipment Dispatched';
        headline = `Your Order ${orderId} Is On The Way`;
        bodyParagraphs = [
          `Good news! Your CHOUDHARY & SONS order ${orderId} has been packed and handed over to ${courierName || 'our courier partner'}.`,
          trackingNumber
            ? `Tracking Reference: ${trackingNumber}. You can view live progress in My Orders.`
            : 'Live status updates are available in your customer portal.',
        ];
      } else if (templateType === 'order-delivered') {
        subject = `Order Delivered — ${orderId} | CHOUDHARY & SONS`;
        badge = 'Delivery Completed';
        headline = `Order ${orderId} Has Been Delivered`;
        bodyParagraphs = [
          `Your CHOUDHARY & SONS order ${orderId} has been marked as Delivered.`,
          'Thank you for choosing our industrial apparel & uniform craftsmanship. Your GST Tax Invoice remains available for download anytime in My Orders.',
        ];
      } else if (templateType === 'order-cancelled') {
        subject = `Order Cancelled — ${orderId} | CHOUDHARY & SONS`;
        badge = 'Order Cancellation';
        headline = `Order ${orderId} Cancelled`;
        bodyParagraphs = [
          `Order ${orderId} has been cancelled as requested/approved.`,
          'If any online payment was captured, your refund will be processed back to the original payment method within 5–7 business days.',
        ];
      }

      const mailRes = await sendSingleTransactionalEmail(helpers, {
        toEmail,
        toName,
        subject,
        badge,
        headline,
        bodyParagraphs,
        summaryRows: [
          ...(orderId ? [{ label: 'Order ID', value: orderId }] : []),
          ...(status ? [{ label: 'Order Status', value: status }] : []),
          ...(amount > 0 ? [{ label: 'Order Total', value: formatInrAmount(amount) }] : []),
          ...(courierName ? [{ label: 'Courier', value: courierName }] : []),
          ...(trackingNumber ? [{ label: 'Tracking ID', value: trackingNumber }] : []),
        ],
        ctaLabel: 'Open My Orders',
        ctaUrl: 'https://choudharyandsons.co.in/account',
      });

      res.status(mailRes.ok ? 200 : 200).json({
        ok: mailRes.ok,
        emailSent: mailRes.ok,
        error: mailRes.error,
        requestId,
      });
    })
  );
}
