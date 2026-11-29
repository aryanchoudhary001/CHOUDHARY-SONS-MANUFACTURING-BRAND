import { auth } from './firebase';

export type CloudinaryFolder =
  | 'products'
  | 'categories'
  | 'banners'
  | 'branding'
  | 'custom-logos'
  | 'custom-studio'
  | 'journal'
  | 'factory'
  | 'menu-banners';

export const PRODUCT_IMAGE_ANGLES = [
  'Front View',
  'Back View',
  'Side View',
  'Left Side',
  'Right Side',
  'Model View',
  'Close-Up',
  'Fabric / Material Detail',
  'Logo / Embroidery Detail',
  'Other',
] as const;

export type ProductImageAngle = (typeof PRODUCT_IMAGE_ANGLES)[number];

const LEGACY_ANGLE_MAP: Record<string, ProductImageAngle> = {
  Front: 'Front View',
  'Front View': 'Front View',
  Back: 'Back View',
  'Back View': 'Back View',
  Side: 'Side View',
  'Side View': 'Side View',
  Left: 'Left Side',
  'Left Side': 'Left Side',
  Right: 'Right Side',
  'Right Side': 'Right Side',
  Model: 'Model View',
  'Model View': 'Model View',
  'Close-Up': 'Close-Up',
  Detail: 'Fabric / Material Detail',
  Fabric: 'Fabric / Material Detail',
  'Fabric / Material Detail': 'Fabric / Material Detail',
  'Logo / Embroidery Detail': 'Logo / Embroidery Detail',
  Other: 'Other',
};

/**
 * Backward-compatible angle normalizer for legacy Firestore product records.
 */
export function normalizeProductImageAngle(
  rawLabel?: string | null,
  fallbackIndex?: number
): ProductImageAngle {
  const trimmed = (rawLabel || '').trim();
  if (trimmed && LEGACY_ANGLE_MAP[trimmed]) {
    return LEGACY_ANGLE_MAP[trimmed];
  }
  if (fallbackIndex === 0) {
    return 'Front View';
  }
  return 'Other';
}

export function formatOrdinalPosition(index: number): string {
  const n = index + 1;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export interface UploadedCloudinaryAsset {
  url: string;
  publicId: string;
}

export interface UploadProgressInfo {
  stage: 'auth' | 'signing' | 'uploading' | 'done';
  percent: number;
  label: string;
}

export type DiagnosticCheckState = 'pass' | 'fail' | 'warning' | 'skipped';

export interface DiagnosticCheckItem {
  ok: boolean;
  state: DiagnosticCheckState;
  status: string;
  message: string;
}

export interface CloudinaryStatusResponse {
  success?: boolean;
  status?: 'configured' | 'missing_configuration' | 'sdk_init_failed' | 'signature_failed';
  message?: string;
  recommendedAction?: string;
  requestId?: string;
  verifiedAt?: string;
  configured: boolean;
  cloudValid?: boolean;
  uploadPermitted?: boolean;
  presetFound?: boolean;
  cloudName: string;
  uploadPreset: string;
  folders: Record<CloudinaryFolder, string>;
  missingEnvVars?: string[];
  diagnosticMessage?: string;
  checks?: {
    backendApi: DiagnosticCheckItem;
    environment: DiagnosticCheckItem;
    sdkInitialization: DiagnosticCheckItem;
    signatureGeneration: DiagnosticCheckItem;
    accountConnectivity: DiagnosticCheckItem;
  };
}

export interface CloudinaryLiveUploadTestResult {
  ok: boolean;
  testedAt: string;
  message: string;
  recommendedAction?: string;
  requestId?: string;
  url?: string;
  publicId?: string;
  cleanedUp?: boolean;
}

export class CloudinaryApiError extends Error {
  httpStatus?: number;
  code?: string;
  requestId?: string;
  recommendedAction?: string;
  missingEnvVars?: string[];

  constructor(
    message: string,
    details?: {
      httpStatus?: number;
      code?: string;
      requestId?: string;
      recommendedAction?: string;
      missingEnvVars?: string[];
    }
  ) {
    super(message);
    this.name = 'CloudinaryApiError';
    this.httpStatus = details?.httpStatus;
    this.code = details?.code;
    this.requestId = details?.requestId;
    this.recommendedAction = details?.recommendedAction;
    this.missingEnvVars = details?.missingEnvVars;
  }
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const AUTH_TIMEOUT_MS = 15_000;
const SIGN_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 45_000;
const DELETE_TIMEOUT_MS = 20_000;

// Minimal valid 1x1 transparent PNG (67 bytes) for live signed-upload verification
const ONE_BY_ONE_PNG_BYTES = new Uint8Array([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0,
  0, 31, 21, 196, 137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 99, 0, 1, 0, 0, 5, 0, 1, 13, 10, 45,
  180, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
]);

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);

    promise
      .then((value) => {
        window.clearTimeout(timer);
        resolve(value);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  timeoutMessage: string
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new CloudinaryApiError(timeoutMessage, {
        code: 'BACKEND_TIMEOUT',
        recommendedAction: 'Confirm the backend server is running and retry.',
      });
    }
    throw new CloudinaryApiError(
      'Cloudinary backend is unavailable. Check the backend runtime and server logs.',
      {
        code: 'BACKEND_UNAVAILABLE',
        recommendedAction:
          'Verify the backend API server is running on port 3000 (or deployed on Vercel) and reachable from the browser.',
      }
    );
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text().catch(() => '');
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function getAdminBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new CloudinaryApiError(
      'Administrator sign-in is required before verifying or uploading images.',
      {
        httpStatus: 401,
        code: 'AUTH_REQUIRED',
        recommendedAction: 'Sign in with an authorized administrator account and try again.',
      }
    );
  }
  return withTimeout(
    user.getIdToken(),
    AUTH_TIMEOUT_MS,
    'Timed out retrieving Firebase admin session token. Refresh the page and sign in again.'
  );
}

