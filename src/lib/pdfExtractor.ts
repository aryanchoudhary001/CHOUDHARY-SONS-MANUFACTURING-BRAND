import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  MAX_CLOUDINARY_IMAGE_BYTES,
  computeContentFingerprint,
  formatFileSize,
  isPdfBytes,
  sanitizeFilename,
} from './imageFileValidation';

// Configure local Vite-bundled PDF.js worker in browser environments (zero external CDN dependency)
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export const MAX_PDF_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_PDF_PAGES = 30;
export const MIN_EXTRACTED_IMAGE_DIM = 110; // Skip tiny icons, checkboxes, bullets
export const MAX_EXTRACTED_ASPECT_RATIO = 5.5; // Skip thin decorative lines / rules
export const MAX_EXTRACTED_PDF_IMAGES = 40;

export interface ExtractedCandidateImage {
  id: string;
  file: File;
  previewUrl: string;
  filename: string;
  sourceType: 'direct' | 'pdf-embedded' | 'pdf-rendered' | 'zip-image' | 'zip-pdf';
  sourceDetail: string;
  width: number;
  height: number;
  sizeBytes: number;
  fingerprint: string;
}

export interface PdfPageSummary {
  pageNumber: number;
  embeddedImageCount: number;
  textCharCount: number;
  likelyTextOnly: boolean;
  canRenderAsFallback: boolean;
}

export interface PdfExtractionProgress {
  stage: 'validating' | 'scanning' | 'extracting' | 'rendering';
  currentPage: number;
  totalPages: number;
  foundCount: number;
  message: string;
}

export interface PdfExtractionResult {
  images: ExtractedCandidateImage[];
  pages: PdfPageSummary[];
  totalPages: number;
  processedPages: number;
  truncatedPages: boolean;
  skippedSmallCount: number;
  skippedDuplicateCount: number;
  skippedTextPages: number;
  warnings: string[];
}

interface PdfDecodedImage {
  width: number;
  height: number;
  data?: Uint8ClampedArray | Uint8Array;
  bitmap?: ImageBitmap;
  kind?: number; // 1 = GRAYSCALE_1BPP, 2 = RGB_24BPP, 3 = RGBA_32BPP
}

function getOps(): Record<string, number> {
  return (pdfjsLib.OPS || {}) as unknown as Record<string, number>;
}

/**
 * Waits safely for a PDF.js object store entry to resolve (supports both page.objs and page.commonObjs).
 */
function resolvePdfObject(
  store: { has?: (id: string) => boolean; get: (id: string, cb?: (val: unknown) => void) => unknown },
  objId: string,
  timeoutMs = 3500
): Promise<PdfDecodedImage | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: PdfDecodedImage | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const timer = setTimeout(() => finish(null), timeoutMs);

    try {
      store.get(objId, (val: unknown) => {
        clearTimeout(timer);
        if (val && typeof val === 'object') {
          finish(val as PdfDecodedImage);
        } else {
          finish(null);
        }
      });
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
}

/**
 * Converts a PDF.js decoded image (GRAYSCALE_1BPP, RGB_24BPP, RGBA_32BPP) into RGBA Uint8ClampedArray.
 */
