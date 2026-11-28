import type {
  ImageCropArea,
  ImageCropRatioPreset,
  ImageFocalPoint,
  Product,
  ProductAspectRatioOption,
  ProductDisplayAlignment,
  ProductImageDisplaySettings,
  ProductImageEditConfig,
  ProductImageStudioConfig,
  ProductImageStudioItem,
} from '../types';
import { normalizeProductImageAngle } from './cloudinary';

export const DEFAULT_CROP_AREA: ImageCropArea = {
  x: 0,
  y: 0,
  width: 100,
  height: 100,
};

export const DEFAULT_FOCAL_POINT: ImageFocalPoint = {
  x: 50,
  y: 50,
};

export const DEFAULT_IMAGE_EDIT_CONFIG: ProductImageEditConfig = {
  cropRatio: 'original',
  cropArea: { ...DEFAULT_CROP_AREA },
  zoom: 1,
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  focalPoint: { ...DEFAULT_FOCAL_POINT },
  mobileFocalPoint: { ...DEFAULT_FOCAL_POINT },
  useSeparateMobilePosition: false,
};

export const DEFAULT_PRODUCT_DISPLAY_SETTINGS: ProductImageDisplaySettings = {
  fit: 'cover',
  alignment: 'center',
  backgroundColor: '#F5F5F5',
  aspectRatio: '3/4',
  desktopPosition: { ...DEFAULT_FOCAL_POINT },
  mobilePosition: { ...DEFAULT_FOCAL_POINT },
  hoverBehavior: 'secondary-image',
  hoverImageIndex: 1,
  galleryThumbnailMode: 'strip',
};

export const STUDIO_BACKGROUND_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Studio Light', hex: '#F5F5F5' },
  { label: 'Pure White', hex: '#FFFFFF' },
  { label: 'Warm Linen', hex: '#EFECE6' },
  { label: 'Soft Slate', hex: '#EAECEF' },
  { label: 'Obsidian', hex: '#121212' },
];

export const CROP_RATIO_OPTIONS: Array<{
  id: ImageCropRatioPreset;
  label: string;
  ratio: number | null;
}> = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: '1:1 Square', ratio: 1 },
  { id: '4:5', label: '4:5 Portrait', ratio: 4 / 5 },
  { id: '3:4', label: '3:4 Portrait', ratio: 3 / 4 },
  { id: '16:9', label: '16:9 Landscape', ratio: 16 / 9 },
  { id: 'custom', label: 'Custom Crop', ratio: null },
];

export function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function normalizeCropArea(raw?: Partial<ImageCropArea> | null): ImageCropArea {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CROP_AREA };
  const x = clampNum(raw.x, 0, 95, 0);
  const y = clampNum(raw.y, 0, 95, 0);
  const maxW = Math.max(5, 100 - x);
  const maxH = Math.max(5, 100 - y);
  const width = clampNum(raw.width, 5, maxW, 100 - x);
  const height = clampNum(raw.height, 5, maxH, 100 - y);
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
  };
}

export function normalizeFocalPoint(
  raw?: Partial<ImageFocalPoint> | null,
  fallback: ImageFocalPoint = DEFAULT_FOCAL_POINT
): ImageFocalPoint {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  return {
    x: Math.round(clampNum(raw.x, 0, 100, fallback.x)),
    y: Math.round(clampNum(raw.y, 0, 100, fallback.y)),
  };
}

export function getAlignmentFocalPoint(
  alignment: ProductDisplayAlignment,
  customPoint?: ImageFocalPoint
): ImageFocalPoint {
  switch (alignment) {
    case 'top':
      return { x: 50, y: 15 };
    case 'bottom':
      return { x: 50, y: 85 };
    case 'left':
      return { x: 18, y: 50 };
    case 'right':
      return { x: 82, y: 50 };
    case 'top-left':
      return { x: 20, y: 18 };
    case 'top-right':
      return { x: 80, y: 18 };
    case 'bottom-left':
      return { x: 20, y: 82 };
    case 'bottom-right':
      return { x: 80, y: 82 };
    case 'custom':
      return normalizeFocalPoint(customPoint);
    case 'center':
    default:
      return { x: 50, y: 50 };
  }
}