interface BackendErrorShape {
  error?: string;
  message?: string;
  code?: string;
  requestId?: string;
  recommendedAction?: string;
  missingEnvVars?: string[];
}

function buildBackendApiError(
  res: Response,
  data: BackendErrorShape | null,
  endpointLabel: string
): CloudinaryApiError {
  const requestId = data?.requestId || res.headers.get('X-Request-Id') || undefined;
  const code = data?.code;
  const missingEnvVars = Array.isArray(data?.missingEnvVars) ? data.missingEnvVars : undefined;

  if (code === 'CLOUDINARY_CONFIG_MISSING' || res.status === 503) {
    const missingSuffix =
      missingEnvVars && missingEnvVars.length > 0 ? ` Missing: ${missingEnvVars.join(', ')}.` : '';
    return new CloudinaryApiError(
      `Cloudinary credentials are not configured in the backend environment.${missingSuffix}`,
      {
        httpStatus: res.status,
        code: code || 'CLOUDINARY_CONFIG_MISSING',
        requestId,
        missingEnvVars,
        recommendedAction:
          data?.recommendedAction ||
          'Add CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in your server environment variables (e.g., Vercel Project Settings -> Environment Variables or .env), then restart or redeploy.',
      }
    );
  }

  if (code === 'SIGNATURE_GENERATION_FAILED') {
    return new CloudinaryApiError(
      'Cloudinary signature validation failed. Check the signing parameters and backend configuration.',
      {
        httpStatus: res.status,
        code,
        requestId,
        recommendedAction:
          data?.recommendedAction ||
          'Verify CLOUDINARY_API_SECRET has no extra spaces or quotes and inspect server logs with the Request ID.',
      }
    );
  }

  if (res.status === 401) {
    return new CloudinaryApiError(
      data?.error ||
        'Administrator session token was rejected by the backend (HTTP 401). Sign out and sign back in.',
      {
        httpStatus: 401,
        code: code || 'AUTH_TOKEN_INVALID',
        requestId,
        recommendedAction: 'Refresh the admin session or sign in again with an authorized admin account.',
      }
    );
  }

  if (res.status === 403) {
    return new CloudinaryApiError(
      data?.error || 'Your signed-in account does not have administrator upload privileges (HTTP 403).',
      {
        httpStatus: 403,
        code: code || 'ADMIN_FORBIDDEN',
        requestId,
        recommendedAction: 'Verify your account UID is provisioned in the admins collection.',
      }
    );
  }

  if (res.status === 404 && !data?.error) {
    return new CloudinaryApiError(
      `Cloudinary backend is unavailable (${endpointLabel} returned HTTP 404). Check the backend runtime and server logs.`,
      {
        httpStatus: 404,
        code: 'BACKEND_ROUTE_MISSING',
        requestId,
        recommendedAction: 'Ensure the backend API server and /api/cloudinary/* routes are deployed.',
      }
    );
  }

  if (res.status >= 500 && !data) {
    return new CloudinaryApiError(
      'Cloudinary backend is unavailable. Check the backend runtime and server logs.',
      {
        httpStatus: res.status,
        code: 'BACKEND_UNAVAILABLE',
        requestId,
        recommendedAction:
          'The backend returned a non-JSON server error. Inspect backend server logs for startup or module errors.',
      }
    );
  }

  const baseMessage =
    data?.error ||
    data?.message ||
    `Cloudinary backend request failed at ${endpointLabel} (HTTP ${res.status}).`;

  return new CloudinaryApiError(
    requestId ? `${baseMessage} (Request ID: ${requestId})` : baseMessage,
    {
      httpStatus: res.status,
      code,
      requestId,
      recommendedAction: data?.recommendedAction,
      missingEnvVars,
    }
  );
}

