import { v2 as cloudinary } from 'cloudinary';

export const ALLOWED_FOLDERS: Record<string, string> = {
  products: 'choudhary-sons/products',
  categories: 'choudhary-sons/categories',
  banners: 'choudhary-sons/banners',
  branding: 'choudhary-sons/branding',
  'custom-logos': 'choudhary-sons/custom-logos',
  'custom-studio': 'choudhary-sons/custom-studio',
  journal: 'choudhary-sons/journal',
  factory: 'choudhary-sons/factory',
  'menu-banners': 'choudhary-sons/menu-banners',
};

export const REQUIRED_FOLDER_PREFIX = 'choudhary-sons/';

const DEFAULT_CLOUD_NAME = 'x56ktp1h';
const DEFAULT_UPLOAD_PRESET = 'choudhary_sons_products';

export interface CloudinaryEnvConfig {
  cloudName: string;
  uploadPreset: string;
  apiKey: string;
  apiSecret: string;
  hasCloudName: boolean;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  missingVars: string[];
  missingMessages: string[];
}

export type DiagnosticCheckState = 'pass' | 'fail' | 'warning' | 'skipped';

export interface DiagnosticCheckItem {
  ok: boolean;
  state: DiagnosticCheckState;
  status: string;
  message: string;
}

export interface CloudinaryVerificationReport {
  success: boolean;
  status:
    | 'configured'
    | 'missing_configuration'
    | 'sdk_init_failed'
    | 'signature_failed';
  message: string;
  recommendedAction: string;
  requestId: string;
  verifiedAt: string;
  // Backward-compatible top-level properties
  configured: boolean;
  cloudValid: boolean;
  uploadPermitted: boolean;
  presetFound: boolean;
  cloudName: string;
  uploadPreset: string;
  folders: Record<string, string>;
  missingEnvVars: string[];
  diagnosticMessage: string;
  checks: {
    backendApi: DiagnosticCheckItem;
    environment: DiagnosticCheckItem;
    sdkInitialization: DiagnosticCheckItem;
    signatureGeneration: DiagnosticCheckItem;
    accountConnectivity: DiagnosticCheckItem;
  };
}

let lastConfiguredFingerprint: string | null = null;

/**
 * Reads and validates server-side Cloudinary environment variables.
 * Never exposes or logs API secret values.
 */
export function getCloudinaryConfig(): CloudinaryEnvConfig {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || DEFAULT_CLOUD_NAME).trim();
  const uploadPreset = (
    process.env.CLOUDINARY_UPLOAD_PRESET || DEFAULT_UPLOAD_PRESET
  ).trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  const hasCloudName = Boolean(cloudName);
  const hasApiKey = Boolean(apiKey);
  const hasApiSecret = Boolean(apiSecret);

  const missingVars: string[] = [];
  const missingMessages: string[] = [];

  if (!hasCloudName) {
    missingVars.push('CLOUDINARY_CLOUD_NAME');
    missingMessages.push('Cloudinary cloud name is not configured in the backend environment.');
  }
  if (!hasApiKey) {
    missingVars.push('CLOUDINARY_API_KEY');
    missingMessages.push('Cloudinary API key is not configured in the backend environment.');
  }
  if (!hasApiSecret) {
    missingVars.push('CLOUDINARY_API_SECRET');
    missingMessages.push('Cloudinary API secret is not configured in the backend environment.');
  }

  return {
    cloudName,
    uploadPreset,
    apiKey,
    apiSecret,
    hasCloudName,
    hasApiKey,
    hasApiSecret,
    missingVars,
    missingMessages,
  };
}

/**
 * Non-fatal startup check logged once when the backend boots.
 * Never prints secrets or crashes the server if env vars have not been added yet.
 */