export function normalizeImageEditConfig(
  raw?: Partial<ProductImageEditConfig> | null
): ProductImageEditConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_IMAGE_EDIT_CONFIG,
      cropArea: { ...DEFAULT_CROP_AREA },
      focalPoint: { ...DEFAULT_FOCAL_POINT },
      mobileFocalPoint: { ...DEFAULT_FOCAL_POINT },
    };
  }
  const validRatios: ImageCropRatioPreset[] = [
    'original',
    '1:1',
    '4:5',
    '3:4',
    '16:9',
    'custom',
  ];
  const validRotations: Array<0 | 90 | 180 | 270> = [0, 90, 180, 270];
  const rotationNum = Number(raw.rotation);
  const rotation = validRotations.includes(rotationNum as 0 | 90 | 180 | 270)
    ? (rotationNum as 0 | 90 | 180 | 270)
    : 0;
  const focalPoint = normalizeFocalPoint(raw.focalPoint);
  const mobileFocalPoint = normalizeFocalPoint(raw.mobileFocalPoint, focalPoint);

  return {
    cropRatio: validRatios.includes(raw.cropRatio as ImageCropRatioPreset)
      ? (raw.cropRatio as ImageCropRatioPreset)
      : 'original',
    cropArea: normalizeCropArea(raw.cropArea),
    zoom: Number(clampNum(raw.zoom, 1, 3, 1).toFixed(2)),
    rotation,
    flipHorizontal: Boolean(raw.flipHorizontal),
    flipVertical: Boolean(raw.flipVertical),
    brightness: Math.round(clampNum(raw.brightness, -50, 50, 0)),
    contrast: Math.round(clampNum(raw.contrast, -50, 50, 0)),
    saturation: Math.round(clampNum(raw.saturation, -100, 100, 0)),
    focalPoint,
    mobileFocalPoint,
    useSeparateMobilePosition: Boolean(raw.useSeparateMobilePosition),
  };
}

export function normalizeProductDisplaySettings(
  raw?: Partial<ProductImageDisplaySettings> | null
): ProductImageDisplaySettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_PRODUCT_DISPLAY_SETTINGS,
      desktopPosition: { ...DEFAULT_FOCAL_POINT },
      mobilePosition: { ...DEFAULT_FOCAL_POINT },
    };
  }
  const validAligns: ProductDisplayAlignment[] = [
    'center',
    'top',
    'bottom',
    'left',
    'right',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
    'custom',
  ];
  const validRatios: ProductImageDisplaySettings['aspectRatio'][] = [
    '3/4',
    '4/5',
    '1/1',
    '4/3',
    'auto',
  ];
  const validHover: ProductImageDisplaySettings['hoverBehavior'][] = [
    'secondary-image',
    'zoom',
    'none',
  ];
  const validThumbModes: ProductImageDisplaySettings['galleryThumbnailMode'][] = [
    'strip',
    'grid',
    'compact',
  ];

  const desktopPosition = normalizeFocalPoint(raw.desktopPosition);
  const mobilePosition = normalizeFocalPoint(raw.mobilePosition, desktopPosition);
  const bgColor =
    typeof raw.backgroundColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.backgroundColor.trim())
      ? raw.backgroundColor.trim()
      : '#F5F5F5';

  return {
    fit: raw.fit === 'contain' ? 'contain' : 'cover',
    alignment: validAligns.includes(raw.alignment as ProductDisplayAlignment)
      ? (raw.alignment as ProductDisplayAlignment)
      : 'center',
    backgroundColor: bgColor,
    aspectRatio: validRatios.includes(raw.aspectRatio as ProductImageDisplaySettings['aspectRatio'])
      ? (raw.aspectRatio as ProductImageDisplaySettings['aspectRatio'])
      : '3/4',
    desktopPosition,
    mobilePosition,
    hoverBehavior: validHover.includes(raw.hoverBehavior as ProductImageDisplaySettings['hoverBehavior'])
      ? (raw.hoverBehavior as ProductImageDisplaySettings['hoverBehavior'])
      : 'secondary-image',
    hoverImageIndex: Math.round(clampNum(raw.hoverImageIndex, 0, 9, 1)),
    galleryThumbnailMode: validThumbModes.includes(
      raw.galleryThumbnailMode as ProductImageDisplaySettings['galleryThumbnailMode']
    )
      ? (raw.galleryThumbnailMode as ProductImageDisplaySettings['galleryThumbnailMode'])
      : 'strip',
  };
}

