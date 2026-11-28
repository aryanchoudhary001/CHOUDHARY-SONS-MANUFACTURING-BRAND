import {
  BannerAlign,
  BannerButtonConfig,
  BannerCarouselSettings,
  BannerConfig,
  BannerDestination,
  BannerDestinationType,
  BannerFontFamily,
  BannerImagePosition,
  BannerLayoutMode,
  BannerMotionConfig,
  BannerPanelConfig,
  BannerTextElementConfig,
  HeroBanner,
  PageRoute,
  Product,
} from '../types';

export const INTERNAL_BANNER_ROUTES: { value: PageRoute; label: string }[] = [
  { value: 'home', label: 'Homepage' },
  { value: 'products', label: 'Products Catalog' },
  { value: 'custom-uniforms', label: 'Custom Uniforms Page' },
  { value: 'bulk-orders', label: 'Bulk Orders Page' },
  { value: 'categories', label: 'Categories Page' },
  { value: 'industries', label: 'Industries Page' },
  { value: 'journal', label: 'Uniform Journal & Insights' },
  { value: 'about', label: 'About Us Page' },
  { value: 'contact', label: 'Contact Page' },
];

export const VALID_INTERNAL_ROUTE_SET = new Set<string>(
  INTERNAL_BANNER_ROUTES.map((r) => r.value)
);

export const DEFAULT_CAROUSEL_SETTINGS: BannerCarouselSettings = {
  autoSlide: true,
  slideDurationMs: 6500,
  transitionStyle: 'slide',
  showArrows: true,
  showDots: true,
  pauseOnHover: true,
  pauseOnInteract: true,
  enableSwipe: true,
};

export function normalizeCarouselSettings(
  raw?: Partial<BannerCarouselSettings> | null
): BannerCarouselSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_CAROUSEL_SETTINGS };
  }
  const duration = Number(raw.slideDurationMs);
  return {
    autoSlide: typeof raw.autoSlide === 'boolean' ? raw.autoSlide : DEFAULT_CAROUSEL_SETTINGS.autoSlide,
    slideDurationMs:
      Number.isFinite(duration) && duration >= 2000 && duration <= 30000
        ? Math.round(duration)
        : DEFAULT_CAROUSEL_SETTINGS.slideDurationMs,
    transitionStyle: raw.transitionStyle === 'fade' ? 'fade' : 'slide',
    showArrows: typeof raw.showArrows === 'boolean' ? raw.showArrows : DEFAULT_CAROUSEL_SETTINGS.showArrows,
    showDots: typeof raw.showDots === 'boolean' ? raw.showDots : DEFAULT_CAROUSEL_SETTINGS.showDots,
    pauseOnHover:
      typeof raw.pauseOnHover === 'boolean' ? raw.pauseOnHover : DEFAULT_CAROUSEL_SETTINGS.pauseOnHover,
    pauseOnInteract:
      typeof raw.pauseOnInteract === 'boolean'
        ? raw.pauseOnInteract
        : DEFAULT_CAROUSEL_SETTINGS.pauseOnInteract,
    enableSwipe:
      typeof raw.enableSwipe === 'boolean' ? raw.enableSwipe : DEFAULT_CAROUSEL_SETTINGS.enableSwipe,
  };
}

export function isValidBannerUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidDestination(type: string, destination: string): boolean {
  const trimmed = destination.trim();
  if (type === 'none') return true;
  if (type === 'home' || type === 'custom-uniforms' || type === 'custom-uniform-studio' || type === 'bulk-orders' || type === 'contact' || type === 'products') {
    return true;
  }
  if (!trimmed) return false;
  if (type === 'internal') {
    return VALID_INTERNAL_ROUTE_SET.has(trimmed);
  }
  if (type === 'external') {
    return isValidBannerUrl(trimmed);
  }
  return trimmed.length > 0;
}

