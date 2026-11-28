import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Eye,
  FileText,
  GripVertical,
  ImagePlus,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Replace,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ProductColor } from '../../types';
import {
  PRODUCT_IMAGE_ANGLES,
  deleteImageFromCloudinary,
  formatOrdinalPosition,
  uploadImageToCloudinary,
  type UploadProgressInfo,
} from '../../lib/cloudinary';
import {
  MAX_CLOUDINARY_IMAGE_BYTES,
  MAX_GALLERY_IMAGES,
  computeContentFingerprint,
  formatFileSize,
  sanitizeFilename,
  validateImageFile,
} from '../../lib/imageFileValidation';
import {
  extractDominantColorsFromBlob,
  extractDominantColorsFromUrl,
  hexDeltaE,
  mergeDetectedColorLists,
  type DetectedColor,
} from '../../lib/colorExtractor';
import {
  extractImagesFromPdf,
  renderPdfPagesAsImages,
  type ExtractedCandidateImage,
  type PdfPageSummary,
} from '../../lib/pdfExtractor';
import { extractImagesFromZip } from '../../lib/zipExtractor';

export interface ProductPhotoItem {
  url: string;
  publicId: string;
  angle: string;
}

interface StagedImageItem extends ExtractedCandidateImage {
  selected: boolean;
  uploadState: 'ready' | 'uploading' | 'done' | 'error';
  uploadPercent: number;
  uploadLabel?: string;
  uploadError?: string;
  detectedColors?: DetectedColor[];
}

interface ActivePdfContext {
  file: File;
  pages: PdfPageSummary[];
  totalPages: number;
  processedPages: number;
}

interface ProductMediaIntelligencePanelProps {
  productName: string;
  photos: ProductPhotoItem[];
  colours: ProductColor[];
  galleryDirty: boolean;
  busyAction: string | null;
  onBusyChange: (action: string | null) => void;
  onUpdatePhotos: (updater: (prev: ProductPhotoItem[]) => ProductPhotoItem[]) => void;
  onUpdateColours: (updater: (prev: ProductColor[]) => ProductColor[]) => void;
  onMarkGalleryDirty: () => void;
  onNotify: (msg: string) => void;
  onOpenImageStudio?: (
    photoIdx?: number,
    initialTab?: 'editor' | 'inspect' | 'preview' | 'display'
  ) => void;
}

const MAX_FIRESTORE_COLOURS = 12;

function getImageDimensionsFromBlob(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ width: 0, height: 0 });
      return;
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width || 0;
      const height = img.naturalHeight || img.height || 0;
      URL.revokeObjectURL(url);
      resolve({ width, height });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: 0, height: 0 });
    };
    img.src = url;
  });
}

