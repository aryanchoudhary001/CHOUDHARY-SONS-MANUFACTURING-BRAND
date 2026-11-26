import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import {
  BannerAlign,
  BannerButtonConfig,
  BannerCarouselSettings,
  BannerConfig,
  BannerMotionMode,
  BannerPanelConfig,
  BannerTextElementConfig,
  BannerVerticalPosition,
  HeroBanner,
  PageRoute,
  Product,
} from '../types';
import {
  createDefaultBannerPanel,
  executeBannerDestination,
  getJustifyAlign,
  getObjectPositionCss,
  hexToRgba,
  isValidBannerUrl,
  normalizeCarouselSettings,
  resolveBannerConfig,
  resolveFontCss,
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

function resolveAspectRatioCss(aspect?: string): string | undefined {
  if (!aspect || aspect === 'auto') return undefined;
  return aspect.replace('/', ' / ');
}

export interface BannerNavigationCallbacks {
  onNavigate?: (route: PageRoute) => void;
  onSelectCategory?: (slug: string) => void;
  onSelectProductById?: (productId: string) => void;
  products?: Product[];
}

interface BannerSlideViewProps extends BannerNavigationCallbacks {
  banner: HeroBanner;
  previewViewport?: BannerViewport;
  isPreview?: boolean;
  fallbackProduct?: Product;
}

export const BannerSlideView: React.FC<BannerSlideViewProps> = ({
  banner,
  previewViewport,
  isPreview = false,
  onNavigate,
  onSelectCategory,
  onSelectProductById,
  products,
  fallbackProduct,
}) => {
  const viewport = useBannerViewport(previewViewport);
  const [imgFailed, setImgFailed] = useState(false);

  const cfg: BannerConfig = useMemo(() => resolveBannerConfig(banner), [banner]);

  // Pick desktop vs tablet vs mobile image automatically with responsive fallback
  const activeImageUrl = useMemo(() => {
    if (viewport === 'mobile') {
      return banner.mobileImageUrl || cfg.tabletImageUrl || banner.imageUrl || '';
    }
    if (viewport === 'tablet') {
      return cfg.tabletImageUrl || banner.imageUrl || banner.mobileImageUrl || '';
    }
    return banner.imageUrl || cfg.tabletImageUrl || banner.mobileImageUrl || '';
  }, [viewport, banner.imageUrl, banner.mobileImageUrl, cfg.tabletImageUrl]);

  useEffect(() => {
    setImgFailed(false);
  }, [activeImageUrl]);

  const isLegacyBanner = !banner.bannerConfig;
  const isImageOnly = cfg.layout.mode === 'image-only';

  const resolvedHeight = useMemo(() => {
    const deskH = Math.max(70, Math.min(1000, Number(cfg.layout.desktopHeight) || 620));
    if (viewport === 'desktop') return deskH;
    if (viewport === 'tablet') {
      if (cfg.responsive.tablet.customized && cfg.responsive.tablet.height) {
        return Math.max(70, Math.min(900, Number(cfg.responsive.tablet.height)));
      }
      return Math.max(72, Math.round(deskH * 0.85));
    }
    if (cfg.responsive.mobile.customized && cfg.responsive.mobile.height) {
      return Math.max(68, Math.min(900, Number(cfg.responsive.mobile.height)));
    }
    const baseMobile = Number(cfg.layout.mobileHeight) || Math.round(deskH * 0.65);
    return Math.max(68, Math.min(520, baseMobile));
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

  const showImage =
    cfg.layout.mode !== 'text-only' &&
    cfg.image.visible &&
    Boolean(activeImageUrl) &&
    !imgFailed;

  const textEntries = useMemo(() => {
    if (isImageOnly) return [];
    const ordered: {
      key: string;
      el: BannerTextElementConfig;
      tag: 'p' | 'h1';
    }[] = [
      { key: 'kicker', el: cfg.texts.kicker, tag: 'p' },
      { key: 'headline', el: cfg.texts.headline, tag: 'h1' },
      { key: 'description', el: cfg.texts.description, tag: 'p' },
      { key: 'supportingText', el: cfg.texts.supportingText, tag: 'p' },
      ...(cfg.texts.promotionalText
        ? [{ key: 'promotionalText', el: cfg.texts.promotionalText, tag: 'p' as const }]
        : []),
      ...(cfg.texts.extraLines || []).map((line, idx) => ({
        key: `extra-${idx}`,
        el: line,
        tag: 'p' as const,
      })),
      { key: 'footerText', el: cfg.texts.footerText, tag: 'p' },
    ];
    return ordered.filter((item) => item.el.visible && item.el.text.trim().length > 0);
  }, [cfg.texts, isImageOnly]);

  const activeButtons: BannerButtonConfig[] = useMemo(() => {
    if (isImageOnly) return [];
    return cfg.buttons
      .filter((b) => b.enabled && b.label.trim().length > 0)
      .sort((a, b) => a.order - b.order);
  }, [cfg.buttons, isImageOnly]);

  const hasVisibleContent = textEntries.length > 0 || activeButtons.length > 0;

  const handleBannerDest = () => {
    if (isPreview) return;
    executeBannerDestination(cfg.bannerDestination, {
      onNavigate,
      onSelectCategory,
      onSelectProductById,
      products,
    });
  };

  const entireBannerClickable =
    cfg.clickAction === 'entire-banner' &&
    cfg.bannerDestination &&
    cfg.bannerDestination.type !== 'none';

  const textAreaClickable =
    cfg.clickAction === 'text-area' &&
    cfg.bannerDestination &&
    cfg.bannerDestination.type !== 'none';

  const outerWrapperStyle: React.CSSProperties = {
    maxWidth:
      cfg.layout.widthMode === 'custom' && cfg.layout.maxWidthPx
        ? `${cfg.layout.maxWidthPx}px`
        : cfg.layout.widthMode === 'contained'
          ? '1440px'
          : undefined,
    marginLeft: cfg.layout.widthMode && cfg.layout.widthMode !== 'full-bleed' ? 'auto' : undefined,
    marginRight: cfg.layout.widthMode && cfg.layout.widthMode !== 'full-bleed' ? 'auto' : undefined,
    marginTop: cfg.layout.sectionSpacingY ? `${cfg.layout.sectionSpacingY}px` : undefined,
    marginBottom: cfg.layout.sectionSpacingY ? `${cfg.layout.sectionSpacingY}px` : undefined,
    borderRadius: cfg.layout.borderRadius ? `${cfg.layout.borderRadius}px` : undefined,
    overflow: 'hidden',
  };

  const getResponsiveFontSize = (key: string, baseSize: string): string => {
    if (key === 'headline') {
      const deskSize = cfg.responsive.desktop.headlineSize || baseSize || '56px';
      if (viewport === 'desktop') return deskSize;
      if (viewport === 'tablet') {
        return cfg.responsive.tablet.customized && cfg.responsive.tablet.headlineSize
          ? cfg.responsive.tablet.headlineSize
          : scaleFontSize(deskSize, 0.78, 26);
      }
      return cfg.responsive.mobile.customized && cfg.responsive.mobile.headlineSize
        ? cfg.responsive.mobile.headlineSize
        : scaleFontSize(deskSize, 0.56, 22);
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
    key: string;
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

    const weightNum = el.isBold
      ? Math.max(700, Number(el.fontWeight) || 700)
      : Number(el.fontWeight) || 400;

    const style: React.CSSProperties = {
      fontFamily: resolveFontCss(el.fontFamily),
      fontSize: getResponsiveFontSize(key, el.fontSize),
      fontWeight: weightNum,
      fontStyle: el.isItalic ? 'italic' : 'normal',
      textTransform: el.textTransform && el.textTransform !== 'none' ? el.textTransform : undefined,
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

    const revealClass =
      cfg.motion?.textAnimation && cfg.motion.textAnimation !== 'none' ? 'cs-banner-reveal' : '';

    if (tag === 'h1') {
      return (
        <h1 key={key} style={style} className={`w-full text-balance ${revealClass}`}>
          {el.text}
        </h1>
      );
    }
    return (
      <p key={key} style={style} className={`w-full ${revealClass}`}>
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
            fontWeight: btn.isBold === false ? 500 : 700,
          }
        : btn.style === 'outline'
          ? {
              backgroundColor: 'transparent',
              color: btn.textColor || '#FFFFFF',
              borderColor: btn.borderColor || btn.textColor || '#FFFFFF',
              borderWidth: '1px',
              borderStyle: 'solid',
              fontWeight: btn.isBold === false ? 500 : 700,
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
              fontWeight: btn.isBold === false ? 500 : 700,
            };

    const commonClasses = `${sizeClasses} uppercase tracking-[0.15em] inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-85 cursor-pointer max-w-full ${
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
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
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
          onClick={(e) => e.stopPropagation()}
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
        onClick={(e) => {
          e.stopPropagation();
          if (isPreview) return;
          executeBannerDestination(
            { type: btn.destinationType, target: btn.destination },
            { onNavigate, onSelectCategory, onSelectProductById, products }
          );
        }}
      >
        <span className="truncate">{btn.label}</span>
        {btn.style !== 'text' && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
      </button>
    );
  };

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
      <div
        style={textAreaStyle}
        className={`space-y-4 ${textAreaClickable ? 'cursor-pointer' : ''}`}
        onClick={
          textAreaClickable
            ? (e) => {
                e.stopPropagation();
                handleBannerDest();
              }
            : undefined
        }
      >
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
                resolvedButtonLayout === 'stacked' ? buttonGroupJustify : 'center',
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

  // --- TEXT TICKER STRIP (Continuous scrolling text banner) ---
  if (cfg.motion?.mode === 'text-ticker') {
    const tickerContent =
      cfg.motion.tickerText?.trim() ||
      [cfg.texts.kicker.text, cfg.texts.headline.text, cfg.texts.description.text]
        .filter((t) => t && t.trim())
        .join('   ·   ') ||
      'CHOUDHARY & SONS · ELITE UNIFORM MANUFACTURING · FACTORY DIRECT';
    const speedSec = Math.max(8, Math.min(60, Number(cfg.motion.tickerSpeedSec) || 22));
    const darkBg = banner.theme !== 'light';

    return (
      <div
        style={{
          ...outerWrapperStyle,
          backgroundColor: cfg.layout.backgroundColor || (darkBg ? '#090909' : '#F4F4F4'),
          color: cfg.texts.headline.color || (darkBg ? '#FFFFFF' : '#0A0A0A'),
        }}
        onClick={entireBannerClickable ? handleBannerDest : undefined}
        className={`cs-marquee-wrap relative w-full overflow-hidden border-y border-black/10 py-3.5 ${
          entireBannerClickable ? 'cursor-pointer' : ''
        }`}
      >
        <div
          className="cs-marquee-track"
          style={{ '--cs-marquee-sec': `${speedSec}s` } as React.CSSProperties}
        >
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-8 px-6 text-xs sm:text-sm uppercase tracking-[0.2em]"
              style={{
                fontFamily: resolveFontCss(cfg.texts.headline.fontFamily),
                fontWeight: cfg.texts.headline.isBold ? 700 : 500,
              }}
            >
              <span>{tickerContent}</span>
              <span aria-hidden="true" className="opacity-40">
                ◆
              </span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  // --- MULTI-PANEL EDITORIAL GRID (3-Panel / 4-Panel / Custom Grid) ---
  if (
    cfg.layout.mode === 'three-panel' ||
    cfg.layout.mode === 'four-panel' ||
    cfg.layout.mode === 'custom-grid'
  ) {
    const expectedCount =
      cfg.layout.mode === 'four-panel'
        ? 4
        : cfg.layout.mode === 'custom-grid'
          ? Math.max(2, Math.min(4, cfg.panels?.length || 3))
          : 3;
    const rawPanels: BannerPanelConfig[] =
      cfg.panels && cfg.panels.length > 0
        ? cfg.panels.slice(0, expectedCount)
        : Array.from({ length: expectedCount }).map((_, idx) =>
            createDefaultBannerPanel(idx, banner.theme)
          );

    const gridColsClass =
      viewport === 'mobile'
        ? 'grid-cols-1'
        : expectedCount === 4
          ? viewport === 'tablet'
            ? 'grid-cols-2'
            : 'grid-cols-4'
          : expectedCount === 2
            ? 'grid-cols-2'
            : viewport === 'tablet'
              ? 'grid-cols-3'
              : 'grid-cols-3';

    const panelHeight =
      viewport === 'mobile'
        ? Math.max(260, Math.round(resolvedHeight * 0.65))
        : resolvedHeight;

    const gapPx = Math.max(0, Math.min(40, cfg.layout.imageGapPx ?? 12));

    return (
      <div
        style={{
          ...outerWrapperStyle,
          backgroundColor:
            cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#FFFFFF'),
        }}
        className="w-full"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {hasVisibleContent && (
            <div className="mb-6 sm:mb-8">{renderContentBlock()}</div>
          )}

          <div className={`grid ${gridColsClass}`} style={{ gap: `${gapPx}px` }}>
            {rawPanels.map((panel, idx) => {
              const panelClickable =
                (cfg.clickAction === 'panels' || cfg.clickAction === 'entire-banner') &&
                panel.destination &&
                panel.destination.type !== 'none';
              const overlayOp =
                typeof panel.overlayOpacity === 'number' ? panel.overlayOpacity : 38;
              const txtColor = panel.textColor || '#FFFFFF';

              return (
                <div
                  key={panel.id || idx}
                  role={panelClickable ? 'button' : undefined}
                  tabIndex={panelClickable ? 0 : undefined}
                  onClick={() => {
                    if (!panelClickable || isPreview) return;
                    executeBannerDestination(panel.destination, {
                      onNavigate,
                      onSelectCategory,
                      onSelectProductById,
                      products,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (panelClickable && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      if (!isPreview) {
                        executeBannerDestination(panel.destination, {
                          onNavigate,
                          onSelectCategory,
                          onSelectProductById,
                          products,
                        });
                      }
                    }
                  }}
                  className={`group relative overflow-hidden bg-neutral-900 border border-black/10 ${
                    panelClickable ? 'cursor-pointer' : ''
                  }`}
                  style={{ height: `${panelHeight}px` }}
                >
                  {panel.imageUrl ? (
                    <img
                      src={panel.imageUrl}
                      alt={panel.altText || panel.title || `Panel ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover block ${
                        cfg.motion?.hoverZoom !== false ? 'cs-panel-zoom-img' : ''
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-neutral-800 via-neutral-900 to-black flex items-center justify-center">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/35">
                        {isPreview ? `Panel ${idx + 1} · Pick Photo` : 'CHOUDHARY & SONS'}
                      </span>
                    </div>
                  )}

                  {overlayOp > 0 && (
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                      style={{ opacity: Math.max(0.25, overlayOp / 75) }}
                      aria-hidden="true"
                    />
                  )}

                  {(panel.kicker || panel.title || panel.subtitle || panel.ctaLabel) && (
                    <div
                      className="absolute inset-x-0 bottom-0 p-5 sm:p-6 z-10 flex flex-col gap-1.5"
                      style={{
                        color: txtColor,
                        fontFamily: resolveFontCss(panel.fontFamily || 'outfit'),
                      }}
                    >
                      {panel.kicker && (
                        <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-80">
                          {panel.kicker}
                        </span>
                      )}
                      {panel.title && (
                        <h3
                          className="text-lg sm:text-xl leading-tight"
                          style={{ fontWeight: panel.isBold !== false ? 700 : 500 }}
                        >
                          {panel.title}
                        </h3>
                      )}
                      {panel.subtitle && (
                        <p className="text-xs opacity-85 line-clamp-2">{panel.subtitle}</p>
                      )}
                      {panel.ctaLabel && (
                        <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] underline underline-offset-4">
                          {panel.ctaLabel}
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- MODE: IMAGE ONLY ---
  if (isImageOnly || (!hasVisibleContent && showImage)) {
    const aspectCss = resolveAspectRatioCss(cfg.layout.aspectRatio);
    return (
      <div
        role={entireBannerClickable ? 'button' : undefined}
        tabIndex={entireBannerClickable ? 0 : undefined}
        onClick={entireBannerClickable ? handleBannerDest : undefined}
        onKeyDown={(e) => {
          if (entireBannerClickable && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleBannerDest();
          }
        }}
        className={`relative w-full overflow-hidden group ${
          entireBannerClickable ? 'cursor-pointer' : ''
        }`}
        style={{
          ...outerWrapperStyle,
          height: aspectCss ? undefined : `${resolvedHeight}px`,
          aspectRatio: aspectCss,
          backgroundColor: cfg.layout.backgroundColor || '#090909',
        }}
      >
        {showImage ? (
          <img
            src={activeImageUrl}
            alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full block ${
              cfg.motion?.hoverZoom ? 'cs-panel-zoom-img' : ''
            }`}
            style={{
              objectFit: resolvedImageFit,
              objectPosition: resolvedImagePos,
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-mono uppercase tracking-[0.16em] text-neutral-400 px-6 text-center">
            {isPreview ? 'Select or upload a banner image to preview Image-Only mode' : ''}
          </div>
        )}
      </div>
    );
  }

  // --- MODE: TEXT-ONLY EDITORIAL STRIP ---
  if (cfg.layout.mode === 'text-only') {
    return (
      <div
        role={entireBannerClickable ? 'button' : undefined}
        tabIndex={entireBannerClickable ? 0 : undefined}
        onClick={entireBannerClickable ? handleBannerDest : undefined}
        className={`relative w-full overflow-hidden flex ${
          entireBannerClickable ? 'cursor-pointer' : ''
        }`}
        style={{
          ...outerWrapperStyle,
          minHeight: `${resolvedHeight}px`,
          backgroundColor:
            cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#F6F6F6'),
        }}
      >
        <div
          className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 flex"
          style={{
            alignItems: getFlexVertical(resolvedVertPos),
            justifyContent: getJustifyAlign(resolvedHorizPos),
          }}
        >
          {renderContentBlock()}
        </div>
      </div>
    );
  }

  // --- MODE: IMAGE WITH TEXT BELOW ---
  if (cfg.layout.mode === 'image-with-text') {
    const imgHeight = Math.max(
      200,
      Math.round(resolvedHeight * (viewport === 'mobile' ? 0.56 : 0.65))
    );
    return (
      <div
        onClick={entireBannerClickable ? handleBannerDest : undefined}
        className={`relative w-full overflow-hidden group ${
          entireBannerClickable ? 'cursor-pointer' : ''
        }`}
        style={{
          ...outerWrapperStyle,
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
              className={`w-full h-full block ${
                cfg.motion?.hoverZoom ? 'cs-panel-zoom-img' : ''
              }`}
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

  // --- MODE: SPLIT LAYOUT OR SHOWCASE ---
  if (cfg.layout.mode === 'split' || cfg.layout.mode === 'showcase') {
    const isStacked = viewport === 'mobile';
    return (
      <div
        onClick={entireBannerClickable ? handleBannerDest : undefined}
        className={`relative w-full overflow-hidden group ${
          entireBannerClickable ? 'cursor-pointer' : ''
        }`}
        style={{
          ...outerWrapperStyle,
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
            <div
              className="w-full overflow-hidden"
              style={{ height: `${Math.max(220, Math.round(resolvedHeight * 0.52))}px` }}
            >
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
              className={`${
                isStacked ? '' : showImage || cfg.layout.mode === 'showcase' ? 'col-span-6' : 'col-span-12'
              } px-5 sm:px-8 lg:px-12 py-8 sm:py-12 flex`}
              style={{
                alignItems: getFlexVertical(resolvedVertPos),
                justifyContent: getJustifyAlign(resolvedHorizPos),
              }}
            >
              {renderContentBlock()}
            </div>
          )}

          {showImage && !isStacked && (
            <div
              className={`${
                hasVisibleContent ? 'col-span-6' : 'col-span-12'
              } relative overflow-hidden`}
            >
              <img
                src={activeImageUrl}
                alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className={`w-full h-full block absolute inset-0 ${
                  cfg.motion?.hoverZoom ? 'cs-panel-zoom-img' : ''
                }`}
                style={{
                  objectFit: resolvedImageFit,
                  objectPosition: resolvedImagePos,
                }}
              />
            </div>
          )}

          {!showImage && cfg.layout.mode === 'showcase' && !isStacked && (
            <div className="col-span-6 p-6 sm:p-10 flex items-center justify-center">
              <div className="w-full max-w-[340px] aspect-[4/5] border border-black/15 bg-white overflow-hidden shadow-sm">
                <GarmentVisual
                  silhouette={fallbackProduct?.silhouette || 'formal-blazer'}
                  colorHex={fallbackProduct?.colors?.[0]?.hex || '#161616'}
                  imageUrl={fallbackProduct?.images?.[0]}
                  alt={fallbackProduct?.name || 'Choudhary & Sons Uniform'}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- MODES: TEXT OVERLAY / FULL HERO / HORIZONTAL PROMO / EDITORIAL LARGE / CUSTOM / CUSTOM-ASPECT ---
  const showLegacyShowcaseCard = isLegacyBanner && !showImage && viewport === 'desktop';
  const aspectCss = resolveAspectRatioCss(cfg.layout.aspectRatio);
  const padPx = cfg.layout.contentPaddingPx;

  return (
    <div
      role={entireBannerClickable ? 'button' : undefined}
      tabIndex={entireBannerClickable ? 0 : undefined}
      onClick={entireBannerClickable ? handleBannerDest : undefined}
      onKeyDown={(e) => {
        if (entireBannerClickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleBannerDest();
        }
      }}
      className={`relative w-full overflow-hidden flex group ${
        entireBannerClickable ? 'cursor-pointer' : ''
      }`}
      style={{
        ...outerWrapperStyle,
        minHeight: aspectCss ? undefined : `${resolvedHeight}px`,
        aspectRatio: aspectCss,
        backgroundColor:
          cfg.layout.backgroundColor || (banner.theme === 'dark' ? '#090909' : '#F6F6F6'),
      }}
    >
      {showImage ? (
        <div className="absolute inset-0">
          <img
            src={activeImageUrl}
            alt={cfg.image.altText || banner.headline || 'Choudhary & Sons Homepage Banner'}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`cs-hero-media w-full h-full block ${
              cfg.motion?.hoverZoom ? 'cs-panel-zoom-img' : ''
            }`}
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

      {hasVisibleContent && (
        <div
          className={`relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 ${
            viewport === 'mobile'
              ? 'py-7'
              : cfg.layout.mode === 'horizontal-promo'
                ? 'py-8'
                : 'py-14 lg:py-20'
          } flex`}
          style={{
            paddingLeft: padPx ? `${padPx}px` : undefined,
            paddingRight: padPx ? `${padPx}px` : undefined,
            alignItems: getFlexVertical(resolvedVertPos),
            justifyContent: showLegacyShowcaseCard
              ? 'space-between'
              : getJustifyAlign(resolvedHorizPos),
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

interface HeroBannerCarouselProps extends BannerNavigationCallbacks {
  banners: HeroBanner[];
  carouselSettings?: BannerCarouselSettings;
  onNavigate: (route: PageRoute) => void;
  fallbackProduct?: Product;
  motionMode?: BannerMotionMode;
  showCounter?: boolean;
}

export const HeroBannerCarousel: React.FC<HeroBannerCarouselProps> = ({
  banners,
  carouselSettings,
  onNavigate,
  onSelectCategory,
  onSelectProductById,
  products,
  fallbackProduct,
  motionMode,
  showCounter = false,
}) => {
  const settings = useMemo(
    () => normalizeCarouselSettings(carouselSettings),
    [carouselSettings]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [interactionPaused, setInteractionPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const firstMotion = banners[0]?.bannerConfig?.motion;
  const effectiveMotionMode: BannerMotionMode = motionMode || firstMotion?.mode || 'auto-carousel';

  const effectiveAutoSlide =
    effectiveMotionMode === 'static' || effectiveMotionMode === 'manual-carousel'
      ? false
      : effectiveMotionMode === 'auto-carousel' || effectiveMotionMode === 'dots-carousel'
        ? settings.autoSlide
        : settings.autoSlide;

  useEffect(() => {
    if (currentIndex >= banners.length) {
      setCurrentIndex(0);
    }
  }, [banners.length, currentIndex]);

  useEffect(() => {
    setInteractionPaused(false);
  }, [effectiveAutoSlide, settings.pauseOnInteract, banners.length]);

  useEffect(() => {
    if (
      !effectiveAutoSlide ||
      banners.length <= 1 ||
      (settings.pauseOnHover && hoverPaused) ||
      (settings.pauseOnInteract && interactionPaused) ||
      prefersReducedMotion()
    ) {
      return;
    }

    const intervalMs = firstMotion?.slideIntervalMs || settings.slideDurationMs;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    effectiveAutoSlide,
    settings.slideDurationMs,
    settings.pauseOnHover,
    settings.pauseOnInteract,
    firstMotion?.slideIntervalMs,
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

    if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      if (dx < 0) goTo(currentIndex + 1, true);
      else goTo(currentIndex - 1, true);
    }
  };

  if (banners.length === 0) return null;

  // Continuous horizontal marquee strip when multiple banners are set to strip motion
  if (effectiveMotionMode === 'continuous-strip' && banners.length > 1) {
    return (
      <section className="cs-marquee-wrap relative w-full overflow-hidden border-b border-black/10 bg-black">
        <div
          className="cs-marquee-track"
          style={{ '--cs-marquee-sec': '38s' } as React.CSSProperties}
        >
          {[...banners, ...banners].map((ban, idx) => (
            <div key={`${ban.id}-${idx}`} className="w-[85vw] sm:w-[54vw] lg:w-[42vw] shrink-0 border-r border-white/15">
              <BannerSlideView
                banner={ban}
                onNavigate={onNavigate}
                onSelectCategory={onSelectCategory}
                onSelectProductById={onSelectProductById}
                products={products}
                fallbackProduct={fallbackProduct}
              />
            </div>
          ))}
        </div>
      </section>
    );
  }

  const currentBanner = banners[currentIndex] || banners[0];
  const darkChrome = currentBanner.theme !== 'light';
  const showArrowsResolved =
    effectiveMotionMode === 'dots-carousel' ? false : settings.showArrows;
  const displayCounter = showCounter || firstMotion?.showCounter;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Storefront Featured Banners"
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
                  onSelectCategory={onSelectCategory}
                  onSelectProductById={onSelectProductById}
                  products={products}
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
                  onSelectCategory={onSelectCategory}
                  onSelectProductById={onSelectProductById}
                  products={products}
                  fallbackProduct={fallbackProduct}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OPTIONAL SLIDE COUNTER BADGE */}
      {banners.length > 1 && displayCounter && (
        <div
          className={`hidden sm:flex absolute top-4 right-5 z-20 px-2.5 py-1 text-[10px] font-mono tracking-[0.18em] border backdrop-blur-sm ${
            darkChrome
              ? 'bg-black/45 border-white/25 text-white'
              : 'bg-white/75 border-black/20 text-black'
          }`}
        >
          {String(currentIndex + 1).padStart(2, '0')} / {String(banners.length).padStart(2, '0')}
        </div>
      )}

      {/* NAVIGATION ARROWS */}
      {banners.length > 1 && showArrowsResolved && (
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

      {/* PAGINATION DOTS */}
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
