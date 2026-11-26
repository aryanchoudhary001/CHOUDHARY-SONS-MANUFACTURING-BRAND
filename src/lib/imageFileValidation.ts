/**
 * Binary magic-byte validation, safe archive path checks, and content fingerprinting
 * for product image uploads, PDF catalogues, and ZIP archives.
 */

export type ValidatedImageMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/avif';

export interface DetectedImageSignature {
  mime: ValidatedImageMime;
  extension: 'jpg' | 'png' | 'webp' | 'avif';
}

export const MAX_CLOUDINARY_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB (matches cloudinary.ts)
export const MAX_STAGED_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB before optional quality-preserving fit
export const MAX_GALLERY_IMAGES = 10;

const BLOCKED_EXTENSIONS = new Set([
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'html',
  'htm',
  'xhtml',
  'svg',
  'svgz',
  'xml',
  'exe',
  'dll',
  'so',
  'dylib',
  'sh',
  'bash',
  'zsh',
  'bat',
  'cmd',
  'ps1',
  'vbs',
  'wsf',
  'php',
  'phtml',
  'py',
  'rb',
  'pl',
  'jar',
  'war',
  'class',
  'msi',
  'scr',
  'com',
  'app',
  'dmg',
  'pkg',
  'apk',
  'ipa',
  'lnk',
  'url',
  'hta',
  'reg',
  'inf',
]);

/**
 * Inspects actual binary file headers (magic bytes) rather than trusting file extensions.
 * Supports JPEG, PNG, WEBP, and AVIF. Rejects HTML, scripts, SVG, executables, and unknown formats.
 */
export function detectImageFormatFromBytes(bytes: Uint8Array): DetectedImageSignature | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mime: 'image/png', extension: 'png' };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { mime: 'image/webp', extension: 'webp' };
  }

  // AVIF (ISO Base Media File Format): bytes 4..7 == "ftyp" and brand contains avif/avis/mif1
  if (
    bytes.length >= 16 &&
    bytes[4] === 0x66 && // f
    bytes[5] === 0x74 && // t
    bytes[6] === 0x79 && // y
    bytes[7] === 0x70 // p
  ) {
    const headerSlice = bytes.subarray(8, Math.min(bytes.length, 32));
    let ascii = '';
    for (let i = 0; i < headerSlice.length; i++) {
      ascii += String.fromCharCode(headerSlice[i]);
    }
    if (
      ascii.includes('avif') ||
      ascii.includes('avis') ||
      (ascii.includes('mif1') && ascii.includes('miaf'))
    ) {
      return { mime: 'image/avif', extension: 'avif' };
    }
  }

  return null;
}

/**
 * Checks whether binary content starts with a valid PDF header ("%PDF-") within the first 1024 bytes.
 */
export function isPdfBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 5) return false;
  const searchLen = Math.min(bytes.length, 1024);
  for (let i = 0; i <= searchLen - 5; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether binary content starts with a ZIP local file header or empty archive EOCD signature.
 */
export function isZipBytes(bytes: Uint8Array): boolean {
  if (!bytes || bytes.length < 4) return false;
  // PK\x03\x04 (local file header), PK\x05\x06 (empty archive), PK\x07\x08 (spanned)
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08))
  );
}

/**
 * Returns true if the filename has a dangerous/executable/script extension that must never be extracted.
 */
export function hasBlockedExtension(filename: string): boolean {
  const clean = filename.trim().toLowerCase();
  const base = clean.split(/[\\/]/).pop() || '';
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return false;
  const ext = base.slice(dotIdx + 1);
  return BLOCKED_EXTENSIONS.has(ext);
}

/**
 * Validates archive entry paths strictly against path traversal, absolute roots,
 * Windows drive letters, null bytes, and control characters.
 */
export function isSafeArchivePath(rawPath: string): boolean {
  if (!rawPath || typeof rawPath !== 'string') return false;
  if (rawPath.length > 512) return false;
  if (/[\x00-\x1f\x7f]/.test(rawPath)) return false;
  // Block absolute Unix/Windows paths & drive letters (e.g. C:\, /etc/passwd, \\server\share)
  if (rawPath.startsWith('/') || rawPath.startsWith('\\')) return false;
  if (/^[a-zA-Z]:/.test(rawPath)) return false;

  const normalized = rawPath.replace(/\\/g, '/');
  const segments = normalized.split('/');
  for (const seg of segments) {
    if (seg === '..') return false;
  }
  return true;
}

/**
 * Identifies OS junk metadata entries inside ZIP archives (macOS __MACOSX, AppleDouble ._* files, Thumbs.db).
 */
export function isOsMetadataEntry(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, '/');
  const segments = normalized.split('/').filter(Boolean);
  if (segments.length === 0) return true;
  if (segments.some((s) => s === '__MACOSX')) return true;
  const base = segments[segments.length - 1];
  if (base.startsWith('._') || base === '.DS_Store' || base.toLowerCase() === 'thumbs.db') {
    return true;
  }
  return false;
}

/**
 * Produces a clean, safe filename preserving human-readable words while stripping unsafe characters.
 */
