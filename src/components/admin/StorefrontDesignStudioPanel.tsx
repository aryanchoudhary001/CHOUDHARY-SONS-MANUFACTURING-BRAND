import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck,
  History,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Monitor,
  Palette,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  PAGE_LAYOUT_CATALOG,
  SECTION_LIBRARY_CATALOG,
  STUDIO_FONTS,
  createSectionFromLibrary,
  getDraftHomepageLayout,
  normalizeHomepageLayoutConfig,
} from '../../config/storefrontStudio';
import { BUILT_IN_BANNER_TEMPLATES } from '../../lib/bannerTemplates';
import {
  getBannerDisplayTitle,
  getLayoutModeLabel,
  normalizeCarouselSettings,
  resolveBannerConfig,
} from '../../lib/bannerUtils';
import {
  publishHomepageLayoutToFirestore,
  restorePreviousHomepageLayoutInFirestore,
  saveBannerCarouselSettingsToFirestore,
  saveHomepageLayoutDraftToFirestore,
} from '../../lib/firestoreService';
import {
  AdminTab,
  BannerCarouselSettings,
  BannerTemplateItem,
  BrandSettings,
  Category,
  HeroBanner,
  HomepageLayoutConfig,
  HomepageSectionConfig,
  HomepageSectionId,
  PageDesignKey,
  PageLayoutConfig,
  Product,
  SectionLibraryType,
  StudioFontId,
} from '../../types';
import { PageDesignZoneWrapper } from '../PageDesignZoneWrapper';
import { HomepageLayoutStudioPanel } from './HomepageLayoutStudioPanel';
import { SectionConfigEditor } from './SectionConfigEditor';