export function createDefaultBannerMotion(
  overrides: Partial<BannerMotionConfig> = {}
): BannerMotionConfig {
  return {
    mode: 'auto-carousel',
    autoSlide: true,
    slideIntervalMs: 6500,
    transitionStyle: 'slide',
    showArrows: true,
    showDots: true,
    showCounter: true,
    pauseOnHover: true,
    enableSwipe: true,
    hoverZoom: true,
    textAnimation: 'fade-up',
    tickerSpeedSec: 22,
    tickerText: '',
    ...overrides,
  };
}

export function createDefaultBannerPanel(
  index: number,
  theme: 'dark' | 'light' = 'dark',
  overrides: Partial<BannerPanelConfig> = {}
): BannerPanelConfig {
  const dark = theme === 'dark';
  return {
    id: `panel-${index + 1}-${Date.now().toString(36)}`,
    imageUrl: '',
    imagePublicId: '',
    altText: `Editorial Panel ${index + 1}`,
    kicker: `DIVISION 0${index + 1}`,
    title: `Collection Highlight ${index + 1}`,
    subtitle: 'Tailored institutional craftsmanship & mill-verified fabrics.',
    ctaLabel: 'Explore',
    overlayOpacity: dark ? 38 : 18,
    textColor: dark ? '#FFFFFF' : '#0A0A0A',
    fontFamily: 'display',
    isBold: true,
    destination: {
      type: 'products',
      target: 'products',
    },
    ...overrides,
  };
}

export function createDefaultTextElement(
  overrides: Partial<BannerTextElementConfig> = {}
): BannerTextElementConfig {
  return {
    visible: false,
    text: '',
    fontFamily: 'sans',
    fontSize: '16px',
    fontWeight: '400',
    isBold: false,
    isItalic: false,
    textTransform: 'none',
    color: '#FFFFFF',
    letterSpacing: '0em',
    lineHeight: '1.5',
    align: 'left',
    verticalPosition: 'center',
    maxWidth: '640px',
    textShadow: false,
    ...overrides,
  };
}

