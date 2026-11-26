import type React from 'react';
import {
  AnimationPresetId,
  CategoryDisplayConfig,
  FeaturedProductCardOptions,
  FeaturedProductsConfig,
  FooterExtrasConfig,
  HomepageLayoutConfig,
  HomepageSectionConfig,
  HorizontalPromoBannerConfig,
  PageRoute,
  ProductAspectRatioOption,
  PromoCardsSectionConfig,
  SavedCustomTheme,
  ShopAllCtaConfig,
  SmallPromoCardItem,
  StudioFontId,
  ThemeColorsConfig,
  ThemeHeaderConfig,
  ThemeLayoutConfig,
  ThemeMotionConfig,
  ThemePresetId,
  ThemeProductCardConfig,
  ThemeStudioConfig,
  ThemeStudioSnapshot,
  ThemeTypographyConfig,
} from '../types';

export interface StudioFontDefinition {
  id: StudioFontId;
  label: string;
  category: 'Geometric Sans' | 'Editorial Serif' | 'Technical Mono' | 'System';
  stack: string;
  sample: string;
}

export const STUDIO_FONTS: StudioFontDefinition[] = [
  {
    id: 'outfit',
    label: 'Outfit',
    category: 'Geometric Sans',
    stack: '"Outfit", system-ui, -apple-system, sans-serif',
    sample: 'Architectural Tailoring',
  },
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans',
    category: 'Geometric Sans',
    stack: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    sample: 'Precision Uniforms',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    category: 'Geometric Sans',
    stack: '"DM Sans", system-ui, -apple-system, sans-serif',
    sample: 'Modern Workwear',
  },
  {
    id: 'manrope',
    label: 'Manrope',
    category: 'Geometric Sans',
    stack: '"Manrope", system-ui, -apple-system, sans-serif',
    sample: 'Corporate Identity',
  },
  {
    id: 'playfair',
    label: 'Playfair Display',
    category: 'Editorial Serif',
    stack: '"Playfair Display", Georgia, serif',
    sample: 'Bespoke Atelier',
  },
  {
    id: 'cormorant',
    label: 'Cormorant Garamond',
    category: 'Editorial Serif',
    stack: '"Cormorant Garamond", Georgia, serif',
    sample: 'Heritage Craft',
  },
  {
    id: 'ibm-mono',
    label: 'IBM Plex Mono',
    category: 'Technical Mono',
    stack: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
    sample: 'SKU · 240 GSM',
  },
  {
    id: 'georgia',
    label: 'Georgia Serif',
    category: 'Editorial Serif',
    stack: 'Georgia, "Times New Roman", serif',
    sample: 'Classic Institutional',
  },
  {
    id: 'system-sans',
    label: 'Clean System Sans',
    category: 'System',
    stack: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    sample: 'High Legibility',
  },
];

export function getFontStack(fontId?: StudioFontId | string): string {
  const found = STUDIO_FONTS.find((f) => f.id === fontId);
  return found ? found.stack : STUDIO_FONTS[0].stack;
}

export const DEFAULT_TYPOGRAPHY: ThemeTypographyConfig = {
  headingFont: 'outfit',
  bodyFont: 'plus-jakarta',
  navFont: 'plus-jakarta',
  buttonFont: 'plus-jakarta',
  headingWeight: '600',
  letterSpacing: 'normal',
  lineHeight: 'normal',
  scale: 1,
  sizes: {
    heroHeadline: 52,
    sectionHeading: 32,
    productTitle: 15,
    productPrice: 14,
    bodyText: 15,
    navText: 12,
    buttonText: 12,
  },
};

export const LAYOUT_DENSITY_PRESETS: Record<
  'compact' | 'balanced' | 'spacious',
  Omit<ThemeLayoutConfig, 'imageAspectRatio'>
> = {
  compact: {
    densityPreset: 'compact',
    contentWidth: 'wide',
    sectionSpacing: 44,
    containerPadding: 24,
    gridGap: 16,
    cardRadius: 0,
    buttonRadius: 0,
    headerHeight: 62,
    footerSpacing: 44,
  },
  balanced: {
    densityPreset: 'balanced',
    contentWidth: 'wide',
    sectionSpacing: 64,
    containerPadding: 32,
    gridGap: 24,
    cardRadius: 0,
    buttonRadius: 0,
    headerHeight: 72,
    footerSpacing: 56,
  },
  spacious: {
    densityPreset: 'spacious',
    contentWidth: 'standard',
    sectionSpacing: 88,
    containerPadding: 40,
    gridGap: 32,
    cardRadius: 2,
    buttonRadius: 0,
    headerHeight: 80,
    footerSpacing: 72,
  },
};

export const DEFAULT_LAYOUT: ThemeLayoutConfig = {
  ...LAYOUT_DENSITY_PRESETS.balanced,
  imageAspectRatio: '3/4',
};

export const DEFAULT_MOTION: ThemeMotionConfig = {
  enabled: true,
  preset: 'minimal-motion',
  pageTransition: 'fade',
  bannerTransition: 'fade',
  cardHover: 'subtle',
  buttonHover: 'darken',
  sectionReveal: 'none',
  speed: 'normal',
};

export interface StudioThemePresetConfig {
  id: ThemePresetId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  swatches: [string, string, string, string];
  colors: ThemeColorsConfig;
  header: ThemeHeaderConfig;
  productCard: ThemeProductCardConfig;
  typography: Partial<ThemeTypographyConfig>;
  layout?: Partial<ThemeLayoutConfig>;
}

const BASE_HEADER: ThemeHeaderConfig = {
  bg: '#FFFFFF',
  text: '#000000',
  border: '#EFEFEF',
  logoSize: 'md',
  logoPosition: 'center',
  navSpacing: 'normal',
  sticky: true,
  showBorder: true,
  mobileMenuStyle: 'light',
  showSearch: true,
  showWishlist: true,
  showCart: true,
  showAccount: true,
};

