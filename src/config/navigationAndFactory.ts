import {
  FactoryMediaCropRatio,
  FactoryShowcaseConfig,
  FactoryShowcaseSnapshot,
  FactoryStageImage,
  FactoryStageItem,
  HeaderPrimaryLinkConfig,
  MenuBannerAnimationPreset,
  MenuBannerItem,
  MenuDestinationType,
  MenuNavItem,
  MenuNavigationConfig,
  MenuNavigationSnapshot,
  PageRoute,
  StudioFontId,
} from '../types';

export const DEFAULT_FACTORY_STAGES: FactoryStageItem[] = [
  {
    id: 'stage-fabric-selection',
    stepNumber: 1,
    title: 'Fabric Selection',
    description:
      'Mill-certified poly-wool suiting, 2-ply cotton poplins, and high-GSM industrial twills curated for breathable comfort and repeatable batch dye lots.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 1,
  },
  {
    id: 'stage-fabric-inspection',
    stepNumber: 2,
    title: 'Fabric Inspection',
    description:
      '4-point surface inspection alongside GSM weight validation, tensile strength verification, and shrinkage control before any roll enters cutting.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 2,
  },
  {
    id: 'stage-pattern-making',
    stepNumber: 3,
    title: 'Pattern Making',
    description:
      'Master pattern engineering and graded size matrices from XS to 4XL so every department receives crisp, proportion-true silhouettes.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 3,
  },
  {
    id: 'stage-cutting',
    stepNumber: 4,
    title: 'Cutting',
    description:
      'Tension-free fabric spreading and grain-true precision cutting aligned across collars, plackets, pockets, and panels.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 4,
  },
  {
    id: 'stage-stitching-tailoring',
    stepNumber: 5,
    title: 'Stitching & Tailoring',
    description:
      'High-density lockstitch assembly, reinforced stress-point bar-tacking, fused collar interlinings, and clean internal seam finishing.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 5,
  },
  {
    id: 'stage-embroidery-branding',
    stepNumber: 6,
    title: 'Embroidery & Branding',
    description:
      'Multi-head computerised monogram embroidery, colour-matched thread palettes, woven labels, and crisp institutional insignia application.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 6,
  },
  {
    id: 'stage-quality-inspection',
    stepNumber: 7,
    title: 'Quality Inspection',
    description:
      'Structured multi-point garment audits measuring chest, shoulder, hem symmetry, button pull strength, and spotless finishing.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 7,
  },
  {
    id: 'stage-finishing-packaging',
    stepNumber: 8,
    title: 'Finishing & Packaging',
    description:
      'Precision steam pressing, micro-thread trimming, individual size tagging, and department-wise carton packing.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 8,
  },
  {
    id: 'stage-final-dispatch',
    stepNumber: 9,
    title: 'Final Dispatch',
    description:
      'Archived production specs for effortless repeat orders paired with scheduled pan-India and institutional logistics dispatch.',
    images: [],
    videoUrl: '',
    videoPublicId: '',
    visible: true,
    sortOrder: 9,
  },
];

export const DEFAULT_FACTORY_SHOWCASE_SNAPSHOT: FactoryShowcaseSnapshot = {
  enabled: true,
  sectionKicker: 'IN-HOUSE MANUFACTURING FLOOR',
  sectionTitle: 'FROM FABRIC TO FINISHED UNIFORM',
  sectionSubtitle:
    'Nine disciplined manufacturing checkpoints inside CHOUDHARY & SONS — built for institutional durability, fit consistency, and effortless repeat orders.',
  layout: 'editorial-cards',
  stages: DEFAULT_FACTORY_STAGES.map((s) => ({ ...s, images: [] })),
};

export const DEFAULT_FACTORY_SHOWCASE_CONFIG: FactoryShowcaseConfig = {
  version: 1,
  ...DEFAULT_FACTORY_SHOWCASE_SNAPSHOT,
  publishStatus: 'published',
  publishedAt: null,
  draftUpdatedAt: null,
  draftState: null,
  previousPublished: null,
};

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