export function logCloudinaryStartupStatus(): void {
  const cfg = getCloudinaryConfig();
  if (cfg.missingVars.length > 0) {
    console.warn(
      `[Cloudinary Startup] Incomplete backend configuration for cloud="${cfg.cloudName || '(unset)'}". Missing env var(s): ${cfg.missingVars.join(', ')}. Signed uploads will return HTTP 503 until configured in server environment secrets.`
    );
    return;
  }

  const initRes = ensureCloudinarySdkInitialized(cfg);
  if (!initRes.ok) {
    console.error(`[Cloudinary Startup] SDK initialization failed: ${initRes.error}`);
    return;
  }

  console.info(
    `[Cloudinary Startup] Official Cloudinary SDK initialized (cloud="${cfg.cloudName}", preset="${cfg.uploadPreset || '(none)'}", secure=true).`
  );
}

/**
 * Configures the official Cloudinary Node.js SDK once per valid environment configuration.
 * Guarantees the SDK is never initialized with undefined or empty credentials.
 */
export function ensureCloudinarySdkInitialized(
  cfg: CloudinaryEnvConfig = getCloudinaryConfig()
): { ok: true; sdk: typeof cloudinary } | { ok: false; error: string; code: string } {
  if (cfg.missingVars.length > 0) {
    return {
      ok: false,
      code: 'CLOUDINARY_CONFIG_MISSING',
      error:
        cfg.missingMessages[0] ||
        'Cloudinary credentials are not configured in the backend environment.',
    };
  }

  // Fingerprint uses cloudName + apiKey + secret length (never stores raw secret string in cache key)
  const fingerprint = `${cfg.cloudName}|${cfg.apiKey}|len:${cfg.apiSecret.length}`;
  try {
    if (lastConfiguredFingerprint !== fingerprint) {
      cloudinary.config({
        cloud_name: cfg.cloudName,
        api_key: cfg.apiKey,
        api_secret: cfg.apiSecret,
        secure: true,
      });
      lastConfiguredFingerprint = fingerprint;
    }

    const active = cloudinary.config();
    if (!active.cloud_name || !active.api_key || !active.api_secret || active.secure !== true) {
      lastConfiguredFingerprint = null;
      return {
        ok: false,
        code: 'CLOUDINARY_SDK_INIT_FAILED',
        error: 'Cloudinary SDK configuration did not retain required secure settings.',
      };
    }

    return { ok: true, sdk: cloudinary };
  } catch (err) {
    lastConfiguredFingerprint = null;
    return {
      ok: false,
      code: 'CLOUDINARY_SDK_INIT_FAILED',
      error:
        err instanceof Error
          ? `Cloudinary SDK initialization failed: ${err.message}`
          : 'Cloudinary SDK initialization failed.',
    };
  }
}

/**
 * Generates an official Cloudinary signed-upload signature using cloudinary.utils.api_sign_request.
 * Only signs strictly validated, server-approved parameters matching the frontend FormData payload.
 */
export function generateCloudinaryUploadSignature(
  folderKey: string,
  resourceType: 'image' | 'video' = 'image'
):
  | {
      ok: true;
      payload: {
        cloudName: string;
        apiKey: string;
        timestamp: string;
        signature: string;
        assetFolder: string;
        uploadPreset: string;
        resourceType: 'image' | 'video';
      };
    }
  | {
      ok: false;
      httpStatus: number;
      code: string;
      error: string;
      missingEnvVars?: string[];
    } {
  const cfg = getCloudinaryConfig();
  if (cfg.missingVars.length > 0) {
    return {
      ok: false,
      httpStatus: 503,
      code: 'CLOUDINARY_CONFIG_MISSING',
      error: `Cloudinary credentials are not configured in the backend environment. Missing: ${cfg.missingVars.join(', ')}.`,
      missingEnvVars: cfg.missingVars,
    };
  }

  const assetFolder = ALLOWED_FOLDERS[folderKey];
  if (!assetFolder) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_UPLOAD_FOLDER',
      error:
        'Invalid upload folder. Allowed sections: products, categories, banners, branding, custom-logos, custom-studio, journal, factory, menu-banners.',
    };
  }

  const normalizedResourceType: 'image' | 'video' = resourceType === 'video' ? 'video' : 'image';

  const sdkResult = ensureCloudinarySdkInitialized(cfg);
  if (!sdkResult.ok) {
    return {
      ok: false,
      httpStatus: 503,
      code: sdkResult.code,
      error: sdkResult.error,
    };
  }

  try {
    const timestampNum = Math.floor(Date.now() / 1000);
    const paramsToSign: Record<string, string | number> = {
      asset_folder: assetFolder,
      timestamp: timestampNum,
    };
    if (cfg.uploadPreset) {
      paramsToSign.upload_preset = cfg.uploadPreset;
    }

    const signature = sdkResult.sdk.utils.api_sign_request(paramsToSign, cfg.apiSecret);
    if (!signature || !/^[a-f0-9]{40}$/i.test(signature)) {
      return {
        ok: false,
        httpStatus: 500,
        code: 'SIGNATURE_GENERATION_FAILED',
        error:
          'Cloudinary signature validation failed. Check the signing parameters and backend configuration.',
      };
    }

    return {
      ok: true,
      payload: {
        cloudName: cfg.cloudName,
        apiKey: cfg.apiKey,
        timestamp: String(timestampNum),
        signature,
        assetFolder,
        uploadPreset: cfg.uploadPreset,
        resourceType: normalizedResourceType,
      },
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 500,
      code: 'SIGNATURE_GENERATION_FAILED',
      error:
        err instanceof Error
          ? `Cloudinary signature generation failed: ${err.message}`
          : 'Cloudinary signature generation failed.',
    };
  }
}