export function convertPdfImageToRgba(img: PdfDecodedImage): {
  rgba: Uint8ClampedArray;
  hasTransparency: boolean;
} | null {
  const { width, height, data, kind } = img;
  if (!data || width <= 0 || height <= 0) return null;

  const pixelCount = width * height;
  const rgba = new Uint8ClampedArray(pixelCount * 4);
  let hasTransparency = false;

  // Kind 3 = RGBA_32BPP (4 bytes per pixel)
  if (kind === 3 || data.length === pixelCount * 4) {
    rgba.set(data.subarray(0, pixelCount * 4));
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 250) {
        hasTransparency = true;
        break;
      }
    }
    return { rgba, hasTransparency };
  }

  // Kind 2 = RGB_24BPP (3 bytes per pixel)
  if (kind === 2 || data.length === pixelCount * 3) {
    for (let i = 0, j = 0; i < pixelCount; i++, j += 3) {
      const o = i * 4;
      rgba[o] = data[j];
      rgba[o + 1] = data[j + 1];
      rgba[o + 2] = data[j + 2];
      rgba[o + 3] = 255;
    }
    return { rgba, hasTransparency: false };
  }

  // Kind 1 = GRAYSCALE_1BPP (1 bit per pixel, packed MSB first, row-padded)
  if (kind === 1) {
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const byteIdx = y * rowBytes + (x >> 3);
        const bit = (data[byteIdx] >> (7 - (x & 7))) & 1;
        const val = bit ? 255 : 0;
        const o = (y * width + x) * 4;
        rgba[o] = val;
        rgba[o + 1] = val;
        rgba[o + 2] = val;
        rgba[o + 3] = 255;
      }
    }
    return { rgba, hasTransparency: false };
  }

  // 8-bit grayscale fallback (1 byte per pixel)
  if (data.length === pixelCount) {
    for (let i = 0; i < pixelCount; i++) {
      const val = data[i];
      const o = i * 4;
      rgba[o] = val;
      rgba[o + 1] = val;
      rgba[o + 2] = val;
      rgba[o + 3] = 255;
    }
    return { rgba, hasTransparency: false };
  }

  return null;
}

/**
 * Checks whether an RGBA image is just a solid single-colour decorative rectangle / mask.
 */
function isNearlySolidColor(rgba: Uint8ClampedArray, width: number, height: number): boolean {
  const stepX = Math.max(1, Math.floor(width / 16));
  const stepY = Math.max(1, Math.floor(height / 16));
  let firstR = -1;
  let firstG = -1;
  let firstB = -1;
  let variedSamples = 0;
  let totalSamples = 0;

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const o = (y * width + x) * 4;
      if (rgba[o + 3] < 20) continue;
      totalSamples++;
      if (firstR === -1) {
        firstR = rgba[o];
        firstG = rgba[o + 1];
        firstB = rgba[o + 2];
      } else {
        const diff =
          Math.abs(rgba[o] - firstR) +
          Math.abs(rgba[o + 1] - firstG) +
          Math.abs(rgba[o + 2] - firstB);
        if (diff > 24) variedSamples++;
      }
    }
  }
  return totalSamples === 0 || variedSamples / totalSamples < 0.03;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Encodes an HTMLCanvasElement into a high-quality File respecting Cloudinary's 10 MB limit.
 */
async function encodeCanvasToFile(
  canvas: HTMLCanvasElement,
  baseFilename: string,
  preferPng: boolean
): Promise<{ file: File; bytes: Uint8Array } | null> {
  let blob: Blob | null = null;
  let ext: 'png' | 'jpg' = preferPng ? 'png' : 'jpg';

  if (preferPng) {
    blob = await canvasToBlob(canvas, 'image/png');
    if (blob && blob.size > MAX_CLOUDINARY_IMAGE_BYTES) {
      // Re-encode with white studio background if PNG exceeds 10 MB Cloudinary cap
      const flatCanvas = document.createElement('canvas');
      flatCanvas.width = canvas.width;
      flatCanvas.height = canvas.height;
      const flatCtx = flatCanvas.getContext('2d');
      if (flatCtx) {
        flatCtx.fillStyle = '#FFFFFF';
        flatCtx.fillRect(0, 0, flatCanvas.width, flatCanvas.height);
        flatCtx.drawImage(canvas, 0, 0);
        blob = await canvasToBlob(flatCanvas, 'image/jpeg', 0.92);
        ext = 'jpg';
      }
    }
  } else {
    for (const q of [0.93, 0.86, 0.78]) {
      blob = await canvasToBlob(canvas, 'image/jpeg', q);
      if (blob && blob.size <= MAX_CLOUDINARY_IMAGE_BYTES) break;
    }
  }

  if (!blob || blob.size === 0 || blob.size > MAX_CLOUDINARY_IMAGE_BYTES) {
    return null;
  }

  const safeName = sanitizeFilename(baseFilename, ext);
  const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const file = new File([bytes], safeName, { type: mime, lastModified: Date.now() });
  return { file, bytes };
}

