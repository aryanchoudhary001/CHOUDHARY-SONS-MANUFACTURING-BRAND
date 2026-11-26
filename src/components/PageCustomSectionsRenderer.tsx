import React from 'react';
import { ArrowRight, Quote, Ruler, Scissors, ShieldCheck, Layers } from 'lucide-react';
import {
  BrandSettings,
  Category,
  HeroBanner,
  HomepageSectionConfig,
  PageRoute,
  Product,
} from '../types';
import { ProductCard } from './ProductCard';
import { GarmentVisual } from './GarmentVisual';
import { BannerSlideView, HeroBannerCarousel } from './HeroBannerShowcase';
import { executeBannerDestination, normalizeCarouselSettings, resolveFontCss } from '../lib/bannerUtils';
import { INDUSTRIES, TESTIMONIALS } from '../data/mockData';

interface PageCustomSectionsRendererProps {
  sections: HomepageSectionConfig[];
  banners: HeroBanner[];
  products: Product[];
  categories: Category[];
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  isPreview?: boolean;
}

export const PageCustomSectionsRenderer: React.FC<PageCustomSectionsRendererProps> = ({
  sections,
  banners,
  products,
  categories,
  brandSettings,
  onNavigate,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  wishlistIds = [],
  onToggleWishlist,
  isPreview = false,
}) => {
  const visibleSections = [...sections]
    .filter((s) => s.visible)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (visibleSections.length === 0) return null;

  const activeBanners = isPreview ? banners : banners.filter((b) => b.active);
  const publishedProducts = products.filter((p) => p.published);
  const activeCategories = categories.filter((c) => c.visible && c.active);

  const handleSelectProductById = (productId: string) => {
    const match = products.find((p) => p.id === productId || p.productId === productId);
    if (match) {
      onSelectProduct(match);
    } else {
      onNavigate('products');
    }
  };

  const handleCtaClick = (section: HomepageSectionConfig) => {
    if (isPreview) return;
    executeBannerDestination(
      {
        type: section.ctaLinkType || 'products',
        target: section.ctaTarget || 'products',
      },
      {
        onNavigate,
        onSelectCategory,
        onSelectProductById: handleSelectProductById,
        products,
      }
    );
  };

  return (
    <>
      {visibleSections.map((section) => {
        const type = section.sectionType || (section.id as string);
        const containerClass =
          section.widthMode === 'full-bleed'
            ? 'w-full px-4 sm:px-6 lg:px-10'
            : section.widthMode === 'narrow'
              ? 'max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-10'
              : 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10';

        const headingStyle: React.CSSProperties = {
          fontFamily: section.headingFont ? resolveFontCss(section.headingFont) : undefined,
          fontWeight: section.headingBold !== false ? 700 : 500,
          color: section.textColor || undefined,
        };

        const bodyStyle: React.CSSProperties = {
          fontFamily: section.bodyFont ? resolveFontCss(section.bodyFont) : undefined,
          fontWeight: section.bodyBold ? 600 : 400,
          color: section.textColor || undefined,
        };

        const sectionStyle: React.CSSProperties = {
          backgroundColor: section.backgroundColor || undefined,
          color: section.textColor || undefined,
          paddingTop: typeof section.paddingY === 'number' ? `${section.paddingY}px` : undefined,
          paddingBottom: typeof section.paddingY === 'number' ? `${section.paddingY}px` : undefined,
        };

        const animAttr =
          section.animationStyle && section.animationStyle !== 'none'
            ? { 'data-cs-reveal': 'true' }
            : {};

        // 1. BANNER-BACKED SECTIONS
        if (
          type === 'hero-banner' ||
          type === 'editorial-banner' ||
          type === 'horizontal-promo' ||
          type === 'multi-image-banner' ||
          type === 'campaign-slider'
        ) {
          const attachedBanners = (section.bannerIds || [])
            .map((id) => activeBanners.find((b) => b.id === id))
            .filter((b): b is HeroBanner => Boolean(b));

          const resolvedBanners =
            attachedBanners.length > 0
              ? attachedBanners
              : activeBanners.slice(0, type === 'hero-banner' || type === 'campaign-slider' ? 4 : 1);

          return (
            <section
              key={section.id}
              style={{
                backgroundColor: section.backgroundColor || undefined,
                paddingTop: typeof section.paddingY === 'number' && section.paddingY !== 64 ? `${section.paddingY}px` : undefined,
                paddingBottom: typeof section.paddingY === 'number' && section.paddingY !== 64 ? `${section.paddingY}px` : undefined,
              }}
              className="border-b border-black/10"
              {...animAttr}
            >
              {section.showHeader && (section.title || section.kicker) && type !== 'hero-banner' && (
                <div className={`${containerClass} pt-10 pb-6`}>
                  {section.kicker && (
                    <p
                      className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-70"
                      style={bodyStyle}
                    >
                      {section.kicker}
                    </p>
                  )}
                  {section.title && (
                    <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                      {section.title}
                    </h2>
                  )}
                  {section.subtitle && (
                    <p className="mt-2 text-sm opacity-75 max-w-2xl" style={bodyStyle}>
                      {section.subtitle}
                    </p>
                  )}
                </div>
              )}

              {resolvedBanners.length > 0 ? (
                section.bannerDisplayMode === 'grid' && resolvedBanners.length > 1 ? (
                  <div className={`${containerClass} pb-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4`}>
                    {resolvedBanners.map((ban) => (
                      <div key={ban.id} className="border border-black/10 overflow-hidden">
                        <BannerSlideView
                          banner={ban}
                          isPreview={isPreview}
                          onNavigate={onNavigate}
                          onSelectCategory={onSelectCategory}
                          onSelectProductById={handleSelectProductById}
                          products={products}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <HeroBannerCarousel
                    banners={resolvedBanners}
                    carouselSettings={normalizeCarouselSettings({
                      ...brandSettings.bannerCarousel,
                      ...(section.carouselSettings || {}),
                    })}
                    onNavigate={onNavigate}
                    onSelectCategory={onSelectCategory}
                    onSelectProductById={handleSelectProductById}
                    products={products}
                    fallbackProduct={publishedProducts[0]}
                  />
                )
              ) : (
                <div className={`${containerClass} py-12 text-center bg-black text-white`}>
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold">{section.title}</h2>
                  {section.subtitle && (
                    <p className="mt-2 text-sm text-neutral-300 max-w-xl mx-auto">
                      {section.subtitle}
                    </p>
                  )}
                  {section.ctaLabel && (
                    <button
                      type="button"
                      onClick={() => handleCtaClick(section)}
                      className="mt-5 px-6 py-3 bg-white text-black text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer"
                    >
                      {section.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        }

        // 2. CATEGORY GRID SECTION
        if (type === 'category-grid') {
          const cats =
            section.selectedCategorySlugs && section.selectedCategorySlugs.length > 0
              ? section.selectedCategorySlugs
                  .map((slug) => activeCategories.find((c) => c.slug === slug))
                  .filter((c): c is Category => Boolean(c))
              : activeCategories.slice(0, section.maxItems || 8);

          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-white"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      {section.kicker && (
                        <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                          {section.kicker}
                        </p>
                      )}
                      <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                        {section.title}
                      </h2>
                      {section.subtitle && (
                        <p className="mt-2 text-sm opacity-75 max-w-2xl" style={bodyStyle}>
                          {section.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {cats.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => !isPreview && onSelectCategory(cat.slug)}
                      className="group text-left border border-black/10 hover:border-black bg-[#FAFAFA] transition-all overflow-hidden cursor-pointer"
                    >
                      <div className="aspect-[4/5] w-full overflow-hidden bg-neutral-100">
                        <GarmentVisual
                          silhouette={cat.silhouette}
                          colorHex={cat.swatchHex || '#161616'}
                          imageUrl={cat.imageUrl}
                          alt={cat.name}
                          className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-3.5">
                        <h3 className="text-sm font-semibold text-black truncate" style={headingStyle}>
                          {cat.name}
                        </h3>
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">{cat.fabricFocus}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        // 3. PRODUCT COLLECTIONS / FEATURED / TRENDING / BEST SELLERS / NEW ARRIVALS
        if (
          type === 'product-collection' ||
          type === 'featured-products' ||
          type === 'trending-products' ||
          type === 'best-sellers' ||
          type === 'new-arrivals'
        ) {
          let list = [...publishedProducts];
          if (section.selectedProductIds && section.selectedProductIds.length > 0) {
            const selected = section.selectedProductIds
              .map((id) => list.find((p) => p.id === id || p.productId === id))
              .filter((p): p is Product => Boolean(p));
            if (selected.length > 0) list = selected;
          } else if (section.selectedCategorySlugs && section.selectedCategorySlugs.length > 0) {
            list = list.filter((p) => section.selectedCategorySlugs!.includes(p.categorySlug));
          } else if (type === 'featured-products') {
            const featured = list.filter((p) => p.featured);
            if (featured.length > 0) list = featured;
          }

          list = list.slice(0, section.maxItems || 8);

          const isHorizontalSlider = section.layout === 'carousel';

          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-white"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                    <div>
                      {section.kicker && (
                        <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                          {section.kicker}
                        </p>
                      )}
                      <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                        {section.title}
                      </h2>
                      {section.subtitle && (
                        <p className="mt-2 text-sm opacity-75 max-w-2xl" style={bodyStyle}>
                          {section.subtitle}
                        </p>
                      )}
                    </div>
                    {section.ctaLabel && (
                      <button
                        type="button"
                        onClick={() => handleCtaClick(section)}
                        className="px-5 py-2.5 border border-black text-xs font-semibold uppercase tracking-[0.15em] hover:bg-black hover:text-white transition-colors inline-flex items-center gap-2 cursor-pointer"
                      >
                        {section.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}

                {list.length === 0 ? (
                  <p className="text-xs font-mono uppercase tracking-wider text-neutral-500 py-8">
                    No matching published products found for this collection.
                  </p>
                ) : isHorizontalSlider ? (
                  <div className="flex gap-5 overflow-x-auto pb-4 cs-scrollbar-hide">
                    {list.map((prod, idx) => (
                      <div key={prod.id} className="w-[240px] sm:w-[270px] shrink-0">
                        <ProductCard
                          product={prod}
                          onSelectProduct={(p) => !isPreview && onSelectProduct(p)}
                          onQuickView={(p) => !isPreview && onQuickView(p)}
                          onQuickAdd={onQuickAdd ? (p) => !isPreview && onQuickAdd(p) : undefined}
                          currencySymbol={brandSettings.currencySymbol}
                          isWishlisted={wishlistIds.includes(prod.id)}
                          onToggleWishlist={onToggleWishlist}
                          staggerIndex={idx}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                    {list.map((prod, idx) => (
                      <ProductCard
                        key={prod.id}
                        product={prod}
                        onSelectProduct={(p) => !isPreview && onSelectProduct(p)}
                        onQuickView={(p) => !isPreview && onQuickView(p)}
                        onQuickAdd={onQuickAdd ? (p) => !isPreview && onQuickAdd(p) : undefined}
                        currencySymbol={brandSettings.currencySymbol}
                        isWishlisted={wishlistIds.includes(prod.id)}
                        onToggleWishlist={onToggleWishlist}
                        staggerIndex={idx}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        }

        // 4. IMAGE GALLERY / PROMO CARDS
        if (type === 'image-gallery' || type === 'promo-cards') {
          const items = section.customImages || [];
          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-[#FAFAFA]"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8">
                    {section.kicker && (
                      <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                        {section.kicker}
                      </p>
                    )}
                    <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="mt-2 text-sm opacity-75 max-w-2xl" style={bodyStyle}>
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                )}

                {items.length > 0 ? (
                  <div
                    className={`grid gap-4 ${
                      section.layout === '2-col'
                        ? 'grid-cols-1 md:grid-cols-2'
                        : section.layout === '3-col'
                          ? 'grid-cols-1 md:grid-cols-3'
                          : 'grid-cols-2 lg:grid-cols-4'
                    }`}
                  >
                    {items.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => {
                          if (isPreview) return;
                          executeBannerDestination(
                            { type: item.linkType || 'products', target: item.linkTarget || 'products' },
                            { onNavigate, onSelectCategory, onSelectProductById: handleSelectProductById, products }
                          );
                        }}
                        className="group relative border border-black/10 bg-white overflow-hidden cursor-pointer"
                      >
                        <div className="aspect-[4/5] overflow-hidden bg-neutral-100">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.title || 'Editorial look'}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover cs-panel-zoom-img"
                            />
                          ) : (
                            <div className="w-full h-full bg-neutral-200 flex items-center justify-center text-[10px] font-mono uppercase text-neutral-500">
                              Select Photo
                            </div>
                          )}
                        </div>
                        {(item.title || item.subtitle) && (
                          <div className="p-4">
                            {item.title && (
                              <h3 className="text-sm font-semibold" style={headingStyle}>
                                {item.title}
                              </h3>
                            )}
                            {item.subtitle && (
                              <p className="text-xs opacity-70 mt-1" style={bodyStyle}>
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-mono text-neutral-500 py-6 border border-dashed border-black/15 text-center">
                    Add gallery photos in the Storefront Design Studio to showcase here.
                  </p>
                )}
              </div>
            </section>
          );
        }

        // 5. INDUSTRY COLLECTION
        if (type === 'industry-collection') {
          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-white"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8">
                    {section.kicker && (
                      <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                        {section.kicker}
                      </p>
                    )}
                    <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="mt-2 text-sm opacity-75 max-w-2xl" style={bodyStyle}>
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {INDUSTRIES.slice(0, 4).map((sector) => (
                    <button
                      key={sector.id}
                      type="button"
                      onClick={() => !isPreview && onSelectCategory(sector.recommendedCategory)}
                      className="text-left p-5 border border-black/10 hover:border-black bg-[#FAFAFA] transition-colors cursor-pointer"
                    >
                      <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                        SECTOR PROGRAM
                      </p>
                      <h3 className="mt-2 text-base font-bold text-black" style={headingStyle}>
                        {sector.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-neutral-600 line-clamp-3">{sector.summary}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-black">
                        Explore <ArrowRight className="w-3 h-3" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        // 6. TEXT & IMAGE / BRAND STORY / CUSTOM UNIFORM PROMO / CUSTOM CONTENT
        if (type === 'custom-uniform-promo') {
          return (
            <section
              key={section.id}
              style={{
                backgroundColor: section.backgroundColor || '#0A0A0A',
                color: section.textColor || '#FFFFFF',
                paddingTop: typeof section.paddingY === 'number' ? `${section.paddingY}px` : '56px',
                paddingBottom: typeof section.paddingY === 'number' ? `${section.paddingY}px` : '56px',
              }}
              className="border-b border-black/10"
              {...animAttr}
            >
              <div className={`${containerClass} flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6`}>
                <div className="max-w-2xl">
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-70" style={bodyStyle}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 text-2xl sm:text-4xl tracking-tight" style={headingStyle}>
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-3 text-sm sm:text-base opacity-80" style={bodyStyle}>
                      {section.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => !isPreview && onNavigate('custom-uniforms')}
                  className="px-7 py-4 bg-white text-black text-xs font-bold uppercase tracking-[0.16em] inline-flex items-center gap-2 hover:bg-neutral-200 transition-colors shrink-0 cursor-pointer"
                >
                  {section.ctaLabel || 'Design Custom Uniform'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>
          );
        }

        if (type === 'text-and-image' || type === 'brand-story') {
          const heroImg = section.customImages?.[0]?.imageUrl;
          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-white"
              {...animAttr}
            >
              <div className={`${containerClass} grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center`}>
                <div className="lg:col-span-6 space-y-4">
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="text-2xl sm:text-4xl tracking-tight leading-tight" style={headingStyle}>
                    {section.title}
                  </h2>
                  {section.subtitle && (
                    <p className="text-sm sm:text-base opacity-80 leading-relaxed" style={bodyStyle}>
                      {section.subtitle}
                    </p>
                  )}
                  {section.bodyContent && (
                    <p className="text-sm opacity-75 leading-relaxed whitespace-pre-line" style={bodyStyle}>
                      {section.bodyContent}
                    </p>
                  )}
                  {section.ctaLabel && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleCtaClick(section)}
                        className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer"
                      >
                        {section.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="lg:col-span-6">
                  <div className="aspect-[4/3] w-full border border-black/10 bg-[#FAFAFA] overflow-hidden">
                    {heroImg ? (
                      <img
                        src={heroImg}
                        alt={section.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <GarmentVisual
                        silhouette={publishedProducts[0]?.silhouette || 'formal-blazer'}
                        colorHex={publishedProducts[0]?.colors?.[0]?.hex || '#161616'}
                        imageUrl={publishedProducts[0]?.images?.[0]}
                        alt={section.title}
                        className="w-full h-full"
                      />
                    )}
                  </div>
                </div>
              </div>
            </section>
          );
        }

        if (type === 'testimonials') {
          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-[#FAFAFA]"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8">
                    {section.kicker && (
                      <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                        {section.kicker}
                      </p>
                    )}
                    <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                      {section.title}
                    </h2>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {TESTIMONIALS.slice(0, 3).map((t) => (
                    <div key={t.id} className="p-6 bg-white border border-black/10 space-y-4">
                      <Quote className="w-5 h-5 text-neutral-400" />
                      <p className="text-sm leading-relaxed text-neutral-700">{t.quote}</p>
                      <div className="pt-2 border-t border-black/5">
                        <p className="text-xs font-bold text-black">{t.author}</p>
                        <p className="text-[11px] text-neutral-500">
                          {t.role} · {t.organization}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (type === 'brand-editorial') {
          const pillars = [
            { icon: Scissors, title: 'In-House Pattern Engineering', desc: 'Precision grading across XS–4XL.' },
            { icon: Layers, title: 'Mill-Verified Fabrics', desc: 'Repeat-order consistent dye lots.' },
            { icon: Ruler, title: 'Archived Size Matrices', desc: 'Seamless seasonal team replenishments.' },
            { icon: ShieldCheck, title: 'Custom Logo Embroidery', desc: 'Computerised stitching & woven trims.' },
          ];
          return (
            <section
              key={section.id}
              style={sectionStyle}
              className="py-12 sm:py-16 border-b border-black/10 bg-white"
              {...animAttr}
            >
              <div className={containerClass}>
                {section.showHeader !== false && (
                  <div className="mb-8">
                    {section.kicker && (
                      <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                        {section.kicker}
                      </p>
                    )}
                    <h2 className="mt-1.5 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                      {section.title}
                    </h2>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {pillars.map((p) => {
                    const Icon = p.icon;
                    return (
                      <div key={p.title} className="p-5 border border-black/10 bg-[#FAFAFA] space-y-2.5">
                        <Icon className="w-5 h-5 text-black" />
                        <h3 className="text-sm font-bold">{p.title}</h3>
                        <p className="text-xs text-neutral-600">{p.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        }

        // DEFAULT / CUSTOM-CONTENT BLOCK
        return (
          <section
            key={section.id}
            style={sectionStyle}
            className="py-12 sm:py-16 border-b border-black/10 bg-white"
            {...animAttr}
          >
            <div className={`${containerClass} ${section.layout === 'centered' ? 'text-center' : ''}`}>
              {section.kicker && (
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] opacity-65" style={bodyStyle}>
                  {section.kicker}
                </p>
              )}
              {section.title && (
                <h2 className="mt-2 text-2xl sm:text-3xl tracking-tight" style={headingStyle}>
                  {section.title}
                </h2>
              )}
              {section.subtitle && (
                <p
                  className={`mt-3 text-sm sm:text-base opacity-80 max-w-2xl ${
                    section.layout === 'centered' ? 'mx-auto' : ''
                  }`}
                  style={bodyStyle}
                >
                  {section.subtitle}
                </p>
              )}
              {section.bodyContent && (
                <p
                  className={`mt-4 text-sm opacity-75 leading-relaxed max-w-3xl whitespace-pre-line ${
                    section.layout === 'centered' ? 'mx-auto' : ''
                  }`}
                  style={bodyStyle}
                >
                  {section.bodyContent}
                </p>
              )}
              {section.ctaLabel && (
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => handleCtaClick(section)}
                    className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 cursor-pointer hover:opacity-90"
                  >
                    {section.ctaLabel}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </>
  );
};
