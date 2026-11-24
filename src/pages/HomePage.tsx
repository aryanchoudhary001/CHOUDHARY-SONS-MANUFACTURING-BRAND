import React, { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { GarmentVisual } from '../components/GarmentVisual';
import { ProductCard } from '../components/ProductCard';
import { INDUSTRIES, TESTIMONIALS } from '../data/mockData';
import {
  BrandSettings,
  Category,
  CategorySlug,
  HeroBanner,
  PageRoute,
  Product,
  ProductColor,
} from '../types';

interface HomePageProps {
  banners: HeroBanner[];
  categories: Category[];
  products: Product[];
  brandSettings: BrandSettings;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: CategorySlug) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, quantity?: number) => void;
}

const CUSTOM_SOLUTIONS = [
  {
    index: '01',
    title: 'Fabric & GSM Engineering',
    detail:
      'Select from combed cotton poplins, 280+ GSM sanforized drills, tropical poly-wool suiting, or 4-way clinical stretch blends matched to workplace conditions.',
  },
  {
    index: '02',
    title: 'Embroidery, Labels & Identity',
    detail:
      'High-density computerised chest crests, tonal collar tipping, custom woven neck labels, and colour-matched trims aligned to your brand guidelines.',
  },
  {
    index: '03',
    title: 'Graded Fit Trials (XS–3XL)',
    detail:
      'Pre-production size-set sampling across menswear, womenswear, and unisex blocks so every team member receives a consistent, tailored silhouette.',
  },
  {
    index: '04',
    title: 'Repeatable Batch Production',
    detail:
      'Archived fabric lot recipes and pattern blocks ensure future onboarding reorders match your original rollout in shade, weight, and drape.',
  },
];