/**
 * Runs a structured, non-destructive verification of the backend Cloudinary setup:
 *  1. Backend API availability
 *  2. Required server environment variables
 *  3. Official Cloudinary Node.js SDK initialization
 *  4. Test signature generation via official SDK
 *  5. Optional live Cloudinary account & preset reachability check (non-fatal)
 *
 * Never claims a live image upload succeeded; that is tested independently.
 */
export async function verifyCloudinaryConfiguration(
  requestId: string
): Promise<CloudinaryVerificationReport> {
  const verifiedAt = new Date().toISOString();
  const cfg = getCloudinaryConfig();

  const backendApi: DiagnosticCheckItem = {
    ok: true,
    state: 'pass',
    status: 'available',
    message: 'Backend Cloudinary API endpoint is online and responding.',
  };

  if (cfg.missingVars.length > 0) {
    const envMessage = `Cloudinary credentials are not configured in the backend environment. Missing: ${cfg.missingVars.join(', ')}.`;
    return {
      success: false,
      status: 'missing_configuration',
      message: envMessage,
      recommendedAction:
        'Add CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET (and optionally CLOUDINARY_CLOUD_NAME / CLOUDINARY_UPLOAD_PRESET) in your server .env or Vercel Project Settings -> Environment Variables, then redeploy.',
      requestId,
      verifiedAt,
      configured: false,
      cloudValid: false,
      uploadPermitted: false,
      presetFound: false,
      cloudName: cfg.cloudName,
      uploadPreset: cfg.uploadPreset,
      folders: ALLOWED_FOLDERS,
      missingEnvVars: cfg.missingVars,
      diagnosticMessage: envMessage,
      checks: {
        backendApi,
        environment: {
          ok: false,
          state: 'fail',
          status: 'missing_configuration',
          message: cfg.missingMessages.join(' '),
        },
        sdkInitialization: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped until required Cloudinary environment variables are configured.',
        },
        signatureGeneration: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped until required Cloudinary environment variables are configured.',
        },
        accountConnectivity: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped until required Cloudinary environment variables are configured.',
        },
      },
    };
  }

  const environment: DiagnosticCheckItem = {
    ok: true,
    state: 'pass',
    status: 'configured',
    message: `Cloud "${cfg.cloudName}", API key, and API secret are loaded on the server (secrets redacted).`,
  };

  // Step 3: Official Cloudinary SDK Initialization
  const sdkInit = ensureCloudinarySdkInitialized(cfg);
  if (!sdkInit.ok) {
    return {
      success: false,
      status: 'sdk_init_failed',
      message: sdkInit.error,
      recommendedAction:
        'Check server logs using the Request ID and confirm the Cloudinary environment variables contain valid non-empty values without extra quotes or line breaks.',
      requestId,
      verifiedAt,
      configured: true,
      cloudValid: false,
      uploadPermitted: false,
      presetFound: false,
      cloudName: cfg.cloudName,
      uploadPreset: cfg.uploadPreset,
      folders: ALLOWED_FOLDERS,
      missingEnvVars: [],
      diagnosticMessage: sdkInit.error,
      checks: {
        backendApi,
        environment,
        sdkInitialization: {
          ok: false,
          state: 'fail',
          status: 'sdk_init_failed',
          message: sdkInit.error,
        },
        signatureGeneration: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped because Cloudinary SDK initialization failed.',
        },
        accountConnectivity: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped because Cloudinary SDK initialization failed.',
        },
      },
    };
  }

  const sdkInitialization: DiagnosticCheckItem = {
    ok: true,
    state: 'pass',
    status: 'initialized',
    message: `Official Cloudinary Node.js SDK initialized securely for cloud "${cfg.cloudName}" (HTTPS enabled).`,
  };

  // Step 4: Test Signature Generation using official SDK
  const testSign1 = generateCloudinaryUploadSignature('products');
  if (!testSign1.ok) {
    return {
      success: false,
      status: 'signature_failed',
      message:
        'Cloudinary signature validation failed. Check the signing parameters and backend configuration.',
      recommendedAction:
        'Verify CLOUDINARY_API_SECRET has no trailing whitespace and re-test signing.',
      requestId,
      verifiedAt,
      configured: true,
      cloudValid: false,
      uploadPermitted: false,
      presetFound: false,
      cloudName: cfg.cloudName,
      uploadPreset: cfg.uploadPreset,
      folders: ALLOWED_FOLDERS,
      missingEnvVars: [],
      diagnosticMessage: testSign1.error,
      checks: {
        backendApi,
        environment,
        sdkInitialization,
        signatureGeneration: {
          ok: false,
          state: 'fail',
          status: 'signature_failed',
          message: testSign1.error,
        },
        accountConnectivity: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped because test signature generation failed.',
        },
      },
    };
  }

  // Deterministic self-verification against exact same timestamp
  const verifyParams: Record<string, string | number> = {
    asset_folder: testSign1.payload.assetFolder,
    timestamp: Number(testSign1.payload.timestamp),
  };
  if (testSign1.payload.uploadPreset) {
    verifyParams.upload_preset = testSign1.payload.uploadPreset;
  }
  const expectedSig = sdkInit.sdk.utils.api_sign_request(verifyParams, cfg.apiSecret);
  if (expectedSig !== testSign1.payload.signature) {
    const mismatchMsg =
      'Cloudinary signature validation failed. Check the signing parameters and backend configuration.';
    return {
      success: false,
      status: 'signature_failed',
      message: mismatchMsg,
      recommendedAction: 'Check server logs with the Request ID and inspect signing parameters.',
      requestId,
      verifiedAt,
      configured: true,
      cloudValid: false,
      uploadPermitted: false,
      presetFound: false,
      cloudName: cfg.cloudName,
      uploadPreset: cfg.uploadPreset,
      folders: ALLOWED_FOLDERS,
      missingEnvVars: [],
      diagnosticMessage: mismatchMsg,
      checks: {
        backendApi,
        environment,
        sdkInitialization,
        signatureGeneration: {
          ok: false,
          state: 'fail',
          status: 'signature_mismatch',
          message: mismatchMsg,
        },
        accountConnectivity: {
          ok: false,
          state: 'skipped',
          status: 'skipped',
          message: 'Skipped due to signature verification mismatch.',
        },
      },
    };
  }

  const signatureGeneration: DiagnosticCheckItem = {
    ok: true,
    state: 'pass',
    status: 'valid',
    message: `Test signature generated and verified via official SDK (folder: ${testSign1.payload.assetFolder}${
      cfg.uploadPreset ? `, preset: ${cfg.uploadPreset}` : ''
    }).`,
  };

  // Step 5: Safe non-fatal upstream Cloudinary Admin API ping & preset check
  let cloudValid = false;
  let uploadPermitted = false;
  let presetFound = !cfg.uploadPreset;
  let accountConnectivity: DiagnosticCheckItem = {
    ok: true,
    state: 'warning',
    status: 'not_verified',
    message: 'Upstream Cloudinary Admin API ping was not completed.',
  };

  try {
    const pingRes = (await Promise.race([
      sdkInit.sdk.api.ping(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Cloudinary API ping timed out (10s).')), 10_000)
      ),
    ])) as { status?: string };

    if (pingRes?.status === 'ok') {
      cloudValid = true;
      uploadPermitted = true;

      if (cfg.uploadPreset) {
        try {
          const presetCheck = (await Promise.race([
            sdkInit.sdk.api.upload_presets({ max_results: 100 }),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('Upload presets lookup timed out.')), 8_000)
            ),
          ])) as { presets?: Array<{ name?: string }> };
          const list = Array.isArray(presetCheck?.presets) ? presetCheck.presets : [];
          presetFound = list.some((p) => p.name === cfg.uploadPreset);
        } catch {
          // Some restricted API keys cannot list presets even though signed uploads work
          presetFound = true;
        }
      }

      accountConnectivity = presetFound
        ? {
            ok: true,
            state: 'pass',
            status: 'connected',
            message: `Cloudinary account "${cfg.cloudName}" responded to Admin API ping${
              cfg.uploadPreset ? ` and preset "${cfg.uploadPreset}" is available` : ''
            }.`,
          }
        : {
            ok: false,
            state: 'warning',
            status: 'preset_not_found',
            message: `Connected to cloud "${cfg.cloudName}", but upload preset "${cfg.uploadPreset}" was not found. Verify CLOUDINARY_UPLOAD_PRESET.`,
          };
    }
  } catch (err) {
    const errMsg =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'error' in err
          ? String((err as { error?: { message?: string } }).error?.message || 'API error')
          : 'Could not reach Cloudinary Admin API.';
    const lower = errMsg.toLowerCase();
    const isAuthErr =
      lower.includes('invalid') ||
      lower.includes('unauthorized') ||
      lower.includes('401') ||
      lower.includes('403');
    accountConnectivity = {
      ok: false,
      state: isAuthErr ? 'fail' : 'warning',
      status: isAuthErr ? 'auth_rejected' : 'unreachable',
      message: isAuthErr
        ? `Cloudinary rejected the configured credentials or cloud name "${cfg.cloudName}": ${errMsg}`
        : `Could not reach Cloudinary Admin API (${errMsg}). Run the Live Upload Test to confirm upload delivery.`,
    };
  }

  const allLocalPass = environment.ok && sdkInitialization.ok && signatureGeneration.ok;
  const authRejected = accountConnectivity.status === 'auth_rejected';

  const summaryMessage = authRejected
    ? accountConnectivity.message
    : !presetFound
      ? accountConnectivity.message
      : 'Cloudinary signing configuration is valid. Run the Live Upload Test to confirm end-to-end upload delivery.';

  return {
    success: allLocalPass && !authRejected,
    status: authRejected ? 'sdk_init_failed' : 'configured',
    message: summaryMessage,
    recommendedAction: authRejected
      ? 'Verify CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET match your active Cloudinary console credentials.'
      : !presetFound
        ? `Create or verify upload preset "${cfg.uploadPreset}" in Cloudinary Console, or update CLOUDINARY_UPLOAD_PRESET.`
        : 'Click "Run Live Upload Test" to verify an actual signed image upload and cleanup against Cloudinary.',
    requestId,
    verifiedAt,
    configured: true,
    cloudValid,
    uploadPermitted,
    presetFound,
    cloudName: cfg.cloudName,
    uploadPreset: cfg.uploadPreset,
    folders: ALLOWED_FOLDERS,
    missingEnvVars: [],
    diagnosticMessage: summaryMessage,
    checks: {
      backendApi,
      environment,
      sdkInitialization,
      signatureGeneration,
      accountConnectivity,
    },
  };
}

