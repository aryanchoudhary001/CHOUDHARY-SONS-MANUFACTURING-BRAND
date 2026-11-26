import React, { useMemo } from 'react';
import {
  BrandSettings,
  Category,
  HeroBanner,
  HomepageLayoutConfig,
  PageDesignKey,
  PageRoute,
  Product,
} from '../types';
import { getPublishedHomepageLayout, normalizeHomepageLayoutConfig } from '../config/storefrontStudio';
import { resolveFontCss } from '../lib/bannerUtils';
import { HeroBannerCarousel } from './HeroBannerShowcase';
import { PageCustomSectionsRenderer } from './PageCustomSectionsRenderer';

interface PageDesignZoneWrapperProps {
  pageKey: PageDesignKey;
  brandSettings: BrandSettings;
  banners: HeroBanner[];
  products: Product[];
  categories: Category[];
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  layoutOverride?: HomepageLayoutConfig;
  isPreview?: boolean;
  children: React.ReactNode;
}

export const PageDesignZoneWrapper: React.FC<PageDesignZoneWrapperProps> = ({
  pageKey,
  brandSettings,
  banners,
  products,
  categories,
  onNavigate,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  wishlistIds = [],
  onToggleWishlist,
  layoutOverride,
  isPreview = false,
  children,
}) => {
  const layoutConfig = useMemo(
    () =>
      layoutOverride
        ? normalizeHomepageLayoutConfig(layoutOverride)
        : getPublishedHomepageLayout(brandSettings.homepageLayout),
    [layoutOverride, brandSettings.homepageLayout]
  );

  const pageLayout = layoutConfig.pageLayouts?.[pageKey];
  const isCustomActive = !pageLayout || pageLayout.enabled !== false;

  const pageHeroBanners = useMemo(() => {
    if (!isCustomActive) return [];
    const activePool = isPreview ? banners : banners.filter((b) => b.active);
    const explicitIds = pageLayout?.heroBannerIds || [];
    const byId = explicitIds
      .map((id) => activePool.find((b) => b.id === id))
      .filter((b): b is HeroBanner => Boolean(b));

    const targeted = activePool.filter(
      (b) =>
        !explicitIds.includes(b.id) &&
        Array.isArray(b.bannerConfig?.pageTargets) &&
        b.bannerConfig!.pageTargets!.includes(pageKey)
    );

    return [...byId, ...targeted].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [isCustomActive, pageLayout?.heroBannerIds, banners, pageKey, isPreview]);

  const wrapperStyle = useMemo(() => {
    if (!isCustomActive || !pageLayout?.typographyOverride) return undefined;
    const t = pageLayout.typographyOverride;
    const vars: Record<string, string> = {};
    if (t.headingFont) vars['--cs-font-heading'] = resolveFontCss(t.headingFont);
    if (t.bodyFont) vars['--cs-font-body'] = resolveFontCss(t.bodyFont);
    if (t.headingBold !== undefined) vars['--cs-heading-weight'] = t.headingBold ? '700' : '500';
    return vars as React.CSSProperties;
  }, [isCustomActive, pageLayout?.typographyOverride]);

  const headerOverride = isCustomActive ? pageLayout?.pageHeaderOverride : undefined;

  return (
    <div style={wrapperStyle} className="w-full">
      {/* Page Hero Banners */}
      {pageHeroBanners.length > 0 && (
        <HeroBannerCarousel
          banners={pageHeroBanners}
          carouselSettings={brandSettings.bannerCarousel}
          onNavigate={onNavigate}
          onSelectCategory={onSelectCategory}
          onSelectProductById={(pid) => {
            const match = products.find((p) => p.id === pid || p.productId === pid);
            if (match) onSelectProduct(match);
            else onNavigate('products');
          }}
          products={products}
        />
      )}

      {/* Optional Page Header Override Banner */}
      {headerOverride?.enabled && (headerOverride.title || headerOverride.kicker || headerOverride.subtitle) && (
        <section className="bg-[#0B0B0B] text-white border-b border-white/10 py-8 sm:py-10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            {headerOverride.kicker && (
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                {headerOverride.kicker}
              </p>
            )}
            {headerOverride.title && (
              <h2
                className="mt-1.5 text-2xl sm:text-3xl tracking-tight"
                style={{
                  fontFamily: pageLayout?.typographyOverride?.headingFont
                    ? resolveFontCss(pageLayout.typographyOverride.headingFont)
                    : undefined,
                  fontWeight: pageLayout?.typographyOverride?.headingBold === false ? 500 : 700,
                }}
              >
                {headerOverride.title}
              </h2>
            )}
            {headerOverride.subtitle && (
              <p
                className="mt-2 text-sm text-neutral-300 max-w-2xl"
                style={{
                  fontFamily: pageLayout?.typographyOverride?.bodyFont
                    ? resolveFontCss(pageLayout.typographyOverride.bodyFont)
                    : undefined,
                  fontWeight: pageLayout?.typographyOverride?.bodyBold ? 600 : 400,
                }}
              >
                {headerOverride.subtitle}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Top Custom Sections */}
      {isCustomActive && pageLayout?.topSections && pageLayout.topSections.length > 0 && (
        <PageCustomSectionsRenderer
          sections={pageLayout.topSections}
          banners={banners}
          products={products}
          categories={categories}
          brandSettings={brandSettings}
          onNavigate={onNavigate}
          onSelectCategory={onSelectCategory}
          onSelectProduct={onSelectProduct}
          onQuickView={onQuickView}
          onQuickAdd={onQuickAdd}
          wishlistIds={wishlistIds}
          onToggleWishlist={onToggleWishlist}
          isPreview={isPreview}
        />
      )}

      {/* Essential Functional Page Core (Protected) */}
      {children}

      {/* Bottom Custom Sections */}
      {isCustomActive && pageLayout?.bottomSections && pageLayout.bottomSections.length > 0 && (
        <PageCustomSectionsRenderer
          sections={pageLayout.bottomSections}
          banners={banners}
          products={products}
          categories={categories}
          brandSettings={brandSettings}
          onNavigate={onNavigate}
          onSelectCategory={onSelectCategory}
          onSelectProduct={onSelectProduct}
          onQuickView={onQuickView}
          onQuickAdd={onQuickAdd}
          wishlistIds={wishlistIds}
          onToggleWishlist={onToggleWishlist}
          isPreview={isPreview}
        />
      )}
    </div>
  );
};
