import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Express, NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { DecodedIdToken, getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OWNER_ADMIN_EMAIL = 'aryanchoudhary0526@gmail.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'nth-field-g8f9p';

export const ALLOWED_FOLDERS: Record<string, string> = {
  products: 'choudhary-sons/products',
  categories: 'choudhary-sons/categories',
  banners: 'choudhary-sons/banners',
  branding: 'choudhary-sons/branding',
};
const REQUIRED_FOLDER_PREFIX = 'choudhary-sons/';

function resolveFirebaseProjectId(): string {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  if (envProjectId) {
    return envProjectId;
  }

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(__dirname, '..', 'firebase-applet-config.json'),
    path.resolve(__dirname, 'firebase-applet-config.json'),
  ];

  for (const configPath of candidatePaths) {
    try {
      if (fs.existsSync(configPath)) {
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
          projectId?: string;
        };
        if (parsed.projectId && parsed.projectId.trim()) {
          return parsed.projectId.trim();
        }
      }
    } catch {
      // Fall through to next candidate or default project ID
    }
  }

  return DEFAULT_FIREBASE_PROJECT_ID;
}

// Initialize Firebase Admin SDK with projectId ONLY for zero-IAM verifyIdToken().
// Works on Vercel Serverless Functions, Starter Tier, and standard Google Cloud / Firebase projects.
const firebaseProjectId = resolveFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

interface AdminRequest extends Request {
  adminUser?: DecodedIdToken;
  _body?: boolean;
}

// Simple in-memory sliding-window rate limiter per IP + bucket
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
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
      });
      return;
    }

    existing.count += 1;
    next();
  };
}

export function getCloudinaryConfig() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || 'x56ktp1h').trim();
  const uploadPreset = (process.env.CLOUDINARY_UPLOAD_PRESET || 'choudhary_sons_products').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  return { cloudName, uploadPreset, apiKey, apiSecret };
}

function getMissingCloudinaryEnvVars(cfg: ReturnType<typeof getCloudinaryConfig>): string[] {
  const missing: string[] = [];
  if (!cfg.cloudName) missing.push('CLOUDINARY_CLOUD_NAME');
  if (!cfg.apiKey) missing.push('CLOUDINARY_API_KEY');
  if (!cfg.apiSecret) missing.push('CLOUDINARY_API_SECRET');
  return missing;
}

function getEmailProviderConfig() {
  const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.EMAIL_FROM_ADDRESS || '').trim();
  const fromName = (process.env.EMAIL_FROM_NAME || 'CHOUDHARY & SONS').trim();

  if (brevoApiKey) {
    return { provider: 'Brevo' as const, apiKey: brevoApiKey, fromEmail, fromName };
  }
  if (resendApiKey) {
    return { provider: 'Resend' as const, apiKey: resendApiKey, fromEmail, fromName };
  }
  return { provider: 'None' as const, apiKey: '', fromEmail, fromName };
}