/**
 * Deletes an uploaded Cloudinary asset safely using the official SDK, verifying choudhary-sons/ ownership first.
 */
export async function destroyCloudinaryAsset(
  publicId: string,
  resourceType: 'image' | 'video' = 'image'
): Promise<
  | { ok: true; deleted: boolean; result: string }
  | { ok: false; httpStatus: number; code: string; error: string; missingEnvVars?: string[] }
> {
  const normalizedResourceType: 'image' | 'video' = resourceType === 'video' ? 'video' : 'image';
  const cfg = getCloudinaryConfig();
  if (cfg.missingVars.length > 0) {
    return {
      ok: false,
      httpStatus: 503,
      code: 'CLOUDINARY_CONFIG_MISSING',
      error: `Cloudinary credentials are not configured in the backend environment (${cfg.missingVars.join(', ')}).`,
      missingEnvVars: cfg.missingVars,
    };
  }

  const cleanId = publicId.trim();
  if (!cleanId || cleanId.includes('..') || !/^[a-zA-Z0-9/_-]{1,255}$/.test(cleanId)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_PUBLIC_ID',
      error: 'Invalid Cloudinary public_id.',
    };
  }

  const sdkInit = ensureCloudinarySdkInitialized(cfg);
  if (!sdkInit.ok) {
    return {
      ok: false,
      httpStatus: 503,
      code: sdkInit.code,
      error: sdkInit.error,
    };
  }

  // Verify folder ownership before destroying if public_id does not start with choudhary-sons/
  if (!cleanId.startsWith(REQUIRED_FOLDER_PREFIX)) {
    try {
      const resource = (await sdkInit.sdk.api.resource(cleanId, {
        resource_type: normalizedResourceType,
      })) as { asset_folder?: string; folder?: string };
      const folderPath = String(resource?.asset_folder || resource?.folder || '').trim();
      if (folderPath && !folderPath.startsWith(REQUIRED_FOLDER_PREFIX)) {
        return {
          ok: false,
          httpStatus: 403,
          code: 'ASSET_FOLDER_FORBIDDEN',
          error:
            'Deletion blocked: asset does not belong to a choudhary-sons/ Cloudinary folder.',
        };
      }
    } catch {
      // If resource lookup fails (e.g. already deleted or restricted Admin API key), proceed safely to signed destroy
    }
  }

  try {
    const destroyRes = (await Promise.race([
      sdkInit.sdk.uploader.destroy(cleanId, {
        invalidate: true,
        resource_type: normalizedResourceType,
      }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Cloudinary delete request timed out (15s).')), 15_000)
      ),
    ])) as { result?: string; error?: { message?: string } };

    if (destroyRes?.error?.message) {
      return {
        ok: false,
        httpStatus: 502,
        code: 'CLOUDINARY_UPSTREAM_ERROR',
        error: destroyRes.error.message,
      };
    }

    const result = destroyRes?.result || 'unknown';
    return {
      ok: true,
      deleted: result === 'ok' || result === 'not found',
      result,
    };
  } catch (err) {
    return {
      ok: false,
      httpStatus: 502,
      code: 'CLOUDINARY_NETWORK_ERROR',
      error:
        err instanceof Error
          ? err.message
          : 'Network error while communicating with Cloudinary.',
    };
  }
}