export function createDefaultButton(
  theme: 'dark' | 'light',
  index: number,
  overrides: Partial<BannerButtonConfig> = {}
): BannerButtonConfig {
  const isPrimary = index === 0;
  const darkTheme = theme === 'dark';
  return {
    id: `btn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    enabled: true,
    label: isPrimary ? 'Explore Collections' : 'Request Bulk Quote',
    destinationType: 'internal',
    destination: isPrimary ? 'products' : 'bulk-orders',
    style: isPrimary ? 'solid' : 'outline',
    bgColor: isPrimary ? (darkTheme ? '#FFFFFF' : '#0A0A0A') : 'transparent',
    textColor: isPrimary ? (darkTheme ? '#0A0A0A' : '#FFFFFF') : darkTheme ? '#FFFFFF' : '#0A0A0A',
    borderColor: darkTheme ? '#FFFFFF' : '#0A0A0A',
    size: 'md',
    position: 'left',
    order: index + 1,
    isBold: true,
    ...overrides,
  };
}

export function createDefaultBannerConfig(
  theme: 'dark' | 'light' = 'dark',
  mode: BannerLayoutMode = 'text-overlay'
): BannerConfig {
  const dark = theme === 'dark';
  const primaryText = dark ? '#FFFFFF' : '#0A0A0A';
  const secondaryText = dark ? '#D4D4D4' : '#404040';
  const mutedText = dark ? '#A3A3A3' : '#525252';

  const isImageOnly = mode === 'image-only';

  return {
    version: 2,
    bannerName: '',
    bannerType: 'hero',
    status: 'published',
    tabletImageUrl: '',
    tabletImagePublicId: '',
    panels: [],
    clickAction: 'buttons-only',
    bannerDestination: {
      type: 'products',
      target: 'products',
    },
    motion: createDefaultBannerMotion(),
    pageTargets: ['home'],
    image: {
      visible: mode !== 'text-only',
      fit: 'cover',
      position: 'center',
      customX: 50,
      customY: 50,
      altText: '',
    },
    texts: {
      kicker: createDefaultTextElement({
        visible: !isImageOnly,
        text: '',
        fontFamily: 'mono',
        fontSize: '11px',
        fontWeight: '600',
        isBold: true,
        textTransform: 'uppercase',
        color: mutedText,
        letterSpacing: '0.2em',
        lineHeight: '1.4',
        align: 'left',
        verticalPosition: 'top',
        maxWidth: '560px',
        textShadow: false,
      }),
      headline: createDefaultTextElement({
        visible: !isImageOnly,
        text: '',
        fontFamily: 'display',
        fontSize: '56px',
        fontWeight: '700',
        isBold: true,
        color: primaryText,
        letterSpacing: '-0.03em',
        lineHeight: '1.06',
        align: 'left',
        verticalPosition: 'center',
        maxWidth: '720px',
        textShadow: false,
      }),
      description: createDefaultTextElement({
        visible: !isImageOnly,
        text: '',
        fontFamily: 'sans',
        fontSize: '16px',
        fontWeight: '400',
        color: secondaryText,
        letterSpacing: '0em',
        lineHeight: '1.6',
        align: 'left',
        verticalPosition: 'center',
        maxWidth: '560px',
        textShadow: false,
      }),
      supportingText: createDefaultTextElement({
        visible: false,
        text: '',
        fontFamily: 'sans',
        fontSize: '14px',
        fontWeight: '400',
        color: secondaryText,
        letterSpacing: '0.01em',
        lineHeight: '1.55',
        align: 'left',
        verticalPosition: 'center',
        maxWidth: '540px',
        textShadow: false,
      }),
      footerText: createDefaultTextElement({
        visible: false,
        text: '',
        fontFamily: 'mono',
        fontSize: '11px',
        fontWeight: '500',
        color: mutedText,
        letterSpacing: '0.14em',
        lineHeight: '1.4',
        align: 'left',
        verticalPosition: 'bottom',
        maxWidth: '540px',
        textShadow: false,
      }),
      promotionalText: createDefaultTextElement({
        visible: false,
        text: '',
        fontFamily: 'mono',
        fontSize: '12px',
        fontWeight: '700',
        isBold: true,
        textTransform: 'uppercase',
        color: primaryText,
        letterSpacing: '0.16em',
        lineHeight: '1.4',
        align: 'left',
        verticalPosition: 'top',
        maxWidth: '520px',
        textShadow: false,
      }),
      extraLines: [],
    },
    buttons: isImageOnly ? [] : [createDefaultButton(theme, 0), createDefaultButton(theme, 1)],
    layout: {
      mode,
      horizontalPosition: 'left',
      verticalPosition: 'center',
      contentAlign: 'left',
      contentWidth: '680px',
      overlayOpacity: isImageOnly ? 0 : 48,
      overlayColor: dark ? '#000000' : '#FFFFFF',
      backgroundColor: dark ? '#090909' : '#F6F6F6',
      textAreaBgEnabled: false,
      textAreaBgColor: dark ? '#090909' : '#FFFFFF',
      textAreaBgOpacity: 78,
      desktopHeight: mode === 'full-hero' ? 760 : mode === 'horizontal-promo' ? 240 : 620,
      tabletHeight: mode === 'full-hero' ? 620 : mode === 'horizontal-promo' ? 210 : 540,
      mobileHeight: mode === 'full-hero' ? 500 : mode === 'horizontal-promo' ? 190 : 440,
      widthMode: 'full-bleed',
      maxWidthPx: 1440,
      aspectRatio: 'auto',
      sectionSpacingY: 0,
      borderRadius: 0,
      contentPaddingPx: 40,
      imageGapPx: 12,
    },
    responsive: {
      desktop: {
        headlineSize: '56px',
        descriptionSize: '16px',
        textPosition: 'left',
        buttonLayout: 'inline',
      },
      tablet: {
        customized: false,
        height: 540,
        headlineSize: '42px',
        descriptionSize: '15px',
        contentAlign: 'left',
        imageFit: 'cover',
        imagePosition: 'center',
        imageCustomX: 50,
        imageCustomY: 50,
      },
      mobile: {
        customized: false,
        height: 440,
        headlineSize: '30px',
        descriptionSize: '14px',
        textAlign: 'left',
        contentVerticalPosition: 'center',
        contentHorizontalPosition: 'left',
        buttonLayout: 'stacked',
        buttonSize: 'md',
        imageFit: 'cover',
        imagePosition: 'center',
        imageCustomX: 50,
        imageCustomY: 50,
      },
    },
  };
}

/**
 * Backward-compatible normalizer: resolves any legacy HeroBanner (without bannerConfig)
 * OR partially configured BannerConfig into a complete, safe BannerConfig ready for
 * both Admin Banner Builder and Storefront Hero rendering.
 */
export function resolveBannerConfig(banner: HeroBanner): BannerConfig {
  const theme = banner.theme === 'light' ? 'light' : 'dark';
  const base = createDefaultBannerConfig(theme, 'text-overlay');
  const raw = banner.bannerConfig;

  if (!raw) {
    const legacyButtons: BannerButtonConfig[] = [];
    if (banner.primaryCtaLabel && banner.primaryCtaLabel.trim()) {
      legacyButtons.push(
        createDefaultButton(theme, 0, {
          id: `legacy-btn-1-${banner.id}`,
          label: banner.primaryCtaLabel.trim(),
          destinationType: 'internal',
          destination: banner.primaryCtaRoute || 'products',
          style: 'solid',
          order: 1,
        })
      );
    }
    if (banner.secondaryCtaLabel && banner.secondaryCtaLabel.trim()) {
      legacyButtons.push(
        createDefaultButton(theme, 1, {
          id: `legacy-btn-2-${banner.id}`,
          label: banner.secondaryCtaLabel.trim(),
          destinationType: 'internal',
          destination: banner.secondaryCtaRoute || 'bulk-orders',
          style: 'outline',
          order: 2,
        })
      );
    }

    return {
      ...base,
      bannerName: banner.headline || banner.kicker || `Banner ${banner.sortOrder}`,
      status: banner.active ? 'published' : 'draft',
      image: {
        ...base.image,
        visible: Boolean(banner.imageUrl),
        altText: banner.headline || 'Choudhary & Sons Homepage Banner',
      },
      texts: {
        ...base.texts,
        kicker: {
          ...base.texts.kicker,
          visible: Boolean(banner.kicker && banner.kicker.trim()),
          text: banner.kicker || '',
        },
        headline: {
          ...base.texts.headline,
          visible: Boolean(banner.headline && banner.headline.trim()),
          text: banner.headline || '',
        },
        description: {
          ...base.texts.description,
          visible: Boolean(banner.subheadline && banner.subheadline.trim()),
          text: banner.subheadline || '',
        },
        supportingText: { ...base.texts.supportingText, visible: false, text: '' },
        footerText: { ...base.texts.footerText, visible: false, text: '' },
      },
      buttons: legacyButtons,
    };
  }

  const mergeText = (
    fallback: BannerTextElementConfig,
    incoming?: Partial<BannerTextElementConfig>
  ): BannerTextElementConfig => ({
    ...fallback,
    ...(incoming || {}),
    visible: typeof incoming?.visible === 'boolean' ? incoming.visible : fallback.visible,
    text: typeof incoming?.text === 'string' ? incoming.text : fallback.text,
    isBold:
      typeof incoming?.isBold === 'boolean'
        ? incoming.isBold
        : Number(incoming?.fontWeight || fallback.fontWeight) >= 700,
    isItalic: typeof incoming?.isItalic === 'boolean' ? incoming.isItalic : Boolean(fallback.isItalic),
    textTransform: incoming?.textTransform || fallback.textTransform || 'none',
  });

  const mergedButtons: BannerButtonConfig[] = Array.isArray(raw.buttons)
    ? raw.buttons.slice(0, 6).map((b, idx) => ({
        ...createDefaultButton(theme, idx),
        ...b,
        id: b.id || `btn-${idx + 1}`,
        enabled: typeof b.enabled === 'boolean' ? b.enabled : true,
        label: typeof b.label === 'string' ? b.label : '',
        destinationType: b.destinationType || 'internal',
        destination: typeof b.destination === 'string' ? b.destination : 'products',
        order: typeof b.order === 'number' ? b.order : idx + 1,
      }))
    : [];

  const panels: BannerPanelConfig[] = Array.isArray(raw.panels)
    ? raw.panels.slice(0, 4).map((p, idx) => ({
        ...createDefaultBannerPanel(idx, theme),
        ...p,
        id: p.id || `panel-${idx + 1}`,
        destination: p.destination || { type: 'products', target: 'products' },
      }))
    : [];

  const extraLines: BannerTextElementConfig[] = Array.isArray(raw.texts?.extraLines)
    ? raw.texts.extraLines.slice(0, 5).map((line) => mergeText(createDefaultTextElement(), line))
    : [];

  return {
    version: 2,
    bannerName:
      typeof raw.bannerName === 'string' && raw.bannerName.trim()
        ? raw.bannerName
        : banner.headline || banner.kicker || `Banner #${banner.sortOrder}`,
    bannerType: raw.bannerType || 'hero',
    status: raw.status || (banner.active ? 'published' : 'draft'),
    tabletImageUrl: typeof raw.tabletImageUrl === 'string' ? raw.tabletImageUrl : '',
    tabletImagePublicId: typeof raw.tabletImagePublicId === 'string' ? raw.tabletImagePublicId : '',
    panels,
    clickAction: raw.clickAction || 'buttons-only',
    bannerDestination: raw.bannerDestination || {
      type: 'products',
      target: banner.primaryCtaRoute || 'products',
    },
    motion: createDefaultBannerMotion(raw.motion || {}),
    pageTargets: Array.isArray(raw.pageTargets) && raw.pageTargets.length > 0 ? raw.pageTargets : ['home'],
    image: {
      ...base.image,
      ...(raw.image || {}),
    },
    texts: {
      kicker: mergeText(base.texts.kicker, raw.texts?.kicker),
      headline: mergeText(base.texts.headline, raw.texts?.headline),
      description: mergeText(base.texts.description, raw.texts?.description),
      supportingText: mergeText(base.texts.supportingText, raw.texts?.supportingText),
      footerText: mergeText(base.texts.footerText, raw.texts?.footerText),
      promotionalText: mergeText(
        base.texts.promotionalText || createDefaultTextElement(),
        raw.texts?.promotionalText
      ),
      extraLines,
    },
    buttons: mergedButtons.sort((a, b) => a.order - b.order),
    layout: {
      ...base.layout,
      ...(raw.layout || {}),
    },
    responsive: {
      desktop: {
        ...base.responsive.desktop,
        ...(raw.responsive?.desktop || {}),
      },
      tablet: {
        ...base.responsive.tablet,
        ...(raw.responsive?.tablet || {}),
      },
      mobile: {
        ...base.responsive.mobile,
        ...(raw.responsive?.mobile || {}),
      },
    },
  };
}

