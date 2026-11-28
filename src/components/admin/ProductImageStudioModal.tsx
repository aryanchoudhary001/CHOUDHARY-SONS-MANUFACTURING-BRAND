import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Crosshair,
  Eye,
  FlipHorizontal,
  FlipVertical,
  GripVertical,
  ImagePlus,
  Layers,
  Loader2,
  Monitor,
  RefreshCw,
  Replace,
  RotateCcw,
  RotateCw,
  Sliders,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  ImageCropRatioPreset,
  Product,
  ProductAspectRatioOption,
  ProductDisplayAlignment,
  ProductImageDisplaySettings,
  ProductImageEditConfig,
  ProductImageStudioConfig,
  ProductImageStudioItem,
} from '../../types';
import {
  CROP_RATIO_OPTIONS,
  DEFAULT_IMAGE_EDIT_CONFIG,
  STUDIO_BACKGROUND_PRESETS,
  buildCloudinaryEditedUrl,
  clampNum,
  describeImageDimensions,
  getAlignmentFocalPoint,
  isCloudinaryDeliveryUrl,
  normalizeImageEditConfig,
  normalizeProductDisplaySettings,
  normalizeProductImageStudio,
  probeRemoteImageMetadata,
  resolveProductImagePresentation,
  stripCloudinaryTransforms,
} from '../../lib/productImageStudio';
import {
  PRODUCT_IMAGE_ANGLES,
  deleteImageFromCloudinary,
  formatOrdinalPosition,
  normalizeProductImageAngle,
  uploadImageToCloudinary,
} from '../../lib/cloudinary';
import {
  MAX_CLOUDINARY_IMAGE_BYTES,
  MAX_GALLERY_IMAGES,
  formatFileSize,
  validateImageFile,
} from '../../lib/imageFileValidation';
import { ProductCard } from '../ProductCard';

export type StudioTabId = 'editor' | 'inspect' | 'preview' | 'display';

interface ProductImageStudioModalProps {
  open: boolean;
  product: Product;
  initialPhotoIndex?: number;
  initialTab?: StudioTabId;
  showPublishButton?: boolean;
  onClose: () => void;
  onSaveDraft: (
    nextStudio: ProductImageStudioConfig,
    synced: { images: string[]; imagePublicIds: string[]; imageAngles: string[] }
  ) => Promise<void> | void;
  onPublish?: (
    nextStudio: ProductImageStudioConfig,
    synced: { images: string[]; imagePublicIds: string[]; imageAngles: string[] }
  ) => Promise<void> | void;
  onNotify?: (message: string) => void;
}

type DragInteraction =
  | {
      kind: 'move-crop' | 'resize-nw' | 'resize-ne' | 'resize-sw' | 'resize-se' | 'draw-crop';
      startClientX: number;
      startClientY: number;
      startBox: { x: number; y: number; width: number; height: number };
      startPctX: number;
      startPctY: number;
    }
  | {
      kind: 'focal-desktop' | 'focal-mobile';
    };

function buildSyncedArrays(items: ProductImageStudioItem[]) {
  const sliced = items.slice(0, MAX_GALLERY_IMAGES);
  return {
    images: sliced.map((it) => it.editedUrl || it.originalUrl),
    imagePublicIds: sliced.map((it) => it.originalPublicId || ''),
    imageAngles: sliced.map((it, idx) => normalizeProductImageAngle(it.angle, idx)),
  };
}

function getDisplayAspectClass(ratio: ProductAspectRatioOption | 'auto'): string {
  switch (ratio) {
    case '4/5':
      return 'aspect-[4/5]';
    case '1/1':
      return 'aspect-square';
    case '4/3':
      return 'aspect-[4/3]';
    case '3/4':
    case 'auto':
    default:
      return 'aspect-[3/4]';
  }
}