/**
 * Checks whether an image edit configuration has any visual crop/transform/tonal adjustment.
 */
export function hasImageTransformEdits(edit: ProductImageEditConfig): boolean {
  const cropped =
    edit.cropArea.x > 0.5 ||
    edit.cropArea.y > 0.5 ||
    edit.cropArea.width < 99.5 ||
    edit.cropArea.height < 99.5;
  return (
    cropped ||
    edit.rotation !== 0 ||
    edit.flipHorizontal ||
    edit.flipVertical ||
    edit.brightness !== 0 ||
    edit.contrast !== 0 ||
    edit.saturation !== 0
  );
}

/**
 * Checks if a URL is hosted on Cloudinary and supports non-destructive URL transformations.
 */
export function isCloudinaryDeliveryUrl(url: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(url.trim());
}

/**
 * Strips any existing transformation segments from a Cloudinary URL back to its pristine upload asset URL.
 */
export function stripCloudinaryTransforms(url: string): string {
  const trimmed = url.trim();
  const match = trimmed.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/i);
  if (!match) return trimmed;
  const prefix = match[1];
  const rest = match[2];
  const versionIdx = rest.search(/(?:^|\/)v\d+\//);
  if (versionIdx >= 0) {
    const sliced = rest.slice(versionIdx).replace(/^\//, '');
    return `${prefix}${sliced}`;
  }
  return trimmed;
}

/**
 * Builds a clean, reversible, non-destructive Cloudinary transformation URL from an original asset URL.
 * If the image is not a Cloudinary asset, returns the original URL untouched (CSS fallbacks handle preview).
 */
export function buildCloudinaryEditedUrl(
  originalUrl: string,
  rawEdit: ProductImageEditConfig
): string {
  const cleanOriginal = stripCloudinaryTransforms(originalUrl);
  if (!cleanOriginal || !isCloudinaryDeliveryUrl(cleanOriginal)) {
    return originalUrl.trim();
  }

  const edit = normalizeImageEditConfig(rawEdit);
  const stages: string[] = [];

  if (edit.rotation !== 0) {
    stages.push(`a_${edit.rotation}`);
  }
  if (edit.flipHorizontal) {
    stages.push('a_hflip');
  }
  if (edit.flipVertical) {
    stages.push('a_vflip');
  }

  const isCropped =
    edit.cropArea.x > 0.5 ||
    edit.cropArea.y > 0.5 ||
    edit.cropArea.width < 99.5 ||
    edit.cropArea.height < 99.5;

  if (isCropped) {
    const rx = clampNum(edit.cropArea.x / 100, 0, 0.96, 0).toFixed(4);
    const ry = clampNum(edit.cropArea.y / 100, 0, 0.96, 0).toFixed(4);
    const rw = clampNum(edit.cropArea.width / 100, 0.04, 0.9999, 0.9999).toFixed(4);
    const rh = clampNum(edit.cropArea.height / 100, 0.04, 0.9999, 0.9999).toFixed(4);
    stages.push(`c_crop,g_north_west,x_${rx},y_${ry},w_${rw},h_${rh}`);
  }

  const colorParts: string[] = [];
  if (edit.brightness !== 0) colorParts.push(`e_brightness:${edit.brightness}`);
  if (edit.contrast !== 0) colorParts.push(`e_contrast:${edit.contrast}`);
  if (edit.saturation !== 0) colorParts.push(`e_saturation:${edit.saturation}`);
  if (colorParts.length > 0) {
    stages.push(colorParts.join(','));
  }

  if (stages.length === 0) {
    return cleanOriginal;
  }

  stages.push('f_auto,q_auto');

  const marker = '/image/upload/';
  const idx = cleanOriginal.indexOf(marker);
  if (idx === -1) return cleanOriginal;
  const before = cleanOriginal.slice(0, idx + marker.length);
  const after = cleanOriginal.slice(idx + marker.length);
  return `${before}${stages.join('/')}/${after}`;
}

/**
 * Reconciles product.images / imagePublicIds / imageAngles with product.imageStudio safely.
 */
export function normalizeProductImageStudio(
  product?: Partial<Product> | null,
  rawStudio?: Partial<ProductImageStudioConfig> | null
): ProductImageStudioConfig {
  const urls = Array.isArray(product?.images)
    ? product!.images.filter(Boolean)
    : product?.imageUrl
      ? [product.imageUrl]
      : [];
  const publicIds = Array.isArray(product?.imagePublicIds) ? product!.imagePublicIds : [];
  const angles = Array.isArray(product?.imageAngles) ? product!.imageAngles : [];

  const sourceStudio = rawStudio || product?.imageStudio;
  const existingItems = Array.isArray(sourceStudio?.items) ? sourceStudio!.items : [];

  const items: ProductImageStudioItem[] =
    urls.length > 0
      ? urls.slice(0, 10).map((url, idx) => {
          const matched =
            existingItems[idx] &&
            (existingItems[idx].editedUrl === url || existingItems[idx].originalUrl === url)
              ? existingItems[idx]
              : existingItems.find((it) => it.editedUrl === url || it.originalUrl === url);

          const edit = normalizeImageEditConfig(matched?.edit);
          const originalUrl = matched?.originalUrl || stripCloudinaryTransforms(url);
          const editedUrl =
            matched?.editedUrl || buildCloudinaryEditedUrl(originalUrl, edit) || url;

          return {
            id: matched?.id || `img-${idx + 1}`,
            originalUrl,
            originalPublicId: matched?.originalPublicId || publicIds[idx] || '',
            editedUrl,
            angle: normalizeProductImageAngle(matched?.angle || angles[idx], idx),
            width: typeof matched?.width === 'number' ? matched.width : undefined,
            height: typeof matched?.height === 'number' ? matched.height : undefined,
            sizeBytes: typeof matched?.sizeBytes === 'number' ? matched.sizeBytes : undefined,
            isPrimary: idx === 0,
            edit,
            updatedAt: matched?.updatedAt,
          };
        })
      : existingItems.slice(0, 10).map((item, idx) => {
          const edit = normalizeImageEditConfig(item.edit);
          const originalUrl = item.originalUrl || stripCloudinaryTransforms(item.editedUrl || '');
          return {
            id: item.id || `img-${idx + 1}`,
            originalUrl,
            originalPublicId: item.originalPublicId || '',
            editedUrl: item.editedUrl || buildCloudinaryEditedUrl(originalUrl, edit),
            angle: normalizeProductImageAngle(item.angle, idx),
            width: typeof item.width === 'number' ? item.width : undefined,
            height: typeof item.height === 'number' ? item.height : undefined,
            sizeBytes: typeof item.sizeBytes === 'number' ? item.sizeBytes : undefined,
            isPrimary: idx === 0,
            edit,
            updatedAt: item.updatedAt,
          };
        });

  return {
    version: 1,
    items,
    display: normalizeProductDisplaySettings(sourceStudio?.display),
    updatedAt: sourceStudio?.updatedAt,
  };
}

export interface ResolvedImagePresentation {
  url: string;
  originalUrl: string;
  objectFit: 'cover' | 'contain';
  desktopObjectPosition: string;
  mobileObjectPosition: string;
  backgroundColor: string;
  scale: number;
  transformOrigin: string;
  filterCss: string;
  fallbackTransformCss: string;
  aspectRatioSetting: ProductAspectRatioOption | 'auto';
}

/**
 * Computes deterministic CSS & image presentation properties for any product photo slot
 * across ProductCard, ProductDetailPage, QuickViewModal, and Admin Previews.
 */
export function resolveProductImagePresentation(
  product: Partial<Product> | null | undefined,
  imageIndex = 0
): ResolvedImagePresentation {
  const studio = product?.imageStudio
    ? normalizeProductImageStudio(product, product.imageStudio)
    : null;
  const fallbackUrls =
    product?.images && product.images.length > 0
      ? product.images
      : product?.imageUrl
        ? [product.imageUrl]
        : [];
  const item = studio?.items[imageIndex];
  const display = studio?.display || DEFAULT_PRODUCT_DISPLAY_SETTINGS;

  const url = item?.editedUrl || fallbackUrls[imageIndex] || fallbackUrls[0] || '';
  const originalUrl = item?.originalUrl || stripCloudinaryTransforms(url);
  const edit = item?.edit || DEFAULT_IMAGE_EDIT_CONFIG;

  const alignBase = getAlignmentFocalPoint(display.alignment, display.desktopPosition);

  // Per-image focal point overrides generic alignment if explicitly set away from 50/50
  const hasCustomImageFocal =
    edit.focalPoint.x !== 50 || edit.focalPoint.y !== 50;
  const hasCustomProductDesktop =
    display.desktopPosition.x !== 50 || display.desktopPosition.y !== 50;
  const desktopFocal = hasCustomImageFocal
    ? edit.focalPoint
    : hasCustomProductDesktop
      ? display.desktopPosition
      : alignBase;

  const hasCustomMobileImageFocal =
    Boolean(edit.useSeparateMobilePosition) &&
    edit.mobileFocalPoint &&
    (edit.mobileFocalPoint.x !== edit.focalPoint.x ||
      edit.mobileFocalPoint.y !== edit.focalPoint.y);
  const hasCustomProductMobile =
    display.mobilePosition.x !== 50 || display.mobilePosition.y !== 50;
  const mobileFocal = hasCustomMobileImageFocal
    ? edit.mobileFocalPoint!
    : hasCustomProductMobile
      ? display.mobilePosition
      : desktopFocal;

  const desktopObjectPosition = `${desktopFocal.x}% ${desktopFocal.y}%`;
  const mobileObjectPosition = `${mobileFocal.x}% ${mobileFocal.y}%`;

  // If image is NOT hosted on Cloudinary, also apply tonal/orientation filters in CSS so edits remain visible
  const isCld = isCloudinaryDeliveryUrl(originalUrl);
  let filterCss = '';
  let fallbackTransformCss = '';
  if (!isCld) {
    const fParts: string[] = [];
    if (edit.brightness !== 0) fParts.push(`brightness(${(100 + edit.brightness) / 100})`);
    if (edit.contrast !== 0) fParts.push(`contrast(${(100 + edit.contrast) / 100})`);
    if (edit.saturation !== 0) fParts.push(`saturate(${(100 + edit.saturation) / 100})`);
    filterCss = fParts.join(' ');

    const tParts: string[] = [];
    if (edit.rotation !== 0) tParts.push(`rotate(${edit.rotation}deg)`);
    if (edit.flipHorizontal) tParts.push('scaleX(-1)');
    if (edit.flipVertical) tParts.push('scaleY(-1)');
    fallbackTransformCss = tParts.join(' ');
  }

  return {
    url,
    originalUrl,
    objectFit: display.fit,
    desktopObjectPosition,
    mobileObjectPosition,
    backgroundColor: display.backgroundColor,
    scale: clampNum(edit.zoom, 1, 3, 1),
    transformOrigin: desktopObjectPosition,
    filterCss,
    fallbackTransformCss,
    aspectRatioSetting: display.aspectRatio,
  };
}

/**
 * Formats natural aspect ratio string (e.g., "3:4 (0.75)") and resolution quality tier.
 */
export function describeImageDimensions(width?: number, height?: number): {
  dimensionsText: string;
  aspectRatioText: string;
  qualityLabel: string;
} {
  if (!width || !height || width <= 0 || height <= 0) {
    return {
      dimensionsText: 'Loading dimensions...',
      aspectRatioText: '—',
      qualityLabel: 'Pending Inspection',
    };
  }
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(Math.round(width), Math.round(height)) || 1;
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  const simpleRatio =
    rw <= 24 && rh <= 24 ? `${rw}:${rh}` : `${(width / height).toFixed(2)}:1`;
  const minEdge = Math.min(width, height);
  const qualityLabel =
    minEdge >= 1200
      ? 'Studio Ultra Sharp (Print Ready)'
      : minEdge >= 800
        ? 'High Resolution (Storefront Optimal)'
        : minEdge >= 480
          ? 'Standard Web Resolution'
          : 'Low Resolution (Recommended >= 800px)';

  return {
    dimensionsText: `${width} × ${height} px`,
    aspectRatioText: `${simpleRatio} (${(width / height).toFixed(2)})`,
    qualityLabel,
  };
}

export function probeRemoteImageMetadata(url: string): Promise<{
  width: number;
  height: number;
  sizeBytes?: number;
}> {
  return new Promise((resolve) => {
    if (!url || typeof Image === 'undefined') {
      resolve({ width: 0, height: 0 });
      return;
    }
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 0,
        height: img.naturalHeight || 0,
      });
    };
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}
