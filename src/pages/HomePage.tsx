import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Ruler,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import { BrandSettings, Category, HeroBanner, PageRoute, Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { GarmentVisual } from '../components/GarmentVisual';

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

type CollectionTab = 'trending' | 'featured' | 'new-arrivals' | 'best-sellers' | 'all';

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
  const activeBanners = useMemo(() => {
    const filtered = banners.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder);
    return filtered.length > 0 ? filtered : [DEFAULT_HERO_FALLBACK];
  }, [banners]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const publishedProducts = useMemo(() => products.filter((p) => p.published), [products]);

  // Hero slider state
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState<Record<string, boolean>>({});

  // Campaign carousel state
  const campaignTrackRef = useRef<HTMLDivElement>(null);
  const [campaignPaused, setCampaignPaused] = useState(false);
  const [campaignImgFailed, setCampaignImgFailed] = useState<Record<string, boolean>>({});

  // Trending / Featured tabs & category filter state
  const [activeTab, setActiveTab] = useState<CollectionTab>('trending');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState<string>('all');

  useEffect(() => {
    if (heroIndex >= activeBanners.length) {
      setHeroIndex(0);
    }
  }, [activeBanners.length, heroIndex]);

  // Auto-rotate hero banners calmly when > 1 active banner
  useEffect(() => {
    if (activeBanners.length <= 1 || heroPaused || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % activeBanners.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [activeBanners.length, heroPaused]);

  const currentHero = activeBanners[heroIndex] || DEFAULT_HERO_FALLBACK;

  // Build campaign carousel cards: start with active admin banners, supplement with top visible categories if < 3
  const campaignCards: CampaignSlideCard[] = useMemo(() => {
    const cards: CampaignSlideCard[] = activeBanners.map((ban, idx) => ({
      id: `ban-${ban.id}`,
      kicker: ban.kicker || `Campaign 0${idx + 1}`,
      title: ban.headline,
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

  // Smooth auto-scroll campaign carousel (pauses on hover/focus & respects reduced motion)
  useEffect(() => {
    if (campaignCards.length <= 1 || campaignPaused || prefersReducedMotion()) return;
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
  }, [campaignCards.length, campaignPaused]);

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

  // Filtered Trending & Featured products using strictly real Firestore products
  const displayedProducts = useMemo(() => {
    let list = publishedProducts;

    if (selectedCategorySlug !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategorySlug);
    }

    if (activeTab === 'featured') {
      const featured = list.filter((p) => p.featured);
      return (featured.length > 0 ? featured : list).slice(0, 8);
    }
    if (activeTab === 'trending') {
      const tagged = list.filter(
        (p) =>
          p.featured ||
          (p.tag && /trend|popular|signature|flagship/i.test(p.tag))
      );
      return (tagged.length > 0 ? tagged : list).slice(0, 8);
    }
    if (activeTab === 'new-arrivals') {
      return [...list]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 8);
    }
    if (activeTab === 'best-sellers') {
      return [...list]
        .sort((a, b) => {
          const aScore = (a.featured ? 10 : 0) + (a.stock > 0 ? 5 : 0);
          const bScore = (b.featured ? 10 : 0) + (b.stock > 0 ? 5 : 0);
          return bScore - aScore;
        })
        .slice(0, 8);
    }

    return list.slice(0, 8);
  }, [publishedProducts, activeTab, selectedCategorySlug]);

  // Pick a real flagship product photo for fallback if hero has no image
  const fallbackHeroProduct = publishedProducts.find((p) => p.images && p.images.length > 0);
  const heroHasCustomPhoto =
    Boolean(currentHero.imageUrl) && !heroImgFailed[currentHero.id];

  return (
    <div className="bg-white text-black overflow-x-clip">
      {/* 1. CINEMATIC HOMEPAGE HERO */}
      <section
        className={`relative w-full overflow-hidden border-b ${
          currentHero.theme === 'dark'
            ? 'bg-[#090909] text-white border-white/10'
            : 'bg-[#F6F6F6] text-black border-[#E5E5E5]'
        }`}
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onFocus={() => setHeroPaused(true)}
        onBlur={() => setHeroPaused(false)}
      >
        {/* Full-bleed background photograph when banner has imageUrl */}
        {heroHasCustomPhoto && currentHero.imageUrl ? (
          <div className="absolute inset-0">
            <img
              src={currentHero.imageUrl}
              alt={currentHero.headline}
              referrerPolicy="no-referrer"
              onError={() =>
                setHeroImgFailed((prev) => ({ ...prev, [currentHero.id]: true }))
              }
              className="cs-hero-media w-full h-full object-cover object-center transition-transform duration-700"
            />
            <div
              className={`absolute inset-0 ${
                currentHero.theme === 'dark'
                  ? 'bg-gradient-to-r from-black/85 via-black/60 to-black/25'
                  : 'bg-gradient-to-r from-white/92 via-white/75 to-white/25'
              }`}
              aria-hidden="true"
            />
          </div>
        ) : (
          <div
            className={`absolute inset-0 ${
              currentHero.theme === 'dark' ? 'bg-atelier-grid-dark opacity-70' : 'bg-atelier-grid'
            }`}
            aria-hidden="true"
          />
        )}

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 lg:py-24 min-h-[520px] sm:min-h-[600px] lg:min-h-[660px] flex flex-col justify-between">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center my-auto">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-7 space-y-6">
              <p
                className={`text-[11px] font-mono uppercase tracking-[0.22em] ${
                  currentHero.theme === 'dark' ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                {currentHero.kicker}
              </p>

              <h1
                className="font-display font-semibold tracking-[-0.03em] leading-[1.04] text-balance"
                style={{ fontSize: 'clamp(2.15rem, 5.2vw, 4.45rem)' }}
              >
                {currentHero.headline}
              </h1>

              <p
                className={`text-sm sm:text-base lg:text-[17px] leading-relaxed max-w-xl ${
                  currentHero.theme === 'dark' ? 'text-neutral-300' : 'text-neutral-700'
                }`}
              >
                {currentHero.subheadline}
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate((currentHero.primaryCtaRoute as PageRoute) || 'products')
                  }
                  className={`px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap ${
                    currentHero.theme === 'dark'
                      ? 'bg-white text-black hover:bg-neutral-200'
                      : 'bg-black text-white hover:bg-neutral-800'
                  }`}
                >
                  <span>{currentHero.primaryCtaLabel || 'Explore Collections'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                {currentHero.secondaryCtaLabel && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate((currentHero.secondaryCtaRoute as PageRoute) || 'bulk-orders')
                    }
                    className={`px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] border inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      currentHero.theme === 'dark'
                        ? 'border-white/45 text-white hover:bg-white hover:text-black'
                        : 'border-black text-black hover:bg-black hover:text-white'
                    }`}
                  >
                    <span>{currentHero.secondaryCtaLabel}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Framed Garment Showcase (only shown when no full-bleed banner photo is set) */}
            {!heroHasCustomPhoto && (
              <div className="lg:col-span-5 hidden sm:block">
                <div className="relative aspect-[4/5] max-w-[420px] ml-auto border border-white/15 bg-neutral-900/60 overflow-hidden">
                  <GarmentVisual
                    silhouette={fallbackHeroProduct?.silhouette || 'formal-blazer'}
                    colorHex={fallbackHeroProduct?.colors?.[0]?.hex || '#161616'}
                    imageUrl={fallbackHeroProduct?.images?.[0]}
                    alt={fallbackHeroProduct?.name || 'Choudhary & Sons Tailored Uniform'}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                    <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-300">
                      {fallbackHeroProduct ? fallbackHeroProduct.categoryName : 'Signature Tailoring'}
                    </p>
                    <p className="mt-1 font-display text-base font-medium">
                      {fallbackHeroProduct ? fallbackHeroProduct.name : 'Executive Institutional Apparel'}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Hero Control Strip */}
          <div
            className={`mt-10 pt-5 border-t flex flex-wrap items-center justify-between gap-4 ${
              currentHero.theme === 'dark' ? 'border-white/15' : 'border-black/10'
            }`}
          >
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-mono uppercase tracking-[0.14em] opacity-80">
              <span>Factory Direct</span>
              <span aria-hidden="true">·</span>
              <span>MOQ {brandSettings.defaultMoq || 25}+ Units</span>
              <span aria-hidden="true">·</span>
              <span>Custom Embroidery &amp; Grading</span>
            </div>

            {activeBanners.length > 1 && (
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono tabular-nums tracking-[0.14em]">
                  {String(heroIndex + 1).padStart(2, '0')} /{' '}
                  {String(activeBanners.length).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setHeroIndex(
                        (prev) => (prev - 1 + activeBanners.length) % activeBanners.length
                      )
                    }
                    aria-label="Previous campaign slide"
                    className={`w-9 h-9 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      currentHero.theme === 'dark'
                        ? 'border-white/30 text-white hover:bg-white hover:text-black'
                        : 'border-black/25 text-black hover:bg-black hover:text-white'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroIndex((prev) => (prev + 1) % activeBanners.length)}
                    aria-label="Next campaign slide"
                    className={`w-9 h-9 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      currentHero.theme === 'dark'
                        ? 'border-white/30 text-white hover:bg-white hover:text-black'
                        : 'border-black/25 text-black hover:bg-black hover:text-white'
                    }`}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. ANIMATED CAMPAIGN BANNERS CAROUSEL (3-Up Editorial Showcase) */}
      {campaignCards.length > 0 && (
        <section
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
                <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                  Editorial Lookbook
                </p>
                <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
                  Featured Campaigns &amp; Divisions
                </h2>
              </div>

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
            </div>

            <div
              ref={campaignTrackRef}
              className="flex gap-5 overflow-x-auto snap-x snap-mandatory cs-scrollbar-hide pb-2"
            >
              {campaignCards.map((card) => {
                const showPhoto = Boolean(card.imageUrl) && !campaignImgFailed[card.id];
                return (
                  <article
                    key={card.id}
                    onClick={card.onAction}
                    className="group relative snap-start shrink-0 w-[84vw] sm:w-[46vw] lg:w-[calc(33.333%-14px)] aspect-[4/5] bg-[#111111] overflow-hidden cursor-pointer border border-[#E5E5E5]"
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

                    {/* High-contrast editorial bottom gradient scrim */}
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
      )}

      {/* 3. SHOP BY CATEGORY — PREMIUM VISUAL GRID */}
      <section data-cs-reveal="true" className="py-16 sm:py-24 bg-[#FAFAFA] border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                Shop by Category
              </p>
              <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
                Engineered for Every Profession
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-mono uppercase tracking-[0.16em] text-black border-b border-black pb-1 hover:opacity-70 transition-opacity inline-flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <span>Browse Full Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleCategories.map((cat) => {
              const count = publishedProducts.filter(
                (p) => p.categoryId === cat.id || p.categorySlug === cat.slug
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.slug)}
                  className="group text-left flex flex-col bg-white border border-[#E8E8E8] hover:border-black transition-colors cursor-pointer overflow-hidden"
                >
                  <div className="relative aspect-[3/4] w-full bg-[#F4F4F4] overflow-hidden">
                    <div className="w-full h-full transition-transform duration-700 ease-out group-hover:scale-[1.05]">
                      <GarmentVisual
                        silhouette={cat.silhouette}
                        colorHex={cat.swatchHex}
                        imageUrl={cat.imageUrl}
                        alt={cat.name}
                      />
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        <span>{cat.moqNote || 'Institutional Line'}</span>
                        <span className="tabular-nums">
                          {count} {count === 1 ? 'Style' : 'Styles'}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-lg font-semibold text-black group-hover:underline underline-offset-4">
                        {cat.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                        {cat.shortDesc}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-black">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Bespoke Institutional Program Tile */}
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="group text-left flex flex-col justify-between bg-black text-white p-7 border border-black hover:bg-[#111111] transition-colors cursor-pointer min-h-[320px]"
            >
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                  Custom Manufacturing
                </p>
                <h3 className="mt-3 font-display text-2xl font-semibold leading-snug text-balance">
                  Bespoke Corporate &amp; Institutional Kits
                </h3>
                <p className="mt-3 text-xs text-neutral-400 leading-relaxed">
                  Custom Pantone dyeing, woven neck labels, computerised logo embroidery, and department-wise sizing sets tailored to your organisation.
                </p>
              </div>
              <span className="mt-8 inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-white border-b border-white/60 pb-1 self-start group-hover:border-white">
                <span>Request Bulk Quote</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. TRENDING & FEATURED PRODUCTS SECTION */}
      <section data-cs-reveal="true" className="py-16 sm:py-24 bg-white border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
                Curated Selection
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-black">
                Trending &amp; Featured Apparel
              </h2>
            </div>

            {/* Collection Filter Tabs */}
            <div className="flex items-center gap-1 border border-[#E5E5E5] p-1 overflow-x-auto cs-scrollbar-hide self-start lg:self-auto max-w-full">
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
                  className={`px-3.5 py-2 text-[11px] font-mono uppercase tracking-[0.12em] whitespace-nowrap transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-black text-white'
                      : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Secondary Category Quick-Filter Row */}
          {visibleCategories.length > 0 && (
            <div className="flex items-center gap-5 pb-6 mb-8 border-b border-[#EFEFEF] overflow-x-auto cs-scrollbar-hide">
              <button
                type="button"
                onClick={() => setSelectedCategorySlug('all')}
                className={`text-xs whitespace-nowrap pb-1 transition-colors cursor-pointer ${
                  selectedCategorySlug === 'all'
                    ? 'text-black font-semibold border-b-2 border-black'
                    : 'text-neutral-500 hover:text-black'
                }`}
              >
                All Categories
              </button>
              {visibleCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategorySlug(cat.slug)}
                  className={`text-xs whitespace-nowrap pb-1 transition-colors cursor-pointer ${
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

          {displayedProducts.length === 0 ? (
            <div className="py-16 border border-[#EFEFEF] bg-[#FAFAFA] text-center px-6 space-y-3">
              <p className="font-display text-lg font-medium text-black">
                No published styles in this category yet.
              </p>
              <p className="text-xs text-neutral-500 max-w-md mx-auto">
                Explore the full catalog or submit your custom uniform specification for direct manufacturing.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('all');
                    setSelectedCategorySlug('all');
                  }}
                  className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                >
                  Show All Products
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bulk-orders')}
                  className="px-5 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
                >
                  Request Bulk Quote
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12">
              {displayedProducts.map((product, idx) => (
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
          )}

          <div className="mt-12 text-center">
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

      {/* 5. MANUFACTURING EXCELLENCE & DIRECT B2B CAPABILITIES */}
      <section data-cs-reveal="true" className="py-16 sm:py-24 bg-[#FAFAFA] border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-12">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              Factory Direct Advantage
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-semibold tracking-[-0.025em] text-black text-balance">
              Built for Teams That Cannot Compromise on Presentation
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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

      {/* 6. INSTITUTIONAL QUOTATION CTA BAND */}
      <section className="bg-black text-white py-16 sm:py-24">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-400">
              Corporate · Industrial · Hospitality · Healthcare
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.025em] leading-tight text-balance">
              Outfitting a Team of 25 or 2,500?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-neutral-400 leading-relaxed">
              Share your garment mix, embroidery artwork, and delivery window to receive a formal factory-direct quotation and pre-production fabric swatches.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="px-7 py-4 bg-white text-black hover:bg-neutral-200 text-xs font-semibold uppercase tracking-[0.16em] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Request Bulk Quotation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="px-7 py-4 border border-white/35 text-white hover:bg-white hover:text-black text-xs font-semibold uppercase tracking-[0.16em] transition-colors cursor-pointer whitespace-nowrap text-center"
            >
              Contact Factory Desk
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