export const ProductMediaIntelligencePanel: React.FC<ProductMediaIntelligencePanelProps> = ({
  productName,
  photos,
  colours,
  galleryDirty,
  busyAction,
  onBusyChange,
  onUpdatePhotos,
  onUpdateColours,
  onMarkGalleryDirty,
  onNotify,
  onOpenImageStudio,
}) => {
  // --- Gallery state (preserved) ---
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [draggedPhotoIdx, setDraggedPhotoIdx] = useState<number | null>(null);
  const [dragOverPhotoIdx, setDragOverPhotoIdx] = useState<number | null>(null);
  const adminGalleryScrollRef = useRef<HTMLDivElement | null>(null);

  // --- Staging / Extraction state ---
  const [stagedImages, setStagedImages] = useState<StagedImageItem[]>([]);
  const [draggedStagedIdx, setDraggedStagedIdx] = useState<number | null>(null);
  const [dragOverStagedIdx, setDragOverStagedIdx] = useState<number | null>(null);
  const [processZipPdfs, setProcessZipPdfs] = useState(true);
  const [extractionBusy, setExtractionBusy] = useState(false);
  const [extractionStatus, setExtractionStatus] = useState<{
    message: string;
    percent?: number;
  } | null>(null);
  const [extractionSummary, setExtractionSummary] = useState<string | null>(null);
  const [extractionWarnings, setExtractionWarnings] = useState<string[]>([]);
  const [activePdfContext, setActivePdfContext] = useState<ActivePdfContext | null>(null);
  const [selectedRenderPages, setSelectedRenderPages] = useState<number[]>([]);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'idle' | 'uploading' | 'success' | 'error';
    message: string;
  }>({ type: 'idle', message: '' });

  // --- Automatic Colour Detection & Manual Swatch state ---
  const [maxDetectedColors, setMaxDetectedColors] = useState<number>(5);
  const [analyzingColors, setAnalyzingColors] = useState(false);
  const [suggestedColors, setSuggestedColors] = useState<DetectedColor[]>([]);
  const [replaceSwatchConfirmOpen, setReplaceSwatchConfirmOpen] = useState(false);
  const [replaceSwatchTriggerReason, setReplaceSwatchTriggerReason] = useState<string>('');
  const [newColourName, setNewColourName] = useState('');
  const [newColourHex, setNewColourHex] = useState('#141414');

  // --- Refs for safe concurrency & ObjectURL cleanup ---
  const uploadLockRef = useRef(false);
  const objectUrlsRef = useRef<Set<string>>(new Set());
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceSlotIdxRef = useRef<number | null>(null);
  const uploadedFingerprintsRef = useRef<Set<string>>(new Set());

  const trackObjectUrl = (url: string) => {
    if (url && url.startsWith('blob:')) {
      objectUrlsRef.current.add(url);
    }
  };

  const revokeObjectUrl = (url: string) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  };

  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current.clear();
    };
  }, []);

  // Keep selected gallery index in bounds
  const safePreviewIdx = photos.length > 0 ? Math.min(selectedPhotoIdx, photos.length - 1) : 0;
  const remainingSlots = Math.max(0, MAX_GALLERY_IMAGES - photos.length);

  const selectedStagedImages = useMemo(
    () => stagedImages.filter((item) => item.selected && item.uploadState !== 'done'),
    [stagedImages]
  );
  const selectedStagedCount = selectedStagedImages.length;
  const exceedsGalleryLimit = selectedStagedCount > remainingSlots;
  const isUploadingAny = busyAction === 'upload-product-images';
  const failedStagedCount = stagedImages.filter((i) => i.uploadState === 'error').length;

  // --- Helper: Merge colours from active staged images ---
  const refreshSuggestionsFromStaged = async (
    items: StagedImageItem[],
    limit: number,
    offerReplacePrompt = false,
    promptReason = ''
  ) => {
    const targets = items.filter((i) => i.selected);
    const activeTargets = targets.length > 0 ? targets : items;
    if (activeTargets.length === 0) return;

    setAnalyzingColors(true);
    try {
      const lists: DetectedColor[][] = [];
      for (const item of activeTargets.slice(0, 6)) {
        try {
          const detected = await extractDominantColorsFromBlob(item.file, {
            maxColors: Math.min(6, limit + 1),
            sourceLabel: item.filename,
          });
          if (detected.length > 0) lists.push(detected);
        } catch {
          // Skip unreadable image for colour analysis
        }
      }
      const merged = mergeDetectedColorLists(lists, limit);
      if (merged.length > 0) {
        setSuggestedColors(merged);
        if (offerReplacePrompt && colours.length > 0) {
          setReplaceSwatchTriggerReason(promptReason);
          setReplaceSwatchConfirmOpen(true);
        }
      }
    } finally {
      setAnalyzingColors(false);
    }
  };

  // --- Helper: Analyze colours from existing Cloudinary gallery photos ---
  const handleDetectColorsFromGallery = async (
    targetPhotos: ProductPhotoItem[] = photos,
    offerReplacePrompt = false,
    promptReason = ''
  ) => {
    if (targetPhotos.length === 0) {
      setStatusBanner({
        type: 'error',
        message: 'Upload at least one product photograph before detecting colours.',
      });
      return;
    }
    setAnalyzingColors(true);
    try {
      const lists: DetectedColor[][] = [];
      for (let i = 0; i < Math.min(targetPhotos.length, 4); i++) {
        try {
          const detected = await extractDominantColorsFromUrl(targetPhotos[i].url, {
            maxColors: Math.min(6, maxDetectedColors + 1),
            sourceLabel: `${formatOrdinalPosition(i)} photo`,
          });
          if (detected.length > 0) lists.push(detected);
        } catch {
          // CORS or network error on one image; continue with others
        }
      }
      const merged = mergeDetectedColorLists(lists, maxDetectedColors);
      if (merged.length === 0) {
        setStatusBanner({
          type: 'error',
          message:
            'Could not read image pixels from the gallery URL (CORS restriction). Upload or re-select a local image to extract colours.',
        });
        return;
      }
      setSuggestedColors(merged);
      if (offerReplacePrompt && colours.length > 0) {
        setReplaceSwatchTriggerReason(promptReason);
        setReplaceSwatchConfirmOpen(true);
      }
      onNotify(`Detected ${merged.length} dominant colour${merged.length === 1 ? '' : 's'} from product photography.`);
    } finally {
      setAnalyzingColors(false);
    }
  };

  // --- Helper: Append newly extracted candidates into staging with deduplication ---
  const appendCandidatesToStaging = async (
    candidates: ExtractedCandidateImage[],
    summaryText: string,
    warnings: string[]
  ) => {
    const existingFingerprints = new Set<string>([
      ...uploadedFingerprintsRef.current,
      ...stagedImages.map((s) => s.fingerprint),
    ]);

    const deduped: ExtractedCandidateImage[] = [];
    let dupSkipped = 0;

    for (const c of candidates) {
      if (existingFingerprints.has(c.fingerprint)) {
        dupSkipped++;
        revokeObjectUrl(c.previewUrl);
        continue;
      }
      existingFingerprints.add(c.fingerprint);
      trackObjectUrl(c.previewUrl);
      deduped.push(c);
    }

    const currentSelectedCount = stagedImages.filter((s) => s.selected && s.uploadState !== 'done').length;
    let availableToAutoSelect = Math.max(0, remainingSlots - currentSelectedCount);

    const newStaged: StagedImageItem[] = deduped.map((c) => {
      const shouldSelect = availableToAutoSelect > 0;
      if (shouldSelect) availableToAutoSelect--;
      return {
        ...c,
        selected: shouldSelect,
        uploadState: 'ready',
        uploadPercent: 0,
      };
    });

    const combined = [...stagedImages, ...newStaged];
    setStagedImages(combined);

    const finalWarnings = [...warnings];
    if (dupSkipped > 0) {
      finalWarnings.push(`Skipped ${dupSkipped} duplicate image(s) already staged or uploaded.`);
    }
    if (deduped.length > remainingSlots && remainingSlots > 0) {
      finalWarnings.push(
        `Found ${deduped.length} images, while ${remainingSlots} gallery slot(s) remain. Pre-selected the first ${Math.min(deduped.length, remainingSlots)} — adjust selection below before uploading.`
      );
    } else if (remainingSlots === 0 && deduped.length > 0) {
      finalWarnings.push(
        `Gallery is full (10 / 10). Remove an existing gallery photograph below to import new images.`
      );
    }

    setExtractionWarnings(finalWarnings);
    setExtractionSummary(summaryText);

    if (newStaged.length > 0) {
      await refreshSuggestionsFromStaged(combined, maxDetectedColors, false);
    }
  };

  // --- 1. Direct Original Photographs Handler ---
  const handleDirectPhotosPicked = async (files: File[]) => {
    if (!files.length || extractionBusy || isUploadingAny) return;
    setExtractionBusy(true);
    setExtractionWarnings([]);
    setStatusBanner({ type: 'idle', message: '' });
    setExtractionStatus({ message: `Validating ${files.length} selected photograph(s)...`, percent: 10 });

    try {
      const candidates: ExtractedCandidateImage[] = [];
      const warnings: string[] = [];

      for (let i = 0; i < files.length; i++) {
        const rawFile = files[i];
        setExtractionStatus({
          message: `Validating photograph ${i + 1} of ${files.length}: "${rawFile.name}"...`,
          percent: Math.round(((i + 1) / files.length) * 85),
        });

        const check = await validateImageFile(rawFile, MAX_CLOUDINARY_IMAGE_BYTES);
        if (!check.valid || !check.detected) {
          warnings.push(check.error || `"${rawFile.name}" is not a supported image.`);
          continue;
        }

        const bytes = new Uint8Array(await rawFile.arrayBuffer());
        const fingerprint = await computeContentFingerprint(bytes);
        const safeName = sanitizeFilename(rawFile.name, check.detected.extension);
        const normalizedFile =
          rawFile.type === check.detected.mime && rawFile.name === safeName
            ? rawFile
            : new File([bytes], safeName, {
                type: check.detected.mime,
                lastModified: rawFile.lastModified || Date.now(),
              });

        const dims = await getImageDimensionsFromBlob(normalizedFile);
        const previewUrl = URL.createObjectURL(normalizedFile);

        candidates.push({
          id: `direct-${i}-${fingerprint.slice(0, 8)}-${Date.now()}`,
          file: normalizedFile,
          previewUrl,
          filename: normalizedFile.name,
          sourceType: 'direct',
          sourceDetail: 'Original Photo',
          width: dims.width,
          height: dims.height,
          sizeBytes: normalizedFile.size,
          fingerprint,
        });
      }

      if (candidates.length === 0) {
        setStatusBanner({
          type: 'error',
          message:
            warnings[0] ||
            'No valid JPG, PNG, WEBP, or AVIF product photographs were found in your selection.',
        });
        setExtractionWarnings(warnings);
        return;
      }

      await appendCandidatesToStaging(
        candidates,
        `Loaded ${candidates.length} validated photograph${candidates.length === 1 ? '' : 's'} — review colour suggestions, reorder if needed, then upload to Cloudinary.`,
        warnings
      );
    } finally {
      setExtractionBusy(false);
      setExtractionStatus(null);
    }
  };

  // --- 2. Upload PDF Catalogue Handler ---
  const handlePdfPicked = async (file: File | null) => {
    if (!file || extractionBusy || isUploadingAny) return;
    setExtractionBusy(true);
    setExtractionWarnings([]);
    setActivePdfContext(null);
    setSelectedRenderPages([]);
    setStatusBanner({ type: 'idle', message: '' });

    try {
      const existingFps = new Set<string>([
        ...uploadedFingerprintsRef.current,
        ...stagedImages.map((s) => s.fingerprint),
      ]);

      const result = await extractImagesFromPdf(file, {
        existingFingerprints: existingFps,
        onProgress: (p) => {
          const pct =
            p.totalPages > 0 ? Math.min(95, Math.round((p.currentPage / p.totalPages) * 100)) : 12;
          setExtractionStatus({ message: p.message, percent: pct });
        },
      });

      const fallbackPages = result.pages.filter((p) => p.canRenderAsFallback);
      if (fallbackPages.length > 0) {
        setActivePdfContext({
          file,
          pages: result.pages,
          totalPages: result.totalPages,
          processedPages: result.processedPages,
        });
        // Pre-check only non-text-heavy scanned pages (never pre-check text-only/size-chart pages!)
        setSelectedRenderPages(
          fallbackPages.filter((p) => !p.likelyTextOnly).map((p) => p.pageNumber).slice(0, 6)
        );
      }

      const detailBits: string[] = [
        `Scanned ${result.processedPages} of ${result.totalPages} PDF page${result.totalPages === 1 ? '' : 's'}`,
        `extracted ${result.images.length} embedded image${result.images.length === 1 ? '' : 's'}`,
      ];
      if (result.skippedTextPages > 0) {
        detailBits.push(`skipped ${result.skippedTextPages} text/chart page(s)`);
      }
      if (result.skippedSmallCount > 0) {
        detailBits.push(`filtered ${result.skippedSmallCount} small icon/graphic(s)`);
      }
      if (result.skippedDuplicateCount > 0) {
        detailBits.push(`deduplicated ${result.skippedDuplicateCount} repeated graphic(s)`);
      }

      if (result.images.length === 0) {
        setExtractionSummary(detailBits.join(' · '));
        setExtractionWarnings(result.warnings);
        setStatusBanner({
          type: 'idle',
          message: '',
        });
        onNotify(
          'No standalone embedded images found in this PDF. Use "Render Scanned / Catalogue Pages" below if the PDF contains scanned product pages.'
        );
      } else {
        await appendCandidatesToStaging(result.images, detailBits.join(' · '), result.warnings);
        onNotify(`Extracted ${result.images.length} embedded image(s) from PDF "${file.name}".`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract images from PDF.';
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
    } finally {
      setExtractionBusy(false);
      setExtractionStatus(null);
    }
  };

  // --- On-demand PDF Scanned Page Fallback Renderer ---
  const handleRenderSelectedPdfPages = async () => {
    if (!activePdfContext || selectedRenderPages.length === 0 || extractionBusy || isUploadingAny) {
      return;
    }
    setExtractionBusy(true);
    try {
      const existingFps = new Set<string>([
        ...uploadedFingerprintsRef.current,
        ...stagedImages.map((s) => s.fingerprint),
      ]);
      const rendered = await renderPdfPagesAsImages(activePdfContext.file, selectedRenderPages, {
        existingFingerprints: existingFps,
        onProgress: (p) => {
          const pct =
            p.totalPages > 0 ? Math.min(95, Math.round((p.currentPage / p.totalPages) * 100)) : 20;
          setExtractionStatus({ message: p.message, percent: pct });
        },
      });
      if (rendered.length > 0) {
        await appendCandidatesToStaging(
          rendered,
          `Rendered ${rendered.length} selected PDF page${rendered.length === 1 ? '' : 's'} into the preview queue.`,
          []
        );
        setSelectedRenderPages([]);
      } else {
        setStatusBanner({
          type: 'error',
          message: 'Selected PDF pages could not be rendered or were already staged.',
        });
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to render PDF pages.',
      });
    } finally {
      setExtractionBusy(false);
      setExtractionStatus(null);
    }
  };

  // --- 3. Upload ZIP of Product Images Handler ---
  const handleZipPicked = async (file: File | null) => {
    if (!file || extractionBusy || isUploadingAny) return;
    setExtractionBusy(true);
    setExtractionWarnings([]);
    setStatusBanner({ type: 'idle', message: '' });

    try {
      const existingFps = new Set<string>([
        ...uploadedFingerprintsRef.current,
        ...stagedImages.map((s) => s.fingerprint),
      ]);

      const result = await extractImagesFromZip(file, {
        processNestedPdfs: processZipPdfs,
        existingFingerprints: existingFps,
        onProgress: (p) => {
          setExtractionStatus({
            message: p.message,
            percent: p.stage === 'validating' ? 15 : p.stage === 'unpacking' ? 55 : 80,
          });
        },
      });

      const summaryParts = [
        `Extracted ${result.images.length} verified image${result.images.length === 1 ? '' : 's'} from "${file.name}"`,
      ];
      if (result.security.nestedPdfsProcessed > 0) {
        summaryParts.push(
          `${result.security.nestedPdfImagesFound} from ${result.security.nestedPdfsProcessed} nested PDF(s)`
        );
      }
      if (result.security.blockedUnsafeTypeCount > 0) {
        summaryParts.push(`ignored ${result.security.blockedUnsafeTypeCount} non-image/blocked file(s)`);
      }
      if (result.security.skippedDuplicateCount > 0) {
        summaryParts.push(`deduplicated ${result.security.skippedDuplicateCount}`);
      }

      if (result.images.length === 0) {
        setStatusBanner({
          type: 'error',
          message: `No valid JPG, PNG, WEBP, or AVIF product images were found inside "${file.name}".`,
        });
        setExtractionWarnings(result.warnings);
        return;
      }

      await appendCandidatesToStaging(result.images, summaryParts.join(' · '), result.warnings);
      onNotify(`Extracted ${result.images.length} verified image(s) from ZIP "${file.name}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to extract ZIP archive.';
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
    } finally {
      setExtractionBusy(false);
      setExtractionStatus(null);
    }
  };

  // --- Staging Queue Controls ---
  const toggleStagedSelection = (id: string) => {
    setStagedImages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  };

  const removeStagedItem = (id: string) => {
    setStagedImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokeObjectUrl(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const reorderStagedImages = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    setStagedImages((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  };

  const handleAutoSelectUpToLimit = () => {
    let slots = remainingSlots;
    setStagedImages((prev) =>
      prev.map((item) => {
        if (item.uploadState === 'done') return item;
        if (slots > 0) {
          slots--;
          return { ...item, selected: true };
        }
        return { ...item, selected: false };
      })
    );
  };

  const handleDeselectAllStaged = () => {
    setStagedImages((prev) =>
      prev.map((item) => (item.uploadState === 'done' ? item : { ...item, selected: false }))
    );
  };

  const handleClearStaging = () => {
    for (const item of stagedImages) {
      revokeObjectUrl(item.previewUrl);
    }
    setStagedImages([]);
    setExtractionSummary(null);
    setExtractionWarnings([]);
    setActivePdfContext(null);
    setSelectedRenderPages([]);
  };

  // --- Upload Selected Staged Images to Existing Cloudinary Flow ---
  const handleUploadSelectedStaged = async (onlyFailed = false) => {
    if (uploadLockRef.current || extractionBusy) return;

    const queue = stagedImages.filter((item) =>
      onlyFailed ? item.uploadState === 'error' : item.selected && item.uploadState !== 'done'
    );
    if (queue.length === 0) return;

    if (remainingSlots <= 0) {
      const msg = 'Maximum 10 photographs reached. Remove an existing gallery photo before importing more.';
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
      return;
    }

    if (queue.length > remainingSlots) {
      const msg = `Only ${remainingSlots} gallery slot${remainingSlots === 1 ? '' : 's'} remaining. Deselect ${
        queue.length - remainingSlots
      } image(s) so you choose exactly which images to upload.`;
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
      return;
    }

    uploadLockRef.current = true;
    onBusyChange('upload-product-images');
    setStatusBanner({
      type: 'uploading',
      message: `Uploading ${queue.length} selected photograph${queue.length === 1 ? '' : 's'} to Cloudinary...`,
    });

    let uploadedCount = 0;
    let failedCount = 0;
    let firstError = '';
    let runningGalleryCount = photos.length;
    const uploadedBlobsForColor: Array<{ file: File; name: string }> = [];

    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        setStagedImages((prev) =>
          prev.map((s) =>
            s.id === item.id
              ? { ...s, uploadState: 'uploading', uploadPercent: 5, uploadError: undefined }
              : s
          )
        );

        try {
          const asset = await uploadImageToCloudinary(
            'products',
            item.file,
            (info: UploadProgressInfo) => {
              setStagedImages((prev) =>
                prev.map((s) =>
                  s.id === item.id
                    ? {
                        ...s,
                        uploadState: 'uploading',
                        uploadPercent: info.percent,
                        uploadLabel: info.label,
                      }
                    : s
                )
              );
            }
          );

          if (!asset.url || !asset.url.startsWith('https://') || !asset.publicId) {
            throw new Error(`Cloudinary did not return a valid HTTPS URL for "${item.filename}".`);
          }

          uploadedCount++;
          runningGalleryCount = Math.min(MAX_GALLERY_IMAGES, runningGalleryCount + 1);
          uploadedFingerprintsRef.current.add(item.fingerprint);
          uploadedBlobsForColor.push({ file: item.file, name: item.filename });

          onUpdatePhotos((prev) => {
            if (prev.length >= MAX_GALLERY_IMAGES) return prev;
            const defaultAngle = prev.length === 0 ? 'Front View' : 'Other';
            return [
              ...prev,
              {
                url: asset.url,
                publicId: asset.publicId,
                angle: defaultAngle,
              },
            ].slice(0, MAX_GALLERY_IMAGES);
          });
          setSelectedPhotoIdx(Math.max(0, runningGalleryCount - 1));
          onMarkGalleryDirty();

          setStagedImages((prev) =>
            prev.map((s) =>
              s.id === item.id
                ? { ...s, uploadState: 'done', uploadPercent: 100, selected: false }
                : s
            )
          );
        } catch (err) {
          failedCount++;
          const errMsg =
            err instanceof Error ? err.message : `Upload failed for "${item.filename}".`;
          if (!firstError) firstError = errMsg;
          setStagedImages((prev) =>
            prev.map((s) =>
              s.id === item.id
                ? { ...s, uploadState: 'error', uploadPercent: 0, uploadError: errMsg }
                : s
            )
          );
        }
      }

      // Remove completed staged items cleanly after upload
      setStagedImages((prev) => {
        const remaining: StagedImageItem[] = [];
        for (const s of prev) {
          if (s.uploadState === 'done') {
            revokeObjectUrl(s.previewUrl);
          } else {
            remaining.push(s);
          }
        }
        return remaining;
      });

      // Run colour analysis on uploaded images if suggestions aren't populated yet
      if (uploadedBlobsForColor.length > 0 && suggestedColors.length === 0) {
        const lists: DetectedColor[][] = [];
        for (const u of uploadedBlobsForColor.slice(0, 4)) {
          try {
            const det = await extractDominantColorsFromBlob(u.file, {
              maxColors: maxDetectedColors + 1,
              sourceLabel: u.name,
            });
            if (det.length > 0) lists.push(det);
          } catch {
            // ignore
          }
        }
        const merged = mergeDetectedColorLists(lists, maxDetectedColors);
        if (merged.length > 0) setSuggestedColors(merged);
      }

      if (failedCount > 0) {
        const msg =
          uploadedCount > 0
            ? `Uploaded ${uploadedCount} photo(s) to Cloudinary, but ${failedCount} failed: ${firstError}`
            : firstError || 'Cloudinary upload failed.';
        setStatusBanner({ type: 'error', message: msg });
        onNotify(msg);
      } else if (uploadedCount > 0) {
        const msg = `Uploaded ${uploadedCount} photograph${
          uploadedCount === 1 ? '' : 's'
        } to Cloudinary. Review colour swatches and click "Save to Firestore" to persist.`;
        setStatusBanner({ type: 'success', message: msg });
        onNotify(msg);
      }
    } finally {
      uploadLockRef.current = false;
      onBusyChange(null);
    }
  };

  // --- Replace an Existing Gallery Photo (Triggers Re-detection + Confirmation before Replacing Saved Swatches) ---
  const triggerReplaceGalleryPhoto = (slotIndex: number) => {
    replaceSlotIdxRef.current = slotIndex;
    replaceInputRef.current?.click();
  };

  const handleReplaceGalleryPhotoFile = async (file: File | null) => {
    const slotIdx = replaceSlotIdxRef.current;
    replaceSlotIdxRef.current = null;
    if (!file || slotIdx === null || slotIdx < 0 || slotIdx >= photos.length) return;
    if (uploadLockRef.current) return;

    const check = await validateImageFile(file, MAX_CLOUDINARY_IMAGE_BYTES);
    if (!check.valid || !check.detected) {
      const msg = check.error || `"${file.name}" is not a valid image file.`;
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
      return;
    }

    const oldPhoto = photos[slotIdx];
    uploadLockRef.current = true;
    onBusyChange('upload-product-images');
    setStatusBanner({
      type: 'uploading',
      message: `Replacing ${formatOrdinalPosition(slotIdx)} photograph with "${file.name}"...`,
    });

    try {
      const asset = await uploadImageToCloudinary('products', file, (info) => {
        setStatusBanner({
          type: 'uploading',
          message: `${info.label} (${info.percent}%)`,
        });
      });

      if (!asset.url || !asset.url.startsWith('https://') || !asset.publicId) {
        throw new Error(`Cloudinary did not return a valid HTTPS URL for "${file.name}".`);
      }

      // Clean up replaced Cloudinary asset if it had a publicId
      if (oldPhoto?.publicId && oldPhoto.publicId !== asset.publicId) {
        await deleteImageFromCloudinary(oldPhoto.publicId).catch(() => false);
      }

      onUpdatePhotos((prev) =>
        prev.map((p, idx) =>
          idx === slotIdx ? { ...p, url: asset.url, publicId: asset.publicId } : p
        )
      );
      onMarkGalleryDirty();

      // Automatically detect dominant colours from the replacement photo
      setAnalyzingColors(true);
      try {
        const freshColors = await extractDominantColorsFromBlob(file, {
          maxColors: maxDetectedColors,
          sourceLabel: file.name,
        });
        if (freshColors.length > 0) {
          setSuggestedColors(freshColors);
          if (colours.length > 0) {
            setReplaceSwatchTriggerReason(
              `Replaced ${formatOrdinalPosition(slotIdx)} photograph ("${file.name}").`
            );
            setReplaceSwatchConfirmOpen(true);
          }
        }
      } finally {
        setAnalyzingColors(false);
      }

      const successMsg = `Replaced ${formatOrdinalPosition(slotIdx)} photograph and refreshed colour suggestions. Click "Save to Firestore" to persist.`;
      setStatusBanner({ type: 'success', message: successMsg });
      onNotify(successMsg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to replace photograph.';
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
    } finally {
      uploadLockRef.current = false;
      onBusyChange(null);
    }
  };

  // --- Existing Gallery Ordering & Deletion (100% Preserved) ---
  const handleRemoveProductPhoto = async (index: number) => {
    const target = photos[index];
    if (!target) return;
    const nextLength = Math.max(0, photos.length - 1);
    onBusyChange(`delete-photo-${index}`);
    try {
      if (target.publicId) {
        await deleteImageFromCloudinary(target.publicId);
      }
      onUpdatePhotos((prev) => prev.filter((_, i) => i !== index));
      setSelectedPhotoIdx((curr) => {
        if (nextLength === 0) return 0;
        if (curr >= nextLength) return nextLength - 1;
        if (curr > index) return curr - 1;
        return curr;
      });
      onMarkGalleryDirty();
      const removedMsg = target.publicId
        ? 'Photograph removed and deleted from Cloudinary.'
        : 'Photograph removed from product.';
      setStatusBanner({ type: 'success', message: removedMsg });
      onNotify(removedMsg);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to delete photograph from Cloudinary.';
      setStatusBanner({ type: 'error', message: msg });
      onNotify(msg);
    } finally {
      onBusyChange(null);
    }
  };

  const handleReorderProductPhoto = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= photos.length ||
      toIndex >= photos.length
    ) {
      return;
    }
    onUpdatePhotos((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
    setSelectedPhotoIdx(toIndex);
    onMarkGalleryDirty();
  };

  const handleSetMainProductPhoto = (index: number) => {
    if (index <= 0) return;
    handleReorderProductPhoto(index, 0);
    setStatusBanner({
      type: 'success',
      message: 'Updated 1st (Main) product photograph. Click Save to persist order.',
    });
  };

  const scrollAdminGallery = (direction: -1 | 1) => {
    adminGalleryScrollRef.current?.scrollBy({ left: direction * 260, behavior: 'smooth' });
  };

  // --- Colour Swatch Helpers ---
  const isColorAlreadyInSwatches = (hex: string) => {
    return colours.some(
      (c) => c.hex.toUpperCase() === hex.toUpperCase() || hexDeltaE(c.hex, hex) < 7
    );
  };

  const handleAddSuggestedColor = (suggestion: DetectedColor) => {
    if (colours.length >= MAX_FIRESTORE_COLOURS) {
      onNotify(`Maximum ${MAX_FIRESTORE_COLOURS} colour swatches allowed per product.`);
      return;
    }
    if (isColorAlreadyInSwatches(suggestion.hex)) {
      onNotify(`"${suggestion.name}" (${suggestion.hex}) is already in product swatches.`);
      return;
    }
    onUpdateColours((prev) => [
      ...prev,
      {
        name: suggestion.name.trim().slice(0, 60) || suggestion.hex,
        hex: suggestion.hex.toUpperCase(),
      },
    ]);
  };

  const handleAddAllSuggestedColors = () => {
    let added = 0;
    onUpdateColours((prev) => {
      const next = [...prev];
      for (const s of suggestedColors) {
        if (next.length >= MAX_FIRESTORE_COLOURS) break;
        const dup = next.some(
          (c) => c.hex.toUpperCase() === s.hex.toUpperCase() || hexDeltaE(c.hex, s.hex) < 7
        );
        if (!dup) {
          next.push({
            name: s.name.trim().slice(0, 60) || s.hex,
            hex: s.hex.toUpperCase(),
          });
          added++;
        }
      }
      return next;
    });
    if (added > 0) {
      onNotify(`Added ${added} detected colour swatch${added === 1 ? '' : 'es'} to product.`);
    } else {
      onNotify('All suggested colours are already present (or 12-swatch limit reached).');
    }
  };

  const handleConfirmReplaceSavedSwatches = () => {
    if (suggestedColors.length === 0) {
      setReplaceSwatchConfirmOpen(false);
      return;
    }
    onUpdateColours(() =>
      suggestedColors.slice(0, MAX_FIRESTORE_COLOURS).map((s) => ({
        name: s.name.trim().slice(0, 60) || s.hex,
        hex: s.hex.toUpperCase(),
      }))
    );
    setReplaceSwatchConfirmOpen(false);
    onNotify(`Replaced saved swatches with ${suggestedColors.length} detected product colours.`);
  };

  const handleMaxColorCountChange = (nextMax: number) => {
    setMaxDetectedColors(nextMax);
    if (stagedImages.length > 0) {
      void refreshSuggestionsFromStaged(stagedImages, nextMax, false);
    } else if (photos.length > 0) {
      void handleDetectColorsFromGallery(photos, false);
    }
  };

  const handleAddManualColour = () => {
    const cleanName = newColourName.trim().slice(0, 60);
    if (!cleanName) return;
    if (colours.length >= MAX_FIRESTORE_COLOURS) {
      onNotify(`Maximum ${MAX_FIRESTORE_COLOURS} colour swatches allowed per product.`);
      return;
    }
    onUpdateColours((prev) => [
      ...prev,
      { name: cleanName, hex: newColourHex.toUpperCase() },
    ]);
    setNewColourName('');
  };

  return (
    <>
      {/* Hidden replacement photo input for swapping a single gallery slot */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] || null;
          e.target.value = '';
          void handleReplaceGalleryPhotoFile(picked);
        }}
      />

      {/* ===================================================================== */}
      {/* PRODUCT PHOTOGRAPHY UPLOAD HUB + PDF/ZIP STAGING + CLOUDINARY GALLERY */}
      {/* ===================================================================== */}
      <div className="sm:col-span-2 space-y-4 border border-[#E2E2E2] bg-[#FAFAFA] p-4 sm:p-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-black tracking-tight">
              Product Photography &amp; Intelligent Import
            </h4>
            <p className="mt-0.5 text-[11px] text-neutral-600 leading-relaxed">
              Upload original photographs, extract embedded photos from a PDF catalogue, or unpack a verified ZIP archive. Stored via your signed Cloudinary pipeline (<span className="font-mono">choudhary-sons/products/</span>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-700">
            {galleryDirty && (
              <>
                <span className="text-amber-800 font-semibold">Unsaved gallery changes</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-semibold text-black">
              Gallery {photos.length} / {MAX_GALLERY_IMAGES}
            </span>
            <span aria-hidden="true">·</span>
            <span className={remainingSlots === 0 ? 'text-red-700 font-semibold' : 'text-neutral-600'}>
              {remainingSlots} slot{remainingSlots === 1 ? '' : 's'} available
            </span>
            {onOpenImageStudio && (
              <button
                type="button"
                onClick={() => onOpenImageStudio(safePreviewIdx, 'editor')}
                className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 bg-black text-white font-sans text-[11px] font-semibold hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                <Crop className="w-3 h-3" />
                <span>Open Image Studio</span>
              </button>
            )}
          </div>
        </div>

        {/* Three Clear Upload Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Option 1: Upload Original Photographs */}
          <label
            className={`group flex flex-col justify-between gap-1.5 p-3.5 bg-black text-white border border-black transition-colors cursor-pointer ${
              extractionBusy || isUploadingAny
                ? 'opacity-50 pointer-events-none'
                : 'hover:bg-neutral-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                <ImagePlus className="w-4 h-4 shrink-0" />
                <span>Upload Original Photographs</span>
              </span>
            </div>
            <span className="text-[11px] text-neutral-300 leading-snug">
              JPG, PNG, WEBP, AVIF · Auto-detects colours
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              disabled={extractionBusy || isUploadingAny}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files ? Array.from(e.target.files) : [];
                e.target.value = '';
                void handleDirectPhotosPicked(picked);
              }}
            />
          </label>

          {/* Option 2: Upload PDF Catalogue */}
          <label
            className={`group flex flex-col justify-between gap-1.5 p-3.5 bg-white text-black border border-[#D4D4D4] transition-colors cursor-pointer ${
              extractionBusy || isUploadingAny
                ? 'opacity-50 pointer-events-none'
                : 'hover:border-black hover:bg-neutral-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                <FileText className="w-4 h-4 shrink-0" />
                <span>Upload PDF Catalogue</span>
              </span>
            </div>
            <span className="text-[11px] text-neutral-600 leading-snug">
              Extracts embedded photos · Skips text pages
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={extractionBusy || isUploadingAny}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                e.target.value = '';
                void handlePdfPicked(picked);
              }}
            />
          </label>

          {/* Option 3: Upload ZIP of Product Images */}
          <label
            className={`group flex flex-col justify-between gap-1.5 p-3.5 bg-white text-black border border-[#D4D4D4] transition-colors cursor-pointer ${
              extractionBusy || isUploadingAny
                ? 'opacity-50 pointer-events-none'
                : 'hover:border-black hover:bg-neutral-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                <Archive className="w-4 h-4 shrink-0" />
                <span>Upload ZIP of Product Images</span>
              </span>
            </div>
            <span className="text-[11px] text-neutral-600 leading-snug">
              Reads folders · Validates real image bytes
            </span>
            <input
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              disabled={extractionBusy || isUploadingAny}
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0] || null;
                e.target.value = '';
                void handleZipPicked(picked);
              }}
            />
          </label>
        </div>

        {/* ZIP Nested PDF Option + Quick Gallery Re-Analyze */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5 text-[11px] text-neutral-600">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={processZipPdfs}
              onChange={(e) => setProcessZipPdfs(e.target.checked)}
              className="accent-black"
            />
            <span>Also extract embedded photos from PDF files found inside ZIP archives</span>
          </label>

          {photos.length > 0 && (
            <button
              type="button"
              disabled={analyzingColors || extractionBusy}
              onClick={() => void handleDetectColorsFromGallery(photos, false)}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium text-black hover:underline disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {analyzingColors ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Palette className="w-3.5 h-3.5" />
              )}
              <span>Detect Colours from Gallery</span>
            </button>
          )}
        </div>

        {/* Live Extraction Progress Bar */}
        {extractionBusy && extractionStatus && (
          <div className="p-3.5 bg-white border border-black/20 space-y-2" role="status">
            <div className="flex items-center justify-between gap-2 text-xs text-black">
              <span className="inline-flex items-center gap-2 font-medium">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>{extractionStatus.message}</span>
              </span>
              {typeof extractionStatus.percent === 'number' && (
                <span className="font-mono tabular-nums text-[11px] font-semibold">
                  {extractionStatus.percent}%
                </span>
              )}
            </div>
            <div className="w-full h-1.5 bg-neutral-200 overflow-hidden">
              <div
                className="h-full bg-black transition-all duration-200"
                style={{ width: `${extractionStatus.percent ?? 30}%` }}
              />
            </div>
          </div>
        )}

        {/* Status / Error Banner */}
        {statusBanner.type !== 'idle' && (
          <div
            role={statusBanner.type === 'error' ? 'alert' : 'status'}
            className={`p-3 border text-[11px] leading-relaxed flex items-start justify-between gap-3 ${
              statusBanner.type === 'error'
                ? 'bg-red-50 border-red-300 text-red-900'
                : statusBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-white border-black/20 text-black'
            }`}
          >
            <div className="flex items-start gap-2">
              {statusBanner.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
              ) : statusBanner.type === 'uploading' ? (
                <Loader2 className="w-4 h-4 shrink-0 mt-0.5 animate-spin" />
              ) : (
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
              )}
              <span className="break-words">{statusBanner.message}</span>
            </div>
            {statusBanner.type !== 'uploading' && (
              <button
                type="button"
                onClick={() => setStatusBanner({ type: 'idle', message: '' })}
                aria-label="Dismiss status message"
                className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Extraction Warnings */}
        {extractionWarnings.length > 0 && (
          <div className="p-3 bg-amber-50/80 border border-amber-300 text-[11px] text-amber-950 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Extraction Notices</span>
              <button
                type="button"
                onClick={() => setExtractionWarnings([])}
                className="text-amber-800 hover:text-black cursor-pointer"
                aria-label="Dismiss extraction notices"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <ul className="list-disc pl-4 space-y-0.5">
              {extractionWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Optional PDF Scanned / Unextracted Pages Fallback Bar */}
        {activePdfContext && activePdfContext.pages.some((p) => p.canRenderAsFallback) && (
          <div className="p-3.5 bg-white border border-[#DCDCDC] space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-black">
                  Render Scanned or Composite PDF Pages (Optional)
                </p>
                <p className="text-[11px] text-neutral-600 mt-0.5">
                  Text-only pages (covers, size charts) are never uploaded automatically. Select any scanned product page below to render it as a previewable image.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePdfContext(null)}
                className="text-neutral-500 hover:text-black cursor-pointer"
                aria-label="Close scanned page selector"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {activePdfContext.pages
                .filter((p) => p.canRenderAsFallback)
                .map((p) => {
                  const checked = selectedRenderPages.includes(p.pageNumber);
                  return (
                    <button
                      key={p.pageNumber}
                      type="button"
                      onClick={() =>
                        setSelectedRenderPages((prev) =>
                          prev.includes(p.pageNumber)
                            ? prev.filter((n) => n !== p.pageNumber)
                            : [...prev, p.pageNumber]
                        )
                      }
                      className={`px-2.5 py-1.5 text-[11px] font-mono tabular-nums border transition-colors cursor-pointer whitespace-nowrap ${
                        checked
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-neutral-800 border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      Page {p.pageNumber}
                      {p.likelyTextOnly ? ' (Text/Chart)' : ' (Scanned)'}
                    </button>
                  );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={selectedRenderPages.length === 0 || extractionBusy}
                onClick={() => void handleRenderSelectedPdfPages()}
                className="px-3.5 py-1.5 bg-black text-white text-xs font-medium disabled:opacity-40 hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                Render Selected Pages ({selectedRenderPages.length})
              </button>
              <span className="text-[11px] text-neutral-500">
                Rendered pages appear in the preview queue below before uploading.
              </span>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STAGED PREVIEW & IMPORT QUEUE (REVIEW -> REORDER -> UPLOAD)       */}
        {/* ================================================================= */}
        {stagedImages.length > 0 && (
          <div className="pt-3 border-t border-[#E2E2E2] space-y-3">
            {/* Queue Summary & Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-black">
                  Import Preview Queue — Review, Select &amp; Reorder Before Uploading
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-600">
                  <span>{stagedImages.length} found</span>
                  <span aria-hidden="true">·</span>
                  <span className={exceedsGalleryLimit ? 'text-red-700 font-semibold' : 'text-black font-semibold'}>
                    {selectedStagedCount} selected
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {remainingSlots} gallery slot{remainingSlots === 1 ? '' : 's'} remaining
                  </span>
                </div>
                {extractionSummary && (
                  <p className="mt-0.5 text-[11px] text-neutral-500">{extractionSummary}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isUploadingAny || remainingSlots === 0}
                  onClick={handleAutoSelectUpToLimit}
                  className="px-2.5 py-1.5 text-[11px] font-medium border border-[#D4D4D4] bg-white hover:border-black disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Select First {Math.min(stagedImages.length, remainingSlots)}
                </button>
                <button
                  type="button"
                  disabled={isUploadingAny}
                  onClick={handleDeselectAllStaged}
                  className="px-2.5 py-1.5 text-[11px] font-medium border border-[#D4D4D4] bg-white hover:border-black disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Deselect All
                </button>
                <button
                  type="button"
                  disabled={isUploadingAny}
                  onClick={handleClearStaging}
                  className="px-2.5 py-1.5 text-[11px] font-medium border border-[#D4D4D4] bg-white text-neutral-700 hover:border-black hover:text-black disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Clear Queue
                </button>
              </div>
            </div>

            {/* Gallery Limit Exceeded Warning */}
            {exceedsGalleryLimit && (
              <div
                role="alert"
                className="p-2.5 bg-red-50 border border-red-300 text-[11px] text-red-900 flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  Selection exceeds gallery limit: <strong>{selectedStagedCount}</strong> selected,
                  but only <strong>{remainingSlots}</strong> slot{remainingSlots === 1 ? '' : 's'}{' '}
                  left (max 10 photos). Deselect {selectedStagedCount - remainingSlots} image(s) to
                  choose which ones to upload.
                </span>
                {remainingSlots > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoSelectUpToLimit}
                    className="px-2.5 py-1 bg-red-800 text-white text-[11px] font-medium hover:bg-red-900 cursor-pointer whitespace-nowrap"
                  >
                    Keep First {remainingSlots}
                  </button>
                )}
              </div>
            )}

            {/* Staged Image Preview Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {stagedImages.map((item, idx) => {
                const isDragOver = dragOverStagedIdx === idx && draggedStagedIdx !== idx;
                return (
                  <div
                    key={item.id}
                    draggable={!isUploadingAny}
                    onDragStart={() => setDraggedStagedIdx(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverStagedIdx !== idx) setDragOverStagedIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverStagedIdx === idx) setDragOverStagedIdx(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedStagedIdx !== null) {
                        reorderStagedImages(draggedStagedIdx, idx);
                      }
                      setDraggedStagedIdx(null);
                      setDragOverStagedIdx(null);
                    }}
                    onDragEnd={() => {
                      setDraggedStagedIdx(null);
                      setDragOverStagedIdx(null);
                    }}
                    className={`bg-white flex flex-col transition-all ${
                      item.selected
                        ? 'border-2 border-black'
                        : 'border border-[#DCDCDC] opacity-75 hover:opacity-100'
                    } ${isDragOver ? 'ring-2 ring-black ring-offset-2' : ''}`}
                  >
                    {/* Top Select & Drag Bar */}
                    <div className="px-2 py-1.5 bg-[#F8F8F8] border-b border-[#EFEFEF] flex items-center justify-between gap-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none min-w-0">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          disabled={isUploadingAny}
                          onChange={() => toggleStagedSelection(item.id)}
                          className="accent-black shrink-0"
                        />
                        <GripVertical className="w-3 h-3 text-neutral-400 shrink-0 cursor-grab" />
                        <span className="text-[10px] font-mono tabular-nums font-semibold text-black">
                          #{idx + 1}
                        </span>
                      </label>
                      <button
                        type="button"
                        disabled={isUploadingAny}
                        onClick={() => removeStagedItem(item.id)}
                        aria-label={`Remove ${item.filename} from queue`}
                        className="w-5 h-5 text-neutral-500 hover:bg-black hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Preview Thumbnail */}
                    <button
                      type="button"
                      disabled={isUploadingAny}
                      onClick={() => toggleStagedSelection(item.id)}
                      className="relative aspect-[3/4] w-full bg-[#F4F4F4] overflow-hidden cursor-pointer text-left"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.filename}
                        draggable={false}
                        className="w-full h-full object-cover object-center"
                      />
                      {item.uploadState === 'uploading' && (
                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center p-2 text-white">
                          <Loader2 className="w-4 h-4 animate-spin mb-1" />
                          <span className="text-[11px] font-mono tabular-nums font-semibold">
                            {item.uploadPercent}%
                          </span>
                          <div className="w-full h-1 bg-white/30 mt-1.5">
                            <div
                              className="h-full bg-white transition-all"
                              style={{ width: `${item.uploadPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                      {item.uploadState === 'error' && (
                        <div className="absolute inset-x-0 bottom-0 bg-red-800/95 text-white px-2 py-1 text-[10px] leading-tight">
                          Upload failed
                        </div>
                      )}
                    </button>

                    {/* Metadata & Reorder Footer */}
                    <div className="p-2 space-y-1.5 border-t border-[#EFEFEF]">
                      <p
                        className="text-[11px] font-medium text-black truncate"
                        title={item.filename}
                      >
                        {item.filename}
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-neutral-500 truncate">
                        {item.sourceDetail}
                        {item.width > 0 && item.height > 0
                          ? ` · ${item.width}×${item.height}`
                          : ''}
                        {' · '}
                        {formatFileSize(item.sizeBytes)}
                      </p>
                      {item.uploadError && (
                        <p className="text-[10px] text-red-700 leading-snug break-words">
                          {item.uploadError}
                        </p>
                      )}
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          disabled={idx === 0 || isUploadingAny}
                          onClick={() => reorderStagedImages(idx, idx - 1)}
                          aria-label="Move staged image left"
                          title="Move Left"
                          className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === stagedImages.length - 1 || isUploadingAny}
                          onClick={() => reorderStagedImages(idx, idx + 1)}
                          aria-label="Move staged image right"
                          title="Move Right"
                          className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Primary Upload Action Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={
                  analyzingColors || extractionBusy || selectedStagedCount === 0
                }
                onClick={() => void refreshSuggestionsFromStaged(stagedImages, maxDetectedColors, false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D4D4D4] bg-white text-xs font-medium text-black hover:border-black disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                {analyzingColors ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Palette className="w-3.5 h-3.5" />
                )}
                <span>Re-Analyze Selected Colours</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {failedStagedCount > 0 && !isUploadingAny && (
                  <button
                    type="button"
                    onClick={() => void handleUploadSelectedStaged(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-700 bg-white text-red-800 text-xs font-medium hover:bg-red-50 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Failed ({failedStagedCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={
                    selectedStagedCount === 0 ||
                    exceedsGalleryLimit ||
                    isUploadingAny ||
                    extractionBusy
                  }
                  onClick={() => void handleUploadSelectedStaged(false)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {isUploadingAny ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isUploadingAny
                      ? 'Uploading to Cloudinary...'
                      : `Upload Selected (${selectedStagedCount}) to Cloudinary`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* EXISTING UPLOADED CLOUDINARY GALLERY (100% PRESERVED)             */}
        {/* ================================================================= */}
        {photos.length > 0 && (() => {
          const previewPhoto = photos[safePreviewIdx];
          return (
            <div className="space-y-3 pt-3 border-t border-[#E2E2E2]">
              {previewPhoto && (
                <div className="bg-white border border-[#E0E0E0] p-3 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                  <div className="relative w-full sm:w-44 aspect-[3/4] bg-[#F4F4F4] border border-[#E5E5E5] overflow-hidden shrink-0">
                    <img
                      src={previewPhoto.url}
                      alt={`${productName || 'Product'} — ${previewPhoto.angle}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-black text-white text-[10px] font-mono uppercase">
                      {formatOrdinalPosition(safePreviewIdx)}
                      {safePreviewIdx === 0 ? ' · Main' : ''}
                    </span>
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-mono tabular-nums text-neutral-500">
                          Uploaded Gallery · {safePreviewIdx + 1} of {photos.length}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-black">
                          {formatOrdinalPosition(safePreviewIdx)} Photograph — {previewPhoto.angle}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {onOpenImageStudio && (
                          <>
                            <button
                              type="button"
                              onClick={() => onOpenImageStudio(safePreviewIdx, 'editor')}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-black text-white text-[11px] font-medium hover:bg-neutral-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Crop className="w-3 h-3" />
                              <span>Edit Crop &amp; Focal</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenImageStudio(safePreviewIdx, 'inspect')}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#D4D4D4] text-black text-[11px] font-medium hover:border-black transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Inspect Image</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={isUploadingAny || extractionBusy}
                          onClick={() => triggerReplaceGalleryPhoto(safePreviewIdx)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#D4D4D4] text-black text-[11px] font-medium hover:border-black transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
                        >
                          <Replace className="w-3 h-3" />
                          <span>Replace Photo</span>
                        </button>
                        {safePreviewIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetMainProductPhoto(safePreviewIdx)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-black text-black text-[11px] font-medium hover:bg-black hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Star className="w-3 h-3" />
                            <span>Set as 1st (Main Image)</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                        Angle / View Label
                      </label>
                      <select
                        aria-label="Selected photograph angle label"
                        value={previewPhoto.angle}
                        onChange={(e) => {
                          const nextAngle = e.target.value;
                          onUpdatePhotos((prev) =>
                            prev.map((p, i) =>
                              i === safePreviewIdx ? { ...p, angle: nextAngle } : p
                            )
                          );
                          onMarkGalleryDirty();
                        }}
                        className="w-full sm:max-w-xs px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white focus:border-black focus:outline-none"
                      >
                        {PRODUCT_IMAGE_ANGLES.map((angle) => (
                          <option key={angle} value={angle}>
                            {angle}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={safePreviewIdx === 0}
                        onClick={() => setSelectedPhotoIdx((i) => Math.max(0, i - 1))}
                        className="px-2.5 py-1 border border-[#D4D4D4] bg-white text-[11px] disabled:opacity-35 hover:border-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev Preview</span>
                      </button>
                      <button
                        type="button"
                        disabled={safePreviewIdx === photos.length - 1}
                        onClick={() =>
                          setSelectedPhotoIdx((i) => Math.min(photos.length - 1, i + 1))
                        }
                        className="px-2.5 py-1 border border-[#D4D4D4] bg-white text-[11px] disabled:opacity-35 hover:border-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Next Preview</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Horizontal Scrollable Thumbnail Strip with Drag-and-Drop & Move Left/Right */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-600 font-medium">
                    Product Gallery — Drag thumbnails or use arrows to reorder (1st image is storefront cover)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => scrollAdminGallery(-1)}
                      aria-label="Scroll gallery left"
                      className="w-7 h-7 border border-[#D4D4D4] bg-white inline-flex items-center justify-center hover:border-black cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollAdminGallery(1)}
                      aria-label="Scroll gallery right"
                      className="w-7 h-7 border border-[#D4D4D4] bg-white inline-flex items-center justify-center hover:border-black cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  ref={adminGalleryScrollRef}
                  className="flex items-stretch gap-3 overflow-x-auto scroll-smooth pb-2 pt-0.5"
                >
                  {photos.map((photo, idx) => {
                    const isSelected = safePreviewIdx === idx;
                    const isDragOver = dragOverPhotoIdx === idx && draggedPhotoIdx !== idx;
                    return (
                      <div
                        key={`${photo.url}-${idx}`}
                        draggable
                        onDragStart={() => setDraggedPhotoIdx(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverPhotoIdx !== idx) setDragOverPhotoIdx(idx);
                        }}
                        onDragLeave={() => {
                          if (dragOverPhotoIdx === idx) setDragOverPhotoIdx(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedPhotoIdx !== null) {
                            handleReorderProductPhoto(draggedPhotoIdx, idx);
                          }
                          setDraggedPhotoIdx(null);
                          setDragOverPhotoIdx(null);
                        }}
                        onDragEnd={() => {
                          setDraggedPhotoIdx(null);
                          setDragOverPhotoIdx(null);
                        }}
                        className={`w-40 sm:w-44 shrink-0 bg-white flex flex-col transition-all ${
                          isSelected
                            ? 'border-2 border-black shadow-sm'
                            : 'border border-[#DCDCDC] hover:border-neutral-500'
                        } ${isDragOver ? 'ring-2 ring-black ring-offset-2' : ''} ${
                          draggedPhotoIdx === idx ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="px-2 py-1 bg-[#F8F8F8] border-b border-[#EFEFEF] flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing">
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold text-black">
                            <GripVertical className="w-3 h-3 text-neutral-400" />
                            <span>{formatOrdinalPosition(idx)}</span>
                            {idx === 0 && (
                              <span className="ml-0.5 px-1 py-0.2 bg-black text-white text-[9px] uppercase">
                                Main
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            disabled={busyAction === `delete-photo-${idx}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRemoveProductPhoto(idx);
                            }}
                            className="w-5 h-5 text-neutral-500 hover:bg-black hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                            aria-label={`Remove ${formatOrdinalPosition(idx)} photograph`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedPhotoIdx(idx)}
                          className="relative aspect-[3/4] w-full bg-[#F4F4F4] overflow-hidden cursor-pointer text-left"
                        >
                          <img
                            src={photo.url}
                            alt={`${productName || 'Product'} — ${photo.angle}`}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="w-full h-full object-cover object-center"
                          />
                        </button>

                        <div className="p-2 space-y-1.5 bg-white border-t border-[#EFEFEF]">
                          <p
                            className="text-[10px] font-medium text-black truncate"
                            title={photo.angle}
                          >
                            {photo.angle}
                          </p>
                          <select
                            aria-label={`Angle label for ${formatOrdinalPosition(idx)} photograph`}
                            value={photo.angle}
                            onChange={(e) => {
                              const nextAngle = e.target.value;
                              onUpdatePhotos((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, angle: nextAngle } : p))
                              );
                              onMarkGalleryDirty();
                            }}
                            className="w-full px-1.5 py-1 text-[10px] font-mono border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                          >
                            {PRODUCT_IMAGE_ANGLES.map((angle) => (
                              <option key={angle} value={angle}>
                                {angle}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center justify-between gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleReorderProductPhoto(idx, idx - 1)}
                              aria-label="Move photo left"
                              title="Move Left"
                              className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleSetMainProductPhoto(idx)}
                                title="Make 1st (Main Image)"
                                className="px-1.5 py-1 border border-[#E0E0E0] text-[9px] font-mono uppercase hover:border-black hover:bg-black hover:text-white cursor-pointer"
                              >
                                1st
                              </button>
                            ) : (
                              <span className="px-1.5 py-1 text-[9px] font-mono uppercase text-neutral-500">
                                Cover
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={idx === photos.length - 1}
                              onClick={() => handleReorderProductPhoto(idx, idx + 1)}
                              aria-label="Move photo right"
                              title="Move Right"
                              className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>

                          {onOpenImageStudio && (
                            <div className="grid grid-cols-2 gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => onOpenImageStudio(idx, 'editor')}
                                className="py-1 border border-[#DCDCDC] bg-[#FAFAFA] hover:bg-black hover:text-white hover:border-black text-[10px] font-mono inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                              >
                                <Crop className="w-2.5 h-2.5" />
                                <span>Studio</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenImageStudio(idx, 'inspect')}
                                className="py-1 border border-[#DCDCDC] bg-[#FAFAFA] hover:bg-black hover:text-white hover:border-black text-[10px] font-mono inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                              >
                                <Eye className="w-2.5 h-2.5" />
                                <span>Inspect</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* ===================================================================== */}
      {/* INTELLIGENT COLOUR SWATCHES (AUTO PIXEL EXTRACTION + MANUAL EDITOR)   */}
      {/* ===================================================================== */}
      <div className="sm:col-span-2 space-y-4 border border-[#E2E2E2] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-black tracking-tight">
              Colour Swatches &amp; Automatic Pixel Detection
            </h4>
            <p className="mt-0.5 text-[11px] text-neutral-600">
              Dominant garment colours are sampled directly from uploaded image pixels. Saved swatches are never overwritten without your confirmation.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-neutral-600">
            <span>
              Saved: <strong className="text-black">{colours.length}</strong> / {MAX_FIRESTORE_COLOURS}
            </span>
            <span aria-hidden="true">·</span>
            <label className="inline-flex items-center gap-1.5">
              <span>Detect up to</span>
              <select
                aria-label="Maximum automatic colour suggestions"
                value={maxDetectedColors}
                onChange={(e) => handleMaxColorCountChange(Number(e.target.value))}
                className="px-1.5 py-0.5 border border-[#D4D4D4] bg-white text-black font-mono text-[11px]"
              >
                {[3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Non-Destructive Confirmation Banner When Replacing a Photo */}
        {replaceSwatchConfirmOpen && suggestedColors.length > 0 && (
          <div
            role="alert"
            className="p-3 bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <p className="font-semibold">Updated colours detected from replacement photograph</p>
              <p className="text-[11px] text-amber-900 mt-0.5">
                {replaceSwatchTriggerReason} Keep your {colours.length} existing saved swatch
                {colours.length === 1 ? '' : 'es'}, or replace them with the {suggestedColors.length}{' '}
                newly detected colours?
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setReplaceSwatchConfirmOpen(false)}
                className="px-3 py-1.5 bg-white border border-amber-400 text-amber-950 text-[11px] font-medium hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                Keep Existing Swatches
              </button>
              <button
                type="button"
                onClick={handleConfirmReplaceSavedSwatches}
                className="px-3 py-1.5 bg-black text-white text-[11px] font-semibold hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
              >
                Replace Saved Swatches
              </button>
            </div>
          </div>
        )}

        {/* Automatic Detected Colour Suggestions */}
        {(analyzingColors || suggestedColors.length > 0) && (
          <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-black">
                {analyzingColors ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {analyzingColors
                    ? 'Analysing image pixels for dominant garment colours...'
                    : `Detected Dominant Colours (${suggestedColors.length})`}
                </span>
              </span>
              {suggestedColors.length > 0 && !analyzingColors && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddAllSuggestedColors}
                    className="px-2.5 py-1 bg-black text-white text-[11px] font-medium hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
                  >
                    Add All New to Swatches
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuggestedColors([])}
                    className="px-2 py-1 text-[11px] text-neutral-600 hover:text-black cursor-pointer whitespace-nowrap"
                  >
                    Dismiss All
                  </button>
                </div>
              )}
            </div>

            {suggestedColors.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {suggestedColors.map((suggestion) => {
                  const alreadyAdded = isColorAlreadyInSwatches(suggestion.hex);
                  return (
                    <div
                      key={suggestion.id}
                      className="p-2.5 bg-[#FAFAFA] border border-[#E0E0E0] flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-8 h-8 shrink-0 border border-black/15"
                          style={{ backgroundColor: suggestion.hex }}
                          title={suggestion.hex}
                        />
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            aria-label={`Edit suggested colour name for ${suggestion.hex}`}
                            value={suggestion.name}
                            maxLength={60}
                            onChange={(e) => {
                              const nextName = e.target.value;
                              setSuggestedColors((prev) =>
                                prev.map((c) =>
                                  c.id === suggestion.id ? { ...c, name: nextName } : c
                                )
                              );
                            }}
                            className="w-full px-2 py-1 text-xs font-medium text-black bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                          />
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono tabular-nums text-neutral-500">
                            <span>{suggestion.hex}</span>
                            <span aria-hidden="true">·</span>
                            <span>{suggestion.coverage}% fabric</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          disabled={alreadyAdded || colours.length >= MAX_FIRESTORE_COLOURS}
                          onClick={() => handleAddSuggestedColor(suggestion)}
                          className={`flex-1 py-1.5 px-2 text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                            alreadyAdded
                              ? 'bg-neutral-100 text-neutral-500 border border-[#E5E5E5] cursor-default'
                              : 'bg-white text-black border border-black hover:bg-black hover:text-white cursor-pointer'
                          }`}
                        >
                          {alreadyAdded ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>In Swatches</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" />
                              <span>Add Swatch</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSuggestedColors((prev) =>
                              prev.filter((c) => c.id !== suggestion.id)
                            )
                          }
                          aria-label={`Remove ${suggestion.name} suggestion`}
                          title="Remove suggestion"
                          className="p-1.5 border border-[#DCDCDC] bg-white text-neutral-500 hover:border-black hover:text-black cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Saved Product Swatches (Editable Inline) */}
        <div className="space-y-2 pt-2 border-t border-[#EFEFEF]">
          <p className="text-[11px] font-medium text-neutral-700">
            Active Product Colour Swatches (Saved to Firestore)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {colours.map((col, idx) => (
              <div
                key={`saved-${idx}`}
                className="flex items-center gap-2 px-2.5 py-2 border border-[#DCDCDC] bg-white"
              >
                <input
                  type="color"
                  aria-label={`Pick colour for ${col.name}`}
                  value={/^#[0-9a-fA-F]{6}$/.test(col.hex) ? col.hex : '#141414'}
                  onChange={(e) => {
                    const nextHex = e.target.value.toUpperCase();
                    onUpdateColours((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, hex: nextHex } : c))
                    );
                  }}
                  className="w-7 h-7 border border-[#D4D4D4] cursor-pointer shrink-0 p-0 bg-transparent"
                />
                <input
                  type="text"
                  aria-label={`Edit swatch name ${idx + 1}`}
                  value={col.name}
                  maxLength={60}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    onUpdateColours((prev) =>
                      prev.map((c, i) => (i === idx ? { ...c, name: nextName } : c))
                    );
                  }}
                  className="flex-1 min-w-0 px-2 py-1 text-xs text-black border border-transparent hover:border-[#DCDCDC] focus:border-black focus:outline-none"
                />
                <span className="text-[10px] font-mono tabular-nums text-neutral-500 shrink-0">
                  {col.hex.toUpperCase()}
                </span>
                {colours.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateColours((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label={`Remove ${col.name} swatch`}
                    className="p-1 text-neutral-400 hover:text-black cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Manual Colour Picker & Name Input */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1">
            <div className="flex items-center gap-1.5 border border-[#D4D4D4] px-2 py-1 bg-white">
              <input
                type="color"
                aria-label="Manual colour picker"
                value={newColourHex}
                onChange={(e) => setNewColourHex(e.target.value.toUpperCase())}
                className="w-7 h-6 border-0 cursor-pointer bg-transparent p-0"
              />
              <span className="text-[11px] font-mono tabular-nums text-neutral-700 w-[62px]">
                {newColourHex.toUpperCase()}
              </span>
            </div>
            <input
              type="text"
              value={newColourName}
              maxLength={60}
              onChange={(e) => setNewColourName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddManualColour();
                }
              }}
              placeholder="Manual colour name (e.g., Navy Blue, Charcoal Slate)"
              className="flex-1 min-w-[180px] px-3 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
            <button
              type="button"
              disabled={!newColourName.trim() || colours.length >= MAX_FIRESTORE_COLOURS}
              onClick={handleAddManualColour}
              className="px-3.5 py-1.5 border border-black text-black text-xs font-medium hover:bg-black hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap transition-colors"
            >
              Add Colour
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
