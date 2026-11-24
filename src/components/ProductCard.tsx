import React, { useState } from 'react';
import { Eye, Heart, Plus, Check } from 'lucide-react';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { Product, ProductColor } from '../types';

interface ProductCardProps {
  product: Product;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, quantity?: number) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isWishlisted = false,
  onToggleWishlist,
  onSelectProduct,
  onQuickView,
  onAddToCart,
}) => {
  const [selectedColor, setSelectedColor] = useState<ProductColor>(product.colors[0]);
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M'
  );
  const [justAdded, setJustAdded] = useState(false);

  const handleQuickAdd = (e: React.MouseEvent, sizeOverride?: string) => {
    e.stopPropagation();
    const chosenSize = sizeOverride || selectedSize;
    setSelectedSize(chosenSize);
    onAddToCart(product, selectedColor, chosenSize, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1200);
  };

  return (
    <article className="group flex flex-col bg-white transition-transform duration-200 hover:-translate-y-0.5">
      {/* Studio Portrait Visual Container (3:4 SNITCH proportion) */}
      <div
        onClick={() => onSelectProduct(product)}
        className="relative aspect-[3/4] w-full bg-[#F8F8F8] overflow-hidden cursor-pointer border border-[#EFEFEF]"
      >
        <div className="w-full h-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
          <GarmentVisual
            silhouette={product.silhouette}
            colorHex={selectedColor?.hex}
            accentHex={selectedColor?.accentHex}
            imageUrl={product.images?.[0] || product.imageUrl}
            alt={`${product.name} in ${selectedColor?.name || 'default'}`}
          />
        </div>

        {/* Single subtle text tag if present (zero pill spam) */}
        {product.tag && (
          <span className="absolute top-3 left-3 text-[10px] font-mono uppercase tracking-[0.14em] text-black bg-white/92 px-2 py-1">
            {product.tag}
          </span>
        )}

        {/* Quick View & Wishlist triggers */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product.id);
              }}
              aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
              className={`w-9 h-9 flex items-center justify-center transition-all duration-200 cursor-pointer ${
                isWishlisted
                  ? 'bg-black text-white opacity-100'
                  : 'bg-white/92 text-black opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 stroke-[1.75] ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 bg-white/92 text-black flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 hover:bg-black hover:text-white cursor-pointer"
          >
            <Eye className="w-4 h-4 stroke-[1.75]" />
          </button>
        </div>

        {/* SNITCH-inspired Quick Size Bar on Hover */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-0 bottom-0 bg-white/95 backdrop-blur-sm border-t border-black/10 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-200 ease-out"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
              Quick Add Size
            </span>
            <span className="text-[10px] font-mono text-neutral-500">
              MOQ {product.moq} (Bulk)
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {product.sizes.slice(0, 6).map((size) => (
              <button
                key={size}
                type="button"
                onClick={(e) => handleQuickAdd(e, size)}
                className={`flex-1 min-w-[32px] h-7 text-[11px] font-mono transition-colors cursor-pointer ${
                  selectedSize === size
                    ? 'bg-black text-white'
                    : 'bg-[#F8F8F8] text-black hover:bg-black hover:text-white'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Product Metadata & Actions */}
      <div className="pt-3.5 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-500">
            <span className="uppercase tracking-[0.1em] truncate">{product.categoryName}</span>
            <span className="font-mono shrink-0">{product.gsm}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectProduct(product)}
            className="mt-1 text-left w-full cursor-pointer"
          >
            <h3 className="text-[15px] font-medium text-black leading-snug line-clamp-2 group-hover:underline underline-offset-4">
              {product.name}
            </h3>
          </button>

          {/* Price Baseline */}
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-sm font-medium text-black">{formatINR(product.price)}</span>
            {product.compareAtPrice && (
              <span className="text-xs text-neutral-400 line-through">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
          </div>
        </div>

        {/* Swatches + Direct Add Row */}
        <div className="mt-3 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label="Color options">
            {product.colors.map((color) => {
              const active = selectedColor?.name === color.name;
              return (
                <button
                  key={color.name}
                  type="button"
                  title={color.name}
                  aria-label={`Select color ${color.name}`}
                  onClick={() => setSelectedColor(color)}
                  className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                    active ? 'ring-1 ring-black ring-offset-2 border-black/40 scale-105' : 'border-black/20 hover:scale-110'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              );
            })}
            <span className="hidden sm:inline ml-1 text-[11px] text-neutral-500 truncate max-w-[90px]">
              {selectedColor?.name}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => handleQuickAdd(e)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium tracking-[0.04em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              justAdded
                ? 'bg-neutral-900 text-white'
                : 'text-black border border-black/20 hover:bg-black hover:text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3 h-3" />
                Added
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" />
                Add
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