export function sanitizeFilename(rawName: string, fallbackExt: string): string {
  const normalized = rawName.replace(/\\/g, '/');
  const base = (normalized.split('/').pop() || 'product-image').trim();
  const dotIdx = base.lastIndexOf('.');
  const rawStem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
  const safeStem = rawStem
    .replace(/[^a-zA-Z0-9._\-\s]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.\-_]+|[.\-_]+$/g, '')
    .slice(0, 80);
  const ext = fallbackExt.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  return `${safeStem || 'product-image'}.${ext}`;
}

/**
 * Extracts a safe relative folder display label from an archive entry path.
 */
export function getArchiveFolderLabel(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length <= 1) return '';
  return parts
    .slice(0, -1)
    .map((p) => p.replace(/[^a-zA-Z0-9._\-\s]/g, '').trim())
    .filter(Boolean)
    .join('/')
    .slice(0, 60);
}

/**
 * Validates a user-selected image File by reading its actual binary header bytes.
 */
export async function validateImageFile(
  file: File,
  maxBytes: number = MAX_CLOUDINARY_IMAGE_BYTES
): Promise<{
  valid: boolean;
  detected?: DetectedImageSignature;
  error?: string;
}> {
  if (!file || file.size === 0) {
    return { valid: false, error: `"${file?.name || 'File'}": File is empty.` };
  }
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    return {
      valid: false,
      error: `"${file.name}": File exceeds the ${mb} MB limit (${formatFileSize(file.size)}).`,
    };
  }
  if (hasBlockedExtension(file.name)) {
    return {
      valid: false,
      error: `"${file.name}": File type is not permitted for product photography.`,
    };
  }

  try {
    const headerBuf = await file.slice(0, 64).arrayBuffer();
    const detected = detectImageFormatFromBytes(new Uint8Array(headerBuf));
    if (!detected) {
      return {
        valid: false,
        error: `"${file.name}": Not a valid JPG, PNG, WEBP, or AVIF image (file header verification failed).`,
      };
    }
    return { valid: true, detected };
  } catch {
    return { valid: false, error: `"${file.name}": Could not read image bytes.` };
  }
}

export const MAX_CUSTOMER_LOGO_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates customer logo uploads (PNG, JPG/JPEG, WEBP via magic-byte header, plus SVG with strict XSS sanitization).
 */
export async function validateCustomerLogoFile(
  file: File,
  maxBytes: number = MAX_CUSTOMER_LOGO_BYTES
): Promise<{
  valid: boolean;
  mime?: string;
  extension?: string;
  error?: string;
}> {
  if (!file || file.size === 0) {
    return { valid: false, error: 'Selected logo file is empty.' };
  }
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `Logo exceeds the 5 MB upload limit (${formatFileSize(file.size)}).`,
    };
  }

  const lowerName = (file.name || '').trim().toLowerCase();
  const isSvgCandidate = file.type === 'image/svg+xml' || lowerName.endsWith('.svg');

  if (isSvgCandidate) {
    try {
      const svgText = await file.text();
      const trimmed = svgText.trim();
      const hasSvgRoot = /^<(?:xml|\?xml|!doctype|<svg|svg)/i.test(trimmed) && /<svg[\s>]/i.test(trimmed);
      if (!hasSvgRoot) {
        return { valid: false, error: 'SVG file does not contain a valid <svg> root element.' };
      }
      const forbiddenSvgPatterns = [
        /<script[\s>]/i,
        /<foreignObject[\s>]/i,
        /<iframe[\s>]/i,
        /<object[\s>]/i,
        /<embed[\s>]/i,
        /\son[a-z]+\s*=/i,
        /javascript:/i,
        /data:text\/html/i,
      ];
      if (forbiddenSvgPatterns.some((re) => re.test(trimmed))) {
        return {
          valid: false,
          error: 'This SVG contains active scripts or event handlers and cannot be uploaded for security reasons.',
        };
      }
      return { valid: true, mime: 'image/svg+xml', extension: 'svg' };
    } catch {
      return { valid: false, error: 'Unable to read SVG file contents.' };
    }
  }

  if (hasBlockedExtension(file.name)) {
    return { valid: false, error: 'This file format is not supported for company logos.' };
  }

  try {
    const headerBuf = await file.slice(0, 64).arrayBuffer();
    const detected = detectImageFormatFromBytes(new Uint8Array(headerBuf));
    if (!detected || (detected.extension !== 'png' && detected.extension !== 'jpg' && detected.extension !== 'webp')) {
      return {
        valid: false,
        error: 'Logo must be a valid PNG, JPG, WEBP, or clean SVG file.',
      };
    }
    return { valid: true, mime: detected.mime, extension: detected.extension };
  } catch {
    return { valid: false, error: 'Could not verify logo image bytes.' };
  }
}

/**
 * Computes a deterministic content fingerprint for deduplicating images without relying on filenames.
 */
export async function computeContentFingerprint(bytes: Uint8Array): Promise<string> {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer);
      const hashBytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < 16; i++) {
        hex += hashBytes[i].toString(16).padStart(2, '0');
      }
      return `${bytes.length}:${hex}`;
    }
  } catch {
    // Fallback below
  }

  // Deterministic 64-bit FNV-1a style fallback
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  const step = Math.max(1, Math.floor(bytes.length / 4096));
  for (let i = 0; i < bytes.length; i += step) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
    h2 = Math.imul(h2 ^ bytes[bytes.length - 1 - i], 0x85ebca6b);
  }
  return `${bytes.length}:${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
