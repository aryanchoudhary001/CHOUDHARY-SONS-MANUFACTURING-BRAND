import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { Category, CategorySlug, Product, ProductColor } from '../types';

interface ProductsPageProps {
  products: Product[];
  categories: Category[];
  initialCategory: 'all' | CategorySlug;
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onChangeCategory: (slug: 'all' | CategorySlug) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, quantity?: number) => void;
}

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  categories,
  initialCategory,
  wishlistIds = [],
  onToggleWishlist,
  onChangeCategory,
  onSelectProduct,
  onQuickView,
  onAddToCart,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'name'>('featured');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const themeCtx = useOptionalThemeAnimation();
  const cardCfg = themeCtx?.activeThemeStudio.productCard;

  const catalogGridClass = (() => {
    const mobileCls = cardCfg?.mobileColumns === 1 ? 'grid-cols-1' : 'grid-cols-1 min-[375px]:grid-cols-2';
    const desktopCls =
      cardCfg?.desktopColumns === 2
        ? 'lg:grid-cols-2'
        : cardCfg?.desktopColumns === 3
          ? 'lg:grid-cols-3'
          : cardCfg?.desktopColumns === 5
            ? 'lg:grid-cols-5'
            : 'lg:grid-cols-4';
    const gapCls =
      cardCfg?.cardGap === 'tight'
        ? 'gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-7'
        : cardCfg?.cardGap === 'spacious'
          ? 'gap-x-5 sm:gap-x-8 gap-y-10 sm:gap-y-14'
          : 'gap-x-3.5 sm:gap-x-6 gap-y-8 sm:gap-y-10';
    return `grid ${mobileCls} ${desktopCls} ${gapCls}`;
  })();

  const activeCategoryObj = categories.find((c) => c.slug === initialCategory);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (initialCategory !== 'all' && p.categorySlug !== initialCategory) return false;
      if (selectedSize !== 'all' && !p.sizes.includes(selectedSize)) return false;
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, initialCategory, selectedSize, searchQuery, sortBy]);

  const hasFilters = initialCategory !== 'all' || selectedSize !== 'all' || searchQuery.trim() !== '';

  const resetAll = () => {
    onChangeCategory('all');
    setSelectedSize('all');
    setSearchQuery('');
    setSortBy('featured');
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Page Title / Individual Category Collection Hero Band */}
      <section className="bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500">
            {activeCategoryObj ? `Category · ${activeCategoryObj.moqNote}` : 'Catalog · CHOUDHARY & SONS'}
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-black">
            {activeCategoryObj ? activeCategoryObj.name : 'All Uniform Collections'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-neutral-600 max-w-2xl leading-relaxed">
            {activeCategoryObj
              ? `${activeCategoryObj.shortDesc} Fabric focus: ${activeCategoryObj.fabricFocus}.`
              : 'Explore formal suiting, corporate shirting, heavy industrial drill workwear, technician utility sets, hospitality coats, clinical scrubs, and customised institutional uniforms.'}
          </p>
          {activeCategoryObj && (
            <div className="mt-6 pt-5 border-t border-[#E5E5E5] flex flex-wrap gap-x-8 gap-y-2 text-xs text-neutral-600">
              <span>
                Primary Textile: <strong className="text-black font-medium">{activeCategoryObj.fabricFocus}</strong>
              </span>
              <span>
                Ordering: <strong className="text-black font-medium">{activeCategoryObj.moqNote}</strong>
              </span>
              <span>
                Sizes: <strong className="text-black font-mono">XS – 3XL</strong>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Category Strip & Controls */}
      <div className="sticky top-14 sm:top-16 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 max-w-full">
            <button
              type="button"
              onClick={() => onChangeCategory('all')}
              className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                initialCategory === 'all'
                  ? 'bg-black text-white'
                  : 'bg-[#F8F8F8] text-neutral-700 hover:text-black hover:bg-[#EFEFEF]'
              }`}
            >
              All ({products.length})
            </button>
            {[...categories]
              .filter((c) => c.visible && c.active !== false)
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((cat) => {
                const count = products.filter((p) => p.categorySlug === cat.slug).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onChangeCategory(cat.slug)}
                    className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      initialCategory === cat.slug
                        ? 'bg-black text-white'
                        : 'bg-[#F8F8F8] text-neutral-700 hover:text-black hover:bg-[#EFEFEF]'
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="relative flex-1 min-w-[140px] sm:w-56">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by style or fabric..."
                aria-label="Filter products"
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#DCDCDC] focus:border-black focus:outline-none bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                showFiltersMobile || selectedSize !== 'all'
                  ? 'border-black bg-black text-white'
                  : 'border-[#DCDCDC] text-black hover:border-black'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Size</span>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort products"
              className="flex-1 sm:flex-none px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Expandable Size Filter Bar */}
        {showFiltersMobile && (
          <div className="border-t border-[#EFEFEF] bg-[#FAFAFA]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500 mr-2">
                Available Size:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSize('all')}
                className={`px-3 py-1 text-xs font-mono border cursor-pointer ${
                  selectedSize === 'all'
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                }`}
              >
                All
              </button>
              {ALL_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`px-3 py-1 text-xs font-mono border cursor-pointer ${
                    selectedSize === sz
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Product Grid — 2 columns on mobile, 4 columns on desktop */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
        <div className="flex items-center justify-between mb-6 text-xs text-neutral-500">
          <p className="font-mono tabular-nums">
            Showing {filteredProducts.length} of {products.length} styles
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 text-black hover:underline cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Reset filters
            </button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="py-20 text-center border border-[#E5E5E5] bg-[#FAFAFA]">
            <p className="font-display text-lg font-medium text-black">
              No matching uniform styles found
            </p>
            <p className="mt-2 text-sm text-neutral-500">
              Try adjusting your category, size, or search keywords.
            </p>
            <button
              type="button"
              onClick={resetAll}
              className="mt-6 px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className={catalogGridClass}>
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onSelectProduct={onSelectProduct}
                onQuickView={onQuickView}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