export async function checkCloudinaryStatus(): Promise<CloudinaryStatusResponse> {
  const token = await getAdminBearerToken();
  const res = await fetchWithTimeout(
    '/api/cloudinary/status',
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    SIGN_TIMEOUT_MS,
    'Timed out while checking Cloudinary backend status.'
  );

  const data = await parseJsonSafe<CloudinaryStatusResponse & BackendErrorShape>(res);
  if (!res.ok || !data) {
    throw buildBackendApiError(res, data, '/api/cloudinary/status');
  }

  if (!data.requestId) {
    const headerReqId = res.headers.get('X-Request-Id');
    if (headerReqId) data.requestId = headerReqId;
  }

  return data;
}

/**
 * Uploads FormData to Cloudinary using XMLHttpRequest so we get real byte-level
 * progress events, deterministic timeout handling, and guaranteed promise settlement.
 */
function postFormDataWithProgress(
  url: string,
  formData: FormData,
  timeoutMs: number,
  onUploadPercent?: (percent: number) => void
): Promise<{ status: number; ok: boolean; bodyText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;

    const finishResolve = (result: { status: number; ok: boolean; bodyText: string }) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const finishReject = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    xhr.open('POST', url, true);
    xhr.timeout = timeoutMs;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onUploadPercent) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onUploadPercent(pct);
      }
    };

    xhr.onload = () => {
      finishResolve({
        status: xhr.status,
        ok: xhr.status >= 200 && xhr.status < 300,
        bodyText: xhr.responseText || '',
      });
    };

    xhr.onerror = () => {
      finishReject(
        new CloudinaryApiError(
          'Network error while uploading directly to Cloudinary. Check internet connection, ad blockers, or firewall rules blocking api.cloudinary.com.',
          { code: 'CLOUDINARY_NETWORK_ERROR' }
        )
      );
    };

    xhr.ontimeout = () => {
      finishReject(
        new CloudinaryApiError(
          `Upload to Cloudinary timed out after ${Math.round(timeoutMs / 1000)} seconds. Please retry.`,
          { code: 'CLOUDINARY_UPLOAD_TIMEOUT' }
        )
      );
    };

    xhr.onabort = () => {
      finishReject(
        new CloudinaryApiError('Upload to Cloudinary was aborted before completion.', {
          code: 'CLOUDINARY_UPLOAD_ABORTED',
        })
      );
    };

    try {
      xhr.send(formData);
    } catch (err) {
      finishReject(
        err instanceof Error ? err : new Error('Failed to start Cloudinary upload request.')
      );
    }
  });
}

/**
 * Uploads an exact, unmodified original photograph to Cloudinary using a short-lived
 * server-generated signature. Never applies AI enhancement, crops, filters, or compression.
 * Guarantees deterministic resolution/rejection with strict timeouts and real progress reporting.
 */
