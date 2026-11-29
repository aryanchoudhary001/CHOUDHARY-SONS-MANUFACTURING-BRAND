import {
  BrandIdentityConfig,
  LoadingIndicatorStyle,
  LoadingQuoteItem,
  MonogramAnimationStyle,
} from '../types';

export const OFFICIAL_MONOGRAM_DARK_URL = '/brand/cs-monogram-dark.png';
export const OFFICIAL_MONOGRAM_LIGHT_URL = '/brand/cs-monogram-light.png';
export const OFFICIAL_MONOGRAM_BADGE_URL = '/brand/cs-monogram-badge.png';

export interface MonogramAnimationOption {
  id: MonogramAnimationStyle;
  name: string;
  description: string;
}

export const MONOGRAM_ANIMATION_STYLES: MonogramAnimationOption[] = [
  {
    id: 'elegant-reveal',
    name: 'Luxury Architectural Reveal',
    description: 'Smooth vertical aperture unveil with refined scale settle.',
  },
  {
    id: 'smooth-fade',
    name: 'Soft Couture Fade-In',
    description: 'Clean, calm opacity emergence inspired by quiet luxury.',
  },
  {
    id: 'subtle-scale',
    name: 'Precision Scale Breath',
    description: 'Gentle expanding entrance with rhythmic breath pulse.',
  },
  {
    id: 'rotating-ring',
    name: 'Architectural Ring Frame',
    description: 'Crisp fine-line orbital ring rotating smoothly around the static CS mark.',
  },
  {
    id: 'geometric-reveal',
    name: 'Tailored Clip Reveal',
    description: 'Diagonal diamond clip-path wipe mirroring bespoke pattern cuts.',
  },
  {
    id: 'mask-reveal',
    name: 'Atelier Horizon Wipe',
    description: 'Measured left-to-right tailor rule mask reveal across the monogram.',
  },
  {
    id: 'gentle-float',
    name: 'Weightless Atelier Float',
    description: 'Subtle vertical levitation conveying lightness and tailored poise.',
  },
  {
    id: 'minimal-motion',
    name: 'Minimal Instant Display',
    description: 'Crisp immediate display with near-zero movement for ultra-minimal mode.',
  },
];

export const LOADING_INDICATOR_STYLES: { id: LoadingIndicatorStyle; name: string }[] = [
  { id: 'minimal-bar', name: 'Hairline Progress Bar' },
  { id: 'ring-sweep', name: 'Fine Orbital Sweep' },
  { id: 'pulse-dot', name: 'Single Atelier Pulse' },
  { id: 'none', name: 'None (Monogram & Quote Only)' },
];

const RAW_LOADING_QUOTES: string[] = [
  'Elegance is in every stitch.',
  'Style is your silent introduction.',
  'Great uniforms build greater teams.',
  'Tailored for precision. Built for identity.',
  'Confidence begins with what you wear.',
  'Craftsmanship that works as hard as you do.',
  'Wear your standard every day.',
  'Where function meets tailored distinction.',
  'Designed for presence. Made to perform.',
  'Every detail speaks for your brand.',
  'Precision tailoring turns workwear into identity.',
  'True quality is felt in the drape and the seam.',
  'A refined uniform unites every department in pride.',
  'Comfort through a twelve-hour shift starts at the loom.',
  'Structured silhouettes command respect before a word is spoken.',
  'Durability and elegance belong in the very same thread.',
  'Thoughtful textiles endure seasons of relentless movement.',
  'From executive boardrooms to plant floors, fit defines poise.',
  'Every collar, cuff, and seam carries your reputation.',
  'Consistency across batches is the signature of master tailoring.',
  'Dressing a workforce well is investing in collective confidence.',
  'Clean lines and honest fabrics never go out of style.',
  'Engineered breathability meets crisp architectural form.',
  'Your uniform is the most visible chapter of your brand story.',
  'Graded sizing ensures every individual moves without restriction.',
  'Reinforced seams quietly carry the weight of real work.',
  'Minimalist design removes everything except purpose.',
  'Real hospitality starts with poised, impeccably dressed teams.',
  'Clinical precision demands garments engineered for uninterrupted motion.',
  'Measured twice, cut cleanly, finished for lasting authority.',
  'Modern institutions dress for unity without sacrificing comfort.',
  'Behind every resilient uniform stands disciplined textile craft.',
];