export const ProductImageStudioModal: React.FC<ProductImageStudioModalProps> = ({
  open,
  product,
  initialPhotoIndex = 0,
  initialTab = 'editor',
  showPublishButton = true,
  onClose,
  onSaveDraft,
  onPublish,
  onNotify,
}) => {
  const [studio, setStudio] = useState<ProductImageStudioConfig>(() =>
    normalizeProductImageStudio(product, product.imageStudio)
  );
  const [activeTab, setActiveTab] = useState<StudioTabId>(initialTab);
  const [selectedIdx, setSelectedIdx] = useState<number>(initialPhotoIndex);
  const [stageMode, setStageMode] = useState<'crop' | 'focal-desktop' | 'focal-mobile'>('crop');
  const [previewContext, setPreviewContext] = useState<
    'all' | 'featured' | 'shop' | 'category' | 'pdp' | 'viewport'
  >('all');
  const [saving, setSaving] = useState<'save' | 'publish' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleteConfirmIdx, setDeleteConfirmIdx] = useState<number | null>(null);
  const [deletingIdx, setDeletingIdx] = useState<number | null>(null);
  const [draggedThumbIdx, setDraggedThumbIdx] = useState<number | null>(null);
  const [dragOverThumbIdx, setDragOverThumbIdx] = useState<number | null>(null);
  const [studioNotice, setStudioNotice] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [metaMap, setMetaMap] = useState<
    Record<string, { width: number; height: number; sizeBytes?: number }>
  >({});

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceSlotRef = useRef<number>(0);

  // Sync on open / product switch
  useEffect(() => {
    if (!open) return;
    const normalized = normalizeProductImageStudio(product, product.imageStudio);
    setStudio(normalized);
    setActiveTab(initialTab);
    setSelectedIdx(
      Math.max(0, Math.min(initialPhotoIndex, Math.max(0, normalized.items.length - 1)))
    );
    setDeleteConfirmIdx(null);
    setStudioNotice(null);
  }, [open, product, initialPhotoIndex, initialTab]);

  // Escape key closes modal unless currently saving
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, uploading, onClose]);

  const safeIdx =
    studio.items.length > 0 ? Math.min(selectedIdx, studio.items.length - 1) : 0;
  const activeItem: ProductImageStudioItem | undefined = studio.items[safeIdx];

  // Probe natural dimensions for active item (original + edited) and gallery items
  useEffect(() => {
    if (!open || studio.items.length === 0) return;
    let cancelled = false;
    const urlsToProbe = new Set<string>();
    studio.items.forEach((it) => {
      if (it.originalUrl && !metaMap[it.originalUrl]) urlsToProbe.add(it.originalUrl);
      if (it.editedUrl && !metaMap[it.editedUrl]) urlsToProbe.add(it.editedUrl);
    });
    if (urlsToProbe.size === 0) return;

    (async () => {
      const updates: Record<string, { width: number; height: number; sizeBytes?: number }> = {};
      for (const u of Array.from(urlsToProbe)) {
        const dims = await probeRemoteImageMetadata(u);
        if (cancelled) return;
        let sizeBytes: number | undefined;
        try {
          const headRes = await fetch(u, { method: 'HEAD' });
          const len = headRes.headers.get('content-length');
          if (len && Number(len) > 0) sizeBytes = Number(len);
        } catch {
          // Ignore CORS HEAD restriction silently
        }
        updates[u] = { ...dims, sizeBytes };
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setMetaMap((prev) => ({ ...prev, ...updates }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, studio.items, metaMap]);

  // Build live preview Product object reflecting unsaved Studio edits immediately
  const livePreviewProduct: Product = useMemo(() => {
    const synced = buildSyncedArrays(studio.items);
    return {
      ...product,
      images: synced.images,
      imagePublicIds: synced.imagePublicIds,
      imageAngles: synced.imageAngles,
      imageUrl: synced.images[0] || product.imageUrl,
      imageStudio: studio,
    };
  }, [product, studio]);

  if (!open) return null;

  const updateStudioItem = (
    idx: number,
    updater: (item: ProductImageStudioItem) => ProductImageStudioItem
  ) => {
    setStudio((prev) => {
      const nextItems = prev.items.map((item, i) => {
        if (i !== idx) return { ...item, isPrimary: i === 0 };
        const updated = updater(item);
        const normalizedEdit = normalizeImageEditConfig(updated.edit);
        const rebuiltUrl = buildCloudinaryEditedUrl(updated.originalUrl, normalizedEdit);
        return {
          ...updated,
          isPrimary: i === 0,
          edit: normalizedEdit,
          editedUrl: rebuiltUrl || updated.originalUrl,
          updatedAt: new Date().toISOString(),
        };
      });
      return {
        ...prev,
        items: nextItems,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const updateActiveEdit = (
    updater: (edit: ProductImageEditConfig) => ProductImageEditConfig
  ) => {
    if (!activeItem) return;
    updateStudioItem(safeIdx, (item) => ({
      ...item,
      edit: updater(item.edit),
    }));
  };

  const updateDisplay = (
    updater: (display: ProductImageDisplaySettings) => ProductImageDisplaySettings
  ) => {
    setStudio((prev) => ({
      ...prev,
      display: normalizeProductDisplaySettings(updater(prev.display)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const getActiveRatioNumber = (): number | null => {
    if (!activeItem) return null;
    const preset = activeItem.edit.cropRatio;
    if (preset === 'original' || preset === 'custom') return null;
    const found = CROP_RATIO_OPTIONS.find((r) => r.id === preset);
    return found?.ratio ?? null;
  };

  const handleSelectCropRatio = (preset: ImageCropRatioPreset) => {
    if (!activeItem) return;
    if (preset === 'original') {
      updateActiveEdit((edit) => ({
        ...edit,
        cropRatio: 'original',
        cropArea: { x: 0, y: 0, width: 100, height: 100 },
      }));
      return;
    }
    if (preset === 'custom') {
      updateActiveEdit((edit) => ({
        ...edit,
        cropRatio: 'custom',
      }));
      return;
    }

    const targetRatio = CROP_RATIO_OPTIONS.find((r) => r.id === preset)?.ratio || 1;
    const origMeta = metaMap[activeItem.originalUrl];
    const natW = origMeta?.width || activeItem.width || 1000;
    const natH = origMeta?.height || activeItem.height || 1000;
    const imgAspect = natW > 0 && natH > 0 ? natW / natH : 1;

    // Convert target real pixel aspect ratio into % box relative to image aspect ratio
    const pctRatio = targetRatio / imgAspect;
    let width = 100;
    let height = 100 / pctRatio;
    if (height > 100) {
      height = 100;
      width = 100 * pctRatio;
    }
    width = clampNum(width, 10, 100, 100);
    height = clampNum(height, 10, 100, 100);
    const x = Number(((100 - width) / 2).toFixed(2));
    const y = Number(((100 - height) / 2).toFixed(2));

    updateActiveEdit((edit) => ({
      ...edit,
      cropRatio: preset,
      cropArea: {
        x,
        y,
        width: Number(width.toFixed(2)),
        height: Number(height.toFixed(2)),
      },
    }));
  };

  const handleResetCropOnly = () => {
    if (!activeItem) return;
    updateActiveEdit((edit) => ({
      ...edit,
      cropRatio: 'original',
      cropArea: { x: 0, y: 0, width: 100, height: 100 },
      zoom: 1,
    }));
    setStudioNotice({ type: 'info', text: 'Crop & zoom reset for current photograph.' });
  };

  const handleRestoreOriginalImage = () => {
    if (!activeItem) return;
    updateStudioItem(safeIdx, (item) => ({
      ...item,
      edit: { ...DEFAULT_IMAGE_EDIT_CONFIG },
      editedUrl: stripCloudinaryTransforms(item.originalUrl),
    }));
    setStudioNotice({
      type: 'success',
      text: 'Restored uncropped original photograph for this slot.',
    });
  };

  const handleMovePhoto = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= studio.items.length ||
      toIdx >= studio.items.length
    ) {
      return;
    }
    setStudio((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return {
        ...prev,
        items: next.map((it, idx) => ({ ...it, isPrimary: idx === 0 })),
        updatedAt: new Date().toISOString(),
      };
    });
    setSelectedIdx(toIdx);
  };

  const handleSetPrimary = (idx: number) => {
    if (idx <= 0 || idx >= studio.items.length) return;
    handleMovePhoto(idx, 0);
    setStudioNotice({
      type: 'success',
      text: 'Set selected photograph as Primary Storefront Cover (Slot #1).',
    });
  };

  const handleUploadNewPhotos = async (files: File[]) => {
    if (!files.length || uploading) return;
    const remaining = MAX_GALLERY_IMAGES - studio.items.length;
    if (remaining <= 0) {
      setStudioNotice({
        type: 'error',
        text: `Gallery already has ${MAX_GALLERY_IMAGES} images. Remove or replace an existing image first.`,
      });
      return;
    }
    const batch = files.slice(0, remaining);
    setUploading(true);
    setStudioNotice({ type: 'info', text: `Uploading ${batch.length} photograph(s)...` });
    try {
      const uploadedItems: ProductImageStudioItem[] = [];
      for (let i = 0; i < batch.length; i++) {
        const f = batch[i];
        const check = await validateImageFile(f, MAX_CLOUDINARY_IMAGE_BYTES);
        if (!check.valid) {
          setStudioNotice({ type: 'error', text: check.error || `Invalid file: ${f.name}` });
          continue;
        }
        const res = await uploadImageToCloudinary('products', f);
        const dims = await probeRemoteImageMetadata(res.url);
        const nextIdx = studio.items.length + uploadedItems.length;
        uploadedItems.push({
          id: `img-${Date.now()}-${i}`,
          originalUrl: res.url,
          originalPublicId: res.publicId,
          editedUrl: res.url,
          angle: normalizeProductImageAngle('', nextIdx),
          width: dims.width || undefined,
          height: dims.height || undefined,
          sizeBytes: f.size,
          isPrimary: nextIdx === 0,
          edit: { ...DEFAULT_IMAGE_EDIT_CONFIG },
          updatedAt: new Date().toISOString(),
        });
      }
      if (uploadedItems.length > 0) {
        setStudio((prev) => {
          const next = [...prev.items, ...uploadedItems].slice(0, MAX_GALLERY_IMAGES);
          return {
            ...prev,
            items: next.map((it, idx) => ({ ...it, isPrimary: idx === 0 })),
            updatedAt: new Date().toISOString(),
          };
        });
        setSelectedIdx(studio.items.length);
        setStudioNotice({
          type: 'success',
          text: `Uploaded ${uploadedItems.length} original photograph(s) to Cloudinary.`,
        });
      }
    } catch (err) {
      setStudioNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cloudinary upload failed.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleReplacePhoto = async (file: File | null) => {
    const slot = replaceSlotRef.current;
    if (!file || slot < 0 || slot >= studio.items.length || uploading) return;
    const check = await validateImageFile(file, MAX_CLOUDINARY_IMAGE_BYTES);
    if (!check.valid) {
      setStudioNotice({ type: 'error', text: check.error || 'Unsupported image file.' });
      return;
    }
    setUploading(true);
    setStudioNotice({ type: 'info', text: 'Replacing photograph via Cloudinary...' });
    try {
      const oldPublicId = studio.items[slot]?.originalPublicId;
      const res = await uploadImageToCloudinary('products', file);
      const dims = await probeRemoteImageMetadata(res.url);
      setStudio((prev) => ({
        ...prev,
        items: prev.items.map((it, idx) =>
          idx === slot
            ? {
                ...it,
                originalUrl: res.url,
                originalPublicId: res.publicId,
                editedUrl: res.url,
                width: dims.width || undefined,
                height: dims.height || undefined,
                sizeBytes: file.size,
                edit: { ...DEFAULT_IMAGE_EDIT_CONFIG },
                updatedAt: new Date().toISOString(),
              }
            : it
        ),
        updatedAt: new Date().toISOString(),
      }));
      if (oldPublicId && oldPublicId !== res.publicId) {
        deleteImageFromCloudinary(oldPublicId).catch(() => undefined);
      }
      setStudioNotice({
        type: 'success',
        text: `Replaced ${formatOrdinalPosition(slot)} photograph cleanly.`,
      });
    } catch (err) {
      setStudioNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to replace photograph.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmedDelete = async (idx: number) => {
    const target = studio.items[idx];
    if (!target) return;
    setDeletingIdx(idx);
    try {
      if (target.originalPublicId) {
        await deleteImageFromCloudinary(target.originalPublicId).catch(() => undefined);
      }
      setStudio((prev) => {
        const next = prev.items.filter((_, i) => i !== idx);
        return {
          ...prev,
          items: next.map((it, i) => ({ ...it, isPrimary: i === 0 })),
          updatedAt: new Date().toISOString(),
        };
      });
      setSelectedIdx((curr) => Math.max(0, Math.min(curr, studio.items.length - 2)));
      setDeleteConfirmIdx(null);
      setStudioNotice({ type: 'success', text: 'Photograph removed from gallery.' });
    } finally {
      setDeletingIdx(null);
    }
  };

  // Interactive Pointer Stage Handlers (Crop box draw/move/resize + Focal crosshair)
  const getStagePercentCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { px: 50, py: 50 };
    const rect = el.getBoundingClientRect();
    const px = clampNum(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100, 50);
    const py = clampNum(((clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100, 50);
    return { px, py };
  };

  const handleStagePointerDown = (
    e: React.PointerEvent<HTMLElement>,
    kind: DragInteraction['kind']
  ) => {
    if (!activeItem) return;
    e.preventDefault();
    e.stopPropagation();
    const { px, py } = getStagePercentCoords(e.clientX, e.clientY);

    if (kind === 'focal-desktop') {
      dragRef.current = { kind: 'focal-desktop' };
      updateActiveEdit((edit) => ({
        ...edit,
        focalPoint: { x: Math.round(px), y: Math.round(py) },
      }));
    } else if (kind === 'focal-mobile') {
      dragRef.current = { kind: 'focal-mobile' };
      updateActiveEdit((edit) => ({
        ...edit,
        useSeparateMobilePosition: true,
        mobileFocalPoint: { x: Math.round(px), y: Math.round(py) },
      }));
    } else {
      dragRef.current = {
        kind,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startBox: { ...activeItem.edit.cropArea },
        startPctX: px,
        startPctY: py,
      };
    }

    const onMove = (ev: PointerEvent) => {
      const drag = dragRef.current;
      const el = stageRef.current;
      if (!drag || !el || !activeItem) return;
      const rect = el.getBoundingClientRect();
      const curX = clampNum(((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100, 50);
      const curY = clampNum(((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100, 0, 100, 50);

      if (
        drag.kind === 'focal-desktop' ||
        drag.kind === 'focal-mobile' ||
        !('startClientX' in drag)
      ) {
        const isMobile = drag.kind === 'focal-mobile';
        updateActiveEdit((edit) =>
          isMobile
            ? {
                ...edit,
                useSeparateMobilePosition: true,
                mobileFocalPoint: { x: Math.round(curX), y: Math.round(curY) },
              }
            : {
                ...edit,
                focalPoint: { x: Math.round(curX), y: Math.round(curY) },
              }
        );
        return;
      }

      const dx = ((ev.clientX - drag.startClientX) / Math.max(1, rect.width)) * 100;
      const dy = ((ev.clientY - drag.startClientY) / Math.max(1, rect.height)) * 100;
      const sb = drag.startBox;
      const lockedRatio = getActiveRatioNumber();
      const origMeta = metaMap[activeItem.originalUrl];
      const imgAspect =
        origMeta?.width && origMeta?.height ? origMeta.width / origMeta.height : 1;
      const pctRatio = lockedRatio ? lockedRatio / imgAspect : null;

      if (drag.kind === 'move-crop') {
        const nx = clampNum(sb.x + dx, 0, 100 - sb.width, sb.x);
        const ny = clampNum(sb.y + dy, 0, 100 - sb.height, sb.y);
        updateActiveEdit((edit) => ({
          ...edit,
          cropArea: {
            ...sb,
            x: Number(nx.toFixed(2)),
            y: Number(ny.toFixed(2)),
          },
        }));
        return;
      }

      if (drag.kind === 'draw-crop') {
        const x1 = Math.min(drag.startPctX, curX);
        const y1 = Math.min(drag.startPctY, curY);
        let w = Math.max(8, Math.abs(curX - drag.startPctX));
        let h = Math.max(8, Math.abs(curY - drag.startPctY));
        if (pctRatio) {
          h = clampNum(w / pctRatio, 8, 100 - y1, h);
          w = clampNum(h * pctRatio, 8, 100 - x1, w);
        } else {
          w = Math.min(w, 100 - x1);
          h = Math.min(h, 100 - y1);
        }
        updateActiveEdit((edit) => ({
          ...edit,
          cropRatio: edit.cropRatio === 'original' ? 'custom' : edit.cropRatio,
          cropArea: {
            x: Number(x1.toFixed(2)),
            y: Number(y1.toFixed(2)),
            width: Number(w.toFixed(2)),
            height: Number(h.toFixed(2)),
          },
        }));
        return;
      }

      // Corner resize
      let x = sb.x;
      let y = sb.y;
      let w = sb.width;
      let h = sb.height;

      if (drag.kind === 'resize-se') {
        w = clampNum(sb.width + dx, 10, 100 - sb.x, sb.width);
        h = pctRatio
          ? clampNum(w / pctRatio, 10, 100 - sb.y, sb.height)
          : clampNum(sb.height + dy, 10, 100 - sb.y, sb.height);
        if (pctRatio) w = clampNum(h * pctRatio, 10, 100 - sb.x, w);
      } else if (drag.kind === 'resize-nw') {
        const right = sb.x + sb.width;
        const bottom = sb.y + sb.height;
        x = clampNum(sb.x + dx, 0, right - 10, sb.x);
        w = right - x;
        if (pctRatio) {
          h = clampNum(w / pctRatio, 10, bottom, sb.height);
          y = bottom - h;
          w = clampNum(h * pctRatio, 10, right, w);
          x = right - w;
        } else {
          y = clampNum(sb.y + dy, 0, bottom - 10, sb.y);
          h = bottom - y;
        }
      } else if (drag.kind === 'resize-ne') {
        const bottom = sb.y + sb.height;
        w = clampNum(sb.width + dx, 10, 100 - sb.x, sb.width);
        if (pctRatio) {
          h = clampNum(w / pctRatio, 10, bottom, sb.height);
          y = bottom - h;
          w = clampNum(h * pctRatio, 10, 100 - sb.x, w);
        } else {
          y = clampNum(sb.y + dy, 0, bottom - 10, sb.y);
          h = bottom - y;
        }
      } else if (drag.kind === 'resize-sw') {
        const right = sb.x + sb.width;
        x = clampNum(sb.x + dx, 0, right - 10, sb.x);
        w = right - x;
        if (pctRatio) {
          h = clampNum(w / pctRatio, 10, 100 - sb.y, sb.height);
          w = clampNum(h * pctRatio, 10, right, w);
          x = right - w;
        } else {
          h = clampNum(sb.height + dy, 10, 100 - sb.y, sb.height);
        }
      }

      updateActiveEdit((edit) => ({
        ...edit,
        cropRatio: edit.cropRatio === 'original' ? 'custom' : edit.cropRatio,
        cropArea: {
          x: Number(x.toFixed(2)),
          y: Number(y.toFixed(2)),
          width: Number(w.toFixed(2)),
          height: Number(h.toFixed(2)),
        },
      }));
    };

    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSave = async () => {
    setSaving('save');
    setStudioNotice(null);
    try {
      const synced = buildSyncedArrays(studio.items);
      await onSaveDraft(studio, synced);
      onNotify?.('Saved product image studio changes.');
      onClose();
    } catch (err) {
      setStudioNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save image changes.',
      });
    } finally {
      setSaving(null);
    }
  };

  const handlePublish = async () => {
    if (!onPublish) {
      await handleSave();
      return;
    }
    setSaving('publish');
    setStudioNotice(null);
    try {
      const synced = buildSyncedArrays(studio.items);
      await onPublish(studio, synced);
      onNotify?.('Published product image updates to live storefront.');
      onClose();
    } catch (err) {
      setStudioNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to publish image changes.',
      });
    } finally {
      setSaving(null);
    }
  };

  // Visual CSS filters/transforms on the uncropped stage canvas so user always sees real-time adjustments
  const activeStageFilter = activeItem
    ? [
        activeItem.edit.brightness !== 0
          ? `brightness(${(100 + activeItem.edit.brightness) / 100})`
          : '',
        activeItem.edit.contrast !== 0
          ? `contrast(${(100 + activeItem.edit.contrast) / 100})`
          : '',
        activeItem.edit.saturation !== 0
          ? `saturate(${(100 + activeItem.edit.saturation) / 100})`
          : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  const activeStageTransform = activeItem
    ? [
        activeItem.edit.rotation !== 0 ? `rotate(${activeItem.edit.rotation}deg)` : '',
        activeItem.edit.flipHorizontal ? 'scaleX(-1)' : '',
        activeItem.edit.flipVertical ? 'scaleY(-1)' : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';

  const origInfo = activeItem ? metaMap[activeItem.originalUrl] : undefined;
  const editedInfo = activeItem ? metaMap[activeItem.editedUrl] : undefined;
  const origDesc = describeImageDimensions(
    origInfo?.width || activeItem?.width,
    origInfo?.height || activeItem?.height
  );
  const editedDesc = describeImageDimensions(editedInfo?.width, editedInfo?.height);
  const activePres = resolveProductImagePresentation(livePreviewProduct, safeIdx);
  const activeIsCloudinary = activeItem ? isCloudinaryDeliveryUrl(activeItem.originalUrl) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Product Image Studio — ${product.name || 'Product'}`}
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] || null;
          e.target.value = '';
          void handleReplacePhoto(picked);
        }}
      />

      <div className="w-full max-w-[1380px] h-[94vh] bg-white border border-black shadow-2xl flex flex-col overflow-hidden">
        {/* TOP STUDIO HEADER */}
        <header className="px-4 sm:px-6 py-3.5 bg-white border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              CHOUDHARY &amp; SONS · PRODUCT IMAGE STUDIO
            </p>
            <div className="flex items-center gap-3 mt-0.5">
              <h2 className="font-display text-base sm:text-lg font-semibold text-black truncate">
                {product.name || 'Untitled Garment'}
              </h2>
              {product.sku && (
                <span className="text-[11px] font-mono text-neutral-500 shrink-0">
                  {product.sku}
                </span>
              )}
              <span className="text-[11px] font-mono text-neutral-600 shrink-0">
                Gallery {studio.items.length} / {MAX_GALLERY_IMAGES}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: 'editor', label: 'Crop & Focal', Icon: Crop },
                { id: 'inspect', label: 'Inspect Image', Icon: ZoomIn },
                { id: 'preview', label: 'Live Storefront Preview', Icon: Eye },
                { id: 'display', label: 'Display Settings', Icon: Sliders },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Product Image Studio"
              className="ml-1 w-9 h-9 border border-[#DCDCDC] inline-flex items-center justify-center text-black hover:bg-black hover:text-white hover:border-black transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* GALLERY THUMBNAIL STRIP & UPLOAD RAIL (UP TO 10 PHOTOS) */}
        <div className="px-4 sm:px-6 py-3 bg-[#FAFAFA] border-b border-[#E5E5E5] flex items-center gap-3 overflow-x-auto shrink-0">
          {studio.items.map((item, idx) => {
            const isSelected = idx === safeIdx;
            const isDragOver = dragOverThumbIdx === idx && draggedThumbIdx !== idx;
            const pres = resolveProductImagePresentation(livePreviewProduct, idx);
            return (
              <div
                key={`${item.id}-${idx}`}
                draggable
                onDragStart={() => setDraggedThumbIdx(idx)}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverThumbIdx !== idx) setDragOverThumbIdx(idx);
                }}
                onDragLeave={() => {
                  if (dragOverThumbIdx === idx) setDragOverThumbIdx(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedThumbIdx !== null) handleMovePhoto(draggedThumbIdx, idx);
                  setDraggedThumbIdx(null);
                  setDragOverThumbIdx(null);
                }}
                onDragEnd={() => {
                  setDraggedThumbIdx(null);
                  setDragOverThumbIdx(null);
                }}
                className={`w-36 shrink-0 bg-white border transition-all flex flex-col ${
                  isSelected
                    ? 'border-2 border-black shadow-xs'
                    : 'border-[#DCDCDC] hover:border-neutral-500'
                } ${isDragOver ? 'ring-2 ring-black' : ''}`}
              >
                <div className="px-1.5 py-1 bg-[#F4F4F4] border-b border-[#EAEAEA] flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-black">
                    <GripVertical className="w-3 h-3 text-neutral-400" />
                    <span>#{idx + 1}</span>
                    {idx === 0 && (
                      <span className="px-1 bg-black text-white text-[9px] uppercase">Main</span>
                    )}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => handleSetPrimary(idx)}
                        title="Set as Primary Image"
                        className="w-5 h-5 inline-flex items-center justify-center text-neutral-600 hover:bg-black hover:text-white cursor-pointer"
                      >
                        <Star className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setDeleteConfirmIdx(deleteConfirmIdx === idx ? null : idx)
                      }
                      title="Delete Photo"
                      className="w-5 h-5 inline-flex items-center justify-center text-neutral-500 hover:bg-black hover:text-white cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {deleteConfirmIdx === idx ? (
                  <div className="p-2 flex-1 flex flex-col justify-center gap-1.5 bg-neutral-50 text-center">
                    <p className="text-[10px] font-medium text-black">Remove image #{idx + 1}?</p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={deletingIdx === idx}
                        onClick={() => void handleConfirmedDelete(idx)}
                        className="flex-1 py-1 bg-black text-white text-[10px] font-mono uppercase cursor-pointer disabled:opacity-50"
                      >
                        {deletingIdx === idx ? '...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmIdx(null)}
                        className="flex-1 py-1 border border-[#D4D4D4] bg-white text-black text-[10px] font-mono uppercase cursor-pointer"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-[#F5F5F5] cursor-pointer"
                      style={{ backgroundColor: pres.backgroundColor }}
                    >
                      <img
                        src={pres.url || item.originalUrl}
                        alt={`${product.name} — ${item.angle}`}
                        referrerPolicy="no-referrer"
                        style={{
                          objectPosition: pres.desktopObjectPosition,
                          filter: pres.filterCss || undefined,
                          transform: pres.fallbackTransformCss || undefined,
                        }}
                        className={`w-full h-full ${
                          pres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                        }`}
                      />
                    </button>
                    <div className="p-1.5 border-t border-[#EFEFEF] flex items-center justify-between gap-1">
                      <select
                        aria-label={`Label for image ${idx + 1}`}
                        value={item.angle}
                        onChange={(e) => {
                          const angle = e.target.value;
                          updateStudioItem(idx, (it) => ({ ...it, angle }));
                        }}
                        className="w-full text-[10px] font-mono border border-[#E0E0E0] bg-white px-1 py-0.5 focus:border-black focus:outline-none"
                      >
                        {PRODUCT_IMAGE_ANGLES.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
            );
          })}

          {studio.items.length < MAX_GALLERY_IMAGES && (
            <label
              className={`w-36 shrink-0 border border-dashed border-black/40 bg-white hover:border-black hover:bg-neutral-50 transition-colors flex flex-col items-center justify-center gap-1.5 p-3 cursor-pointer text-center min-h-[128px] ${
                uploading ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-black" />
              ) : (
                <ImagePlus className="w-4 h-4 text-black" />
              )}
              <span className="text-[11px] font-semibold text-black">
                {uploading ? 'Uploading...' : 'Add Photos'}
              </span>
              <span className="text-[10px] font-mono text-neutral-500">
                Up to {MAX_GALLERY_IMAGES - studio.items.length} more
              </span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={uploading}
                className="hidden"
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = '';
                  void handleUploadNewPhotos(files);
                }}
              />
            </label>
          )}
        </div>

        {/* MAIN STUDIO WORKSPACE */}
        <div className="flex-1 overflow-y-auto bg-[#F4F4F4] p-4 sm:p-6">
          {studio.items.length === 0 ? (
            <div className="max-w-xl mx-auto my-12 bg-white border border-[#DCDCDC] p-8 text-center space-y-4">
              <Upload className="w-8 h-8 mx-auto text-neutral-400" />
              <h3 className="font-display text-lg font-semibold text-black">
                No Photographs in Product Gallery Yet
              </h3>
              <p className="text-xs text-neutral-600">
                Upload up to 10 high-resolution product images to crop, adjust focal framing, inspect quality, and configure live storefront display settings.
              </p>
              <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer hover:bg-neutral-800">
                <ImagePlus className="w-4 h-4" />
                <span>Upload Product Photographs</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files ? Array.from(e.target.files) : [];
                    e.target.value = '';
                    void handleUploadNewPhotos(files);
                  }}
                />
              </label>
            </div>
          ) : (
            <>
              {/* ================================================================= */}
              {/* TAB 1: CROP, TRANSFORM & FOCAL POINT EDITOR                       */}
              {/* ================================================================= */}
              {activeTab === 'editor' && activeItem && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left Interactive Canvas (7 cols) */}
                  <div className="lg:col-span-7 bg-white border border-[#E0E0E0] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEFEF]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setStageMode('crop')}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer ${
                            stageMode === 'crop'
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                          }`}
                        >
                          <Crop className="w-3.5 h-3.5" />
                          <span>Crop Box</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageMode('focal-desktop')}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer ${
                            stageMode === 'focal-desktop'
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                          }`}
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          <span>Desktop Focal Point</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStageMode('focal-mobile')}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium border cursor-pointer ${
                            stageMode === 'focal-mobile'
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Mobile Focal Point</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            replaceSlotRef.current = safeIdx;
                            replaceInputRef.current?.click();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D4D4D4] text-[11px] font-medium text-black hover:border-black cursor-pointer"
                        >
                          <Replace className="w-3.5 h-3.5" />
                          <span>Replace Photo</span>
                        </button>
                        {safeIdx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(safeIdx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-black text-[11px] font-medium text-black hover:bg-black hover:text-white cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>Set Primary</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Interactive Stage */}
                    <div className="relative flex items-center justify-center bg-[#141414] p-4 min-h-[380px] sm:min-h-[460px] select-none overflow-hidden">
                      <div
                        ref={stageRef}
                        onPointerDown={(e) => {
                          if (stageMode === 'crop') handleStagePointerDown(e, 'draw-crop');
                          else if (stageMode === 'focal-desktop')
                            handleStagePointerDown(e, 'focal-desktop');
                          else handleStagePointerDown(e, 'focal-mobile');
                        }}
                        className="relative inline-block max-w-full max-h-[440px] cursor-crosshair overflow-hidden bg-neutral-900"
                      >
                        <img
                          src={activeItem.originalUrl}
                          alt={`${product.name} — Editor canvas`}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          style={{
                            filter: activeStageFilter || undefined,
                            transform: activeStageTransform || undefined,
                          }}
                          className="block max-h-[440px] max-w-full w-auto h-auto object-contain pointer-events-none select-none"
                        />

                        {/* Crop Selection Overlay */}
                        {(() => {
                          const c = activeItem.edit.cropArea;
                          return (
                            <div
                              onPointerDown={(e) => {
                                if (stageMode === 'crop') {
                                  handleStagePointerDown(e, 'move-crop');
                                }
                              }}
                              style={{
                                left: `${c.x}%`,
                                top: `${c.y}%`,
                                width: `${c.width}%`,
                                height: `${c.height}%`,
                                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.56)',
                              }}
                              className={`absolute border-2 ${
                                stageMode === 'crop'
                                  ? 'border-white cursor-move'
                                  : 'border-white/55 pointer-events-none'
                              }`}
                            >
                              {/* Rule of thirds guide lines */}
                              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-35">
                                <div className="border-r border-b border-white/60" />
                                <div className="border-r border-b border-white/60" />
                                <div className="border-b border-white/60" />
                                <div className="border-r border-b border-white/60" />
                                <div className="border-r border-b border-white/60" />
                                <div className="border-b border-white/60" />
                                <div className="border-r border-white/60" />
                                <div className="border-r border-white/60" />
                                <div />
                              </div>

                              {stageMode === 'crop' && (
                                <>
                                  <button
                                    type="button"
                                    aria-label="Resize crop top left"
                                    onPointerDown={(e) => handleStagePointerDown(e, 'resize-nw')}
                                    className="absolute -top-1.5 -left-1.5 w-3.5 h-3.5 bg-white border border-black cursor-nwse-resize"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Resize crop top right"
                                    onPointerDown={(e) => handleStagePointerDown(e, 'resize-ne')}
                                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-white border border-black cursor-nesw-resize"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Resize crop bottom left"
                                    onPointerDown={(e) => handleStagePointerDown(e, 'resize-sw')}
                                    className="absolute -bottom-1.5 -left-1.5 w-3.5 h-3.5 bg-white border border-black cursor-nesw-resize"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Resize crop bottom right"
                                    onPointerDown={(e) => handleStagePointerDown(e, 'resize-se')}
                                    className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-white border border-black cursor-nwse-resize"
                                  />
                                </>
                              )}
                            </div>
                          );
                        })()}

                        {/* Desktop Focal Point Target */}
                        <div
                          style={{
                            left: `${activeItem.edit.focalPoint.x}%`,
                            top: `${activeItem.edit.focalPoint.y}%`,
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                        >
                          <div className="w-6 h-6 rounded-full border-2 border-white bg-black/70 shadow flex items-center justify-center">
                            <div className="w-1.5 h-1.5 rounded-full bg-white" />
                          </div>
                          <span className="mt-0.5 block text-center text-[9px] font-mono bg-black text-white px-1">
                            DT
                          </span>
                        </div>

                        {/* Mobile Focal Point Target when separated */}
                        {activeItem.edit.useSeparateMobilePosition &&
                          activeItem.edit.mobileFocalPoint && (
                            <div
                              style={{
                                left: `${activeItem.edit.mobileFocalPoint.x}%`,
                                top: `${activeItem.edit.mobileFocalPoint.y}%`,
                              }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                            >
                              <div className="w-6 h-6 rounded-full border-2 border-amber-300 bg-black/80 shadow flex items-center justify-center">
                                <div className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                              </div>
                              <span className="mt-0.5 block text-center text-[9px] font-mono bg-amber-300 text-black px-1 font-semibold">
                                MB
                              </span>
                            </div>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-neutral-600">
                      <span>
                        Crop: X {activeItem.edit.cropArea.x}% · Y {activeItem.edit.cropArea.y}% ·{' '}
                        {activeItem.edit.cropArea.width}% × {activeItem.edit.cropArea.height}%
                      </span>
                      <span>
                        Focal (DT): {activeItem.edit.focalPoint.x}% / {activeItem.edit.focalPoint.y}%
                        {activeItem.edit.useSeparateMobilePosition &&
                          activeItem.edit.mobileFocalPoint &&
                          ` · MB: ${activeItem.edit.mobileFocalPoint.x}% / ${activeItem.edit.mobileFocalPoint.y}%`}
                      </span>
                    </div>
                  </div>

                  {/* Right Controls + Live Card Preview (5 cols) */}
                  <div className="lg:col-span-5 space-y-4">
                    {/* Crop Presets & Orientation */}
                    <div className="bg-white border border-[#E0E0E0] p-4 space-y-4">
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-2">
                          Crop Aspect Ratios
                        </p>
                        <div className="grid grid-cols-3 gap-1.5">
                          {CROP_RATIO_OPTIONS.map((opt) => {
                            const active = activeItem.edit.cropRatio === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectCropRatio(opt.id)}
                                className={`px-2 py-1.5 text-[11px] font-medium border cursor-pointer ${
                                  active
                                    ? 'bg-black text-white border-black'
                                    : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Rotation & Flip */}
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-2">
                          Rotate &amp; Flip
                        </p>
                        <div className="grid grid-cols-4 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveEdit((e) => ({
                                ...e,
                                rotation: (((e.rotation - 90) % 360) + 360) % 360 as 0 | 90 | 180 | 270,
                              }))
                            }
                            className="px-2 py-1.5 border border-[#D4D4D4] hover:border-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>-90°</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveEdit((e) => ({
                                ...e,
                                rotation: ((e.rotation + 90) % 360) as 0 | 90 | 180 | 270,
                              }))
                            }
                            className="px-2 py-1.5 border border-[#D4D4D4] hover:border-black text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span>+90°</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveEdit((e) => ({
                                ...e,
                                flipHorizontal: !e.flipHorizontal,
                              }))
                            }
                            className={`px-2 py-1.5 border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                              activeItem.edit.flipHorizontal
                                ? 'bg-black text-white border-black'
                                : 'border-[#D4D4D4] hover:border-black'
                            }`}
                          >
                            <FlipHorizontal className="w-3.5 h-3.5" />
                            <span>Flip H</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveEdit((e) => ({
                                ...e,
                                flipVertical: !e.flipVertical,
                              }))
                            }
                            className={`px-2 py-1.5 border text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer ${
                              activeItem.edit.flipVertical
                                ? 'bg-black text-white border-black'
                                : 'border-[#D4D4D4] hover:border-black'
                            }`}
                          >
                            <FlipVertical className="w-3.5 h-3.5" />
                            <span>Flip V</span>
                          </button>
                        </div>
                      </div>

                      {/* Zoom & Focal Sliders */}
                      <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
                        <label className="block text-xs">
                          <span className="flex justify-between font-medium text-black mb-1">
                            <span>Zoom</span>
                            <span className="font-mono">{activeItem.edit.zoom.toFixed(2)}×</span>
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={3}
                            step={0.05}
                            value={activeItem.edit.zoom}
                            onChange={(e) =>
                              updateActiveEdit((ed) => ({ ...ed, zoom: Number(e.target.value) }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>

                        <div className="flex items-center justify-between pt-1">
                          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(activeItem.edit.useSeparateMobilePosition)}
                              onChange={(e) =>
                                updateActiveEdit((ed) => ({
                                  ...ed,
                                  useSeparateMobilePosition: e.target.checked,
                                  mobileFocalPoint: ed.mobileFocalPoint || { ...ed.focalPoint },
                                }))
                              }
                            />
                            <span className="font-medium text-black">
                              Separate Mobile Focal Point
                            </span>
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-xs">
                            <span className="flex justify-between text-neutral-700 mb-1">
                              <span>
                                {stageMode === 'focal-mobile' ? 'Mobile X' : 'Focal X'}
                              </span>
                              <span className="font-mono">
                                {stageMode === 'focal-mobile'
                                  ? activeItem.edit.mobileFocalPoint?.x ??
                                    activeItem.edit.focalPoint.x
                                  : activeItem.edit.focalPoint.x}
                                %
                              </span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={
                                stageMode === 'focal-mobile'
                                  ? activeItem.edit.mobileFocalPoint?.x ??
                                    activeItem.edit.focalPoint.x
                                  : activeItem.edit.focalPoint.x
                              }
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                updateActiveEdit((ed) =>
                                  stageMode === 'focal-mobile'
                                    ? {
                                        ...ed,
                                        useSeparateMobilePosition: true,
                                        mobileFocalPoint: {
                                          x: val,
                                          y: ed.mobileFocalPoint?.y ?? ed.focalPoint.y,
                                        },
                                      }
                                    : {
                                        ...ed,
                                        focalPoint: { ...ed.focalPoint, x: val },
                                      }
                                );
                              }}
                              className="w-full accent-black cursor-pointer"
                            />
                          </label>

                          <label className="block text-xs">
                            <span className="flex justify-between text-neutral-700 mb-1">
                              <span>
                                {stageMode === 'focal-mobile' ? 'Mobile Y' : 'Focal Y'}
                              </span>
                              <span className="font-mono">
                                {stageMode === 'focal-mobile'
                                  ? activeItem.edit.mobileFocalPoint?.y ??
                                    activeItem.edit.focalPoint.y
                                  : activeItem.edit.focalPoint.y}
                                %
                              </span>
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={
                                stageMode === 'focal-mobile'
                                  ? activeItem.edit.mobileFocalPoint?.y ??
                                    activeItem.edit.focalPoint.y
                                  : activeItem.edit.focalPoint.y
                              }
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                updateActiveEdit((ed) =>
                                  stageMode === 'focal-mobile'
                                    ? {
                                        ...ed,
                                        useSeparateMobilePosition: true,
                                        mobileFocalPoint: {
                                          x: ed.mobileFocalPoint?.x ?? ed.focalPoint.x,
                                          y: val,
                                        },
                                      }
                                    : {
                                        ...ed,
                                        focalPoint: { ...ed.focalPoint, y: val },
                                      }
                                );
                              }}
                              className="w-full accent-black cursor-pointer"
                            />
                          </label>
                        </div>
                      </div>

                      {/* Tone & Color Adjustments */}
                      <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                          Color &amp; Tone Adjustments
                        </p>
                        <label className="block text-xs">
                          <span className="flex justify-between text-neutral-700 mb-0.5">
                            <span>Brightness</span>
                            <span className="font-mono">{activeItem.edit.brightness}</span>
                          </span>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            value={activeItem.edit.brightness}
                            onChange={(e) =>
                              updateActiveEdit((ed) => ({
                                ...ed,
                                brightness: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="flex justify-between text-neutral-700 mb-0.5">
                            <span>Contrast</span>
                            <span className="font-mono">{activeItem.edit.contrast}</span>
                          </span>
                          <input
                            type="range"
                            min={-50}
                            max={50}
                            value={activeItem.edit.contrast}
                            onChange={(e) =>
                              updateActiveEdit((ed) => ({
                                ...ed,
                                contrast: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="flex justify-between text-neutral-700 mb-0.5">
                            <span>Saturation</span>
                            <span className="font-mono">{activeItem.edit.saturation}</span>
                          </span>
                          <input
                            type="range"
                            min={-100}
                            max={100}
                            value={activeItem.edit.saturation}
                            onChange={(e) =>
                              updateActiveEdit((ed) => ({
                                ...ed,
                                saturation: Number(e.target.value),
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Live Mini Card Preview while adjusting */}
                    <div className="bg-white border border-[#E0E0E0] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                          Live Frame Preview (#{safeIdx + 1})
                        </p>
                        <span className="text-[10px] font-mono text-neutral-500">
                          {activeIsCloudinary ? 'Cloudinary URL' : 'CSS Preview'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] font-mono text-neutral-500 mb-1 flex items-center gap-1">
                            <Monitor className="w-3 h-3" /> Desktop Card
                          </p>
                          <div
                            className={`${getDisplayAspectClass(
                              studio.display.aspectRatio
                            )} w-full border border-[#E5E5E5] overflow-hidden`}
                            style={{ backgroundColor: activePres.backgroundColor }}
                          >
                            <img
                              src={activePres.url || activeItem.originalUrl}
                              alt="Desktop framing preview"
                              referrerPolicy="no-referrer"
                              style={{
                                objectPosition: activePres.desktopObjectPosition,
                                filter: activePres.filterCss || undefined,
                                transform: [
                                  activePres.scale !== 1 ? `scale(${activePres.scale})` : '',
                                  activePres.fallbackTransformCss || '',
                                ]
                                  .filter(Boolean)
                                  .join(' ') || undefined,
                                transformOrigin: activePres.transformOrigin,
                              }}
                              className={`w-full h-full ${
                                activePres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                              }`}
                            />
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] font-mono text-neutral-500 mb-1 flex items-center gap-1">
                            <Smartphone className="w-3 h-3" /> Mobile Card
                          </p>
                          <div
                            className={`${getDisplayAspectClass(
                              studio.display.aspectRatio
                            )} w-full border border-[#E5E5E5] overflow-hidden`}
                            style={{ backgroundColor: activePres.backgroundColor }}
                          >
                            <img
                              src={activePres.url || activeItem.originalUrl}
                              alt="Mobile framing preview"
                              referrerPolicy="no-referrer"
                              style={{
                                objectPosition: activePres.mobileObjectPosition,
                                filter: activePres.filterCss || undefined,
                                transform: [
                                  activePres.scale !== 1 ? `scale(${activePres.scale})` : '',
                                  activePres.fallbackTransformCss || '',
                                ]
                                  .filter(Boolean)
                                  .join(' ') || undefined,
                                transformOrigin: activePres.mobileObjectPosition,
                              }}
                              className={`w-full h-full ${
                                activePres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================================================================= */}
              {/* TAB 2: INSPECT EVERY PRODUCT IMAGE                                */}
              {/* ================================================================= */}
              {activeTab === 'inspect' && activeItem && (
                <div className="space-y-5">
                  <div className="bg-white border border-[#E0E0E0] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-semibold text-black">
                          Inspect Photograph #{safeIdx + 1} — {activeItem.angle}
                        </h3>
                        <p className="text-xs text-neutral-600 mt-0.5">
                          Verify uncropped original asset integrity alongside final delivery output and storefront crops.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('editor')}
                        className="px-3 py-1.5 bg-black text-white text-xs font-medium cursor-pointer hover:bg-neutral-800"
                      >
                        Edit This Photo
                      </button>
                    </div>

                    {/* Side-by-side Original vs Final Edited */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="font-semibold text-black uppercase">
                            Original Uploaded Asset
                          </span>
                          <span className="text-neutral-500">{origDesc.dimensionsText}</span>
                        </div>
                        <div className="aspect-[4/3] bg-white border border-[#EAEAEA] flex items-center justify-center overflow-hidden">
                          <img
                            src={activeItem.originalUrl}
                            alt="Original uploaded asset"
                            referrerPolicy="no-referrer"
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-neutral-600 pt-1">
                          <div>Ratio: {origDesc.aspectRatioText}</div>
                          <div>
                            Size:{' '}
                            {origInfo?.sizeBytes || activeItem.sizeBytes
                              ? formatFileSize((origInfo?.sizeBytes || activeItem.sizeBytes)!)
                              : 'Cloudinary Auto'}
                          </div>
                          <div className="col-span-2 text-black">{origDesc.qualityLabel}</div>
                        </div>
                      </div>

                      <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="font-semibold text-black uppercase">
                            Final Edited Output
                          </span>
                          <span className="text-neutral-500">{editedDesc.dimensionsText}</span>
                        </div>
                        <div
                          className="aspect-[4/3] border border-[#EAEAEA] flex items-center justify-center overflow-hidden"
                          style={{ backgroundColor: activePres.backgroundColor }}
                        >
                          <img
                            src={activePres.url || activeItem.originalUrl}
                            alt="Final edited image"
                            referrerPolicy="no-referrer"
                            style={{
                              filter: activePres.filterCss || undefined,
                              transform: activePres.fallbackTransformCss || undefined,
                            }}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-neutral-600 pt-1">
                          <div>
                            Crop: {activeItem.edit.cropArea.width}% ×{' '}
                            {activeItem.edit.cropArea.height}%
                          </div>
                          <div>Zoom: {activeItem.edit.zoom.toFixed(2)}×</div>
                          <div>
                            DT Focal: {activeItem.edit.focalPoint.x}% /{' '}
                            {activeItem.edit.focalPoint.y}%
                          </div>
                          <div>
                            MB Focal:{' '}
                            {activeItem.edit.useSeparateMobilePosition &&
                            activeItem.edit.mobileFocalPoint
                              ? `${activeItem.edit.mobileFocalPoint.x}% / ${activeItem.edit.mobileFocalPoint.y}%`
                              : 'Synced'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Real Context Previews for Inspected Photo */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#E0E0E0] p-3 space-y-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                        Desktop Card Frame
                      </p>
                      <div
                        className={`${getDisplayAspectClass(
                          studio.display.aspectRatio
                        )} border border-[#EAEAEA] overflow-hidden`}
                        style={{ backgroundColor: activePres.backgroundColor }}
                      >
                        <img
                          src={activePres.url || activeItem.originalUrl}
                          alt="Desktop inspect"
                          referrerPolicy="no-referrer"
                          style={{
                            objectPosition: activePres.desktopObjectPosition,
                            filter: activePres.filterCss || undefined,
                          }}
                          className={`w-full h-full ${
                            activePres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                          }`}
                        />
                      </div>
                    </div>

                    <div className="bg-white border border-[#E0E0E0] p-3 space-y-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                        Mobile Card Frame
                      </p>
                      <div className="max-w-[220px] mx-auto">
                        <div
                          className={`${getDisplayAspectClass(
                            studio.display.aspectRatio
                          )} border border-[#EAEAEA] overflow-hidden`}
                          style={{ backgroundColor: activePres.backgroundColor }}
                        >
                          <img
                            src={activePres.url || activeItem.originalUrl}
                            alt="Mobile inspect"
                            referrerPolicy="no-referrer"
                            style={{
                              objectPosition: activePres.mobileObjectPosition,
                              filter: activePres.filterCss || undefined,
                            }}
                            className={`w-full h-full ${
                              activePres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-white border border-[#E0E0E0] p-3 space-y-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                        Live Product Card
                      </p>
                      <ProductCard
                        product={livePreviewProduct}
                        onSelect={() => undefined}
                        onQuickView={() => undefined}
                        minimal
                      />
                    </div>

                    <div className="bg-white border border-[#E0E0E0] p-3 space-y-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                        PDP Gallery Stage
                      </p>
                      <div
                        className={`${getDisplayAspectClass(
                          studio.display.aspectRatio
                        )} relative border border-[#EAEAEA] overflow-hidden`}
                        style={{ backgroundColor: activePres.backgroundColor }}
                      >
                        <img
                          src={activePres.url || activeItem.originalUrl}
                          alt="PDP gallery stage inspect"
                          referrerPolicy="no-referrer"
                          style={{
                            objectPosition: activePres.desktopObjectPosition,
                            filter: activePres.filterCss || undefined,
                          }}
                          className={`w-full h-full ${
                            activePres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                          }`}
                        />
                        <span className="absolute top-2 left-2 bg-white/95 border border-black/15 px-2 py-0.5 text-[10px] font-mono">
                          {activeItem.angle} · {safeIdx + 1}/{studio.items.length}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================================================================= */}
              {/* TAB 3: LIVE STOREFRONT PREVIEW (REAL COMPONENTS + REAL DATA)      */}
              {/* ================================================================= */}
              {activeTab === 'preview' && (
                <div className="space-y-5">
                  {/* Context Selector */}
                  <div className="bg-white border border-[#E0E0E0] p-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-black flex items-center gap-1.5">
                      <Layers className="w-4 h-4" />
                      <span>Real Storefront Rendering Preview</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'All Contexts' },
                          { id: 'featured', label: 'Homepage Featured' },
                          { id: 'shop', label: 'Shop All Grid' },
                          { id: 'category', label: 'Category Grid' },
                          { id: 'pdp', label: 'Product Detail Page' },
                          { id: 'viewport', label: 'Desktop vs Mobile' },
                        ] as const
                      ).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setPreviewContext(c.id)}
                          className={`px-2.5 py-1 text-[11px] font-medium border cursor-pointer ${
                            previewContext === c.id
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Original -> Edited -> Storefront Comparison Strip */}
                  {activeItem && (
                    <div className="bg-white border border-[#E0E0E0] p-4 space-y-3">
                      <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        Pipeline Comparison (Photo #{safeIdx + 1}): Original → Edited → Storefront
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-mono font-semibold text-neutral-700">
                            1. Original Image
                          </span>
                          <div className="aspect-[3/4] bg-[#F5F5F5] border border-[#E5E5E5] overflow-hidden">
                            <img
                              src={activeItem.originalUrl}
                              alt="Original"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-mono font-semibold text-neutral-700">
                            2. Edited Asset
                          </span>
                          <div
                            className="aspect-[3/4] border border-[#E5E5E5] overflow-hidden"
                            style={{ backgroundColor: activePres.backgroundColor }}
                          >
                            <img
                              src={activePres.url || activeItem.originalUrl}
                              alt="Edited"
                              referrerPolicy="no-referrer"
                              style={{
                                filter: activePres.filterCss || undefined,
                                transform: activePres.fallbackTransformCss || undefined,
                              }}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-mono font-semibold text-black">
                            3. Live ProductCard Output
                          </span>
                          <div className="max-w-[260px]">
                            <ProductCard
                              product={livePreviewProduct}
                              onSelect={() => undefined}
                              onQuickView={() => undefined}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Context Cards Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {(previewContext === 'all' ||
                      previewContext === 'featured' ||
                      previewContext === 'viewport') && (
                      <div className="bg-white border border-[#E0E0E0] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-black">
                            Desktop Product Card (Homepage Featured / Category Grid)
                          </h4>
                          <Monitor className="w-4 h-4 text-neutral-500" />
                        </div>
                        <div className="max-w-[290px] mx-auto">
                          <ProductCard
                            product={livePreviewProduct}
                            forceViewport="desktop"
                            onSelect={() => undefined}
                            onQuickView={() => undefined}
                          />
                        </div>
                      </div>
                    )}

                    {(previewContext === 'all' ||
                      previewContext === 'shop' ||
                      previewContext === 'category' ||
                      previewContext === 'viewport') && (
                      <div className="bg-white border border-[#E0E0E0] p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-black">
                            Mobile Product Card (Responsive Focal &amp; Crop)
                          </h4>
                          <Smartphone className="w-4 h-4 text-neutral-500" />
                        </div>
                        <div className="max-w-[220px] mx-auto border border-[#DCDCDC] p-2 bg-[#FAFAFA]">
                          <ProductCard
                            product={livePreviewProduct}
                            forceViewport="mobile"
                            minimal
                            onSelect={() => undefined}
                            onQuickView={() => undefined}
                          />
                        </div>
                      </div>
                    )}

                    {(previewContext === 'all' || previewContext === 'pdp') && (
                      <div className="lg:col-span-2 bg-white border border-[#E0E0E0] p-4 space-y-3">
                        <h4 className="text-xs font-semibold text-black">
                          Product Detail Gallery Preview (Stage + Thumbnail Layout:{' '}
                          <span className="font-mono uppercase">
                            {studio.display.galleryThumbnailMode}
                          </span>
                          )
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                          <div className="md:col-span-6 space-y-3">
                            <div
                              className={`${getDisplayAspectClass(
                                studio.display.aspectRatio
                              )} relative border border-[#E5E5E5] overflow-hidden`}
                              style={{ backgroundColor: activePres.backgroundColor }}
                            >
                              <img
                                src={activePres.url || activeItem?.originalUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                style={{
                                  objectPosition: activePres.desktopObjectPosition,
                                  filter: activePres.filterCss || undefined,
                                }}
                                className={`w-full h-full ${
                                  activePres.objectFit === 'contain'
                                    ? 'object-contain'
                                    : 'object-cover'
                                }`}
                              />
                              <span className="absolute top-3 left-3 bg-white/95 border border-black/15 px-2.5 py-1 text-[10px] font-mono uppercase">
                                {activeItem?.angle} · {safeIdx + 1} / {studio.items.length}
                              </span>
                            </div>

                            {studio.items.length > 1 && (
                              <div
                                className={
                                  studio.display.galleryThumbnailMode === 'grid'
                                    ? 'grid grid-cols-4 gap-2'
                                    : 'flex gap-2 overflow-x-auto pb-1'
                                }
                              >
                                {studio.items.map((it, idx) => {
                                  const pres = resolveProductImagePresentation(
                                    livePreviewProduct,
                                    idx
                                  );
                                  return (
                                    <button
                                      key={it.id}
                                      type="button"
                                      onClick={() => setSelectedIdx(idx)}
                                      className={`${
                                        studio.display.galleryThumbnailMode === 'compact'
                                          ? 'w-12 h-14'
                                          : studio.display.galleryThumbnailMode === 'grid'
                                            ? 'w-full'
                                            : 'w-20 shrink-0'
                                      } border overflow-hidden cursor-pointer ${
                                        idx === safeIdx ? 'border-2 border-black' : 'border-[#E5E5E5]'
                                      }`}
                                    >
                                      <div
                                        className="aspect-[3/4] overflow-hidden"
                                        style={{ backgroundColor: pres.backgroundColor }}
                                      >
                                        <img
                                          src={pres.url || it.originalUrl}
                                          alt={it.angle}
                                          referrerPolicy="no-referrer"
                                          className={`w-full h-full ${
                                            pres.objectFit === 'contain'
                                              ? 'object-contain'
                                              : 'object-cover'
                                          }`}
                                        />
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="md:col-span-6 space-y-2 text-xs text-neutral-600">
                            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                              {product.categoryName} · {product.sku}
                            </p>
                            <h5 className="font-display text-xl font-semibold text-black">
                              {product.name}
                            </h5>
                            <p className="leading-relaxed line-clamp-4">{product.description}</p>
                            <div className="pt-2 border-t border-[#EFEFEF] grid grid-cols-2 gap-2 font-mono text-[11px]">
                              <div>Fit: {studio.display.fit.toUpperCase()}</div>
                              <div>Ratio: {studio.display.aspectRatio}</div>
                              <div>Hover: {studio.display.hoverBehavior}</div>
                              <div>Thumbs: {studio.display.galleryThumbnailMode}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================================================================= */}
              {/* TAB 4: PROFESSIONAL IMAGE DISPLAY SETTINGS                        */}
              {/* ================================================================= */}
              {activeTab === 'display' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 bg-white border border-[#E0E0E0] p-5 space-y-5">
                    {/* Fit Mode */}
                    <div>
                      <p className="text-xs font-semibold text-black mb-2">Image Fit Mode</p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(
                          [
                            {
                              id: 'cover',
                              title: 'Cover (Fill Frame)',
                              desc: 'Fills card cleanly without letterbox edges',
                            },
                            {
                              id: 'contain',
                              title: 'Contain (Full Garment)',
                              desc: 'Shows 100% of garment inside container background',
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDisplay((d) => ({ ...d, fit: opt.id }))}
                            className={`p-3 border text-left cursor-pointer ${
                              studio.display.fit === opt.id
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                            }`}
                          >
                            <p className="text-xs font-semibold">{opt.title}</p>
                            <p
                              className={`text-[11px] mt-0.5 ${
                                studio.display.fit === opt.id
                                  ? 'text-neutral-300'
                                  : 'text-neutral-600'
                              }`}
                            >
                              {opt.desc}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Container Aspect Ratio */}
                    <div>
                      <p className="text-xs font-semibold text-black mb-2">
                        Storefront Container Aspect Ratio
                      </p>
                      <div className="grid grid-cols-5 gap-2">
                        {(
                          [
                            { id: '3/4', label: '3:4' },
                            { id: '4/5', label: '4:5' },
                            { id: '1/1', label: '1:1' },
                            { id: '4/3', label: '4:3' },
                            { id: 'auto', label: 'Auto' },
                          ] as const
                        ).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => updateDisplay((d) => ({ ...d, aspectRatio: r.id }))}
                            className={`py-2 text-xs font-mono border cursor-pointer ${
                              studio.display.aspectRatio === r.id
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                            }`}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Alignment Presets */}
                    <div>
                      <p className="text-xs font-semibold text-black mb-2">
                        Default Frame Alignment
                      </p>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(
                          [
                            'top-left',
                            'top',
                            'top-right',
                            'left',
                            'center',
                            'right',
                            'bottom-left',
                            'bottom',
                            'bottom-right',
                            'custom',
                          ] as ProductDisplayAlignment[]
                        ).map((align) => (
                          <button
                            key={align}
                            type="button"
                            onClick={() => {
                              const pt = getAlignmentFocalPoint(
                                align,
                                studio.display.desktopPosition
                              );
                              updateDisplay((d) => ({
                                ...d,
                                alignment: align,
                                desktopPosition: pt,
                              }));
                            }}
                            className={`py-1.5 px-2 text-[11px] font-mono border capitalize cursor-pointer ${
                              studio.display.alignment === align
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                            }`}
                          >
                            {align.replace('-', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Desktop & Mobile Position Sliders */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFEFEF]">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-black">
                          Desktop Position (X / Y)
                        </p>
                        <label className="block text-[11px]">
                          <span className="flex justify-between font-mono text-neutral-600">
                            <span>Horizontal</span>
                            <span>{studio.display.desktopPosition.x}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={studio.display.desktopPosition.x}
                            onChange={(e) =>
                              updateDisplay((d) => ({
                                ...d,
                                alignment: 'custom',
                                desktopPosition: {
                                  ...d.desktopPosition,
                                  x: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                        <label className="block text-[11px]">
                          <span className="flex justify-between font-mono text-neutral-600">
                            <span>Vertical</span>
                            <span>{studio.display.desktopPosition.y}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={studio.display.desktopPosition.y}
                            onChange={(e) =>
                              updateDisplay((d) => ({
                                ...d,
                                alignment: 'custom',
                                desktopPosition: {
                                  ...d.desktopPosition,
                                  y: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-black">
                            Mobile Position (X / Y)
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              updateDisplay((d) => ({
                                ...d,
                                mobilePosition: { ...d.desktopPosition },
                              }))
                            }
                            className="text-[10px] font-mono underline cursor-pointer text-neutral-600 hover:text-black"
                          >
                            Sync to Desktop
                          </button>
                        </div>
                        <label className="block text-[11px]">
                          <span className="flex justify-between font-mono text-neutral-600">
                            <span>Horizontal</span>
                            <span>{studio.display.mobilePosition.x}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={studio.display.mobilePosition.x}
                            onChange={(e) =>
                              updateDisplay((d) => ({
                                ...d,
                                mobilePosition: {
                                  ...d.mobilePosition,
                                  x: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                        <label className="block text-[11px]">
                          <span className="flex justify-between font-mono text-neutral-600">
                            <span>Vertical</span>
                            <span>{studio.display.mobilePosition.y}%</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={studio.display.mobilePosition.y}
                            onChange={(e) =>
                              updateDisplay((d) => ({
                                ...d,
                                mobilePosition: {
                                  ...d.mobilePosition,
                                  y: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full accent-black cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Background Color */}
                    <div className="pt-2 border-t border-[#EFEFEF] space-y-2">
                      <p className="text-xs font-semibold text-black">
                        Container Background Color
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        {STUDIO_BACKGROUND_PRESETS.map((p) => (
                          <button
                            key={p.hex}
                            type="button"
                            onClick={() =>
                              updateDisplay((d) => ({ ...d, backgroundColor: p.hex }))
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border text-[11px] cursor-pointer ${
                              studio.display.backgroundColor.toUpperCase() === p.hex.toUpperCase()
                                ? 'border-black bg-neutral-100 font-semibold'
                                : 'border-[#DCDCDC] hover:border-black'
                            }`}
                          >
                            <span
                              className="w-3.5 h-3.5 border border-black/20"
                              style={{ backgroundColor: p.hex }}
                            />
                            <span>{p.label}</span>
                          </button>
                        ))}
                        <input
                          type="color"
                          aria-label="Custom container background color"
                          value={studio.display.backgroundColor}
                          onChange={(e) =>
                            updateDisplay((d) => ({
                              ...d,
                              backgroundColor: e.target.value.toUpperCase(),
                            }))
                          }
                          className="w-9 h-8 border border-[#DCDCDC] cursor-pointer p-0.5 bg-white"
                        />
                      </div>
                    </div>

                    {/* Hover Behavior & Thumbnail Display */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EFEFEF]">
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-black">Card Hover Behavior</p>
                        <select
                          aria-label="Card hover behavior"
                          value={studio.display.hoverBehavior}
                          onChange={(e) =>
                            updateDisplay((d) => ({
                              ...d,
                              hoverBehavior: e.target.value as ProductImageDisplaySettings['hoverBehavior'],
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        >
                          <option value="secondary-image">Swap to Secondary Image</option>
                          <option value="zoom">Smooth Subtle Zoom</option>
                          <option value="none">No Hover Motion</option>
                        </select>

                        {studio.display.hoverBehavior === 'secondary-image' &&
                          studio.items.length > 1 && (
                            <label className="block text-[11px] text-neutral-600">
                              <span className="block mb-1">Hover Image Slot</span>
                              <select
                                value={studio.display.hoverImageIndex ?? 1}
                                onChange={(e) =>
                                  updateDisplay((d) => ({
                                    ...d,
                                    hoverImageIndex: Number(e.target.value),
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-[#DCDCDC] bg-white"
                              >
                                {studio.items.slice(1).map((it, offset) => (
                                  <option key={it.id} value={offset + 1}>
                                    #{offset + 2} — {it.angle}
                                  </option>
                                ))}
                              </select>
                            </label>
                          )}
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-black">
                          Detail Page Thumbnail Layout
                        </p>
                        <select
                          aria-label="Gallery thumbnail display mode"
                          value={studio.display.galleryThumbnailMode}
                          onChange={(e) =>
                            updateDisplay((d) => ({
                              ...d,
                              galleryThumbnailMode: e.target.value as ProductImageDisplaySettings['galleryThumbnailMode'],
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        >
                          <option value="strip">Horizontal Strip (Default)</option>
                          <option value="grid">Multi-Column Grid</option>
                          <option value="compact">Compact Mini Strip</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Right Live Display Settings Card Preview (5 cols) */}
                  <div className="lg:col-span-5 bg-white border border-[#E0E0E0] p-5 space-y-4">
                    <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                      Live Display Preview (Desktop Card)
                    </p>
                    <div className="max-w-[290px] mx-auto">
                      <ProductCard
                        product={livePreviewProduct}
                        forceViewport="desktop"
                        onSelect={() => undefined}
                        onQuickView={() => undefined}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* STICKY STUDIO FOOTER */}
        <footer className="px-4 sm:px-6 py-3.5 bg-white border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {activeItem && (
              <>
                <button
                  type="button"
                  onClick={handleResetCropOnly}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D4D4D4] text-xs font-medium text-black hover:border-black cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Crop</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestoreOriginalImage}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D4D4D4] text-xs font-medium text-black hover:border-black cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Original Image</span>
                </button>
              </>
            )}

            {studioNotice && (
              <span
                className={`text-xs px-2.5 py-1 border ${
                  studioNotice.type === 'error'
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : studioNotice.type === 'success'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-neutral-50 border-[#DCDCDC] text-neutral-800'
                }`}
              >
                {studioNotice.text}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D4D4] text-xs font-medium text-black hover:border-black cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Changes</span>
            </button>

            <button
              type="button"
              disabled={Boolean(saving) || uploading}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-black bg-white text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {saving === 'save' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5" />
              )}
              <span>{saving === 'save' ? 'Saving...' : 'Save Image Changes'}</span>
            </button>

            {showPublishButton && onPublish && (
              <button
                type="button"
                disabled={Boolean(saving) || uploading}
                onClick={() => void handlePublish()}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {saving === 'publish' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{saving === 'publish' ? 'Publishing...' : 'Publish Changes'}</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