export function buildFactoryCropUrl(
  originalUrl: string,
  cropRatio: FactoryMediaCropRatio,
  focalX: number,
  focalY: number
): string {
  const clean = (originalUrl || '').trim();
  if (!clean) return '';
  if (!clean.includes('res.cloudinary.com') || !clean.includes('/image/upload/')) {
    return clean;
  }
  const cleanRatioMap: Record<FactoryMediaCropRatio, string> = {
    original: '',
    '1:1': 'ar_1:1,c_fill',
    '4:3': 'ar_4:3,c_fill',
    '16:9': 'ar_16:9,c_fill',
    '4:5': 'ar_4:5,c_fill',
  };
  const ratioTransform = cleanRatioMap[cropRatio];
  if (!ratioTransform) {
    return clean;
  }
  const gravity =
    focalY < 34 ? 'g_north' : focalY > 66 ? 'g_south' : focalX < 34 ? 'g_west' : focalX > 66 ? 'g_east' : 'g_center';

  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (idx < 0) return clean;
  const prefix = clean.slice(0, idx + marker.length);
  const rest = clean.slice(idx + marker.length);
  const cleanRest = rest.replace(/^(ar_[^/]+,|c_[^/]+,|g_[^/]+,|q_[^/]+,|f_[^/]+)+[^/]*\//, '');
  return `${prefix}${ratioTransform},${gravity},q_auto:good,f_auto/${cleanRest}`;
}

function normalizeStageImage(raw: Partial<FactoryStageImage> | null | undefined, idx: number): FactoryStageImage | null {
  if (!raw || typeof raw !== 'object') return null;
  const url = typeof raw.url === 'string' ? raw.url.trim() : '';
  const orig = typeof raw.originalUrl === 'string' && raw.originalUrl.trim() ? raw.originalUrl.trim() : url;
  if (!url && !orig) return null;
  const validRatios: FactoryMediaCropRatio[] = ['original', '1:1', '4:3', '16:9', '4:5'];
  const cropRatio: FactoryMediaCropRatio =
    raw.cropRatio && validRatios.includes(raw.cropRatio) ? raw.cropRatio : 'original';
  const focalX = clampNumber(raw.focalX, 0, 100, 50);
  const focalY = clampNumber(raw.focalY, 0, 100, 50);
  const zoom = clampNumber(raw.zoom, 1, 2, 1);

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `fimg-${idx + 1}`,
    url: buildFactoryCropUrl(orig || url, cropRatio, focalX, focalY) || url,
    originalUrl: orig || url,
    publicId: typeof raw.publicId === 'string' ? raw.publicId.trim().slice(0, 255) : '',
    alt: typeof raw.alt === 'string' ? raw.alt.trim().slice(0, 200) : '',
    focalX,
    focalY,
    cropRatio,
    zoom,
  };
}

function normalizeFactoryStage(
  raw: Partial<FactoryStageItem> | null | undefined,
  idx: number
): FactoryStageItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  if (!title) return null;
  const images = Array.isArray(raw.images)
    ? raw.images
        .map((img, i) => normalizeStageImage(img, i))
        .filter((img): img is FactoryStageImage => Boolean(img))
        .slice(0, 8)
    : [];

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
        : `stage-${idx + 1}`,
    stepNumber: Math.max(1, Math.min(99, Math.round(Number(raw.stepNumber) || idx + 1))),
    title,
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 500) : '',
    images,
    videoUrl: typeof raw.videoUrl === 'string' ? raw.videoUrl.trim().slice(0, 2048) : '',
    videoPublicId: typeof raw.videoPublicId === 'string' ? raw.videoPublicId.trim().slice(0, 255) : '',
    videoPosterUrl: typeof raw.videoPosterUrl === 'string' ? raw.videoPosterUrl.trim().slice(0, 2048) : '',
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
  };
}