export function getObjectPositionCss(
  pos: BannerImagePosition,
  customX = 50,
  customY = 50
): string {
  switch (pos) {
    case 'left':
      return 'left center';
    case 'right':
      return 'right center';
    case 'top':
      return 'center top';
    case 'bottom':
      return 'center bottom';
    case 'custom':
      return `${Math.min(100, Math.max(0, customX))}% ${Math.min(100, Math.max(0, customY))}%`;
    default:
      return 'center center';
  }
}

export function resolveFontCss(font?: BannerFontFamily | string): string {
  switch (font) {
    case 'outfit':
    case 'display':
      return '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    case 'plus-jakarta':
    case 'sans':
      return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    case 'dm-sans':
      return '"DM Sans", system-ui, sans-serif';
    case 'manrope':
      return '"Manrope", system-ui, sans-serif';
    case 'playfair':
      return '"Playfair Display", Georgia, serif';
    case 'cormorant':
      return '"Cormorant Garamond", Georgia, serif';
    case 'serif':
    case 'georgia':
      return 'Georgia, "Times New Roman", serif';
    case 'mono':
    case 'ibm-mono':
      return '"IBM Plex Mono", "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    case 'system-sans':
      return 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    default:
      return '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  }
}

export function getFontFamilyCss(font: BannerFontFamily): string {
  return resolveFontCss(font);
}

export function hexToRgba(hex: string, opacityPercent: number): string {
  const clamped = Math.min(100, Math.max(0, opacityPercent)) / 100;
  const clean = (hex || '#000000').replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${clamped})`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamped})`;
  }
  return `rgba(0, 0, 0, ${clamped})`;
}

