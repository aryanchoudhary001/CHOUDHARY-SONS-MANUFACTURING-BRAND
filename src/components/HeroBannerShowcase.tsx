import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  BannerAlign,
  BannerButtonConfig,
  BannerCarouselSettings,
  BannerConfig,
  BannerTextElementConfig,
  BannerVerticalPosition,
  HeroBanner,
  PageRoute,
  Product,
} from '../types';
import {
  getFontFamilyCss,
  getJustifyAlign,
  getObjectPositionCss,
  hexToRgba,
  isValidBannerUrl,
  normalizeCarouselSettings,
  resolveBannerConfig,
  VALID_INTERNAL_ROUTE_SET,
} from '../lib/bannerUtils';
import { GarmentVisual } from './GarmentVisual';

export type BannerViewport = 'desktop' | 'tablet' | 'mobile';

function useBannerViewport(override?: BannerViewport): BannerViewport {
  const getInitial = (): BannerViewport => {
    if (override) return override;
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 640) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  };

  const [viewport, setViewport] = useState<BannerViewport>(getInitial);

  useEffect(() => {
    if (override) {
      setViewport(override);
      return;
    }
    const update = () => {
      if (window.innerWidth < 640) setViewport('mobile');
      else if (window.innerWidth < 1024) setViewport('tablet');
      else setViewport('desktop');
    };
    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, [override]);

  return override || viewport;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function scaleFontSize(rawSize: string, factor: number, minPx: number): string {
  const trimmed = (rawSize || '').trim();
  const pxMatch = trimmed.match(/^([\d.]+)px$/i);
  if (pxMatch) {
    const val = Math.max(minPx, Math.round(parseFloat(pxMatch[1]) * factor));
    return `${val}px`;
  }
  const remMatch = trimmed.match(/^([\d.]+)rem$/i);
  if (remMatch) {
    const val = Math.max(minPx / 16, +(parseFloat(remMatch[1]) * factor).toFixed(2));
    return `${val}rem`;
  }
  return trimmed || `${minPx}px`;
}

function getFlexVertical(pos: BannerVerticalPosition): string {
  if (pos === 'top') return 'flex-start';
  if (pos === 'bottom') return 'flex-end';
  return 'center';
}

function getButtonPaddingClasses(size: 'sm' | 'md' | 'lg'): string {
  if (size === 'sm') return 'px-4 py-2 text-[11px]';
  if (size === 'lg') return 'px-8 py-4 text-xs sm:text-sm';
  return 'px-6 py-3 text-xs';
}

interface BannerSlideViewProps {
  banner: HeroBanner;
  previewViewport?: BannerViewport;
  isPreview?: boolean;
  onNavigate?: (route: PageRoute) => void;
  fallbackProduct?: Product;
}

export const BannerSlideView: React.FC<BannerSlideViewProps> = ({
  banner,
  previewViewport,
  isPreview = false,
  onNavigate,
  fallbackProduct,
}) => {
  const viewport = useBannerViewport(previewViewport);
  const [imgFailed, setImgFailed] = useState(false);

  const cfg: BannerConfig = useMemo(() => resolveBannerConfig(banner), [banner]);

  // Pick desktop vs mobile image automatically with responsive fallback
  const activeImageUrl = useMemo(() => {
    if (viewport === 'mobile') {
      return banner.mobileImageUrl || banner.imageUrl || '';
    }
    return banner.imageUrl || banner.mobileImageUrl || '';
  }, [viewport, banner.imageUrl, banner.mobileImageUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [activeImageUrl]);

  const isLegacyBanner = !banner.bannerConfig;
  const isImageOnly = cfg.layout.mode === 'image-only';

  // Resolve responsive dimensions & image behavior
  const resolvedHeight = useMemo(() => {
    const deskH = Math.max(220, Math.min(1000, Number(cfg.layout.desktopHeight) || 620));
    if (viewport === 'desktop') return deskH;
    if (viewport === 'tablet') {
      if (cfg.responsive.tablet.customized && cfg.responsive.tablet.height) {
        return Math.max(200, Math.min(900, Number(cfg.responsive.tablet.height)));
      }
      return Math.max(260, Math.round(deskH * 0.85));
    }
    if (cfg.responsive.mobile.customized && cfg.responsive.mobile.height) {
      return Math.max(200, Math.min(900, Number(cfg.responsive.mobile.height)));
    }
    const baseMobile = Number(cfg.layout.mobileHeight) || Math.round(deskH * 0.62);
    return Math.max(220, Math.min(400, baseMobile));
  }, [viewport, cfg.layout.desktopHeight, cfg.layout.mobileHeight, cfg.responsive]);

  const resolvedImageFit = useMemo(() => {
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return cfg.responsive.mobile.imageFit || cfg.image.fit;
    }
    if (viewport === 'tablet' && cfg.responsive.tablet.customized) {
      return cfg.responsive.tablet.imageFit || cfg.image.fit;
    }
    return cfg.image.fit || 'cover';
  }, [viewport, cfg.image.fit, cfg.responsive]);

  const resolvedImagePos = useMemo(() => {
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return getObjectPositionCss(
        cfg.responsive.mobile.imagePosition || cfg.image.position,
        cfg.responsive.mobile.imageCustomX ?? cfg.image.customX,
        cfg.responsive.mobile.imageCustomY ?? cfg.image.customY
      );
    }
    if (viewport === 'tablet' && cfg.responsive.tablet.customized) {
      return getObjectPositionCss(
        cfg.responsive.tablet.imagePosition || cfg.image.position,
        cfg.responsive.tablet.imageCustomX ?? cfg.image.customX,
        cfg.responsive.tablet.imageCustomY ?? cfg.image.customY
      );
    }
    return getObjectPositionCss(cfg.image.position, cfg.image.customX, cfg.image.customY);
  }, [viewport, cfg.image, cfg.responsive]);

  const resolvedContentAlign: BannerAlign = useMemo(() => {
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return cfg.responsive.mobile.textAlign || cfg.layout.contentAlign;
    }
    if (viewport === 'tablet' && cfg.responsive.tablet.customized) {
      return cfg.responsive.tablet.contentAlign || cfg.layout.contentAlign;
    }
    return cfg.layout.contentAlign || 'left';
  }, [viewport, cfg.layout.contentAlign, cfg.responsive]);

  const resolvedHorizPos: BannerAlign = useMemo(() => {
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return cfg.responsive.mobile.contentHorizontalPosition || cfg.layout.horizontalPosition;
    }
    if (viewport === 'desktop' && cfg.responsive.desktop.textPosition) {
      return cfg.responsive.desktop.textPosition;
    }
    return cfg.layout.horizontalPosition || 'left';
  }, [viewport, cfg.layout.horizontalPosition, cfg.responsive]);

  const resolvedVertPos: BannerVerticalPosition = useMemo(() => {
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return cfg.responsive.mobile.contentVerticalPosition || cfg.layout.verticalPosition;
    }
    return cfg.layout.verticalPosition || 'center';
  }, [viewport, cfg.layout.verticalPosition, cfg.responsive]);

  const resolvedButtonLayout = useMemo(() => {
    if (viewport === 'mobile') {
      return cfg.responsive.mobile.customized
        ? cfg.responsive.mobile.buttonLayout || 'stacked'
        : 'stacked';
    }
    return cfg.responsive.desktop.buttonLayout || 'inline';
  }, [viewport, cfg.responsive]);

  const showImage = cfg.image.visible && Boolean(activeImageUrl) && !imgFailed;

  // Gather active, non-empty text elements (strictly none in image-only mode)
  const textEntries = useMemo(() => {
    if (isImageOnly) return [];
    const ordered: {
      key: keyof BannerConfig['texts'];
      el: BannerTextElementConfig;
      tag: 'p' | 'h1';
    }[] = [
      { key: 'kicker', el: cfg.texts.kicker, tag: 'p' },
      { key: 'headline', el: cfg.texts.headline, tag: 'h1' },
      { key: 'description', el: cfg.texts.description, tag: 'p' },
      { key: 'supportingText', el: cfg.texts.supportingText, tag: 'p' },
      { key: 'footerText', el: cfg.texts.footerText, tag: 'p' },
    ];
    return ordered.filter((item) => item.el.visible && item.el.text.trim().length > 0);
  }, [cfg.texts, isImageOnly]);

  // Gather active, non-empty buttons (strictly none in image-only mode)
  const activeButtons: BannerButtonConfig[] = useMemo(() => {
    if (isImageOnly) return [];
    return cfg.buttons
      .filter((b) => b.enabled && b.label.trim().length > 0)
      .sort((a, b) => a.order - b.order);
  }, [cfg.buttons, isImageOnly]);

  const hasVisibleContent = textEntries.length > 0 || activeButtons.length > 0;

  const getResponsiveFontSize = (key: keyof BannerConfig['texts'], baseSize: string): string => {
    if (key === 'headline') {
      const deskSize = cfg.responsive.desktop.headlineSize || baseSize || '56px';
      if (viewport === 'desktop') return deskSize;
      if (viewport === 'tablet') {
        return cfg.responsive.tablet.customized && cfg.responsive.tablet.headlineSize
          ? cfg.responsive.tablet.headlineSize
          : scaleFontSize(deskSize, 0.78, 28);
      }
      return cfg.responsive.mobile.customized && cfg.responsive.mobile.headlineSize
        ? cfg.responsive.mobile.headlineSize
        : scaleFontSize(deskSize, 0.58, 24);
    }
    if (key === 'description') {
      const deskSize = cfg.responsive.desktop.descriptionSize || baseSize || '16px';
      if (viewport === 'desktop') return deskSize;
      if (viewport === 'tablet') {
        return cfg.responsive.tablet.customized && cfg.responsive.tablet.descriptionSize
          ? cfg.responsive.tablet.descriptionSize
          : scaleFontSize(deskSize, 0.94, 14);
      }
      return cfg.responsive.mobile.customized && cfg.responsive.mobile.descriptionSize
        ? cfg.responsive.mobile.descriptionSize
        : scaleFontSize(deskSize, 0.88, 13);
    }
    if (viewport === 'mobile') {
      return scaleFontSize(baseSize || '14px', 0.92, 11);
    }
    return baseSize || '14px';
  };

  const renderTextItem = (item: {
    key: keyof BannerConfig['texts'];
    el: BannerTextElementConfig;
    tag: 'p' | 'h1';
  }) => {
    const { key, el, tag } = item;
    const effectiveAlign =
      viewport === 'mobile' && cfg.responsive.mobile.customized
        ? cfg.responsive.mobile.textAlign
        : el.align || resolvedContentAlign;
    const marginLeft =
      effectiveAlign === 'center' ? 'auto' : effectiveAlign === 'right' ? 'auto' : '0';
    const marginRight = effectiveAlign === 'center' ? 'auto' : '0';

    const style: React.CSSProperties = {
      fontFamily: getFontFamilyCss(el.fontFamily),
      fontSize: getResponsiveFontSize(key, el.fontSize),
      fontWeight: Number(el.fontWeight) || 400,
      color: el.color || (banner.theme === 'dark' ? '#FFFFFF' : '#0A0A0A'),
      letterSpacing: el.letterSpacing || '0em',
      lineHeight: el.lineHeight || '1.4',
      textAlign: effectiveAlign,
      maxWidth: el.maxWidth || '100%',
      marginLeft,
      marginRight,
      textShadow: el.textShadow ? '0 2px 16px rgba(0, 0, 0, 0.55)' : undefined,
      wordBreak: 'break-word',
      overflowWrap: 'anywhere',
    };

    if (tag === 'h1') {
      return (
        <h1 key={key} style={style} className="w-full text-balance">
          {el.text}
        </h1>
      );
    }
    return (
      <p key={key} style={style} className="w-full">
        {el.text}
      </p>
    );
  };

  const renderButton = (btn: BannerButtonConfig) => {
    const btnSize =
      viewport === 'mobile' && cfg.responsive.mobile.customized
        ? cfg.responsive.mobile.buttonSize || btn.size
        : btn.size;
    const sizeClasses = getButtonPaddingClasses(btnSize);

    const styleObj: React.CSSProperties =
      btn.style === 'solid'
        ? {
            backgroundColor: btn.bgColor || '#FFFFFF',
            color: btn.textColor || '#0A0A0A',
            borderColor: btn.borderColor || btn.bgColor || '#FFFFFF',
            borderWidth: '1px',
            borderStyle: 'solid',
          }
        : btn.style === 'outline'
          ? {
              backgroundColor: 'transparent',
              color: btn.textColor || '#FFFFFF',
              borderColor: btn.borderColor || btn.textColor || '#FFFFFF',
              borderWidth: '1px',
              borderStyle: 'solid',
            }
          : {
              backgroundColor: 'transparent',
              color: btn.textColor || '#FFFFFF',
              borderColor: 'transparent',
              borderWidth: '0px',
              paddingLeft: '0px',
              paddingRight: '0px',
              textDecoration: 'underline',
              textUnderlineOffset: '5px',
            };

    const commonClasses = `${sizeClasses} font-semibold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-85 cursor-pointer max-w-full ${
      resolvedButtonLayout === 'stacked' ? 'w-full sm:w-auto' : ''
    }`;

    if (btn.destinationType === 'external' && isValidBannerUrl(btn.destination)) {
      const dest = btn.destination.trim();
      if (isPreview) {
        return (
          <button
            key={btn.id}
            type="button"
            style={styleObj}
            className={commonClasses}
            onClick={(e) => e.preventDefault()}
            title={`External link: ${dest}`}
          >
            <span className="truncate">{btn.label}</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        );
      }
      const isExternalHttp = /^https?:\/\//i.test(dest);
      return (
        <a
          key={btn.id}
          href={dest}
          target={isExternalHttp ? '_blank' : undefined}
          rel={isExternalHttp ? 'noopener noreferrer' : undefined}
          style={styleObj}
          className={commonClasses}
        >
          <span className="truncate">{btn.label}</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </a>
      );
    }

    return (
      <button
        key={btn.id}
        type="button"
        style={styleObj}
        className={commonClasses}
        onClick={() => {
          if (isPreview) return;
          const targetRoute = VALID_INTERNAL_ROUTE_SET.has(btn.destination)
            ? (btn.destination as PageRoute)
            : 'products';
          onNavigate?.(targetRoute);
        }}
      >
        <span className="truncate">{btn.label}</span>
        {btn.style !== 'text' && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
      </button>
    );
  };

  // Group buttons by their configured alignment if they share one, or follow content alignment
  const buttonGroupJustify = useMemo(() => {
    if (activeButtons.length === 0) return 'flex-start';
    const firstPos = activeButtons[0].position || resolvedContentAlign;
    if (viewport === 'mobile' && cfg.responsive.mobile.customized) {
      return getJustifyAlign(cfg.responsive.mobile.textAlign);
    }
    return getJustifyAlign(firstPos);
  }, [activeButtons, resolvedContentAlign, viewport, cfg.responsive.mobile]);

  const renderContentBlock = () => {
    if (!hasVisibleContent) return null;

    // Separate elements if custom top/bottom positioning was explicitly used on custom layout
    const usePosGroups = cfg.layout.mode === 'custom';
    const topItems = usePosGroups
      ? textEntries.filter((i) => i.el.verticalPosition === 'top')
      : [];
    const midItems = usePosGroups
      ? textEntries.filter((i) => i.el.verticalPosition === 'center')
      : textEntries;
    const bottomItems = usePosGroups
      ? textEntries.filter((i) => i.el.verticalPosition === 'bottom')
      : [];

    const textAreaStyle: React.CSSProperties = {
      maxWidth: cfg.layout.contentWidth || '680px',
      width: '100%',
      backgroundColor: cfg.layout.textAreaBgEnabled
        ? hexToRgba(cfg.layout.textAreaBgColor || '#000000', cfg.layout.textAreaBgOpacity ?? 75)
        : undefined,
      padding: cfg.layout.textAreaBgEnabled
        ? viewport === 'mobile'
          ? '20px'
          : '32px'
        : undefined,
    };

    return (
      <div style={textAreaStyle} className="space-y-4">
        {topItems.length > 0 && <div className="space-y-2">{topItems.map(renderTextItem)}</div>}
        {midItems.length > 0 && <div className="space-y-3.5">{midItems.map(renderTextItem)}</div>}
        {activeButtons.length > 0 && (
          <div
            className={`pt-2 flex flex-wrap gap-3 ${
              resolvedButtonLayout === 'stacked' ? 'flex-col' : 'flex-row items-center'
            }`}
            style={{
              justifyContent: buttonGroupJustify,
              alignItems:
                resolvedButtonLayout === 'stacked'
                  ? buttonGroupJustify
                  : 'center',
            }}
          >
            {activeButtons.map(renderButton)}
          </div>
        )}
        {bottomItems.length > 0 && (
          <div className="pt-2 space-y-2">{bottomItems.map(renderTextItem)}</div>
        )}
      </div>
    );
  };

  // --- MODE 1: IMAGE ONLY (Zero text, zero buttons, zero extra wrappers) ---
  if (isImageOnly || (!hasVisibleContent && showImage)) {
    return (
      <div
        className="relative w-full overflow-hidden"
        style={{
          height: `${resolvedHeight}px`,
          backgroundColor: cfg.layout.backgroundColor || '#090909',
        }}
      >
        {showImage ? (
          <img
            src={activeImageUrl}
            alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full block"
            style={{
              objectFit: resolvedImageFit,
              objectPosition: resolvedImagePos,
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono uppercase tracking-[0.16em] text-neutral-400 px-6 text-center">
            {isPreview ? 'Upload a banner image to preview Image-Only mode' : ''}
          </div>
        )}
      </div>
    );
  }

  // --- MODE 2: IMAGE WITH TEXT (Image framed cleanly, text sits cleanly below on mobile/all or beside) ---
  if (cfg.layout.mode === 'image-with-text') {
    const imgHeight = Math.max(200, Math.round(resolvedHeight * (viewport === 'mobile' ? 0.56 : 0.65)));
    return (
      <div
        className="relative w-full overflow-hidden"
        style={{
          backgroundColor:
            cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#F6F6F6'),
        }}
      >
        {showImage && (
          <div className="w-full overflow-hidden" style={{ height: `${imgHeight}px` }}>
            <img
              src={activeImageUrl}
              alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full block"
              style={{
                objectFit: resolvedImageFit,
                objectPosition: resolvedImagePos,
              }}
            />
          </div>
        )}
        {hasVisibleContent && (
          <div
            className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 flex"
            style={{ justifyContent: getJustifyAlign(resolvedHorizPos) }}
          >
            {renderContentBlock()}
          </div>
        )}
      </div>
    );
  }

  // --- MODE 3: SPLIT LAYOUT (Text panel + Media panel side-by-side on desktop/tablet, stacked cleanly on mobile) ---
  if (cfg.layout.mode === 'split') {
    const isStacked = viewport === 'mobile';
    return (
      <div
        className="relative w-full overflow-hidden"
        style={{
          backgroundColor:
            cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#F6F6F6'),
          minHeight: isStacked ? undefined : `${resolvedHeight}px`,
        }}
      >
        <div
          className={`w-full max-w-[1440px] mx-auto grid ${
            isStacked ? 'grid-cols-1' : 'grid-cols-12 items-stretch'
          }`}
          style={{ minHeight: isStacked ? undefined : `${resolvedHeight}px` }}
        >
          {showImage && isStacked && (
            <div className="w-full overflow-hidden" style={{ height: `${Math.max(220, Math.round(resolvedHeight * 0.52))}px` }}>
              <img
                src={activeImageUrl}
                alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full block"
                style={{
                  objectFit: resolvedImageFit,
                  objectPosition: resolvedImagePos,
                }}
              />
            </div>
          )}

          {hasVisibleContent && (
            <div
              className={`${isStacked ? '' : showImage ? 'col-span-6' : 'col-span-12'} px-5 sm:px-8 lg:px-12 py-8 sm:py-12 flex`}
              style={{
                alignItems: getFlexVertical(resolvedVertPos),
                justifyContent: getJustifyAlign(resolvedHorizPos),
              }}
            >
              {renderContentBlock()}
            </div>
          )}

          {showImage && !isStacked && (
            <div className={`${hasVisibleContent ? 'col-span-6' : 'col-span-12'} relative overflow-hidden`}>
              <img
                src={activeImageUrl}
                alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full block absolute inset-0"
                style={{
                  objectFit: resolvedImageFit,
                  objectPosition: resolvedImagePos,
                }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MODE 4 & 5: TEXT OVERLAY ON IMAGE / CUSTOM LAYOUT ---
  const showLegacyShowcaseCard = isLegacyBanner && !showImage && viewport === 'desktop';

  return (
    <div
      className="relative w-full overflow-hidden flex"
      style={{
        minHeight: `${resolvedHeight}px`,
        backgroundColor:
          cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#F6F6F6'),
      }}
    >
      {/* Background Image Layer */}
      {showImage ? (
        <div className="absolute inset-0">
          <img
            src={activeImageUrl}
            alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="cs-hero-media w-full h-full block"
            style={{
              objectFit: resolvedImageFit,
              objectPosition: resolvedImagePos,
            }}
          />
          {cfg.layout.overlayOpacity > 0 && (
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: hexToRgba(
                  cfg.layout.overlayColor || (banner.theme === 'dark' ? '#000000' : '#FFFFFF'),
                  cfg.layout.overlayOpacity
                ),
              }}
              aria-hidden="true"
            />
          )}
        </div>
      ) : (
        <div
          className={`absolute inset-0 ${
            banner.theme === 'dark' ? 'bg-atelier-grid-dark opacity-70' : 'bg-atelier-grid'
          }`}
          aria-hidden="true"
        />
      )}

      {/* Content Container */}
      {hasVisibleContent && (
        <div
          className={`relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 ${
            viewport === 'mobile' ? 'py-8' : 'py-14 lg:py-20'
          } flex`}
          style={{
            alignItems: getFlexVertical(resolvedVertPos),
            justifyContent: showLegacyShowcaseCard ? 'space-between' : getJustifyAlign(resolvedHorizPos),
          }}
        >
          {showLegacyShowcaseCard ? (
            <div className="w-full grid grid-cols-12 gap-10 items-center">
              <div className="col-span-7">{renderContentBlock()}</div>
              <div className="col-span-5">
                <div className="relative aspect-[4/5] max-w-[400px] ml-auto border border-white/15 bg-neutral-900/60 overflow-hidden">
                  <GarmentVisual
                    silhouette={fallbackProduct?.silhouette || 'formal-blazer'}
                    colorHex={fallbackProduct?.colors?.[0]?.hex || '#161616'}
                    imageUrl={fallbackProduct?.images?.[0]}
                    alt={fallbackProduct?.name || 'Choudhary & Sons Tailored Uniform'}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-300">
                      {fallbackProduct ? fallbackProduct.categoryName : 'Signature Tailoring'}
                    </p>
                    <p className="mt-1 font-display text-base font-medium">
                      {fallbackProduct ? fallbackProduct.name : 'Executive Institutional Apparel'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            renderContentBlock()
          )}
        </div>
      )}
    </div>
  );
};

interface HeroBannerCarouselProps {
  banners: HeroBanner[];
  carouselSettings?: BannerCarouselSettings;
  onNavigate: (route: PageRoute) => void;
  fallbackProduct?: Product;
}

export const HeroBannerCarousel: React.FC<HeroBannerCarouselProps> = ({
  banners,
  carouselSettings,
  onNavigate,
  fallbackProduct,
}) => {
  const settings = useMemo(
    () => normalizeCarouselSettings(carouselSettings),
    [carouselSettings]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (currentIndex >= banners.length) {
      setCurrentIndex(0);
    }
  }, [banners.length, currentIndex]);

  // Reset interaction pause when carousel settings or slide list changes
  useEffect(() => {
    setInteractionPaused(false);
  }, [settings.autoSlide, settings.pauseOnInteract, banners.length]);

  // Auto-slide timer (respects hover pause, interaction pause, reduced motion)
  useEffect(() => {
    if (
      !settings.autoSlide ||
      banners.length <= 1 ||
      (settings.pauseOnHover && hoverPaused) ||
      (settings.pauseOnInteract && interactionPaused) ||
      prefersReducedMotion()
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, settings.slideDurationMs);

    return () => window.clearInterval(timer);
  }, [
    settings.autoSlide,
    settings.slideDurationMs,
    settings.pauseOnHover,
    settings.pauseOnInteract,
    banners.length,
    hoverPaused,
    interactionPaused,
  ]);

  const goTo = (nextIdx: number, fromUser = true) => {
    if (banners.length <= 1) return;
    const normalized = ((nextIdx % banners.length) + banners.length) % banners.length;
    setCurrentIndex(normalized);
    if (fromUser && settings.pauseOnInteract) {
      setInteractionPaused(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!settings.enableSwipe || banners.length <= 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!settings.enableSwipe || banners.length <= 1 || !touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    // Only treat as horizontal swipe if clearly horizontal and >= 45px
    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) goTo(currentIndex + 1, true);
      else goTo(currentIndex - 1, true);
    }
  };

  if (banners.length === 0) return null;

  const currentBanner = banners[currentIndex] || banners[0];
  const darkChrome = currentBanner.theme !== 'light';

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Homepage Featured Banners"
      className="relative w-full overflow-hidden border-b border-black/10"
      onMouseEnter={() => {
        if (settings.pauseOnHover) setHoverPaused(true);
      }}
      onMouseLeave={() => {
        if (settings.pauseOnHover) setHoverPaused(false);
      }}
      onFocus={() => {
        if (settings.pauseOnHover) setHoverPaused(true);
      }}
      onBlur={() => {
        if (settings.pauseOnHover) setHoverPaused(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* SLIDE OR FADE TRACK */}
      {settings.transitionStyle === 'fade' ? (
        <div className="relative w-full">
          {banners.map((ban, idx) => {
            const isActive = idx === currentIndex;
            return (
              <div
                key={ban.id}
                aria-hidden={!isActive}
                className={`w-full transition-opacity duration-700 ease-out ${
                  isActive
                    ? 'relative opacity-100 z-10'
                    : 'absolute inset-0 opacity-0 pointer-events-none z-0'
                }`}
              >
                <BannerSlideView
                  banner={ban}
                  onNavigate={onNavigate}
                  fallbackProduct={fallbackProduct}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <div
            className="flex transition-transform duration-700 ease-out will-change-transform"
            style={{
              transform: `translate3d(-${currentIndex * 100}%, 0, 0)`,
            }}
          >
            {banners.map((ban) => (
              <div key={ban.id} className="w-full shrink-0">
                <BannerSlideView
                  banner={ban}
                  onNavigate={onNavigate}
                  fallbackProduct={fallbackProduct}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OPTIONAL NAVIGATION ARROWS */}
      {banners.length > 1 && settings.showArrows && (
        <>
          <button
            type="button"
            onClick={() => goTo(currentIndex - 1, true)}
            aria-label="Previous banner slide"
            className={`absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 border inline-flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm ${
              darkChrome
                ? 'bg-black/45 border-white/30 text-white hover:bg-white hover:text-black'
                : 'bg-white/70 border-black/25 text-black hover:bg-black hover:text-white'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1, true)}
            aria-label="Next banner slide"
            className={`absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 border inline-flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm ${
              darkChrome
                ? 'bg-black/45 border-white/30 text-white hover:bg-white hover:text-black'
                : 'bg-white/70 border-black/25 text-black hover:bg-black hover:text-white'
            }`}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </>
      )}

      {/* OPTIONAL PAGINATION DOTS */}
      {banners.length > 1 && settings.showDots && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 bg-black/35 backdrop-blur-sm">
          {banners.map((ban, idx) => {
            const isActive = idx === currentIndex;
            return (
              <button
                key={ban.id}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => goTo(idx, true)}
                className={`h-2 transition-all cursor-pointer ${
                  isActive ? 'w-7 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