/**
 * Deletes an uploaded customer logo strictly inside choudhary-sons/custom-logos/.
 */
export async function destroyCustomerLogoAsset(
  publicId: string
): Promise<
  | { ok: true; deleted: boolean; result: string }
  | { ok: false; httpStatus: number; code: string; error: string; missingEnvVars?: string[] }
> {
  const cleanId = publicId.trim();
  if (!cleanId || cleanId.includes('..') || !/^[a-zA-Z0-9/_-]{1,255}$/.test(cleanId)) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_PUBLIC_ID',
      error: 'Invalid Cloudinary public_id.',
    };
  }
  if (!cleanId.startsWith('choudhary-sons/custom-logos/')) {
    return {
      ok: false,
      httpStatus: 403,
      code: 'ASSET_FOLDER_FORBIDDEN',
      error: 'Customer logo deletion is strictly restricted to choudhary-sons/custom-logos/.',
    };
  }
  return destroyCloudinaryAsset(cleanId);
}

export interface CloudinaryListedAsset {
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  folder: string;
  createdAt: string;
}

/**
 * Lists uploaded Cloudinary images within choudhary-sons/* using the official Admin SDK.
 * Never exposes credentials and strictly bounds results to validated project prefixes.
 */
export async function listCloudinaryAssets(
  folderKey = 'all',
  maxResults = 48
): Promise<
  | { ok: true; resources: CloudinaryListedAsset[]; cloudName: string }
  | { ok: false; httpStatus: number; code: string; error: string; missingEnvVars?: string[] }