export function getJustifyAlign(align: BannerAlign): string {
  if (align === 'center') return 'center';
  if (align === 'right') return 'flex-end';
  return 'flex-start';
}

export function getBannerDisplayTitle(banner: HeroBanner): string {
  const cfg = resolveBannerConfig(banner);
  if (cfg.bannerName && cfg.bannerName.trim()) {
    return cfg.bannerName.trim();
  }
  if (cfg.texts.headline.visible && cfg.texts.headline.text.trim()) {
    return cfg.texts.headline.text.trim();
  }
  if (banner.headline && banner.headline.trim()) {
    return banner.headline.trim();
  }
  if (cfg.texts.kicker.visible && cfg.texts.kicker.text.trim()) {
    return cfg.texts.kicker.text.trim();
  }
  if (cfg.layout.mode === 'image-only') {
    return cfg.image.altText?.trim() || 'Image-Only Banner';
  }
  return `Banner #${banner.sortOrder}`;
}

export function getLayoutModeLabel(mode: BannerLayoutMode): string {
  switch (mode) {
    case 'full-hero':
      return 'Full-Width Hero Banner';
    case 'split':
      return 'Split Banner (Text + Image)';
    case 'horizontal-promo':
      return 'Horizontal Strip Promo';
    case 'editorial-large':
      return 'Large Editorial Feature';
    case 'three-panel':
      return '3-Image Editorial Grid';
    case 'four-panel':
      return '4-Image Lookbook Showcase';
    case 'image-only':
      return 'Image-Only Clean Banner';
    case 'image-with-text':
      return 'Image with Text Below';
    case 'text-overlay':
      return 'Text Overlay on Image';
    case 'text-only':
      return 'Text-Only Editorial Strip';
    case 'showcase':
      return 'Product & Collection Showcase';
    case 'custom-grid':
      return 'Custom Multi-Panel Grid';
    case 'custom-aspect':
      return 'Custom Aspect Frame';
    case 'custom':
    default:
      return 'Custom Positioned Banner';
  }
}

