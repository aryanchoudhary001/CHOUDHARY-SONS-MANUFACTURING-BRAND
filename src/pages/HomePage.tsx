import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Quote,
  Ruler,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import {
  BlogPost,
  BrandSettings,
  Category,
  HeroBanner,
  HomepageSectionConfig,
  HorizontalPromoBannerConfig,
  PageRoute,
  Product,
  SmallPromoCardItem,
} from '../types';
import { ProductCard } from '../components/ProductCard';
import { FeaturedProductsSection } from '../components/FeaturedProductsSection';
import { GarmentVisual } from '../components/GarmentVisual';
import { HeroBannerCarousel } from '../components/HeroBannerShowcase';
import { PageCustomSectionsRenderer } from '../components/PageCustomSectionsRenderer';
import {
  getBannerDisplayTitle,
  isValidBannerUrl,
  normalizeCarouselSettings,
  VALID_INTERNAL_ROUTE_SET,
} from '../lib/bannerUtils';
import {
  getPublishedHomepageLayout,
  normalizeFeaturedProductsConfig,
  normalizeHomepageLayoutConfig,
} from '../config/storefrontStudio';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { TESTIMONIALS } from '../data/mockData';
import { INITIAL_BLOG_POSTS } from '../data/journalData';
import { OFFICIAL_MONOGRAM_DARK_URL } from '../config/brandIdentity';
import type { HomepageLayoutConfig } from '../types';

interface HomePageProps {
  products: Product[];
  categories: Category[];
  banners: HeroBanner[];
  blogPosts?: BlogPost[];
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
  onShopAll?: (route?: PageRoute) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onSelectBlogPost?: (slug: string) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  layoutOverride?: HomepageLayoutConfig;
  isPreview?: boolean;
}

interface CampaignSlideCard {
  id: string;
  kicker: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl?: string;
  silhouette: Category['silhouette'];
  swatchHex?: string;
  theme: 'dark' | 'light';
  onAction: () => void;
}

