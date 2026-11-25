import { auth } from './firebase';

export type CloudinaryFolder = 'products' | 'categories' | 'banners' | 'branding';

export const PRODUCT_IMAGE_ANGLES = [
  'Front View',
  'Back View',
  'Left Side',
  'Right Side',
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
  Left: 'Left Side',
  'Left Side': 'Left Side',
  Right: 'Right Side',
  'Right Side': 'Right Side',
  'Close-Up': 'Close-Up',
  Detail: 'Fabric / Material Detail',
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

export interface CloudinaryStatusResponse {
  configured: boolean;
  cloudValid?: boolean;
  uploadPermitted?: boolean;
  presetFound?: boolean;
  cloudName: string;
  uploadPreset: string;
  folders: Record<CloudinaryFolder, string>;
  diagnosticMessage?: string;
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
      throw new Error(timeoutMessage);
    }
    throw err;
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
    throw new Error('Administrator sign-in is required before uploading or deleting images.');
  }
  return withTimeout(
    user.getIdToken(),
    AUTH_TIMEOUT_MS,
    'Timed out retrieving Firebase admin session token. Refresh the page and sign in again.'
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
    'Timed out while checking Cloudinary server status.'
  );
  const data = await parseJsonSafe<CloudinaryStatusResponse & { error?: string }>(res);
  if (!res.ok || !data) {
    throw new Error(
      data?.error || `Unable to verify Cloudinary backend configuration (HTTP ${res.status}).`
    );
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
        new Error(
          'Network error while uploading directly to Cloudinary. Check internet connection, ad blockers, or firewall rules blocking api.cloudinary.com.'
        )
      );
    };

    xhr.ontimeout = () => {
      finishReject(
        new Error(
          `Upload to Cloudinary timed out after ${Math.round(timeoutMs / 1000)} seconds. Please retry.`
        )
      );
    };

    xhr.onabort = () => {
      finishReject(new Error('Upload to Cloudinary was aborted before completion.'));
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
    throw new Error(
      `"${file.name}": Only standard image files (JPG, PNG, WebP, AVIF, SVG) are permitted.`
    );
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(`"${file.name}": Image file must be smaller than 10 MB.`);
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

  const signData = await parseJsonSafe<{
    cloudName?: string;
    apiKey?: string;
    timestamp?: string;
    signature?: string;
    assetFolder?: string;
    uploadPreset?: string;
    error?: string;
    code?: string;
  }>(signRes);

  if (
    !signRes.ok ||
    !signData ||
    !signData.cloudName ||
    !signData.apiKey ||
    !signData.timestamp ||
    !signData.signature ||
    !signData.assetFolder
  ) {
    if (signRes.status === 404 && !signData?.error) {
      throw new Error(
        'Cloudinary signing endpoint (/api/cloudinary/sign) returned HTTP 404. Ensure the latest Vercel API deployment is live.'
      );
    }
    throw new Error(
      signData?.error ||
        `Failed to obtain a signed Cloudinary upload token from the server (HTTP ${signRes.status}).`
    );
  }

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
    if (cldMessage.toLowerCase().includes('invalid cloud_name')) {
      throw new Error(
        `Cloudinary rejected cloud name "${signData.cloudName}" (${cldMessage}). Verify CLOUDINARY_CLOUD_NAME in server environment variables.`
      );
    }
    if (uploadRes.status === 403 && cldMessage.toLowerCase().includes('missing permissions')) {
      throw new Error(
        `Cloudinary cloud "${signData.cloudName}" denied upload (HTTP 403: ${cldMessage}). Verify API Key permissions in Cloudinary Console.`
      );
    }
    throw new Error(
      `Cloudinary upload failed for "${file.name}" (cloud "${signData.cloudName}", HTTP ${uploadRes.status}): ${cldMessage}`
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
export async function deleteImageFromCloudinary(publicId: string): Promise<boolean> {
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
      body: JSON.stringify({ publicId: cleanId }),
    },
    DELETE_TIMEOUT_MS,
    'Timed out while deleting asset from Cloudinary.'
  );

  const data = await parseJsonSafe<{ deleted?: boolean; error?: string }>(res);
  if (!res.ok) {
    throw new Error(data?.error || `Failed to delete asset from Cloudinary (HTTP ${res.status}).`);
  }
  return Boolean(data?.deleted);
}