export function normalizeFactoryShowcaseSnapshot(
  raw?: Partial<FactoryShowcaseSnapshot> | null
): FactoryShowcaseSnapshot {
  const validLayouts = ['editorial-cards', 'timeline', 'horizontal-strip'] as const;
  const parsedStages = Array.isArray(raw?.stages)
    ? raw.stages
        .map((s, idx) => normalizeFactoryStage(s, idx))
        .filter((s): s is FactoryStageItem => Boolean(s))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((s, idx) => ({ ...s, sortOrder: idx + 1, stepNumber: idx + 1 }))
        .slice(0, 20)
    : DEFAULT_FACTORY_STAGES.map((s) => ({ ...s, images: [] }));

  return {
    enabled: raw?.enabled !== undefined ? Boolean(raw.enabled) : true,
    sectionKicker:
      typeof raw?.sectionKicker === 'string'
        ? raw.sectionKicker.trim().slice(0, 100) || DEFAULT_FACTORY_SHOWCASE_SNAPSHOT.sectionKicker
        : DEFAULT_FACTORY_SHOWCASE_SNAPSHOT.sectionKicker,
    sectionTitle:
      typeof raw?.sectionTitle === 'string'
        ? raw.sectionTitle.trim().slice(0, 140) || DEFAULT_FACTORY_SHOWCASE_SNAPSHOT.sectionTitle
        : DEFAULT_FACTORY_SHOWCASE_SNAPSHOT.sectionTitle,
    sectionSubtitle:
      typeof raw?.sectionSubtitle === 'string'
        ? raw.sectionSubtitle.trim().slice(0, 320)
        : DEFAULT_FACTORY_SHOWCASE_SNAPSHOT.sectionSubtitle,
    layout:
      raw?.layout && (validLayouts as readonly string[]).includes(raw.layout)
        ? raw.layout
        : 'editorial-cards',
    stages: parsedStages.length > 0 ? parsedStages : DEFAULT_FACTORY_STAGES.map((s) => ({ ...s, images: [] })),
  };
}

export function normalizeFactoryShowcaseConfig(
  raw?: Partial<FactoryShowcaseConfig> | null
): FactoryShowcaseConfig {
  const core = normalizeFactoryShowcaseSnapshot(raw);
  return {
    version: 1,
    ...core,
    publishStatus: raw?.publishStatus === 'draft' ? 'draft' : 'published',
    publishedAt: typeof raw?.publishedAt === 'string' ? raw.publishedAt : null,
    draftUpdatedAt: typeof raw?.draftUpdatedAt === 'string' ? raw.draftUpdatedAt : null,
    draftState:
      raw?.draftState && typeof raw.draftState === 'object'
        ? normalizeFactoryShowcaseSnapshot(raw.draftState)
        : null,
    previousPublished:
      raw?.previousPublished && typeof raw.previousPublished === 'object'
        ? normalizeFactoryShowcaseSnapshot(raw.previousPublished)
        : null,
  };
}

export function getPublishedFactoryShowcase(
  raw?: Partial<FactoryShowcaseConfig> | null
): FactoryShowcaseConfig {
  const norm = normalizeFactoryShowcaseConfig(raw);
  return { ...norm, draftState: null };
}

export function getDraftFactoryShowcase(
  raw?: Partial<FactoryShowcaseConfig> | null
): FactoryShowcaseConfig {
  const norm = normalizeFactoryShowcaseConfig(raw);
  if (!norm.draftState) return norm;
  return {
    version: 1,
    ...norm.draftState,
    publishStatus: norm.publishStatus || 'draft',
    publishedAt: norm.publishedAt || null,
    draftUpdatedAt: norm.draftUpdatedAt || null,
    draftState: norm.draftState,
    previousPublished: norm.previousPublished || null,
  };
}

// ---------------------------------------------------------------------------
// NAVIGATION & MENU STUDIO DEFAULTS & NORMALIZER
// ---------------------------------------------------------------------------

export const DEFAULT_HEADER_PRIMARY_LINKS: HeaderPrimaryLinkConfig[] = [
  { key: 'collections', label: 'COLLECTIONS', route: 'products', visible: true },
  { key: 'custom-uniforms', label: 'CUSTOM UNIFORMS', route: 'custom-uniforms', visible: true },
  { key: 'bulk-orders', label: 'BULK ORDERS', route: 'bulk-orders', visible: true },
];