export async function uploadImageToCloudinary(
  folder: CloudinaryFolder,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<UploadedCloudinaryAsset> {
  if (!file.type || (!ALLOWED_IMAGE_MIME_TYPES.has(file.type) && !file.type.startsWith('image/'))) {
    throw new CloudinaryApiError(
      `"${file.name}": Only standard image files (JPG, PNG, WebP, AVIF, SVG) are permitted.`,
      { code: 'INVALID_FILE_TYPE' }
    );
  }
  if (file.size <= 0) {
    throw new CloudinaryApiError(`"${file.name}": File is empty and cannot be uploaded.`, {
      code: 'EMPTY_FILE',
    });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new CloudinaryApiError(`"${file.name}": Image file must be smaller than 10 MB.`, {
      code: 'FILE_TOO_LARGE',
    });
  }

  onProgress?.({ stage: 'auth', percent: 5, label: `Verifying admin session for "${file.name}"...` });
  const token = await getAdminBearerToken();

  // 1. Request signed upload parameters from trusted backend
  onProgress?.({
    stage: 'signing',
    percent: 15,
    label: `Requesting secure Cloudinary signature for "${file.name}"...`,
  });
  const signRes = await fetchWithTimeout(
    '/api/cloudinary/sign',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ folder }),
    },
    SIGN_TIMEOUT_MS,
    `Timed out waiting for server signing endpoint (/api/cloudinary/sign) for "${file.name}".`
  );

  const signData = await parseJsonSafe<
    BackendErrorShape & {
      cloudName?: string;
      apiKey?: string;
      timestamp?: string;
      signature?: string;
      assetFolder?: string;
      uploadPreset?: string;
    }
  >(signRes);

  if (
    !signRes.ok ||
    !signData ||
    !signData.cloudName ||
    !signData.apiKey ||
    !signData.timestamp ||
    !signData.signature ||
    !signData.assetFolder
  ) {
    throw buildBackendApiError(signRes, signData, '/api/cloudinary/sign');
  }

  const signRequestId = signData.requestId || signRes.headers.get('X-Request-Id') || undefined;

  // 2. Upload original file directly to Cloudinary (zero transformations or alterations)
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', signData.timestamp);
  formData.append('signature', signData.signature);
  formData.append('asset_folder', signData.assetFolder);
  if (signData.uploadPreset) {
    formData.append('upload_preset', signData.uploadPreset);
  }

  onProgress?.({
    stage: 'uploading',
    percent: 20,
    label: `Uploading "${file.name}" to Cloudinary...`,
  });

  const uploadRes = await postFormDataWithProgress(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/image/upload`,
    formData,
    UPLOAD_TIMEOUT_MS,
    (pct) => {
      onProgress?.({
        stage: 'uploading',
        percent: Math.max(20, pct),
        label: `Uploading "${file.name}" to Cloudinary (${pct}%)...`,
      });
    }
  );

  let uploadData: {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } | null = null;
  try {
    uploadData = uploadRes.bodyText ? JSON.parse(uploadRes.bodyText) : null;
  } catch {
    uploadData = null;
  }

  if (!uploadRes.ok || !uploadData?.secure_url || !uploadData?.public_id) {
    const cldMessage = uploadData?.error?.message || `HTTP ${uploadRes.status}`;
    const lowerMsg = cldMessage.toLowerCase();

    if (lowerMsg.includes('invalid signature')) {
      throw new CloudinaryApiError(
        'Cloudinary signature validation failed. Check the signing parameters and backend configuration.',
        {
          httpStatus: uploadRes.status,
          code: 'INVALID_SIGNATURE',
          requestId: signRequestId,
          recommendedAction:
            'Confirm CLOUDINARY_API_SECRET matches your Cloudinary Console API Secret and that server time is accurate.',
        }
      );
    }

    if (lowerMsg.includes('invalid cloud_name')) {
      throw new CloudinaryApiError(
        `Cloudinary rejected cloud name "${signData.cloudName}" (${cldMessage}). Verify CLOUDINARY_CLOUD_NAME in server environment variables.`,
        {
          httpStatus: uploadRes.status,
          code: 'INVALID_CLOUD_NAME',
          requestId: signRequestId,
        }
      );
    }

    if (uploadRes.status === 403 && lowerMsg.includes('missing permissions')) {
      throw new CloudinaryApiError(
        `Cloudinary cloud "${signData.cloudName}" denied upload (HTTP 403: ${cldMessage}). Verify API Key permissions in Cloudinary Console.`,
        {
          httpStatus: uploadRes.status,
          code: 'MISSING_PERMISSIONS',
          requestId: signRequestId,
        }
      );
    }

    throw new CloudinaryApiError(
      `Cloudinary upload failed for "${file.name}" (cloud "${signData.cloudName}", HTTP ${uploadRes.status}): ${cldMessage}`,
      {
        httpStatus: uploadRes.status,
        code: 'CLOUDINARY_UPLOAD_FAILED',
        requestId: signRequestId,
      }
    );
  }

  if (!uploadData.secure_url.startsWith('https://')) {
    throw new CloudinaryApiError(
      `Cloudinary returned a non-HTTPS URL for "${file.name}". Refusing to save insecure image URL.`,
      {
        code: 'INSECURE_UPLOAD_URL',
        requestId: signRequestId,
      }
    );
  }

  onProgress?.({ stage: 'done', percent: 100, label: `Uploaded "${file.name}".` });

  return {
    url: uploadData.secure_url,
    publicId: uploadData.public_id,
  };
}

/**
 * Deletes an uploaded Cloudinary asset securely through the admin-authenticated backend.
 */
export async function deleteImageFromCloudinary(
  publicId: string,
  resourceType: 'image' | 'video' = 'image'
): Promise<boolean> {
  const cleanId = publicId.trim();
  if (!cleanId) return false;

  const token = await getAdminBearerToken();
  const res = await fetchWithTimeout(
    '/api/cloudinary/delete',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ publicId: cleanId, resourceType }),
    },
    DELETE_TIMEOUT_MS,
    'Timed out while deleting asset from Cloudinary.'
  );

  const data = await parseJsonSafe<BackendErrorShape & { deleted?: boolean }>(res);
  if (!res.ok) {
    throw buildBackendApiError(res, data, '/api/cloudinary/delete');
  }
  return Boolean(data?.deleted);
}

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const MAX_VIDEO_BYTES = 40 * 1024 * 1024;

export async function uploadVideoToCloudinary(
  folder: CloudinaryFolder,
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<UploadedCloudinaryAsset> {
  if (!file.type || (!ALLOWED_VIDEO_MIME_TYPES.has(file.type) && !file.type.startsWith('video/'))) {
    throw new CloudinaryApiError(
      `"${file.name}": Only MP4, WebM, or MOV video files are permitted.`,
      { code: 'INVALID_FILE_TYPE' }
    );
  }
  if (file.size <= 0) {
    throw new CloudinaryApiError(`"${file.name}": Video file is empty.`, {
      code: 'EMPTY_FILE',
    });
  }
  if (file.size > MAX_VIDEO_BYTES) {
    throw new CloudinaryApiError(`"${file.name}": Video file must be 40 MB or smaller.`, {
      code: 'FILE_TOO_LARGE',
    });
  }

  onProgress?.({ stage: 'auth', percent: 5, label: `Verifying admin session for "${file.name}"...` });
  const token = await getAdminBearerToken();

  onProgress?.({
    stage: 'signing',
    percent: 15,
    label: `Requesting secure Cloudinary video signature...`,
  });

  const signRes = await fetchWithTimeout(
    '/api/cloudinary/sign',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ folder, resourceType: 'video' }),
    },
    SIGN_TIMEOUT_MS,
    `Timed out waiting for server signing endpoint (/api/cloudinary/sign) for "${file.name}".`
  );

  const signData = await parseJsonSafe<
    BackendErrorShape & {
      cloudName?: string;
      apiKey?: string;
      timestamp?: string;
      signature?: string;
      assetFolder?: string;
      uploadPreset?: string;
    }
  >(signRes);

  if (
    !signRes.ok ||
    !signData ||
    !signData.cloudName ||
    !signData.apiKey ||
    !signData.timestamp ||
    !signData.signature ||
    !signData.assetFolder
  ) {
    throw buildBackendApiError(signRes, signData, '/api/cloudinary/sign');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', signData.timestamp);
  formData.append('signature', signData.signature);
  formData.append('asset_folder', signData.assetFolder);
  if (signData.uploadPreset) {
    formData.append('upload_preset', signData.uploadPreset);
  }

  onProgress?.({
    stage: 'uploading',
    percent: 20,
    label: `Uploading "${file.name}" to Cloudinary...`,
  });

  const uploadRes = await postFormDataWithProgress(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/video/upload`,
    formData,
    120_000,
    (pct) => {
      onProgress?.({
        stage: 'uploading',
        percent: Math.max(20, pct),
        label: `Uploading "${file.name}" (${pct}%)...`,
      });
    }
  );

  let uploadData: {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } | null = null;
  try {
    uploadData = uploadRes.bodyText ? JSON.parse(uploadRes.bodyText) : null;
  } catch {
    uploadData = null;
  }

  if (!uploadRes.ok || !uploadData?.secure_url || !uploadData?.public_id) {
    const cldMessage = uploadData?.error?.message || `HTTP ${uploadRes.status}`;
    throw new CloudinaryApiError(
      `Cloudinary video upload failed for "${file.name}" (HTTP ${uploadRes.status}): ${cldMessage}`,
      { httpStatus: uploadRes.status, code: 'CLOUDINARY_UPLOAD_FAILED' }
    );
  }

  onProgress?.({ stage: 'done', percent: 100, label: `Uploaded "${file.name}".` });
  return {
    url: uploadData.secure_url,
    publicId: uploadData.public_id,
  };
}

