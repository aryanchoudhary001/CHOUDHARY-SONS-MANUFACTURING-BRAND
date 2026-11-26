import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Image as ImageIcon,
  LayoutTemplate,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_CAMPAIGN_BANNER_2,
  DEFAULT_CATEGORY_DISPLAY,
  DEFAULT_CUSTOM_UNIFORM_BANNER,
  DEFAULT_FOOTER_EXTRAS,
  DEFAULT_HOMEPAGE_LAYOUT,
  DEFAULT_PROMO_CARDS,
  DEFAULT_SHOP_ALL_CTA,
  SECTION_LIBRARY_CATALOG,
  createSectionFromLibrary,
  getDraftHomepageLayout,
  normalizeHomepageLayoutConfig,
} from '../../config/storefrontStudio';
import { INTERNAL_BANNER_ROUTES } from '../../lib/bannerUtils';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import {
  publishHomepageLayoutToFirestore,
  restorePreviousHomepageLayoutInFirestore,
  saveHomepageLayoutConfigToFirestore,
  saveHomepageLayoutDraftToFirestore,
} from '../../lib/firestoreService';
import {
  AdminTab,
  BrandSettings,
  Category,
  CategoryDisplayConfig,
  FooterExtrasConfig,
  HeroBanner,
  HomepageLayoutConfig,
  HomepageSectionConfig,
  HomepageSectionId,
  HorizontalPromoBannerConfig,
  PageRoute,
  Product,
  PromoCardsSectionConfig,
  SectionLibraryType,
  ShopAllCtaConfig,
  SmallPromoCardItem,
} from '../../types';
import { SectionConfigEditor } from './SectionConfigEditor';

interface HomepageLayoutStudioPanelProps {
  brandSettings: BrandSettings;
  banners: HeroBanner[];
  categories: Category[];
  products: Product[];
  onNavigateTab: (tab: AdminTab) => void;
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onOpenBannerBuilder?: () => void;
  initialExpandedSectionId?: HomepageSectionId | null;
}

const CORE_BUILTIN_IDS = new Set<string>([
  'hero-banner',
  'custom-uniform-banner',
  'shop-by-category',
  'shop-all-cta',
  'campaign-banner-2',
  'promo-cards',
  'featured-products',
  'new-arrivals',
  'editorial-campaigns',
  'brand-editorial',
  'testimonials',
  'bulk-enquiry',
]);

const SECTION_LAYOUT_CHOICES: Partial<
  Record<HomepageSectionId, { id: string; label: string }[]>
> = {
  'editorial-campaigns': [
    { id: 'carousel', label: 'Horizontal Lookbook Carousel' },
    { id: 'grid', label: '3-Column Editorial Grid' },
  ],
  'shop-by-category': [
    { id: 'compact-grid', label: 'Compact Tile Grid' },
    { id: 'horizontal-strip', label: 'Compact Horizontal Strip' },
  ],
  'brand-editorial': [
    { id: '4-column', label: '4-Column Capabilities Grid' },
    { id: '2-column', label: '2-Column Editorial Split' },
  ],
  'bulk-enquiry': [
    { id: 'dark-band', label: 'Obsidian Contrast Band' },
    { id: 'light-bordered', label: 'Light Architectural Band' },
  ],
};

interface HorizontalBannerEditorProps {
  title: string;
  value: HorizontalPromoBannerConfig;
  categories: Category[];
  uploadingKey: string | null;
  uploadTargetKey: string;
  onChange: (next: HorizontalPromoBannerConfig) => void;
  onUploadImage: (file: File, targetKey: string, apply: (url: string, publicId: string) => void) => void;
  onRemoveImage: (publicId: string, clear: () => void) => void;
}

