import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import {
  Category,
  FeaturedProductsConfig,
  PageRoute,
  Product,
  ThemeProductCardConfig,
} from '../types';
import { ProductCard } from './ProductCard';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { normalizeFeaturedProductsConfig } from '../config/storefrontStudio';
import { resolveProductImagePresentation } from '../lib/productImageStudio';

type CollectionTab = 'trending' | 'featured' | 'new-arrivals' | 'best-sellers' | 'all';

interface FeaturedProductsSectionProps {
  config?: FeaturedProductsConfig | null;
  products: Product[];
  categories: Category[];
  currencySymbol?: string;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
  sectionKickerOverride?: string;
  sectionTitleOverride?: string;
  sectionSubtitleOverride?: string;
  themeCardOverride?: Partial<ThemeProductCardConfig>;
  /** Optional simulated viewport for Admin Studio previews */
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

function getGridClasses(
  desktopCols: 2 | 3 | 4 | 5,
  mobileCols: 1 | 2,
  spacing: 'tight' | 'normal' | 'spacious',
  previewViewport?: 'desktop' | 'tablet' | 'mobile'
): string {
  const gapClass =
    spacing === 'tight'
      ? 'gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-7'
      : spacing === 'spacious'
        ? 'gap-x-6 gap-y-12 sm:gap-x-8 sm:gap-y-14'
        : 'gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-11';

  if (previewViewport === 'mobile') {
    return `grid ${mobileCols === 1 ? 'grid-cols-1' : 'grid-cols-2'} ${gapClass}`;
  }
  if (previewViewport === 'tablet') {
    const tabletCols = Math.min(desktopCols, 3);
    const tClass =
      tabletCols === 2 ? 'grid-cols-2' : 'grid-cols-3';
    return `grid ${tClass} ${gapClass}`;
  }
  if (previewViewport === 'desktop') {
    const dClass =
      desktopCols === 2
        ? 'grid-cols-2'
        : desktopCols === 3
          ? 'grid-cols-3'
          : desktopCols === 5
            ? 'grid-cols-5'
            : 'grid-cols-4';
    return `grid ${dClass} ${gapClass}`;
  }

  const mClass = mobileCols === 1 ? 'grid-cols-1' : 'grid-cols-2';
  const dClass =
    desktopCols === 2
      ? 'lg:grid-cols-2'
      : desktopCols === 3
        ? 'lg:grid-cols-3'
        : desktopCols === 5
          ? 'lg:grid-cols-5'
          : 'lg:grid-cols-4';

  return `grid ${mClass} md:grid-cols-3 ${dClass} ${gapClass}`;
}

export const FeaturedProductsSection: React.FC<FeaturedProductsSectionProps> = ({
  config,
  products,
  categories,
  currencySymbol = '₹',
  wishlistIds = [],
  onToggleWishlist,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  onNavigate,
  sectionKickerOverride,
  sectionTitleOverride,
  sectionSubtitleOverride,
  themeCardOverride,
  previewViewport,
}) => {
  const normalized = useMemo(() => normalizeFeaturedProductsConfig(config), [config]);
  const [activeTab, setActiveTab] = useState<CollectionTab>('trending');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');
  const carouselRef = useRef<HTMLDivElement>(null);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  const hasCuratedItems = normalized.items.length > 0;

  const filterCategories = useMemo(() => {
    const allowed = normalized.selectedFilterCategorySlugs || [];
    if (allowed.length === 0) return visibleCategories;
    return visibleCategories.filter((c) => allowed.includes(c.slug));
  }, [visibleCategories, normalized.selectedFilterCategorySlugs]);

  const curatedProducts = useMemo(() => {
    if (!hasCuratedItems) return [];
    const byId = new Map(publishedProducts.map((p) => [p.id, p]));
    let list = normalized.items
      .filter((entry) => entry.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((entry) => byId.get(entry.productId))
      .filter((p): p is Product => Boolean(p));

    if (selectedCategorySlug !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategorySlug);
    }
    return list.slice(0, normalized.maxDisplay);
  }, [
    hasCuratedItems,
    normalized.items,
    normalized.maxDisplay,
    publishedProducts,
    selectedCategorySlug,
  ]);

  const fallbackProducts = useMemo(() => {
    if (hasCuratedItems) return curatedProducts;
    let list = publishedProducts;

    if (selectedCategorySlug !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategorySlug);
    }

    if (activeTab === 'featured') {
      const featured = list.filter((p) => p.featured);
      return (featured.length > 0 ? featured : list).slice(0, normalized.maxDisplay);
    }
    if (activeTab === 'trending') {
      const tagged = list.filter(
        (p) => p.featured || (p.tag && /trend|popular|signature|flagship/i.test(p.tag))
      );
      return (tagged.length > 0 ? tagged : list).slice(0, normalized.maxDisplay);
    }
    if (activeTab === 'new-arrivals') {
      return [...list]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, normalized.maxDisplay);
    }
    if (activeTab === 'best-sellers') {
      return [...list]
        .sort((a, b) => {
          const aScore = (a.featured ? 10 : 0) + (a.stock > 0 ? 5 : 0);
          const bScore = (b.featured ? 10 : 0) + (b.stock > 0 ? 5 : 0);
          return bScore - aScore;
        })
        .slice(0, normalized.maxDisplay);
    }
    return list.slice(0, normalized.maxDisplay);
  }, [
    hasCuratedItems,
    curatedProducts,
    publishedProducts,
    selectedCategorySlug,
    activeTab,
    normalized.maxDisplay,
  ]);

  const displayedProducts = hasCuratedItems ? curatedProducts : fallbackProducts;

  if (!normalized.visible) return null;

  const kicker = sectionKickerOverride || normalized.kicker;
  const title = sectionTitleOverride || normalized.title;
  const subtitle = sectionSubtitleOverride ?? normalized.subtitle;

  const scrollCarousel = (dir: 'prev' | 'next') => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir === 'next' ? step : -step, behavior: 'smooth' });
  };

  const gridClass = getGridClasses(
    normalized.cardOptions.desktopColumns,
    normalized.cardOptions.mobileColumns,
    normalized.cardOptions.cardSpacing,
    previewViewport
  );

  const isMobilePreview = previewViewport === 'mobile';
  const heroItem = displayedProducts[0];
  const supportingItems = displayedProducts.slice(1, 5);

  return (
    <section
      data-cs-reveal="true"
      aria-label={title || 'Featured Products'}
      className="py-14 sm:py-20 bg-white border-b border-[#EFEFEF]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Section Heading Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7 sm:mb-9">
          <div className="max-w-2xl">
            {kicker && (
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                {kicker}
              </p>
            )}
            {title && (
              <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            {normalized.layout === 'carousel' && displayedProducts.length > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollCarousel('prev')}
                  aria-label="Scroll featured products left"
                  className="w-10 h-10 border border-[#DCDCDC] hover:border-black inline-flex items-center justify-center text-black transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel('next')}
                  aria-label="Scroll featured products right"
                  className="w-10 h-10 border border-[#DCDCDC] hover:border-black inline-flex items-center justify-center text-black transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Show interactive collection tabs when enabled & not locked to a manual curated list */}
            {!hasCuratedItems && normalized.showCollectionTabs && (
              <div className="flex items-center gap-1 border border-[#E5E5E5] p-1 overflow-x-auto cs-scrollbar-hide max-w-full">
                {(
                  [
                    { id: 'trending', label: 'Trending' },
                    { id: 'featured', label: 'Featured' },
                    { id: 'new-arrivals', label: 'New Arrivals' },
                    { id: 'best-sellers', label: 'Best Sellers' },
                    { id: 'all', label: 'All' },
                  ] as { id: CollectionTab; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.12em] whitespace-nowrap transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-black text-white'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Category Filter Tabs (supports both curated and auto-populated collections) */}
        {normalized.showCategoryFilters && filterCategories.length > 0 && (
          <div
            role="tablist"
            aria-label="Filter products by category"
            className="flex items-center gap-4 sm:gap-6 pb-4 mb-7 border-b border-[#EFEFEF] overflow-x-auto cs-scrollbar-hide"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategorySlug === 'all'}
              onClick={() => setSelectedCategorySlug('all')}
              className={`text-xs whitespace-nowrap pb-1.5 transition-colors cursor-pointer ${
                selectedCategorySlug === 'all'
                  ? 'text-black font-semibold border-b-2 border-black'
                  : 'text-neutral-500 hover:text-black'
              }`}
            >
              All Products
            </button>
            {filterCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategorySlug === cat.slug}
                onClick={() => setSelectedCategorySlug(cat.slug)}
                className={`text-xs whitespace-nowrap pb-1.5 transition-colors cursor-pointer ${
                  selectedCategorySlug === cat.slug
                    ? 'text-black font-semibold border-b-2 border-black'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* Empty State */}
        {displayedProducts.length === 0 ? (
          <div className="py-12 border border-[#EFEFEF] bg-[#FAFAFA] text-center px-6 space-y-3">
            <p className="font-display text-lg font-medium text-black">
              {selectedCategorySlug !== 'all'
                ? 'No matching styles in this category tab.'
                : hasCuratedItems
                  ? 'No enabled published products in the featured list yet.'
                  : 'No published styles in this category yet.'}
            </p>
            <p className="text-xs text-neutral-500 max-w-md mx-auto">
              Switch tabs above or explore the complete catalog for all uniform categories.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {selectedCategorySlug !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategorySlug('all')}
                  className="px-5 py-2.5 border border-black text-black hover:bg-black hover:text-white text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                >
                  Show All Tabs
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('products')}
                className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
              >
                Browse Catalog
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* LAYOUT 1: PREMIUM PRODUCT GRID */}
            {normalized.layout === 'grid' && (
              <div className={gridClass}>
                {displayedProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={onSelectProduct}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                    currencySymbol={currencySymbol}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    staggerIndex={idx}
                    cardOptions={normalized.cardOptions}
                    themeCardOverride={themeCardOverride}
                  />
                ))}
              </div>
            )}

            {/* LAYOUT 2: HORIZONTAL PRODUCT CAROUSEL */}
            {normalized.layout === 'carousel' && (
              <div
                ref={carouselRef}
                className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory cs-scrollbar-hide pb-2"
              >
                {displayedProducts.map((product, idx) => (
                  <div
                    key={product.id}
                    className={`snap-start shrink-0 ${
                      isMobilePreview
                        ? 'w-[78%]'
                        : previewViewport === 'tablet'
                          ? 'w-[42%]'
                          : 'w-[76vw] sm:w-[44vw] md:w-[31vw] lg:w-[23.5%]'
                    }`}
                  >
                    <ProductCard
                      product={product}
                      onSelect={onSelectProduct}
                      onQuickView={onQuickView}
                      onQuickAdd={onQuickAdd}
                      currencySymbol={currencySymbol}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      staggerIndex={idx}
                      cardOptions={normalized.cardOptions}
                      themeCardOverride={themeCardOverride}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* LAYOUT 3: EDITORIAL FEATURED COLLECTION */}
            {normalized.layout === 'editorial' && (
              <div
                className={`grid gap-6 sm:gap-8 ${
                  isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'
                }`}
              >
                {displayedProducts.map((product, idx) => {
                  const isWide = !isMobilePreview && (idx === 0 || idx === 3);
                  return (
                    <div
                      key={product.id}
                      className={
                        isMobilePreview
                          ? 'col-span-1'
                          : isWide
                            ? 'md:col-span-6'
                            : 'md:col-span-3'
                      }
                    >
                      <ProductCard
                        product={product}
                        onSelect={onSelectProduct}
                        onQuickView={onQuickView}
                        onQuickAdd={onQuickAdd}
                        currencySymbol={currencySymbol}
                        isWishlisted={wishlistIds.includes(product.id)}
                        onToggleWishlist={onToggleWishlist}
                        staggerIndex={idx}
                        cardOptions={{
                          ...normalized.cardOptions,
                          imageAspectRatio: isWide ? '4/3' : normalized.cardOptions.imageAspectRatio,
                        }}
                        themeCardOverride={themeCardOverride}
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {/* LAYOUT 4: LARGE FEATURE + SUPPORTING PRODUCTS */}
            {normalized.layout === 'hero-feature' && heroItem && (
              <div
                className={`grid gap-6 sm:gap-8 ${
                  isMobilePreview ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'
                }`}
              >
                {/* Flagship Hero Product */}
                <article
                  className={`${
                    isMobilePreview ? '' : 'lg:col-span-6'
                  } border border-[#E5E5E5] bg-[#FAFAFA] flex flex-col justify-between overflow-hidden`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(heroItem)}
                    className="relative aspect-[4/3] w-full bg-[#F2F2F2] overflow-hidden cursor-pointer group block"
                  >
                    {(() => {
                      const heroPres = resolveProductImagePresentation(heroItem, 0);
                      return (
                        <div className="w-full h-full transition-transform duration-700 group-hover:scale-[1.03]">
                          <GarmentVisual
                            silhouette={heroItem.silhouette}
                            colorHex={heroItem.colors[0]?.hex}
                            imageUrl={heroPres.url || heroItem.images?.[0] || heroItem.imageUrl}
                            alt={heroItem.name}
                            objectFit={heroPres.objectFit}
                            objectPosition={heroPres.desktopObjectPosition}
                            mobileObjectPosition={heroPres.mobileObjectPosition}
                            backgroundColor={heroPres.backgroundColor}
                            imageScale={heroPres.scale}
                            transformOrigin={heroPres.transformOrigin}
                            imageFilterCss={heroPres.filterCss}
                            imageTransformCss={heroPres.fallbackTransformCss}
                          />
                        </div>
                      );
                    })()}
                    {normalized.cardOptions.showBadges && (heroItem.tag || heroItem.featured) && (
                      <span className="absolute top-4 left-4 px-2.5 py-1 bg-black text-white text-[10px] font-mono uppercase tracking-[0.16em]">
                        {heroItem.tag || 'Spotlight'}
                      </span>
                    )}
                  </button>

                  <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-5">
                    <div>
                      {(normalized.cardOptions.showCategory || normalized.cardOptions.showSku) && (
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                          {[
                            normalized.cardOptions.showCategory ? heroItem.categoryName : null,
                            normalized.cardOptions.showSku ? heroItem.sku : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-black leading-tight">
                        {heroItem.name}
                      </h3>
                      <p className="mt-2.5 text-xs sm:text-sm text-neutral-600 leading-relaxed line-clamp-3">
                        {heroItem.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-4">
                      {normalized.cardOptions.showPrice && (
                        <div className="flex items-baseline gap-2.5 font-mono tabular-nums">
                          <span className="text-xl font-semibold text-black">
                            {formatINR(heroItem.price, currencySymbol)}
                          </span>
                          {normalized.cardOptions.showSalePrice &&
                            heroItem.compareAtPrice &&
                            heroItem.compareAtPrice > heroItem.price && (
                              <span className="text-sm text-neutral-400 line-through">
                                {formatINR(heroItem.compareAtPrice, currencySymbol)}
                              </span>
                            )}
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(heroItem)}
                          className="px-4 py-2.5 border border-black text-black hover:bg-black hover:text-white text-[11px] font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer"
                        >
                          View Style
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAdd(heroItem)}
                          className="px-4 py-2.5 bg-black text-white hover:bg-neutral-800 text-[11px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Add to Bag</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>

                {/* Supporting Product Grid */}
                <div
                  className={`${
                    isMobilePreview ? '' : 'lg:col-span-6'
                  } grid grid-cols-2 gap-4 sm:gap-6 content-start`}
                >
                  {supportingItems.map((product, idx) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onSelect={onSelectProduct}
                      onQuickView={onQuickView}
                      onQuickAdd={onQuickAdd}
                      currencySymbol={currencySymbol}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={onToggleWishlist}
                      staggerIndex={idx + 1}
                      cardOptions={normalized.cardOptions}
                      themeCardOverride={themeCardOverride}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* LAYOUT 5: MINIMAL PRODUCT SHOWCASE */}
            {normalized.layout === 'minimal' && (
              <div className={gridClass}>
                {displayedProducts.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={onSelectProduct}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                    currencySymbol={currencySymbol}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    staggerIndex={idx}
                    cardOptions={normalized.cardOptions}
                    themeCardOverride={themeCardOverride}
                    minimal
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* Footer CTA */}
        <div className="mt-10 sm:mt-12 text-center">
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="px-8 py-3.5 border border-black text-black hover:bg-black hover:text-white text-xs font-semibold uppercase tracking-[0.16em] transition-colors inline-flex items-center gap-2.5 cursor-pointer"
          >
            <span>View Complete Catalog ({publishedProducts.length})</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