const BASE_PRODUCT_CARD: ThemeProductCardConfig = {
  bg: '#FFFFFF',
  border: '#EFEFEF',
  showBorder: true,
  imageRatio: '3/4',
  titleSize: 'md',
  priceSize: 'md',
  saleBadgeStyle: 'minimal',
  desktopColumns: 4,
  mobileColumns: 2,
  cardPadding: 'none',
  cardGap: 'normal',
  hoverAnimation: 'subtle' as unknown as 'none', // overridden cleanly below
  imageHoverEffect: 'zoom',
};

const CLEAN_PRODUCT_CARD: ThemeProductCardConfig = {
  ...BASE_PRODUCT_CARD,
  hoverAnimation: 'none',
};

export const STUDIO_THEME_PRESETS: StudioThemePresetConfig[] = [
  {
    id: 'elite-black',
    name: 'Elite Black',
    badge: 'Default',
    tagline: 'Premium Monochrome Atelier',
    description:
      'Signature CHOUDHARY & SONS architectural contrast pairing pure white galleries with stark obsidian editorial bands and sharp hairlines.',
    swatches: ['#000000', '#FFFFFF', '#F8F8F8', '#525252'],
    colors: {
      primary: '#000000',
      secondary: '#1F1F1F',
      background: '#FFFFFF',
      surface: '#F8F8F8',
      heading: '#000000',
      body: '#171717',
      muted: '#525252',
      border: '#E5E5E5',
      buttonBg: '#000000',
      buttonText: '#FFFFFF',
      accent: '#000000',
      link: '#000000',
    },
    header: { ...BASE_HEADER },
    productCard: { ...CLEAN_PRODUCT_CARD },
    typography: { headingFont: 'outfit', bodyFont: 'plus-jakarta' },
  },
  {
    id: 'pure-white',
    name: 'Pure White',
    badge: 'Minimal',
    tagline: 'Clean Daylight Gallery',
    description:
      'Ultra-clean minimalist white surfaces across hero, navigation, catalog, and footer with deep charcoal typography and hairline precision.',
    swatches: ['#FFFFFF', '#F7F7F8', '#18181B', '#E4E4E7'],
    colors: {
      primary: '#18181B',
      secondary: '#3F3F46',
      background: '#FFFFFF',
      surface: '#FAFAFA',
      heading: '#111111',
      body: '#27272A',
      muted: '#5A5A5F',
      border: '#ECECEC',
      buttonBg: '#18181B',
      buttonText: '#FFFFFF',
      accent: '#18181B',
      link: '#18181B',
    },
    header: { ...BASE_HEADER, bg: '#FFFFFF', text: '#111111', border: '#EFEFEF' },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#EFEFEF' },
    typography: { headingFont: 'dm-sans', bodyFont: 'dm-sans' },
  },
  {
    id: 'luxury-sand',
    name: 'Luxury Sand',
    badge: 'Warm Neutral',
    tagline: 'Alabaster, Travertine & Espresso',
    description:
      'Warm boutique atelier palette combining alabaster linen canvases, soft sandstone cards, deep espresso typography, and muted bronze accents.',
    swatches: ['#231D18', '#9A7B56', '#F9F6F1', '#E6DEC8'],
    colors: {
      primary: '#231D18',
      secondary: '#4A3F35',
      background: '#F9F6F1',
      surface: '#F2ECE2',
      heading: '#1C1713',
      body: '#2E261F',
      muted: '#6E6254',
      border: '#E4DACB',
      buttonBg: '#231D18',
      buttonText: '#FAF7F2',
      accent: '#9A7B56',
      link: '#7A5F3E',
    },
    header: { ...BASE_HEADER, bg: '#F9F6F1', text: '#1C1713', border: '#E4DACB' },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#E8DFD1', hoverAnimation: 'lift' },
    typography: { headingFont: 'playfair', bodyFont: 'plus-jakarta', headingWeight: '500' },
  },
  {
    id: 'midnight-navy',
    name: 'Midnight Navy',
    badge: 'Corporate Luxury',
    tagline: 'Executive Navy & Crisp Ice',
    description:
      'Boardroom-grade corporate luxury blending deep midnight navy navigation and banners with cool alabaster surfaces and cobalt interactive focus.',
    swatches: ['#0B1B33', '#1E40AF', '#F8FAFC', '#CBD5E1'],
    colors: {
      primary: '#0B1B33',
      secondary: '#172E52',
      background: '#F8FAFC',
      surface: '#F1F5F9',
      heading: '#0B1B33',
      body: '#1E293B',
      muted: '#475569',
      border: '#DCE4EE',
      buttonBg: '#0B1B33',
      buttonText: '#FFFFFF',
      accent: '#1E40AF',
      link: '#1D4ED8',
    },
    header: {
      ...BASE_HEADER,
      bg: '#0B1B33',
      text: '#FFFFFF',
      border: '#1E3457',
      mobileMenuStyle: 'dark',
    },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#E2E8F0', hoverAnimation: 'border' },
    typography: { headingFont: 'manrope', bodyFont: 'plus-jakarta' },
  },
  {
    id: 'editorial-grey',
    name: 'Editorial Grey',
    badge: 'Fashion Editorial',
    tagline: 'Architectural Stone & Graphite',
    description:
      'Contemporary fashion house aesthetic grounded in architectural concrete greys, matte graphite ink, and razor-sharp editorial framing.',
    swatches: ['#1F2024', '#6B7280', '#F2F2F0', '#D8D8D4'],
    colors: {
      primary: '#1F2024',
      secondary: '#373A40',
      background: '#F2F2F0',
      surface: '#EAEAE6',
      heading: '#18181B',
      body: '#27272A',
      muted: '#5C5F66',
      border: '#D8D8D4',
      buttonBg: '#1F2024',
      buttonText: '#FAFAFA',
      accent: '#3F3F46',
      link: '#18181B',
    },
    header: { ...BASE_HEADER, bg: '#F2F2F0', text: '#18181B', border: '#D8D8D4' },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#DFDFDB', hoverAnimation: 'shadow' },
    typography: { headingFont: 'cormorant', bodyFont: 'dm-sans', headingWeight: '600' },
  },
  {
    id: 'luxury-gold',
    name: 'Luxury Gold',
    badge: 'Executive',
    tagline: 'Obsidian & Brushed Warm Gold',
    description:
      'Bespoke obsidian header, hero, and footer bands paired with brushed champagne-gold accents and warm ivory product surfaces.',
    swatches: ['#0D0C0A', '#C8A252', '#FAF8F4', '#E6DEC8'],
    colors: {
      primary: '#0D0C0A',
      secondary: '#16130F',
      background: '#FAF8F4',
      surface: '#F3EEE4',
      heading: '#16130F',
      body: '#29241D',
      muted: '#665D4F',
      border: '#E6DEC8',
      buttonBg: '#16130F',
      buttonText: '#FAF7F0',
      accent: '#C8A252',
      link: '#9E7B34',
    },
    header: {
      ...BASE_HEADER,
      bg: '#0D0C0A',
      text: '#FAF7F0',
      border: '#2E2618',
      mobileMenuStyle: 'dark',
    },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#E8E0CC' },
    typography: { headingFont: 'outfit', bodyFont: 'plus-jakarta' },
  },
  {
    id: 'corporate-blue',
    name: 'Corporate Blue',
    badge: 'Institutional',
    tagline: 'Executive Navy & Crisp White',
    description:
      'Authoritative institutional palette pairing crisp white navigation with deep corporate navy hero bands and royal blue accents.',
    swatches: ['#0B1F3A', '#1D4ED8', '#F8FAFC', '#DCE5F0'],
    colors: {
      primary: '#0B1F3A',
      secondary: '#0F2D52',
      background: '#F8FAFC',
      surface: '#F1F5F9',
      heading: '#0F172A',
      body: '#1E293B',
      muted: '#475569',
      border: '#DCE5F0',
      buttonBg: '#0F2D52',
      buttonText: '#FFFFFF',
      accent: '#1D4ED8',
      link: '#1D4ED8',
    },
    header: { ...BASE_HEADER, bg: '#FFFFFF', text: '#0B1F3A', border: '#DCE5F0' },
    productCard: { ...CLEAN_PRODUCT_CARD, bg: '#FFFFFF', border: '#E2E8F0' },
    typography: { headingFont: 'outfit', bodyFont: 'plus-jakarta' },
  },
];

