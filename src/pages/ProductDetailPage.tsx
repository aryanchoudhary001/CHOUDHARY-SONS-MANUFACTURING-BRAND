import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  Ruler,
  X,
  ZoomIn,
} from 'lucide-react';
import { GarmentVisual } from '../components/GarmentVisual';
import { ProductCard } from '../components/ProductCard';
import { formatINR } from '../data/mockData';
import { normalizeProductImageAngle } from '../lib/cloudinary';
import {
  normalizeProductImageStudio,
  resolveProductImagePresentation,
} from '../lib/productImageStudio';
import { PageRoute, Product, ProductColor } from '../types';

interface ProductDetailPageProps {
  product: Product;
  allProducts: Product[];
  wishlistIds?: string[];
  onToggleWishlist?: (productId: string) => void;
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onAddToCart: (product: Product, color: ProductColor, size: string, quantity?: number) => void;
  onRequestBulkForProduct: (product: Product) => void;
  onNavigate: (route: PageRoute) => void;
}

const SIZE_CHART = [
  { size: 'XS', chest: '36"', shoulder: '16.5"', length: '27.5"' },
  { size: 'S', chest: '38"', shoulder: '17.0"', length: '28.5"' },
  { size: 'M', chest: '40"', shoulder: '17.75"', length: '29.25"' },
  { size: 'L', chest: '42"', shoulder: '18.5"', length: '30.0"' },
  { size: 'XL', chest: '44"', shoulder: '19.25"', length: '30.75"' },
  { size: '2XL', chest: '46"', shoulder: '20.0"', length: '31.5"' },
  { size: '3XL', chest: '48"', shoulder: '20.75"', length: '32.0"' },
];

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  allProducts,
  wishlistIds = [],
  onToggleWishlist,
  onBack,
  onSelectProduct,
  onQuickView,
  onAddToCart,
  onRequestBulkForProduct,
}) => {
  const [selectedColor, setSelectedColor] = useState<ProductColor>(product.colors[0]);
  const [selectedSize, setSelectedSize] = useState<string>(
    product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M'
  );
  const [quantity, setQuantity] = useState(1);
  const [activeView, setActiveView] = useState<'front' | 'detail' | 'spec'>('front');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<string | null>('specs');
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const isWishlisted = wishlistIds.includes(product.id);

  const uploadedImages =
    product.images && product.images.length > 0
      ? product.images
      : product.imageUrl
        ? [product.imageUrl]
        : [];

  const studioConfig = product.imageStudio
    ? normalizeProductImageStudio(product, product.imageStudio)
    : null;
  const displaySettings = studioConfig?.display;
  const thumbnailDisplayMode = displaySettings?.galleryThumbnailMode || 'strip';
  const stageAspectClass =
    displaySettings?.aspectRatio === '4/5'
      ? 'aspect-[4/5]'
      : displaySettings?.aspectRatio === '1/1'
        ? 'aspect-square'
        : displaySettings?.aspectRatio === '4/3'
          ? 'aspect-[4/3]'
          : 'aspect-[3/4]';

  const getPhotoAngleLabel = (idx: number): string => {
    const raw = product.imageAngles?.[idx];
    if (raw && raw.trim()) {
      return normalizeProductImageAngle(raw, idx);
    }
    return idx === 0 ? 'Front View' : `Photo ${idx + 1}`;
  };

  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const goToPrevImage = () => {
    if (uploadedImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev - 1 + uploadedImages.length) % uploadedImages.length);
  };

  const goToNextImage = () => {
    if (uploadedImages.length <= 1) return;
    setActiveImageIndex((prev) => (prev + 1) % uploadedImages.length);
  };

  const scrollThumbStrip = (direction: -1 | 1) => {
    if (!thumbStripRef.current) return;
    thumbStripRef.current.scrollBy({ left: direction * 240, behavior: 'smooth' });
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndXRef.current = null;
    touchStartXRef.current = e.targetTouches[0]?.clientX ?? null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    touchEndXRef.current = e.targetTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = () => {
    if (touchStartXRef.current === null || touchEndXRef.current === null) return;
    const distance = touchStartXRef.current - touchEndXRef.current;
    const SWIPE_THRESHOLD = 40;
    if (distance > SWIPE_THRESHOLD) {
      goToNextImage();
    } else if (distance < -SWIPE_THRESHOLD) {
      goToPrevImage();
    }
    touchStartXRef.current = null;
    touchEndXRef.current = null;
  };

  useEffect(() => {
    setSelectedColor(product.colors[0]);
    setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0] || 'M');
    setQuantity(1);
    setActiveView('front');
    setActiveImageIndex(0);
    setAddedFeedback(false);
  }, [product]);

  useEffect(() => {
    if (activeImageIndex >= uploadedImages.length && uploadedImages.length > 0) {
      setActiveImageIndex(0);
    }
  }, [uploadedImages.length, activeImageIndex]);

  useEffect(() => {
    const activeThumb = thumbStripRef.current?.querySelector<HTMLElement>(
      `[data-thumb-idx="${activeImageIndex}"]`
    );
    activeThumb?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeImageIndex]);

  const relatedProducts = allProducts
    .filter((p) => p.id !== product.id && (p.categorySlug === product.categorySlug || p.featured))
    .slice(0, 4);

  const handleAdd = () => {
    onAddToCart(product, selectedColor, selectedSize, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1500);
  };

  return (
    <div className="bg-white min-h-screen">
      {/* Breadcrumb Bar */}
      <div className="border-b border-[#EFEFEF]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 hover:text-black cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Products</span>
          </button>
          <div className="text-xs text-neutral-500 flex items-center gap-2 truncate">
            <span>{product.categoryName}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-black">{product.sku}</span>
          </div>
        </div>
      </div>

      {/* Main Sticky Gallery + Contiguous Purchase Module */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-start">
          {/* Left Sticky Gallery */}
          <div className="lg:col-span-7 min-w-0 w-full lg:sticky lg:top-24 space-y-4">
            {uploadedImages.length > 0 ? (
              <>
                {/* Main Horizontal Sliding Image Viewer with Touch/Swipe & Keyboard Support */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-roledescription="carousel"
                  aria-label={`${product.name} photograph gallery`}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') goToPrevImage();
                    if (e.key === 'ArrowRight') goToNextImage();
                  }}
                  onTouchStart={handleTouchStart}
                  onTouchMove={handleTouchMove}
                  onTouchEnd={handleTouchEnd}
                  className={`cs-gallery-stage relative ${stageAspectClass} max-h-[720px] w-full bg-[#F8F8F8] border border-[#ECECEC] overflow-hidden select-none focus:outline-none focus:ring-1 focus:ring-black`}
                  style={
                    displaySettings?.backgroundColor
                      ? { backgroundColor: displaySettings.backgroundColor }
                      : undefined
                  }
                >
                  <div
                    className="cs-gallery-track flex h-full w-full transition-transform duration-300 ease-out"
                    style={{ transform: `translateX(-${activeImageIndex * 100}%)` }}
                  >
                    {uploadedImages.map((url, idx) => {
                      const pres = resolveProductImagePresentation(product, idx);
                      const combinedTransform = [
                        pres.scale !== 1 ? `scale(${pres.scale})` : '',
                        pres.fallbackTransformCss || '',
                      ]
                        .filter(Boolean)
                        .join(' ');
                      const slideImgStyle: React.CSSProperties = {
                        '--cs-obj-pos-desktop': pres.desktopObjectPosition,
                        '--cs-obj-pos-mobile': pres.mobileObjectPosition,
                        transformOrigin: pres.transformOrigin,
                        ...(combinedTransform ? { transform: combinedTransform } : {}),
                        ...(pres.filterCss ? { filter: pres.filterCss } : {}),
                      } as React.CSSProperties;

                      return (
                        <div
                          key={`${url}-${idx}`}
                          className="w-full h-full shrink-0 flex items-center justify-center bg-[#F8F8F8] overflow-hidden"
                          style={{ backgroundColor: pres.backgroundColor || '#F8F8F8' }}
                        >
                          <img
                            src={pres.url || url}
                            alt={`${product.name} — ${getPhotoAngleLabel(idx)}`}
                            referrerPolicy="no-referrer"
                            draggable={false}
                            style={slideImgStyle}
                            className={`w-full h-full cs-responsive-object-pos ${
                              pres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Selected Angle Label & Position Counter */}
                  <div className="absolute top-3 left-3 bg-white/95 border border-black/15 px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.1em] text-black shadow-xs">
                    {getPhotoAngleLabel(activeImageIndex)} · {activeImageIndex + 1} /{' '}
                    {uploadedImages.length}
                  </div>

                  {/* Click-to-Zoom Original Photo Trigger */}
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Inspect full-resolution photograph"
                    className="absolute top-3 right-3 w-9 h-9 bg-white/95 border border-black/15 text-black inline-flex items-center justify-center hover:bg-black hover:text-white transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>

                  {uploadedImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={goToPrevImage}
                        aria-label="Previous product photograph"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/92 border border-black/15 text-black inline-flex items-center justify-center hover:bg-black hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={goToNextImage}
                        aria-label="Next product photograph"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/92 border border-black/15 text-black inline-flex items-center justify-center hover:bg-black hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      {/* Bottom slide position indicator dots (mobile swipe cue) */}
                      <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                        {uploadedImages.map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-1 transition-all ${
                              activeImageIndex === idx ? 'w-6 bg-black' : 'w-2 bg-black/25'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Gallery Thumbnails (Strip / Grid / Compact mode controlled by Image Studio) */}
                {uploadedImages.length > 1 && thumbnailDisplayMode === 'grid' && (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
                    {uploadedImages.map((url, idx) => {
                      const angleLabel = getPhotoAngleLabel(idx);
                      const isSelected = activeImageIndex === idx;
                      const pres = resolveProductImagePresentation(product, idx);
                      return (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          data-thumb-idx={idx}
                          onClick={() => setActiveImageIndex(idx)}
                          className={`text-left overflow-hidden transition-all cursor-pointer ${
                            isSelected
                              ? 'border-2 border-black bg-white'
                              : 'border border-[#E5E5E5] bg-[#FAFAFA] hover:border-neutral-400'
                          }`}
                        >
                          <div
                            className="aspect-[3/4] overflow-hidden bg-[#F4F4F4]"
                            style={{ backgroundColor: pres.backgroundColor || '#F4F4F4' }}
                          >
                            <img
                              src={pres.url || url}
                              alt={`${product.name} — ${angleLabel}`}
                              referrerPolicy="no-referrer"
                              style={{
                                objectPosition: pres.desktopObjectPosition,
                                ...(pres.filterCss ? { filter: pres.filterCss } : {}),
                                ...(pres.fallbackTransformCss ? { transform: pres.fallbackTransformCss } : {}),
                              }}
                              className={`w-full h-full ${
                                pres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                              }`}
                            />
                          </div>
                          <p className="px-2 py-1.5 text-[10px] font-mono text-neutral-800 truncate">
                            {angleLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {uploadedImages.length > 1 && thumbnailDisplayMode === 'compact' && (
                  <div className="flex flex-wrap items-center gap-2">
                    {uploadedImages.map((url, idx) => {
                      const angleLabel = getPhotoAngleLabel(idx);
                      const isSelected = activeImageIndex === idx;
                      const pres = resolveProductImagePresentation(product, idx);
                      return (
                        <button
                          key={`${url}-${idx}`}
                          type="button"
                          data-thumb-idx={idx}
                          onClick={() => setActiveImageIndex(idx)}
                          title={angleLabel}
                          className={`w-14 h-16 overflow-hidden transition-all cursor-pointer ${
                            isSelected
                              ? 'border-2 border-black bg-white'
                              : 'border border-[#E5E5E5] bg-[#FAFAFA] hover:border-neutral-400'
                          }`}
                        >
                          <img
                            src={pres.url || url}
                            alt={`${product.name} — ${angleLabel}`}
                            referrerPolicy="no-referrer"
                            style={{
                              objectPosition: pres.desktopObjectPosition,
                              ...(pres.filterCss ? { filter: pres.filterCss } : {}),
                            }}
                            className={`w-full h-full ${
                              pres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}

                {uploadedImages.length > 1 && thumbnailDisplayMode === 'strip' && (
                  <div className="relative flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => scrollThumbStrip(-1)}
                      aria-label="Scroll thumbnails left"
                      className="hidden sm:inline-flex w-8 h-16 shrink-0 border border-[#E0E0E0] bg-white text-black items-center justify-center hover:border-black transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div
                      ref={thumbStripRef}
                      className="flex-1 flex items-stretch gap-2.5 overflow-x-auto scroll-smooth pb-1"
                    >
                      {uploadedImages.map((url, idx) => {
                        const angleLabel = getPhotoAngleLabel(idx);
                        const isSelected = activeImageIndex === idx;
                        const pres = resolveProductImagePresentation(product, idx);
                        return (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            data-thumb-idx={idx}
                            onClick={() => setActiveImageIndex(idx)}
                            className={`w-24 sm:w-28 shrink-0 text-left overflow-hidden transition-all cursor-pointer ${
                              isSelected
                                ? 'border-2 border-black bg-white'
                                : 'border border-[#E5E5E5] bg-[#FAFAFA] hover:border-neutral-400'
                            }`}
                          >
                            <div
                              className="aspect-[3/4] overflow-hidden bg-[#F4F4F4]"
                              style={{ backgroundColor: pres.backgroundColor || '#F4F4F4' }}
                            >
                              <img
                                src={pres.url || url}
                                alt={`${product.name} — ${angleLabel}`}
                                referrerPolicy="no-referrer"
                                style={{
                                  objectPosition: pres.desktopObjectPosition,
                                  ...(pres.filterCss ? { filter: pres.filterCss } : {}),
                                  ...(pres.fallbackTransformCss ? { transform: pres.fallbackTransformCss } : {}),
                                }}
                                className={`w-full h-full ${
                                  pres.objectFit === 'contain' ? 'object-contain' : 'object-cover'
                                }`}
                              />
                            </div>
                            <p className="px-2 py-1.5 text-[10px] font-mono text-neutral-800 truncate">
                              {angleLabel}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollThumbStrip(1)}
                      aria-label="Scroll thumbnails right"
                      className="hidden sm:inline-flex w-8 h-16 shrink-0 border border-[#E0E0E0] bg-white text-black items-center justify-center hover:border-black transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="cs-gallery-stage aspect-[3/4] max-h-[720px] w-full bg-[#F8F8F8] border border-[#ECECEC] overflow-hidden">
                  <GarmentVisual
                    silhouette={product.silhouette}
                    colorHex={selectedColor?.hex}
                    accentHex={selectedColor?.accentHex}
                    viewMode={activeView}
                    alt={`${product.name} — ${activeView} view`}
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'front', label: '01. Studio Silhouette' },
                      { id: 'detail', label: '02. Textile & Seam' },
                      { id: 'spec', label: '03. Pattern Block' },
                    ] as const
                  ).map((thumb) => (
                    <button
                      key={thumb.id}
                      type="button"
                      onClick={() => setActiveView(thumb.id)}
                      className={`border text-left transition-colors cursor-pointer ${
                        activeView === thumb.id
                          ? 'border-black bg-white'
                          : 'border-[#E5E5E5] bg-[#FAFAFA] hover:border-neutral-400'
                      }`}
                    >
                      <div className="aspect-[4/3] overflow-hidden">
                        <GarmentVisual
                          silhouette={product.silhouette}
                          colorHex={selectedColor?.hex}
                          accentHex={selectedColor?.accentHex}
                          viewMode={thumb.id}
                          alt={thumb.label}
                        />
                      </div>
                      <p className="px-3 py-2 text-[11px] font-mono text-neutral-700 truncate">
                        {thumb.label}
                      </p>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span className="uppercase tracking-[0.14em]">{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
                {product.tag && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-black font-medium">{product.tag}</span>
                  </>
                )}
              </div>

              <h1 className="mt-2.5 font-display text-3xl sm:text-4xl font-semibold text-black leading-tight text-balance">
                {product.name}
              </h1>

              <div className="mt-4 flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-2xl font-semibold text-black">
                  {formatINR(product.price)}
                </span>
                {product.compareAtPrice && (
                  <span className="text-base text-neutral-400 line-through">
                    {formatINR(product.compareAtPrice)}
                  </span>
                )}
                <span className="text-xs font-sans text-neutral-500">
                  Single-unit retail · Bulk tiers from {product.moq} units
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-[15px] text-neutral-600 leading-relaxed">
              {product.description}
            </p>

            {/* Quick Spec Strip */}
            <div className="grid grid-cols-3 border-y border-[#E5E5E5] py-4 gap-4 text-xs">
              <div>
                <p className="font-mono uppercase text-[10px] tracking-[0.12em] text-neutral-500">
                  Weight
                </p>
                <p className="mt-1 font-medium text-black font-mono">{product.gsm}</p>
              </div>
              <div>
                <p className="font-mono uppercase text-[10px] tracking-[0.12em] text-neutral-500">
                  Silhouette
                </p>
                <p className="mt-1 font-medium text-black">{product.fit}</p>
              </div>
              <div>
                <p className="font-mono uppercase text-[10px] tracking-[0.12em] text-neutral-500">
                  Availability
                </p>
                <p className="mt-1 font-medium text-black">
                  {product.inStock ? 'Ready Stock & MTO' : 'Made to Order'}
                </p>
              </div>
            </div>

            {/* Color Selection */}
            <div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="font-semibold uppercase tracking-[0.1em] text-black">
                  Colourway
                </span>
                <span className="text-neutral-600">{selectedColor?.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {product.colors.map((color) => {
                  const active = selectedColor?.name === color.name;
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`flex items-center gap-2.5 px-3 py-2 border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-black bg-[#F8F8F8] font-medium text-black'
                          : 'border-[#E0E0E0] text-neutral-600 hover:border-black'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span>{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Selection */}
            <div>
              <div className="flex items-center justify-between text-xs mb-3">
                <span className="font-semibold uppercase tracking-[0.1em] text-black">
                  Select Size
                </span>
                <button
                  type="button"
                  onClick={() => setShowSizeGuide(true)}
                  className="inline-flex items-center gap-1.5 text-neutral-600 hover:text-black underline underline-offset-4 cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Size Guide</span>
                </button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`h-11 text-xs font-mono border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-black text-white border-black font-medium'
                        : 'bg-white text-black border-[#DCDCDC] hover:border-black'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Primary Purchase CTAs */}
            <div className="pt-2 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="flex items-center justify-between sm:justify-start border border-[#D4D4D4] h-12 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-full flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-12 text-center text-sm font-mono tabular-nums">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="w-11 h-full flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="flex-1 h-12 px-4 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] hover:bg-neutral-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="w-4 h-4" />
                      Added to Bag
                    </>
                  ) : (
                    <>Add to Bag — {formatINR(product.price * quantity)}</>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onRequestBulkForProduct(product)}
                  className="flex-1 min-h-12 px-3 sm:px-4 py-2 border border-black text-black text-[11px] sm:text-xs font-semibold uppercase tracking-[0.1em] sm:tracking-[0.14em] hover:bg-[#F8F8F8] transition-colors cursor-pointer"
                >
                  Request Bulk / Custom Quote ({product.moq}+ Units)
                </button>
                {onToggleWishlist && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(product.id)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    title={isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
                    className={`w-12 h-12 shrink-0 border inline-flex items-center justify-center transition-colors cursor-pointer ${
                      isWishlisted
                        ? 'border-black bg-black text-white'
                        : 'border-[#D4D4D4] text-black hover:border-black'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                  </button>
                )}
              </div>
            </div>

            {/* Accordions: Specifications, Care, Institutional Branding */}
            <div className="pt-4 border-t border-[#E5E5E5] divide-y divide-[#E5E5E5]">
              {[
                {
                  id: 'specs',
                  title: 'Fabric & Construction Details',
                  content: (
                    <div className="space-y-3 text-sm text-neutral-600">
                      <p>
                        <strong className="text-black font-medium">Composition:</strong> {product.fabric} ({product.gsm})
                      </p>
                      <ul className="space-y-1.5 list-disc pl-4">
                        {product.features.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </div>
                  ),
                },
                {
                  id: 'branding',
                  title: 'Custom Embroidery & Bulk Program Options',
                  content: (
                    <p className="text-sm text-neutral-600 leading-relaxed">
                      Available for institutional customisation starting at {product.moq} units. Options include computerised chest or sleeve logo embroidery, custom Pantone trim matching, woven brand neck labels, and pre-production graded size trials.
                    </p>
                  ),
                },
                {
                  id: 'care',
                  title: 'Garment Care & Maintenance',
                  content: (
                    <ul className="space-y-1.5 text-sm text-neutral-600 list-disc pl-4">
                      {product.careInstructions.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  ),
                },
              ].map((section) => {
                const open = openAccordion === section.id;
                return (
                  <div key={section.id}>
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(open ? null : section.id)}
                      className="w-full py-4 flex items-center justify-between text-left cursor-pointer"
                    >
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                        {section.title}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && <div className="pb-5">{section.content}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Related Products */}
      <section className="py-16 bg-[#F8F8F8] border-t border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-black mb-8">
            Complementary Uniform Styles
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
            {relatedProducts.map((rel) => (
              <div key={rel.id} className="bg-white p-2.5 sm:p-3.5 border border-[#EBEBEB]">
                <ProductCard
                  product={rel}
                  isWishlisted={wishlistIds.includes(rel.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelectProduct={onSelectProduct}
                  onQuickView={onQuickView}
                  onAddToCart={onAddToCart}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Full-Resolution Image Zoom Lightbox */}
      {lightboxOpen && uploadedImages[activeImageIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/92 flex flex-col items-center justify-center p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Product photograph zoom view"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[88vh] flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white pb-3 text-xs font-mono uppercase tracking-[0.14em]">
              <span>
                {product.name} — {getPhotoAngleLabel(activeImageIndex)} ({activeImageIndex + 1}/
                {uploadedImages.length})
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close zoomed photograph"
                className="w-9 h-9 bg-white/10 hover:bg-white/20 text-white inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative w-full flex items-center justify-center bg-black">
              {(() => {
                const activePres = resolveProductImagePresentation(product, activeImageIndex);
                return (
                  <img
                    src={activePres.url || uploadedImages[activeImageIndex]}
                    alt={`${product.name} — ${getPhotoAngleLabel(activeImageIndex)}`}
                    referrerPolicy="no-referrer"
                    style={{
                      ...(activePres.filterCss ? { filter: activePres.filterCss } : {}),
                      ...(activePres.fallbackTransformCss
                        ? { transform: activePres.fallbackTransformCss }
                        : {}),
                    }}
                    className="max-h-[78vh] max-w-full object-contain"
                  />
                );
              })()}
              {uploadedImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goToPrevImage}
                    aria-label="Previous zoomed photograph"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-black inline-flex items-center justify-center hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goToNextImage}
                    aria-label="Next zoomed photograph"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-black inline-flex items-center justify-center hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Size Guide Modal */}
      {showSizeGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
        >
          <div className="fixed inset-0" onClick={() => setShowSizeGuide(false)} aria-hidden="true" />
          <div className="relative z-10 w-full max-w-lg bg-white border border-black/15 p-6 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E5E5]">
              <h3 className="font-display text-lg font-semibold text-black">
                Garment Measurement Guide
              </h3>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label="Close size guide"
                className="w-8 h-8 inline-flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-neutral-500">
              Standard graded measurements in inches. Custom measurements and fit trials are provided for bulk institutional orders.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-black text-neutral-500 font-mono uppercase">
                    <th className="py-2.5 pr-4">Size</th>
                    <th className="py-2.5 px-4">Chest</th>
                    <th className="py-2.5 px-4">Shoulder</th>
                    <th className="py-2.5 pl-4 text-right">Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF] font-mono tabular-nums">
                  {SIZE_CHART.map((row) => (
                    <tr key={row.size} className="hover:bg-[#F8F8F8]">
                      <td className="py-2.5 pr-4 font-semibold text-black">{row.size}</td>
                      <td className="py-2.5 px-4 text-neutral-700">{row.chest}</td>
                      <td className="py-2.5 px-4 text-neutral-700">{row.shoulder}</td>
                      <td className="py-2.5 pl-4 text-right text-neutral-700">{row.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
