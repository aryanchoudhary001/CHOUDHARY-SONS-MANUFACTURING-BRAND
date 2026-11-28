import React, { useEffect, useRef, useState } from 'react';
import { Check, Eye, Heart, Plus, ShoppingBag } from 'lucide-react';
import {
  FeaturedProductCardOptions,
  Product,
  ProductAspectRatioOption,
  ProductColor,
  ThemeProductCardConfig,
} from '../types';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { resolveProductImagePresentation } from '../lib/productImageStudio';

interface ProductCardProps {
  product: Product;
  onSelect?: (product: Product) => void;
  onSelectProduct?: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onQuickAdd?: (product: Product) => void;
  onAddToCart?: (product: Product, color: ProductColor, size: string, quantity?: number) => void;
  currencySymbol?: string;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  staggerIndex?: number;
  cardOptions?: Partial<FeaturedProductCardOptions>;
  themeCardOverride?: Partial<ThemeProductCardConfig>;
  minimal?: boolean;
  forceViewport?: 'desktop' | 'mobile';
}

function getAspectClass(ratio: ProductAspectRatioOption | undefined): string {
  switch (ratio) {
    case '4/5':
      return 'aspect-[4/5]';
    case '1/1':
      return 'aspect-square';
    case '4/3':
      return 'aspect-[4/3]';
    case '3/4':
    default:
      return 'aspect-[3/4]';
  }
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onSelect,
  onSelectProduct,
  onQuickView,
  onQuickAdd,
  onAddToCart,
  currencySymbol = '₹',
  isWishlisted = false,
  onToggleWishlist,
  staggerIndex = 0,
  cardOptions,
  themeCardOverride,
  minimal = false,
  forceViewport,
}) => {
  const [hovered, setHovered] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const addLockRef = useRef(false);
  const addTimerRef = useRef<number | null>(null);
  const themeCtx = useOptionalThemeAnimation();

  useEffect(() => {
    return () => {
      if (addTimerRef.current) window.clearTimeout(addTimerRef.current);
    };
  }, []);
  const themeCard = {
    ...(themeCtx?.activeThemeStudio.productCard || {}),
    ...(themeCardOverride || {}),
  };

  const studioDisplay = product.imageStudio?.display;
  const primaryPres = resolveProductImagePresentation(product, 0);

  const showPrice = cardOptions?.showPrice !== undefined ? cardOptions.showPrice : true;
  const showSalePrice = cardOptions?.showSalePrice !== undefined ? cardOptions.showSalePrice : true;
  const showBadges = cardOptions?.showBadges !== undefined ? cardOptions.showBadges : true;
  const showSku = cardOptions?.showSku !== undefined ? cardOptions.showSku : !minimal;
  const showCategory = cardOptions?.showCategory !== undefined ? cardOptions.showCategory : true;
  const showQuickView = cardOptions?.showQuickView !== undefined ? cardOptions.showQuickView : !minimal;
  const showWishlist = cardOptions?.showWishlist !== undefined ? cardOptions.showWishlist : true;

  const studioRatio =
    studioDisplay?.aspectRatio && studioDisplay.aspectRatio !== 'auto'
      ? (studioDisplay.aspectRatio as ProductAspectRatioOption)
      : undefined;

  const aspectRatio: ProductAspectRatioOption =
    studioRatio || cardOptions?.imageAspectRatio || themeCard.imageRatio || '3/4';

  const cardPadding =
    themeCard.cardPadding === 'comfortable'
      ? 'p-3.5'
      : themeCard.cardPadding === 'compact'
        ? 'p-2'
        : '';

  const hoverAnimClass =
    themeCard.hoverAnimation === 'lift'
      ? 'transition-transform duration-300 hover:-translate-y-1'
      : themeCard.hoverAnimation === 'shadow'
        ? 'transition-shadow duration-300 hover:shadow-lg'
        : themeCard.hoverAnimation === 'border'
          ? 'transition-colors duration-200 hover:border-black'
          : '';

  const imageHoverEffect = studioDisplay
    ? studioDisplay.hoverBehavior === 'none'
      ? 'none'
      : 'zoom'
    : themeCard.imageHoverEffect || 'zoom';

  const titleSizeClass =
    themeCard.titleSize === 'sm'
      ? 'text-xs sm:text-[13px]'
      : themeCard.titleSize === 'lg'
        ? 'text-base sm:text-[17px]'
        : 'text-sm sm:text-[15px]';

  const priceSizeClass =
    themeCard.priceSize === 'sm'
      ? 'text-xs'
      : themeCard.priceSize === 'lg'
        ? 'text-base'
        : 'text-sm';

  const saleBadgeClass =
    themeCard.saleBadgeStyle === 'solid'
      ? 'bg-black text-white border border-black'
      : themeCard.saleBadgeStyle === 'outline'
        ? 'bg-transparent text-black border border-black backdrop-blur-sm'
        : 'bg-white/95 text-black border border-black/10';

  const handleOpenProduct = () => {
    if (onSelect) onSelect(product);
    else if (onSelectProduct) onSelectProduct(product);
  };

  const needsVariantSelection =
    product.stock <= 0 || product.sizes.length > 1 || product.colors.length > 1;

  const handleAdd = () => {
    if (addLockRef.current) return;
    if (needsVariantSelection) {
      onQuickView(product);
      return;
    }
    addLockRef.current = true;
    window.setTimeout(() => {
      addLockRef.current = false;
    }, 350);

    if (onQuickAdd) {
      onQuickAdd(product);
    } else if (onAddToCart) {
      const defaultColor: ProductColor = product.colors[0] || {
        name: 'Obsidian Black',
        hex: '#141414',
      };
      const defaultSize = product.sizes[0] || 'M';
      onAddToCart(product, defaultColor, defaultSize, 1);
    }

    setJustAdded(true);
    if (addTimerRef.current) window.clearTimeout(addTimerRef.current);
    addTimerRef.current = window.setTimeout(() => {
      setJustAdded(false);
    }, 1300);
  };

  const primaryImage = primaryPres.url || product.images?.[0] || product.imageUrl;
  const totalImages = product.images?.length || 0;
  const preferredHoverIdx =
    studioDisplay && typeof studioDisplay.hoverImageIndex === 'number'
      ? studioDisplay.hoverImageIndex
      : 1;
  const resolvedHoverIdx =
    totalImages > 1
      ? preferredHoverIdx > 0 && preferredHoverIdx < totalImages
        ? preferredHoverIdx
        : 1
      : -1;
  const secondaryPres =
    resolvedHoverIdx > 0 ? resolveProductImagePresentation(product, resolvedHoverIdx) : null;
  const secondaryImage =
    resolvedHoverIdx > 0 ? secondaryPres?.url || product.images?.[resolvedHoverIdx] : undefined;

  const isOutOfStock = product.stock <= 0;
  const hasDiscount =
    typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price;
  const discountPct =
    hasDiscount && product.compareAtPrice
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  const allowSecondarySwap = studioDisplay
    ? studioDisplay.hoverBehavior === 'secondary-image' && Boolean(secondaryImage)
    : Boolean(secondaryImage) && imageHoverEffect !== 'none';
  const allowHoverZoom = studioDisplay
    ? studioDisplay.hoverBehavior === 'zoom' ||
      (studioDisplay.hoverBehavior === 'secondary-image' && !secondaryImage)
    : imageHoverEffect === 'zoom';

  const primaryImageHoverClass =
    allowSecondarySwap && hovered
      ? 'opacity-0'
      : allowHoverZoom
        ? 'opacity-100 group-hover:scale-[1.03]'
        : 'opacity-100';

  const outerStyle: React.CSSProperties = {
    '--cs-stagger-index': staggerIndex,
    ...(cardPadding && themeCard.bg ? { backgroundColor: themeCard.bg } : {}),
    ...(cardPadding && themeCard.showBorder !== false && themeCard.border
      ? { border: `1px solid ${themeCard.border}` }
      : {}),
  } as React.CSSProperties;

  const metaLine = [
    showCategory ? product.categoryName : null,
    showSku ? product.sku : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article
      data-preview-viewport={forceViewport}
      className={`cs-product-card group flex flex-col ${cardPadding} ${hoverAnimClass}`}
      style={outerStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Media Frame */}
      <div
        className={`relative ${getAspectClass(aspectRatio)} w-full bg-[#F5F5F5] overflow-hidden ${
          themeCard.showBorder === false ? '' : 'border border-[#EFEFEF]'
        }`}
        style={{
          ...(studioDisplay ? { backgroundColor: primaryPres.backgroundColor } : {}),
          ...(themeCard.showBorder !== false && themeCard.border && !cardPadding
            ? { borderColor: themeCard.border }
            : {}),
        }}
      >
        <button
          type="button"
          onClick={handleOpenProduct}
          aria-label={`View ${product.name}`}
          className="block w-full h-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          {/* Primary Image */}
          <div
            className={`cs-product-media w-full h-full transition-all duration-500 ease-out ${primaryImageHoverClass}`}
          >
            <GarmentVisual
              silhouette={product.silhouette}
              colorHex={product.colors[0]?.hex}
              imageUrl={primaryImage}
              alt={product.name}
              objectFit={primaryPres.objectFit}
              objectPosition={primaryPres.desktopObjectPosition}
              mobileObjectPosition={primaryPres.mobileObjectPosition}
              backgroundColor={primaryPres.backgroundColor}
              imageScale={primaryPres.scale}
              transformOrigin={primaryPres.transformOrigin}
              imageFilterCss={primaryPres.filterCss}
              imageTransformCss={primaryPres.fallbackTransformCss}
            />
          </div>

          {/* Secondary Hover Angle (only when real gallery has 2+ photos) */}
          {allowSecondarySwap && secondaryImage && secondaryPres && (
            <div
              className={`absolute inset-0 w-full h-full transition-opacity duration-500 ease-out ${
                hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <GarmentVisual
                silhouette={product.silhouette}
                colorHex={product.colors[0]?.hex}
                imageUrl={secondaryImage}
                alt={`${product.name} alternate view`}
                objectFit={secondaryPres.objectFit}
                objectPosition={secondaryPres.desktopObjectPosition}
                mobileObjectPosition={secondaryPres.mobileObjectPosition}
                backgroundColor={secondaryPres.backgroundColor}
                imageScale={secondaryPres.scale}
                transformOrigin={secondaryPres.transformOrigin}
                imageFilterCss={secondaryPres.filterCss}
                imageTransformCss={secondaryPres.fallbackTransformCss}
              />
            </div>
          )}
        </button>

        {/* Minimal Editorial Tag */}
        {showBadges && (product.tag || isOutOfStock || (hasDiscount && showSalePrice)) && (
          <span
            className={`absolute top-3 left-3 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] pointer-events-none ${saleBadgeClass}`}
          >
            {isOutOfStock
              ? 'Made to Order'
              : product.tag || (discountPct > 0 ? `Save ${discountPct}%` : 'Sale')}
          </span>
        )}

        {/* Wishlist Heart Toggle */}
        {showWishlist && onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            aria-pressed={isWishlisted}
            className="absolute top-2.5 right-2.5 w-9 h-9 bg-white/90 hover:bg-white border border-black/10 flex items-center justify-center text-black transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 stroke-[1.7] transition-colors ${
                isWishlisted ? 'fill-black text-black' : 'text-black'
              }`}
            />
          </button>
        )}

        {/* Desktop Quick Actions Bar on Hover */}
        {(showQuickView || onQuickAdd || onAddToCart) && (
          <div
            className={`hidden sm:grid ${
              showQuickView && (onQuickAdd || onAddToCart) ? 'grid-cols-2' : 'grid-cols-1'
            } gap-px bg-black/10 absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200`}
          >
            {showQuickView && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickView(product);
                }}
                className="bg-white/95 hover:bg-white text-black py-2.5 px-2 text-[10px] font-mono uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>Quick View</span>
              </button>
            )}
            {(onQuickAdd || onAddToCart) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdd();
                }}
                className="bg-black hover:bg-neutral-800 text-white py-2.5 px-2 text-[10px] font-mono uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>Add to Bag</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Unboxed Clean Product Metadata */}
      <div className="pt-3.5 flex-1 flex flex-col justify-between gap-2">
        <div>
          {metaLine && (
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 truncate">
              {metaLine}
            </p>
          )}
          <button
            type="button"
            onClick={handleOpenProduct}
            className={`mt-1 text-left font-display ${titleSizeClass} font-medium text-black leading-snug line-clamp-2 hover:underline underline-offset-4 cursor-pointer`}
          >
            {product.name}
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            {showPrice ? (
              <div className="min-w-0 flex flex-col">
                <div className="flex items-baseline gap-2 font-mono tabular-nums">
                  <span className={`${priceSizeClass} font-semibold text-black`}>
                    {formatINR(product.price, currencySymbol)}
                  </span>
                  {showSalePrice && hasDiscount && product.compareAtPrice && (
                    <span className="text-xs text-neutral-400 line-through">
                      {formatINR(product.compareAtPrice, currencySymbol)}
                    </span>
                  )}
                </div>
                {!minimal && (
                  <span className="text-[10px] font-mono text-neutral-500 tabular-nums whitespace-nowrap">
                    MOQ {product.moq}
                  </span>
                )}
              </div>
            ) : (
              <div />
            )}

            {(onQuickAdd || onAddToCart) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAdd();
                }}
                aria-label={
                  justAdded
                    ? `${product.name} added to bag`
                    : needsVariantSelection
                      ? `Select size or colour for ${product.name}`
                      : `Add ${product.name} to bag`
                }
                title={
                  needsVariantSelection
                    ? 'Select variant & add to bag'
                    : 'Quick add 1 unit to bag'
                }
                className={`h-8 px-2.5 border inline-flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer shrink-0 ${
                  justAdded
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-black border-[#D8D8D8] hover:bg-black hover:text-white hover:border-black'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2]" />
                    <span>Added</span>
                  </>
                ) : (
                  <Plus className="w-3.5 h-3.5 stroke-[1.9]" />
                )}
              </button>
            )}
          </div>

          {!minimal && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5 min-w-0">
                {product.colors.slice(0, 4).map((color) => (
                  <span
                    key={color.name}
                    title={color.name}
                    className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: color.hex }}
                  />
                ))}
                {product.colors.length > 4 && (
                  <span className="text-[10px] font-mono text-neutral-400">
                    +{product.colors.length - 4}
                  </span>
                )}
              </div>

              {product.sizes.length > 0 && (
                <span className="text-[10px] font-mono text-neutral-500 truncate">
                  {product.sizes[0]}–{product.sizes[product.sizes.length - 1]}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