export function buildPresetSnapshot(
  presetId: ThemePresetId,
  animationPreset: AnimationPresetId = 'minimal-motion'
): ThemeStudioSnapshot {
  const preset =
    STUDIO_THEME_PRESETS.find((p) => p.id === presetId) || STUDIO_THEME_PRESETS[0];

  const sectionReveal =
    animationPreset === 'staggered-reveal'
      ? 'stagger'
      : animationPreset === 'smooth-slide'
        ? 'slide'
        : animationPreset === 'elegant-fade' || animationPreset === 'luxury-motion'
          ? 'fade'
          : 'none';

  return {
    activePresetId: presetId === 'custom' ? 'custom' : preset.id,
    activeCustomThemeId: null,
    colors: { ...preset.colors },
    typography: {
      ...DEFAULT_TYPOGRAPHY,
      ...preset.typography,
      sizes: {
        ...DEFAULT_TYPOGRAPHY.sizes,
        ...(preset.typography.sizes || {}),
      },
    },
    layout: {
      ...DEFAULT_LAYOUT,
      ...(preset.layout || {}),
    },
    header: { ...preset.header },
    productCard: { ...preset.productCard },
    motion: {
      ...DEFAULT_MOTION,
      enabled: animationPreset !== 'minimal-motion',
      preset: animationPreset,
      sectionReveal,
      cardHover: animationPreset === 'luxury-motion' ? 'lift' : 'subtle',
    },
  };
}

export function extractThemeSnapshot(config: ThemeStudioConfig | ThemeStudioSnapshot): ThemeStudioSnapshot {
  return {
    activePresetId: config.activePresetId,
    activeCustomThemeId: config.activeCustomThemeId ?? null,
    colors: { ...config.colors },
    typography: {
      ...config.typography,
      sizes: { ...config.typography.sizes },
    },
    layout: { ...config.layout },
    header: { ...config.header },
    productCard: { ...config.productCard },
    motion: { ...config.motion },
  };
}

export function areThemeSnapshotsEqual(
  a: ThemeStudioSnapshot,
  b: ThemeStudioSnapshot
): boolean {
  return JSON.stringify(extractThemeSnapshot(a)) === JSON.stringify(extractThemeSnapshot(b));
}

