import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import {
  ALLOWED_FOLDERS,
  destroyCloudinaryAsset,
  destroyCustomerLogoAsset,
  generateCloudinaryUploadSignature,
  getCloudinaryConfig,
  listCloudinaryAssets,
  logCloudinaryStartupStatus,
  verifyCloudinaryConfiguration,
} from './cloudinary.ts';
import { registerPaymentRoutes } from './payments.ts';

export { ALLOWED_FOLDERS, getCloudinaryConfig };

function resolveModuleDir(): string {
  try {
    if (import.meta?.url) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // CommonJS / bundled serverless fallback
  }
  return process.cwd();
}

const moduleDir = resolveModuleDir();

const OWNER_ADMIN_EMAIL = 'aryanchoudhary0526@gmail.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'nth-field-g8f9p';
const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export interface VerifiedFirebaseToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
  [key: string]: unknown;
}

interface CertCacheEntry {
  keys: Record<string, string>;
  expiresAt: number;
}

let firebaseCertCache: CertCacheEntry | null = null;
let firebaseCertFetchPromise: Promise<CertCacheEntry> | null = null;

function resolveFirebaseConfig(): { projectId: string; databaseId: string } {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID || '').trim();

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(moduleDir, '..', 'firebase-applet-config.json'),
    path.resolve(moduleDir, 'firebase-applet-config.json'),
  ];

  let fileProjectId = '';
  let fileDatabaseId = '';
  for (const configPath of candidatePaths) {
    try {
      if (fs.existsSync(configPath)) {
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
          projectId?: string;
          firestoreDatabaseId?: string;
        };
        if (parsed.projectId && parsed.projectId.trim()) {
          fileProjectId = parsed.projectId.trim();
        }
        if (parsed.firestoreDatabaseId && parsed.firestoreDatabaseId.trim()) {
          fileDatabaseId = parsed.firestoreDatabaseId.trim();
        }
        if (fileProjectId) break;
      }
    } catch {
      // Fall through to next candidate or defaults
    }
  }

  return {
    projectId: envProjectId || fileProjectId || DEFAULT_FIREBASE_PROJECT_ID,
    databaseId: envDatabaseId || fileDatabaseId || '(default)',
  };
}

function resolveFirebaseProjectId(): string {
  return resolveFirebaseConfig().projectId;
}

function parseMaxAgeSeconds(cacheControl: string | null): number {
  if (!cacheControl) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControl);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed) || parsed <= 0) return 60;
  return Math.min(parsed, 86_400);
}

async function getFirebasePublicKeys(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && firebaseCertCache && firebaseCertCache.expiresAt > now) {
    return firebaseCertCache.keys;
  }

  if (!forceRefresh && firebaseCertFetchPromise) {
    const entry = await firebaseCertFetchPromise;
    return entry.keys;
  }

  firebaseCertFetchPromise = (async () => {
    const response = await fetchWithServerTimeout(
      FIREBASE_CERT_URL,
      { method: 'GET', headers: { Accept: 'application/json' } },
      10_000
    );
    if (!response.ok) {
      throw new Error(`Failed to fetch Firebase public keys (HTTP ${response.status}).`);
    }
    const keys = (await response.json()) as Record<string, string>;
    if (!keys || typeof keys !== 'object' || Object.keys(keys).length === 0) {
      throw new Error('Firebase public keys endpoint returned an empty key map.');
    }
    const maxAgeSec = parseMaxAgeSeconds(response.headers.get('cache-control'));
    const entry: CertCacheEntry = {
      keys,
      expiresAt: Date.now() + maxAgeSec * 1000,
    };
    firebaseCertCache = entry;
    return entry;
  })();

  try {
    const entry = await firebaseCertFetchPromise;
    return entry.keys;
  } finally {
    firebaseCertFetchPromise = null;
  }
}

function decodeBase64UrlJson<T>(segment: string, label: string): T {
  try {
    const decoded = Buffer.from(segment, 'base64url').toString('utf8');
    return JSON.parse(decoded) as T;
  } catch {
    throw new Error(`Invalid Firebase ID token ${label}.`);
  }
}

/**
 * Verifies a Firebase Auth ID token using Node's built-in crypto RS256 verification
 * against Google's official x509 certificates for Firebase Auth.
 * Avoids ESM/CJS transitive loader conflicts (such as jwks-rsa -> jose) in Vercel Serverless.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
  projectId: string = resolveFirebaseProjectId()
): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3 || parts.some((part) => !part)) {
    throw new Error('Malformed Firebase ID token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: unknown; kid?: unknown }>(headerB64, 'header');

  if (header.alg !== 'RS256') {
    throw new Error('Firebase ID token has unsupported signing algorithm.');
  }
  if (typeof header.kid !== 'string' || !header.kid.trim()) {
    throw new Error('Firebase ID token header is missing key ID (kid).');
  }

  let keys = await getFirebasePublicKeys(false);
  let certPem = keys[header.kid];
  if (!certPem) {
    keys = await getFirebasePublicKeys(true);
    certPem = keys[header.kid];
  }
  if (typeof certPem !== 'string' || !certPem.includes('BEGIN CERTIFICATE')) {
    throw new Error('Firebase ID token signing key ID is unrecognized.');
  }

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBuffer = Buffer.from(signatureB64, 'base64url');
    signatureValid = verifier.verify(certPem, signatureBuffer);
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const payload = decodeBase64UrlJson<Record<string, unknown>>(payloadB64, 'payload');
  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new Error('Firebase ID token audience (aud) mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase ID token issuer (iss) mismatch.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Firebase ID token subject (sub) claim is invalid.');
  }
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat) || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at (iat) claim is in the future.');
  }
  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== 'number' ||
      !Number.isFinite(payload.auth_time) ||
      payload.auth_time > nowSec + 300)
  ) {
    throw new Error('Firebase ID token auth_time claim is invalid.');
  }

  return {
    ...(payload as Record<string, unknown>),
    uid: payload.sub,
    sub: payload.sub,
    aud: payload.aud,
    iss: payload.iss,
    iat: payload.iat,
    exp: payload.exp,
    auth_time: typeof payload.auth_time === 'number' ? payload.auth_time : undefined,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: payload.email_verified === true,
    admin: payload.admin === true,
  };
}

interface AdminRequest extends Request {
  adminUser?: VerifiedFirebaseToken;
  requestId?: string;
  _body?: boolean;
  rawBody?: Buffer;
}

function generateRequestId(): string {
  try {
    return `req_${crypto.randomBytes(6).toString('hex')}`;
  } catch {
    return `req_${Date.now().toString(36)}`;
  }
}

/**
 * Wraps async Express 4 route handlers / middleware so rejected promises always
 * flow into the safe JSON error middleware instead of causing unhandled rejections or crashes.
 */
