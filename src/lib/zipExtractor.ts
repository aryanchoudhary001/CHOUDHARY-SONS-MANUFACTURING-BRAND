import { Unzip, UnzipInflate } from 'fflate';
import {
  MAX_CLOUDINARY_IMAGE_BYTES,
  MAX_STAGED_IMAGE_BYTES,
  computeContentFingerprint,
  detectImageFormatFromBytes,
  formatFileSize,
  getArchiveFolderLabel,
  hasBlockedExtension,
  isOsMetadataEntry,
  isPdfBytes,
  isSafeArchivePath,
  isZipBytes,
  sanitizeFilename,
} from './imageFileValidation';
import {
  extractImagesFromPdf,
  type ExtractedCandidateImage,
  type PdfExtractionProgress,
} from './pdfExtractor';

export const MAX_ZIP_FILE_BYTES = 50 * 1024 * 1024; // 50 MB archive limit
export const MAX_ZIP_ENTRIES = 300;
export const MAX_SINGLE_PDF_IN_ZIP_BYTES = 30 * 1024 * 1024; // 30 MB
export const MAX_TOTAL_DECOMPRESSED_BYTES = 120 * 1024 * 1024; // 120 MB hard cap
export const MAX_EXTRACTED_ZIP_IMAGES = 40;
export const MAX_NESTED_PDFS = 5;
export const MAX_COMPRESSION_RATIO = 100; // Guard against ZIP bombs on >4MB expanded entries

export interface ZipExtractionProgress {
  stage: 'validating' | 'unpacking' | 'nested-pdf';
  processedEntries: number;
  foundImages: number;
  message: string;
}

export interface ZipSecurityReport {
  blockedTraversalCount: number;
  blockedUnsafeTypeCount: number;
  skippedInvalidBytesCount: number;
  skippedOversizeCount: number;
  skippedDuplicateCount: number;
  nestedPdfsProcessed: number;
  nestedPdfImagesFound: number;
  totalDecompressedBytes: number;
}

export interface ZipRawEntry {
  originalPath: string;
  sanitizedFilename: string;
  folderLabel: string;
  kind: 'image' | 'pdf';
  mime: string;
  bytes: Uint8Array;
  fingerprint: string;
}

export interface ZipUnpackResult {
  entries: ZipRawEntry[];
  security: ZipSecurityReport;
  warnings: string[];
}

export interface ZipExtractionResult {
  images: ExtractedCandidateImage[];
  security: ZipSecurityReport;
  warnings: string[];
}

/**
 * Re-encodes an extracted image that exceeds Cloudinary's 10 MB cap (e.g. a 12 MB uncompressed PNG)
 * down to a clean high-quality JPEG under 10 MB in the browser.
 */
async function fitImageWithinCloudinaryLimit(
  bytes: Uint8Array,
  mime: string,
  filename: string
): Promise<{ file: File; bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined') {
    const file = new File([new Uint8Array(bytes)], filename, { type: mime, lastModified: Date.now() });
    return { file, bytes, width: 0, height: 0 };
  }

  const blob = new Blob([new Uint8Array(bytes)], { type: mime });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const dimensions = await new Promise<{ width: number; height: number; img: HTMLImageElement }>(
      (resolve, reject) => {
        const img = new Image();
        img.onload = () =>
          resolve({
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            img,
          });
        img.onerror = () => reject(new Error('Image decoding failed'));
        img.src = objectUrl;
      }
    );

    if (dimensions.width <= 0 || dimensions.height <= 0) {
      return null;
    }

    // Preserve exact original bytes untouched whenever already <= 10 MB
    if (bytes.byteLength <= MAX_CLOUDINARY_IMAGE_BYTES) {
      const file = new File([new Uint8Array(bytes)], filename, {
        type: mime,
        lastModified: Date.now(),
      });
      return { file, bytes, width: dimensions.width, height: dimensions.height };
    }

    // Quality-preserving re-encode if an extracted file sits between 10 MB and 15 MB
    const canvas = document.createElement('canvas');
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(dimensions.img, 0, 0);

    for (const q of [0.91, 0.84, 0.76]) {
      const outBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), 'image/jpeg', q)
      );
      if (outBlob && outBlob.size <= MAX_CLOUDINARY_IMAGE_BYTES) {
        const outBytes = new Uint8Array(await outBlob.arrayBuffer());
        const jpgName = sanitizeFilename(filename, 'jpg');
        const file = new File([outBytes], jpgName, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
        return {
          file,
          bytes: outBytes,
          width: dimensions.width,
          height: dimensions.height,
        };
      }
    }

    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Streaming, security-hardened ZIP unpacker (runs in both browser and Node tests).
 *
 * Enforces:
 * - ZIP magic-byte header validation
 * - Path traversal rejection (.., absolute paths, drive letters, control chars)
 * - Script/HTML/executable blocklist before decompression
 * - Per-entry size cap, cumulative extraction cap, and ZIP-bomb compression ratio guard
 * - Magic-byte content verification on every decompressed payload (never trusts extensions)
 */