const DEFAULT_HERO_FALLBACK: HeroBanner = {
  id: 'default-hero',
  kicker: 'CHOUDHARY & SONS · DIRECT UNIFORM MANUFACTURER',
  headline: 'Uniforms That Define Your Identity.',
  subheadline:
    'Precision-tailored corporate suiting, industrial workwear, hospitality ensembles, and institutional apparel — engineered in-house for enduring comfort and brand consistency.',
  primaryCtaLabel: 'Explore Collections',
  primaryCtaRoute: 'products',
  secondaryCtaLabel: 'Request a Bulk Quote',
  secondaryCtaRoute: 'bulk-orders',
  theme: 'dark',
  active: true,
  sortOrder: 1,
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getResponsiveCategoryCols(width: number): number {
  if (width >= 1280) return 6;
  if (width >= 1024) return 5;
  if (width >= 768) return 4;
  if (width >= 640) return 3;
  return 2;
}

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  banners,
  blogPosts,
  brandSettings,
  onNavigate,
  onShopAll,
  onSelectCategory,
  onSelectProduct,
  onSelectBlogPost,
  onQuickView,
  onQuickAdd,
  wishlistIds = [],
  onToggleWishlist,
  layoutOverride,
  isPreview = false,
}) => {
  const themeCtx = useOptionalThemeAnimation();
  const homepageLayout = useMemo(
    () =>
      layoutOverride
        ? normalizeHomepageLayoutConfig(layoutOverride)
        : getPublishedHomepageLayout(brandSettings.homepageLayout),
    [layoutOverride, brandSettings.homepageLayout]
  );
  const featuredConfig = useMemo(
    () => normalizeFeaturedProductsConfig(brandSettings.featuredProducts),
    [brandSettings.featuredProducts]
  );

  const activeBanners = useMemo(() => {
    const filtered = banners
      .filter((b) => {
        if (!isPreview && !b.active) return false;
        const targets = b.bannerConfig?.pageTargets;
        if (Array.isArray(targets) && targets.length > 0 && !targets.includes('home')) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return filtered.length > 0 ? filtered : [DEFAULT_HERO_FALLBACK];
  }, [banners, isPreview]);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  // Responsive viewport width for progressive category display
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [categoriesAutoRevealed, setCategoriesAutoRevealed] = useState(false);
  const categoryUserToggledRef = useRef(false);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const catSettings = homepageLayout.categorySettings!;
  const colsPerRow = getResponsiveCategoryCols(viewportWidth);
  const initialCategoryLimit = Math.max(2, colsPerRow * (catSettings.initialRows || 3));

  const categorySectionConfig = homepageLayout.sections.find((s) => s.id === 'shop-by-category');
  const selectedCatSlugs = categorySectionConfig?.selectedCategorySlugs || [];
  const homepageCategories = useMemo(() => {
    return selectedCatSlugs.length > 0
      ? visibleCategories.filter((c) => selectedCatSlugs.includes(c.slug))
      : visibleCategories;
  }, [visibleCategories, selectedCatSlugs]);

  const totalCategoryTiles = homepageCategories.length + (catSettings.showBespokeTile ? 1 : 0);
  const hasOverflowCategories =
    catSettings.progressiveRevealEnabled && totalCategoryTiles > initialCategoryLimit;

  // Progressive natural reveal once after initial render if reduced-motion is off & user hasn't manually toggled
  useEffect(() => {
    if (
      !hasOverflowCategories ||
      categoriesExpanded ||
      categoriesAutoRevealed ||
      categoryUserToggledRef.current ||
      prefersReducedMotion()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!categoryUserToggledRef.current) {
        setCategoriesAutoRevealed(true);
      }
    }, catSettings.revealDelayMs || 2200);
    return () => window.clearTimeout(timer);
  }, [
    hasOverflowCategories,
    categoriesExpanded,
    categoriesAutoRevealed,
    catSettings.revealDelayMs,
  ]);

  // Campaign carousel state (optional legacy lookbook)
  const campaignTrackRef = useRef<HTMLDivElement>(null);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [campaignImgFailed, setCampaignImgFailed] = useState<Record<string, boolean>>({});

  const campaignCards: CampaignSlideCard[] = useMemo(() => {
    const cards: CampaignSlideCard[] = activeBanners.map((ban, idx) => ({
      id: `ban-${ban.id}`,
      kicker: ban.kicker || `Campaign 0${idx + 1}`,
      title: getBannerDisplayTitle(ban),
      subtitle: ban.subheadline,
      ctaLabel: ban.primaryCtaLabel || 'Explore Collection',
      imageUrl: ban.imageUrl,
      silhouette:
        idx === 0 ? 'formal-blazer' : idx === 1 ? 'industrial-coverall' : 'hospitality-vest',
      swatchHex: ban.theme === 'dark' ? '#141414' : '#2E2E2E',
      theme: ban.theme,
      onAction: () => onNavigate((ban.primaryCtaRoute as PageRoute) || 'products'),
    }));

    if (cards.length < 3) {
      const existingTitles = new Set(cards.map((c) => c.title.toLowerCase()));
      for (const cat of visibleCategories) {
        if (cards.length >= 4) break;
        if (existingTitles.has(cat.name.toLowerCase())) continue;
        cards.push({
          id: `cat-${cat.id}`,
          kicker: cat.moqNote || 'Signature Division',
          title: cat.name,
          subtitle: cat.shortDesc || cat.fabricFocus,
          ctaLabel: 'Shop Category',
          imageUrl: cat.imageUrl,
          silhouette: cat.silhouette,
          swatchHex: cat.swatchHex,
          theme: 'dark',
          onAction: () => onSelectCategory(cat.slug),
        });
      }
    }
    return cards;
  }, [activeBanners, visibleCategories, onNavigate, onSelectCategory]);

  const motionDisabled = themeCtx ? !themeCtx.activeThemeStudio.motion.enabled : false;

  useEffect(() => {
    if (campaignCards.length <= 1 || campaignPaused || motionDisabled || prefersReducedMotion()) {
      return;
    }
    const timer = window.setInterval(() => {
      const el = campaignTrackRef.current;
      if (!el) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 16) return;
      const step = Math.max(300, Math.round(el.clientWidth * 0.36));
      if (el.scrollLeft + step >= maxScroll - 12) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    }, 5200);
    return () => window.clearInterval(timer);
  }, [campaignCards.length, campaignPaused, motionDisabled]);

  const scrollCampaign = (dir: 'prev' | 'next') => {
    const el = campaignTrackRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.65));
    if (dir === 'prev' && el.scrollLeft <= 10) {
      el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
    } else if (dir === 'next' && el.scrollLeft + el.clientWidth >= el.scrollWidth - 10) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: dir === 'next' ? step : -step, behavior: 'smooth' });
    }
  };

  const fallbackHeroProduct = publishedProducts.find((p) => p.images && p.images.length > 0);

  const mergedCarouselSettings = useMemo(() => {
    const base = normalizeCarouselSettings(brandSettings.bannerCarousel);
    const studioTransition = themeCtx?.activeThemeStudio.motion.bannerTransition;
    if (!studioTransition) return base;
    return {
      ...base,
      transitionStyle: brandSettings.bannerCarousel?.transitionStyle || studioTransition,
    };
  }, [brandSettings.bannerCarousel, themeCtx?.activeThemeStudio.motion.bannerTransition]);

  const navigateTarget = (
    linkType: 'route' | 'category' | 'external',
    target: string
  ) => {
    const clean = (target || '').trim();
    if (!clean) return;
    if (linkType === 'category') {
      onSelectCategory(clean);
      return;
    }
    if (linkType === 'route') {
      const route = VALID_INTERNAL_ROUTE_SET.has(clean) ? (clean as PageRoute) : 'products';
      if (route === 'products') {
        onShopAll ? onShopAll('products') : onNavigate('products');
      } else {
        onNavigate(route);
      }
    }
  };

  const renderHorizontalBanner = (
    sectionKey: string,
    cfg: HorizontalPromoBannerConfig,
    sectionMeta: HomepageSectionConfig,
    isSecondary = false
  ) => {
    const kicker = cfg.kicker || sectionMeta.kicker;
    const title = cfg.title || sectionMeta.title;
    const subtitle = cfg.subtitle || sectionMeta.subtitle;
    const hasBgImage = Boolean(cfg.imageUrl && cfg.imageUrl.trim());
    const isDarkTheme = cfg.theme === 'black' || cfg.theme === 'charcoal' || hasBgImage;

    const surfaceStyle: React.CSSProperties =
      cfg.theme === 'black'
        ? { backgroundColor: '#0C0C0C', color: '#FFFFFF' }
        : cfg.theme === 'charcoal'
          ? { backgroundColor: '#1F2024', color: '#FFFFFF' }
          : cfg.theme === 'neutral'
            ? { backgroundColor: '#F3F2EE', color: '#0A0A0A' }
            : { backgroundColor: '#FFFFFF', color: '#0A0A0A' };

    const activeMinHeight =
      viewportWidth < 640 ? cfg.mobileHeightPx || 180 : cfg.heightPx || 210;

    const isExternal =
      cfg.buttonLinkType === 'external' && isValidBannerUrl(cfg.buttonTarget);
    const isCentered = cfg.styleVariant === 'centered-strip';
    const isEditorialBar = cfg.styleVariant === 'editorial-bar';

    const buttonClasses = isDarkTheme
      ? 'bg-white text-black hover:bg-neutral-200 border border-white'
      : 'bg-black text-white hover:bg-neutral-800 border border-black';

    const handleContainerClick = () => {
      if (!cfg.clickableBanner || isExternal) return;
      navigateTarget(cfg.buttonLinkType, cfg.buttonTarget);
    };

    return (
      <section
        key={sectionKey}
        data-cs-reveal="true"
        aria-label={title}
        className={`relative w-full overflow-hidden border-b ${
          cfg.theme === 'light' || cfg.theme === 'neutral'
            ? 'border-[#E5E5E5]'
            : 'border-white/10'
        } ${cfg.clickableBanner && !isExternal ? 'cursor-pointer group' : ''}`}
        style={{
          ...surfaceStyle,
          minHeight: `${activeMinHeight}px`,
        }}
        onClick={cfg.clickableBanner && !isExternal ? handleContainerClick : undefined}
      >
        {hasBgImage && (
          <>
            <img
              src={cfg.imageUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover object-center ${
                cfg.clickableBanner ? 'transition-transform duration-700 group-hover:scale-[1.02]' : ''
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: `rgba(0, 0, 0, ${Math.max(0.15, (cfg.overlayOpacity ?? 45) / 100)})`,
              }}
              aria-hidden="true"
            />
          </>
        )}

        {!hasBgImage && isSecondary && (
          <div
            className={`absolute inset-x-0 top-0 h-[2px] ${
              isDarkTheme ? 'bg-white/25' : 'bg-black/80'
            }`}
            aria-hidden="true"
          />
        )}

        <div
          className={`relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-full flex ${
            isCentered
              ? 'flex-col items-center justify-center text-center py-8 sm:py-10 gap-4'
              : 'flex-col sm:flex-row sm:items-center justify-between py-7 sm:py-9 gap-5 sm:gap-8'
          }`}
          style={{ minHeight: `${activeMinHeight}px` }}
        >
          <div
            className={`${isCentered ? 'max-w-2xl mx-auto' : 'max-w-2xl'} ${
              isEditorialBar && !isCentered
                ? `pl-4 border-l-2 ${isDarkTheme ? 'border-white/50' : 'border-black'}`
                : ''
            }`}
          >
            {kicker && (
              <p
                className={`text-[10px] font-mono uppercase tracking-[0.2em] ${
                  isDarkTheme ? 'text-neutral-300' : 'text-neutral-500'
                }`}
              >
                {kicker}
              </p>
            )}
            {title && (
              <h2 className="mt-1.5 font-display text-xl sm:text-3xl font-semibold tracking-[-0.02em] leading-tight text-balance">
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                className={`mt-1.5 text-xs sm:text-sm leading-relaxed ${
                  isDarkTheme ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                {subtitle}
              </p>
            )}
          </div>

          {cfg.buttonLabel.trim() && (
            <div className={isCentered ? 'pt-1' : 'shrink-0'}>
              {isExternal ? (
                <a
                  href={cfg.buttonTarget.trim()}
                  target={/^https?:\/\//i.test(cfg.buttonTarget.trim()) ? '_blank' : undefined}
                  rel={
                    /^https?:\/\//i.test(cfg.buttonTarget.trim())
                      ? 'noopener noreferrer'
                      : undefined
                  }
                  onClick={(e) => e.stopPropagation()}
                  className={`px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${buttonClasses}`}
                >
                  <span>{cfg.buttonLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateTarget(cfg.buttonLinkType, cfg.buttonTarget);
                  }}
                  className={`px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${buttonClasses}`}
                >
                  <span>{cfg.buttonLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    );
  };

  const renderSection = (section: HomepageSectionConfig) => {
    if (!section.visible) return null;

    switch (section.id) {
      case 'hero-banner': {
        const specificBanners =
          section.bannerIds && section.bannerIds.length > 0
            ? section.bannerIds
                .map((id) => banners.find((b) => b.id === id && (isPreview || b.active)))
                .filter((b): b is HeroBanner => Boolean(b))
            : [];
        const slidePool = specificBanners.length > 0 ? specificBanners : activeBanners;
        return (
          <HeroBannerCarousel
            key={section.id}
            banners={slidePool}
            carouselSettings={{
              ...mergedCarouselSettings,
              ...(section.carouselSettings || {}),
            }}
            onNavigate={onNavigate}
            onSelectCategory={onSelectCategory}
            onSelectProductById={(pid) => {
              const found = products.find((p) => p.id === pid || p.productId === pid);
              if (found) onSelectProduct(found);
              else onNavigate('products');
            }}
            products={products}
            fallbackProduct={fallbackHeroProduct}
          />
        );
      }

      case 'custom-uniform-banner':
        return renderHorizontalBanner(
          section.id,
          homepageLayout.customUniformBanner!,
          section,
          false
        );

      case 'shop-by-category': {
        const showAllCategoriesNow =
          !hasOverflowCategories || categoriesExpanded || categoriesAutoRevealed;
        const maxCategoryCardsBeforeBespoke = showAllCategoriesNow
          ? homepageCategories.length
          : Math.max(
              1,
              initialCategoryLimit - (catSettings.showBespokeTile ? 1 : 0)
            );
        const displayedCategories = homepageCategories.slice(0, maxCategoryCardsBeforeBespoke);
        const hiddenCount = Math.max(0, homepageCategories.length - displayedCategories.length);

        const aspectClass =
          catSettings.cardStyle === 'editorial-4x5'
            ? 'aspect-[4/5]'
            : catSettings.cardStyle === 'compact-row'
              ? 'aspect-[4/3]'
              : 'aspect-square';

        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            aria-label={section.title || 'Shop by Category'}
            className="py-8 sm:py-11 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
                <div className="min-w-0">
                  {section.kicker && (
                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-1 font-display text-lg sm:text-2xl font-semibold tracking-[-0.02em] text-black">
                    {section.title || 'Engineered for Every Profession'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('categories')}
                  className="text-[11px] font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 hover:opacity-70 transition-opacity inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>View All Categories</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div
                className={
                  section.layout === 'horizontal-strip'
                    ? 'flex gap-2.5 sm:gap-3 overflow-x-auto snap-x snap-mandatory cs-scrollbar-hide pb-1'
                    : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3 lg:gap-3.5 transition-all duration-500'
                }
              >
                {displayedCategories.map((cat) => {
                  const count = publishedProducts.filter(
                    (p) => p.categoryId === cat.id || p.categorySlug === cat.slug
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className={`group text-left flex flex-col bg-white border border-[#E6E6E6] hover:border-black transition-all duration-200 cursor-pointer overflow-hidden min-w-0 ${
                        section.layout === 'horizontal-strip'
                          ? 'snap-start shrink-0 w-36 sm:w-42'
                          : ''
                      }`}
                    >
                      <div className={`relative ${aspectClass} w-full bg-[#F4F4F4] overflow-hidden`}>
                        <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
                          <GarmentVisual
                            silhouette={cat.silhouette}
                            colorHex={cat.swatchHex}
                            imageUrl={cat.imageUrl}
                            alt={cat.name}
                          />
                        </div>
                      </div>
                      <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 border-t border-[#F0F0F0] flex flex-col gap-0.5 min-w-0">
                        <h3 className="font-display text-xs sm:text-[13px] font-semibold text-black leading-snug truncate group-hover:underline underline-offset-2">
                          {cat.name}
                        </h3>
                        {catSettings.showProductCount && (
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-neutral-500">
                            <span className="truncate tabular-nums">
                              {count} {count === 1 ? 'Style' : 'Styles'}
                            </span>
                            <ArrowRight className="w-3 h-3 text-neutral-400 group-hover:text-black group-hover:translate-x-0.5 transition-all shrink-0" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}

                {catSettings.showBespokeTile && (
                  <button
                    type="button"
                    onClick={() => onNavigate('custom-uniforms')}
                    className={`group text-left flex flex-col justify-between bg-[#0E0E0E] text-white p-3 sm:p-3.5 border border-[#0E0E0E] hover:bg-[#1A1A1A] transition-colors cursor-pointer min-w-0 ${
                      section.layout === 'horizontal-strip'
                        ? 'snap-start shrink-0 w-36 sm:w-44'
                        : ''
                    }`}
                  >
                    <div>
                      <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-neutral-400">
                        Custom Program
                      </p>
                      <h3 className="mt-1 font-display text-xs sm:text-[13px] font-semibold leading-snug text-white">
                        Bespoke Uniforms
                      </h3>
                      <p className="mt-1 text-[11px] text-neutral-400 leading-snug line-clamp-2 hidden sm:block">
                        Custom dyeing, embroidery &amp; department sizing.
                      </p>
                    </div>
                    <span className="mt-2.5 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-white border-b border-white/50 pb-0.5 self-start group-hover:border-white">
                      <span>Explore</span>
                      <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </button>
                )}
              </div>

              {/* Progressive Category Show More / Less Control */}
              {hasOverflowCategories && (
                <div className="mt-5 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      categoryUserToggledRef.current = true;
                      if (showAllCategoriesNow) {
                        setCategoriesExpanded(false);
                        setCategoriesAutoRevealed(false);
                      } else {
                        setCategoriesExpanded(true);
                      }
                    }}
                    className="px-5 py-2 border border-[#D4D4D4] bg-white hover:border-black text-[11px] font-mono uppercase tracking-[0.14em] text-black inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {showAllCategoriesNow ? (
                      <>
                        <span>Show Fewer Categories</span>
                        <ChevronUp className="w-3.5 h-3.5" />
                      </>
                    ) : (
                      <>
                        <span>Show More Categories (+{hiddenCount})</span>
                        <ChevronDown className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </section>
        );
      }

      case 'shop-all-cta': {
        const ctaCfg = homepageLayout.shopAllCta!;
        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            aria-label={ctaCfg.buttonLabel}
            className="py-7 sm:py-9 bg-white border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-center sm:text-left">
                {section.kicker && (
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                    {section.kicker}
                  </p>
                )}
                {ctaCfg.helperText && (
                  <p className="mt-1 text-xs sm:text-sm text-neutral-600">
                    {ctaCfg.helperText}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = ctaCfg.buttonRoute || 'products';
                  if (onShopAll) onShopAll(target);
                  else onNavigate(target);
                }}
                className={`px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  ctaCfg.style === 'outline'
                    ? 'border border-black text-black bg-white hover:bg-black hover:text-white'
                    : 'bg-black text-white hover:bg-neutral-800 border border-black'
                }`}
              >
                <span>{ctaCfg.buttonLabel || 'EXPLORE ALL PRODUCTS'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        );
      }

      case 'campaign-banner-2':
        return renderHorizontalBanner(
          section.id,
          homepageLayout.campaignBanner2!,
          section,
          true
        );

      case 'promo-cards': {
        const promoCfg = homepageLayout.promoCards!;
        const enabledCards = promoCfg.items
          .filter((c) => c.enabled)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        if (enabledCards.length === 0) return null;

        const gridColsClass =
          promoCfg.layout === '2-col'
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

        const renderPromoCard = (card: SmallPromoCardItem) => {
          const isExternal =
            card.linkType === 'external' && isValidBannerUrl(card.linkTarget);
          const isOverlay = promoCfg.cardStyle === 'overlay';
          const isDark = card.theme === 'dark' || isOverlay;

          const cardThemeClass = isOverlay
            ? 'bg-[#121212] text-white border-[#222222]'
            : card.theme === 'dark'
              ? 'bg-[#111111] text-white border-[#111111]'
              : card.theme === 'neutral'
                ? 'bg-[#F5F4F0] text-black border-[#E4E2DC]'
                : 'bg-white text-black border-[#E5E5E5]';

          const handleCardNav = () => {
            if (isExternal) return;
            navigateTarget(card.linkType, card.linkTarget);
          };

          const inner = (
            <div
              className={`group relative h-full border ${
                promoCfg.cardStyle === 'bordered' ? 'border-black/25' : ''
              } ${cardThemeClass} hover:border-black transition-all overflow-hidden flex flex-col`}
            >
              {isOverlay ? (
                <div className="relative aspect-[16/10] w-full overflow-hidden">
                  {card.imageUrl ? (
                    <img
                      src={card.imageUrl}
                      alt={card.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full bg-neutral-900" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
                  <div className="absolute inset-0 p-4 sm:p-5 flex flex-col justify-end text-white">
                    {card.kicker && (
                      <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-neutral-300">
                        {card.kicker}
                      </p>
                    )}
                    <h3 className="mt-1 font-display text-sm sm:text-base font-semibold leading-snug">
                      {card.title}
                    </h3>
                    {card.description && (
                      <p className="mt-1 text-[11px] text-neutral-300 line-clamp-2">
                        {card.description}
                      </p>
                    )}
                    {card.ctaLabel && (
                      <span className="mt-2.5 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-white">
                        <span>{card.ctaLabel}</span>
                        <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {card.imageUrl && (
                    <div className="aspect-[16/9] w-full bg-[#EFEFEF] overflow-hidden border-b border-black/10">
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                  )}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      {card.kicker && (
                        <p
                          className={`text-[9px] font-mono uppercase tracking-[0.18em] ${
                            isDark ? 'text-neutral-400' : 'text-neutral-500'
                          }`}
                        >
                          {card.kicker}
                        </p>
                      )}
                      <h3 className="mt-1 font-display text-sm sm:text-base font-semibold leading-snug">
                        {card.title}
                      </h3>
                      {card.description && (
                        <p
                          className={`mt-1.5 text-xs leading-relaxed line-clamp-2 ${
                            isDark ? 'text-neutral-300' : 'text-neutral-600'
                          }`}
                        >
                          {card.description}
                        </p>
                      )}
                    </div>
                    {card.ctaLabel && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] border-b pb-0.5 self-start transition-all ${
                          isDark
                            ? 'text-white border-white/50 group-hover:border-white'
                            : 'text-black border-black/40 group-hover:border-black'
                        }`}
                      >
                        <span>{card.ctaLabel}</span>
                        <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          );

          if (isExternal) {
            return (
              <a
                key={card.id}
                href={card.linkTarget.trim()}
                target={/^https?:\/\//i.test(card.linkTarget.trim()) ? '_blank' : undefined}
                rel={
                  /^https?:\/\//i.test(card.linkTarget.trim())
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="block h-full"
              >
                {inner}
              </a>
            );
          }

          return (
            <button
              key={card.id}
              type="button"
              onClick={handleCardNav}
              className="block w-full h-full text-left cursor-pointer"
            >
              {inner}
            </button>
          );
        };

        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            aria-label={section.title || 'Focused Uniform Programs'}
            className="py-8 sm:py-11 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              {(section.kicker || section.title) && (
                <div className="mb-5">
                  {section.kicker && (
                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  {section.title && (
                    <h2 className="mt-1 font-display text-lg sm:text-2xl font-semibold tracking-[-0.02em] text-black">
                      {section.title}
                    </h2>
                  )}
                </div>
              )}

              <div className={`grid ${gridColsClass} gap-3.5 sm:gap-5`}>
                {enabledCards.map(renderPromoCard)}
              </div>
            </div>
          </section>
        );
      }

      case 'featured-products':
        return (
          <FeaturedProductsSection
            key={section.id}
            config={featuredConfig}
            products={products}
            categories={categories}
            currencySymbol={brandSettings.currencySymbol}
            wishlistIds={wishlistIds}
            onToggleWishlist={onToggleWishlist}
            onSelectProduct={onSelectProduct}
            onQuickView={onQuickView}
            onQuickAdd={onQuickAdd}
            onNavigate={onNavigate}
          />
        );

      case 'editorial-campaigns':
        if (campaignCards.length === 0) return null;
        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-12 sm:py-16 border-b border-[#EFEFEF] bg-white"
            onMouseEnter={() => setCampaignPaused(true)}
            onMouseLeave={() => setCampaignPaused(false)}
            onFocus={() => setCampaignPaused(true)}
            onBlur={() => setCampaignPaused(false)}
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 sm:mb-8">
                <div>
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-black text-balance">
                    {section.title || 'Featured Campaigns & Divisions'}
                  </h2>
                </div>

                {section.layout !== 'grid' && (
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => scrollCampaign('prev')}
                      aria-label="Scroll campaigns left"
                      className="w-10 h-10 border border-[#DCDCDC] hover:border-black inline-flex items-center justify-center text-black transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollCampaign('next')}
                      aria-label="Scroll campaigns right"
                      className="w-10 h-10 border border-[#DCDCDC] hover:border-black inline-flex items-center justify-center text-black transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div
                ref={campaignTrackRef}
                className={
                  section.layout === 'grid'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
                    : 'flex gap-5 overflow-x-auto snap-x snap-mandatory cs-scrollbar-hide pb-2'
                }
              >
                {campaignCards.map((card) => {
                  const showPhoto = Boolean(card.imageUrl) && !campaignImgFailed[card.id];
                  return (
                    <article
                      key={card.id}
                      onClick={card.onAction}
                      className={`group relative ${
                        section.layout === 'grid'
                          ? 'w-full'
                          : 'snap-start shrink-0 w-[84vw] sm:w-[46vw] lg:w-[calc(33.333%-14px)]'
                      } aspect-[4/5] bg-[#111111] overflow-hidden cursor-pointer border border-[#E5E5E5]`}
                    >
                      {showPhoto && card.imageUrl ? (
                        <img
                          src={card.imageUrl}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setCampaignImgFailed((prev) => ({ ...prev, [card.id]: true }))
                          }
                          className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-105">
                          <GarmentVisual
                            silhouette={card.silhouette}
                            colorHex={card.swatchHex}
                            alt={card.title}
                          />
                        </div>
                      )}

                      <div
                        className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"
                        aria-hidden="true"
                      />

                      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-7 text-white flex flex-col justify-end">
                        <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-300">
                          {card.kicker}
                        </p>
                        <h3 className="mt-2 font-display text-xl sm:text-2xl font-semibold leading-tight text-balance">
                          {card.title}
                        </h3>
                        {card.subtitle && (
                          <p className="mt-2 text-xs sm:text-sm text-neutral-300 line-clamp-2 leading-relaxed">
                            {card.subtitle}
                          </p>
                        )}
                        <div className="mt-5 inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-white border-b border-white/60 pb-1 self-start group-hover:border-white transition-colors">
                          <span>{card.ctaLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'new-arrivals': {
        const limit = section.maxItems || 4;
        const selectedIds = section.selectedProductIds || [];
        const arrivals =
          selectedIds.length > 0
            ? selectedIds
                .map((id) => publishedProducts.find((p) => p.id === id))
                .filter((p): p is Product => Boolean(p))
                .slice(0, limit)
            : [...publishedProducts]
                .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
                .slice(0, limit);

        if (arrivals.length === 0) return null;

        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-12 sm:py-16 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div className="max-w-2xl">
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-black">
                    {section.title || 'New Arrivals & High-Volume Staples'}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-2 text-xs sm:text-sm text-neutral-600">{section.subtitle}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="text-xs font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 hover:opacity-70 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <span>Shop All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-11">
                {arrivals.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={onSelectProduct}
                    onQuickView={onQuickView}
                    onQuickAdd={onQuickAdd}
                    currencySymbol={brandSettings.currencySymbol}
                    isWishlisted={wishlistIds.includes(product.id)}
                    onToggleWishlist={onToggleWishlist}
                    staggerIndex={idx}
                  />
                ))}
              </div>
            </div>
          </section>
        );
      }

      case 'brand-editorial':
        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-14 sm:py-20 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="max-w-3xl mb-10">
                {section.kicker && (
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                    {section.kicker}
                  </p>
                )}
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-black text-balance">
                  {section.title || 'Uniform Manufacturer in India Built for Presentation'}
                </h2>
                {section.subtitle && (
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    {section.subtitle}
                  </p>
                )}
                <p className="mt-3 text-sm text-neutral-700 leading-relaxed">
                  CHOUDHARY &amp; SONS is a uniform manufacturing and supply business serving corporate, industrial, healthcare, hospitality, educational and institutional requirements. As a dedicated corporate uniform manufacturer and industrial uniform supplier, we produce formal uniforms, technician uniforms, hospital and healthcare uniforms, hospitality uniforms, school uniforms, security uniforms, and customised uniforms tailored for bulk uniform orders across India.
                </p>
              </div>

              <div
                className={`grid gap-6 ${
                  section.layout === '2-column'
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                }`}
              >
                {[
                  {
                    icon: Scissors,
                    title: 'In-House Pattern & Tailoring',
                    desc: 'Consistent silhouette blocks, double-needle reinforcement, and industrial-grade stitching across every batch.',
                  },
                  {
                    icon: Layers,
                    title: 'Mill-Verified Fabrics',
                    desc: 'Breathable cotton-rich poplin, high-GSM twill, and anti-pill pique engineered for long daily shifts.',
                  },
                  {
                    icon: Ruler,
                    title: 'Graded Sizing & Reorders',
                    desc: 'Archived size matrices from XS to 4XL so onboarding new team members matches previous batches seamlessly.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Embroidery & Brand Identity',
                    desc: 'High-density computerised logo embroidery, woven neck labels, and colour-fast trims approved prior to cutting.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="bg-white border border-[#E8E8E8] p-6 flex flex-col justify-between"
                    >
                      <div>
                        <Icon className="w-5 h-5 text-black stroke-[1.6]" />
                        <h3 className="mt-4 font-display text-base font-semibold text-black">
                          {item.title}
                        </h3>
                        <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-14 sm:py-20 bg-white border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="max-w-2xl mb-10">
                {section.kicker && (
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                    {section.kicker}
                  </p>
                )}
                <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-black">
                  {section.title || 'Trusted by Leading Organisations'}
                </h2>
                {section.subtitle && (
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    {section.subtitle}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {TESTIMONIALS.map((item) => (
                  <figure
                    key={item.id}
                    className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 flex flex-col justify-between gap-6"
                  >
                    <div>
                      <Quote className="w-5 h-5 text-neutral-400 stroke-[1.5]" />
                      <blockquote className="mt-4 text-sm text-neutral-800 leading-relaxed">
                        &ldquo;{item.quote}&rdquo;
                      </blockquote>
                    </div>
                    <figcaption className="pt-4 border-t border-[#E5E5E5]">
                      <p className="text-sm font-semibold text-black">{item.author}</p>
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {item.role} · {item.organization}
                      </p>
                      <p className="mt-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        {item.programScale}
                      </p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>
        );

      case 'bulk-enquiry': {
        const isLightBand = section.layout === 'light-bordered';
        return (
          <section
            key={section.id}
            className={
              isLightBand
                ? 'bg-[#FAFAFA] text-black py-14 sm:py-20 border-t border-[#E5E5E5]'
                : 'bg-[#0B0B0B] text-white py-14 sm:py-20'
            }
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                {section.kicker && (
                  <p
                    className={`text-[11px] font-mono uppercase tracking-[0.2em] ${
                      isLightBand ? 'text-neutral-500' : 'text-neutral-400'
                    }`}
                  >
                    {section.kicker}
                  </p>
                )}
                <h2 className="mt-3 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] leading-tight text-balance">
                  {section.title || 'Outfitting a Team of 25 or 2,500?'}
                </h2>
                <p
                  className={`mt-3 text-sm sm:text-base leading-relaxed ${
                    isLightBand ? 'text-neutral-600' : 'text-neutral-400'
                  }`}
                >
                  {section.subtitle ||
                    'Share your garment mix, embroidery artwork, and delivery window to receive a formal factory-direct quotation and pre-production fabric swatches.'}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('bulk-orders')}
                  className={`px-7 py-4 text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isLightBand
                      ? 'bg-black text-white hover:bg-neutral-800'
                      : 'bg-white text-black hover:bg-neutral-200'
                  }`}
                >
                  <span>Request Bulk Quotation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className={`px-7 py-4 border text-xs font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap text-center ${
                    isLightBand
                      ? 'border-black text-black hover:bg-black hover:text-white'
                      : 'border-white/35 text-white hover:bg-white hover:text-black'
                  }`}
                >
                  Contact Factory Desk
                </button>
              </div>
            </div>
          </section>
        );
      }

      case 'journal-highlights': {
        const nowMs = Date.now();
        const sourcePosts = blogPosts && blogPosts.length > 0 ? blogPosts : INITIAL_BLOG_POSTS;
        const publishedList = sourcePosts
          .filter((p) => {
            if (p.status !== 'published') return false;
            if (p.publishedAt) {
              const ms = Date.parse(p.publishedAt);
              if (Number.isFinite(ms) && ms > nowMs) return false;
            }
            return true;
          })
          .sort((a, b) => {
            if (a.featured !== b.featured) return a.featured ? -1 : 1;
            const orderA = Number.isFinite(a.homepageOrder) ? a.homepageOrder : 99;
            const orderB = Number.isFinite(b.homepageOrder) ? b.homepageOrder : 99;
            if (orderA !== orderB) return orderA - orderB;
            const da = Date.parse(a.publishedAt || a.createdAt || '') || 0;
            const db = Date.parse(b.publishedAt || b.createdAt || '') || 0;
            return db - da;
          })
          .slice(0, Math.min(4, Math.max(1, section.maxItems || 3)));

        if (publishedList.length === 0) return null;

        const monogramSrc =
          brandSettings.brandIdentity?.monogramDarkUrl || OFFICIAL_MONOGRAM_DARK_URL;

        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-12 sm:py-16 bg-white border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div className="max-w-2xl">
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-black">
                    {section.title || 'Uniform Insights & Industry News'}
                  </h2>
                  {section.subtitle && (
                    <p className="mt-2 text-xs sm:text-sm text-neutral-600 leading-relaxed">
                      {section.subtitle}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => !isPreview && onNavigate('journal')}
                  className="text-xs font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 hover:opacity-70 inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <span>View All Articles</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                className={`grid grid-cols-1 md:grid-cols-2 ${
                  publishedList.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
                } gap-6`}
              >
                {publishedList.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => !isPreview && onSelectBlogPost?.(post.slug)}
                    className="group border border-[#E6E6E6] hover:border-black bg-white flex flex-col justify-between transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#F5F5F4] border-b border-[#EFEFEF] relative">
                        {post.coverImageUrl ? (
                          <img
                            src={post.coverImageUrl}
                            alt={post.coverImageAlt || post.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-5">
                            <img
                              src={monogramSrc}
                              alt="CS"
                              className="w-12 h-12 object-contain opacity-80"
                            />
                            <span className="mt-2.5 text-[9px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                              Uniform Journal
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                          <span className="text-black font-semibold truncate">
                            {post.categoryName}
                          </span>
                          <span className="shrink-0">{post.readingTimeMinutes} min read</span>
                        </div>
                        <h3 className="mt-2.5 font-display text-base sm:text-lg font-semibold text-black leading-snug group-hover:underline decoration-1 underline-offset-4">
                          {post.title}
                        </h3>
                        <p className="mt-2 text-xs sm:text-sm text-neutral-600 line-clamp-2 leading-relaxed">
                          {post.excerpt}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 py-3.5 border-t border-[#F2F2F2] flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-black">
                      <span>Read Brief</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        );
      }

      default:
        return (
          <PageCustomSectionsRenderer
            key={section.id}
            sections={[section]}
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
        );
    }
  };

  return (
    <div className="bg-white text-black overflow-x-clip">
      {homepageLayout.sections.map((section) => renderSection(section))}
    </div>
  );
};