export const DEFAULT_EXPLORE_MENU_ITEMS: MenuNavItem[] = [
  { id: 'menu-home', label: 'Home', destinationType: 'route', destination: 'home', visible: true, sortOrder: 1 },
  { id: 'menu-collections', label: 'Collections', destinationType: 'route', destination: 'products', visible: true, sortOrder: 2 },
  { id: 'menu-shop-all', label: 'Shop All Apparel', destinationType: 'route', destination: 'products', visible: true, sortOrder: 3 },
  { id: 'menu-custom', label: 'Custom Uniforms', destinationType: 'route', destination: 'custom-uniforms', visible: true, sortOrder: 4 },
  { id: 'menu-bulk', label: 'Bulk Orders & Institutional', destinationType: 'route', destination: 'bulk-orders', visible: true, sortOrder: 5 },
  { id: 'menu-quote', label: 'Request a Quotation', destinationType: 'route', destination: 'bulk-orders', visible: true, sortOrder: 6 },
  { id: 'menu-journal', label: 'Journal & Insights', destinationType: 'route', destination: 'journal', visible: true, sortOrder: 7 },
  { id: 'menu-about', label: 'About CHOUDHARY & SONS', destinationType: 'route', destination: 'about', visible: true, sortOrder: 8 },
  { id: 'menu-contact', label: 'Contact & Factory Desk', destinationType: 'route', destination: 'contact', visible: true, sortOrder: 9 },
];

export const DEFAULT_MENU_NAVIGATION_SNAPSHOT: MenuNavigationSnapshot = {
  headerLinks: DEFAULT_HEADER_PRIMARY_LINKS.map((l) => ({ ...l })),
  menuLayout: 'fullscreen-editorial',
  menuBgColor: '#FFFFFF',
  menuTextColor: '#000000',
  menuFont: 'outfit',
  showExplore: true,
  showCategories: true,
  showMenuBanners: true,
  showFactoryShowcase: true,
  factoryPlacement: 'bottom',
  exploreHeading: 'Explore CHOUDHARY & SONS',
  exploreItems: DEFAULT_EXPLORE_MENU_ITEMS.map((item) => ({ ...item })),
  banners: [],
};

export const DEFAULT_MENU_NAVIGATION_CONFIG: MenuNavigationConfig = {
  version: 1,
  ...DEFAULT_MENU_NAVIGATION_SNAPSHOT,
  publishStatus: 'published',
  publishedAt: null,
  draftUpdatedAt: null,
  draftState: null,
  previousPublished: null,
};

const VALID_HEADER_ROUTES = new Set<PageRoute>(['products', 'custom-uniforms', 'bulk-orders']);
const VALID_DEST_TYPES = new Set<MenuDestinationType>(['route', 'category', 'external']);
const VALID_MENU_ANIMATIONS = new Set<MenuBannerAnimationPreset>(['none', 'fade', 'slide', 'zoom']);
const VALID_MENU_FONTS = new Set<StudioFontId>([
  'outfit',
  'plus-jakarta',
  'dm-sans',
  'manrope',
  'playfair',
  'cormorant',
  'ibm-mono',
  'georgia',
  'system-sans',
]);

function normalizeHeaderLinks(raw?: Partial<HeaderPrimaryLinkConfig>[] | null): HeaderPrimaryLinkConfig[] {
  const baseByKey = new Map(DEFAULT_HEADER_PRIMARY_LINKS.map((d) => [d.key, d]));
  const rawByKey = new Map<string, Partial<HeaderPrimaryLinkConfig>>();
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      if (item && typeof item.key === 'string' && baseByKey.has(item.key as HeaderPrimaryLinkConfig['key'])) {
        rawByKey.set(item.key, item);
      }
    });
  }

  return DEFAULT_HEADER_PRIMARY_LINKS.map((def) => {
    const incoming = rawByKey.get(def.key);
    const label =
      typeof incoming?.label === 'string' && incoming.label.trim()
        ? incoming.label.trim().toUpperCase().slice(0, 28)
        : def.label;
    const route =
      incoming?.route && VALID_HEADER_ROUTES.has(incoming.route) ? incoming.route : def.route;
    return {
      key: def.key,
      label,
      route,
      visible: incoming?.visible !== undefined ? Boolean(incoming.visible) : true,
    };
  });
}