const HorizontalBannerEditor: React.FC<HorizontalBannerEditorProps> = ({
  title,
  value,
  categories,
  uploadingKey,
  uploadTargetKey,
  onChange,
  onUploadImage,
  onRemoveImage,
}) => {
  const isUploading = uploadingKey === uploadTargetKey;
  const activeCategories = categories.filter((c) => c.visible !== false && c.active !== false);

  const stepHeight = (field: 'heightPx' | 'mobileHeightPx', delta: number) => {
    const min = field === 'heightPx' ? 120 : 110;
    const max = field === 'heightPx' ? 480 : 420;
    const current = Number(value[field]) || (field === 'heightPx' ? 200 : 180);
    onChange({
      ...value,
      [field]: Math.min(max, Math.max(min, current + delta)),
    });
  };

  return (
    <div className="p-4 bg-white border border-[#E5E5E5] space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[#F0F0F0] pb-2.5">
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-black font-semibold">
          {title}
        </span>
        <span className="text-[10px] font-mono text-neutral-400">
          {value.heightPx}px Desktop / {value.mobileHeightPx}px Mobile
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Banner Kicker
          </label>
          <input
            type="text"
            value={value.kicker}
            onChange={(e) => onChange({ ...value, kicker: e.target.value })}
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Banner Title
          </label>
          <input
            type="text"
            value={value.title}
            onChange={(e) => onChange({ ...value, title: e.target.value })}
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Subtitle / Supporting Copy
          </label>
          <input
            type="text"
            value={value.subtitle}
            onChange={(e) => onChange({ ...value, subtitle: e.target.value })}
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Button Label (Optional)
          </label>
          <input
            type="text"
            value={value.buttonLabel}
            placeholder="Leave empty to hide button"
            onChange={(e) => onChange({ ...value, buttonLabel: e.target.value })}
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Destination Type
          </label>
          <select
            value={value.buttonLinkType}
            onChange={(e) => {
              const nextType = e.target.value as HorizontalPromoBannerConfig['buttonLinkType'];
              let nextTarget = value.buttonTarget;
              if (nextType === 'route') {
                nextTarget = INTERNAL_BANNER_ROUTES[0]?.value || 'products';
              } else if (nextType === 'category') {
                nextTarget = activeCategories[0]?.slug || '';
              } else {
                nextTarget = '';
              }
              onChange({ ...value, buttonLinkType: nextType, buttonTarget: nextTarget });
            }}
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
          >
            <option value="route">Internal Storefront Page</option>
            <option value="category">Filtered Category Collection</option>
            <option value="external">External URL</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Link Target
          </label>
          {value.buttonLinkType === 'route' ? (
            <select
              value={value.buttonTarget}
              onChange={(e) => onChange({ ...value, buttonTarget: e.target.value })}
              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
            >
              {INTERNAL_BANNER_ROUTES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          ) : value.buttonLinkType === 'category' ? (
            <select
              value={value.buttonTarget}
              onChange={(e) => onChange({ ...value, buttonTarget: e.target.value })}
              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
            >
              {activeCategories.length === 0 && (
                <option value="">All Products</option>
              )}
              {activeCategories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="url"
              value={value.buttonTarget}
              placeholder="https://..."
              onChange={(e) => onChange({ ...value, buttonTarget: e.target.value })}
              className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
          )}
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Theme Surface
          </label>
          <select
            value={value.theme}
            onChange={(e) =>
              onChange({ ...value, theme: e.target.value as HorizontalPromoBannerConfig['theme'] })
            }
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
          >
            <option value="black">Obsidian Black</option>
            <option value="charcoal">Deep Charcoal</option>
            <option value="neutral">Soft Neutral Stone</option>
            <option value="light">Crisp White</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Visual Treatment
          </label>
          <select
            value={value.styleVariant}
            onChange={(e) =>
              onChange({
                ...value,
                styleVariant: e.target.value as HorizontalPromoBannerConfig['styleVariant'],
              })
            }
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
          >
            <option value="split-minimal">Split Minimal (Text Left / CTA Right)</option>
            <option value="centered-strip">Centered Strip</option>
            <option value="editorial-bar">Editorial Bar (Compact Hairline)</option>
          </select>
        </div>

        {/* Banner Height Size Up / Down Controls */}
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Desktop Height (px)
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepHeight('heightPx', -20)}
              className="px-2.5 py-1.5 border border-[#D4D4D4] bg-[#FAFAFA] hover:border-black text-[11px] font-mono cursor-pointer"
            >
              −20
            </button>
            <input
              type="number"
              min={120}
              max={480}
              value={value.heightPx}
              onChange={(e) =>
                onChange({
                  ...value,
                  heightPx: Math.min(480, Math.max(120, Number(e.target.value) || 200)),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-center font-mono bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
            <button
              type="button"
              onClick={() => stepHeight('heightPx', 20)}
              className="px-2.5 py-1.5 border border-[#D4D4D4] bg-[#FAFAFA] hover:border-black text-[11px] font-mono cursor-pointer"
            >
              +20
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Mobile Height (px)
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepHeight('mobileHeightPx', -20)}
              className="px-2.5 py-1.5 border border-[#D4D4D4] bg-[#FAFAFA] hover:border-black text-[11px] font-mono cursor-pointer"
            >
              −20
            </button>
            <input
              type="number"
              min={110}
              max={420}
              value={value.mobileHeightPx}
              onChange={(e) =>
                onChange({
                  ...value,
                  mobileHeightPx: Math.min(420, Math.max(110, Number(e.target.value) || 180)),
                })
              }
              className="w-full px-2.5 py-1.5 text-xs text-center font-mono bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
            />
            <button
              type="button"
              onClick={() => stepHeight('mobileHeightPx', 20)}
              className="px-2.5 py-1.5 border border-[#D4D4D4] bg-[#FAFAFA] hover:border-black text-[11px] font-mono cursor-pointer"
            >
              +20
            </button>
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
            Image Overlay Opacity ({value.overlayOpacity}%)
          </label>
          <input
            type="range"
            min={0}
            max={90}
            value={value.overlayOpacity}
            onChange={(e) => onChange({ ...value, overlayOpacity: Number(e.target.value) })}
            className="w-full accent-black cursor-pointer"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-neutral-800 cursor-pointer pt-4">
          <input
            type="checkbox"
            checked={value.clickableBanner}
            onChange={(e) => onChange({ ...value, clickableBanner: e.target.checked })}
            className="accent-black"
          />
          <span>Make entire horizontal banner clickable</span>
        </label>
      </div>

      {/* Optional Background Image Upload via Cloudinary */}
      <div className="pt-3 border-t border-[#EFEFEF]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
            Optional Banner Background Image
          </span>
          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 border border-black bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer hover:bg-neutral-800">
              <Upload className="w-3 h-3" />
              <span>{isUploading ? 'Uploading...' : value.imageUrl ? 'Replace Image' : 'Upload Image'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={isUploading}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  onUploadImage(file, uploadTargetKey, (url, publicId) =>
                    onChange({ ...value, imageUrl: url, imagePublicId: publicId })
                  );
                }}
              />
            </label>
            {value.imageUrl && (
              <button
                type="button"
                disabled={isUploading}
                onClick={() =>
                  onRemoveImage(value.imagePublicId, () =>
                    onChange({ ...value, imageUrl: '', imagePublicId: '' })
                  )
                }
                className="px-2.5 py-1.5 border border-[#DCDCDC] text-[11px] text-neutral-700 hover:border-black hover:text-black cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {value.imageUrl ? (
          <div className="relative h-20 w-full border border-[#E5E5E5] overflow-hidden bg-neutral-100">
            <img
              src={value.imageUrl}
              alt={value.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="h-12 border border-dashed border-[#D4D4D4] flex items-center justify-center gap-2 text-[11px] text-neutral-400">
            <ImageIcon className="w-3.5 h-3.5" />
            <span>No image set (clean architectural solid theme active)</span>
          </div>
        )}
      </div>
    </div>
  );
};

export const HomepageLayoutStudioPanel: React.FC<HomepageLayoutStudioPanelProps> = ({
  brandSettings,
  banners,
  categories,
  products,
  onNavigateTab,
  onNotify,
  onDirtyChange,
  onOpenBannerBuilder,
  initialExpandedSectionId,
}) => {
  const liveSavedLayout = useMemo(
    () => normalizeHomepageLayoutConfig(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const savedLayout = useMemo(
    () => getDraftHomepageLayout(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const [draft, setDraft] = useState<HomepageLayoutConfig>(savedLayout);
  const [expandedId, setExpandedId] = useState<HomepageSectionId | null>(
    initialExpandedSectionId ?? 'custom-uniform-banner'
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [showSectionLibrary, setShowSectionLibrary] = useState(false);
  const [libraryFilter, setLibraryFilter] = useState<string>('All');

  useEffect(() => {
    if (initialExpandedSectionId) {
      setExpandedId(initialExpandedSectionId);
    }
  }, [initialExpandedSectionId]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedLayout),
    [draft, savedLayout]
  );

  const hasSavedDraft =
    liveSavedLayout.publishStatus === 'draft' && Boolean(liveSavedLayout.draftState);

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) {
      setDraft(savedLayout);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedLayout]);

  const updateSection = (
    id: HomepageSectionId,
    updater: (sec: HomepageSectionConfig) => HomepageSectionConfig
  ) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) => (sec.id === id ? updater(sec) : sec)),
    }));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.sections.length) return;
    setSaveMessage(null);
    setDraft((prev) => {
      const next = [...prev.sections];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return {
        ...prev,
        sections: next.map((sec, idx) => ({ ...sec, sortOrder: idx + 1 })),
      };
    });
  };

  const handleDropSection = (dropIdx: number) => {
    if (dragIndex === null || dragIndex === dropIdx) {
      setDragIndex(null);
      return;
    }
    setSaveMessage(null);
    setDraft((prev) => {
      const next = [...prev.sections];
      const [item] = next.splice(dragIndex, 1);
      next.splice(dropIdx, 0, item);
      return {
        ...prev,
        sections: next.map((sec, idx) => ({ ...sec, sortOrder: idx + 1 })),
      };
    });
    setDragIndex(null);
  };

  const handleUploadImage = async (
    file: File,
    targetKey: string,
    apply: (url: string, publicId: string) => void
  ) => {
    setUploadingKey(targetKey);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const uploaded = await uploadImageToCloudinary('banners', file);
      apply(uploaded.url, uploaded.publicId);
      onNotify(`Uploaded image "${file.name}" to Cloudinary. Click Save Homepage Layout to publish.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to upload image to Cloudinary.'
      );
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveImage = async (publicId: string, clear: () => void) => {
    setErrorMessage(null);
    setSaveMessage(null);
    if (publicId) {
      try {
        await deleteImageFromCloudinary(publicId);
      } catch {
        // Proceed with clearing UI reference even if Cloudinary cleanup was already done
      }
    }
    clear();
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const next = await publishHomepageLayoutToFirestore(brandSettings.homepageLayout, draft);
      setDraft(next);
      const msg = 'Homepage Layout published live to the storefront.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to publish Homepage Layout.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await saveHomepageLayoutDraftToFirestore(brandSettings.homepageLayout, draft);
      const msg = 'Draft saved safely. Live public visitors continue seeing the published layout until you Publish Live.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save layout draft.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePrevious = async () => {
    setConfirmRestoreOpen(false);
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const restored = await restorePreviousHomepageLayoutInFirestore(brandSettings.homepageLayout);
      if (restored) {
        setDraft(restored);
        const msg = 'Previous published layout restored live.';
        setSaveMessage(msg);
        onNotify(msg);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to restore previous published layout.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddSectionFromLibrary = (type: SectionLibraryType) => {
    const nextSec = createSectionFromLibrary(type, draft.sections.length + 1);
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      sections: [...prev.sections, nextSec].map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    }));
    setExpandedId(nextSec.id);
    setShowSectionLibrary(false);
    onNotify(`Added "${nextSec.label}" to Homepage Stack. Customize it below and click Publish Live when ready.`);
  };

  const handleDuplicateSection = (idx: number) => {
    const source = draft.sections[idx];
    if (!source) return;
    const copySec: HomepageSectionConfig = {
      ...JSON.parse(JSON.stringify(source)),
      id: `sec-copy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      sectionType: source.sectionType || (source.id as SectionLibraryType),
      label: `${source.label} (Copy)`,
    };
    setSaveMessage(null);
    setDraft((prev) => {
      const next = [...prev.sections];
      next.splice(idx + 1, 0, copySec);
      return {
        ...prev,
        sections: next.map((s, sIdx) => ({ ...s, sortOrder: sIdx + 1 })),
      };
    });
    setExpandedId(copySec.id);
    onNotify(`Duplicated "${source.label}".`);
  };

  const handleDeleteCustomSection = (sec: HomepageSectionConfig) => {
    if (CORE_BUILTIN_IDS.has(sec.id)) return;
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      sections: prev.sections
        .filter((s) => s.id !== sec.id)
        .map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    }));
    if (expandedId === sec.id) setExpandedId(null);
    onNotify(`Removed custom section "${sec.label}".`);
  };

  const handleReset = async () => {
    setConfirmResetOpen(false);
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveHomepageLayoutConfigToFirestore(DEFAULT_HOMEPAGE_LAYOUT);
      setDraft(DEFAULT_HOMEPAGE_LAYOUT);
      const msg = 'Homepage Layout restored to default section order and visibility.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to reset Homepage Layout.'
      );
    } finally {
      setSaving(false);
    }
  };

  const customUniformBanner = draft.customUniformBanner || DEFAULT_CUSTOM_UNIFORM_BANNER;
  const shopAllCta = draft.shopAllCta || DEFAULT_SHOP_ALL_CTA;
  const campaignBanner2 = draft.campaignBanner2 || DEFAULT_CAMPAIGN_BANNER_2;
  const promoCards = draft.promoCards || DEFAULT_PROMO_CARDS;
  const categorySettings = draft.categorySettings || DEFAULT_CATEGORY_DISPLAY;
  const footerExtras = draft.footerExtras || DEFAULT_FOOTER_EXTRAS;

  const updateCategorySettings = (patch: Partial<CategoryDisplayConfig>) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      categorySettings: {
        ...(prev.categorySettings || DEFAULT_CATEGORY_DISPLAY),
        ...patch,
      },
    }));
  };

  const updateShopAllCta = (patch: Partial<ShopAllCtaConfig>) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      shopAllCta: {
        ...(prev.shopAllCta || DEFAULT_SHOP_ALL_CTA),
        ...patch,
      },
    }));
  };

  const updatePromoCards = (updater: (cur: PromoCardsSectionConfig) => PromoCardsSectionConfig) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      promoCards: updater(prev.promoCards || DEFAULT_PROMO_CARDS),
    }));
  };

  const updateFooterExtras = (patch: Partial<FooterExtrasConfig>) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      footerExtras: {
        ...(prev.footerExtras || DEFAULT_FOOTER_EXTRAS),
        ...patch,
      },
    }));
  };

  const handleAddPromoCard = () => {
    if (promoCards.items.length >= 6) return;
    const newCard: SmallPromoCardItem = {
      id: `promo-${Date.now()}`,
      enabled: true,
      sortOrder: promoCards.items.length + 1,
      kicker: 'UNIFORM DIVISION',
      title: 'New Promotional Highlight',
      description: 'Concise overview of this apparel line or institutional program.',
      imageUrl: '',
      imagePublicId: '',
      ctaLabel: 'Explore',
      linkType: 'route',
      linkTarget: 'products',
      theme: 'light',
    };
    updatePromoCards((cur) => ({
      ...cur,
      items: [...cur.items, newCard],
    }));
  };

  const handleUpdatePromoItem = (id: string, patch: Partial<SmallPromoCardItem>) => {
    updatePromoCards((cur) => ({
      ...cur,
      items: cur.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleMovePromoItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= promoCards.items.length) return;
    updatePromoCards((cur) => {
      const next = [...cur.items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...cur,
        items: next.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
      };
    });
  };

  const handleDeletePromoItem = (item: SmallPromoCardItem) => {
    if (item.imagePublicId) {
      void deleteImageFromCloudinary(item.imagePublicId).catch(() => undefined);
    }
    updatePromoCards((cur) => ({
      ...cur,
      items: cur.items
        .filter((i) => i.id !== item.id)
        .map((i, idx) => ({ ...i, sortOrder: idx + 1 })),
    }));
  };

  const visibleCount = draft.sections.filter((s) => s.visible).length;
  const activeBanner = banners.find((b) => b.active) || banners[0];
  const activeCategories = categories.filter((c) => c.visible && c.active !== false);
  const publishedProducts = products.filter((p) => p.published);

  return (
    <div className="space-y-6">
      {/* Studio Header Bar */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Storefront Studio · Complete Homepage Control</span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-black">
              Homepage Layout &amp; Sections Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Reorder sections, edit horizontal promo banners with size up/down controls, tune
              category progressive display, customize small promo cards, and manage footer columns.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigateTab('banners')}
              className="px-3 py-2 border border-[#D4D4D4] bg-white text-xs font-medium text-black hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Hero Banners</span>
              <ExternalLink className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSaveMessage(null);
                setDraft((prev) => ({ ...prev, footerVisible: !prev.footerVisible }));
              }}
              aria-pressed={draft.footerVisible}
              className={`px-3.5 py-2 border text-xs font-medium inline-flex items-center gap-2 cursor-pointer ${
                draft.footerVisible
                  ? 'border-black bg-black text-white'
                  : 'border-[#D4D4D4] bg-white text-neutral-700 hover:border-black'
              }`}
            >
              {draft.footerVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{draft.footerVisible ? 'Footer Visible' : 'Footer Hidden'}</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Publishing...' : 'Publish Live'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDraft()}
              className="px-4 py-2.5 border border-black bg-white text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-100 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => setShowSectionLibrary(true)}
              className="px-4 py-2.5 border border-[#D4D4D4] bg-white text-black text-xs font-semibold uppercase tracking-[0.1em] hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Section</span>
            </button>

            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setDraft(savedLayout);
                  setSaveMessage(null);
                  setErrorMessage(null);
                }}
                className="px-4 py-2.5 border border-[#D4D4D4] bg-white text-xs font-medium text-neutral-700 hover:border-black hover:text-black cursor-pointer"
              >
                Discard Edits
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.1em] border ${
                hasSavedDraft || isDirty
                  ? 'bg-[#FFFDF5] border-[#E5D399] text-[#6B5416]'
                  : 'bg-[#F6FAF7] border-[#CBE4D1] text-[#174D28]'
              }`}
            >
              {isDirty ? 'Unsaved Edits' : hasSavedDraft ? 'Draft Saved' : 'Live Published'}
            </span>
            <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
              {visibleCount}/{draft.sections.length} visible
            </span>
            {liveSavedLayout.previousPublished && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmRestoreOpen(true)}
                className="px-3 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Restore Previous</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmResetOpen(true)}
              className="px-3 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        {(isDirty || hasSavedDraft) && !saveMessage && (
          <div className="px-4 py-2.5 bg-[#FAFAFA] border border-black/15 text-xs text-neutral-700">
            {isDirty
              ? 'Unsaved edits are active in the preview. Click Save Draft to keep working privately, or Publish Live to update the public storefront.'
              : 'A private layout draft is stored. Public visitors currently see your last published storefront until you click Publish Live.'}
          </div>
        )}

        {saveMessage && (
          <div
            role="status"
            className="px-4 py-3 bg-[#F6FAF7] border border-[#CBE4D1] text-xs text-[#174D28] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="px-4 py-3 bg-[#FDF4F4] border border-[#EBCACA] text-xs text-[#8C1D18]"
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* Main Split Workspace: Section Stack + Footer Studio | Live Flow Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Reorderable Section Manager + Footer Studio */}
        <div className="xl:col-span-7 space-y-6">
          <div className="bg-white border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
            <div className="px-5 py-4 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Drag or Use Arrows to Reorder · Add, Duplicate, or Customize Any Section
                </p>
                <h2 className="font-display text-sm font-semibold text-black">
                  Homepage Section Stack
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionLibrary(true)}
                className="px-3 py-1.5 bg-black text-white text-[10px] font-mono uppercase tracking-[0.12em] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add Section</span>
              </button>
            </div>

            {draft.sections.map((section, idx) => {
              const isExpanded = expandedId === section.id;
              const layoutChoices = SECTION_LAYOUT_CHOICES[section.id];
              const isSpecializedBanner =
                section.id === 'custom-uniform-banner' ||
                section.id === 'campaign-banner-2' ||
                section.id === 'shop-all-cta' ||
                section.id === 'promo-cards';

              return (
                <div
                  key={section.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropSection(idx)}
                  className={`transition-colors ${
                    dragIndex === idx ? 'bg-[#F5F5F5]' : 'bg-white'
                  }`}
                >
                  {/* Row Summary */}
                  <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        title="Drag to reorder section"
                        className="text-neutral-400 hover:text-black cursor-grab shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span className="text-[11px] font-mono text-neutral-400 tabular-nums w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : section.id)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p
                          className={`text-xs sm:text-sm font-semibold truncate ${
                            section.visible ? 'text-black' : 'text-neutral-400 line-through'
                          }`}
                        >
                          {section.label}
                        </p>
                        <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                          {section.id === 'custom-uniform-banner'
                            ? customUniformBanner.title
                            : section.id === 'campaign-banner-2'
                              ? campaignBanner2.title
                              : section.id === 'shop-all-cta'
                                ? shopAllCta.buttonLabel
                                : section.title || section.subtitle}
                        </p>
                      </button>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                        aria-label={`Move ${section.label} up`}
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.sections.length - 1}
                        onClick={() => moveSection(idx, 1)}
                        aria-label={`Move ${section.label} down`}
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(section.id, (s) => ({ ...s, visible: !s.visible }))
                        }
                        aria-label={section.visible ? `Hide ${section.label}` : `Show ${section.label}`}
                        title={section.visible ? 'Visible on homepage' : 'Hidden from homepage'}
                        className={`w-7 h-7 border inline-flex items-center justify-center cursor-pointer ${
                          section.visible
                            ? 'border-black bg-black text-white'
                            : 'border-[#E5E5E5] text-neutral-400 hover:border-black hover:text-black'
                        }`}
                      >
                        {section.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateSection(idx)}
                        aria-label={`Duplicate ${section.label}`}
                        title="Duplicate section"
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black inline-flex items-center justify-center cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {!CORE_BUILTIN_IDS.has(section.id) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomSection(section)}
                          aria-label={`Remove ${section.label}`}
                          title="Delete custom section"
                          className="w-7 h-7 border border-[#E5E5E5] text-neutral-400 hover:text-black hover:border-black inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : section.id)}
                        aria-label={`Configure ${section.label}`}
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black inline-flex items-center justify-center cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Expanded Configuration Drawer */}
                  {isExpanded && (
                    <div className="px-5 pb-5 pt-3 bg-[#FAFAFA] border-t border-[#EFEFEF] space-y-4">
                      {section.id === 'hero-banner' && (
                        <div className="p-3 bg-white border border-[#E5E5E5] flex items-center justify-between gap-3">
                          <p className="text-xs text-neutral-600">
                            Manage hero slides, desktop/mobile heights (−/+ steppers), typography,
                            and imagery in Homepage Banners.
                          </p>
                          <button
                            type="button"
                            onClick={() => onNavigateTab('banners')}
                            className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <span>Open Banners</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {section.id === 'featured-products' && (
                        <div className="p-3 bg-white border border-[#E5E5E5] flex items-center justify-between gap-3">
                          <p className="text-xs text-neutral-600">
                            Select products, reorder items, toggle category filter tabs, and adjust
                            card columns in Featured Products Studio.
                          </p>
                          <button
                            type="button"
                            onClick={() => onNavigateTab('featured-products')}
                            className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <span>Open Studio</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                      {/* Custom Uniform Horizontal Promo Banner */}
                      {section.id === 'custom-uniform-banner' && (
                        <HorizontalBannerEditor
                          title="Section 2 · Custom Uniform Horizontal Banner"
                          value={customUniformBanner}
                          categories={categories}
                          uploadingKey={uploadingKey}
                          uploadTargetKey="custom-uniform-banner"
                          onChange={(next) => {
                            setSaveMessage(null);
                            setDraft((prev) => ({ ...prev, customUniformBanner: next }));
                          }}
                          onUploadImage={handleUploadImage}
                          onRemoveImage={handleRemoveImage}
                        />
                      )}

                      {/* Second Horizontal Campaign Banner */}
                      {section.id === 'campaign-banner-2' && (
                        <HorizontalBannerEditor
                          title="Section 5 · Second Horizontal Campaign Banner"
                          value={campaignBanner2}
                          categories={categories}
                          uploadingKey={uploadingKey}
                          uploadTargetKey="campaign-banner-2"
                          onChange={(next) => {
                            setSaveMessage(null);
                            setDraft((prev) => ({ ...prev, campaignBanner2: next }));
                          }}
                          onUploadImage={handleUploadImage}
                          onRemoveImage={handleRemoveImage}
                        />
                      )}

                      {/* Shop All / Explore Collection CTA */}
                      {section.id === 'shop-all-cta' && (
                        <div className="p-4 bg-white border border-[#E5E5E5] space-y-3">
                          <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-black font-semibold">
                            Section 4 · Shop All / Explore Products CTA
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Button Label
                              </label>
                              <input
                                type="text"
                                value={shopAllCta.buttonLabel}
                                onChange={(e) => updateShopAllCta({ buttonLabel: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Target Route
                              </label>
                              <select
                                value={shopAllCta.buttonRoute}
                                onChange={(e) =>
                                  updateShopAllCta({ buttonRoute: e.target.value as PageRoute })
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
                              >
                                {INTERNAL_BANNER_ROUTES.map((r) => (
                                  <option key={r.value} value={r.value}>
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Helper Text
                              </label>
                              <input
                                type="text"
                                value={shopAllCta.helperText}
                                onChange={(e) => updateShopAllCta({ helperText: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Button Style
                              </label>
                              <div className="grid grid-cols-2 gap-2">
                                {(['solid', 'outline'] as const).map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    onClick={() => updateShopAllCta({ style: st })}
                                    className={`py-1.5 text-xs border capitalize cursor-pointer ${
                                      shopAllCta.style === st
                                        ? 'bg-black text-white border-black'
                                        : 'bg-white text-black border-[#D4D4D4]'
                                    }`}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Small Promotional Cards CRUD */}
                      {section.id === 'promo-cards' && (
                        <div className="space-y-4">
                          <div className="p-4 bg-white border border-[#E5E5E5] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-black font-semibold">
                                Section 6 · Small Promotional Cards ({promoCards.items.length}/6)
                              </p>
                              <button
                                type="button"
                                disabled={promoCards.items.length >= 6}
                                onClick={handleAddPromoCard}
                                className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Card</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                  Desktop Columns
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  {(['3-col', '2-col'] as const).map((lay) => (
                                    <button
                                      key={lay}
                                      type="button"
                                      onClick={() =>
                                        updatePromoCards((cur) => ({ ...cur, layout: lay }))
                                      }
                                      className={`py-1.5 text-xs border cursor-pointer ${
                                        promoCards.layout === lay
                                          ? 'bg-black text-white border-black'
                                          : 'bg-white text-black border-[#D4D4D4]'
                                      }`}
                                    >
                                      {lay === '3-col' ? '3 Columns' : '2 Columns'}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div>
                                <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                  Card Visual Style
                                </label>
                                <select
                                  value={promoCards.cardStyle}
                                  onChange={(e) =>
                                    updatePromoCards((cur) => ({
                                      ...cur,
                                      cardStyle: e.target.value as PromoCardsSectionConfig['cardStyle'],
                                    }))
                                  }
                                  className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none cursor-pointer"
                                >
                                  <option value="minimal">Minimal Compact Split</option>
                                  <option value="bordered">Sharp Bordered Editorial</option>
                                  <option value="overlay">Compact Image Overlay</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Individual Promo Card Editors */}
                          <div className="space-y-3">
                            {promoCards.items.map((item, cardIdx) => {
                              const cardUploadKey = `promo-card-${item.id}`;
                              const cardUploading = uploadingKey === cardUploadKey;
                              return (
                                <div
                                  key={item.id}
                                  className="p-4 bg-white border border-[#E5E5E5] space-y-3"
                                >
                                  <div className="flex items-center justify-between gap-2 border-b border-[#F2F2F2] pb-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-[10px] font-mono text-neutral-400">
                                        #{cardIdx + 1}
                                      </span>
                                      <span className="text-xs font-semibold text-black truncate">
                                        {item.title}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        disabled={cardIdx === 0}
                                        onClick={() => handleMovePromoItem(cardIdx, -1)}
                                        className="w-6 h-6 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <ArrowUp className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={cardIdx === promoCards.items.length - 1}
                                        onClick={() => handleMovePromoItem(cardIdx, 1)}
                                        className="w-6 h-6 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                                      >
                                        <ArrowDown className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdatePromoItem(item.id, { enabled: !item.enabled })
                                        }
                                        className={`w-6 h-6 border inline-flex items-center justify-center cursor-pointer ${
                                          item.enabled
                                            ? 'border-black bg-black text-white'
                                            : 'border-[#E5E5E5] text-neutral-400'
                                        }`}
                                        title={item.enabled ? 'Enabled' : 'Hidden'}
                                      >
                                        {item.enabled ? (
                                          <Eye className="w-3 h-3" />
                                        ) : (
                                          <EyeOff className="w-3 h-3" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeletePromoItem(item)}
                                        className="w-6 h-6 border border-[#E5E5E5] text-neutral-500 hover:border-red-600 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                                        title="Delete card"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Kicker
                                      </label>
                                      <input
                                        type="text"
                                        value={item.kicker}
                                        onChange={(e) =>
                                          handleUpdatePromoItem(item.id, { kicker: e.target.value })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Title
                                      </label>
                                      <input
                                        type="text"
                                        value={item.title}
                                        onChange={(e) =>
                                          handleUpdatePromoItem(item.id, { title: e.target.value })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                                      />
                                    </div>
                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Short Description
                                      </label>
                                      <input
                                        type="text"
                                        value={item.description}
                                        onChange={(e) =>
                                          handleUpdatePromoItem(item.id, {
                                            description: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        CTA Label
                                      </label>
                                      <input
                                        type="text"
                                        value={item.ctaLabel}
                                        onChange={(e) =>
                                          handleUpdatePromoItem(item.id, {
                                            ctaLabel: e.target.value,
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Theme
                                      </label>
                                      <select
                                        value={item.theme}
                                        onChange={(e) =>
                                          handleUpdatePromoItem(item.id, {
                                            theme: e.target.value as SmallPromoCardItem['theme'],
                                          })
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                      >
                                        <option value="light">Crisp White</option>
                                        <option value="neutral">Soft Neutral</option>
                                        <option value="dark">Obsidian Dark</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Link Type
                                      </label>
                                      <select
                                        value={item.linkType}
                                        onChange={(e) => {
                                          const lt = e.target.value as SmallPromoCardItem['linkType'];
                                          handleUpdatePromoItem(item.id, {
                                            linkType: lt,
                                            linkTarget:
                                              lt === 'category'
                                                ? activeCategories[0]?.slug || ''
                                                : lt === 'route'
                                                  ? 'products'
                                                  : '',
                                          });
                                        }}
                                        className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                      >
                                        <option value="category">Category Collection</option>
                                        <option value="route">Storefront Page</option>
                                        <option value="external">External URL</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                        Link Target
                                      </label>
                                      {item.linkType === 'category' ? (
                                        <select
                                          value={item.linkTarget}
                                          onChange={(e) =>
                                            handleUpdatePromoItem(item.id, {
                                              linkTarget: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                        >
                                          {activeCategories.map((c) => (
                                            <option key={c.id} value={c.slug}>
                                              {c.name}
                                            </option>
                                          ))}
                                        </select>
                                      ) : item.linkType === 'route' ? (
                                        <select
                                          value={item.linkTarget}
                                          onChange={(e) =>
                                            handleUpdatePromoItem(item.id, {
                                              linkTarget: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                        >
                                          {INTERNAL_BANNER_ROUTES.map((r) => (
                                            <option key={r.value} value={r.value}>
                                              {r.label}
                                            </option>
                                          ))}
                                        </select>
                                      ) : (
                                        <input
                                          type="url"
                                          value={item.linkTarget}
                                          placeholder="https://..."
                                          onChange={(e) =>
                                            handleUpdatePromoItem(item.id, {
                                              linkTarget: e.target.value,
                                            })
                                          }
                                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4]"
                                        />
                                      )}
                                    </div>
                                  </div>

                                  <div className="pt-2 border-t border-[#F2F2F2] flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2 min-w-0">
                                      {item.imageUrl ? (
                                        <img
                                          src={item.imageUrl}
                                          alt={item.title}
                                          referrerPolicy="no-referrer"
                                          className="w-10 h-10 object-cover border border-[#E5E5E5] shrink-0"
                                        />
                                      ) : (
                                        <div className="w-10 h-10 bg-[#F4F4F4] border border-[#E5E5E5] flex items-center justify-center shrink-0">
                                          <ImageIcon className="w-4 h-4 text-neutral-400" />
                                        </div>
                                      )}
                                      <span className="text-[11px] text-neutral-500 truncate">
                                        {item.imageUrl ? 'Custom image uploaded' : 'Optional thumbnail'}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <label className="px-2.5 py-1 border border-black bg-black text-white text-[10px] font-mono uppercase cursor-pointer">
                                        {cardUploading
                                          ? 'Uploading...'
                                          : item.imageUrl
                                            ? 'Replace'
                                            : 'Upload'}
                                        <input
                                          type="file"
                                          accept="image/*"
                                          disabled={cardUploading}
                                          className="hidden"
                                          onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            e.target.value = '';
                                            if (!file) return;
                                            void handleUploadImage(
                                              file,
                                              cardUploadKey,
                                              (url, publicId) =>
                                                handleUpdatePromoItem(item.id, {
                                                  imageUrl: url,
                                                  imagePublicId: publicId,
                                                })
                                            );
                                          }}
                                        />
                                      </label>
                                      {item.imageUrl && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleRemoveImage(item.imagePublicId, () =>
                                              handleUpdatePromoItem(item.id, {
                                                imageUrl: '',
                                                imagePublicId: '',
                                              })
                                            )
                                          }
                                          className="px-2 py-1 border border-[#D4D4D4] text-[10px] text-neutral-700 hover:border-black cursor-pointer"
                                        >
                                          Remove
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Standard Section Copy Inputs */}
                      {section.id !== 'hero-banner' &&
                        section.id !== 'featured-products' &&
                        !isSpecializedBanner && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Kicker
                              </label>
                              <input
                                type="text"
                                value={section.kicker || ''}
                                onChange={(e) =>
                                  updateSection(section.id, (s) => ({
                                    ...s,
                                    kicker: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Section Title
                              </label>
                              <input
                                type="text"
                                value={section.title || ''}
                                onChange={(e) =>
                                  updateSection(section.id, (s) => ({ ...s, title: e.target.value }))
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                                Description / Subtitle
                              </label>
                              <input
                                type="text"
                                value={section.subtitle || ''}
                                onChange={(e) =>
                                  updateSection(section.id, (s) => ({
                                    ...s,
                                    subtitle: e.target.value,
                                  }))
                                }
                                className="w-full px-3 py-1.5 text-xs bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                              />
                            </div>
                          </div>
                        )}

                      {/* Section Layout Picker */}
                      {layoutChoices && (
                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1.5">
                            Section Presentation Style
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {layoutChoices.map((choice) => (
                              <button
                                key={choice.id}
                                type="button"
                                onClick={() =>
                                  updateSection(section.id, (s) => ({ ...s, layout: choice.id }))
                                }
                                className={`px-3 py-2 text-xs border text-left cursor-pointer ${
                                  section.layout === choice.id
                                    ? 'bg-black text-white border-black'
                                    : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                                }`}
                              >
                                {choice.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Category Progressive Reveal & Card Style Settings */}
                      {section.id === 'shop-by-category' && (
                        <div className="space-y-4">
                          <div className="p-4 bg-white border border-[#E5E5E5] space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-black font-semibold">
                                Progressive Display &amp; Card Options
                              </p>
                              <button
                                type="button"
                                onClick={() => onNavigateTab('categories')}
                                className="px-2.5 py-1 border border-black text-[10px] font-mono uppercase hover:bg-black hover:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>Manage Categories &amp; Images</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                  Category Card Style
                                </label>
                                <select
                                  value={categorySettings.cardStyle}
                                  onChange={(e) =>
                                    updateCategorySettings({
                                      cardStyle: e.target.value as CategoryDisplayConfig['cardStyle'],
                                    })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                >
                                  <option value="minimal-square">Minimal Square (1:1)</option>
                                  <option value="editorial-4x5">Editorial Portrait (4:5)</option>
                                  <option value="compact-row">Compact Wide (4:3)</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                  Initial Rows Shown
                                </label>
                                <select
                                  value={categorySettings.initialRows}
                                  onChange={(e) =>
                                    updateCategorySettings({ initialRows: Number(e.target.value) })
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                                >
                                  {[1, 2, 3, 4, 5, 6].map((r) => (
                                    <option key={r} value={r}>
                                      {r} {r === 1 ? 'Row' : 'Rows'} initially
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                  Auto-Reveal Interval
                                </label>
                                <select
                                  value={categorySettings.revealDelayMs}
                                  onChange={(e) =>
                                    updateCategorySettings({
                                      revealDelayMs: Number(e.target.value),
                                    })
                                  }
                                  disabled={!categorySettings.progressiveRevealEnabled}
                                  className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                                >
                                  <option value={1200}>1.2s (Quick)</option>
                                  <option value={1800}>1.8s (Smooth)</option>
                                  <option value={2200}>2.2s (Recommended)</option>
                                  <option value={3200}>3.2s (Leisurely)</option>
                                  <option value={4500}>4.5s (Slow)</option>
                                </select>
                              </div>

                              <div className="space-y-2 pt-1">
                                <label className="flex items-center gap-2 text-xs text-neutral-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={categorySettings.progressiveRevealEnabled}
                                    onChange={(e) =>
                                      updateCategorySettings({
                                        progressiveRevealEnabled: e.target.checked,
                                      })
                                    }
                                    className="accent-black"
                                  />
                                  <span>Enable progressive reveal</span>
                                </label>
                                <label className="flex items-center gap-2 text-xs text-neutral-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={categorySettings.showProductCount}
                                    onChange={(e) =>
                                      updateCategorySettings({ showProductCount: e.target.checked })
                                    }
                                    className="accent-black"
                                  />
                                  <span>Show style count</span>
                                </label>
                                <label className="flex items-center gap-2 text-xs text-neutral-800 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={categorySettings.showBespokeTile}
                                    onChange={(e) =>
                                      updateCategorySettings({ showBespokeTile: e.target.checked })
                                    }
                                    className="accent-black"
                                  />
                                  <span>Show Custom Bulk CTA tile</span>
                                </label>
                              </div>
                            </div>
                          </div>

                          {activeCategories.length > 0 && (
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                                  Categories Displayed (Leave unchecked to show all)
                                </label>
                                {(section.selectedCategorySlugs?.length || 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSection(section.id, (s) => ({
                                        ...s,
                                        selectedCategorySlugs: [],
                                      }))
                                    }
                                    className="text-[10px] font-mono text-neutral-500 hover:text-black cursor-pointer"
                                  >
                                    Show All
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                {activeCategories.map((cat) => {
                                  const selected = (section.selectedCategorySlugs || []).includes(
                                    cat.slug
                                  );
                                  return (
                                    <label
                                      key={cat.id}
                                      className={`px-2.5 py-1.5 border text-[11px] flex items-center gap-2 cursor-pointer ${
                                        selected
                                          ? 'border-black bg-white text-black font-medium'
                                          : 'border-[#E5E5E5] bg-white text-neutral-600'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={selected}
                                        onChange={() =>
                                          updateSection(section.id, (s) => {
                                            const cur = s.selectedCategorySlugs || [];
                                            return {
                                              ...s,
                                              selectedCategorySlugs: selected
                                                ? cur.filter((x) => x !== cat.slug)
                                                : [...cur, cat.slug],
                                            };
                                          })
                                        }
                                        className="accent-black"
                                      />
                                      <span className="truncate">{cat.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Max Items & Optional Product Selection for New Arrivals */}
                      {section.id === 'new-arrivals' && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                              Products Shown
                            </label>
                            <select
                              value={section.maxItems || 4}
                              onChange={(e) =>
                                updateSection(section.id, (s) => ({
                                  ...s,
                                  maxItems: Number(e.target.value),
                                }))
                              }
                              className="px-2.5 py-1 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                            >
                              {[2, 4, 6, 8].map((n) => (
                                <option key={n} value={n}>
                                  {n} products
                                </option>
                              ))}
                            </select>
                          </div>

                          {publishedProducts.length > 0 && (
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                                  Pin Specific Products (Optional — auto newest if empty)
                                </span>
                                {(section.selectedProductIds?.length || 0) > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSection(section.id, (s) => ({
                                        ...s,
                                        selectedProductIds: [],
                                      }))
                                    }
                                    className="text-[10px] font-mono text-neutral-500 hover:text-black cursor-pointer"
                                  >
                                    Clear Pins
                                  </button>
                                )}
                              </div>
                              <div className="max-h-36 overflow-y-auto border border-[#E5E5E5] bg-white divide-y divide-[#F2F2F2]">
                                {publishedProducts.slice(0, 20).map((prod) => {
                                  const pinned = (section.selectedProductIds || []).includes(
                                    prod.id
                                  );
                                  return (
                                    <label
                                      key={prod.id}
                                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-[#FAFAFA] cursor-pointer"
                                    >
                                      <span className="truncate text-neutral-800">{prod.name}</span>
                                      <input
                                        type="checkbox"
                                        checked={pinned}
                                        onChange={() =>
                                          updateSection(section.id, (s) => {
                                            const cur = s.selectedProductIds || [];
                                            return {
                                              ...s,
                                              selectedProductIds: pinned
                                                ? cur.filter((x) => x !== prod.id)
                                                : [...cur, prod.id],
                                            };
                                          })
                                        }
                                        className="accent-black shrink-0"
                                      />
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {/* Custom / Added / Duplicated Section Studio Editor */}
                      {!CORE_BUILTIN_IDS.has(section.id) && (
                        <SectionConfigEditor
                          section={section}
                          banners={banners}
                          categories={categories}
                          products={products}
                          brandSettings={brandSettings}
                          onChange={(next) => updateSection(section.id, () => next)}
                          onOpenBannerBuilder={onOpenBannerBuilder || (() => onNavigateTab('banners'))}
                        />
                      )}

                      {/* Optional Typography, Bold, Colors & Spacing Overrides on Built-in Sections */}
                      {CORE_BUILTIN_IDS.has(section.id) &&
                        section.id !== 'hero-banner' &&
                        !isSpecializedBanner && (
                          <details className="border border-[#E5E5E5] bg-white">
                            <summary className="px-3.5 py-2.5 text-[11px] font-mono uppercase tracking-[0.12em] text-black cursor-pointer select-none">
                              Typography, Bold Style, Colors &amp; Banners Override
                            </summary>
                            <div className="p-3.5 border-t border-[#EFEFEF]">
                              <SectionConfigEditor
                                section={section}
                                banners={banners}
                                categories={categories}
                                products={products}
                                brandSettings={brandSettings}
                                onChange={(next) => updateSection(section.id, () => next)}
                                onOpenBannerBuilder={onOpenBannerBuilder || (() => onNavigateTab('banners'))}
                              />
                            </div>
                          </details>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Section 8: Footer & Legal / Social Customization Card */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] pb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Section 8 · Storefront Footer
                </p>
                <h2 className="font-display text-sm font-semibold text-black">
                  Footer Columns, Legal Terms &amp; Social Links
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('content')}
                  className="px-2.5 py-1.5 border border-[#D4D4D4] text-[11px] font-medium hover:border-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Website Content</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('branding')}
                  className="px-2.5 py-1.5 border border-[#D4D4D4] text-[11px] font-medium hover:border-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Logo &amp; Branding</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  { key: 'showCategories', label: 'Categories Column' },
                  { key: 'showNavigation', label: 'Navigation Column' },
                  { key: 'showAccountColumn', label: 'Customer Account Links' },
                  { key: 'showContact', label: 'Contact & Factory Hours' },
                  { key: 'showTermsLink', label: 'Terms & Conditions Link' },
                ] as const
              ).map((col) => (
                <label
                  key={col.key}
                  className="px-3 py-2 border border-[#E5E5E5] bg-[#FAFAFA] text-xs flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={footerExtras[col.key]}
                    onChange={(e) => updateFooterExtras({ [col.key]: e.target.checked })}
                    className="accent-black"
                  />
                  <span>{col.label}</span>
                </label>
              ))}
              <label className="px-3 py-2 border border-[#E5E5E5] bg-[#FAFAFA] text-xs flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.footerVisible}
                  onChange={(e) => {
                    setSaveMessage(null);
                    setDraft((prev) => ({ ...prev, footerVisible: e.target.checked }));
                  }}
                  className="accent-black"
                />
                <span>Show Footer</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Instagram URL (Optional)
                </label>
                <input
                  type="url"
                  value={footerExtras.instagramUrl}
                  placeholder="https://instagram.com/..."
                  onChange={(e) => updateFooterExtras({ instagramUrl: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  LinkedIn URL (Optional)
                </label>
                <input
                  type="url"
                  value={footerExtras.linkedinUrl}
                  placeholder="https://linkedin.com/company/..."
                  onChange={(e) => updateFooterExtras({ linkedinUrl: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  WhatsApp Business URL (Optional)
                </label>
                <input
                  type="url"
                  value={footerExtras.whatsappUrl}
                  placeholder="https://wa.me/..."
                  onChange={(e) => updateFooterExtras({ whatsappUrl: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Custom Copyright Text (Optional)
              </label>
              <input
                type="text"
                value={footerExtras.copyrightText}
                placeholder="Defaults to CHOUDHARY & SONS. All rights reserved."
                onChange={(e) => updateFooterExtras({ copyrightText: e.target.value })}
                className="w-full px-3 py-1.5 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Terms &amp; Conditions Text (Shown in Footer Modal)
              </label>
              <textarea
                rows={3}
                value={footerExtras.termsAndConditions}
                onChange={(e) => updateFooterExtras({ termsAndConditions: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* RIGHT: Live Responsive Homepage Flow Preview */}
        <div className="xl:col-span-5 bg-white border border-[#E5E5E5] overflow-hidden xl:sticky xl:top-20">
          <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Live Page Flow Preview
              </p>
              <p className="text-xs font-semibold text-black">
                {visibleCount} Active Sections {draft.footerVisible ? '+ Footer' : '(No Footer)'}
              </p>
            </div>
            <div className="inline-flex border border-[#DCDCDC] bg-white">
              {(
                [
                  { id: 'desktop', icon: Monitor, label: 'Desktop' },
                  { id: 'tablet', icon: Tablet, label: 'Tablet' },
                  { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setPreviewViewport(vp.id)}
                    title={vp.label}
                    className={`p-1.5 cursor-pointer ${
                      previewViewport === vp.id
                        ? 'bg-black text-white'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 bg-[#EFEFEF] flex justify-center max-h-[680px] overflow-y-auto">
            <div
              className={`w-full bg-white border border-black/15 shadow-sm overflow-hidden transition-all duration-300 ${
                previewViewport === 'mobile'
                  ? 'max-w-[260px]'
                  : previewViewport === 'tablet'
                    ? 'max-w-[360px]'
                    : 'max-w-full'
              }`}
            >
              {/* Mini Storefront Header */}
              <div className="px-3 py-2 border-b border-[#EFEFEF] flex items-center justify-between bg-white">
                <span className="text-[8px] font-mono uppercase text-neutral-400">Menu</span>
                <span className="text-[9px] font-display font-semibold tracking-[0.16em] text-black">
                  CHOUDHARY &amp; SONS
                </span>
                <span className="text-[8px] font-mono text-neutral-400">Bag</span>
              </div>

              {/* Ordered Visible Sections */}
              <div className="divide-y divide-[#EFEFEF]">
                {draft.sections
                  .filter((s) => s.visible)
                  .map((sec) => (
                    <div
                      key={sec.id}
                      onClick={() => setExpandedId(sec.id)}
                      className={`cursor-pointer transition-all ${
                        expandedId === sec.id ? 'ring-1 ring-inset ring-black' : ''
                      }`}
                    >
                      {sec.id === 'hero-banner' && (
                        <div className="relative h-28 bg-[#0E0E0E] text-white p-3.5 flex flex-col justify-end overflow-hidden">
                          {activeBanner?.imageUrl && (
                            <img
                              src={activeBanner.imageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover opacity-50"
                            />
                          )}
                          <div className="relative z-10">
                            <p className="text-[7px] font-mono uppercase tracking-[0.14em] text-neutral-300">
                              1 · Hero Banner
                            </p>
                            <p className="text-xs font-display font-semibold leading-tight truncate">
                              {activeBanner?.headline || 'Uniforms That Define Your Identity.'}
                            </p>
                          </div>
                        </div>
                      )}

                      {(sec.id === 'custom-uniform-banner' || sec.id === 'campaign-banner-2') && (() => {
                        const cfg =
                          sec.id === 'custom-uniform-banner'
                            ? customUniformBanner
                            : campaignBanner2;
                        const isDark = cfg.theme === 'black' || cfg.theme === 'charcoal';
                        return (
                          <div
                            style={{
                              minHeight:
                                previewViewport === 'mobile'
                                  ? Math.max(48, Math.round(cfg.mobileHeightPx * 0.3))
                                  : Math.max(54, Math.round(cfg.heightPx * 0.3)),
                              backgroundColor:
                                cfg.theme === 'black'
                                  ? '#0C0C0C'
                                  : cfg.theme === 'charcoal'
                                    ? '#1F2024'
                                    : cfg.theme === 'neutral'
                                      ? '#F5F4F1'
                                      : '#FFFFFF',
                            }}
                            className={`relative p-3 flex items-center justify-between gap-2 overflow-hidden ${
                              isDark ? 'text-white' : 'text-black'
                            }`}
                          >
                            {cfg.imageUrl && (
                              <img
                                src={cfg.imageUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="absolute inset-0 w-full h-full object-cover opacity-35"
                              />
                            )}
                            <div className="relative z-10 min-w-0">
                              <p className="text-[7px] font-mono uppercase tracking-[0.14em] opacity-70 truncate">
                                {cfg.kicker}
                              </p>
                              <p className="text-[10px] font-display font-semibold truncate">
                                {cfg.title}
                              </p>
                            </div>
                            {cfg.buttonLabel && (
                              <span
                                className={`relative z-10 px-2 py-1 text-[7px] font-mono uppercase shrink-0 ${
                                  isDark ? 'bg-white text-black' : 'bg-black text-white'
                                }`}
                              >
                                {cfg.buttonLabel}
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      {sec.id === 'shop-by-category' && (
                        <div className="p-3 bg-[#FAFAFA]">
                          <p className="text-[10px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div
                            className={`mt-2 grid gap-1.5 ${
                              previewViewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-4'
                            }`}
                          >
                            {(activeCategories.length > 0
                              ? activeCategories
                              : [
                                  { id: '1', name: 'Corporate' },
                                  { id: '2', name: 'Industrial' },
                                  { id: '3', name: 'Hospitality' },
                                  { id: '4', name: 'Healthcare' },
                                ]
                            )
                              .slice(0, 4)
                              .map((c) => (
                                <div
                                  key={c.id}
                                  className="bg-white border border-[#E5E5E5] p-1.5 text-[8px] font-medium truncate text-black"
                                >
                                  <div className="aspect-square bg-[#F2F2F2] mb-1" />
                                  {c.name}
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {sec.id === 'shop-all-cta' && (
                        <div className="px-3 py-3 bg-white flex flex-col items-center justify-center text-center gap-1">
                          <span
                            className={`px-3 py-1 text-[8px] font-mono uppercase tracking-[0.12em] ${
                              shopAllCta.style === 'outline'
                                ? 'border border-black text-black bg-white'
                                : 'bg-black text-white'
                            }`}
                          >
                            {shopAllCta.buttonLabel}
                          </span>
                          <span className="text-[7px] text-neutral-500 truncate max-w-full">
                            {shopAllCta.helperText}
                          </span>
                        </div>
                      )}

                      {sec.id === 'promo-cards' && (
                        <div className="p-3 bg-[#FAFAFA]">
                          <p className="text-[10px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div
                            className={`mt-2 grid gap-1.5 ${
                              previewViewport === 'mobile'
                                ? 'grid-cols-1'
                                : promoCards.layout === '2-col'
                                  ? 'grid-cols-2'
                                  : 'grid-cols-3'
                            }`}
                          >
                            {promoCards.items
                              .filter((i) => i.enabled)
                              .slice(0, 3)
                              .map((card) => (
                                <div
                                  key={card.id}
                                  className={`p-2 border border-[#E5E5E5] ${
                                    card.theme === 'dark'
                                      ? 'bg-[#141414] text-white'
                                      : 'bg-white text-black'
                                  }`}
                                >
                                  <p className="text-[8px] font-semibold truncate">{card.title}</p>
                                  <p className="text-[7px] opacity-65 truncate mt-0.5">
                                    {card.ctaLabel}
                                  </p>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {(sec.id === 'featured-products' || sec.id === 'new-arrivals') && (
                        <div className="p-3 bg-white">
                          <p className="text-[8px] font-mono uppercase text-neutral-400">
                            {sec.kicker}
                          </p>
                          <p className="text-[11px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div
                            className={`mt-2 grid gap-1.5 ${
                              previewViewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-4'
                            }`}
                          >
                            {[0, 1, 2, 3]
                              .slice(0, previewViewport === 'mobile' ? 2 : 4)
                              .map((i) => (
                                <div key={i} className="space-y-1">
                                  <div className="aspect-[3/4] bg-[#F4F4F4] border border-[#ECECEC]" />
                                  <div className="h-1.5 w-3/4 bg-neutral-800" />
                                  <div className="h-1 w-1/2 bg-neutral-300" />
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {sec.id === 'editorial-campaigns' && (
                        <div className="p-3 bg-white">
                          <p className="text-[8px] font-mono uppercase text-neutral-400">
                            {sec.kicker}
                          </p>
                          <p className="text-[11px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div
                            className={`mt-2 grid gap-1.5 ${
                              previewViewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-3'
                            }`}
                          >
                            {[0, 1, 2]
                              .slice(0, previewViewport === 'mobile' ? 2 : 3)
                              .map((i) => (
                                <div key={i} className="aspect-[4/5] bg-[#161616] p-1.5 flex items-end">
                                  <div className="w-2/3 h-1 bg-white/70" />
                                </div>
                              ))}
                          </div>
                        </div>
                      )}

                      {sec.id === 'brand-editorial' && (
                        <div className="p-3 bg-[#FAFAFA]">
                          <p className="text-[10px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div
                            className={`mt-2 grid gap-1.5 ${
                              previewViewport === 'mobile' ? 'grid-cols-2' : 'grid-cols-4'
                            }`}
                          >
                            {[0, 1, 2, 3].map((i) => (
                              <div key={i} className="h-8 bg-white border border-[#E5E5E5]" />
                            ))}
                          </div>
                        </div>
                      )}

                      {sec.id === 'testimonials' && (
                        <div className="p-3 bg-white">
                          <p className="text-[10px] font-display font-semibold text-black truncate">
                            {sec.title}
                          </p>
                          <div className="mt-2 grid grid-cols-3 gap-1.5">
                            {[0, 1, 2].map((i) => (
                              <div key={i} className="h-9 bg-[#FAFAFA] border border-[#E5E5E5]" />
                            ))}
                          </div>
                        </div>
                      )}

                      {sec.id === 'bulk-enquiry' && (
                        <div
                          className={`p-3.5 ${
                            sec.layout === 'light-bordered'
                              ? 'bg-[#FAFAFA] text-black'
                              : 'bg-black text-white'
                          }`}
                        >
                          <p className="text-[10px] font-display font-semibold truncate">
                            {sec.title}
                          </p>
                          <span
                            className={`mt-1.5 inline-block px-2 py-0.5 text-[7px] font-mono uppercase ${
                              sec.layout === 'light-bordered'
                                ? 'bg-black text-white'
                                : 'bg-white text-black'
                            }`}
                          >
                            Request Bulk Quote
                          </span>
                        </div>
                      )}
                      {!CORE_BUILTIN_IDS.has(sec.id) && (
                        <div
                          className="p-3 border-l-2 border-black"
                          style={{
                            backgroundColor: sec.backgroundColor || '#FFFFFF',
                            color: sec.textColor || '#111111',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[7px] font-mono uppercase tracking-[0.14em] opacity-60 truncate">
                              Custom · {sec.sectionType || 'custom-content'}
                            </p>
                            {sec.headingBold !== false && (
                              <span className="text-[7px] font-mono uppercase opacity-50">Bold</span>
                            )}
                          </div>
                          <p className="text-[10px] font-display font-semibold truncate mt-0.5">
                            {sec.title || sec.label}
                          </p>
                          {sec.subtitle && (
                            <p className="text-[8px] opacity-70 truncate mt-0.5">{sec.subtitle}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
              </div>

              {/* Footer Block */}
              {draft.footerVisible && (
                <div className="px-3 py-3 bg-[#0A0A0A] text-neutral-400 text-[8px] font-mono uppercase flex items-center justify-between">
                  <span>Footer · CHOUDHARY &amp; SONS</span>
                  <span>Visible</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Section Library Picker Modal (18 Block Types) */}
      {showSectionLibrary && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-4xl w-full max-h-[88vh] flex flex-col border border-black/20 shadow-2xl">
            <div className="px-6 py-4 border-b border-[#EFEFEF] flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                  18 Modular Storefront Blocks
                </p>
                <h3 className="font-display text-base font-semibold text-black flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Add New Homepage Section</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSectionLibrary(false)}
                className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-[#EFEFEF] bg-[#FAFAFA] flex flex-wrap items-center gap-1.5">
              {['All', 'Banners & Hero', 'Catalog & Products', 'Promotional & CTA', 'Editorial & Brand'].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryFilter(cat)}
                    className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] border cursor-pointer ${
                      libraryFilter === cat
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-neutral-700 border-[#DCDCDC] hover:border-black'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SECTION_LIBRARY_CATALOG.filter(
                (item) => libraryFilter === 'All' || item.category === libraryFilter
              ).map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => handleAddSectionFromLibrary(item.type)}
                  className="text-left p-4 border border-[#E5E5E5] hover:border-black bg-white hover:bg-[#FAFAFA] transition-colors flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-neutral-400">
                      {item.category}
                    </span>
                    <p className="mt-1 font-display text-sm font-semibold text-black">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-black inline-flex items-center gap-1">
                    <Plus className="w-3 h-3" />
                    <span>Insert Section</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Previous Published Layout Dialog */}
      {confirmRestoreOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="font-display text-base font-semibold text-black">
                Restore Previous Published Version?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              This will immediately roll back the live storefront layout and page designs to the
              snapshot saved before your last Publish Live action.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-medium text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRestorePrevious()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
              >
                Restore Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Reset Dialog */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="font-display text-base font-semibold text-black">
                Reset Homepage Layout?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              This restores the default homepage section sequence, visibility toggles, and titles.
              Existing banners, categories, and products remain completely untouched.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-medium text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