const WHY_CHOOSE_PILLARS = [
  {
    num: '01.',
    title: 'Fashion-Grade Tailoring',
    body: 'Uniforms cut with contemporary apparel proportions—structured shoulders, clean plackets, and balanced drape rather than boxy institutional fits.',
  },
  {
    num: '02.',
    title: 'Industrial Wash Durability',
    body: 'Pre-shrunk, colourfast textiles with bar-tacked stress points and twin-needle seams engineered to hold structure across frequent wash cycles.',
  },
  {
    num: '03.',
    title: 'Direct Manufacturing Control',
    body: 'End-to-end oversight from fabric inspection and cutting to finishing and bulk kit packing—delivering transparent factory-direct pricing.',
  },
  {
    num: '04.',
    title: 'Flexible Institutional Scale',
    body: 'Whether outfitting a 25-person boutique team or standardising uniforms across multi-site facilities, production schedules scale smoothly.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({
  banners,
  categories,
  products,
  brandSettings,
  wishlistIds = [],
  onToggleWishlist,
  onNavigate,
  onSelectCategory,
  onSelectProduct,
  onQuickView,
  onAddToCart,
}) => {
  const activeBanners = banners.filter((b) => b.active);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [featuredFilter, setFeaturedFilter] = useState<'all' | CategorySlug>('all');

  const currentBanner = activeBanners[bannerIndex % Math.max(1, activeBanners.length)] || banners[0];
  const activeCategories = categories.filter((c) => c.active);

  const featuredProducts = products
    .filter((p) => (featuredFilter === 'all' ? p.featured : p.categorySlug === featuredFilter))
    .slice(0, 8);

  const handleCycleBanner = (dir: -1 | 1) => {
    if (activeBanners.length <= 1) return;
    setBannerIndex((prev) => (prev + dir + activeBanners.length) % activeBanners.length);
  };

  return (
    <div className="bg-white text-black">
      {/* 1. PREMIUM FULL-WIDTH HERO BANNER */}
      {currentBanner && (
        <section
          aria-label="Campaign Hero"
          className={`relative w-full overflow-hidden border-b ${
            currentBanner.theme === 'dark'
              ? 'bg-black text-white border-white/10'
              : 'bg-[#F8F8F8] text-black border-[#E5E5E5]'
          }`}
        >
          {/* Optional custom uploaded hero image background */}
          {currentBanner.imageUrl && (
            <>
              <img
                src={currentBanner.imageUrl}
                alt={currentBanner.headline}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/25" />
            </>
          )}

          <div
            className={`relative max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch ${
              currentBanner.theme === 'dark' ? 'bg-atelier-grid-dark' : 'bg-atelier-grid'
            }`}
          >
            {/* Left Editorial Campaign Copy */}
            <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-8">
              <p
                className={`text-xs font-mono uppercase tracking-[0.18em] ${
                  currentBanner.theme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                }`}
              >
                {currentBanner.kicker}
              </p>

              <h1 className="mt-5 font-display text-[clamp(2.5rem,4.6vw,4.25rem)] font-semibold leading-[1.03] tracking-[-0.025em] text-balance max-w-xl">
                {currentBanner.headline}
              </h1>

              <p
                className={`mt-6 text-base sm:text-[17px] leading-relaxed max-w-lg ${
                  currentBanner.theme === 'dark' ? 'text-neutral-300' : 'text-neutral-600'
                }`}
              >
                {currentBanner.subheadline}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate(currentBanner.primaryCtaRoute)}
                  className={`px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-2.5 transition-colors whitespace-nowrap cursor-pointer ${
                    currentBanner.theme === 'dark'
                      ? 'bg-white text-black hover:bg-neutral-200'
                      : 'bg-black text-white hover:bg-neutral-800'
                  }`}
                >
                  <span>{currentBanner.primaryCtaLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(currentBanner.secondaryCtaRoute)}
                  className={`px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.14em] border transition-colors whitespace-nowrap cursor-pointer ${
                    currentBanner.theme === 'dark'
                      ? 'border-white/35 text-white hover:border-white hover:bg-white/10'
                      : 'border-black/30 text-black hover:border-black hover:bg-black/5'
                  }`}
                >
                  {currentBanner.secondaryCtaLabel}
                </button>
              </div>

              {/* Hero Campaign Slide Controls */}
              {activeBanners.length > 1 && (
                <div className="mt-12 pt-6 border-t border-current/15 flex items-center justify-between max-w-md">
                  <div className="flex items-center gap-3">
                    {activeBanners.map((b, idx) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setBannerIndex(idx)}
                        aria-label={`View campaign slide ${idx + 1}`}
                        className={`h-[2px] transition-all cursor-pointer ${
                          idx === bannerIndex % activeBanners.length
                            ? currentBanner.theme === 'dark'
                              ? 'w-10 bg-white'
                              : 'w-10 bg-black'
                            : currentBanner.theme === 'dark'
                              ? 'w-5 bg-white/30 hover:bg-white/60'
                              : 'w-5 bg-black/20 hover:bg-black/50'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-mono tabular-nums opacity-65 mr-2">
                      0{(bannerIndex % activeBanners.length) + 1} / 0{activeBanners.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCycleBanner(-1)}
                      aria-label="Previous campaign slide"
                      className="w-8 h-8 border border-current/25 inline-flex items-center justify-center hover:border-current transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycleBanner(1)}
                      aria-label="Next campaign slide"
                      className="w-8 h-8 border border-current/25 inline-flex items-center justify-center hover:border-current transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right SNITCH-Inspired Editorial Lookbook Triptych */}
            <div className="lg:col-span-6 grid grid-cols-12 gap-3 sm:gap-4 items-stretch min-h-[380px] sm:min-h-[480px]">
              <button
                type="button"
                onClick={() => onSelectCategory('formal-uniforms')}
                className="col-span-7 relative group overflow-hidden border border-current/15 text-left cursor-pointer"
              >
                <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
                  <GarmentVisual
                    silhouette="formal-blazer"
                    colorHex="#141414"
                    accentHex="#2E2E2E"
                    darkBackdrop={currentBanner.theme === 'dark'}
                    alt="Formal Uniform Tailored Blazer"
                  />
                </div>
                <div
                  className={`absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t ${
                    currentBanner.theme === 'dark'
                      ? 'from-black/90 via-black/45 to-transparent text-white'
                      : 'from-white/95 via-white/70 to-transparent text-black'
                  }`}
                >
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-75">
                    01 · Formal Suiting
                  </p>
                  <p className="mt-0.5 text-sm font-medium">Obsidian Single-Breasted Blazer</p>
                </div>
              </button>

              <div className="col-span-5 grid grid-rows-2 gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onSelectCategory('industrial-uniforms')}
                  className="relative group overflow-hidden border border-current/15 text-left cursor-pointer"
                >
                  <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
                    <GarmentVisual
                      silhouette="industrial-coverall"
                      colorHex="#26292E"
                      accentHex="#40454D"
                      darkBackdrop={currentBanner.theme === 'dark'}
                      alt="Industrial Workwear Coverall"
                    />
                  </div>
                  <div
                    className={`absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t ${
                      currentBanner.theme === 'dark'
                        ? 'from-black/90 via-black/45 to-transparent text-white'
                        : 'from-white/95 via-white/70 to-transparent text-black'
                    }`}
                  >
                    <p className="text-[10px] font-mono uppercase tracking-[0.12em] opacity-75">
                      02 · Industrial
                    </p>
                    <p className="text-xs font-medium truncate">280 GSM Twill Coverall</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectCategory('hospitality-uniforms')}
                  className="relative group overflow-hidden border border-current/15 text-left cursor-pointer"
                >
                  <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
                    <GarmentVisual
                      silhouette="chef-coat"
                      colorHex="#F3F3F1"
                      accentHex="#D8D8D4"
                      darkBackdrop={false}
                      alt="Hospitality Chef Coat"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 via-black/35 to-transparent text-white">
                    <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-200">
                      03 · Hospitality
                    </p>
                    <p className="text-xs font-medium truncate">Atelier Chef Coat</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. SHOP BY CATEGORY (All 7 Uniform Categories) */}
      <section className="py-16 sm:py-24 border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
                Shop by Category
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black text-balance">
                Seven Specialized Uniform Lines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('categories')}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-black hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <span>View All Categories</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {activeCategories.map((category, idx) => {
              const count = products.filter((p) => p.categorySlug === category.slug).length;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectCategory(category.slug)}
                  className="group text-left flex flex-col bg-white border border-[#ECECEC] hover:border-black transition-colors duration-200 cursor-pointer"
                >
                  <div className="relative aspect-[3/4] w-full bg-[#F8F8F8] overflow-hidden">
                    <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
                      <GarmentVisual
                        silhouette={category.silhouette}
                        colorHex={category.swatchHex}
                        imageUrl={category.imageUrl}
                        alt={category.name}
                      />
                    </div>
                    <span className="absolute top-3 left-3 text-[10px] font-mono text-neutral-600 bg-white/90 px-2 py-0.5 tabular-nums">
                      0{idx + 1}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-black group-hover:underline underline-offset-4">
                          {category.name}
                        </h3>
                        <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-black group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>
                      <p className="mt-1.5 text-xs text-neutral-600 leading-relaxed line-clamp-2">
                        {category.shortDesc}
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between text-[11px] text-neutral-500">
                      <span className="truncate">{category.fabricFocus}</span>
                      <span className="font-mono shrink-0 ml-2 tabular-nums">{count} styles</span>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* 8th Grid Cell: Direct B2B Bespoke Tile for visual grid balance */}
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="group text-left flex flex-col justify-between bg-black text-white p-6 sm:p-7 border border-black hover:bg-[#111111] transition-colors cursor-pointer min-h-[280px]"
            >
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-400">
                  Institutional B2B
                </p>
                <h3 className="mt-3 font-display text-2xl font-semibold leading-snug text-balance">
                  Need Custom Colours, Fabrics or Bulk Rates?
                </h3>
                <p className="mt-3 text-sm text-neutral-400 leading-relaxed">
                  Share your garment quantities, embroidery artwork, and delivery timeline for a tailored manufacturing quote.
                </p>
              </div>
              <div className="pt-6 border-t border-white/15 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.12em]">
                <span>Request Bulk Quote</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* 3. FEATURED PRODUCTS */}
      <section className="py-16 sm:py-24 bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
                Featured Collection
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black">
                Core Manufacturing Silhouettes
              </h2>
            </div>

            {/* Interactive Category Filter Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setFeaturedFilter('all')}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  featuredFilter === 'all'
                    ? 'bg-black text-white'
                    : 'bg-white text-neutral-700 border border-[#E5E5E5] hover:border-black'
                }`}
              >
                Featured
              </button>
              {activeCategories.slice(0, 5).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFeaturedFilter(cat.slug)}
                  className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    featuredFilter === cat.slug
                      ? 'bg-black text-white'
                      : 'bg-white text-neutral-700 border border-[#E5E5E5] hover:border-black'
                  }`}
                >
                  {cat.name.replace(' Uniforms', '')}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6 lg:gap-7">
            {featuredProducts.map((product) => (
              <div key={product.id} className="bg-white p-2.5 sm:p-3.5 border border-[#EBEBEB]">
                <ProductCard
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelectProduct={onSelectProduct}
                  onQuickView={onQuickView}
                  onAddToCart={onAddToCart}
                />
              </div>
            ))}
          </div>

          <div className="mt-12 text-center">
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-8 py-3.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-800 transition-colors inline-flex items-center gap-2.5 cursor-pointer"
            >
              <span>Browse Complete Catalog ({products.length} Styles)</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. INDUSTRIES WE SERVE */}
      <section className="py-16 sm:py-24 bg-white border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
                Sector Expertise
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black text-balance">
                Industries We Serve
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('industries')}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-black hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <span>Explore All Sectors</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E5E5E5]">
            {INDUSTRIES.map((sector, idx) => (
              <div
                key={sector.id}
                className="p-7 sm:p-8 border-r border-b border-[#E5E5E5] flex flex-col justify-between hover:bg-[#FAFAFA] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-neutral-400">
                    <span>0{idx + 1}</span>
                    <span>Program Ready</span>
                  </div>
                  <h3 className="mt-4 font-display text-xl font-semibold text-black">
                    {sector.name}
                  </h3>
                  <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
                    {sector.summary}
                  </p>
                  <div className="mt-5 pt-4 border-t border-[#EFEFEF] flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-neutral-500">
                    {sector.garments.map((g, i) => (
                      <React.Fragment key={g}>
                        <span>{g}</span>
                        {i < sector.garments.length - 1 && <span aria-hidden="true">·</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => onSelectCategory(sector.recommendedCategory)}
                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-black hover:underline underline-offset-4 cursor-pointer"
                  >
                    <span>View Matching Uniforms</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. CUSTOM UNIFORM SOLUTIONS */}
      <section className="py-16 sm:py-24 bg-black text-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-400">
                Custom Uniform Solutions
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] leading-tight text-balance">
                Built Around Your Organisation&rsquo;s Exact Spec.
              </h2>
              <p className="mt-5 text-sm sm:text-base text-neutral-400 leading-relaxed">
                From bespoke colourways and woven branding to graded fit sets across departments, our manufacturing workflow translates brand guidelines into durable everyday workwear.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('bulk-orders')}
                  className="px-7 py-3.5 bg-white text-black text-xs font-semibold uppercase tracking-[0.14em] hover:bg-neutral-200 transition-colors inline-flex items-center gap-2.5 cursor-pointer"
                >
                  <span>Start a Custom Order</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCategory('customised-uniforms')}
                  className="px-7 py-3.5 border border-white/30 text-white text-xs font-semibold uppercase tracking-[0.14em] hover:border-white transition-colors cursor-pointer"
                >
                  Customised Line
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-white/15 border-t border-b border-white/15">
              {CUSTOM_SOLUTIONS.map((item) => (
                <div key={item.index} className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <span className="sm:col-span-2 text-xs font-mono text-neutral-500 pt-1">
                    {item.index}.
                  </span>
                  <div className="sm:col-span-10">
                    <h3 className="font-display text-lg font-medium text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. WHY CHOOSE US */}
      <section className="py-16 sm:py-24 bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
              Why Choose Us
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black text-balance">
              Manufacturing Discipline Meets Contemporary Form
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WHY_CHOOSE_PILLARS.map((pillar) => (
              <div key={pillar.num} className="bg-white p-7 border border-[#E5E5E5]">
                <span className="font-mono text-sm text-neutral-400">{pillar.num}</span>
                <h3 className="mt-4 font-display text-lg font-semibold text-black">
                  {pillar.title}
                </h3>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{pillar.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. ABOUT CHOUDHARY & SONS (Zero invented history/dates) */}
      <section className="py-16 sm:py-24 bg-white border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 bg-[#F8F8F8] border border-[#E5E5E5] min-h-[340px] flex flex-col justify-between">
            <div className="flex-1 min-h-[280px]">
              <GarmentVisual
                silhouette="executive-suit"
                colorHex="#181818"
                accentHex="#303030"
                viewMode="spec"
                alt="Choudhary & Sons pattern engineering specification"
              />
            </div>
            <div className="px-6 py-4 border-t border-[#E5E5E5] flex items-center justify-between text-xs font-mono text-neutral-500 bg-white">
              <span>PATTERN &amp; PRODUCTION DISCIPLINE</span>
              <span>XS — 3XL</span>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
              About Choudhary &amp; Sons
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black text-balance">
              {brandSettings.aboutTitle}
            </h2>
            <p className="mt-5 text-base text-neutral-600 leading-relaxed">
              {brandSettings.aboutParagraph1}
            </p>
            <p className="mt-4 text-base text-neutral-600 leading-relaxed">
              {brandSettings.aboutParagraph2}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="px-6 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Learn About Our Standards
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="px-6 py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F8F8F8] transition-colors cursor-pointer"
              >
                Contact Our Team
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8. CUSTOMER TESTIMONIALS */}
      <section className="py-16 sm:py-24 bg-[#F8F8F8]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
                Client Feedback
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-black">
                Trusted by Operations &amp; Procurement Teams
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bulk-orders')}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-black hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
            >
              <span>Request Institutional Proposal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <blockquote
                key={item.id}
                className="bg-white p-7 sm:p-8 border border-[#E5E5E5] flex flex-col justify-between"
              >
                <p className="text-sm sm:text-[15px] text-neutral-800 leading-relaxed">
                  &ldquo;{item.quote}&rdquo;
                </p>
                <footer className="mt-7 pt-5 border-t border-[#EFEFEF]">
                  <p className="text-sm font-semibold text-black">{item.author}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {item.role} · {item.organization}
                  </p>
                  <p className="mt-2 text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-600">
                    {item.programScale}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