export async function securelyUnpackZipArchive(
  zipBytes: Uint8Array,
  options: {
    filename?: string;
    allowNestedPdfs?: boolean;
    existingFingerprints?: Set<string>;
    onProgress?: (progress: ZipExtractionProgress) => void;
  } = {}
): Promise<ZipUnpackResult> {
  const archiveName = options.filename || 'archive.zip';
  const allowNestedPdfs = options.allowNestedPdfs ?? true;

  if (!zipBytes || zipBytes.byteLength === 0) {
    throw new Error(`"${archiveName}" is empty.`);
  }
  if (zipBytes.byteLength > MAX_ZIP_FILE_BYTES) {
    throw new Error(
      `"${archiveName}" exceeds the ${MAX_ZIP_FILE_BYTES / (1024 * 1024)} MB ZIP archive limit (${formatFileSize(zipBytes.byteLength)}).`
    );
  }
  if (!isZipBytes(zipBytes)) {
    throw new Error(`"${archiveName}" is not a valid ZIP archive (invalid binary signature).`);
  }

  const security: ZipSecurityReport = {
    blockedTraversalCount: 0,
    blockedUnsafeTypeCount: 0,
    skippedInvalidBytesCount: 0,
    skippedOversizeCount: 0,
    skippedDuplicateCount: 0,
    nestedPdfsProcessed: 0,
    nestedPdfImagesFound: 0,
    totalDecompressedBytes: 0,
  };

  const warnings: string[] = [];
  const rawCollected: Array<{ path: string; bytes: Uint8Array; isPdfHint: boolean }> = [];

  let entryCount = 0;
  let totalDecompressed = 0;
  let fatalSecurityError: Error | null = null;
  let entryCapReached = false;

  const unzipper = new Unzip((file) => {
    if (fatalSecurityError) return;

    const rawPath = file.name || '';
    if (!rawPath || rawPath.endsWith('/')) return;

    // 1. Strict path traversal guard before reading any bytes
    if (!isSafeArchivePath(rawPath)) {
      security.blockedTraversalCount++;
      return;
    }

    // 2. Skip macOS / Windows OS metadata junk
    if (isOsMetadataEntry(rawPath)) {
      return;
    }

    entryCount++;
    if (entryCount > MAX_ZIP_ENTRIES) {
      if (!entryCapReached) {
        entryCapReached = true;
        warnings.push(
          `Archive contains more than ${MAX_ZIP_ENTRIES} entries. Only the first ${MAX_ZIP_ENTRIES} entries were inspected.`
        );
      }
      return;
    }

    // 3. Reject scripts, HTML, SVG, executables before decompression
    if (hasBlockedExtension(rawPath)) {
      security.blockedUnsafeTypeCount++;
      return;
    }

    const lowerPath = rawPath.toLowerCase();
    const isPdfExt = lowerPath.endsWith('.pdf');
    const isAllowedExt =
      lowerPath.endsWith('.jpg') ||
      lowerPath.endsWith('.jpeg') ||
      lowerPath.endsWith('.png') ||
      lowerPath.endsWith('.webp') ||
      lowerPath.endsWith('.avif') ||
      (allowNestedPdfs && isPdfExt);

    if (!isAllowedExt) {
      security.blockedUnsafeTypeCount++;
      return;
    }

    const maxEntryLimit = isPdfExt ? MAX_SINGLE_PDF_IN_ZIP_BYTES : MAX_STAGED_IMAGE_BYTES;

    // 4. Pre-decompression metadata bomb/size check (when header provides sizes)
    if (typeof file.originalSize === 'number' && file.originalSize > maxEntryLimit) {
      security.skippedOversizeCount++;
      return;
    }
    if (
      typeof file.originalSize === 'number' &&
      typeof file.size === 'number' &&
      file.size > 0 &&
      file.originalSize > 4 * 1024 * 1024 &&
      file.originalSize / file.size > MAX_COMPRESSION_RATIO
    ) {
      fatalSecurityError = new Error(
        `Rejected "${archiveName}": suspicious compression ratio detected (possible ZIP bomb).`
      );
      return;
    }

    // 5. Stream-decompress with hard real-time byte counting (defeats spoofed ZIP headers)
    const chunks: Uint8Array[] = [];
    let entryBytes = 0;
    let entryAborted = false;

    file.ondata = (err, chunk, final) => {
      if (fatalSecurityError || entryAborted) return;
      if (err) {
        fatalSecurityError = new Error(
          `Corrupted or unsupported ZIP archive "${archiveName}": ${err.message}`
        );
        return;
      }

      if (chunk && chunk.length > 0) {
        entryBytes += chunk.length;
        totalDecompressed += chunk.length;

        if (entryBytes > maxEntryLimit) {
          entryAborted = true;
          security.skippedOversizeCount++;
          chunks.length = 0;
          file.terminate();
          return;
        }

        if (totalDecompressed > MAX_TOTAL_DECOMPRESSED_BYTES) {
          fatalSecurityError = new Error(
            `Rejected "${archiveName}": extracted data exceeded the ${MAX_TOTAL_DECOMPRESSED_BYTES / (1024 * 1024)} MB security limit (possible ZIP bomb).`
          );
          chunks.length = 0;
          file.terminate();
          return;
        }

        if (
          typeof file.size === 'number' &&
          file.size > 0 &&
          entryBytes > 4 * 1024 * 1024 &&
          entryBytes / file.size > MAX_COMPRESSION_RATIO
        ) {
          fatalSecurityError = new Error(
            `Rejected "${archiveName}": extreme expansion ratio detected during extraction (possible ZIP bomb).`
          );
          chunks.length = 0;
          file.terminate();
          return;
        }

        chunks.push(chunk);
      }

      if (final && !entryAborted && !fatalSecurityError) {
        const merged = new Uint8Array(entryBytes);
        let offset = 0;
        for (const c of chunks) {
          merged.set(c, offset);
          offset += c.length;
        }
        chunks.length = 0;
        rawCollected.push({
          path: rawPath,
          bytes: merged,
          isPdfHint: isPdfExt,
        });
      }
    };

    file.start();
  });

  unzipper.register(UnzipInflate);

  try {
    unzipper.push(zipBytes, true);
  } catch (err) {
    if (fatalSecurityError) throw fatalSecurityError;
    const msg = err instanceof Error ? err.message : 'Invalid or corrupted ZIP archive.';
    throw new Error(`Could not extract "${archiveName}": ${msg}`);
  }

  if (fatalSecurityError) {
    throw fatalSecurityError;
  }

  security.totalDecompressedBytes = totalDecompressed;

  // 6. Validate actual magic bytes for every extracted entry (never trust file extensions)
  const fingerprints = new Set<string>(options.existingFingerprints || []);
  const entries: ZipRawEntry[] = [];
  let pdfCount = 0;
  let imageCount = 0;

  for (let i = 0; i < rawCollected.length; i++) {
    const item = rawCollected[i];
    options.onProgress?.({
      stage: 'unpacking',
      processedEntries: i + 1,
      foundImages: imageCount,
      message: `Verifying file ${i + 1} of ${rawCollected.length} from "${archiveName}"...`,
    });

    const detectedImg = detectImageFormatFromBytes(item.bytes);
    if (detectedImg) {
      if (imageCount >= MAX_EXTRACTED_ZIP_IMAGES) {
        continue;
      }
      const fp = await computeContentFingerprint(item.bytes);
      if (fingerprints.has(fp)) {
        security.skippedDuplicateCount++;
        continue;
      }
      fingerprints.add(fp);
      imageCount++;
      entries.push({
        originalPath: item.path,
        sanitizedFilename: sanitizeFilename(item.path, detectedImg.extension),
        folderLabel: getArchiveFolderLabel(item.path),
        kind: 'image',
        mime: detectedImg.mime,
        bytes: item.bytes,
        fingerprint: fp,
      });
      continue;
    }

    if (allowNestedPdfs && item.isPdfHint && isPdfBytes(item.bytes)) {
      if (pdfCount >= MAX_NESTED_PDFS) {
        warnings.push(`Processed first ${MAX_NESTED_PDFS} PDFs inside ZIP; extra PDFs were skipped.`);
        continue;
      }
      pdfCount++;
      const fp = await computeContentFingerprint(item.bytes);
      entries.push({
        originalPath: item.path,
        sanitizedFilename: sanitizeFilename(item.path, 'pdf'),
        folderLabel: getArchiveFolderLabel(item.path),
        kind: 'pdf',
        mime: 'application/pdf',
        bytes: item.bytes,
        fingerprint: fp,
      });
      continue;
    }

    // Spoofed extension or non-image binary payload
    security.skippedInvalidBytesCount++;
  }

  if (security.blockedTraversalCount > 0) {
    warnings.push(
      `Blocked ${security.blockedTraversalCount} archive entry path(s) attempting directory traversal.`
    );
  }
  if (security.skippedInvalidBytesCount > 0) {
    warnings.push(
      `Skipped ${security.skippedInvalidBytesCount} file(s) whose binary signature did not match a valid image or PDF.`
    );
  }

  return { entries, security, warnings };
}