function normalizeMenuNavItem(raw: Partial<MenuNavItem> | null | undefined, idx: number): MenuNavItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 60) : '';
  if (!label) return null;
  const destinationType: MenuDestinationType =
    raw.destinationType && VALID_DEST_TYPES.has(raw.destinationType) ? raw.destinationType : 'route';
  const destination =
    typeof raw.destination === 'string' && raw.destination.trim()
      ? raw.destination.trim().slice(0, 500)
      : 'home';

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
        : `menu-item-${idx + 1}`,
    label,
    destinationType,
    destination,
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
  };
}

function normalizeMenuBanner(raw: Partial<MenuBannerItem> | null | undefined, idx: number): MenuBannerItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const linkType: MenuDestinationType =
    raw.linkType && VALID_DEST_TYPES.has(raw.linkType) ? raw.linkType : 'route';
  const align = raw.textAlign === 'center' || raw.textAlign === 'right' ? raw.textAlign : 'left';
  const animation: MenuBannerAnimationPreset =
    raw.animation && VALID_MENU_ANIMATIONS.has(raw.animation) ? raw.animation : 'fade';

  return {
    id:
      typeof raw.id === 'string' && raw.id.trim()
        ? raw.id.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)
        : `menu-banner-${idx + 1}`,
    kicker: typeof raw.kicker === 'string' ? raw.kicker.trim().slice(0, 80) : '',
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 140) : 'Editorial Campaign',
    description: typeof raw.description === 'string' ? raw.description.trim().slice(0, 320) : '',
    buttonLabel: typeof raw.buttonLabel === 'string' ? raw.buttonLabel.trim().slice(0, 48) : '',
    linkType,
    linkTarget: typeof raw.linkTarget === 'string' ? raw.linkTarget.trim().slice(0, 500) : 'products',
    clickable: raw.clickable !== undefined ? Boolean(raw.clickable) : true,
    desktopImageUrl: typeof raw.desktopImageUrl === 'string' ? raw.desktopImageUrl.trim().slice(0, 2048) : '',
    desktopImagePublicId:
      typeof raw.desktopImagePublicId === 'string' ? raw.desktopImagePublicId.trim().slice(0, 255) : '',
    mobileImageUrl: typeof raw.mobileImageUrl === 'string' ? raw.mobileImageUrl.trim().slice(0, 2048) : '',
    mobileImagePublicId:
      typeof raw.mobileImagePublicId === 'string' ? raw.mobileImagePublicId.trim().slice(0, 255) : '',
    focalX: clampNumber(raw.focalX, 0, 100, 50),
    focalY: clampNumber(raw.focalY, 0, 100, 50),
    heightPx: clampNumber(raw.heightPx, 140, 460, 220),
    textAlign: align,
    textColor:
      typeof raw.textColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.textColor.trim())
        ? raw.textColor.trim()
        : '#FFFFFF',
    overlayOpacity: clampNumber(raw.overlayOpacity, 0, 85, 45),
    animation,
    startAt: typeof raw.startAt === 'string' ? raw.startAt.trim().slice(0, 32) : '',
    endAt: typeof raw.endAt === 'string' ? raw.endAt.trim().slice(0, 32) : '',
    visible: raw.visible !== undefined ? Boolean(raw.visible) : true,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : idx + 1,
  };
}