export function normalizeThemeStudioConfig(
  raw?: Partial<ThemeStudioConfig> | null,
  fallbackPreset: ThemePresetId = 'elite-black',
  fallbackAnimation: AnimationPresetId = 'minimal-motion'
): ThemeStudioConfig {
  const presetId: ThemePresetId =
    raw?.activePresetId &&
    [
      'elite-black',
      'pure-white',
      'luxury-sand',
      'midnight-navy',
      'editorial-grey',
      'luxury-gold',
      'corporate-blue',
      'custom',
    ].includes(raw.activePresetId)
      ? raw.activePresetId
      : fallbackPreset;

  const base = buildPresetSnapshot(
    presetId === 'custom' ? 'elite-black' : presetId,
    raw?.motion?.preset || fallbackAnimation
  );

  const customThemes: SavedCustomTheme[] = Array.isArray(raw?.customThemes)
    ? raw.customThemes
        .filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.name === 'string')
        .slice(0, 12)
    : [];

  return {
    version: 2,
    activePresetId: presetId,
    activeCustomThemeId:
      typeof raw?.activeCustomThemeId === 'string' ? raw.activeCustomThemeId : null,
    colors: {
      ...base.colors,
      ...(raw?.colors || {}),
    },
    typography: {
      ...base.typography,
      ...(raw?.typography || {}),
      sizes: {
        ...base.typography.sizes,
        ...(raw?.typography?.sizes || {}),
      },
    },
    layout: {
      ...base.layout,
      ...(raw?.layout || {}),
    },
    header: {
      ...base.header,
      ...(raw?.header || {}),
    },
    productCard: {
      ...base.productCard,
      ...(raw?.productCard || {}),
    },
    motion: {
      ...base.motion,
      ...(raw?.motion || {}),
    },
    customThemes,
    previousTheme:
      raw?.previousTheme && typeof raw.previousTheme === 'object'
        ? (raw.previousTheme as ThemeStudioSnapshot)
        : null,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/** Check whether user customized any token away from the default elite-black preset */
export function hasCustomThemeOverrides(config: ThemeStudioSnapshot): boolean {
  if (config.activePresetId !== 'elite-black') return true;
  const defaultElite = buildPresetSnapshot('elite-black', config.motion.preset);
  return (
    JSON.stringify(config.colors) !== JSON.stringify(defaultElite.colors) ||
    JSON.stringify(config.typography) !== JSON.stringify(defaultElite.typography) ||
    JSON.stringify(config.layout) !== JSON.stringify(defaultElite.layout) ||
    JSON.stringify(config.header) !== JSON.stringify(defaultElite.header) ||
    JSON.stringify(config.productCard) !== JSON.stringify(defaultElite.productCard)
  );
}

/** Convert ThemeStudioSnapshot into CSS custom properties applied to [data-cs-storefront="true"] */
export function buildStorefrontCssVars(config: ThemeStudioSnapshot): React.CSSProperties {
  const letterSpacingVal =
    config.typography.letterSpacing === 'tight'
      ? '-0.025em'
      : config.typography.letterSpacing === 'wide'
        ? '0.03em'
        : '-0.01em';

  const lineHeightVal =
    config.typography.lineHeight === 'compact'
      ? '1.4'
      : config.typography.lineHeight === 'relaxed'
        ? '1.75'
        : '1.58';

  const contentMaxWidth =
    config.layout.contentWidth === 'narrow'
      ? '1160px'
      : config.layout.contentWidth === 'standard'
        ? '1280px'
        : config.layout.contentWidth === 'full'
          ? '1680px'
          : '1440px';

  const speedMultiplier =
    config.motion.speed === 'slow' ? '1.35' : config.motion.speed === 'fast' ? '0.68' : '1';

  return {
    '--cs-primary': config.colors.primary,
    '--cs-secondary': config.colors.secondary,
    '--cs-page-bg': config.colors.background,
    '--cs-surface': config.colors.surface,
    '--cs-surface-subtle': config.colors.surface,
    '--cs-heading': config.colors.heading,
    '--cs-text': config.colors.body,
    '--cs-text-muted': config.colors.muted,
    '--cs-border': config.colors.border,
    '--cs-btn-bg': config.colors.buttonBg,
    '--cs-btn-text': config.colors.buttonText,
    '--cs-accent': config.colors.accent,
    '--cs-link': config.colors.link,

    '--cs-font-heading': getFontStack(config.typography.headingFont),
    '--cs-font-body': getFontStack(config.typography.bodyFont),
    '--cs-font-nav': getFontStack(config.typography.navFont),
    '--cs-font-button': getFontStack(config.typography.buttonFont),
    '--cs-heading-weight': config.typography.headingWeight,
    '--cs-letter-spacing': letterSpacingVal,
    '--cs-line-height': lineHeightVal,
    '--cs-text-scale': String(config.typography.scale || 1),
    '--cs-size-hero': `${config.typography.sizes.heroHeadline}px`,
    '--cs-size-section': `${config.typography.sizes.sectionHeading}px`,
    '--cs-size-product-title': `${config.typography.sizes.productTitle}px`,
    '--cs-size-product-price': `${config.typography.sizes.productPrice}px`,
    '--cs-size-body': `${config.typography.sizes.bodyText}px`,
    '--cs-size-nav': `${config.typography.sizes.navText}px`,
    '--cs-size-button': `${config.typography.sizes.buttonText}px`,

    '--cs-container-max': contentMaxWidth,
    '--cs-section-py': `${config.layout.sectionSpacing}px`,
    '--cs-container-px': `${config.layout.containerPadding}px`,
    '--cs-grid-gap': `${config.layout.gridGap}px`,
    '--cs-card-radius': `${config.layout.cardRadius}px`,
    '--cs-btn-radius': `${config.layout.buttonRadius}px`,
    '--cs-header-h': `${config.layout.headerHeight}px`,
    '--cs-footer-py': `${config.layout.footerSpacing}px`,

    '--cs-header-bg': config.header.bg,
    '--cs-header-text': config.header.text,
    '--cs-header-border': config.header.border,

    '--cs-card-bg': config.productCard.bg,
    '--cs-card-border': config.productCard.border,
    '--cs-anim-speed': speedMultiplier,
  } as React.CSSProperties;
}

// ---------------------------------------------------------------------------
// FEATURED PRODUCTS STUDIO DEFAULTS & NORMALIZER
// ---------------------------------------------------------------------------

export const DEFAULT_FEATURED_CARD_OPTIONS: FeaturedProductCardOptions = {
  showPrice: true,
  showSalePrice: true,
  showBadges: true,
  showSku: true,
  showCategory: true,
  showQuickView: true,
  showWishlist: true,
  imageAspectRatio: '3/4',
  cardSpacing: 'normal',
  desktopColumns: 4,
  mobileColumns: 2,
};

export const DEFAULT_FEATURED_PRODUCTS_CONFIG: FeaturedProductsConfig = {
  version: 1,
  visible: true,
  kicker: 'Curated Selection',
  title: 'Trending & Featured Apparel',
  subtitle:
    'Signature uniforms and precision-tailored institutional styles curated directly from our manufacturing floor.',
  layout: 'grid',
  maxDisplay: 8,
  items: [],
  cardOptions: { ...DEFAULT_FEATURED_CARD_OPTIONS },
  showCategoryFilters: true,
  selectedFilterCategorySlugs: [],
  showCollectionTabs: true,
};

export function normalizeFeaturedProductsConfig(
  raw?: Partial<FeaturedProductsConfig> | null
): FeaturedProductsConfig {
  const validLayouts = ['grid', 'carousel', 'editorial', 'hero-feature', 'minimal'] as const;
  const validRatios: ProductAspectRatioOption[] = ['3/4', '4/5', '1/1', '4/3'];
  const rawCard = raw?.cardOptions || ({} as Partial<FeaturedProductCardOptions>);

  const items = Array.isArray(raw?.items)
    ? raw.items
        .filter((i) => i && typeof i.productId === 'string' && i.productId.trim().length > 0)
        .map((i, idx) => ({
          productId: i.productId.trim(),
          enabled: i.enabled !== false,
          sortOrder: typeof i.sortOrder === 'number' ? i.sortOrder : idx + 1,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, 40)
    : [];

  return {
    version: 1,
    visible: raw?.visible !== undefined ? Boolean(raw.visible) : true,
    kicker:
      typeof raw?.kicker === 'string'
        ? raw.kicker.slice(0, 100)
        : DEFAULT_FEATURED_PRODUCTS_CONFIG.kicker,
    title:
      typeof raw?.title === 'string'
        ? raw.title.slice(0, 140)
        : DEFAULT_FEATURED_PRODUCTS_CONFIG.title,
    subtitle:
      typeof raw?.subtitle === 'string'
        ? raw.subtitle.slice(0, 320)
        : DEFAULT_FEATURED_PRODUCTS_CONFIG.subtitle,
    layout:
      raw?.layout && (validLayouts as readonly string[]).includes(raw.layout)
        ? raw.layout
        : 'grid',
    maxDisplay:
      typeof raw?.maxDisplay === 'number'
        ? Math.min(24, Math.max(1, Math.round(raw.maxDisplay)))
        : 8,
    items,
    cardOptions: {
      showPrice: rawCard.showPrice !== undefined ? Boolean(rawCard.showPrice) : true,
      showSalePrice: rawCard.showSalePrice !== undefined ? Boolean(rawCard.showSalePrice) : true,
      showBadges: rawCard.showBadges !== undefined ? Boolean(rawCard.showBadges) : true,
      showSku: rawCard.showSku !== undefined ? Boolean(rawCard.showSku) : true,
      showCategory: rawCard.showCategory !== undefined ? Boolean(rawCard.showCategory) : true,
      showQuickView: rawCard.showQuickView !== undefined ? Boolean(rawCard.showQuickView) : true,
      showWishlist: rawCard.showWishlist !== undefined ? Boolean(rawCard.showWishlist) : true,
      imageAspectRatio:
        rawCard.imageAspectRatio && validRatios.includes(rawCard.imageAspectRatio)
          ? rawCard.imageAspectRatio
          : '3/4',
      cardSpacing:
        rawCard.cardSpacing === 'tight' || rawCard.cardSpacing === 'spacious'
          ? rawCard.cardSpacing
          : 'normal',
      desktopColumns:
        rawCard.desktopColumns === 2 ||
        rawCard.desktopColumns === 3 ||
        rawCard.desktopColumns === 5
          ? rawCard.desktopColumns
          : 4,
      mobileColumns: rawCard.mobileColumns === 1 ? 1 : 2,
    },
    showCategoryFilters:
      raw?.showCategoryFilters !== undefined ? Boolean(raw.showCategoryFilters) : true,
    selectedFilterCategorySlugs: Array.isArray(raw?.selectedFilterCategorySlugs)
      ? raw.selectedFilterCategorySlugs.filter((x) => typeof x === 'string').slice(0, 30)
      : [],
    showCollectionTabs:
      raw?.showCollectionTabs !== undefined ? Boolean(raw.showCollectionTabs) : true,
  };
}

// ---------------------------------------------------------------------------
// HOMEPAGE LAYOUT STUDIO DEFAULTS & NORMALIZER
// ---------------------------------------------------------------------------

export const DEFAULT_CUSTOM_UNIFORM_BANNER: HorizontalPromoBannerConfig = {
  kicker: 'BESPOKE MANUFACTURING',
  title: 'CREATE YOUR SIGNATURE UNIFORM',
  subtitle: 'Your Brand. Your Uniform. Your Identity.',
  buttonLabel: 'EXPLORE CUSTOM UNIFORMS',
  buttonLinkType: 'route',
  buttonTarget: 'custom-uniforms',
  clickableBanner: true,
  imageUrl: '',
  imagePublicId: '',
  theme: 'black',
  styleVariant: 'split-minimal',
  heightPx: 210,
  mobileHeightPx: 185,
  overlayOpacity: 45,
};

export const DEFAULT_SHOP_ALL_CTA: ShopAllCtaConfig = {
  buttonLabel: 'EXPLORE ALL PRODUCTS',
  helperText: 'Browse all active uniform divisions, ready styles, and bulk specifications.',
  buttonRoute: 'products',
  style: 'solid',
};

export const DEFAULT_CAMPAIGN_BANNER_2: HorizontalPromoBannerConfig = {
  kicker: 'INSTITUTIONAL UNIFORM PROGRAMS',
  title: 'Engineered for Consistency Across Every Shift & Department',
  subtitle:
    'Archived size matrices XS–4XL, mill-verified fabrics, and computerised logo embroidery.',
  buttonLabel: 'REQUEST BULK QUOTE',
  buttonLinkType: 'route',
  buttonTarget: 'bulk-orders',
  clickableBanner: false,
  imageUrl: '',
  imagePublicId: '',
  theme: 'neutral',
  styleVariant: 'editorial-bar',
  heightPx: 200,
  mobileHeightPx: 180,
  overlayOpacity: 35,
};

export const DEFAULT_PROMO_CARDS: PromoCardsSectionConfig = {
  layout: '3-col',
  cardStyle: 'minimal',
  items: [
    {
      id: 'promo-corporate',
      enabled: true,
      sortOrder: 1,
      kicker: 'EXECUTIVE DIVISION',
      title: 'Corporate Uniform Solutions',
      description:
        'Tailored suiting, structured blazers, and crisp dress shirts built for front-office identity.',
      imageUrl: '',
      imagePublicId: '',
      ctaLabel: 'Explore Corporate',
      linkType: 'category',
      linkTarget: 'corporate-uniforms',
      theme: 'light',
    },
    {
      id: 'promo-industrial',
      enabled: true,
      sortOrder: 2,
      kicker: 'TECHNICAL DIVISION',
      title: 'Industrial & Technical Workwear',
      description:
        'High-GSM twill coveralls, utility cargo sets, and hi-vis protective apparel.',
      imageUrl: '',
      imagePublicId: '',
      ctaLabel: 'Explore Workwear',
      linkType: 'category',
      linkTarget: 'industrial-workwear',
      theme: 'neutral',
    },
    {
      id: 'promo-hospitality',
      enabled: true,
      sortOrder: 3,
      kicker: 'SERVICE & CARE',
      title: 'Hospitality & Healthcare Apparel',
      description:
        'Breathable culinary jackets, concierge tailoring, and antimicrobial clinical scrubs.',
      imageUrl: '',
      imagePublicId: '',
      ctaLabel: 'Explore Hospitality',
      linkType: 'category',
      linkTarget: 'hospitality-uniforms',
      theme: 'light',
    },
  ],
};

export const DEFAULT_CATEGORY_DISPLAY: CategoryDisplayConfig = {
  cardStyle: 'minimal-square',
  progressiveRevealEnabled: true,
  initialRows: 3,
  revealDelayMs: 2200,
  showProductCount: true,
  showBespokeTile: true,
};

export const DEFAULT_FOOTER_EXTRAS: FooterExtrasConfig = {
  showCategories: true,
  showNavigation: true,
  showContact: true,
  showAccountColumn: true,
  showTermsLink: true,
  termsAndConditions:
    'All institutional and sample orders are governed by pre-production fabric and fit approvals, agreed dispatch schedules, and formal written quotation terms issued by CHOUDHARY & SONS.',
  instagramUrl: '',
  linkedinUrl: '',
  whatsappUrl: '',
  copyrightText: '',
};

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'hero-banner',
    label: '1 · Main Hero Banner',
    visible: true,
    sortOrder: 1,
    kicker: 'CHOUDHARY & SONS',
    title: 'Homepage Hero Carousel',
    subtitle: 'Managed via Homepage Banners Studio with independent desktop and mobile controls.',
    layout: 'carousel',
  },
  {
    id: 'custom-uniform-banner',
    label: '2 · Custom Uniform Promo Banner',
    visible: true,
    sortOrder: 2,
    kicker: 'BESPOKE MANUFACTURING',
    title: 'CREATE YOUR SIGNATURE UNIFORM',
    subtitle: 'Your Brand. Your Uniform. Your Identity.',
    layout: 'split-minimal',
  },
  {
    id: 'shop-by-category',
    label: '3 · Shop by Category',
    visible: true,
    sortOrder: 3,
    kicker: 'Shop by Category',
    title: 'Engineered for Every Profession',
    subtitle: 'Browse tailored divisions across corporate, industrial, hospitality, and healthcare.',
    layout: 'compact-grid',
    selectedCategorySlugs: [],
  },
  {
    id: 'shop-all-cta',
    label: '4 · Shop All / Explore Collection CTA',
    visible: true,
    sortOrder: 4,
    kicker: 'Complete Catalog',
    title: 'EXPLORE ALL PRODUCTS',
    subtitle: 'View our full manufacturing line across every uniform category.',
    layout: 'centered',
  },
  {
    id: 'campaign-banner-2',
    label: '5 · Second Horizontal Campaign Banner',
    visible: true,
    sortOrder: 5,
    kicker: 'INSTITUTIONAL UNIFORM PROGRAMS',
    title: 'Engineered for Consistency Across Every Shift & Department',
    subtitle:
      'Archived size matrices XS–4XL, mill-verified fabrics, and computerised logo embroidery.',
    layout: 'editorial-bar',
  },
  {
    id: 'promo-cards',
    label: '6 · Small Promotional Cards',
    visible: true,
    sortOrder: 6,
    kicker: 'Key Divisions',
    title: 'Focused Uniform Programs',
    subtitle: 'Compact direct links to our primary institutional sectors.',
    layout: '3-col',
  },
  {
    id: 'featured-products',
    label: '7 · Products & Category Filter Grid',
    visible: true,
    sortOrder: 7,
    kicker: 'Curated Selection',
    title: 'Trending & Featured Apparel',
    subtitle: 'Signature uniforms and institutional styles managed in Featured Products Studio.',
    layout: 'grid',
    maxItems: 8,
  },
  {
    id: 'editorial-campaigns',
    label: 'Optional · Editorial Lookbook Carousel',
    visible: false,
    sortOrder: 8,
    kicker: 'Editorial Lookbook',
    title: 'Featured Campaigns & Divisions',
    subtitle: 'Curated seasonal divisions and active institutional campaign cards.',
    layout: 'carousel',
  },
  {
    id: 'new-arrivals',
    label: 'Optional · New Arrivals & Staples',
    visible: false,
    sortOrder: 9,
    kicker: 'Latest Releases',
    title: 'New Arrivals & High-Volume Staples',
    subtitle: 'Freshly added catalog silhouettes ready for sampling or bulk institutional rollout.',
    layout: 'grid',
    maxItems: 4,
    selectedProductIds: [],
  },
  {
    id: 'brand-editorial',
    label: 'Optional · Factory Capabilities Grid',
    visible: false,
    sortOrder: 10,
    kicker: 'Factory Direct Advantage',
    title: 'Built for Teams That Cannot Compromise on Presentation',
    subtitle: 'In-house pattern engineering, mill-verified fabrics, graded sizing, and custom embroidery.',
    layout: '4-column',
  },
  {
    id: 'testimonials',
    label: 'Optional · Institutional Testimonials',
    visible: false,
    sortOrder: 11,
    kicker: 'Client Voices',
    title: 'Trusted by Leading Organisations',
    subtitle: 'Verified institutional partners across aviation, hospitality, healthcare, and corporate offices.',
    layout: '3-column',
  },
  {
    id: 'bulk-enquiry',
    label: 'Optional · Bulk Order & Corporate Band',
    visible: false,
    sortOrder: 12,
    kicker: 'Corporate · Industrial · Hospitality · Healthcare',
    title: 'Outfitting a Team of 25 or 2,500?',
    subtitle:
      'Share your garment mix, embroidery artwork, and delivery window to receive a formal factory-direct quotation and pre-production fabric swatches.',
    layout: 'dark-band',
  },
];

export const DEFAULT_HOMEPAGE_LAYOUT: HomepageLayoutConfig = {
  version: 1,
  sections: DEFAULT_HOMEPAGE_SECTIONS.map((s) => ({ ...s })),
  footerVisible: true,
  customUniformBanner: { ...DEFAULT_CUSTOM_UNIFORM_BANNER },
  shopAllCta: { ...DEFAULT_SHOP_ALL_CTA },
  campaignBanner2: { ...DEFAULT_CAMPAIGN_BANNER_2 },
  promoCards: {
    ...DEFAULT_PROMO_CARDS,
    items: DEFAULT_PROMO_CARDS.items.map((item) => ({ ...item })),
  },
  categorySettings: { ...DEFAULT_CATEGORY_DISPLAY },
  footerExtras: { ...DEFAULT_FOOTER_EXTRAS },
};

function normalizeHorizontalBanner(
  raw: Partial<HorizontalPromoBannerConfig> | undefined,
  fallback: HorizontalPromoBannerConfig
): HorizontalPromoBannerConfig {
  const validThemes = ['black', 'charcoal', 'light', 'neutral'] as const;
  const validVariants = ['split-minimal', 'centered-strip', 'editorial-bar'] as const;
  const validLinkTypes = ['route', 'category', 'external'] as const;
  return {
    kicker: typeof raw?.kicker === 'string' ? raw.kicker.slice(0, 100) : fallback.kicker,
    title: typeof raw?.title === 'string' ? raw.title.slice(0, 160) : fallback.title,
    subtitle: typeof raw?.subtitle === 'string' ? raw.subtitle.slice(0, 280) : fallback.subtitle,
    buttonLabel:
      typeof raw?.buttonLabel === 'string' ? raw.buttonLabel.slice(0, 60) : fallback.buttonLabel,
    buttonLinkType:
      raw?.buttonLinkType && (validLinkTypes as readonly string[]).includes(raw.buttonLinkType)
        ? raw.buttonLinkType
        : fallback.buttonLinkType,
    buttonTarget:
      typeof raw?.buttonTarget === 'string' ? raw.buttonTarget.slice(0, 300) : fallback.buttonTarget,
    clickableBanner:
      raw?.clickableBanner !== undefined ? Boolean(raw.clickableBanner) : fallback.clickableBanner,
    imageUrl: typeof raw?.imageUrl === 'string' ? raw.imageUrl.slice(0, 600) : fallback.imageUrl,
    imagePublicId:
      typeof raw?.imagePublicId === 'string'
        ? raw.imagePublicId.slice(0, 300)
        : fallback.imagePublicId,
    theme:
      raw?.theme && (validThemes as readonly string[]).includes(raw.theme)
        ? raw.theme
        : fallback.theme,
    styleVariant:
      raw?.styleVariant && (validVariants as readonly string[]).includes(raw.styleVariant)
        ? raw.styleVariant
        : fallback.styleVariant,
    heightPx:
      typeof raw?.heightPx === 'number'
        ? Math.min(480, Math.max(120, Math.round(raw.heightPx)))
        : fallback.heightPx,
    mobileHeightPx:
      typeof raw?.mobileHeightPx === 'number'
        ? Math.min(420, Math.max(110, Math.round(raw.mobileHeightPx)))
        : fallback.mobileHeightPx,
    overlayOpacity:
      typeof raw?.overlayOpacity === 'number'
        ? Math.min(90, Math.max(0, Math.round(raw.overlayOpacity)))
        : fallback.overlayOpacity,
  };
}

function normalizePromoCards(
  raw?: Partial<PromoCardsSectionConfig> | null
): PromoCardsSectionConfig {
  const validThemes = ['light', 'dark', 'neutral'] as const;
  const validLinks = ['category', 'route', 'external'] as const;
  const items: SmallPromoCardItem[] = Array.isArray(raw?.items)
    ? raw.items
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
        .map((item, idx) => ({
          id: item.id,
          enabled: item.enabled !== false,
          sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx + 1,
          kicker: typeof item.kicker === 'string' ? item.kicker.slice(0, 60) : '',
          title: typeof item.title === 'string' ? item.title.slice(0, 100) : 'Uniform Division',
          description:
            typeof item.description === 'string' ? item.description.slice(0, 220) : '',
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl.slice(0, 600) : '',
          imagePublicId:
            typeof item.imagePublicId === 'string' ? item.imagePublicId.slice(0, 300) : '',
          ctaLabel: typeof item.ctaLabel === 'string' ? item.ctaLabel.slice(0, 48) : 'Explore',
          linkType:
            item.linkType && (validLinks as readonly string[]).includes(item.linkType)
              ? item.linkType
              : 'category',
          linkTarget: typeof item.linkTarget === 'string' ? item.linkTarget.slice(0, 300) : '',
          theme:
            item.theme && (validThemes as readonly string[]).includes(item.theme)
              ? item.theme
              : 'light',
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, 6)
    : DEFAULT_PROMO_CARDS.items.map((item) => ({ ...item }));

  return {
    layout: raw?.layout === '2-col' ? '2-col' : '3-col',
    cardStyle:
      raw?.cardStyle === 'bordered' || raw?.cardStyle === 'overlay'
        ? raw.cardStyle
        : 'minimal',
    items,
  };
}

export function normalizeHomepageLayoutConfig(
  raw?: Partial<HomepageLayoutConfig> | null
): HomepageLayoutConfig {
  const rawSections = Array.isArray(raw?.sections) ? raw.sections : [];
  const byId = new Map<string, Partial<HomepageSectionConfig>>();
  rawSections.forEach((sec) => {
    if (sec && typeof sec.id === 'string') {
      byId.set(sec.id, sec);
    }
  });

  // Detect whether existing Firestore doc already uses the Step 1 section list
  const hasStep1Sections =
    byId.has('custom-uniform-banner') ||
    byId.has('shop-all-cta') ||
    byId.has('campaign-banner-2') ||
    byId.has('promo-cards');

  const merged: HomepageSectionConfig[] = DEFAULT_HOMEPAGE_SECTIONS.map((def) => {
    const found = byId.get(def.id);
    if (!found) return { ...def };
    return {
      ...def,
      visible:
        !hasStep1Sections && def.id === 'editorial-campaigns'
          ? false
          : !hasStep1Sections && def.id === 'brand-editorial'
            ? false
            : !hasStep1Sections && def.id === 'bulk-enquiry'
              ? false
              : found.visible !== undefined
                ? Boolean(found.visible)
                : def.visible,
      sortOrder:
        hasStep1Sections && typeof found.sortOrder === 'number' ? found.sortOrder : def.sortOrder,
      kicker: typeof found.kicker === 'string' ? found.kicker.slice(0, 120) : def.kicker,
      title: typeof found.title === 'string' ? found.title.slice(0, 160) : def.title,
      subtitle: typeof found.subtitle === 'string' ? found.subtitle.slice(0, 400) : def.subtitle,
      layout: typeof found.layout === 'string' && found.layout ? found.layout : def.layout,
      maxItems:
        typeof found.maxItems === 'number'
          ? Math.min(16, Math.max(1, Math.round(found.maxItems)))
          : def.maxItems,
      selectedCategorySlugs: Array.isArray(found.selectedCategorySlugs)
        ? found.selectedCategorySlugs.filter((x) => typeof x === 'string').slice(0, 20)
        : def.selectedCategorySlugs,
      selectedProductIds: Array.isArray(found.selectedProductIds)
        ? found.selectedProductIds.filter((x) => typeof x === 'string').slice(0, 20)
        : def.selectedProductIds,
    };
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  const rawCta = raw?.shopAllCta;
  const shopAllCta: ShopAllCtaConfig = {
    buttonLabel:
      typeof rawCta?.buttonLabel === 'string' && rawCta.buttonLabel.trim()
        ? rawCta.buttonLabel.slice(0, 60)
        : DEFAULT_SHOP_ALL_CTA.buttonLabel,
    helperText:
      typeof rawCta?.helperText === 'string'
        ? rawCta.helperText.slice(0, 200)
        : DEFAULT_SHOP_ALL_CTA.helperText,
    buttonRoute:
      typeof rawCta?.buttonRoute === 'string' && rawCta.buttonRoute
        ? (rawCta.buttonRoute as PageRoute)
        : 'products',
    style: rawCta?.style === 'outline' ? 'outline' : 'solid',
  };

  const rawCat = raw?.categorySettings;
  const categorySettings: CategoryDisplayConfig = {
    cardStyle:
      rawCat?.cardStyle === 'editorial-4x5' || rawCat?.cardStyle === 'compact-row'
        ? rawCat.cardStyle
        : 'minimal-square',
    progressiveRevealEnabled:
      rawCat?.progressiveRevealEnabled !== undefined
        ? Boolean(rawCat.progressiveRevealEnabled)
        : DEFAULT_CATEGORY_DISPLAY.progressiveRevealEnabled,
    initialRows:
      typeof rawCat?.initialRows === 'number'
        ? Math.min(6, Math.max(1, Math.round(rawCat.initialRows)))
        : DEFAULT_CATEGORY_DISPLAY.initialRows,
    revealDelayMs:
      typeof rawCat?.revealDelayMs === 'number'
        ? Math.min(8000, Math.max(800, Math.round(rawCat.revealDelayMs)))
        : DEFAULT_CATEGORY_DISPLAY.revealDelayMs,
    showProductCount:
      rawCat?.showProductCount !== undefined
        ? Boolean(rawCat.showProductCount)
        : DEFAULT_CATEGORY_DISPLAY.showProductCount,
    showBespokeTile:
      rawCat?.showBespokeTile !== undefined
        ? Boolean(rawCat.showBespokeTile)
        : DEFAULT_CATEGORY_DISPLAY.showBespokeTile,
  };

  const rawFooter = raw?.footerExtras;
  const footerExtras: FooterExtrasConfig = {
    showCategories:
      rawFooter?.showCategories !== undefined ? Boolean(rawFooter.showCategories) : true,
    showNavigation:
      rawFooter?.showNavigation !== undefined ? Boolean(rawFooter.showNavigation) : true,
    showContact: rawFooter?.showContact !== undefined ? Boolean(rawFooter.showContact) : true,
    showAccountColumn:
      rawFooter?.showAccountColumn !== undefined ? Boolean(rawFooter.showAccountColumn) : true,
    showTermsLink:
      rawFooter?.showTermsLink !== undefined ? Boolean(rawFooter.showTermsLink) : true,
    termsAndConditions:
      typeof rawFooter?.termsAndConditions === 'string'
        ? rawFooter.termsAndConditions.slice(0, 2000)
        : DEFAULT_FOOTER_EXTRAS.termsAndConditions,
    instagramUrl:
      typeof rawFooter?.instagramUrl === 'string' ? rawFooter.instagramUrl.slice(0, 300) : '',
    linkedinUrl:
      typeof rawFooter?.linkedinUrl === 'string' ? rawFooter.linkedinUrl.slice(0, 300) : '',
    whatsappUrl:
      typeof rawFooter?.whatsappUrl === 'string' ? rawFooter.whatsappUrl.slice(0, 300) : '',
    copyrightText:
      typeof rawFooter?.copyrightText === 'string' ? rawFooter.copyrightText.slice(0, 160) : '',
  };

  return {
    version: 1,
    sections: merged.map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    footerVisible: raw?.footerVisible !== undefined ? Boolean(raw.footerVisible) : true,
    customUniformBanner: normalizeHorizontalBanner(
      raw?.customUniformBanner,
      DEFAULT_CUSTOM_UNIFORM_BANNER
    ),
    shopAllCta,
    campaignBanner2: normalizeHorizontalBanner(
      raw?.campaignBanner2,
      DEFAULT_CAMPAIGN_BANNER_2
    ),
    promoCards: normalizePromoCards(raw?.promoCards),
    categorySettings,
    footerExtras,
  };
}