/**
 * Full browser-ready ZIP extraction workflow: securely unpacks supported images
 * (including inside nested folders) and optionally runs nested PDFs through the
 * PDF embedded-image extraction pipeline.
 */
export async function extractImagesFromZip(
  file: File,
  options: {
    processNestedPdfs?: boolean;
    existingFingerprints?: Set<string>;
    onProgress?: (progress: ZipExtractionProgress) => void;
  } = {}
): Promise<ZipExtractionResult> {
  const processNestedPdfs = options.processNestedPdfs ?? true;

  options.onProgress?.({
    stage: 'validating',
    processedEntries: 0,
    foundImages: 0,
    message: `Validating ZIP archive "${file.name}"...`,
  });

  if (file.size > MAX_ZIP_FILE_BYTES) {
    throw new Error(
      `"${file.name}" exceeds the ${MAX_ZIP_FILE_BYTES / (1024 * 1024)} MB ZIP upload limit (${formatFileSize(file.size)}).`
    );
  }

  const zipBytes = new Uint8Array(await file.arrayBuffer());
  const fingerprints = new Set<string>(options.existingFingerprints || []);

  const unpacked = await securelyUnpackZipArchive(zipBytes, {
    filename: file.name,
    allowNestedPdfs: processNestedPdfs,
    existingFingerprints: fingerprints,
    onProgress: options.onProgress,
  });

  const images: ExtractedCandidateImage[] = [];
  const warnings = [...unpacked.warnings];
  const security = { ...unpacked.security };

  // Build previewable image candidates from verified image entries
  for (let i = 0; i < unpacked.entries.length; i++) {
    const entry = unpacked.entries[i];
    if (entry.kind !== 'image') continue;
    if (images.length >= MAX_EXTRACTED_ZIP_IMAGES) break;

    const fitted = await fitImageWithinCloudinaryLimit(
      entry.bytes,
      entry.mime,
      entry.sanitizedFilename
    );
    if (!fitted) {
      security.skippedInvalidBytesCount++;
      continue;
    }

    fingerprints.add(entry.fingerprint);
    const previewUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(fitted.file)
        : '';

    images.push({
      id: `zip-img-${i}-${entry.fingerprint.slice(0, 8)}-${Date.now()}`,
      file: fitted.file,
      previewUrl,
      filename: fitted.file.name,
      sourceType: 'zip-image',
      sourceDetail: entry.folderLabel ? `ZIP · ${entry.folderLabel}/` : 'ZIP Archive',
      width: fitted.width,
      height: fitted.height,
      sizeBytes: fitted.file.size,
      fingerprint: entry.fingerprint,
    });
  }

  // Optionally process nested PDFs through the exact same PDF extraction workflow
  if (processNestedPdfs) {
    const pdfEntries = unpacked.entries.filter((e) => e.kind === 'pdf');
    for (let i = 0; i < pdfEntries.length; i++) {
      if (images.length >= MAX_EXTRACTED_ZIP_IMAGES) break;
      const pdfEntry = pdfEntries[i];
      security.nestedPdfsProcessed++;

      try {
        const pdfRes = await extractImagesFromPdf(
          { name: pdfEntry.sanitizedFilename, bytes: pdfEntry.bytes },
          {
            sourceType: 'zip-pdf',
            existingFingerprints: fingerprints,
            onProgress: (p: PdfExtractionProgress) => {
              options.onProgress?.({
                stage: 'nested-pdf',
                processedEntries: i + 1,
                foundImages: images.length + p.foundCount,
                message: `ZIP PDF (${pdfEntry.sanitizedFilename}): ${p.message}`,
              });
            },
          }
        );

        for (const img of pdfRes.images) {
          if (images.length >= MAX_EXTRACTED_ZIP_IMAGES) {
            if (img.previewUrl) URL.revokeObjectURL(img.previewUrl);
            continue;
          }
          fingerprints.add(img.fingerprint);
          images.push(img);
          security.nestedPdfImagesFound++;
        }

        if (pdfRes.warnings.length > 0) {
          warnings.push(...pdfRes.warnings.map((w) => `${pdfEntry.sanitizedFilename}: ${w}`));
        }
      } catch (pdfErr) {
        warnings.push(
          `Skipped PDF "${pdfEntry.sanitizedFilename}" inside ZIP: ${
            pdfErr instanceof Error ? pdfErr.message : 'Unable to parse PDF.'
          }`
        );
      }
    }
  }

  return { images, security, warnings };
}