export function normalizeMenuNavigationSnapshot(
  raw?: Partial<MenuNavigationSnapshot> | null
): MenuNavigationSnapshot {
  const exploreItems = Array.isArray(raw?.exploreItems)
    ? raw.exploreItems
        .map((item, idx) => normalizeMenuNavItem(item, idx))
        .filter((item): item is MenuNavItem => Boolean(item))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((item, idx) => ({ ...item, sortOrder: idx + 1 }))
        .slice(0, 24)
    : DEFAULT_EXPLORE_MENU_ITEMS.map((i) => ({ ...i }));

  const banners = Array.isArray(raw?.banners)
    ? raw.banners
        .map((b, idx) => normalizeMenuBanner(b, idx))
        .filter((b): b is MenuBannerItem => Boolean(b))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((b, idx) => ({ ...b, sortOrder: idx + 1 }))
        .slice(0, 20)
    : [];

  return {
    headerLinks: normalizeHeaderLinks(raw?.headerLinks),
    menuLayout: raw?.menuLayout === 'split-drawer' ? 'split-drawer' : 'fullscreen-editorial',
    menuBgColor:
      typeof raw?.menuBgColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.menuBgColor.trim())
        ? raw.menuBgColor.trim()
        : '#FFFFFF',
    menuTextColor:
      typeof raw?.menuTextColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.menuTextColor.trim())
        ? raw.menuTextColor.trim()
        : '#000000',
    menuFont: raw?.menuFont && VALID_MENU_FONTS.has(raw.menuFont) ? raw.menuFont : 'outfit',
    showExplore: raw?.showExplore !== undefined ? Boolean(raw.showExplore) : true,
    showCategories: raw?.showCategories !== undefined ? Boolean(raw.showCategories) : true,
    showMenuBanners: raw?.showMenuBanners !== undefined ? Boolean(raw.showMenuBanners) : true,
    showFactoryShowcase:
      raw?.showFactoryShowcase !== undefined ? Boolean(raw.showFactoryShowcase) : true,
    factoryPlacement:
      raw?.factoryPlacement === 'right-column' || raw?.factoryPlacement === 'after-banners'
        ? raw.factoryPlacement
        : 'bottom',
    exploreHeading:
      typeof raw?.exploreHeading === 'string' && raw.exploreHeading.trim()
        ? raw.exploreHeading.trim().slice(0, 80)
        : DEFAULT_MENU_NAVIGATION_SNAPSHOT.exploreHeading,
    exploreItems: exploreItems.length > 0 ? exploreItems : DEFAULT_EXPLORE_MENU_ITEMS.map((i) => ({ ...i })),
    banners,
  };
}

export function normalizeMenuNavigationConfig(
  raw?: Partial<MenuNavigationConfig> | null
): MenuNavigationConfig {
  const core = normalizeMenuNavigationSnapshot(raw);
  return {
    version: 1,
    ...core,
    publishStatus: raw?.publishStatus === 'draft' ? 'draft' : 'published',
    publishedAt: typeof raw?.publishedAt === 'string' ? raw.publishedAt : null,
    draftUpdatedAt: typeof raw?.draftUpdatedAt === 'string' ? raw.draftUpdatedAt : null,
    draftState:
      raw?.draftState && typeof raw.draftState === 'object'
        ? normalizeMenuNavigationSnapshot(raw.draftState)
        : null,
    previousPublished:
      raw?.previousPublished && typeof raw.previousPublished === 'object'
        ? normalizeMenuNavigationSnapshot(raw.previousPublished)
        : null,
  };
}

export function getPublishedMenuNavigation(
  raw?: Partial<MenuNavigationConfig> | null
): MenuNavigationConfig {
  const norm = normalizeMenuNavigationConfig(raw);
  return { ...norm, draftState: null };
}

export function getDraftMenuNavigation(
  raw?: Partial<MenuNavigationConfig> | null
): MenuNavigationConfig {
  const norm = normalizeMenuNavigationConfig(raw);
  if (!norm.draftState) return norm;
  return {
    version: 1,
    ...norm.draftState,
    publishStatus: norm.publishStatus || 'draft',
    publishedAt: norm.publishedAt || null,
    draftUpdatedAt: norm.draftUpdatedAt || null,
    draftState: norm.draftState,
    previousPublished: norm.previousPublished || null,
  };
}

export function isMenuBannerScheduledActive(banner: MenuBannerItem, nowMs = Date.now()): boolean {
  if (!banner.visible) return false;
  if (banner.startAt) {
    const startMs = Date.parse(banner.startAt);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (banner.endAt) {
    const endMs = Date.parse(banner.endAt);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}
