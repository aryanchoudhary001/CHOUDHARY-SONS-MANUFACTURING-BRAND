import React, { useState } from 'react';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Product, ProductColor } from '../types';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';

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
}) => {
  const [hovered, setHovered] = useState(false);

  const handleOpenProduct = () => {
    if (onSelect) onSelect(product);
    else if (onSelectProduct) onSelectProduct(product);
  };

  const handleAdd = () => {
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
  };

  const primaryImage = product.images?.[0] || product.imageUrl;
  const secondaryImage =
    product.images && product.images.length > 1 ? product.images[1] : undefined;

  const isOutOfStock = product.stock <= 0;
  const hasDiscount =
    typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price;

  return (
    <article
      className="cs-product-card group flex flex-col"
      style={{ '--cs-stagger-index': staggerIndex } as React.CSSProperties}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Editorial 3:4 Media Frame */}
      <div className="relative aspect-[3/4] w-full bg-[#F5F5F5] overflow-hidden border border-[#EFEFEF]">
        <button
          type="button"
          onClick={handleOpenProduct}
          aria-label={`View ${product.name}`}
          className="block w-full h-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
        >
          {/* Primary Image */}
          <div
            className={`cs-product-media w-full h-full transition-all duration-500 ease-out ${
              secondaryImage && hovered ? 'opacity-0' : 'opacity-100 group-hover:scale-[1.03]'
            }`}
          >
            <GarmentVisual
              silhouette={product.silhouette}
              colorHex={product.colors[0]?.hex}
              imageUrl={primaryImage}
              alt={product.name}
            />
          </div>

          {/* Secondary Hover Angle (only when real gallery has 2+ photos) */}
          {secondaryImage && (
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
              />
            </div>
          )}
        </button>

        {/* Minimal Editorial Tag (sharp corner, no pill clutter) */}
        {(product.tag || isOutOfStock) && (
          <span className="absolute top-3 left-3 px-2 py-0.5 bg-white/95 text-black text-[10px] font-mono uppercase tracking-[0.14em] border border-black/10 pointer-events-none">
            {isOutOfStock ? 'Made to Order' : product.tag}
          </span>
        )}

        {/* Wishlist Heart Toggle */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={
              isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`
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
        <div className="hidden sm:grid grid-cols-2 gap-px bg-black/10 absolute inset-x-3 bottom-3 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200">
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
        </div>
      </div>

      {/* Unboxed Clean Product Metadata */}
      <div className="pt-3.5 flex-1 flex flex-col justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 truncate">
            {product.categoryName} · {product.sku}
          </p>
          <button
            type="button"
            onClick={handleOpenProduct}
            className="mt-1 text-left font-display text-sm sm:text-[15px] font-medium text-black leading-snug line-clamp-2 hover:underline underline-offset-4 cursor-pointer"
          >
            {product.name}
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-sm font-semibold text-black">
                {formatINR(product.price, currencySymbol)}
              </span>
              {hasDiscount && product.compareAtPrice && (
                <span className="text-xs text-neutral-400 line-through">
                  {formatINR(product.compareAtPrice, currencySymbol)}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-neutral-500 tabular-nums whitespace-nowrap">
              MOQ {product.moq}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {/* Swatches */}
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
        </div>
      </div>
    </article>
  );
};