export const DEFAULT_LOADING_QUOTES: LoadingQuoteItem[] = RAW_LOADING_QUOTES.map((text, idx) => ({
  id: `quote-${idx + 1}`,
  text,
  enabled: true,
  sortOrder: idx + 1,
}));

export const DEFAULT_BRAND_IDENTITY_CONFIG: BrandIdentityConfig = {
  version: 1,
  monogramDarkUrl: OFFICIAL_MONOGRAM_DARK_URL,
  monogramDarkPublicId: '',
  monogramLightUrl: OFFICIAL_MONOGRAM_LIGHT_URL,
  monogramLightPublicId: '',
  showHeaderMonogram: true,
  showFooterMonogram: true,
  showDrawerMonogram: true,
  showMonogramWithCustomLogo: true,
  showHeaderBrandName: true,
  desktopLogoHeightPx: 28,
  mobileLogoHeightPx: 22,
  desktopMonogramSizePx: 24,
  mobileMonogramSizePx: 19,
  logoGapPx: 10,
  accentColor: '#B58D3D',
  loadingEnabled: true,
  showOnInitialLoad: true,
  showOnRouteTransitions: false,
  loadingBgMode: 'off-white',
  loadingCustomBg: '#FCFBF9',
  loadingMonogramVariant: 'dark',
  loadingMonogramSizePx: 88,
  loadingAnimationStyle: 'elegant-reveal',
  loadingSpeed: 'normal',
  loadingIndicatorStyle: 'minimal-bar',
  quoteOrderMode: 'random',
  quotes: DEFAULT_LOADING_QUOTES.map((q) => ({ ...q })),
};

