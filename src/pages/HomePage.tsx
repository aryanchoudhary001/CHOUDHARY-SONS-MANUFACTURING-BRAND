import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Quote,
  Ruler,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import {
  BrandSettings,
  Category,
  HeroBanner,
  HomepageSectionConfig,
  PageRoute,
  Product,
} from '../types';
import { ProductCard } from '../components/ProductCard';
import { FeaturedProductsSection } from '../components/FeaturedProductsSection';
import { GarmentVisual } from '../components/GarmentVisual';
import { HeroBannerCarousel } from '../components/HeroBannerShowcase';
import { getBannerDisplayTitle, normalizeCarouselSettings } from '../lib/bannerUtils';
import {
  normalizeFeaturedProductsConfig,
  normalizeHomepageLayoutConfig,
} from '../config/storefrontStudio';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { TESTIMONIALS } from '../data/mockData';

interface HomePageProps {
  products: Product[];
  categories: Category[];
  banners: HeroBanner[];
  brandSettings: BrandSettings;
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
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

export const HomePage: React.FC<HomePageProps> = ({
  products,
  categories,
  banners,
  brandSettings,
  onNavigate,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  wishlistIds = [],
  onToggleWishlist,
}) => {
  const themeCtx = useOptionalThemeAnimation();
  const homepageLayout = useMemo(
    () => normalizeHomepageLayoutConfig(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );
  const featuredConfig = useMemo(
    () => normalizeFeaturedProductsConfig(brandSettings.featuredProducts),
    [brandSettings.featuredProducts]
  );

  const activeBanners = useMemo(() => {
    const filtered = banners.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder);
    return filtered.length > 0 ? filtered : [DEFAULT_HERO_FALLBACK];
  }, [banners]);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  // Campaign carousel state
  const campaignTrackRef = useRef<HTMLDivElement>(null);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [campaignImgFailed, setCampaignImgFailed] = useState<Record<string, boolean>>({});

  // Build campaign carousel cards: start with active admin banners, supplement with top visible categories if < 3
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

  // Smooth auto-scroll campaign carousel (pauses on hover/focus & respects reduced motion)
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

  // Pick a real flagship product photo for fallback if a legacy hero has no image
  const fallbackHeroProduct = publishedProducts.find((p) => p.images && p.images.length > 0);

  // Merge banner transition setting from Theme Studio motion controls if present
  const mergedCarouselSettings = useMemo(() => {
    const base = normalizeCarouselSettings(brandSettings.bannerCarousel);
    const studioTransition = themeCtx?.activeThemeStudio.motion.bannerTransition;
    if (!studioTransition) return base;
    return {
      ...base,
      transitionStyle: brandSettings.bannerCarousel?.transitionStyle || studioTransition,
    };
  }, [brandSettings.bannerCarousel, themeCtx?.activeThemeStudio.motion.bannerTransition]);

  const renderSection = (section: HomepageSectionConfig) => {
    if (!section.visible) return null;

    switch (section.id) {
      case 'hero-banner':
        return (
          <HeroBannerCarousel
            key={section.id}
            banners={activeBanners}
            carouselSettings={mergedCarouselSettings}
            onNavigate={onNavigate}
            fallbackProduct={fallbackHeroProduct}
          />
        );

      case 'editorial-campaigns':
        if (campaignCards.length === 0) return null;
        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            className="py-14 sm:py-20 border-b border-[#EFEFEF] bg-white"
            onMouseEnter={() => setCampaignPaused(true)}
            onMouseLeave={() => setCampaignPaused(false)}
            onFocus={() => setCampaignPaused(true)}
            onBlur={() => setCampaignPaused(false)}
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
                <div>
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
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

      case 'shop-by-category': {
        const selectedSlugs = section.selectedCategorySlugs || [];
        const catsToShow =
          selectedSlugs.length > 0
            ? visibleCategories.filter((c) => selectedSlugs.includes(c.slug))
            : visibleCategories;

        return (
          <section
            key={section.id}
            data-cs-reveal="true"
            aria-label={section.title || 'Shop by Category'}
            className="py-8 sm:py-10 lg:py-12 bg-[#FAFAFA] border-b border-[#EFEFEF]"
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
                  onClick={() => onNavigate('products')}
                  className="text-[11px] font-mono uppercase tracking-[0.14em] text-black border-b border-black pb-0.5 hover:opacity-70 transition-opacity inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>All Collections</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div
                className={
                  section.layout === 'horizontal-strip'
                    ? 'flex gap-3 overflow-x-auto snap-x snap-mandatory cs-scrollbar-hide pb-1'
                    : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3 lg:gap-3.5'
                }
              >
                {catsToShow.map((cat) => {
                  const count = publishedProducts.filter(
                    (p) => p.categoryId === cat.id || p.categorySlug === cat.slug
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className={`group text-left flex flex-col bg-white border border-[#E6E6E6] hover:border-black transition-colors cursor-pointer overflow-hidden min-w-0 ${
                        section.layout === 'horizontal-strip'
                          ? 'snap-start shrink-0 w-40 sm:w-44'
                          : ''
                      }`}
                    >
                      <div className="relative aspect-[5/4] sm:aspect-square w-full bg-[#F4F4F4] overflow-hidden">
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
                        <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-neutral-500">
                          <span className="truncate tabular-nums">
                            {count} {count === 1 ? 'Style' : 'Styles'}
                          </span>
                          <ArrowRight className="w-3 h-3 text-neutral-400 group-hover:text-black group-hover:translate-x-0.5 transition-all shrink-0" />
                        </div>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => onNavigate('bulk-orders')}
                  className={`group text-left flex flex-col justify-between bg-black text-white p-3 sm:p-4 border border-black hover:bg-[#141414] transition-colors cursor-pointer min-w-0 ${
                    section.layout === 'horizontal-strip'
                      ? 'snap-start shrink-0 w-44 sm:w-52'
                      : ''
                  }`}
                >
                  <div>
                    <p className="text-[9px] font-mono uppercase tracking-[0.18em] text-neutral-400">
                      Custom Program
                    </p>
                    <h3 className="mt-1.5 font-display text-xs sm:text-sm font-semibold leading-snug text-white">
                      Bespoke Institutional Kits
                    </h3>
                    <p className="mt-1.5 text-[11px] text-neutral-400 leading-relaxed line-clamp-3 hidden sm:block">
                      Custom dyeing, woven labels, embroidery, and department-wise sizing sets.
                    </p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-white border-b border-white/50 pb-0.5 self-start group-hover:border-white">
                    <span>Bulk Quote</span>
                    <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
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
            className="py-14 sm:py-20 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div className="max-w-2xl">
                  {section.kicker && (
                    <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                      {section.kicker}
                    </p>
                  )}
                  <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black">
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
            className="py-16 sm:py-24 bg-[#FAFAFA] border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="max-w-2xl mb-12">
                {section.kicker && (
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                    {section.kicker}
                  </p>
                )}
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
                  {section.title || 'Built for Teams That Cannot Compromise on Presentation'}
                </h2>
                {section.subtitle && (
                  <p className="mt-2.5 text-sm text-neutral-600 leading-relaxed">
                    {section.subtitle}
                  </p>
                )}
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
                      className="bg-white border border-[#E8E8E8] p-6 sm:p-7 flex flex-col justify-between"
                    >
                      <div>
                        <Icon className="w-5 h-5 text-black stroke-[1.6]" />
                        <h3 className="mt-5 font-display text-base font-semibold text-black">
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
            className="py-16 sm:py-24 bg-white border-b border-[#EFEFEF]"
          >
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
              <div className="max-w-2xl mb-10">
                {section.kicker && (
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                    {section.kicker}
                  </p>
                )}
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black">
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
                    className="border border-[#E5E5E5] bg-[#FAFAFA] p-6 sm:p-7 flex flex-col justify-between gap-6"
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
                ? 'bg-[#FAFAFA] text-black py-16 sm:py-24 border-t border-[#E5E5E5]'
                : 'bg-black text-white py-16 sm:py-24'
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
                <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-tight text-balance">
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

      default:
        return null;
    }
  };

  return (
    <div className="bg-white text-black overflow-x-clip">
      {homepageLayout.sections.map((section) => renderSection(section))}
    </div>
  );
};
