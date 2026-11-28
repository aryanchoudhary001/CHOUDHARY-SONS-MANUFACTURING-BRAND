import React, { useState } from 'react';
import { Bold, Image as ImageIcon, Plus, Trash2 } from 'lucide-react';
import {
  BannerDestinationType,
  BrandSettings,
  Category,
  HeroBanner,
  HomepageSectionConfig,
  HomepageSectionImageItem,
  Product,
  StudioFontId,
} from '../../types';
import { STUDIO_FONTS } from '../../config/storefrontStudio';
import { getBannerDisplayTitle } from '../../lib/bannerUtils';
import { CloudinaryImagePickerModal } from './CloudinaryImagePickerModal';

interface SectionConfigEditorProps {
  section: HomepageSectionConfig;
  banners: HeroBanner[];
  categories: Category[];
  products: Product[];
  brandSettings?: BrandSettings;
  onChange: (next: HomepageSectionConfig) => void;
  onOpenBannerBuilder?: () => void;
}

export const SectionConfigEditor: React.FC<SectionConfigEditorProps> = ({
  section,
  banners,
  categories,
  products,
  brandSettings,
  onChange,
  onOpenBannerBuilder,
}) => {
  const [imagePickerItemId, setImagePickerItemId] = useState<string | null>(null);
  const type = section.sectionType || (section.id as string);

  const isBannerBacked =
    type === 'hero-banner' ||
    type === 'editorial-banner' ||
    type === 'horizontal-promo' ||
    type === 'multi-image-banner' ||
    type === 'campaign-slider';

  const isCatalogBacked =
    type === 'product-collection' ||
    type === 'featured-products' ||
    type === 'trending-products' ||
    type === 'best-sellers' ||
    type === 'new-arrivals';

  const isCategoryBacked = type === 'category-grid' || isCatalogBacked;
  const isImageBacked =
    type === 'image-gallery' ||
    type === 'promo-cards' ||
    type === 'text-and-image' ||
    type === 'brand-story';

  const update = (patch: Partial<HomepageSectionConfig>) => {
    onChange({ ...section, ...patch });
  };

  const toggleBannerId = (bannerId: string) => {
    const cur = section.bannerIds || [];
    const next = cur.includes(bannerId)
      ? cur.filter((id) => id !== bannerId)
      : [...cur, bannerId];
    update({ bannerIds: next });
  };

  const toggleCategorySlug = (slug: string) => {
    const cur = section.selectedCategorySlugs || [];
    const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : [...cur, slug];
    update({ selectedCategorySlugs: next });
  };

  const toggleProductId = (productId: string) => {
    const cur = section.selectedProductIds || [];
    const next = cur.includes(productId)
      ? cur.filter((id) => id !== productId)
      : [...cur, productId];
    update({ selectedProductIds: next });
  };

  const addCustomImage = () => {
    const cur = section.customImages || [];
    if (cur.length >= 12) return;
    const item: HomepageSectionImageItem = {
      id: `img-${Date.now().toString(36)}`,
      imageUrl: '',
      title: `Image ${cur.length + 1}`,
      subtitle: '',
      linkType: 'products',
      linkTarget: 'products',
    };
    update({ customImages: [...cur, item] });
  };

  const updateCustomImage = (id: string, patch: Partial<HomepageSectionImageItem>) => {
    update({
      customImages: (section.customImages || []).map((i) =>
        i.id === id ? { ...i, ...patch } : i
      ),
    });
  };

  const removeCustomImage = (id: string) => {
    update({
      customImages: (section.customImages || []).filter((i) => i.id !== id),
    });
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Core Copy & Label */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-white border border-black/10">
        <div>
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            Admin Section Name
          </label>
          <input
            type="text"
            value={section.label}
            onChange={(e) => update({ label: e.target.value })}
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            Kicker / Small Eyebrow
          </label>
          <input
            type="text"
            value={section.kicker}
            onChange={(e) => update({ kicker: e.target.value })}
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            Section Heading
          </label>
          <input
            type="text"
            value={section.title}
            onChange={(e) => update({ title: e.target.value })}
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            Subtitle / Description
          </label>
          <textarea
            rows={2}
            value={section.subtitle}
            onChange={(e) => update({ subtitle: e.target.value })}
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>
        {(type === 'custom-content' || type === 'brand-story' || type === 'text-and-image') && (
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Extended Editorial Body Text
            </label>
            <textarea
              rows={3}
              value={section.bodyContent || ''}
              onChange={(e) => update({ bodyContent: e.target.value })}
              placeholder="Write detailed corporate narrative, specifications, or announcements..."
              className="w-full px-2.5 py-1.5 border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Typography (Fonts + Bold Styles) & Visual Styling */}
      <div className="p-3.5 bg-white border border-black/10 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-black">
            Section Typography, Bold Style, Colors &amp; Spacing
          </p>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={section.showHeader !== false}
              onChange={(e) => update({ showHeader: e.target.checked })}
              className="accent-black"
            />
            <span>Show Heading</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Heading Font
            </label>
            <div className="flex gap-1">
              <select
                value={section.headingFont || 'outfit'}
                onChange={(e) => update({ headingFont: e.target.value as StudioFontId })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-[#D4D4D4] bg-white"
              >
                {STUDIO_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Toggle Bold Heading"
                onClick={() => update({ headingBold: section.headingBold === false })}
                className={`px-2 py-1.5 border cursor-pointer ${
                  section.headingBold !== false
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-neutral-700 border-[#D4D4D4]'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Body Font
            </label>
            <div className="flex gap-1">
              <select
                value={section.bodyFont || 'plus-jakarta'}
                onChange={(e) => update({ bodyFont: e.target.value as StudioFontId })}
                className="flex-1 min-w-0 px-2 py-1.5 border border-[#D4D4D4] bg-white"
              >
                {STUDIO_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                title="Toggle Bold Body Copy"
                onClick={() => update({ bodyBold: !section.bodyBold })}
                className={`px-2 py-1.5 border cursor-pointer ${
                  section.bodyBold
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-neutral-700 border-[#D4D4D4]'
                }`}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Container Width
            </label>
            <select
              value={section.widthMode || 'contained'}
              onChange={(e) =>
                update({ widthMode: e.target.value as 'full-bleed' | 'contained' | 'narrow' })
              }
              className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
            >
              <option value="contained">Contained (1440px)</option>
              <option value="full-bleed">Full Bleed Width</option>
              <option value="narrow">Narrow Editorial</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Entrance Animation
            </label>
            <select
              value={section.animationStyle || 'fade-up'}
              onChange={(e) =>
                update({
                  animationStyle: e.target.value as 'none' | 'fade-up' | 'stagger' | 'zoom' | 'slide',
                })
              }
              className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
            >
              <option value="fade-up">Fade Up</option>
              <option value="stagger">Stagger Reveal</option>
              <option value="slide">Smooth Slide</option>
              <option value="none">None (Instant)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Background Color
            </label>
            <div className="flex gap-1">
              <input
                type="color"
                value={section.backgroundColor || '#FFFFFF'}
                onChange={(e) => update({ backgroundColor: e.target.value })}
                className="w-8 h-7 border border-[#D4D4D4] cursor-pointer"
              />
              <input
                type="text"
                value={section.backgroundColor || ''}
                onChange={(e) => update({ backgroundColor: e.target.value })}
                placeholder="Default"
                className="flex-1 min-w-0 px-2 py-1 border border-[#D4D4D4] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Text Color
            </label>
            <div className="flex gap-1">
              <input
                type="color"
                value={section.textColor || '#0A0A0A'}
                onChange={(e) => update({ textColor: e.target.value })}
                className="w-8 h-7 border border-[#D4D4D4] cursor-pointer"
              />
              <input
                type="text"
                value={section.textColor || ''}
                onChange={(e) => update({ textColor: e.target.value })}
                placeholder="Default"
                className="flex-1 min-w-0 px-2 py-1 border border-[#D4D4D4] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Vertical Padding ({section.paddingY ?? 64}px)
            </label>
            <input
              type="range"
              min={0}
              max={128}
              step={4}
              value={section.paddingY ?? 64}
              onChange={(e) => update({ paddingY: Number(e.target.value) })}
              className="w-full accent-black mt-1.5"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
              Layout Variant
            </label>
            <select
              value={section.layout || 'grid'}
              onChange={(e) => update({ layout: e.target.value })}
              className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
            >
              <option value="grid">Standard Grid</option>
              <option value="carousel">Horizontal Slider</option>
              <option value="3-col">3-Column Grid</option>
              <option value="2-col">2-Column Split</option>
              <option value="centered">Centered Feature</option>
            </select>
          </div>
        </div>
      </div>

      {/* CTA Button */}
      <div className="p-3.5 bg-white border border-black/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            CTA Button Label (Optional)
          </label>
          <input
            type="text"
            value={section.ctaLabel || ''}
            onChange={(e) => update({ ctaLabel: e.target.value })}
            placeholder="e.g., Explore Collection"
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4]"
          />
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            CTA Link Type
          </label>
          <select
            value={section.ctaLinkType || 'products'}
            onChange={(e) => update({ ctaLinkType: e.target.value as BannerDestinationType })}
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4] bg-white"
          >
            <option value="products">Products Catalog</option>
            <option value="category">Specific Category</option>
            <option value="custom-uniforms">Custom Uniforms Studio</option>
            <option value="bulk-orders">Bulk Orders Page</option>
            <option value="journal">Uniform Journal &amp; Insights</option>
            <option value="contact">Contact Page</option>
            <option value="external">External URL</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
            CTA Target
          </label>
          <input
            type="text"
            value={section.ctaTarget || ''}
            onChange={(e) => update({ ctaTarget: e.target.value })}
            placeholder="category slug or https://..."
            className="w-full px-2.5 py-1.5 border border-[#D4D4D4]"
          />
        </div>
      </div>

      {/* Attached Banners (For Banner Sections) */}
      {isBannerBacked && (
        <div className="p-3.5 bg-white border border-black/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-black">
                Attached Banners ({(section.bannerIds || []).length})
              </p>
              <p className="text-[11px] text-neutral-500">
                Select banners from your Banner Studio to display in this section.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={section.bannerDisplayMode || 'carousel'}
                onChange={(e) =>
                  update({
                    bannerDisplayMode: e.target.value as 'single' | 'carousel' | 'grid' | 'split' | 'strip',
                  })
                }
                className="px-2.5 py-1 border border-[#D4D4D4] bg-white text-[11px]"
              >
                <option value="carousel">Carousel Slider</option>
                <option value="single">Single Banner</option>
                <option value="grid">Multi-Banner Grid</option>
                <option value="strip">Continuous Strip</option>
              </select>
              {onOpenBannerBuilder && (
                <button
                  type="button"
                  onClick={onOpenBannerBuilder}
                  className="px-2.5 py-1 bg-black text-white text-[11px] font-semibold cursor-pointer"
                >
                  + New Banner
                </button>
              )}
            </div>
          </div>

          <div className="max-h-40 overflow-y-auto border border-black/10 divide-y divide-black/5">
            {banners.length === 0 ? (
              <p className="p-3 text-neutral-500">No banners created yet.</p>
            ) : (
              banners.map((ban) => {
                const checked = (section.bannerIds || []).includes(ban.id);
                return (
                  <label
                    key={ban.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBannerId(ban.id)}
                        className="accent-black"
                      />
                      <span className="font-medium truncate">{getBannerDisplayTitle(ban)}</span>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 ${
                        ban.active ? 'bg-black text-white' : 'bg-neutral-200 text-neutral-600'
                      }`}
                    >
                      {ban.active ? 'LIVE' : 'DRAFT'}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Category & Product Filters (For Catalog Sections) */}
      {isCategoryBacked && categories.length > 0 && (
        <div className="p-3.5 bg-white border border-black/10 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-black">
              Filter by Categories (Optional)
            </p>
            {isCatalogBacked && (
              <label className="inline-flex items-center gap-1.5 text-[11px]">
                <span>Max Items:</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={section.maxItems || 8}
                  onChange={(e) => update({ maxItems: Number(e.target.value) || 8 })}
                  className="w-14 px-2 py-0.5 border border-[#D4D4D4]"
                />
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => {
              const selected = (section.selectedCategorySlugs || []).includes(cat.slug);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategorySlug(cat.slug)}
                  className={`px-2.5 py-1 border text-[11px] cursor-pointer ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-700 border-black/15'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isCatalogBacked && products.length > 0 && (
        <div className="p-3.5 bg-white border border-black/10 space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-black">
            Pin Specific Products (Optional — leave empty to auto-fill)
          </p>
          <div className="max-h-36 overflow-y-auto border border-black/10 divide-y divide-black/5">
            {products.slice(0, 30).map((prod) => {
              const selected = (section.selectedProductIds || []).includes(prod.id);
              return (
                <label
                  key={prod.id}
                  className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-[#FAFAFA] cursor-pointer"
                >
                  <span className="truncate">{prod.name}</span>
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() => toggleProductId(prod.id)}
                    className="accent-black"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Custom Image Gallery / Split Image Picker */}
      {isImageBacked && (
        <div className="p-3.5 bg-white border border-black/10 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] font-semibold text-black">
              Section Photos ({(section.customImages || []).length})
            </p>
            <button
              type="button"
              onClick={addCustomImage}
              className="px-2.5 py-1 bg-black text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Photo Card
            </button>
          </div>
          {(section.customImages || []).map((img, idx) => (
            <div key={img.id} className="p-2.5 border border-black/10 bg-[#FAFAFA] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Photo #{idx + 1}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setImagePickerItemId(img.id)}
                    className="px-2.5 py-1 bg-black text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="w-3 h-3" /> Pick / Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCustomImage(img.id)}
                    className="p-1 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={img.imageUrl}
                  onChange={(e) => updateCustomImage(img.id, { imageUrl: e.target.value })}
                  placeholder="Image URL"
                  className="sm:col-span-2 px-2 py-1 border border-[#D4D4D4] bg-white"
                />
                <input
                  type="text"
                  value={img.title || ''}
                  onChange={(e) => updateCustomImage(img.id, { title: e.target.value })}
                  placeholder="Title"
                  className="px-2 py-1 border border-[#D4D4D4] bg-white"
                />
                <input
                  type="text"
                  value={img.linkTarget || ''}
                  onChange={(e) =>
                    updateCustomImage(img.id, {
                      linkType: 'category',
                      linkTarget: e.target.value,
                    })
                  }
                  placeholder="Target route or category slug"
                  className="px-2 py-1 border border-[#D4D4D4] bg-white"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <CloudinaryImagePickerModal
        open={imagePickerItemId !== null}
        onClose={() => setImagePickerItemId(null)}
        banners={banners}
        products={products}
        categories={categories}
        brandSettings={brandSettings}
        onSelect={(asset) => {
          if (!imagePickerItemId) return;
          updateCustomImage(imagePickerItemId, {
            imageUrl: asset.url,
            imagePublicId: asset.publicId,
          });
        }}
      />
    </div>
  );
};