export function normalizeBrandIdentityConfig(
  raw?: Partial<BrandIdentityConfig> | null
): BrandIdentityConfig {
  const base = DEFAULT_BRAND_IDENTITY_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      quotes: base.quotes.map((q) => ({ ...q })),
    };
  }

  const validStyles = new Set<MonogramAnimationStyle>(
    MONOGRAM_ANIMATION_STYLES.map((s) => s.id)
  );
  const validIndicators = new Set<LoadingIndicatorStyle>(
    LOADING_INDICATOR_STYLES.map((s) => s.id)
  );
  const validBgModes = new Set(['white', 'off-white', 'dark', 'custom']);

  const parsedQuotes: LoadingQuoteItem[] = Array.isArray(raw.quotes)
    ? raw.quotes
        .filter((q) => q && typeof q.text === 'string' && q.text.trim().length > 0)
        .map((q, idx) => ({
          id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `quote-${idx + 1}`,
          text: q.text.trim().slice(0, 220),
          enabled: q.enabled !== false,
          sortOrder: typeof q.sortOrder === 'number' ? q.sortOrder : idx + 1,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, 80)
    : [];

  return {
    version: 1,
    monogramDarkUrl:
      typeof raw.monogramDarkUrl === 'string' && raw.monogramDarkUrl.trim()
        ? raw.monogramDarkUrl.trim()
        : base.monogramDarkUrl,
    monogramDarkPublicId:
      typeof raw.monogramDarkPublicId === 'string' ? raw.monogramDarkPublicId.trim() : '',
    monogramLightUrl:
      typeof raw.monogramLightUrl === 'string' && raw.monogramLightUrl.trim()
        ? raw.monogramLightUrl.trim()
        : base.monogramLightUrl,
    monogramLightPublicId:
      typeof raw.monogramLightPublicId === 'string' ? raw.monogramLightPublicId.trim() : '',
    showHeaderMonogram:
      raw.showHeaderMonogram !== undefined ? Boolean(raw.showHeaderMonogram) : true,
    showFooterMonogram:
      raw.showFooterMonogram !== undefined ? Boolean(raw.showFooterMonogram) : true,
    showDrawerMonogram:
      raw.showDrawerMonogram !== undefined ? Boolean(raw.showDrawerMonogram) : true,
    showMonogramWithCustomLogo:
      raw.showMonogramWithCustomLogo !== undefined
        ? Boolean(raw.showMonogramWithCustomLogo)
        : true,
    showHeaderBrandName:
      raw.showHeaderBrandName !== undefined ? Boolean(raw.showHeaderBrandName) : true,
    desktopLogoHeightPx:
      typeof raw.desktopLogoHeightPx === 'number'
        ? Math.min(56, Math.max(18, Math.round(raw.desktopLogoHeightPx)))
        : base.desktopLogoHeightPx,
    mobileLogoHeightPx:
      typeof raw.mobileLogoHeightPx === 'number'
        ? Math.min(44, Math.max(14, Math.round(raw.mobileLogoHeightPx)))
        : base.mobileLogoHeightPx,
    desktopMonogramSizePx:
      typeof raw.desktopMonogramSizePx === 'number'
        ? Math.min(48, Math.max(14, Math.round(raw.desktopMonogramSizePx)))
        : base.desktopMonogramSizePx,
    mobileMonogramSizePx:
      typeof raw.mobileMonogramSizePx === 'number'
        ? Math.min(36, Math.max(12, Math.round(raw.mobileMonogramSizePx)))
        : base.mobileMonogramSizePx,
    logoGapPx:
      typeof raw.logoGapPx === 'number'
        ? Math.min(28, Math.max(4, Math.round(raw.logoGapPx)))
        : base.logoGapPx,
    accentColor:
      typeof raw.accentColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.accentColor.trim())
        ? raw.accentColor.trim()
        : base.accentColor,
    loadingEnabled: raw.loadingEnabled !== undefined ? Boolean(raw.loadingEnabled) : true,
    showOnInitialLoad:
      raw.showOnInitialLoad !== undefined ? Boolean(raw.showOnInitialLoad) : true,
    showOnRouteTransitions:
      raw.showOnRouteTransitions !== undefined ? Boolean(raw.showOnRouteTransitions) : false,
    loadingBgMode:
      typeof raw.loadingBgMode === 'string' && validBgModes.has(raw.loadingBgMode)
        ? (raw.loadingBgMode as BrandIdentityConfig['loadingBgMode'])
        : base.loadingBgMode,
    loadingCustomBg:
      typeof raw.loadingCustomBg === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.loadingCustomBg.trim())
        ? raw.loadingCustomBg.trim()
        : base.loadingCustomBg,
    loadingMonogramVariant: raw.loadingMonogramVariant === 'light' ? 'light' : 'dark',
    loadingMonogramSizePx:
      typeof raw.loadingMonogramSizePx === 'number'
        ? Math.min(160, Math.max(48, Math.round(raw.loadingMonogramSizePx)))
        : base.loadingMonogramSizePx,
    loadingAnimationStyle:
      raw.loadingAnimationStyle && validStyles.has(raw.loadingAnimationStyle)
        ? raw.loadingAnimationStyle
        : base.loadingAnimationStyle,
    loadingSpeed:
      raw.loadingSpeed === 'slow' || raw.loadingSpeed === 'fast'
        ? raw.loadingSpeed
        : 'normal',
    loadingIndicatorStyle:
      raw.loadingIndicatorStyle && validIndicators.has(raw.loadingIndicatorStyle)
        ? raw.loadingIndicatorStyle
        : base.loadingIndicatorStyle,
    quoteOrderMode: raw.quoteOrderMode === 'sequential' ? 'sequential' : 'random',
    quotes: parsedQuotes.length > 0 ? parsedQuotes : base.quotes.map((q) => ({ ...q })),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

export function pickNextLoadingQuote(
  config: BrandIdentityConfig,
  lastQuoteId?: string
): LoadingQuoteItem {
  const pool = config.quotes.filter((q) => q.enabled && q.text.trim().length > 0);
  const safePool = pool.length > 0 ? pool : DEFAULT_LOADING_QUOTES;

  if (config.quoteOrderMode === 'sequential') {
    const idxKey = 'cs_loader_quote_seq_idx';
    let nextIdx = 0;
    try {
      const saved = Number(window.sessionStorage.getItem(idxKey) || '0');
      if (Number.isFinite(saved) && saved >= 0) {
        nextIdx = saved % safePool.length;
      }
      window.sessionStorage.setItem(idxKey, String((nextIdx + 1) % safePool.length));
    } catch {
      nextIdx = 0;
    }
    return safePool[nextIdx];
  }

  let recentId = lastQuoteId;
  if (!recentId && typeof window !== 'undefined') {
    try {
      recentId = window.sessionStorage.getItem('cs_loader_last_quote_id') || undefined;
    } catch {
      recentId = undefined;
    }
  }

  const candidates =
    safePool.length > 1 && recentId ? safePool.filter((q) => q.id !== recentId) : safePool;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] || safePool[0];
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem('cs_loader_last_quote_id', chosen.id);
    } catch {
      // ignore storage failure
    }
  }
  return chosen;
}
