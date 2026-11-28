import React, { useEffect, useState } from 'react';
import { X, ArrowRight, Check, Minus, Plus } from 'lucide-react';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { Product, ProductColor } from '../types';
import { resolveProductImagePresentation } from '../lib/productImageStudio';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, quantity: number) => void;
  onViewFullProduct: (product: Product) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onViewFullProduct,
}) => {
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('M');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedColor(product.colors[0]);
      setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M');
      setQuantity(1);
      setAdded(false);
    }
  }, [product]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (product) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product || !selectedColor) return null;

  const handleAdd = () => {
    onAddToCart(product, selectedColor, selectedSize, quantity);
    setAdded(true);
    window.setTimeout(() => {
      setAdded(false);
      onClose();
    }, 650);
  };

  return (
    <div
      className="cs-backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="cs-modal-pop relative z-10 w-full max-w-4xl bg-white border border-black/15 shadow-2xl grid grid-cols-1 md:grid-cols-12 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-4 right-4 z-20 w-10 h-10 bg-white border border-black/10 text-black flex items-center justify-center hover:bg-black hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Garment Preview */}
        {(() => {
          const pres = resolveProductImagePresentation(product, 0);
          return (
            <div
              className="md:col-span-6 bg-[#F8F8F8] aspect-[3/4] md:aspect-auto md:min-h-[520px]"
              style={{ backgroundColor: pres.backgroundColor }}
            >
              <GarmentVisual
                silhouette={product.silhouette}
                colorHex={selectedColor.hex}
                accentHex={selectedColor.accentHex}
                imageUrl={pres.url || product.images?.[0] || product.imageUrl}
                alt={`${product.name} in ${selectedColor.name}`}
                objectFit={pres.objectFit}
                objectPosition={pres.desktopObjectPosition}
                mobileObjectPosition={pres.mobileObjectPosition}
                backgroundColor={pres.backgroundColor}
                imageScale={pres.scale}
                transformOrigin={pres.transformOrigin}
                imageFilterCss={pres.filterCss}
                imageTransformCss={pres.fallbackTransformCss}
              />
            </div>
          );
        })()}

        {/* Right Purchase Controls */}
        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span className="uppercase tracking-[0.12em]">{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h2 className="mt-2 font-display text-2xl font-semibold text-black leading-tight text-balance">
              {product.name}
            </h2>

            <div className="mt-3 flex items-baseline gap-3 font-mono tabular-nums">
              <span className="text-xl font-medium text-black">{formatINR(product.price)}</span>
              {product.compareAtPrice && (
                <span className="text-sm text-neutral-400 line-through">
                  {formatINR(product.compareAtPrice)}
                </span>
              )}
              <span className="text-xs text-neutral-500 font-sans">Incl. all taxes</span>
            </div>

            <p className="mt-4 text-sm text-neutral-600 leading-relaxed">{product.description}</p>

            <div className="mt-4 py-3 border-y border-[#ECECEC] flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-600">
              <span>{product.fabric}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.gsm}</span>
              <span aria-hidden="true">·</span>
              <span>{product.fit}</span>
            </div>

            {/* Color Selection */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-medium text-black">Color</span>
                <span className="text-neutral-500">{selectedColor.name}</span>
              </div>
              <div className="flex items-center gap-2.5">
                {product.colors.map((color) => {
                  const active = color.name === selectedColor.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      aria-label={color.name}
                      className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-black ring-offset-2 border-black/30' : 'border-black/20'
                      }`}
                      style={{ backgroundColor: color.hex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Size Selection */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-medium text-black">Size</span>
                <span className="text-neutral-500 font-mono">Selected: {selectedSize}</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`h-10 text-xs font-mono border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-black border-[#E0E0E0] hover:border-black'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="mt-7 pt-5 border-t border-[#ECECEC] space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="flex items-center justify-between sm:justify-start border border-[#D4D4D4] h-11 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-10 h-full flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="w-10 h-full flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 h-11 px-4 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {added ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added to Bag
                  </>
                ) : (
                  <>Add to Bag — {formatINR(product.price * quantity)}</>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onViewFullProduct(product);
              }}
              className="w-full py-2.5 text-xs font-medium text-neutral-700 hover:text-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>View full product specifications &amp; size guide</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