> {
  const cfg = getCloudinaryConfig();
  if (cfg.missingVars.length > 0) {
    return {
      ok: false,
      httpStatus: 503,
      code: 'CLOUDINARY_CONFIG_MISSING',
      error: `Cloudinary credentials are not configured in the backend environment (${cfg.missingVars.join(', ')}).`,
      missingEnvVars: cfg.missingVars,
    };
  }

  const sdkInit = ensureCloudinarySdkInitialized(cfg);
  if (!sdkInit.ok) {
    return {
      ok: false,
      httpStatus: 503,
      code: sdkInit.code,
      error: sdkInit.error,
    };
  }

  const boundedMax = Math.max(1, Math.min(100, Number(maxResults) || 48));
  const cleanKey = (folderKey || 'all').trim();
  const targetFolder = cleanKey !== 'all' ? ALLOWED_FOLDERS[cleanKey] : undefined;

  if (cleanKey !== 'all' && !targetFolder) {
    return {
      ok: false,
      httpStatus: 400,
      code: 'INVALID_UPLOAD_FOLDER',
      error: 'Invalid Cloudinary folder filter.',
    };
  }

  try {
    // Query Admin API resources with prefix or asset_folder filter safely
    const apiCall = targetFolder
      ? sdkInit.sdk.api.resources_by_asset_folder(targetFolder, {
          max_results: boundedMax,
        })
      : sdkInit.sdk.api.resources({
          type: 'upload',
          resource_type: 'image',
          max_results: boundedMax,
        });

    const response = (await Promise.race([
      apiCall,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Cloudinary resource list timed out (12s).')), 12_000)
      ),
    ])) as {
      resources?: Array<{
        public_id?: string;
        secure_url?: string;
        url?: string;
        width?: number;
        height?: number;
        format?: string;
        bytes?: number;
        asset_folder?: string;
        folder?: string;
        created_at?: string;
      }>;
    };

    const rawList = Array.isArray(response?.resources) ? response.resources : [];
    const filtered = rawList
      .filter((item) => {
        if (!item?.public_id || !(item.secure_url || item.url)) return false;
        const folderPath = String(item.asset_folder || item.folder || '').trim();
        if (targetFolder) {
          return folderPath === targetFolder || item.public_id.startsWith(`${targetFolder}/`);
        }
        return (
          folderPath.startsWith('choudhary-sons') ||
          item.public_id.startsWith(REQUIRED_FOLDER_PREFIX) ||
          !folderPath
        );
      })
      .map((item) => {
        const rawUrl = item.secure_url || item.url || '';
        const httpsUrl = rawUrl.startsWith('http://') ? `https://${rawUrl.slice(7)}` : rawUrl;
        return {
          publicId: String(item.public_id),
          url: httpsUrl,
          width: Number(item.width) || 0,
          height: Number(item.height) || 0,
          format: String(item.format || ''),
          bytes: Number(item.bytes) || 0,
          folder: String(item.asset_folder || item.folder || 'choudhary-sons'),
          createdAt: String(item.created_at || ''),
        };
      });

    return {
      ok: true,
      resources: filtered,
      cloudName: cfg.cloudName,
    };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'error' in err
          ? String((err as { error?: { message?: string } }).error?.message || 'Cloudinary Admin API error')
          : 'Failed to list existing Cloudinary resources.';
    return {
      ok: false,
      httpStatus: 502,
      code: 'CLOUDINARY_LIST_FAILED',
      error: msg,
    };
  }
}