/**
 * Renders a decoded PDF.js image object at its exact native resolution into a File.
 */
async function decodedPdfImageToFile(
  img: PdfDecodedImage,
  baseFilename: string
): Promise<{ file: File; bytes: Uint8Array; width: number; height: number } | null> {
  if (typeof document === 'undefined') return null;

  const width = img.bitmap ? img.bitmap.width : img.width;
  const height = img.bitmap ? img.bitmap.height : img.height;
  if (!width || !height) return null;

  if (width < MIN_EXTRACTED_IMAGE_DIM || height < MIN_EXTRACTED_IMAGE_DIM) {
    return null;
  }
  const ratio = Math.max(width / height, height / width);
  if (ratio > MAX_EXTRACTED_ASPECT_RATIO) {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let hasTransparency = false;

  if (img.bitmap) {
    ctx.drawImage(img.bitmap, 0, 0, width, height);
    const sampleData = ctx.getImageData(0, 0, width, height).data;
    if (isNearlySolidColor(sampleData, width, height)) {
      return null;
    }
    for (let i = 3; i < sampleData.length; i += 16) {
      if (sampleData[i] < 250) {
        hasTransparency = true;
        break;
      }
    }
  } else {
    const converted = convertPdfImageToRgba(img);
    if (!converted) return null;
    if (isNearlySolidColor(converted.rgba, width, height)) {
      return null;
    }
    hasTransparency = converted.hasTransparency;
    const clamped = new Uint8ClampedArray(converted.rgba.length);
    clamped.set(converted.rgba);
    const imageData = new ImageData(clamped, width, height);
    ctx.putImageData(imageData, 0, 0);
  }

  const encoded = await encodeCanvasToFile(canvas, baseFilename, hasTransparency);
  if (!encoded) return null;
  return { ...encoded, width, height };
}

/**
 * Inspects a PDF buffer and returns raw embedded image descriptors per page (runs in both browser and Node tests).
 */
export async function inspectPdfEmbeddedImages(
  pdfBytes: Uint8Array,
  options: { maxPages?: number } = {}
): Promise<{
  totalPages: number;
  processedPages: number;
  pages: Array<{
    pageNumber: number;
    textCharCount: number;
    embeddedImages: Array<{
      objId: string;
      width: number;
      height: number;
      dataLength: number;
      kind?: number;
      hasBitmap: boolean;
    }>;
  }>;
}> {
  if (!isPdfBytes(pdfBytes)) {
    throw new Error('Invalid PDF file: missing %PDF header signature.');
  }
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    useWorkerFetch: false,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const maxPages = Math.min(pdfDoc.numPages, options.maxPages ?? MAX_PDF_PAGES);
  const ops = getOps();
  const pageResults: Array<{
    pageNumber: number;
    textCharCount: number;
    embeddedImages: Array<{
      objId: string;
      width: number;
      height: number;
      dataLength: number;
      kind?: number;
      hasBitmap: boolean;
    }>;
  }> = [];

  try {
    for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum);
      try {
        const [opList, textContent] = await Promise.all([
          page.getOperatorList(),
          page.getTextContent().catch(() => ({ items: [] })),
        ]);

        const textCharCount = (textContent.items as Array<{ str?: string }>).reduce(
          (sum, item) => sum + (item.str ? item.str.trim().length : 0),
          0
        );

        const seenOnPage = new Set<string>();
        const embeddedImages: Array<{
          objId: string;
          width: number;
          height: number;
          dataLength: number;
          kind?: number;
          hasBitmap: boolean;
        }> = [];

        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i];
          const args = opList.argsArray[i];

          if (
            fn === ops.paintImageXObject ||
            fn === ops.paintImageXObjectRepeat ||
            fn === ops.paintJpegXObject
          ) {
            const objId = typeof args?.[0] === 'string' ? args[0] : '';
            if (!objId || seenOnPage.has(objId)) continue;
            seenOnPage.add(objId);

            const store = objId.startsWith('g_') ? page.commonObjs : page.objs;
            const decoded = await resolvePdfObject(
              store as unknown as { get: (id: string, cb?: (v: unknown) => void) => unknown },
              objId
            );
            if (decoded) {
              const w = decoded.bitmap ? decoded.bitmap.width : decoded.width;
              const h = decoded.bitmap ? decoded.bitmap.height : decoded.height;
              embeddedImages.push({
                objId,
                width: w || 0,
                height: h || 0,
                dataLength: decoded.data?.length || 0,
                kind: decoded.kind,
                hasBitmap: Boolean(decoded.bitmap),
              });
            }
          } else if (fn === ops.paintInlineImageXObject && args?.[0]) {
            const inlineImg = args[0] as PdfDecodedImage;
            const w = inlineImg.bitmap ? inlineImg.bitmap.width : inlineImg.width;
            const h = inlineImg.bitmap ? inlineImg.bitmap.height : inlineImg.height;
            embeddedImages.push({
              objId: `inline-p${pageNum}-${i}`,
              width: w || 0,
              height: h || 0,
              dataLength: inlineImg.data?.length || 0,
              kind: inlineImg.kind,
              hasBitmap: Boolean(inlineImg.bitmap),
            });
          }
        }

        pageResults.push({ pageNumber: pageNum, textCharCount, embeddedImages });
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    totalPages: pdfDoc.numPages,
    processedPages: maxPages,
    pages: pageResults,
  };
}