export function executeBannerDestination(
  dest: BannerDestination | { type?: string; target?: string } | undefined,
  callbacks: {
    onNavigate?: (route: PageRoute) => void;
    onSelectCategory?: (slug: string) => void;
    onSelectProductById?: (productId: string) => void;
    products?: Product[];
  }
): void {
  if (!dest) return;
  const type = (dest.type || 'internal') as BannerDestinationType;
  const target = (dest.target || '').trim();
  if (type === 'none') return;

  if (
    type === 'home' ||
    type === 'custom-uniforms' ||
    type === 'custom-uniform-studio' ||
    type === 'bulk-orders' ||
    type === 'contact' ||
    type === 'products' ||
    type === 'journal'
  ) {
    const mappedRoute: PageRoute =
      type === 'custom-uniform-studio' ? 'custom-uniforms' : (type as PageRoute);
    callbacks.onNavigate?.(mappedRoute);
    return;
  }

  if (type === 'category' || type === 'collection') {
    if (target && callbacks.onSelectCategory) {
      callbacks.onSelectCategory(target);
      return;
    }
    callbacks.onNavigate?.('products');
    return;
  }

  if (type === 'product') {
    if (target && callbacks.onSelectProductById) {
      callbacks.onSelectProductById(target);
      return;
    }
    callbacks.onNavigate?.('products');
    return;
  }

  if (type === 'internal') {
    if (VALID_INTERNAL_ROUTE_SET.has(target)) {
      callbacks.onNavigate?.(target as PageRoute);
    } else if (target && callbacks.onSelectCategory) {
      callbacks.onSelectCategory(target);
    } else {
      callbacks.onNavigate?.('products');
    }
    return;
  }

  if (type === 'external' && isValidBannerUrl(target) && target) {
    if (target.startsWith('/')) {
      window.location.assign(target);
    } else {
      const a = document.createElement('a');
      a.href = target;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  }
}