/**
 * Uploads a validated customer company logo (PNG/JPG/WEBP/SVG <= 5MB) strictly to choudhary-sons/custom-logos.
 */
export async function uploadCustomerLogoToCloudinary(
  file: File,
  onProgress?: (info: UploadProgressInfo) => void
): Promise<UploadedCloudinaryAsset> {
  if (!file || file.size <= 0) {
    throw new CloudinaryApiError('Selected logo file is empty.', { code: 'EMPTY_FILE' });
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new CloudinaryApiError('Logo file must be 5 MB or smaller.', { code: 'FILE_TOO_LARGE' });
  }

  onProgress?.({
    stage: 'signing',
    percent: 12,
    label: `Preparing secure logo upload for "${file.name}"...`,
  });

  const signRes = await fetchWithTimeout(
    '/api/cloudinary/customer-sign',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) },
    SIGN_TIMEOUT_MS,
    'Timed out waiting for logo upload authorization.'
  );

  const signData = await parseJsonSafe<
    BackendErrorShape & {
      cloudName?: string;
      apiKey?: string;
      timestamp?: string;
      signature?: string;
      assetFolder?: string;
      uploadPreset?: string;
    }
  >(signRes);

  if (
    !signRes.ok ||
    !signData ||
    !signData.cloudName ||
    !signData.apiKey ||
    !signData.timestamp ||
    !signData.signature ||
    !signData.assetFolder
  ) {
    throw buildBackendApiError(signRes, signData, '/api/cloudinary/customer-sign');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', signData.timestamp);
  formData.append('signature', signData.signature);
  formData.append('asset_folder', signData.assetFolder);
  if (signData.uploadPreset) {
    formData.append('upload_preset', signData.uploadPreset);
  }

  onProgress?.({
    stage: 'uploading',
    percent: 25,
    label: `Uploading logo "${file.name}"...`,
  });

  const uploadRes = await postFormDataWithProgress(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(signData.cloudName)}/image/upload`,
    formData,
    UPLOAD_TIMEOUT_MS,
    (pct) => {
      onProgress?.({
        stage: 'uploading',
        percent: Math.max(25, pct),
        label: `Uploading logo "${file.name}" (${pct}%)...`,
      });
    }
  );

  let uploadData: {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } | null = null;
  try {
    uploadData = uploadRes.bodyText ? JSON.parse(uploadRes.bodyText) : null;
  } catch {
    uploadData = null;
  }

  if (!uploadRes.ok || !uploadData?.secure_url || !uploadData?.public_id) {
    throw new CloudinaryApiError(
      uploadData?.error?.message || `Logo upload failed (HTTP ${uploadRes.status}).`,
      { httpStatus: uploadRes.status, code: 'CLOUDINARY_UPLOAD_FAILED' }
    );
  }

  if (!uploadData.secure_url.startsWith('https://')) {
    throw new CloudinaryApiError('Refused non-HTTPS logo upload URL.', {
      code: 'INSECURE_UPLOAD_URL',
    });
  }

  onProgress?.({ stage: 'done', percent: 100, label: 'Logo uploaded.' });
  return {
    url: uploadData.secure_url,
    publicId: uploadData.public_id,
  };
}

/**
 * Deletes a signed-in customer's uploaded logo from choudhary-sons/custom-logos/.
 */
export async function deleteCustomerLogoFromCloudinary(publicId: string): Promise<boolean> {
  const cleanId = publicId.trim();
  if (!cleanId || !auth.currentUser) return false;
  try {
    const token = await auth.currentUser.getIdToken();
    const res = await fetchWithTimeout(
      '/api/cloudinary/customer-delete',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ publicId: cleanId }),
      },
      DELETE_TIMEOUT_MS,
      'Timed out while cleaning up logo asset.'
    );
    const data = await parseJsonSafe<{ deleted?: boolean }>(res);
    return Boolean(res.ok && data?.deleted);
  } catch {
    return false;
  }
}

/**
 * Performs an explicit, non-destructive end-to-end live upload test:
 * 1. Requests a signed token from /api/cloudinary/sign
 * 2. Uploads a tiny 1x1 PNG probe to choudhary-sons/branding
 * 3. Verifies a valid HTTPS secure_url is returned
 * 4. Cleans up the probe asset immediately via /api/cloudinary/delete
 */
export async function runLiveCloudinaryUploadTest(): Promise<CloudinaryLiveUploadTestResult> {
  const testedAt = new Date().toISOString();
  try {
    const probeFile = new File(
      [ONE_BY_ONE_PNG_BYTES],
      `choudhary-sons-upload-probe-${Date.now()}.png`,
      { type: 'image/png' }
    );

    const uploaded = await uploadImageToCloudinary('branding', probeFile);
    let cleanedUp = false;
    try {
      cleanedUp = await deleteImageFromCloudinary(uploaded.publicId);
    } catch {
      cleanedUp = false;
    }

    return {
      ok: true,
      testedAt,
      url: uploaded.url,
      publicId: uploaded.publicId,
      cleanedUp,
      message: cleanedUp
        ? 'Live signed upload succeeded (HTTPS URL verified) and temporary test image was cleaned up.'
        : 'Live signed upload succeeded (HTTPS URL verified). Cleanup of the temporary 1x1 test probe could not be confirmed.',
    };
  } catch (err) {
    if (err instanceof CloudinaryApiError) {
      return {
        ok: false,
        testedAt,
        message: err.message,
        recommendedAction: err.recommendedAction,
        requestId: err.requestId,
      };
    }
    return {
      ok: false,
      testedAt,
      message: err instanceof Error ? err.message : 'Live Cloudinary upload test failed.',
    };
  }
}

export interface CloudinaryResourceItem {
  publicId: string;
  url: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  folder: string;
  createdAt: string;
}

export async function fetchCloudinaryResources(
  folder: CloudinaryFolder | 'all' = 'all',
  maxResults = 48
): Promise<{ cloudName: string; resources: CloudinaryResourceItem[] }> {
  const token = await getAdminBearerToken();
  const params = new URLSearchParams({
    folder,
    maxResults: String(maxResults),
  });
  const res = await fetchWithTimeout(
    `/api/cloudinary/resources?${params.toString()}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
    SIGN_TIMEOUT_MS,
    'Timed out while loading existing Cloudinary images.'
  );

  const data = await parseJsonSafe<
    BackendErrorShape & {
      cloudName?: string;
      resources?: CloudinaryResourceItem[];
    }
  >(res);

  if (!res.ok || !data) {
    throw buildBackendApiError(res, data, '/api/cloudinary/resources');
  }

  return {
    cloudName: data.cloudName || '',
    resources: Array.isArray(data.resources) ? data.resources : [],
  };
}