/**
 * Extracts actual embedded product photographs from a PDF catalogue.
 * Preserves native image resolution, skips tiny icons / decorative blocks / duplicate logos,
 * and never auto-uploads text-only or size-chart pages.
 */
export async function extractImagesFromPdf(
  input: File | { name: string; bytes: Uint8Array },
  options: {
    sourceType?: 'pdf-embedded' | 'zip-pdf';
    maxPages?: number;
    existingFingerprints?: Set<string>;
    onProgress?: (progress: PdfExtractionProgress) => void;
  } = {}
): Promise<PdfExtractionResult> {
  const filename = input.name || 'catalogue.pdf';
  const sourceType = options.sourceType || 'pdf-embedded';

  options.onProgress?.({
    stage: 'validating',
    currentPage: 0,
    totalPages: 0,
    foundCount: 0,
    message: `Validating PDF "${filename}"...`,
  });

  const pdfBytes =
    input instanceof File ? new Uint8Array(await input.arrayBuffer()) : input.bytes;

  if (pdfBytes.byteLength === 0) {
    throw new Error(`"${filename}" is empty.`);
  }
  if (pdfBytes.byteLength > MAX_PDF_FILE_BYTES) {
    throw new Error(
      `"${filename}" exceeds the ${MAX_PDF_FILE_BYTES / (1024 * 1024)} MB PDF size limit (${formatFileSize(pdfBytes.byteLength)}).`
    );
  }
  if (!isPdfBytes(pdfBytes)) {
    throw new Error(`"${filename}" is not a valid PDF document (invalid file header).`);
  }

  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    useWorkerFetch: false,
    verbosity: 0,
  });

  let pdfDoc: Awaited<typeof loadingTask.promise>;
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to parse PDF.';
    if (msg.toLowerCase().includes('password')) {
      throw new Error(`"${filename}" is password-protected. Please unlock the PDF and retry.`);
    }
    throw new Error(`Could not open PDF "${filename}": ${msg}`);
  }

  const totalPages = pdfDoc.numPages;
  const pageLimit = Math.min(totalPages, options.maxPages ?? MAX_PDF_PAGES);
  const truncatedPages = totalPages > pageLimit;

  const warnings: string[] = [];
  if (truncatedPages) {
    warnings.push(
      `PDF has ${totalPages} pages. Safely scanned the first ${pageLimit} pages.`
    );
  }

  const ops = getOps();
  const images: ExtractedCandidateImage[] = [];
  const pages: PdfPageSummary[] = [];
  const seenSharedObjIds = new Set<string>();
  const fingerprints = new Set<string>(options.existingFingerprints || []);

  let skippedSmallCount = 0;
  let skippedDuplicateCount = 0;
  let skippedTextPages = 0;

  const baseStem = sanitizeFilename(filename, 'pdf').replace(/\.pdf$/i, '').slice(0, 32);

  try {
    for (let pageNum = 1; pageNum <= pageLimit; pageNum++) {
      options.onProgress?.({
        stage: 'scanning',
        currentPage: pageNum,
        totalPages: pageLimit,
        foundCount: images.length,
        message: `Scanning page ${pageNum} of ${pageLimit} in "${filename}"...`,
      });

      const page = await pdfDoc.getPage(pageNum);
      let pageFoundCount = 0;
      let textCharCount = 0;

      try {
        const [opList, textContent] = await Promise.all([
          page.getOperatorList(),
          page.getTextContent().catch(() => ({ items: [] })),
        ]);

        textCharCount = (textContent.items as Array<{ str?: string }>).reduce(
          (sum, item) => sum + (item.str ? item.str.trim().length : 0),
          0
        );

        const seenOnThisPage = new Set<string>();
        let pageImgSeq = 0;

        for (let i = 0; i < opList.fnArray.length; i++) {
          if (images.length >= MAX_EXTRACTED_PDF_IMAGES) break;

          const fn = opList.fnArray[i];
          const args = opList.argsArray[i];

          let decoded: PdfDecodedImage | null = null;
          let objKey = '';

          if (
            fn === ops.paintImageXObject ||
            fn === ops.paintImageXObjectRepeat ||
            fn === ops.paintJpegXObject
          ) {
            const objId = typeof args?.[0] === 'string' ? args[0] : '';
            if (!objId) continue;
            if (seenOnThisPage.has(objId)) continue;
            seenOnThisPage.add(objId);

            // Shared XObject reused on multiple pages (typically header logo/watermark)
            if (objId.startsWith('g_') && seenSharedObjIds.has(objId)) {
              skippedDuplicateCount++;
              continue;
            }
            if (objId.startsWith('g_')) seenSharedObjIds.add(objId);

            objKey = objId;
            const store = objId.startsWith('g_') ? page.commonObjs : page.objs;
            decoded = await resolvePdfObject(
              store as unknown as { get: (id: string, cb?: (v: unknown) => void) => unknown },
              objId
            );
          } else if (fn === ops.paintInlineImageXObject && args?.[0]) {
            decoded = args[0] as PdfDecodedImage;
            objKey = `inline-${pageNum}-${i}`;
          }

          if (!decoded) continue;

          const rawW = decoded.bitmap ? decoded.bitmap.width : decoded.width;
          const rawH = decoded.bitmap ? decoded.bitmap.height : decoded.height;
          if (
            !rawW ||
            !rawH ||
            rawW < MIN_EXTRACTED_IMAGE_DIM ||
            rawH < MIN_EXTRACTED_IMAGE_DIM ||
            Math.max(rawW / rawH, rawH / rawW) > MAX_EXTRACTED_ASPECT_RATIO
          ) {
            skippedSmallCount++;
            continue;
          }

          pageImgSeq++;
          options.onProgress?.({
            stage: 'extracting',
            currentPage: pageNum,
            totalPages: pageLimit,
            foundCount: images.length,
            message: `Extracting embedded image ${pageImgSeq} from page ${pageNum} (${rawW}×${rawH})...`,
          });

          const converted = await decodedPdfImageToFile(
            decoded,
            `${baseStem}-p${pageNum}-img${pageImgSeq}`
          );
          if (!converted) {
            skippedSmallCount++;
            continue;
          }

          const fingerprint = await computeContentFingerprint(converted.bytes);
          if (fingerprints.has(fingerprint)) {
            skippedDuplicateCount++;
            continue;
          }
          fingerprints.add(fingerprint);

          const previewUrl = URL.createObjectURL(converted.file);
          images.push({
            id: `pdf-${pageNum}-${pageImgSeq}-${objKey}-${Date.now()}`,
            file: converted.file,
            previewUrl,
            filename: converted.file.name,
            sourceType,
            sourceDetail:
              sourceType === 'zip-pdf'
                ? `ZIP PDF · p.${pageNum}`
                : `PDF · Page ${pageNum}`,
            width: converted.width,
            height: converted.height,
            sizeBytes: converted.file.size,
            fingerprint,
          });
          pageFoundCount++;
        }
      } finally {
        page.cleanup();
      }

      const likelyTextOnly = pageFoundCount === 0 && textCharCount >= 40;
      if (likelyTextOnly) {
        skippedTextPages++;
      }

      pages.push({
        pageNumber: pageNum,
        embeddedImageCount: pageFoundCount,
        textCharCount,
        likelyTextOnly,
        canRenderAsFallback: pageFoundCount === 0,
      });

      if (images.length >= MAX_EXTRACTED_PDF_IMAGES) {
        warnings.push(
          `Reached safe extraction limit of ${MAX_EXTRACTED_PDF_IMAGES} images from this PDF.`
        );
        break;
      }
    }
  } finally {
    await loadingTask.destroy();
  }

  return {
    images,
    pages,
    totalPages,
    processedPages: pages.length,
    truncatedPages,
    skippedSmallCount,
    skippedDuplicateCount,
    skippedTextPages,
    warnings,
  };
}