function asyncHandler(
  fn: (req: AdminRequest, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: AdminRequest, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// Simple in-memory sliding-window rate limiter per IP + bucket
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: AdminRequest, res: Response, next: NextFunction): void => {
    const ip =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : req.socket?.remoteAddress) || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const existing = rateLimitBuckets.get(key);

    if (!existing || existing.resetAt <= now) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
        code: 'RATE_LIMITED',
        requestId: req.requestId,
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

const DEFAULT_EMAIL_FROM_ADDRESS = 'choudharyandsons.co@gmail.com';
const DEFAULT_EMAIL_FROM_NAME = 'CHOUDHARY & SONS';
const DEFAULT_EMAIL_REPLY_TO = 'choudharyandsons.co@gmail.com';
const STRICT_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isStrictEmailAddress(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length >= 5 && raw.length <= 160 && STRICT_EMAIL_REGEX.test(raw.trim());
}

function sanitizeEnvSecret(raw: string | undefined, varName: string): string {
  let val = (raw || '').trim();
  const prefix = `${varName}=`;
  if (val.startsWith(prefix)) {
    val = val.slice(prefix.length).trim();
  }
  if (
    (val.startsWith('"') && val.endsWith('"')) ||
    (val.startsWith("'") && val.endsWith("'"))
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

function getEmailProviderConfig() {
  const brevoApiKey = sanitizeEnvSecret(process.env.BREVO_API_KEY, 'BREVO_API_KEY');
  const resendApiKey = sanitizeEnvSecret(process.env.RESEND_API_KEY, 'RESEND_API_KEY');
  const envFromEmail = sanitizeEnvSecret(process.env.EMAIL_FROM_ADDRESS, 'EMAIL_FROM_ADDRESS');
  const fromEmail = envFromEmail || DEFAULT_EMAIL_FROM_ADDRESS;
  const fromEmailValid = isStrictEmailAddress(fromEmail);
  const fromName =
    sanitizeEnvSecret(process.env.EMAIL_FROM_NAME, 'EMAIL_FROM_NAME') || DEFAULT_EMAIL_FROM_NAME;
  const envReplyTo = sanitizeEnvSecret(process.env.EMAIL_REPLY_TO, 'EMAIL_REPLY_TO');
  const replyTo = envReplyTo || DEFAULT_EMAIL_REPLY_TO;
  const replyToValid = isStrictEmailAddress(replyTo);

  if (brevoApiKey) {
    return {
      provider: 'Brevo' as const,
      apiKey: brevoApiKey,
      fromEmail,
      fromEmailValid,
      fromName,
      replyTo,
      replyToValid,
    };
  }
  if (resendApiKey) {
    return {
      provider: 'Resend' as const,
      apiKey: resendApiKey,
      fromEmail,
      fromEmailValid,
      fromName,
      replyTo,
      replyToValid,
    };
  }
  return {
    provider: 'None' as const,
    apiKey: '',
    fromEmail,
    fromEmailValid,
    fromName,
    replyTo,
    replyToValid,
  };
}

interface CampaignSendRecord {
  state: 'in-flight' | 'completed';
  startedAt: number;
  expiresAt: number;
  summary?: Record<string, unknown>;
}

const campaignIdempotencyStore = new Map<string, CampaignSendRecord>();
const activeCampaignSendIds = new Set<string>();

function pruneIdempotencyStore(now = Date.now()): void {
  for (const [k, entry] of campaignIdempotencyStore.entries()) {
    if (entry.expiresAt <= now) {
      campaignIdempotencyStore.delete(k);
    }
  }
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const secs = Number(headerVal.trim());
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(Math.max(secs * 1000, 300), 3000);
  }
  return null;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runner(): Promise<void> {
    while (true) {
      const idx = nextIndex;
      nextIndex += 1;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workerCount = Math.min(Math.max(1, limit), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runner()));
  return results;
}

async function fetchWithServerTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 15_000
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHttpsUrl(raw: string): string {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

interface IncomingEmailProduct {
  name?: string;
  price?: string;
  priceFormatted?: string;
  categoryName?: string;
  imageUrl?: string;
  url?: string;
}

interface IncomingEmailBlock {
  id?: string;
  type?: string;
  title?: string;
  text?: string;
  imageUrl?: string;
  images?: Array<{ url?: string; caption?: string; linkUrl?: string }>;
  ctaLabel?: string;
  ctaUrl?: string;
  couponCode?: string;
  badgeText?: string;
  alignment?: 'left' | 'center';
}

function renderEmailContentBlock(block: IncomingEmailBlock, defaultCtaUrl: string): string {
  const type = String(block.type || '').trim();
  const align = block.alignment === 'center' ? 'center' : 'left';
  const title = typeof block.title === 'string' ? block.title.trim() : '';
  const text = typeof block.text === 'string' ? block.text.trim() : '';
  const safeImg = typeof block.imageUrl === 'string' ? sanitizeHttpsUrl(block.imageUrl.trim()) : '';
  const safeCta = typeof block.ctaUrl === 'string' ? sanitizeHttpsUrl(block.ctaUrl.trim()) : defaultCtaUrl;

  if (type === 'heading' && title) {
    return `<div style="margin:22px 0 10px;text-align:${align};">
      ${block.badgeText ? `<p style="margin:0 0 6px;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#737373;">${escapeHtml(block.badgeText)}</p>` : ''}
      <h2 style="margin:0;font-size:20px;line-height:1.3;color:#000000;">${escapeHtml(title)}</h2>
    </div>`;
  }

  if (type === 'paragraph' && text) {
    return `<p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#404040;white-space:pre-line;text-align:${align};">${escapeHtml(text)}</p>`;
  }

  if (type === 'image' && safeImg) {
    const imgTag = `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(title || 'CHOUDHARY & SONS')}" style="width:100%;max-height:360px;object-fit:cover;display:block;border:1px solid #E5E5E5;" />`;
    return `<div style="margin:18px 0;text-align:${align};">
      ${safeCta ? `<a href="${escapeHtml(safeCta)}" style="display:block;text-decoration:none;">${imgTag}</a>` : imgTag}
      ${text ? `<p style="margin:8px 0 0;font-size:12px;color:#525252;">${escapeHtml(text)}</p>` : ''}
    </div>`;
  }

  if (type === 'image-text' && (safeImg || title || text)) {
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:18px 0;border:1px solid #E5E5E5;background:#FAFAFA;">
      <tr>
        ${safeImg ? `<td style="width:45%;vertical-align:top;"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(title || 'Uniform Highlight')}" style="width:100%;height:190px;object-fit:cover;display:block;" /></td>` : ''}
        <td style="padding:18px;vertical-align:middle;">
          ${block.badgeText ? `<p style="margin:0 0 6px;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#737373;">${escapeHtml(block.badgeText)}</p>` : ''}
          ${title ? `<h3 style="margin:0 0 8px;font-size:16px;color:#000000;">${escapeHtml(title)}</h3>` : ''}
          ${text ? `<p style="margin:0 0 12px;font-size:13px;line-height:1.55;color:#404040;white-space:pre-line;">${escapeHtml(text)}</p>` : ''}
          ${block.ctaLabel && safeCta ? `<a href="${escapeHtml(safeCta)}" style="font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#000000;text-decoration:underline;">${escapeHtml(block.ctaLabel)}</a>` : ''}
        </td>
      </tr>
    </table>`;
  }

  if (type === 'multi-image' && Array.isArray(block.images) && block.images.length > 0) {
    const validImgs = block.images
      .map((item) => ({
        url: item?.url ? sanitizeHttpsUrl(item.url.trim()) : '',
        caption: typeof item?.caption === 'string' ? item.caption.trim() : '',
        linkUrl: item?.linkUrl ? sanitizeHttpsUrl(item.linkUrl.trim()) : safeCta,
      }))
      .filter((i) => i.url)
      .slice(0, 4);
    if (validImgs.length === 0) return '';
    const cells = validImgs.map((img) => `
      <td style="width:${validImgs.length === 1 ? '100%' : '50%'};padding:6px;vertical-align:top;">
        <a href="${escapeHtml(img.linkUrl || '#')}" style="display:block;text-decoration:none;">
          <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.caption || 'Collection Showcase')}" style="width:100%;height:170px;object-fit:cover;display:block;border:1px solid #E5E5E5;" />
        </a>
        ${img.caption ? `<p style="margin:6px 0 0;font-size:12px;color:#262626;font-weight:500;">${escapeHtml(img.caption)}</p>` : ''}
      </td>`);
    const rows: string[] = [];
    for (let i = 0; i < cells.length; i += 2) {
      rows.push(`<tr>${cells[i]}${cells[i + 1] || (validImgs.length > 1 ? '<td style="width:50%;padding:6px;"></td>' : '')}</tr>`);
    }
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;">${rows.join('')}</table>`;
  }

  if (type === 'promo-banner' && (title || text)) {
    return `<div style="margin:20px 0;padding:22px 24px;background:#111111;color:#FFFFFF;text-align:${align};">
      ${block.badgeText ? `<p style="margin:0 0 6px;font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#A3A3A3;">${escapeHtml(block.badgeText)}</p>` : ''}
      ${title ? `<h3 style="margin:0 0 8px;font-size:18px;line-height:1.3;color:#FFFFFF;">${escapeHtml(title)}</h3>` : ''}
      ${text ? `<p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#D4D4D4;">${escapeHtml(text)}</p>` : ''}
      ${block.ctaLabel && safeCta ? `<a href="${escapeHtml(safeCta)}" style="display:inline-block;padding:10px 20px;background:#FFFFFF;color:#000000;text-decoration:none;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(block.ctaLabel)}</a>` : ''}
    </div>`;
  }

  if (type === 'coupon' && (block.couponCode || title)) {
    return `<div style="margin:20px 0;padding:18px 20px;background:#FAFAFA;border:1px dashed #171717;text-align:center;">
      ${title ? `<p style="margin:0 0 6px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#525252;">${escapeHtml(title)}</p>` : ''}
      ${block.couponCode ? `<p style="margin:4px 0;font-size:20px;font-family:monospace;font-weight:700;letter-spacing:0.18em;color:#000000;">${escapeHtml(block.couponCode)}</p>` : ''}
      ${text ? `<p style="margin:6px 0 0;font-size:12px;color:#525252;">${escapeHtml(text)}</p>` : ''}
    </div>`;
  }

  if (type === 'cta' && block.ctaLabel && safeCta) {
    return `<p style="margin:20px 0;text-align:${align};"><a href="${escapeHtml(safeCta)}" style="display:inline-block;padding:13px 26px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(block.ctaLabel)}</a></p>`;
  }

  return '';
}

function buildCampaignHtml(params: {
  campaignType: string;
  previewText?: string;
  headline: string;
  body: string;
  bannerImageUrl?: string;
  offerDetails?: string;
  discountCode?: string;
  ctaLabel: string;
  ctaUrl: string;
  blocks?: IncomingEmailBlock[];
  products: IncomingEmailProduct[];
  unsubscribeUrl: string;
  preferencesUrl: string;
  officeAddress?: string;
  contactEmail?: string;
  contactPhone?: string;
}): string {
  const safeCtaUrl = sanitizeHttpsUrl(params.ctaUrl);
  const safeBannerImg = params.bannerImageUrl ? sanitizeHttpsUrl(params.bannerImageUrl) : '';
  const safeUnsubUrl = sanitizeHttpsUrl(params.unsubscribeUrl) || '#';
  const safePrefUrl = sanitizeHttpsUrl(params.preferencesUrl) || '#';

  const productBlocks = params.products
    .slice(0, 8)
    .map((p) => {
      const safeImg = p.imageUrl ? sanitizeHttpsUrl(p.imageUrl) : '';
      const safeUrl = p.url ? sanitizeHttpsUrl(p.url) : safeCtaUrl;
      const displayName = (p.name || 'Uniform Product').trim();
      const displayPrice = (p.priceFormatted || p.price || '').trim();
      const displayCategory = (p.categoryName || '').trim();
      return `
        <td style="width:50%;padding:8px;vertical-align:top;">
          <div style="border:1px solid #E5E5E5;background:#FFFFFF;">
            ${
              safeImg
                ? `<a href="${escapeHtml(safeUrl || '#')}" style="display:block;text-decoration:none;"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(displayName)}" style="width:100%;height:200px;object-fit:cover;display:block;" /></a>`
                : ''
            }
            <div style="padding:12px;">
              ${displayCategory ? `<p style="margin:0 0 4px;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#737373;">${escapeHtml(displayCategory)}</p>` : ''}
              <p style="margin:0;font-size:13px;font-weight:600;color:#000000;">${escapeHtml(displayName)}</p>
              ${displayPrice ? `<p style="margin:4px 0 0;font-size:12px;font-family:monospace;color:#525252;">${escapeHtml(displayPrice)}</p>` : ''}
            </div>
          </div>
        </td>`;
    });

  const productRows: string[] = [];
  for (let i = 0; i < productBlocks.length; i += 2) {
    productRows.push(
      `<tr>${productBlocks[i]}${productBlocks[i + 1] || '<td style="width:50%;padding:8px;"></td>'}</tr>`
    );
  }

  const renderedBlocks = Array.isArray(params.blocks)
    ? params.blocks.map((b) => renderEmailContentBlock(b, safeCtaUrl)).filter(Boolean).join('')
    : '';

  const contactBits = [params.contactEmail, params.contactPhone].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:0;background:#F5F5F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;">
  ${
    params.previewText
      ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(params.previewText)}</div>`
      : ''
  }
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F5F5F5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E5E5;">
          <tr>
            <td style="background:#000000;color:#FFFFFF;padding:24px 32px;text-align:center;">
              <p style="margin:0;font-size:18px;letter-spacing:0.28em;font-weight:700;text-transform:uppercase;">CHOUDHARY &amp; SONS</p>
              <p style="margin:6px 0 0;font-size:11px;letter-spacing:0.14em;color:#A3A3A3;text-transform:uppercase;">${escapeHtml(params.campaignType)}</p>
            </td>
          </tr>
          ${
            safeBannerImg
              ? `<tr><td style="padding:0;"><a href="${escapeHtml(safeCtaUrl || '#')}" style="display:block;text-decoration:none;"><img src="${escapeHtml(safeBannerImg)}" alt="${escapeHtml(params.headline)}" style="width:100%;max-height:320px;object-fit:cover;display:block;" /></a></td></tr>`
              : ''
          }
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#000000;">${escapeHtml(params.headline)}</h1>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#404040;white-space:pre-line;">${escapeHtml(params.body)}</p>
              ${
                params.offerDetails
                  ? `<div style="margin:0 0 18px;padding:14px 16px;background:#F8F8F8;border-left:3px solid #000000;font-size:13px;color:#111111;">${escapeHtml(params.offerDetails)}</div>`
                  : ''
              }
              ${
                params.discountCode
                  ? `<div style="margin:0 0 22px;padding:14px 16px;background:#FAFAFA;border:1px dashed #171717;text-align:center;">
                      <p style="margin:0 0 4px;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#737373;">Privileged Offer Code</p>
                      <p style="margin:0;font-size:18px;font-family:monospace;font-weight:700;letter-spacing:0.16em;color:#000000;">${escapeHtml(params.discountCode)}</p>
                    </div>`
                  : ''
              }
              ${renderedBlocks}
              ${
                productRows.length > 0
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 22px;">${productRows.join('')}</table>`
                  : ''
              }
              ${
                safeCtaUrl && params.ctaLabel
                  ? `<p style="margin:24px 0 8px;"><a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;padding:13px 26px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(params.ctaLabel)}</a></p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="background:#FAFAFA;border-top:1px solid #E5E5E5;padding:20px 32px;font-size:11px;line-height:1.6;color:#737373;">
              <p style="margin:0 0 6px;color:#171717;font-weight:600;">CHOUDHARY &amp; SONS · Elite Apparel &amp; Uniform Manufacturing</p>
              ${params.officeAddress ? `<p style="margin:0 0 4px;">${escapeHtml(params.officeAddress)}</p>` : ''}
              ${contactBits.length > 0 ? `<p style="margin:0 0 6px;">${escapeHtml(contactBits.join(' · '))}</p>` : ''}
              <p style="margin:0;">You are receiving this email because you explicitly opted in to CHOUDHARY &amp; SONS updates.</p>
              <p style="margin:8px 0 0;">
                <a href="${escapeHtml(safeUnsubUrl)}" style="color:#000000;text-decoration:underline;">Unsubscribe immediately</a>
                &nbsp;·&nbsp;
                <a href="${escapeHtml(safePrefUrl)}" style="color:#000000;text-decoration:underline;">Manage email preferences</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

const requireVerifiedAdmin = asyncHandler(
  async (req: AdminRequest, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authentication required. Missing Bearer token.',
        code: 'AUTH_MISSING_TOKEN',
        requestId: req.requestId,
      });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({
        error: 'Authentication required. Empty Bearer token.',
        code: 'AUTH_EMPTY_TOKEN',
        requestId: req.requestId,
      });
      return;
    }

    try {
      const decoded = await verifyFirebaseIdToken(idToken);
      const email = (decoded.email || '').toLowerCase();
      const isVerified = decoded.email_verified === true;
      const isOwnerOrClaimAdmin =
        isVerified && (email === OWNER_ADMIN_EMAIL || decoded.admin === true);

      if (!isOwnerOrClaimAdmin) {
        console.warn(
          `[Auth] [${req.requestId}] Forbidden admin API access attempt on ${req.method} ${req.path} (verified=${String(isVerified)})`
        );
        res.status(403).json({
          error:
            'Access denied. Only verified CHOUDHARY & SONS administrators may access this endpoint.',
          code: 'AUTH_FORBIDDEN',
          requestId: req.requestId,
        });
        return;
      }

      req.adminUser = decoded;
      next();
    } catch (err) {
      console.warn(
        `[Auth] [${req.requestId}] Rejected invalid/expired Firebase ID token on ${req.method} ${req.path}: ${
          err instanceof Error ? err.message : 'verification failed'
        }`
      );
      res.status(401).json({
        error: 'Invalid or expired Firebase authentication token. Please sign in again.',
        code: 'AUTH_INVALID_TOKEN',
        requestId: req.requestId,
      });
    }
  }
);

const requireSignedInUser = asyncHandler(
  async (req: AdminRequest, res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Sign-in required to delete stored logo assets.',
        code: 'AUTH_MISSING_TOKEN',
        requestId: req.requestId,
      });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({
        error: 'Sign-in required. Empty Bearer token.',
        code: 'AUTH_EMPTY_TOKEN',
        requestId: req.requestId,
      });
      return;
    }

    try {
      req.adminUser = await verifyFirebaseIdToken(idToken);
      next();
    } catch {
      res.status(401).json({
        error: 'Invalid or expired session token. Please sign in again.',
        code: 'AUTH_INVALID_TOKEN',
        requestId: req.requestId,
      });
    }
  }
);

export function createApiApp(): Express {
  logCloudinaryStartupStatus();

  const app = express();
  app.disable('x-powered-by');

  // Attach unique requestId to every incoming request for structured diagnostics & troubleshooting
  app.use((req: AdminRequest, res: Response, next: NextFunction) => {
    const rid = generateRequestId();
    req.requestId = rid;
    res.setHeader('X-Request-Id', rid);
    next();
  });

  // If Vercel's Node runtime already parsed req.body before invoking Express,
  // mark it so express.json() does not attempt to re-read a consumed stream.
  app.use((req: AdminRequest, _res: Response, next: NextFunction) => {
    if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
      req._body = true;
    }
    next();
  });

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as AdminRequest).rawBody = buf;
      },
    })
  );

  // Baseline security headers (iframe-compatible — omits X-Frame-Options)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const cloudinaryLimiter = createRateLimiter('cloudinary', 120, 60_000);
  const emailLimiter = createRateLimiter('email', 20, 60_000);

  // --- SEO ENDPOINTS ---
  const resolveSeoBaseUrl = (req: Request): string => {
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.get('host') || '');
    const lowerHost = forwardedHost.toLowerCase();
    if (lowerHost.includes('localhost') || lowerHost.includes('127.0.0.1')) {
      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      return `${proto}://${forwardedHost}`;
    }
    return 'https://choudharyandsons.co.in';
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveSeoBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/login\nDisallow: /account\nDisallow: /login\nDisallow: /register\nDisallow: /email-preferences\nDisallow: /unsubscribe\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get(
    '/sitemap.xml',
    asyncHandler(async (req: Request, res: Response) => {
      const baseUrl = resolveSeoBaseUrl(req);
      const publicPaths: { path: string; changefreq: string; priority: string }[] = [
        { path: '/', changefreq: 'weekly', priority: '1.0' },
        { path: '/products', changefreq: 'weekly', priority: '0.9' },
        { path: '/categories', changefreq: 'weekly', priority: '0.85' },
        { path: '/custom-uniforms', changefreq: 'monthly', priority: '0.85' },
        { path: '/industries', changefreq: 'monthly', priority: '0.8' },
        { path: '/journal', changefreq: 'daily', priority: '0.85' },
        { path: '/bulk-orders', changefreq: 'monthly', priority: '0.85' },
        { path: '/about', changefreq: 'monthly', priority: '0.75' },
        { path: '/contact', changefreq: 'monthly', priority: '0.75' },
      ];
      const today = new Date().toISOString().slice(0, 10);
      const nowMs = Date.now();

      type SitemapEntry = { loc: string; lastmod: string; changefreq: string; priority: string };
      const dynamicBlogUrls: SitemapEntry[] = [];
      const dynamicCategoryUrls: SitemapEntry[] = [];
      const dynamicProductUrls: SitemapEntry[] = [];

      try {
        const { projectId, databaseId } = resolveFirebaseConfig();
        const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          projectId
        )}/databases/${encodeURIComponent(databaseId)}/documents:runQuery`;

        type FirestoreQueryRow = {
          document?: {
            updateTime?: string;
            fields?: Record<
              string,
              { stringValue?: string; booleanValue?: boolean }
            >;
          };
        };

        const runSitemapQuery = async (structuredQuery: Record<string, unknown>) => {
          const resp = await fetchWithServerTimeout(
            endpoint,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ structuredQuery }),
            },
            3_000
          );
          if (!resp.ok) return [] as FirestoreQueryRow[];
          return (await resp.json()) as FirestoreQueryRow[];
        };

        const [blogRows, categoryRows, productRows] = await Promise.all([
          runSitemapQuery({
            from: [{ collectionId: 'blog_posts' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 200,
          }),
          runSitemapQuery({
            from: [{ collectionId: 'categories' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'visible' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 100,
          }),
          runSitemapQuery({
            from: [{ collectionId: 'products' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'published' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 300,
          }),
        ]);

        const seenBlogSlugs = new Set<string>();
        for (const row of blogRows) {
          const fields = row.document?.fields;
          if (!fields) continue;
          const statusVal = fields.status?.stringValue || '';
          const slugVal = (fields.slug?.stringValue || '').trim();
          if (statusVal !== 'published' || !/^[a-z0-9-]+$/.test(slugVal) || seenBlogSlugs.has(slugVal)) {
            continue;
          }
          const publishedAtStr = fields.publishedAt?.stringValue || '';
          if (publishedAtStr) {
            const parsedMs = Date.parse(publishedAtStr);
            if (Number.isFinite(parsedMs) && parsedMs > nowMs) continue;
          }
          seenBlogSlugs.add(slugVal);
          const lastmod =
            (fields.publishedAt?.stringValue || row.document?.updateTime || '').slice(0, 10) ||
            today;
          dynamicBlogUrls.push({
            loc: `${baseUrl}/journal/${encodeURIComponent(slugVal)}`,
            lastmod,
            changefreq: 'weekly',
            priority: '0.75',
          });
        }

        const seenCategorySlugs = new Set<string>();
        for (const row of categoryRows) {
          const fields = row.document?.fields;
          if (!fields) continue;
          if (fields.active?.booleanValue === false) continue;
          const slugVal = (fields.slug?.stringValue || '').trim();
          if (!/^[a-z0-9-]+$/.test(slugVal) || seenCategorySlugs.has(slugVal)) continue;
          seenCategorySlugs.add(slugVal);
          dynamicCategoryUrls.push({
            loc: `${baseUrl}/categories/${encodeURIComponent(slugVal)}`,
            lastmod: (row.document?.updateTime || '').slice(0, 10) || today,
            changefreq: 'weekly',
            priority: '0.8',
          });
        }

        const seenProductSlugs = new Set<string>();
        for (const row of productRows) {
          const fields = row.document?.fields;
          if (!fields) continue;
          const slugVal = (fields.slug?.stringValue || fields.id?.stringValue || '').trim();
          if (!/^[a-zA-Z0-9_-]+$/.test(slugVal) || seenProductSlugs.has(slugVal)) continue;
          seenProductSlugs.add(slugVal);
          dynamicProductUrls.push({
            loc: `${baseUrl}/products/${encodeURIComponent(slugVal)}`,
            lastmod: (row.document?.updateTime || '').slice(0, 10) || today,
            changefreq: 'weekly',
            priority: '0.8',
          });
        }
      } catch {
        // Non-blocking fallback: still emit static routes cleanly if Firestore query times out
      }

      const toXmlUrl = (entry: SitemapEntry) =>
        `  <url>\n    <loc>${escapeHtml(entry.loc)}</loc>\n    <lastmod>${escapeHtml(entry.lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`;

      const staticEntries = publicPaths.map((entry) =>
        toXmlUrl({
          loc: `${baseUrl}${entry.path}`,
          lastmod: today,
          changefreq: entry.changefreq,
          priority: entry.priority,
        })
      );

      const allDynamicEntries = [
        ...dynamicCategoryUrls.map(toXmlUrl),
        ...dynamicProductUrls.map(toXmlUrl),
        ...dynamicBlogUrls.map(toXmlUrl),
      ];

      res
        .type('application/xml')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
            ...staticEntries,
            ...allDynamicEntries,
          ].join('\n')}\n</urlset>\n`
        );
    })
  );

  // --- CLOUDINARY ADMIN ENDPOINTS (Official Cloudinary SDK) ---

  // Admin-only structured verification & diagnostic endpoint (never exposes API keys or secrets)
  app.get(
    '/api/cloudinary/status',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const report = await verifyCloudinaryConfiguration(requestId);
      console.info(
        `[Cloudinary Status] [${requestId}] status=${report.status} configured=${String(report.configured)} sdkOk=${String(report.checks.sdkInitialization.ok)} signOk=${String(report.checks.signatureGeneration.ok)}`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(report);
    })
  );

  app.all('/api/cloudinary/status', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'GET');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/status. Use GET.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  // Admin-only signed upload parameter generator using official Cloudinary SDK
  app.post(
    '/api/cloudinary/sign',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const folderKey =
        typeof req.body?.folder === 'string' && req.body.folder.trim()
          ? req.body.folder.trim()
          : 'products';
      const resourceType = req.body?.resourceType === 'video' ? 'video' : 'image';

      const result = generateCloudinaryUploadSignature(folderKey, resourceType);
      if (!result.ok) {
        const logFn = result.httpStatus >= 500 ? console.error : console.warn;
        logFn(
          `[Cloudinary Sign] [${requestId}] Rejected (${result.httpStatus} ${result.code}) folder="${folderKey}": ${result.error}`
        );
        res.setHeader('Cache-Control', 'no-store');
        res.status(result.httpStatus).json({
          error: result.error,
          code: result.code,
          missingEnvVars: result.missingEnvVars,
          requestId,
        });
        return;
      }

      console.info(
        `[Cloudinary Sign] [${requestId}] Signed upload params for cloud="${result.payload.cloudName}" folder="${result.payload.assetFolder}" type="${resourceType}" preset="${result.payload.uploadPreset || '(none)'}"`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ...result.payload,
        requestId,
      });
    })
  );

  app.all('/api/cloudinary/sign', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/sign. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  // Admin-only secure Cloudinary asset deletion by public_id (verifies choudhary-sons/ folder ownership)
  app.post(
    '/api/cloudinary/delete',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const publicId = typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : '';
      const resourceType = req.body?.resourceType === 'video' ? 'video' : 'image';

      const result = await destroyCloudinaryAsset(publicId, resourceType);
      if (!result.ok) {
        console.error(
          `[Cloudinary Delete] [${requestId}] Failed (${result.httpStatus} ${result.code}) publicId="${publicId}": ${result.error}`
        );
        res.status(result.httpStatus).json({
          error: result.error,
          code: result.code,
          missingEnvVars: result.missingEnvVars,
          requestId,
        });
        return;
      }

      res.status(200).json({
        deleted: result.deleted,
        result: result.result,
        requestId,
      });
    })
  );

  app.all('/api/cloudinary/delete', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/delete. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  // Admin-only Cloudinary asset library browser
  app.get(
    '/api/cloudinary/resources',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const folder = typeof req.query.folder === 'string' ? req.query.folder.trim() : 'all';
      const maxResults = Number(req.query.maxResults) || 48;

      const result = await listCloudinaryAssets(folder, maxResults);
      if (!result.ok) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(result.httpStatus).json({
          error: result.error,
          code: result.code,
          missingEnvVars: result.missingEnvVars,
          requestId,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        cloudName: result.cloudName,
        resources: result.resources,
        requestId,
      });
    })
  );

  app.all('/api/cloudinary/resources', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'GET');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/resources. Use GET.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  // --- CLOUDINARY CUSTOMER LOGO ENDPOINTS (Locked strictly to choudhary-sons/custom-logos) ---
  const customerLogoLimiter = createRateLimiter('customer-cloudinary', 30, 60_000);

  app.post(
    '/api/cloudinary/customer-sign',
    customerLogoLimiter,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const result = generateCloudinaryUploadSignature('custom-logos');
      if (!result.ok) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(result.httpStatus).json({
          error: result.error,
          code: result.code,
          missingEnvVars: result.missingEnvVars,
          requestId,
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ...result.payload,
        requestId,
      });
    })
  );

  app.all('/api/cloudinary/customer-sign', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/customer-sign. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  app.post(
    '/api/cloudinary/customer-delete',
    customerLogoLimiter,
    requireSignedInUser,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const publicId = typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : '';
      const result = await destroyCustomerLogoAsset(publicId);
      if (!result.ok) {
        res.status(result.httpStatus).json({
          error: result.error,
          code: result.code,
          missingEnvVars: result.missingEnvVars,
          requestId,
        });
        return;
      }
      res.status(200).json({
        deleted: result.deleted,
        result: result.result,
        requestId,
      });
    })
  );

  // --- EMAIL MARKETING ENDPOINTS (Admin-only; live provider verification; never fakes delivery) ---

  app.get(
    '/api/email/status',
    emailLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      const cfg = getEmailProviderConfig();
      const missingEnvVars: string[] = [];
      const configWarnings: string[] = [];

      if (!cfg.apiKey) {
        missingEnvVars.push('BREVO_API_KEY (or RESEND_API_KEY)');
      }
      if (!cfg.fromEmailValid) {
        configWarnings.push(
          `EMAIL_FROM_ADDRESS ("${cfg.fromEmail || 'empty'}") is not a valid email address.`
        );
      }
      if (!cfg.replyToValid) {
        configWarnings.push(
          `EMAIL_REPLY_TO ("${cfg.replyTo}") is not a valid email address.`
        );
      }

      const configured = Boolean(cfg.apiKey && cfg.fromEmailValid && cfg.provider !== 'None');
      let providerReachable = false;
      let providerAuthenticated = false;
      let senderVerified: boolean | null = null;
      let statusMessage =
        cfg.provider === 'None'
          ? 'No email provider API key configured. Add BREVO_API_KEY in server secrets.'
          : !cfg.fromEmailValid
            ? 'Configured sender email is invalid.'
            : 'Checking provider connectivity...';

      if (configured && cfg.provider === 'Brevo') {
        if (cfg.apiKey.startsWith('xsmtpsib-')) {
          configWarnings.push(
            'BREVO_API_KEY appears to be a Brevo SMTP key (xsmtpsib-...). Replace it with a Brevo v3 REST API key (starts with xkeysib-) from Brevo -> SMTP & API -> API Keys.'
          );
        }
        try {
          const accountRes = await fetchWithServerTimeout(
            'https://api.brevo.com/v3/account',
            {
              method: 'GET',
              headers: {
                Accept: 'application/json',
                'api-key': cfg.apiKey,
              },
            },
            6_000
          );

          if (accountRes.status === 200) {
            providerReachable = true;
            providerAuthenticated = true;
            statusMessage = `Brevo API connected and authenticated for sender ${cfg.fromName} <${cfg.fromEmail}>.`;

            try {
              const sendersRes = await fetchWithServerTimeout(
                'https://api.brevo.com/v3/senders',
                {
                  method: 'GET',
                  headers: {
                    Accept: 'application/json',
                    'api-key': cfg.apiKey,
                  },
                },
                5_000
              );
              if (sendersRes.ok) {
                const sendersBody = (await sendersRes.json()) as {
                  senders?: Array<{ email?: string; active?: boolean }>;
                };
                if (Array.isArray(sendersBody?.senders)) {
                  const matched = sendersBody.senders.find(
                    (s) =>
                      typeof s.email === 'string' &&
                      s.email.trim().toLowerCase() === cfg.fromEmail.toLowerCase()
                  );
                  senderVerified = Boolean(matched && matched.active !== false);
                  if (!senderVerified) {
                    configWarnings.push(
                      `Sender ${cfg.fromEmail} was not found as an active verified sender in Brevo.`
                    );
                  }
                }
              }
            } catch {
              // Non-fatal sender listing check; account endpoint already proved live auth
            }
          } else if (accountRes.status === 401 || accountRes.status === 403) {
            providerReachable = true;
            providerAuthenticated = false;

            const rawErrBody = await accountRes.text().catch(() => '');
            let brevoMessage = '';
            let brevoCode = '';
            try {
              const parsedErr = rawErrBody
                ? (JSON.parse(rawErrBody) as { message?: string; code?: string })
                : {};
              brevoMessage = typeof parsedErr.message === 'string' ? parsedErr.message.trim() : '';
              brevoCode = typeof parsedErr.code === 'string' ? parsedErr.code.trim() : '';
            } catch {
              brevoMessage = rawErrBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
            }

            const isIpBlocked =
              /unrecogni[sz]ed ip|authori[sz]ed.?ip|authorised_ips|ip address/i.test(brevoMessage);

            if (isIpBlocked) {
              statusMessage =
                'Brevo blocked this server outbound IP (HTTP 403 — Authorized IPs enabled). Disable Authorized IPs in Brevo -> Security -> Authorised IPs for dynamic Vercel hosting.';
              configWarnings.push(
                'Brevo Security -> Authorised IPs is blocking Vercel serverless IPs. Visit https://app.brevo.com/security/authorised_ips to deactivate IP restriction or authorize the outbound IP, then click Refresh Status.'
              );
            } else if (cfg.apiKey.startsWith('xsmtpsib-')) {
              statusMessage =
                'Brevo rejected BREVO_API_KEY (SMTP key provided instead of REST API v3 key). Generate an xkeysib-... key in Brevo -> SMTP & API -> API Keys.';
            } else {
              const detailSuffix = brevoMessage
                ? ` Brevo message: "${brevoMessage.slice(0, 200)}"${brevoCode ? ` [${brevoCode}]` : ''}.`
                : '';
              statusMessage = `Brevo API rejected BREVO_API_KEY (HTTP ${accountRes.status}).${detailSuffix}`;
              configWarnings.push(
                'Check Vercel Environment Variables: ensure BREVO_API_KEY is an active xkeysib-... API key (not xsmtpsib-... SMTP key), has no extra quotes, and Brevo -> Security -> Authorised IPs is disabled.'
              );
            }

            console.warn(
              `[Email Status] [${requestId}] Brevo /v3/account returned HTTP ${accountRes.status} (code=${brevoCode || 'none'}, ipBlocked=${String(isIpBlocked)})`
            );
          } else {
            providerReachable = false;
            providerAuthenticated = false;
            statusMessage = `Brevo API returned HTTP ${accountRes.status} during connectivity verification.`;
          }
        } catch (err) {
          providerReachable = false;
          providerAuthenticated = false;
          const isAbort = err instanceof Error && err.name === 'AbortError';
          statusMessage = isAbort
            ? 'Brevo API connectivity check timed out.'
            : 'Unable to reach Brevo API from server.';
        }
      } else if (configured && cfg.provider === 'Resend') {
        try {
          const domainRes = await fetchWithServerTimeout(
            'https://api.resend.com/domains',
            {
              method: 'GET',
              headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${cfg.apiKey}`,
              },
            },
            6_000
          );
          if (domainRes.ok) {
            providerReachable = true;
            providerAuthenticated = true;
            statusMessage = `Resend API connected and authenticated for sender ${cfg.fromName} <${cfg.fromEmail}>.`;
          } else if (domainRes.status === 401 || domainRes.status === 403) {
            providerReachable = true;
            providerAuthenticated = false;
            statusMessage = `Resend API rejected RESEND_API_KEY (HTTP ${domainRes.status}).`;
          } else {
            providerReachable = false;
            providerAuthenticated = false;
            statusMessage = `Resend API returned HTTP ${domainRes.status} during connectivity verification.`;
          }
        } catch (err) {
          providerReachable = false;
          providerAuthenticated = false;
          const isAbort = err instanceof Error && err.name === 'AbortError';
          statusMessage = isAbort
            ? 'Resend API connectivity check timed out.'
            : 'Unable to reach Resend API from server.';
        }
      }

      const connected = Boolean(
        configured && providerReachable && providerAuthenticated && cfg.replyToValid
      );

      const freeTierSummary =
        cfg.provider === 'Brevo'
          ? 'Brevo Free Tier configured (up to 300 emails/day).'
          : cfg.provider === 'Resend'
            ? 'Resend Free Tier configured (up to 100 emails/day · 3,000/month).'
            : 'No email provider configured. Add BREVO_API_KEY (recommended: 300/day free) or RESEND_API_KEY in server secrets.';

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        reachable: true,
        configured,
        connected,
        providerReachable,
        providerAuthenticated,
        senderVerified,
        statusMessage,
        configWarnings,
        provider: cfg.provider,
        hasApiKey: Boolean(cfg.apiKey),
        fromEmailConfigured: Boolean(cfg.fromEmail),
        fromEmailValid: cfg.fromEmailValid,
        fromAddress: cfg.fromEmail,
        fromName: cfg.fromName,
        replyToConfigured: Boolean(cfg.replyTo),
        replyToValid: cfg.replyToValid,
        replyToAddress: cfg.replyToValid ? cfg.replyTo : '',
        missingEnvVars,
        freeTierSummary,
        capabilities: {
          scheduling: connected,
          testMode: true,
          openClickTracking: connected ? 'provider-dashboard' : 'unavailable',
        },
        requestId,
      });
    })
  );

  app.all('/api/email/status', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'GET');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/email/status. Use GET.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  app.post(
    '/api/email/send',
    emailLimiter,
    requireVerifiedAdmin,
    asyncHandler(async (req: AdminRequest, res: Response) => {
      const requestId = req.requestId || generateRequestId();
      pruneIdempotencyStore();
      const cfg = getEmailProviderConfig();
      const missingEnvVars: string[] = [];
      if (!cfg.apiKey) missingEnvVars.push('BREVO_API_KEY (or RESEND_API_KEY)');

      if (!cfg.apiKey || cfg.provider === 'None') {
        res.status(503).json({
          ok: false,
          error:
            'Email delivery provider is not configured yet. Add BREVO_API_KEY (recommended free tier: 300 emails/day) or RESEND_API_KEY in your server environment variables or Vercel Project Settings -> Environment Variables.',
          code: 'EMAIL_CONFIG_MISSING',
          provider: cfg.provider,
          missingEnvVars,
          eligibleCount: 0,
          excludedCount: 0,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          errors: ['Missing required email API key on server.'],
          requestId,
        });
        return;
      }

      if (!cfg.fromEmailValid) {
        res.status(503).json({
          ok: false,
          error: `Configured server sender email ("${cfg.fromEmail}") is invalid. Set EMAIL_FROM_ADDRESS to a valid verified email such as ${DEFAULT_EMAIL_FROM_ADDRESS}.`,
          code: 'EMAIL_CONFIG_INVALID',
          provider: cfg.provider,
          missingEnvVars: ['EMAIL_FROM_ADDRESS'],
          eligibleCount: 0,
          excludedCount: 0,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          errors: ['Invalid server EMAIL_FROM_ADDRESS configuration.'],
          requestId,
        });
        return;
      }

      const bodyPayload = (req.body || {}) as {
        confirmSend?: boolean;
        testOnly?: boolean;
        campaignId?: string;
        idempotencyKey?: string;
        ownerEmail?: string;
        testRecipientEmail?: string;
        campaignType?: string;
        subject?: string;
        previewText?: string;
        senderName?: string;
        replyTo?: string;
        headline?: string;
        heading?: string;
        body?: string;
        bodyText?: string;
        bannerImageUrl?: string;
        offerDetails?: string;
        discountCode?: string;
        ctaLabel?: string;
        ctaUrl?: string;
        officeAddress?: string;
        contactEmail?: string;
        contactPhone?: string;
        scheduledAt?: string;
        blocks?: IncomingEmailBlock[];
        products?: IncomingEmailProduct[];
        recipients?: Array<{
          uid?: string;
          email?: string;
          name?: string;
          unsubscribeToken?: string;
          collectionType?: 'customers' | 'newsletter_subscribers';
          unsubscribed?: boolean;
          unsubscribeStatus?: boolean;
          bounced?: boolean;
          blocklisted?: boolean;
          marketingConsent?: boolean;
          consentStatus?: boolean;
          confirmationStatus?: 'confirmed' | 'pending' | 'not-required';
        }>;
        siteOrigin?: string;
      };

      const testOnly = bodyPayload.testOnly === true;
      const cleanCampaignId =
        typeof bodyPayload.campaignId === 'string' ? bodyPayload.campaignId.trim().slice(0, 128) : '';
      const cleanIdempotencyKey =
        typeof bodyPayload.idempotencyKey === 'string'
          ? bodyPayload.idempotencyKey.trim().slice(0, 128)
          : '';

      if (!testOnly && bodyPayload.confirmSend !== true) {
        res.status(400).json({
          ok: false,
          error: 'Explicit owner confirmation (confirmSend: true) is required before sending.',
          code: 'CONFIRMATION_REQUIRED',
          eligibleCount: 0,
          excludedCount: 0,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          requestId,
        });
        return;
      }

      const resolvedSubject = (bodyPayload.subject || '').trim();
      const resolvedHeadline = (bodyPayload.headline || bodyPayload.heading || '').trim();
      const resolvedBody = (bodyPayload.body || bodyPayload.bodyText || '').trim();
      const resolvedSenderName = (bodyPayload.senderName || cfg.fromName || DEFAULT_EMAIL_FROM_NAME)
        .trim()
        .slice(0, 120);

      if (!resolvedSubject || resolvedSubject.length < 2 || !resolvedHeadline || !resolvedBody) {
        res.status(400).json({
          ok: false,
          error: 'Subject (minimum 2 characters), headline, and email content are required.',
          code: 'VALIDATION_ERROR',
          eligibleCount: 0,
          excludedCount: 0,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          requestId,
        });
        return;
      }

      // Strict Reply-To validation — never silently discard malformed values such as domain-only strings
      const suppliedReplyTo = typeof bodyPayload.replyTo === 'string' ? bodyPayload.replyTo.trim() : '';
      let resolvedReplyTo = '';
      if (suppliedReplyTo) {
        if (!isStrictEmailAddress(suppliedReplyTo)) {
          res.status(400).json({
            ok: false,
            error: `Invalid Reply-To email address ("${suppliedReplyTo}"). Please enter a complete email address such as ${DEFAULT_EMAIL_REPLY_TO}.`,
            code: 'INVALID_REPLY_TO',
            eligibleCount: 0,
            excludedCount: 0,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }
        resolvedReplyTo = suppliedReplyTo.toLowerCase();
      } else if (cfg.replyToValid) {
        resolvedReplyTo = cfg.replyTo.toLowerCase();
      }

      if (bodyPayload.ctaUrl && bodyPayload.ctaUrl.trim() && !sanitizeHttpsUrl(bodyPayload.ctaUrl.trim())) {
        res.status(400).json({
          ok: false,
          error: 'Primary CTA URL must start with https:// or http://.',
          code: 'INVALID_CTA_URL',
          eligibleCount: 0,
          excludedCount: 0,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          requestId,
        });
        return;
      }

      let scheduledIso = '';
      if (!testOnly && bodyPayload.scheduledAt && bodyPayload.scheduledAt.trim()) {
        const parsedDate = new Date(bodyPayload.scheduledAt.trim());
        if (Number.isNaN(parsedDate.getTime())) {
          res.status(400).json({
            ok: false,
            error: 'Invalid scheduled date/time format.',
            code: 'INVALID_SCHEDULE_TIME',
            eligibleCount: 0,
            excludedCount: 0,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }
        if (parsedDate.getTime() <= Date.now() + 90_000) {
          res.status(400).json({
            ok: false,
            error: 'Scheduled send time must be at least 2 minutes in the future.',
            code: 'SCHEDULE_IN_PAST',
            eligibleCount: 0,
            excludedCount: 0,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }
        scheduledIso = parsedDate.toISOString();
      }

      type NormalizedRecipient = {
        uid: string;
        email: string;
        name: string;
        unsubscribeToken?: string;
        collectionType?: 'customers' | 'newsletter_subscribers';
      };

      let cleanRecipients: NormalizedRecipient[] = [];
      let excludedCount = 0;

      if (testOnly) {
        const candidateTestEmail = (
          bodyPayload.testRecipientEmail ||
          bodyPayload.ownerEmail ||
          req.adminUser?.email ||
          ''
        )
          .trim()
          .toLowerCase();

        if (!isStrictEmailAddress(candidateTestEmail)) {
          res.status(400).json({
            ok: false,
            error: 'Please enter a valid test recipient email address.',
            code: 'INVALID_TEST_RECIPIENT',
            eligibleCount: 0,
            excludedCount: 0,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }

        cleanRecipients = [
          {
            uid: req.adminUser?.uid || 'admin-test',
            email: candidateTestEmail,
            name: resolvedSenderName,
            collectionType: 'customers',
          },
        ];
      } else if (Array.isArray(bodyPayload.recipients)) {
        if (bodyPayload.recipients.length > 500) {
          res.status(400).json({
            ok: false,
            error:
              'Maximum 500 recipients per campaign dispatch batch to stay within serverless execution limits. Use segments to dispatch in smaller batches.',
            code: 'RECIPIENT_BATCH_TOO_LARGE',
            eligibleCount: 0,
            excludedCount: 0,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }

        const seenEmails = new Set<string>();
        for (const r of bodyPayload.recipients) {
          if (!r || typeof r.email !== 'string') {
            excludedCount += 1;
            continue;
          }
          const cleanEmail = r.email.trim().toLowerCase();
          if (!isStrictEmailAddress(cleanEmail)) {
            excludedCount += 1;
            continue;
          }
          if (seenEmails.has(cleanEmail)) {
            excludedCount += 1;
            continue;
          }
          if (
            r.unsubscribed === true ||
            r.unsubscribeStatus === true ||
            r.bounced === true ||
            r.blocklisted === true ||
            r.marketingConsent === false ||
            r.consentStatus === false ||
            r.confirmationStatus === 'pending'
          ) {
            excludedCount += 1;
            continue;
          }
          seenEmails.add(cleanEmail);
          cleanRecipients.push({
            uid: typeof r.uid === 'string' ? r.uid.trim() : '',
            email: cleanEmail,
            name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : cleanEmail,
            unsubscribeToken:
              typeof r.unsubscribeToken === 'string' ? r.unsubscribeToken.trim() : undefined,
            collectionType:
              r.collectionType === 'newsletter_subscribers' ? 'newsletter_subscribers' : 'customers',
          });
        }
      }

      if (cleanRecipients.length === 0) {
        res.status(400).json({
          ok: false,
          error:
            excludedCount > 0
              ? `All ${excludedCount} provided contact(s) were excluded (unsubscribed, unconsented, pending confirmation, or invalid email). No email was sent.`
              : 'No valid opted-in recipients provided.',
          code: 'NO_VALID_RECIPIENTS',
          eligibleCount: 0,
          excludedCount,
          attemptedCount: 0,
          acceptedCount: 0,
          sentCount: 0,
          deliveredCount: 0,
          failedCount: 0,
          requestId,
        });
        return;
      }

      // Duplicate-send / idempotency protection for live campaigns
      if (!testOnly) {
        if (cleanCampaignId && activeCampaignSendIds.has(cleanCampaignId)) {
          res.status(409).json({
            ok: false,
            error:
              'This campaign is already actively dispatching. Please wait for it to finish rather than sending a duplicate request.',
            code: 'DUPLICATE_SEND_IN_PROGRESS',
            campaignId: cleanCampaignId,
            idempotencyKey: cleanIdempotencyKey || undefined,
            eligibleCount: cleanRecipients.length,
            excludedCount,
            attemptedCount: 0,
            acceptedCount: 0,
            sentCount: 0,
            deliveredCount: 0,
            failedCount: 0,
            requestId,
          });
          return;
        }

        if (cleanIdempotencyKey) {
          const prior = campaignIdempotencyStore.get(cleanIdempotencyKey);
          if (prior) {
            res.status(409).json({
              ok: false,
              error:
                prior.state === 'in-flight'
                  ? 'A dispatch with this idempotency key is already in progress.'
                  : 'This campaign send key was already executed recently. Duplicate send blocked.',
              code:
                prior.state === 'in-flight'
                  ? 'DUPLICATE_SEND_IN_PROGRESS'
                  : 'DUPLICATE_IDEMPOTENCY_KEY',
              campaignId: cleanCampaignId || undefined,
              idempotencyKey: cleanIdempotencyKey,
              previousSummary: prior.summary,
              requestId,
            });
            return;
          }
          campaignIdempotencyStore.set(cleanIdempotencyKey, {
            state: 'in-flight',
            startedAt: Date.now(),
            expiresAt: Date.now() + 15 * 60_000,
          });
        }

        if (cleanCampaignId) {
          activeCampaignSendIds.add(cleanCampaignId);
        }
      }

      try {
        const baseOrigin =
          (bodyPayload.siteOrigin && sanitizeHttpsUrl(bodyPayload.siteOrigin)) ||
          `${req.headers['x-forwarded-proto'] || req.protocol || 'https'}://${req.headers['x-forwarded-host'] || req.get('host') || 'choudharyandsons.co.in'}`;
        const cleanBase = baseOrigin.replace(/\/+$/, '');

        const safeFooterEmail = isStrictEmailAddress(bodyPayload.contactEmail?.trim())
          ? bodyPayload.contactEmail!.trim()
          : resolvedReplyTo || cfg.fromEmail;

        const subjectToSend = testOnly
          ? resolvedSubject.startsWith('[TEST]')
            ? resolvedSubject
            : `[TEST] ${resolvedSubject}`
          : resolvedSubject;

        const deadlineMs = Date.now() + 45_000;
        const BATCH_CONCURRENCY = 5;
        const MAX_RETRIES = 2;

        const sendResults = await runWithConcurrency(
          cleanRecipients,
          BATCH_CONCURRENCY,
          async (recipient) => {
            if (Date.now() > deadlineMs) {
              return {
                ok: false as const,
                email: recipient.email,
                error: 'Execution time budget exceeded before recipient dispatch.',
              };
            }

            const unsubUrl =
              recipient.uid && recipient.unsubscribeToken
                ? recipient.collectionType === 'newsletter_subscribers'
                  ? `${cleanBase}/unsubscribe?sub=${encodeURIComponent(recipient.uid)}&token=${encodeURIComponent(recipient.unsubscribeToken)}`
                  : `${cleanBase}/unsubscribe?uid=${encodeURIComponent(recipient.uid)}&token=${encodeURIComponent(recipient.unsubscribeToken)}`
                : `${cleanBase}/email-preferences`;
            const prefUrl = `${cleanBase}/email-preferences`;

            const html = buildCampaignHtml({
              campaignType: bodyPayload.campaignType || 'CHOUDHARY & SONS Update',
              previewText: bodyPayload.previewText?.trim(),
              headline: resolvedHeadline,
              body: resolvedBody,
              bannerImageUrl: bodyPayload.bannerImageUrl?.trim(),
              offerDetails: bodyPayload.offerDetails?.trim(),
              discountCode: bodyPayload.discountCode?.trim(),
              ctaLabel: bodyPayload.ctaLabel?.trim() || 'Explore Collection',
              ctaUrl: bodyPayload.ctaUrl?.trim() || `${cleanBase}/products`,
              blocks: Array.isArray(bodyPayload.blocks) ? bodyPayload.blocks : undefined,
              products: Array.isArray(bodyPayload.products) ? bodyPayload.products : [],
              unsubscribeUrl: unsubUrl,
              preferencesUrl: prefUrl,
              officeAddress: bodyPayload.officeAddress?.trim(),
              contactEmail: safeFooterEmail,
              contactPhone: bodyPayload.contactPhone?.trim(),
            });

            for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
              try {
                if (cfg.provider === 'Brevo') {
                  const brevoBody: Record<string, unknown> = {
                    sender: { name: resolvedSenderName, email: cfg.fromEmail },
                    to: [{ email: recipient.email, name: recipient.name || recipient.email }],
                    subject: subjectToSend,
                    htmlContent: html,
                    headers: {
                      'List-Unsubscribe': `<${unsubUrl}>`,
                      ...(cleanCampaignId ? { 'X-Campaign-ID': cleanCampaignId } : {}),
                    },
                  };
                  if (resolvedReplyTo) {
                    brevoBody.replyTo = { email: resolvedReplyTo, name: resolvedSenderName };
                  }
                  if (scheduledIso) {
                    brevoBody.scheduledAt = scheduledIso;
                  }

                  const r = await fetchWithServerTimeout(
                    'https://api.brevo.com/v3/smtp/email',
                    {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'api-key': cfg.apiKey,
                      },
                      body: JSON.stringify(brevoBody),
                    },
                    10_000
                  );
                  const rawText = await r.text();
                  let parsedResp: { message?: string; code?: string; messageId?: string } = {};
                  try {
                    parsedResp = rawText ? JSON.parse(rawText) : {};
                  } catch {
                    // Plain-text provider response
                  }

                  if (!r.ok) {
                    const retryable = r.status === 429 || r.status >= 500;
                    const rawReason =
                      parsedResp.message ||
                      rawText.replace(/<[^>]+>/g, ' ').trim().slice(0, 220) ||
                      `Brevo HTTP ${r.status}`;
                    const reason = /unrecogni[sz]ed ip|authori[sz]ed.?ip|authorised_ips/i.test(rawReason)
                      ? `${rawReason} — Disable Authorized IPs in Brevo -> Security -> Authorised IPs for dynamic Vercel IPs.`
                      : rawReason;
                    if (retryable && attempt < MAX_RETRIES && Date.now() + 2_000 < deadlineMs) {
                      const retryAfter = parseRetryAfterMs(r.headers.get('retry-after'));
                      const backoff = retryAfter ?? 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 180);
                      await sleepMs(backoff);
                      continue;
                    }
                    return {
                      ok: false as const,
                      email: recipient.email,
                      error: `${reason}${parsedResp.code ? ` (${parsedResp.code})` : ''}`,
                    };
                  }

                  return {
                    ok: true as const,
                    email: recipient.email,
                    messageId: parsedResp.messageId || undefined,
                  };
                } else {
                  const resendBody: Record<string, unknown> = {
                    from: `${resolvedSenderName} <${cfg.fromEmail}>`,
                    to: [recipient.email],
                    subject: subjectToSend,
                    html,
                    headers: {
                      'List-Unsubscribe': `<${unsubUrl}>`,
                      ...(cleanCampaignId ? { 'X-Campaign-ID': cleanCampaignId } : {}),
                    },
                  };
                  if (resolvedReplyTo) {
                    resendBody.reply_to = resolvedReplyTo;
                  }
                  if (scheduledIso) {
                    resendBody.scheduled_at = scheduledIso;
                  }

                  const r = await fetchWithServerTimeout(
                    'https://api.resend.com/emails',
                    {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        Authorization: `Bearer ${cfg.apiKey}`,
                      },
                      body: JSON.stringify(resendBody),
                    },
                    10_000
                  );
                  const rawText = await r.text();
                  let parsedResp: { message?: string; name?: string; id?: string } = {};
                  try {
                    parsedResp = rawText ? JSON.parse(rawText) : {};
                  } catch {
                    // Plain-text provider response
                  }

                  if (!r.ok) {
                    const retryable = r.status === 429 || r.status >= 500;
                    const reason =
                      parsedResp.message ||
                      rawText.replace(/<[^>]+>/g, ' ').trim().slice(0, 220) ||
                      `Resend HTTP ${r.status}`;
                    if (retryable && attempt < MAX_RETRIES && Date.now() + 2_000 < deadlineMs) {
                      const retryAfter = parseRetryAfterMs(r.headers.get('retry-after'));
                      const backoff = retryAfter ?? 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 180);
                      await sleepMs(backoff);
                      continue;
                    }
                    return {
                      ok: false as const,
                      email: recipient.email,
                      error: `${reason}${parsedResp.name ? ` (${parsedResp.name})` : ''}`,
                    };
                  }

                  return {
                    ok: true as const,
                    email: recipient.email,
                    messageId: parsedResp.id || undefined,
                  };
                }
              } catch (err) {
                if (attempt < MAX_RETRIES && Date.now() + 2_000 < deadlineMs) {
                  await sleepMs(400 * Math.pow(2, attempt) + Math.floor(Math.random() * 180));
                  continue;
                }
                const msg =
                  err instanceof Error
                    ? err.name === 'AbortError'
                      ? 'Provider request timed out.'
                      : err.message
                    : 'Delivery network error';
                return {
                  ok: false as const,
                  email: recipient.email,
                  error: msg,
                };
              }
            }

            return {
              ok: false as const,
              email: recipient.email,
              error: 'Exceeded retry attempts.',
            };
          }
        );

        let acceptedCount = 0;
        let failedCount = 0;
        const errors: string[] = [];
        const providerMessageIds: string[] = [];

        for (const item of sendResults) {
          if (item.ok) {
            acceptedCount += 1;
            if (item.messageId) {
              providerMessageIds.push(item.messageId);
            }
          } else {
            failedCount += 1;
            errors.push(`${item.email}: ${item.error}`);
          }
        }

        const allFailed = acceptedCount === 0 && failedCount > 0;
        const partial = acceptedCount > 0 && failedCount > 0;
        const status = allFailed
          ? 'Failed'
          : partial
            ? 'Partially Sent'
            : scheduledIso
              ? 'Scheduled'
              : 'Sent';
        const timestamp = new Date().toISOString();
        const providerStatusNote = allFailed
          ? `${cfg.provider} rejected or failed all ${failedCount} recipient send(s).`
          : partial
            ? `${cfg.provider} accepted ${acceptedCount} of ${cleanRecipients.length} email(s); ${failedCount} failed. Final inbox delivery requires provider webhook confirmation.`
            : scheduledIso
              ? `${cfg.provider} queued ${acceptedCount} scheduled email(s) for ${scheduledIso}.`
              : `${cfg.provider} accepted ${acceptedCount} of ${cleanRecipients.length} email(s) into send queue. Final inbox delivery requires provider webhook confirmation.`;

        const responsePayload = {
          ok: !allFailed,
          partial,
          status,
          provider: cfg.provider,
          testOnly,
          campaignId: cleanCampaignId || undefined,
          idempotencyKey: cleanIdempotencyKey || undefined,
          recipientCount: cleanRecipients.length,
          eligibleCount: cleanRecipients.length,
          excludedCount,
          attemptedCount: cleanRecipients.length,
          acceptedCount,
          sentCount: acceptedCount,
          deliveredCount: 0,
          failedCount,
          bouncedCount: 0,
          scheduledAt: scheduledIso || null,
          providerMessageIds: providerMessageIds.slice(0, 500),
          providerStatusNote,
          errors: errors.slice(0, 15),
          error: allFailed ? errors[0] || 'Email provider failed to accept delivery.' : undefined,
          timestamp,
          requestId,
        };

        if (!testOnly && cleanIdempotencyKey) {
          campaignIdempotencyStore.set(cleanIdempotencyKey, {
            state: 'completed',
            startedAt: Date.now(),
            expiresAt: Date.now() + 15 * 60_000,
            summary: {
              status,
              acceptedCount,
              failedCount,
              attemptedCount: cleanRecipients.length,
              timestamp,
            },
          });
        }

        res.setHeader('Cache-Control', 'no-store');
        res.status(allFailed ? 502 : 200).json(responsePayload);
      } finally {
        if (!testOnly && cleanCampaignId) {
          activeCampaignSendIds.delete(cleanCampaignId);
        }
        if (!testOnly && cleanIdempotencyKey) {
          const entry = campaignIdempotencyStore.get(cleanIdempotencyKey);
          if (entry && entry.state === 'in-flight') {
            campaignIdempotencyStore.delete(cleanIdempotencyKey);
          }
        }
      }
    })
  );

  app.all('/api/email/send', (req: AdminRequest, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/email/send. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
      requestId: req.requestId,
    });
  });

  registerPaymentRoutes(app, {
    ownerAdminEmail: OWNER_ADMIN_EMAIL,
    resolveFirebaseConfig,
    requireVerifiedAdmin,
    requireSignedInUser,
    asyncHandler,
    createRateLimiter,
    generateRequestId,
    sanitizeEnvSecret,
    getEmailProviderConfig,
    fetchWithServerTimeout,
    escapeHtml,
    sanitizeHttpsUrl,
    isStrictEmailAddress,
  });

  // Explicit JSON 404 handler for any unmatched /api/* route (distinguishes missing route from config/auth errors)
  app.all('/api', (req: Request, res: Response) => {
    console.warn(`[API 404] Unmatched route ${req.method} ${req.originalUrl}`);
    res.status(404).json({
      error: `API route not found: ${req.method} ${req.path}`,
      code: 'ROUTE_NOT_FOUND',
    });
  });

  app.all('/api/*', (req: Request, res: Response) => {
    console.warn(`[API 404] Unmatched route ${req.method} ${req.originalUrl}`);
    res.status(404).json({
      error: `API route not found: ${req.method} ${req.path}`,
      code: 'ROUTE_NOT_FOUND',
    });
  });

  // Safe Express error-handling middleware (handles malformed JSON or unexpected errors without leaking secrets)
  app.use((err: unknown, req: AdminRequest, res: Response, _next: NextFunction) => {
    const requestId = req.requestId || generateRequestId();
    const isSyntaxErr =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;
    if (isSyntaxErr) {
      res.status(400).json({
        error: 'Invalid JSON request payload.',
        code: 'INVALID_JSON',
        requestId,
      });
      return;
    }

    console.error(
      `[API Error] [${requestId}] Unhandled error on ${req.method} ${req.path}: ${
        err instanceof Error ? err.message : 'unknown error'
      }`
    );
    res.status(500).json({
      error: 'Internal server error while processing API request.',
      code: 'INTERNAL_SERVER_ERROR',
      requestId,
    });
  });

  return app;
}