export function signCloudinaryParams(params: Record<string, string>, apiSecret: string): string {
  const sortedEntries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  const payload = sortedEntries.map(([k, v]) => `${k}=${v}`).join('&');
  return crypto.createHash('sha1').update(`${payload}${apiSecret}`).digest('hex');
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

function buildCampaignHtml(params: {
  campaignType: string;
  headline: string;
  body: string;
  offerDetails?: string;
  ctaLabel: string;
  ctaUrl: string;
  products: Array<{ name: string; price: string; imageUrl?: string; url?: string }>;
  unsubscribeUrl: string;
  preferencesUrl: string;
  officeAddress?: string;
}): string {
  const safeCtaUrl = sanitizeHttpsUrl(params.ctaUrl);
  const safeUnsubUrl = sanitizeHttpsUrl(params.unsubscribeUrl) || '#';
  const safePrefUrl = sanitizeHttpsUrl(params.preferencesUrl) || '#';

  const productBlocks = params.products
    .slice(0, 4)
    .map((p) => {
      const safeImg = p.imageUrl ? sanitizeHttpsUrl(p.imageUrl) : '';
      const safeUrl = p.url ? sanitizeHttpsUrl(p.url) : safeCtaUrl;
      return `
        <td style="width:50%;padding:8px;vertical-align:top;">
          <div style="border:1px solid #E5E5E5;background:#FFFFFF;">
            ${
              safeImg
                ? `<a href="${escapeHtml(safeUrl || '#')}" style="display:block;text-decoration:none;"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(p.name)}" style="width:100%;height:200px;object-fit:cover;display:block;" /></a>`
                : ''
            }
            <div style="padding:12px;">
              <p style="margin:0;font-size:13px;font-weight:600;color:#000000;">${escapeHtml(p.name)}</p>
              <p style="margin:4px 0 0;font-size:12px;font-family:monospace;color:#525252;">${escapeHtml(p.price)}</p>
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

  return `<!doctype html>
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
              <p style="margin:6px 0 0;font-size:11px;letter-spacing:0.14em;color:#A3A3A3;text-transform:uppercase;">${escapeHtml(params.campaignType)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;color:#000000;">${escapeHtml(params.headline)}</h1>
              <p style="margin:0 0 18px;font-size:14px;line-height:1.65;color:#404040;white-space:pre-line;">${escapeHtml(params.body)}</p>
              ${
                params.offerDetails
                  ? `<div style="margin:0 0 22px;padding:14px 16px;background:#F8F8F8;border-left:3px solid #000000;font-size:13px;color:#111111;">${escapeHtml(params.offerDetails)}</div>`
                  : ''
              }
              ${
                productRows.length > 0
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 22px;">${productRows.join('')}</table>`
                  : ''
              }
              ${
                safeCtaUrl
                  ? `<p style="margin:24px 0 8px;"><a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;padding:13px 26px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(params.ctaLabel || 'Explore Collection')}</a></p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="background:#FAFAFA;border-top:1px solid #E5E5E5;padding:20px 32px;font-size:11px;line-height:1.6;color:#737373;">
              <p style="margin:0 0 6px;color:#171717;font-weight:600;">CHOUDHARY &amp; SONS · Your Trusted Uniform Manufacturer</p>
              ${params.officeAddress ? `<p style="margin:0 0 6px;">${escapeHtml(params.officeAddress)}</p>` : ''}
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

async function requireVerifiedAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Missing Bearer token.',
      code: 'AUTH_MISSING_TOKEN',
    });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({
      error: 'Authentication required. Empty Bearer token.',
      code: 'AUTH_EMPTY_TOKEN',
    });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    const isVerified = decoded.email_verified === true;
    const isOwnerOrClaimAdmin =
      isVerified && (email === OWNER_ADMIN_EMAIL || decoded.admin === true);

    if (!isOwnerOrClaimAdmin) {
      console.warn(
        `[Auth] Forbidden admin API access attempt on ${req.method} ${req.path} (verified=${String(isVerified)})`
      );
      res.status(403).json({
        error:
          'Access denied. Only verified CHOUDHARY & SONS administrators may access this endpoint.',
        code: 'AUTH_FORBIDDEN',
      });
      return;
    }

    req.adminUser = decoded;
    next();
  } catch (err) {
    console.warn(
      `[Auth] Rejected invalid/expired Firebase ID token on ${req.method} ${req.path}: ${
        err instanceof Error ? err.message : 'verification failed'
      }`
    );
    res.status(401).json({
      error: 'Invalid or expired Firebase authentication token.',
      code: 'AUTH_INVALID_TOKEN',
    });
  }
}

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');

  // If Vercel's Node runtime already parsed req.body before invoking Express,
  // mark it so express.json() does not attempt to re-read a consumed stream.
  app.use((req: AdminRequest, _res: Response, next: NextFunction) => {
    if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
      req._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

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
  app.get('/robots.txt', (req: Request, res: Response) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'choudharyandsons.co.in';
    const baseUrl = `${proto}://${host}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /admin/login\nDisallow: /account\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'choudharyandsons.co.in';
    const baseUrl = `${proto}://${host}`;
    const publicPaths = [
      '/',
      '/products',
      '/categories',
      '/industries',
      '/bulk-orders',
      '/about',
      '/contact',
    ];
    const today = new Date().toISOString().slice(0, 10);
    const urls = publicPaths
      .map(
        (p) =>
          `  <url>\n    <loc>${escapeHtml(`${baseUrl}${p}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n  </url>`
      )
      .join('\n');
    res
      .type('application/xml')
      .send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
      );
  });

  // --- CLOUDINARY ADMIN ENDPOINTS ---

  // Admin-only live status & diagnostic endpoint (never exposes API keys or secrets)
  app.get(
    '/api/cloudinary/status',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    async (_req: AdminRequest, res: Response) => {
      const cfg = getCloudinaryConfig();
      const { cloudName, uploadPreset, apiKey, apiSecret } = cfg;
      const missingVars = getMissingCloudinaryEnvVars(cfg);
      const configured = missingVars.length === 0;

      if (!configured) {
        console.warn(
          `[Cloudinary Status] Missing server environment variable(s): ${missingVars.join(', ')}`
        );
        res.json({
          configured: false,
          cloudValid: false,
          uploadPermitted: false,
          presetFound: false,
          cloudName,
          uploadPreset,
          folders: ALLOWED_FOLDERS,
          missingEnvVars: missingVars,
          diagnosticMessage: `Missing server environment variable(s): ${missingVars.join(', ')}. Configure them in Vercel Environment Variables (or AI Studio Secrets) and redeploy.`,
        });
        return;
      }

      const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
      let cloudValid = false;
      let uploadPermitted = false;
      let presetFound = false;
      let diagnosticMessage = `Cloudinary ready (${cloudName} · signed mode active).`;

      try {
        const configRes = await fetchWithServerTimeout(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/config`,
          { headers: { Authorization: `Basic ${basicAuth}` } },
          12_000
        );
        const configBody = (await configRes.json().catch(() => ({}))) as {
          cloud_name?: string;
          error?: { message?: string };
        };

        if (!configRes.ok) {
          diagnosticMessage =
            configBody?.error?.message ||
            `Cloudinary rejected cloud "${cloudName}" (HTTP ${configRes.status}). Check CLOUDINARY_CLOUD_NAME in server environment variables.`;
        } else {
          cloudValid = true;
          const [usageRes, presetsRes] = await Promise.all([
            fetchWithServerTimeout(
              `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`,
              { headers: { Authorization: `Basic ${basicAuth}` } },
              12_000
            ),
            fetchWithServerTimeout(
              `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/upload_presets`,
              { headers: { Authorization: `Basic ${basicAuth}` } },
              12_000
            ),
          ]);

          const presetsBody = (await presetsRes.json().catch(() => ({}))) as {
            presets?: Array<{ name?: string }>;
          };
          const presetsList = Array.isArray(presetsBody.presets) ? presetsBody.presets : [];
          presetFound = !uploadPreset || presetsList.some((p) => p.name === uploadPreset);

          if (usageRes.status === 403) {
            const usageBody = (await usageRes.json().catch(() => ({}))) as {
              error?: { message?: string };
            };
            uploadPermitted = false;
            diagnosticMessage = `Cloud "${cloudName}" exists, but this API Key lacks upload/manage permissions: ${
              usageBody?.error?.message || 'HTTP 403 Forbidden'
            }.`;
          } else {
            uploadPermitted = true;
            if (uploadPreset && !presetFound) {
              diagnosticMessage = `Cloud "${cloudName}" connected, but upload preset "${uploadPreset}" was not found in this cloud.`;
            }
          }
        }
      } catch (err) {
        diagnosticMessage =
          err instanceof Error
            ? `Unable to reach Cloudinary API: ${err.message}`
            : 'Unable to reach Cloudinary API.';
      }

      res.json({
        configured,
        cloudValid,
        uploadPermitted,
        presetFound,
        cloudName,
        uploadPreset,
        folders: ALLOWED_FOLDERS,
        diagnosticMessage,
      });
    }
  );

  // Admin-only signed upload parameter generator (API secret stays strictly on server)
  app.post(
    '/api/cloudinary/sign',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    (req: AdminRequest, res: Response) => {
      const cfg = getCloudinaryConfig();
      const { cloudName, uploadPreset, apiKey, apiSecret } = cfg;
      const missingVars = getMissingCloudinaryEnvVars(cfg);

      if (missingVars.length > 0) {
        console.error(
          `[Cloudinary Sign] Configuration error: missing server environment variable(s): ${missingVars.join(', ')}`
        );
        res.status(503).json({
          error: `Cloudinary server credentials are not configured on this deployment. Missing environment variable(s): ${missingVars.join(', ')}. Add them in Vercel Project Settings -> Environment Variables (or AI Studio Secrets) and redeploy.`,
          code: 'CLOUDINARY_CONFIG_MISSING',
          missingEnvVars: missingVars,
        });
        return;
      }

      const folderKey =
        typeof req.body?.folder === 'string' && req.body.folder.trim()
          ? req.body.folder.trim()
          : 'products';
      const assetFolder = ALLOWED_FOLDERS[folderKey];
      if (!assetFolder) {
        console.warn(`[Cloudinary Sign] Rejected invalid upload folder key="${folderKey}"`);
        res.status(400).json({
          error: 'Invalid upload folder. Allowed sections: products, categories, banners, branding.',
          code: 'INVALID_UPLOAD_FOLDER',
        });
        return;
      }

      try {
        const timestamp = String(Math.floor(Date.now() / 1000));
        const paramsToSign: Record<string, string> = {
          asset_folder: assetFolder,
          timestamp,
        };
        if (uploadPreset) {
          paramsToSign.upload_preset = uploadPreset;
        }

        const signature = signCloudinaryParams(paramsToSign, apiSecret);
        console.info(
          `[Cloudinary Sign] Signed upload params for cloud="${cloudName}" folder="${assetFolder}" preset="${uploadPreset || '(none)'}" admin="${req.adminUser?.email || 'verified'}"`
        );

        res.setHeader('Cache-Control', 'no-store');
        res.json({
          cloudName,
          apiKey,
          timestamp,
          signature,
          assetFolder,
          uploadPreset,
        });
      } catch (err) {
        console.error(
          `[Cloudinary Sign] Signature generation error: ${
            err instanceof Error ? err.message : 'unknown error'
          }`
        );
        res.status(500).json({
          error: 'Server failed to generate a Cloudinary upload signature. Please retry.',
          code: 'SIGNATURE_GENERATION_FAILED',
        });
      }
    }
  );

  app.all('/api/cloudinary/sign', (req: Request, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: `Method ${req.method} not allowed on /api/cloudinary/sign. Use POST.`,
      code: 'METHOD_NOT_ALLOWED',
    });
  });

  // Admin-only secure Cloudinary asset deletion by public_id (verifies choudhary-sons/ folder ownership)
  app.post(
    '/api/cloudinary/delete',
    cloudinaryLimiter,
    requireVerifiedAdmin,
    async (req: AdminRequest, res: Response) => {
      const cfg = getCloudinaryConfig();
      const { cloudName, apiKey, apiSecret } = cfg;
      const missingVars = getMissingCloudinaryEnvVars(cfg);

      if (missingVars.length > 0) {
        console.error(
          `[Cloudinary Delete] Configuration error: missing server environment variable(s): ${missingVars.join(', ')}`
        );
        res.status(503).json({
          error: `Cloudinary server credentials are not configured (${missingVars.join(', ')}). Unable to remove remote asset.`,
          code: 'CLOUDINARY_CONFIG_MISSING',
          missingEnvVars: missingVars,
        });
        return;
      }

      const publicId = typeof req.body?.publicId === 'string' ? req.body.publicId.trim() : '';
      if (!publicId || publicId.includes('..') || !/^[a-zA-Z0-9/_-]{1,255}$/.test(publicId)) {
        res.status(400).json({
          error: 'Invalid Cloudinary public_id.',
          code: 'INVALID_PUBLIC_ID',
        });
        return;
      }

      // Confirm asset belongs to a choudhary-sons/ folder before destroying
      if (!publicId.startsWith(REQUIRED_FOLDER_PREFIX)) {
        try {
          const basicAuth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
          const inspectRes = await fetchWithServerTimeout(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image/upload/${encodeURIComponent(publicId)}`,
            { headers: { Authorization: `Basic ${basicAuth}` } },
            10_000
          );
          if (inspectRes.ok) {
            const meta = (await inspectRes.json().catch(() => ({}))) as {
              asset_folder?: string;
              folder?: string;
            };
            const folderPath = (meta.asset_folder || meta.folder || '').trim();
            if (folderPath && !folderPath.startsWith(REQUIRED_FOLDER_PREFIX)) {
              res.status(403).json({
                error:
                  'Deletion blocked: asset does not belong to a choudhary-sons/ Cloudinary folder.',
                code: 'ASSET_FOLDER_FORBIDDEN',
              });
              return;
            }
          }
        } catch {
          // If resource lookup fails due to transient network error, continue to signed destroy
        }
      }

      const timestamp = String(Math.floor(Date.now() / 1000));
      const paramsToSign: Record<string, string> = {
        invalidate: 'true',
        public_id: publicId,
        timestamp,
      };
      const signature = signCloudinaryParams(paramsToSign, apiSecret);

      try {
        const body = new URLSearchParams({
          public_id: publicId,
          timestamp,
          invalidate: 'true',
          api_key: apiKey,
          signature,
        });

        const destroyResponse = await fetchWithServerTimeout(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
          },
          15_000
        );

        const data = (await destroyResponse.json().catch(() => ({}))) as {
          result?: string;
          error?: { message?: string };
        };

        if (!destroyResponse.ok) {
          console.error(
            `[Cloudinary Delete] Failed HTTP ${destroyResponse.status} cloud="${cloudName}" publicId="${publicId}": ${data?.error?.message || 'unknown'}`
          );
          res.status(502).json({
            error:
              data?.error?.message ||
              `Cloudinary asset deletion failed (HTTP ${destroyResponse.status}).`,
            code: 'CLOUDINARY_UPSTREAM_ERROR',
          });
          return;
        }

        res.json({
          deleted: data.result === 'ok' || data.result === 'not found',
          result: data.result || 'unknown',
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Network error while communicating with Cloudinary.',
          code: 'CLOUDINARY_NETWORK_ERROR',
        });
      }
    }
  );

  // --- EMAIL MARKETING ENDPOINTS (Admin-only; never fakes delivery) ---

  app.get(
    '/api/email/status',
    emailLimiter,
    requireVerifiedAdmin,
    (_req: AdminRequest, res: Response) => {
      const cfg = getEmailProviderConfig();
      res.json({
        configured: Boolean(cfg.apiKey && cfg.fromEmail),
        provider: cfg.provider,
        hasApiKey: Boolean(cfg.apiKey),
        fromEmailConfigured: Boolean(cfg.fromEmail),
        fromName: cfg.fromName,
      });
    }
  );

  app.post(
    '/api/email/send',
    emailLimiter,
    requireVerifiedAdmin,
    async (req: AdminRequest, res: Response) => {
      const cfg = getEmailProviderConfig();
      if (!cfg.apiKey || !cfg.fromEmail || cfg.provider === 'None') {
        res.status(503).json({
          error:
            'Email delivery provider is not configured yet. Add BREVO_API_KEY (recommended free tier: 300 emails/day) or RESEND_API_KEY along with EMAIL_FROM_ADDRESS in Vercel Environment Variables (or AI Studio Secrets).',
          code: 'EMAIL_CONFIG_MISSING',
        });
        return;
      }

      const {
        confirmSend,
        testOnly,
        campaignType,
        subject,
        headline,
        body,
        offerDetails,
        ctaLabel,
        ctaUrl,
        officeAddress,
        products,
        recipients,
        siteOrigin,
      } = req.body as {
        confirmSend?: boolean;
        testOnly?: boolean;
        campaignType?: string;
        subject?: string;
        headline?: string;
        body?: string;
        offerDetails?: string;
        ctaLabel?: string;
        ctaUrl?: string;
        officeAddress?: string;
        products?: Array<{ name: string; price: string; imageUrl?: string; url?: string }>;
        recipients?: Array<{ uid: string; email: string; name?: string; unsubscribeToken?: string }>;
        siteOrigin?: string;
      };

      if (!testOnly && confirmSend !== true) {
        res.status(400).json({
          error: 'Explicit owner confirmation (confirmSend: true) is required before sending.',
        });
        return;
      }

      if (!subject?.trim() || !headline?.trim() || !body?.trim()) {
        res.status(400).json({ error: 'Subject, headline, and email content are required.' });
        return;
      }

      const cleanRecipients = Array.isArray(recipients)
        ? recipients
            .filter(
              (r) => r && typeof r.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)
            )
            .slice(0, testOnly ? 1 : 250)
        : [];

      if (cleanRecipients.length === 0) {
        res.status(400).json({ error: 'No valid subscribed recipients provided.' });
        return;
      }

      const baseOrigin =
        (siteOrigin && sanitizeHttpsUrl(siteOrigin)) ||
        `${req.headers['x-forwarded-proto'] || req.protocol || 'https'}://${req.headers['x-forwarded-host'] || req.get('host') || 'choudharyandsons.co.in'}`;
      const cleanBase = baseOrigin.replace(/\/+$/, '');

      let sentCount = 0;
      let failedCount = 0;
      const errors: string[] = [];

      for (const recipient of cleanRecipients) {
        const unsubUrl =
          recipient.uid && recipient.unsubscribeToken
            ? `${cleanBase}/unsubscribe?uid=${encodeURIComponent(recipient.uid)}&token=${encodeURIComponent(recipient.unsubscribeToken)}`
            : `${cleanBase}/email-preferences`;
        const prefUrl = `${cleanBase}/email-preferences`;

        const html = buildCampaignHtml({
          campaignType: campaignType || 'CHOUDHARY & SONS Update',
          headline: headline.trim(),
          body: body.trim(),
          offerDetails: offerDetails?.trim(),
          ctaLabel: ctaLabel?.trim() || 'Explore Collection',
          ctaUrl: ctaUrl?.trim() || `${cleanBase}/products`,
          products: Array.isArray(products) ? products : [],
          unsubscribeUrl: unsubUrl,
          preferencesUrl: prefUrl,
          officeAddress: officeAddress?.trim(),
        });

        try {
          if (cfg.provider === 'Brevo') {
            const r = await fetchWithServerTimeout(
              'https://api.brevo.com/v3/smtp/email',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'api-key': cfg.apiKey,
                },
                body: JSON.stringify({
                  sender: { name: cfg.fromName, email: cfg.fromEmail },
                  to: [{ email: recipient.email, name: recipient.name || recipient.email }],
                  subject: testOnly ? `[TEST] ${subject.trim()}` : subject.trim(),
                  htmlContent: html,
                  headers: {
                    'List-Unsubscribe': `<${unsubUrl}>`,
                  },
                }),
              },
              15_000
            );
            if (!r.ok) {
              const errData = (await r.json().catch(() => ({}))) as { message?: string };
              throw new Error(errData?.message || `Brevo HTTP ${r.status}`);
            }
          } else if (cfg.provider === 'Resend') {
            const r = await fetchWithServerTimeout(
              'https://api.resend.com/emails',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${cfg.apiKey}`,
                },
                body: JSON.stringify({
                  from: `${cfg.fromName} <${cfg.fromEmail}>`,
                  to: [recipient.email],
                  subject: testOnly ? `[TEST] ${subject.trim()}` : subject.trim(),
                  html,
                  headers: {
                    'List-Unsubscribe': `<${unsubUrl}>`,
                  },
                }),
              },
              15_000
            );
            if (!r.ok) {
              const errData = (await r.json().catch(() => ({}))) as { message?: string };
              throw new Error(errData?.message || `Resend HTTP ${r.status}`);
            }
          }
          sentCount += 1;
        } catch (err) {
          failedCount += 1;
          errors.push(
            `${recipient.email}: ${err instanceof Error ? err.message : 'Delivery error'}`
          );
        }
      }

      res.json({
        provider: cfg.provider,
        sentCount,
        failedCount,
        errors: errors.slice(0, 5),
      });
    }
  );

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
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const isSyntaxErr =
      err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400;
    if (isSyntaxErr) {
      res.status(400).json({
        error: 'Invalid JSON request payload.',
        code: 'INVALID_JSON',
      });
      return;
    }

    console.error(
      `[API Error] Unhandled error on ${req.method} ${req.path}: ${
        err instanceof Error ? err.message : 'unknown error'
      }`
    );
    res.status(500).json({
      error: 'Internal server error while processing API request.',
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  return app;
}