/**
 * On-demand fallback renderer for scanned PDF pages or composite catalogue pages where
 * embedded raster extraction found no standalone product photos.
 * Only renders pages explicitly selected by the administrator (never auto-uploads text/size-chart pages).
 */
export async function renderPdfPagesAsImages(
  input: File | { name: string; bytes: Uint8Array },
  pageNumbers: number[],
  options: {
    existingFingerprints?: Set<string>;
    onProgress?: (progress: PdfExtractionProgress) => void;
  } = {}
): Promise<ExtractedCandidateImage[]> {
  if (typeof document === 'undefined' || pageNumbers.length === 0) return [];

  const filename = input.name || 'catalogue.pdf';
  const pdfBytes =
    input instanceof File ? new Uint8Array(await input.arrayBuffer()) : input.bytes;

  if (!isPdfBytes(pdfBytes)) {
    throw new Error(`"${filename}" is not a valid PDF document.`);
  }

  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(),
    useWorkerFetch: false,
    verbosity: 0,
  });
  const pdfDoc = await loadingTask.promise;

  const uniquePages = Array.from(
    new Set(pageNumbers.filter((p) => p >= 1 && p <= Math.min(pdfDoc.numPages, MAX_PDF_PAGES)))
  ).sort((a, b) => a - b);

  const fingerprints = new Set<string>(options.existingFingerprints || []);
  const results: ExtractedCandidateImage[] = [];
  const baseStem = sanitizeFilename(filename, 'pdf').replace(/\.pdf$/i, '').slice(0, 32);

  try {
    for (let idx = 0; idx < uniquePages.length; idx++) {
      const pageNum = uniquePages[idx];
      options.onProgress?.({
        stage: 'rendering',
        currentPage: idx + 1,
        totalPages: uniquePages.length,
        foundCount: results.length,
        message: `Rendering PDF page ${pageNum} (${idx + 1}/${uniquePages.length})...`,
      });

      const page = await pdfDoc.getPage(pageNum);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const maxSide = Math.max(baseViewport.width, baseViewport.height, 1);
        // Target crisp 1800px max dimension (usually ~2x scale) without creating huge bitmaps
        const renderScale = Math.min(2.2, Math.max(1.25, 1800 / maxSide));
        const viewport = page.getViewport({ scale: renderScale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        }).promise;

        const encoded = await encodeCanvasToFile(
          canvas,
          `${baseStem}-page-${pageNum}`,
          false
        );
        if (!encoded) continue;

        const fingerprint = await computeContentFingerprint(encoded.bytes);
        if (fingerprints.has(fingerprint)) continue;
        fingerprints.add(fingerprint);

        results.push({
          id: `pdf-render-${pageNum}-${Date.now()}`,
          file: encoded.file,
          previewUrl: URL.createObjectURL(encoded.file),
          filename: encoded.file.name,
          sourceType: 'pdf-rendered',
          sourceDetail: `PDF Rendered · Page ${pageNum}`,
          width: canvas.width,
          height: canvas.height,
          sizeBytes: encoded.file.size,
          fingerprint,
        });
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await loadingTask.destroy();
  }

  return results;
}