interface StorefrontDesignStudioPanelProps {
  brandSettings: BrandSettings;
  banners: HeroBanner[];
  categories: Category[];
  products: Product[];
  onNavigateTab: (tab: AdminTab) => void;
  onOpenNewBanner: (defaultPage?: PageDesignKey) => void;
  onOpenBannerWithTemplate: (template: BannerTemplateItem) => void;
  onEditBanner: (banner: HeroBanner) => void;
  onDuplicateBanner: (banner: HeroBanner) => Promise<void>;
  onToggleBannerActive: (banner: HeroBanner) => Promise<void>;
  onDeleteBanner: (banner: HeroBanner) => Promise<void>;
  onPreviewStorefront: () => void;
  onNotify: (msg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

type StudioSubTab = 'overview' | 'homepage' | 'pages' | 'banners' | 'library';

export const StorefrontDesignStudioPanel: React.FC<StorefrontDesignStudioPanelProps> = ({
  brandSettings,
  banners,
  categories,
  products,
  onNavigateTab,
  onOpenNewBanner,
  onOpenBannerWithTemplate,
  onEditBanner,
  onDuplicateBanner,
  onToggleBannerActive,
  onDeleteBanner,
  onPreviewStorefront,
  onNotify,
  onDirtyChange,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('overview');
  const [selectedPageKey, setSelectedPageKey] = useState<PageDesignKey>('products');
  const [pagePreviewViewport, setPagePreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [expandedPageSectionId, setExpandedPageSectionId] = useState<string | null>(null);
  const [pageSectionPickerZone, setPageSectionPickerZone] = useState<'topSections' | 'bottomSections' | null>(null);
  const [bannerSearch, setBannerSearch] = useState('');
  const [bannerFilter, setBannerFilter] = useState<string>('all');
  const [confirmDeleteBanner, setConfirmDeleteBanner] = useState<HeroBanner | null>(null);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [homepageFocusId, setHomepageFocusId] = useState<HomepageSectionId | null>(null);

  const liveSavedLayout = useMemo(
    () => normalizeHomepageLayoutConfig(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const savedDraftLayout = useMemo(
    () => getDraftHomepageLayout(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const [draftLayout, setDraftLayout] = useState<HomepageLayoutConfig>(savedDraftLayout);
  const [carouselDraft, setCarouselDraft] = useState<BannerCarouselSettings>(() =>
    normalizeCarouselSettings(brandSettings.bannerCarousel)
  );
  const [saving, setSaving] = useState(false);
  const [savingCarousel, setSavingCarousel] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const isPagesDirty = useMemo(
    () => JSON.stringify(draftLayout) !== JSON.stringify(savedDraftLayout),
    [draftLayout, savedDraftLayout]
  );

  useEffect(() => {
    if (!isPagesDirty) {
      setDraftLayout(savedDraftLayout);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedDraftLayout]);

  useEffect(() => {
    setCarouselDraft(normalizeCarouselSettings(brandSettings.bannerCarousel));
  }, [brandSettings.bannerCarousel]);

  useEffect(() => {
    if (subTab !== 'homepage') {
      onDirtyChange?.(isPagesDirty);
    }
    return () => {
      if (subTab !== 'homepage') onDirtyChange?.(false);
    };
  }, [isPagesDirty, subTab, onDirtyChange]);

  const activeBanners = banners.filter((b) => b.active);
  const draftBanners = banners.filter((b) => !b.active);
  const customTemplates = draftLayout.bannerTemplates || [];
  const allTemplates = [...BUILT_IN_BANNER_TEMPLATES, ...customTemplates];

  const customizedPagesCount = PAGE_LAYOUT_CATALOG.filter((p) => {
    if (p.pageKey === 'home') return true;
    const pl = draftLayout.pageLayouts?.[p.pageKey];
    return Boolean(
      pl &&
        ((pl.heroBannerIds?.length || 0) > 0 ||
          pl.topSections.length > 0 ||
          pl.bottomSections.length > 0 ||
          pl.pageHeaderOverride?.enabled ||
          pl.typographyOverride?.headingFont ||
          pl.typographyOverride?.bodyFont)
    );
  }).length;

  const hasSavedDraft =
    liveSavedLayout.publishStatus === 'draft' && Boolean(liveSavedLayout.draftState);

  const getOrInitPageLayout = (key: PageDesignKey): PageLayoutConfig => {
    return (
      draftLayout.pageLayouts?.[key] || {
        pageKey: key,
        enabled: true,
        heroBannerIds: [],
        topSections: [],
        bottomSections: [],
      }
    );
  };

  const updateSelectedPageLayout = (updater: (cur: PageLayoutConfig) => PageLayoutConfig) => {
    setStatusNotice(null);
    setDraftLayout((prev) => {
      const current =
        prev.pageLayouts?.[selectedPageKey] || {
          pageKey: selectedPageKey,
          enabled: true,
          heroBannerIds: [],
          topSections: [],
          bottomSections: [],
        };
      return {
        ...prev,
        pageLayouts: {
          ...(prev.pageLayouts || {}),
          [selectedPageKey]: {
            ...updater(current),
            pageKey: selectedPageKey,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleSaveStudioDraft = async () => {
    setSaving(true);
    setStatusNotice(null);
    try {
      await saveHomepageLayoutDraftToFirestore(brandSettings.homepageLayout, draftLayout);
      const msg = 'Design Studio draft saved safely without modifying the live site.';
      setStatusNotice(msg);
      onNotify(msg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishStudioLive = async () => {
    setSaving(true);
    setStatusNotice(null);
    try {
      const published = await publishHomepageLayoutToFirestore(
        brandSettings.homepageLayout,
        draftLayout
      );
      setDraftLayout(published);
      const msg = 'All storefront page designs, sections & typography published live.';
      setStatusNotice(msg);
      onNotify(msg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to publish design changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePrevious = async () => {
    setConfirmRestoreOpen(false);
    setSaving(true);
    setStatusNotice(null);
    try {
      const restored = await restorePreviousHomepageLayoutInFirestore(brandSettings.homepageLayout);
      if (restored) {
        setDraftLayout(restored);
        const msg = 'Restored previous published storefront layout live.';
        setStatusNotice(msg);
        onNotify(msg);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to restore previous layout.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSectionToPage = (
    zone: 'topSections' | 'bottomSections',
    type: SectionLibraryType
  ) => {
    const cur = getOrInitPageLayout(selectedPageKey);
    const list = cur[zone] || [];
    const newSec = createSectionFromLibrary(type, list.length + 1);
    updateSelectedPageLayout((p) => ({
      ...p,
      [zone]: [...(p[zone] || []), newSec].map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    }));
    setExpandedPageSectionId(newSec.id);
    setPageSectionPickerZone(null);
    onNotify(`Inserted "${newSec.label}" into ${zone === 'topSections' ? 'Top' : 'Bottom'} Zone.`);
  };

  const handleMovePageSection = (
    zone: 'topSections' | 'bottomSections',
    index: number,
    delta: -1 | 1
  ) => {
    updateSelectedPageLayout((p) => {
      const arr = [...(p[zone] || [])];
      const target = index + delta;
      if (target < 0 || target >= arr.length) return p;
      const [moved] = arr.splice(index, 1);
      arr.splice(target, 0, moved);
      return {
        ...p,
        [zone]: arr.map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
      };
    });
  };

  const handleDuplicatePageSection = (zone: 'topSections' | 'bottomSections', index: number) => {
    updateSelectedPageLayout((p) => {
      const arr = [...(p[zone] || [])];
      const src = arr[index];
      if (!src) return p;
      const copy: HomepageSectionConfig = {
        ...JSON.parse(JSON.stringify(src)),
        id: `sec-pg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        label: `${src.label} (Copy)`,
      };
      arr.splice(index + 1, 0, copy);
      setExpandedPageSectionId(copy.id);
      return {
        ...p,
        [zone]: arr.map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
      };
    });
  };

  const handleDeletePageSection = (zone: 'topSections' | 'bottomSections', id: string) => {
    updateSelectedPageLayout((p) => ({
      ...p,
      [zone]: (p[zone] || [])
        .filter((s) => s.id !== id)
        .map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    }));
    if (expandedPageSectionId === id) setExpandedPageSectionId(null);
  };

  const handleAddBlockToHomepageFromLibrary = async (type: SectionLibraryType) => {
    const nextSec = createSectionFromLibrary(type, draftLayout.sections.length + 1);
    const updated: HomepageLayoutConfig = {
      ...draftLayout,
      sections: [...draftLayout.sections, nextSec].map((s, idx) => ({ ...s, sortOrder: idx + 1 })),
    };
    setDraftLayout(updated);
    setSaving(true);
    try {
      await saveHomepageLayoutDraftToFirestore(brandSettings.homepageLayout, updated);
      setHomepageFocusId(nextSec.id);
      setSubTab('homepage');
      onNotify(`Added "${nextSec.label}" to Homepage Draft. Configure it and click Publish Live.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add section.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomTemplate = async (templateId: string) => {
    const nextTemplates = (draftLayout.bannerTemplates || []).filter((t) => t.id !== templateId);
    const updated: HomepageLayoutConfig = {
      ...draftLayout,
      bannerTemplates: nextTemplates,
    };
    setDraftLayout(updated);
    try {
      await publishHomepageLayoutToFirestore(brandSettings.homepageLayout, updated);
      onNotify('Custom banner template deleted.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete template.');
    }
  };

  const handleSaveCarousel = async () => {
    setSavingCarousel(true);
    try {
      await saveBannerCarouselSettingsToFirestore(carouselDraft);
      onNotify('Banner carousel playback settings published live.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save carousel settings.');
    } finally {
      setSavingCarousel(false);
    }
  };

  const filteredBanners = useMemo(() => {
    const q = bannerSearch.trim().toLowerCase();
    return banners.filter((b) => {
      const resolved = resolveBannerConfig(b);
      const title = getBannerDisplayTitle(b).toLowerCase();
      if (q && !title.includes(q) && !(b.kicker || '').toLowerCase().includes(q)) {
        return false;
      }
      if (bannerFilter === 'active') return b.active;
      if (bannerFilter === 'draft') return !b.active;
      if (bannerFilter !== 'all') {
        return resolved.bannerType === bannerFilter;
      }
      return true;
    });
  }, [banners, bannerSearch, bannerFilter]);

  const selectedPageMeta =
    PAGE_LAYOUT_CATALOG.find((p) => p.pageKey === selectedPageKey) || PAGE_LAYOUT_CATALOG[1];
  const currentPageLayout = getOrInitPageLayout(selectedPageKey);

  return (
    <div className="space-y-6">
      {/* Studio Command Header */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>CHOUDHARY &amp; SONS · Storefront Design Studio</span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-bold text-black tracking-tight">
              Visual Storefront, Banners &amp; All-Pages Designer
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Design editorial multi-panel banners, rearrange or add modular homepage sections,
              customize typography with bold weights, and enrich all 9 storefront pages with Draft &amp; Publish safety.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenNewBanner(subTab === 'pages' ? selectedPageKey : 'home')}
              className="px-4 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Banner</span>
            </button>
            <button
              type="button"
              onClick={onPreviewStorefront}
              className="px-3.5 py-2.5 border border-[#D4D4D4] bg-white text-xs font-medium text-black hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Storefront</span>
            </button>
          </div>
        </div>

        {/* Workspace Sub-Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#EFEFEF]">
          {(
            [
              { id: 'overview', label: 'Studio Overview', icon: LayoutTemplate },
              { id: 'homepage', label: 'Homepage Builder', icon: Layers },
              { id: 'pages', label: 'All Pages Designer (9)', icon: FileCheck },
              { id: 'banners', label: `Banners & Carousels (${banners.length})`, icon: ImageIcon },
              { id: 'library', label: 'Templates & Blocks Library', icon: Sparkles },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 text-xs font-medium inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                  active
                    ? 'bg-black text-white border-black'
                    : 'bg-white text-neutral-700 border-[#DCDCDC] hover:border-black hover:text-black'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. STUDIO OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Draft vs Live Control Banner */}
          <div className="bg-white border border-[#E5E5E5] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.12em] border ${
                    hasSavedDraft || isPagesDirty
                      ? 'bg-[#FFFDF5] border-[#E5D399] text-[#6B5416]'
                      : 'bg-[#F6FAF7] border-[#CBE4D1] text-[#174D28]'
                  }`}
                >
                  {isPagesDirty
                    ? 'Unsaved Studio Changes'
                    : hasSavedDraft
                      ? 'Private Draft Active'
                      : 'Live Published Synchronized'}
                </span>
                {liveSavedLayout.publishedAt && (
                  <span className="text-[11px] font-mono text-neutral-400">
                    Last Published: {new Date(liveSavedLayout.publishedAt).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-black">
                {hasSavedDraft
                  ? 'You have unpublished draft changes saved privately. Public customers continue seeing your live version until published.'
                  : 'Your public CHOUDHARY & SONS storefront reflects the latest published layout.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePublishStudioLive()}
                className="px-4 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Publishing...' : 'Publish Changes Live'}
              </button>
              {liveSavedLayout.previousPublished && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setConfirmRestoreOpen(true)}
                  className="px-3.5 py-2.5 border border-[#D4D4D4] text-xs font-medium text-neutral-800 hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Restore Previous</span>
                </button>
              )}
            </div>
          </div>

          {/* Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E5E5] p-5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Published Banners
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-black tabular-nums">
                {activeBanners.length}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                {draftBanners.length} saved as draft
              </p>
            </div>
            <div className="bg-white border border-[#E5E5E5] p-5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Homepage Blocks
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-black tabular-nums">
                {draftLayout.sections.filter((s) => s.visible).length}/{draftLayout.sections.length}
              </p>
              <p className="mt-1 text-xs text-neutral-500">Visible modular sections</p>
            </div>
            <div className="bg-white border border-[#E5E5E5] p-5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Storefront Pages
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-black tabular-nums">
                {customizedPagesCount}/9
              </p>
              <p className="mt-1 text-xs text-neutral-500">With custom design layers</p>
            </div>
            <div className="bg-white border border-[#E5E5E5] p-5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Templates &amp; Blocks
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-black tabular-nums">
                {allTemplates.length}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                12 built-in + {customTemplates.length} saved
              </p>
            </div>
          </div>

          {/* Workspace Launch Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setSubTab('homepage')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <Layers className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">Homepage Builder</h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Reorder sections, insert from 18 block types, duplicate existing blocks, toggle bold typography &amp; preview live.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('pages')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <FileCheck className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">
                All 9 Pages Designer
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Add top banners, bottom collection grids, custom headers, and page typography across Catalog, Custom Uniforms, Industries &amp; more.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('banners')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <ImageIcon className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">
                Editorial Banners &amp; Carousels
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Build 3-panel, 4-panel, split, marquee strip &amp; full-hero banners with Cloudinary uploads and per-device responsive sizing.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('library')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">
                Templates &amp; Blocks Library
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Start instantly from 12 curated editorial banner templates or drop any of 18 storefront blocks into your homepage.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('theme-studio')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <Wand2 className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">
                Global Theme &amp; Font Studio
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Customize sitewide color palettes, global font pairing, button geometry, header look &amp; scroll reveal animations.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('branding')}
              className="text-left bg-white border border-[#E5E5E5] hover:border-black p-6 space-y-2 transition-colors cursor-pointer"
            >
              <Palette className="w-5 h-5 text-black" />
              <h3 className="font-display text-base font-bold text-black">
                Logo &amp; Website Copy
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Update official brand logo, tagline, footer manufacturing notes, About narrative &amp; contact channels.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* 2. HOMEPAGE BUILDER (Upgraded Studio Panel) */}
      {subTab === 'homepage' && (
        <HomepageLayoutStudioPanel
          brandSettings={brandSettings}
          banners={banners}
          categories={categories}
          products={products}
          onNavigateTab={onNavigateTab}
          onNotify={onNotify}
          onDirtyChange={onDirtyChange}
          onOpenBannerBuilder={() => onOpenNewBanner('home')}
          initialExpandedSectionId={homepageFocusId}
        />
      )}

      {/* 3. ALL 9 PAGES DESIGNER */}
      {subTab === 'pages' && (
        <div className="space-y-6">
          {/* Page Selector & Publish Bar */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Select Any Storefront Page to Customize Safely
                </p>
                <h2 className="font-display text-base font-bold text-black">
                  Page Layout &amp; Section Zones
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveStudioDraft()}
                  className="px-3.5 py-2 border border-black bg-white text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handlePublishStudioLive()}
                  className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Live'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {PAGE_LAYOUT_CATALOG.map((pg) => {
                const active = selectedPageKey === pg.pageKey;
                return (
                  <button
                    key={pg.pageKey}
                    type="button"
                    onClick={() => {
                      setSelectedPageKey(pg.pageKey);
                      setExpandedPageSectionId(null);
                    }}
                    className={`px-3 py-2.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-black text-white border-black'
                        : 'bg-[#FAFAFA] text-black border-[#E5E5E5] hover:border-black'
                    }`}
                  >
                    <p className="text-xs font-semibold truncate">{pg.label}</p>
                    <p
                      className={`text-[10px] font-mono truncate mt-0.5 ${
                        active ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      /{pg.pageKey === 'home' ? '' : pg.pageKey}
                    </p>
                  </button>
                );
              })}
            </div>

            {statusNotice && (
              <div className="px-4 py-2.5 bg-[#F6FAF7] border border-[#CBE4D1] text-xs text-[#174D28] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusNotice}</span>
              </div>
            )}
          </div>

          {selectedPageKey === 'home' ? (
            <div className="bg-white border border-[#E5E5E5] p-8 text-center space-y-3">
              <p className="font-display text-lg font-bold text-black">
                Home Page is Configured in the Homepage Builder
              </p>
              <p className="text-xs text-neutral-600 max-w-lg mx-auto">
                The primary storefront homepage supports full section reordering, specialized cards,
                and footer control inside Homepage Builder.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('homepage')}
                className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                Open Homepage Builder
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* LEFT: Page Controls */}
              <div className="xl:col-span-7 space-y-5">
                {/* Locked Core Safety Card + Page Enable Toggle */}
                <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-black">
                        {selectedPageMeta.label}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {selectedPageMeta.description}
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#DCDCDC] bg-[#FAFAFA] text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={currentPageLayout.enabled !== false}
                        onChange={(e) =>
                          updateSelectedPageLayout((p) => ({ ...p, enabled: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Custom Zones Enabled</span>
                    </label>
                  </div>

                  <div className="p-3 bg-[#FAFAFA] border border-[#E5E5E5] flex items-center gap-2.5 text-xs text-neutral-700">
                    <Lock className="w-4 h-4 text-black shrink-0" />
                    <div>
                      <span className="font-semibold text-black">Protected Functional Core: </span>
                      <span>{selectedPageMeta.lockedCoreDescription}</span>
                    </div>
                  </div>
                </div>

                {/* Page Hero Banners Attachment */}
                <div className="bg-white border border-[#E5E5E5] p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        Top Page Hero Slot
                      </p>
                      <h4 className="font-display text-sm font-bold text-black">
                        Attach Hero / Collection Banners ({currentPageLayout.heroBannerIds?.length || 0})
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenNewBanner(selectedPageKey)}
                      className="px-3 py-1.5 bg-black text-white text-[10px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Banner</span>
                    </button>
                  </div>

                  <div className="max-h-44 overflow-y-auto border border-[#E5E5E5] divide-y divide-[#F2F2F2]">
                    {banners.length === 0 ? (
                      <p className="p-3 text-xs text-neutral-500">
                        No banners created yet. Click New Banner to create one.
                      </p>
                    ) : (
                      banners.map((ban) => {
                        const checked = (currentPageLayout.heroBannerIds || []).includes(ban.id);
                        return (
                          <label
                            key={ban.id}
                            className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-[#FAFAFA] cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  updateSelectedPageLayout((p) => {
                                    const cur = p.heroBannerIds || [];
                                    return {
                                      ...p,
                                      heroBannerIds: checked
                                        ? cur.filter((x) => x !== ban.id)
                                        : [...cur, ban.id],
                                    };
                                  })
                                }
                                className="accent-black shrink-0"
                              />
                              <span className="truncate font-medium text-black">
                                {getBannerDisplayTitle(ban)}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-neutral-500 shrink-0">
                              {ban.active ? 'Published' : 'Draft'}
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Page Header & Typography Override */}
                <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-sm font-bold text-black">
                      Page Header &amp; Bold Typography Override
                    </h4>
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(currentPageLayout.pageHeaderOverride?.enabled)}
                        onChange={(e) =>
                          updateSelectedPageLayout((p) => ({
                            ...p,
                            pageHeaderOverride: {
                              enabled: e.target.checked,
                              kicker: p.pageHeaderOverride?.kicker || '',
                              title: p.pageHeaderOverride?.title || '',
                              subtitle: p.pageHeaderOverride?.subtitle || '',
                            },
                          }))
                        }
                        className="accent-black"
                      />
                      <span>Custom Page Banner Header</span>
                    </label>
                  </div>

                  {currentPageLayout.pageHeaderOverride?.enabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#FAFAFA] border border-[#E5E5E5]">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Header Kicker
                        </label>
                        <input
                          type="text"
                          value={currentPageLayout.pageHeaderOverride.kicker || ''}
                          onChange={(e) =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              pageHeaderOverride: {
                                enabled: true,
                                ...p.pageHeaderOverride,
                                kicker: e.target.value,
                              },
                            }))
                          }
                          placeholder="e.g., INSTITUTIONAL APPAREL"
                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Header Title
                        </label>
                        <input
                          type="text"
                          value={currentPageLayout.pageHeaderOverride.title || ''}
                          onChange={(e) =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              pageHeaderOverride: {
                                enabled: true,
                                ...p.pageHeaderOverride,
                                title: e.target.value,
                              },
                            }))
                          }
                          placeholder={`Custom heading for ${selectedPageMeta.label}`}
                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Header Subtitle
                        </label>
                        <input
                          type="text"
                          value={currentPageLayout.pageHeaderOverride.subtitle || ''}
                          onChange={(e) =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              pageHeaderOverride: {
                                enabled: true,
                                ...p.pageHeaderOverride,
                                subtitle: e.target.value,
                              },
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                        Page Heading Font &amp; Bold
                      </label>
                      <div className="flex gap-1">
                        <select
                          value={currentPageLayout.typographyOverride?.headingFont || ''}
                          onChange={(e) =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              typographyOverride: {
                                ...p.typographyOverride,
                                headingFont: (e.target.value || undefined) as StudioFontId | undefined,
                              },
                            }))
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="">Use Storefront Global Font</option>
                          {STUDIO_FONTS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          title="Bold Headings"
                          onClick={() =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              typographyOverride: {
                                ...p.typographyOverride,
                                headingBold: p.typographyOverride?.headingBold === false,
                              },
                            }))
                          }
                          className={`px-2.5 border cursor-pointer ${
                            currentPageLayout.typographyOverride?.headingBold !== false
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
                        Page Body Font &amp; Bold
                      </label>
                      <div className="flex gap-1">
                        <select
                          value={currentPageLayout.typographyOverride?.bodyFont || ''}
                          onChange={(e) =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              typographyOverride: {
                                ...p.typographyOverride,
                                bodyFont: (e.target.value || undefined) as StudioFontId | undefined,
                              },
                            }))
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="">Use Storefront Global Font</option>
                          {STUDIO_FONTS.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          title="Bold Body Copy"
                          onClick={() =>
                            updateSelectedPageLayout((p) => ({
                              ...p,
                              typographyOverride: {
                                ...p.typographyOverride,
                                bodyBold: !p.typographyOverride?.bodyBold,
                              },
                            }))
                          }
                          className={`px-2.5 border cursor-pointer ${
                            currentPageLayout.typographyOverride?.bodyBold
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-neutral-700 border-[#D4D4D4]'
                          }`}
                        >
                          <Bold className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top & Bottom Custom Sections Stacks */}
                {(
                  [
                    {
                      zone: 'topSections',
                      label: 'Top Zone Custom Sections (Above Page Core)',
                    },
                    {
                      zone: 'bottomSections',
                      label: 'Bottom Zone Custom Sections (Below Page Core)',
                    },
                  ] as const
                ).map(({ zone, label }) => {
                  const list = currentPageLayout[zone] || [];
                  return (
                    <div key={zone} className="bg-white border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
                      <div className="px-5 py-3.5 bg-[#FAFAFA] flex items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-black">
                          {label} ({list.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => setPageSectionPickerZone(zone)}
                          className="px-3 py-1.5 bg-black text-white text-[10px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Section</span>
                        </button>
                      </div>

                      {list.length === 0 ? (
                        <p className="p-4 text-xs text-neutral-500">
                          No sections in this zone yet. Click Add Section to insert a banner, grid, or editorial block.
                        </p>
                      ) : (
                        list.map((sec, idx) => {
                          const isOpen = expandedPageSectionId === sec.id;
                          return (
                            <div key={sec.id}>
                              <div className="px-4 py-3 flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => setExpandedPageSectionId(isOpen ? null : sec.id)}
                                  className="text-left min-w-0 flex-1 cursor-pointer"
                                >
                                  <p
                                    className={`text-xs font-semibold truncate ${
                                      sec.visible ? 'text-black' : 'text-neutral-400 line-through'
                                    }`}
                                  >
                                    {idx + 1}. {sec.title || sec.label}
                                  </p>
                                  <p className="text-[10px] font-mono text-neutral-500">
                                    {sec.sectionType || 'custom-content'}
                                  </p>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMovePageSection(zone, idx, -1)}
                                    className="w-7 h-7 border border-[#E5E5E5] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === list.length - 1}
                                    onClick={() => handleMovePageSection(zone, idx, 1)}
                                    className="w-7 h-7 border border-[#E5E5E5] disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSelectedPageLayout((p) => ({
                                        ...p,
                                        [zone]: (p[zone] || []).map((item) =>
                                          item.id === sec.id
                                            ? { ...item, visible: !item.visible }
                                            : item
                                        ),
                                      }))
                                    }
                                    className={`w-7 h-7 border inline-flex items-center justify-center cursor-pointer ${
                                      sec.visible
                                        ? 'bg-black text-white border-black'
                                        : 'border-[#E5E5E5] text-neutral-400'
                                    }`}
                                  >
                                    {sec.visible ? (
                                      <Eye className="w-3 h-3" />
                                    ) : (
                                      <EyeOff className="w-3 h-3" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicatePageSection(zone, idx)}
                                    className="w-7 h-7 border border-[#E5E5E5] hover:border-black inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePageSection(zone, sec.id)}
                                    className="w-7 h-7 border border-[#E5E5E5] text-neutral-400 hover:text-black inline-flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setExpandedPageSectionId(isOpen ? null : sec.id)}
                                    className="w-7 h-7 border border-[#E5E5E5] hover:border-black inline-flex items-center justify-center cursor-pointer"
                                  >
                                    {isOpen ? (
                                      <ChevronUp className="w-3 h-3" />
                                    ) : (
                                      <ChevronDown className="w-3 h-3" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {isOpen && (
                                <div className="p-4 bg-[#FAFAFA] border-t border-[#EFEFEF]">
                                  <SectionConfigEditor
                                    section={sec}
                                    banners={banners}
                                    categories={categories}
                                    products={products}
                                    brandSettings={brandSettings}
                                    onOpenBannerBuilder={() => onOpenNewBanner(selectedPageKey)}
                                    onChange={(nextSec) =>
                                      updateSelectedPageLayout((p) => ({
                                        ...p,
                                        [zone]: (p[zone] || []).map((item) =>
                                          item.id === sec.id ? nextSec : item
                                        ),
                                      }))
                                    }
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>

              {/* RIGHT: Live Page Zone Preview */}
              <div className="xl:col-span-5 bg-white border border-[#E5E5E5] xl:sticky xl:top-20">
                <div className="px-4 py-3 border-b border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-neutral-500">
                      Live Page Zone Preview
                    </p>
                    <p className="text-xs font-bold text-black">{selectedPageMeta.label}</p>
                  </div>
                  <div className="inline-flex border border-[#DCDCDC] bg-white">
                    {(
                      [
                        { id: 'desktop', icon: Monitor },
                        { id: 'tablet', icon: Tablet },
                        { id: 'mobile', icon: Smartphone },
                      ] as const
                    ).map((vp) => {
                      const Icon = vp.icon;
                      return (
                        <button
                          key={vp.id}
                          type="button"
                          onClick={() => setPagePreviewViewport(vp.id)}
                          className={`p-1.5 cursor-pointer ${
                            pagePreviewViewport === vp.id ? 'bg-black text-white' : 'text-neutral-500'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 bg-[#EFEFEF] max-h-[720px] overflow-y-auto flex justify-center">
                  <div
                    className={`w-full bg-white border border-black/15 overflow-hidden transition-all ${
                      pagePreviewViewport === 'mobile'
                        ? 'max-w-[320px]'
                        : pagePreviewViewport === 'tablet'
                          ? 'max-w-[460px]'
                          : 'max-w-full'
                    }`}
                  >
                    <PageDesignZoneWrapper
                      pageKey={selectedPageKey}
                      brandSettings={brandSettings}
                      banners={banners}
                      products={products}
                      categories={categories}
                      onNavigate={() => {}}
                      onSelectCategory={() => {}}
                      onSelectProduct={() => {}}
                      onQuickView={() => {}}
                      layoutOverride={draftLayout}
                      isPreview
                    >
                      <div className="mx-4 my-6 p-6 border-2 border-dashed border-black/20 bg-[#FAFAFA] text-center space-y-1.5">
                        <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                          Locked Functional Page Core
                        </p>
                        <p className="font-display text-sm font-bold text-black">
                          {selectedPageMeta.lockedCoreDescription}
                        </p>
                      </div>
                    </PageDesignZoneWrapper>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. BANNERS & CAROUSELS */}
      {subTab === 'banners' && (
        <div className="space-y-5">
          {/* Carousel Playback Controls */}
          <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
              <div>
                <h2 className="font-display text-sm font-bold text-black">
                  Carousel &amp; Slider Behaviour
                </h2>
                <p className="text-[11px] text-neutral-500">
                  Configure transition style (including continuous marquee strip), speed, arrows, and mobile swipe.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCarousel}
                onClick={() => void handleSaveCarousel()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {savingCarousel ? 'Saving...' : 'Publish Carousel Settings'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Transition Style</label>
                <select
                  value={carouselDraft.transitionStyle}
                  onChange={(e) =>
                    setCarouselDraft((prev) => ({
                      ...prev,
                      transitionStyle: e.target.value === 'fade' ? 'fade' : 'slide',
                    }))
                  }
                  className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                >
                  <option value="slide">Horizontal Slide</option>
                  <option value="fade">Crossfade</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  Slide Duration ({(carouselDraft.slideDurationMs / 1000).toFixed(1)}s)
                </label>
                <input
                  type="number"
                  min={2}
                  max={30}
                  step={0.5}
                  value={+(carouselDraft.slideDurationMs / 1000).toFixed(1)}
                  onChange={(e) => {
                    const sec = Math.max(2, Math.min(30, Number(e.target.value) || 6.5));
                    setCarouselDraft((prev) => ({
                      ...prev,
                      slideDurationMs: Math.round(sec * 1000),
                    }));
                  }}
                  className="w-full px-3 py-2 border border-[#D4D4D4] font-mono tabular-nums"
                />
              </div>
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselDraft.autoSlide}
                    onChange={(e) =>
                      setCarouselDraft((prev) => ({ ...prev, autoSlide: e.target.checked }))
                    }
                    className="accent-black"
                  />
                  <span>Auto-Slide Enabled</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselDraft.showArrows}
                    onChange={(e) =>
                      setCarouselDraft((prev) => ({ ...prev, showArrows: e.target.checked }))
                    }
                    className="accent-black"
                  />
                  <span>Navigation Arrows</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselDraft.showDots}
                    onChange={(e) =>
                      setCarouselDraft((prev) => ({ ...prev, showDots: e.target.checked }))
                    }
                    className="accent-black"
                  />
                  <span>Pagination Dots</span>
                </label>
              </div>
              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselDraft.pauseOnHover}
                    onChange={(e) =>
                      setCarouselDraft((prev) => ({ ...prev, pauseOnHover: e.target.checked }))
                    }
                    className="accent-black"
                  />
                  <span>Pause on Hover</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={carouselDraft.enableSwipe}
                    onChange={(e) =>
                      setCarouselDraft((prev) => ({ ...prev, enableSwipe: e.target.checked }))
                    }
                    className="accent-black"
                  />
                  <span>Touch Swipe Support</span>
                </label>
              </div>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="bg-white border border-[#E5E5E5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={bannerSearch}
                onChange={(e) => setBannerSearch(e.target.value)}
                placeholder="Search banners by headline or kicker..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-[#DCDCDC] focus:border-black focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Published' },
                  { id: 'draft', label: 'Drafts' },
                  { id: 'hero', label: 'Hero' },
                  { id: 'editorial', label: 'Editorial' },
                  { id: 'promo', label: 'Promo' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBannerFilter(f.id)}
                  className={`px-3 py-1.5 text-[11px] font-mono uppercase border cursor-pointer ${
                    bannerFilter === f.id
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-neutral-700 border-[#DCDCDC] hover:border-black'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Banner List */}
          <div className="grid grid-cols-1 gap-4">
            {filteredBanners.length === 0 ? (
              <div className="bg-white border border-[#E5E5E5] p-10 text-center space-y-2">
                <p className="font-display text-base font-semibold text-black">
                  No matching banners found
                </p>
                <p className="text-xs text-neutral-500">
                  Adjust filters or create a new banner with 1, 3, or 4 image panels.
                </p>
              </div>
            ) : (
              filteredBanners.map((ban) => {
                const resolved = resolveBannerConfig(ban);
                const displayTitle = getBannerDisplayTitle(ban);
                return (
                  <div
                    key={ban.id}
                    className="bg-white border border-[#E5E5E5] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                      <div
                        className={`w-36 h-22 shrink-0 border border-[#E5E5E5] overflow-hidden flex items-center justify-center ${
                          ban.theme === 'dark' ? 'bg-black text-white' : 'bg-[#F5F5F5] text-black'
                        }`}
                      >
                        {ban.imageUrl || ban.mobileImageUrl ? (
                          <img
                            src={ban.imageUrl || ban.mobileImageUrl}
                            alt={displayTitle}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[10px] font-mono uppercase">{ban.theme}</span>
                        )}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono uppercase border ${
                              ban.active
                                ? 'bg-black text-white border-black'
                                : 'bg-[#FAFAFA] text-neutral-600 border-[#DCDCDC]'
                            }`}
                          >
                            {ban.active ? 'Published Live' : 'Draft'}
                          </span>
                          <span className="text-[11px] font-mono text-neutral-500">
                            {getLayoutModeLabel(resolved.layout.mode)} · Order #{ban.sortOrder}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-black truncate">
                          {displayTitle}
                        </h3>
                        <p className="text-[11px] text-neutral-500 truncate">
                          Pages:{' '}
                          {(resolved.pageTargets && resolved.pageTargets.length > 0
                            ? resolved.pageTargets
                            : ['home']
                          ).join(', ')}
                          {resolved.panels && resolved.panels.length > 0
                            ? ` · ${resolved.panels.length} Image Panels`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onToggleBannerActive(ban)}
                        className="px-3 py-1.5 border border-[#DCDCDC] text-xs hover:border-black cursor-pointer"
                      >
                        {ban.active ? 'Set Draft' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDuplicateBanner(ban)}
                        className="px-3 py-1.5 border border-[#DCDCDC] text-xs hover:border-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditBanner(ban)}
                        className="px-3.5 py-1.5 bg-black text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBanner(ban)}
                        aria-label="Delete banner"
                        className="p-2 border border-[#DCDCDC] text-neutral-500 hover:text-black hover:border-black cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 5. TEMPLATES & SECTION LIBRARY */}
      {subTab === 'library' && (
        <div className="space-y-8">
          {/* Banner Templates */}
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Instant Editable Starter Blueprints
                </p>
                <h2 className="font-display text-lg font-bold text-black">
                  Banner Templates ({allTemplates.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenNewBanner('home')}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Blank Banner</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {allTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="border border-[#E5E5E5] hover:border-black p-4 flex flex-col justify-between gap-3 bg-[#FAFAFA] transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        {tpl.category} · {tpl.isBuiltIn ? 'Built-in' : 'Saved Custom'}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[9px] font-mono uppercase ${
                          tpl.theme === 'dark' ? 'bg-black text-white' : 'bg-white border border-black/15 text-black'
                        }`}
                      >
                        {tpl.theme}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-black">{tpl.name}</h3>
                    <p className="text-xs text-neutral-600 leading-relaxed">{tpl.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5">
                    <button
                      type="button"
                      onClick={() => onOpenBannerWithTemplate(tpl)}
                      className="flex-1 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer"
                    >
                      Use Template
                    </button>
                    {!tpl.isBuiltIn && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustomTemplate(tpl.id)}
                        aria-label="Delete custom template"
                        className="p-2 border border-[#DCDCDC] bg-white text-neutral-500 hover:text-black cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 18-Type Section Blocks Library */}
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                1-Click Insertion Into Homepage Draft
              </p>
              <h2 className="font-display text-lg font-bold text-black">
                Modular Section Blocks Library ({SECTION_LIBRARY_CATALOG.length})
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {SECTION_LIBRARY_CATALOG.map((blk) => (
                <div
                  key={blk.type}
                  className="border border-[#E5E5E5] p-4 flex flex-col justify-between gap-3 bg-white"
                >
                  <div>
                    <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-neutral-400">
                      {blk.category}
                    </span>
                    <h3 className="mt-1 font-display text-sm font-bold text-black">{blk.label}</h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">{blk.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleAddBlockToHomepageFromLibrary(blk.type)}
                    className="py-2 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add to Homepage</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Section Library Picker Modal for All-Pages Designer */}
      {pageSectionPickerZone && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-4xl w-full max-h-[88vh] flex flex-col border border-black/20 shadow-2xl">
            <div className="px-6 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  {selectedPageMeta.label} ·{' '}
                  {pageSectionPickerZone === 'topSections' ? 'Top Zone' : 'Bottom Zone'}
                </p>
                <h3 className="font-display text-base font-bold text-black">
                  Select Section Block to Insert
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPageSectionPickerZone(null)}
                className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SECTION_LIBRARY_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => handleAddSectionToPage(pageSectionPickerZone, item.type)}
                  className="text-left p-4 border border-[#E5E5E5] hover:border-black bg-white hover:bg-[#FAFAFA] flex flex-col justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <span className="text-[9px] font-mono uppercase text-neutral-400">
                      {item.category}
                    </span>
                    <p className="mt-1 font-display text-sm font-bold text-black">{item.label}</p>
                    <p className="mt-1 text-xs text-neutral-600">{item.description}</p>
                  </div>
                  <span className="text-[10px] font-mono uppercase text-black inline-flex items-center gap-1">
                    <Plus className="w-3 h-3" />
                    <span>Insert</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Banner Delete Modal */}
      {confirmDeleteBanner && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-base font-bold text-black">Delete Banner?</h3>
            <p className="text-xs text-neutral-600">
              Permanently remove "{getBannerDisplayTitle(confirmDeleteBanner)}" from Firestore?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBanner(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDeleteBanner;
                  setConfirmDeleteBanner(null);
                  void onDeleteBanner(target);
                }}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase cursor-pointer"
              >
                Delete Banner
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Restore Previous Modal */}
      {confirmRestoreOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-base font-bold text-black">
              Restore Previous Published Layout?
            </h3>
            <p className="text-xs text-neutral-600">
              Your live homepage and all 9 page layouts will revert to the snapshot stored prior to your latest Publish Live action.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRestorePrevious()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase cursor-pointer"
              >
                Restore Live
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
