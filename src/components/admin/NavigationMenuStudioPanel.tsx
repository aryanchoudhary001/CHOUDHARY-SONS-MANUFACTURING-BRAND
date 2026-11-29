import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Factory,
  FolderOpen,
  GripVertical,
  History,
  Image as ImageIcon,
  Loader2,
  Monitor,
  PanelTop,
  Plus,
  Save,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BrandIdentityConfig,
  BrandSettings,
  Category,
  FactoryMenuPlacement,
  HeroBanner,
  MenuBannerAnimationPreset,
  MenuBannerItem,
  MenuDestinationType,
  MenuLayoutMode,
  MenuNavItem,
  MenuNavigationConfig,
  PageRoute,
  Product,
  StudioFontId,
  ThemeStudioConfig,
} from '../../types';
import {
  getDraftMenuNavigation,
  getPublishedFactoryShowcase,
  normalizeMenuNavigationConfig,
  normalizeMenuNavigationSnapshot,
} from '../../config/navigationAndFactory';
import { normalizeBrandIdentityConfig } from '../../config/brandIdentity';
import { normalizeThemeStudioConfig, STUDIO_FONTS } from '../../config/storefrontStudio';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import {
  publishMenuNavigationToFirestore,
  restoreMenuNavigationToFirestore,
  saveMenuNavigationDraftToFirestore,
  syncHeaderLockupToBrandingInFirestore,
} from '../../lib/firestoreService';
import { BrandLogo } from '../BrandLogo';
import { EditorialMenuOverlay } from '../EditorialMenuOverlay';
import { CloudinaryImagePickerModal } from './CloudinaryImagePickerModal';

interface NavigationMenuStudioPanelProps {
  brandSettings: BrandSettings;
  categories: Category[];
  products: Product[];
  banners?: HeroBanner[];
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const ROUTE_DESTINATIONS: { route: PageRoute; label: string }[] = [
  { route: 'home', label: 'Home' },
  { route: 'products', label: 'Collections / Shop All' },
  { route: 'categories', label: 'All Categories' },
  { route: 'custom-uniforms', label: 'Custom Uniforms Studio' },
  { route: 'bulk-orders', label: 'Bulk Orders & Quotations' },
  { route: 'industries', label: 'Industries Served' },
  { route: 'journal', label: 'Uniform Journal / Blog' },
  { route: 'about', label: 'About CHOUDHARY & SONS' },
  { route: 'contact', label: 'Contact & Factory Desk' },
];

const BANNER_ANIMATIONS: { id: MenuBannerAnimationPreset; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Editorial Fade' },
  { id: 'slide', label: 'Slide Up' },
  { id: 'zoom', label: 'Gentle Zoom' },
];

function isValidHttpUrl(raw: string): boolean {
  return /^https?:\/\/.+/i.test(raw.trim());
}

export const NavigationMenuStudioPanel: React.FC<NavigationMenuStudioPanelProps> = ({
  brandSettings,
  categories,
  products,
  banners = [],
  onNotify,
  onDirtyChange,
}) => {
  const storedMenu = useMemo(
    () => normalizeMenuNavigationConfig(brandSettings.menuNavigation),
    [brandSettings.menuNavigation]
  );
  const storedIdentity = useMemo(
    () => normalizeBrandIdentityConfig(brandSettings.brandIdentity),
    [brandSettings.brandIdentity]
  );
  const storedTheme = useMemo(
    () =>
      normalizeThemeStudioConfig(
        brandSettings.themeStudio,
        brandSettings.themePreset,
        brandSettings.animationPreset
      ),
    [brandSettings.themeStudio, brandSettings.themePreset, brandSettings.animationPreset]
  );

  const [draftMenu, setDraftMenu] = useState<MenuNavigationConfig>(() =>
    getDraftMenuNavigation(brandSettings.menuNavigation)
  );
  const [draftIdentity, setDraftIdentity] = useState<BrandIdentityConfig>(storedIdentity);
  const [draftTheme, setDraftTheme] = useState<ThemeStudioConfig>(storedTheme);

  const [activeSection, setActiveSection] = useState<'header' | 'explore' | 'banners' | 'theme'>(
    'header'
  );
  const [selectedBannerId, setSelectedBannerId] = useState<string>(
    () => getDraftMenuNavigation(brandSettings.menuNavigation).banners[0]?.id || ''
  );
  const [deleteBannerTarget, setDeleteBannerTarget] = useState<MenuBannerItem | null>(null);
  const [deleteExploreTarget, setDeleteExploreTarget] = useState<MenuNavItem | null>(null);

  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [uploadingField, setUploadingField] = useState<'desktop' | 'mobile' | null>(null);
  const [pickerTarget, setPickerTarget] = useState<'desktop' | 'mobile' | null>(null);
  const [dragExploreId, setDragExploreId] = useState<string | null>(null);
  const [dragBannerId, setDragBannerId] = useState<string | null>(null);

  const desktopBannerInputRef = useRef<HTMLInputElement | null>(null);
  const mobileBannerInputRef = useRef<HTMLInputElement | null>(null);

  const baselineSignature = useMemo(
    () =>
      JSON.stringify({
        menu: normalizeMenuNavigationSnapshot(getDraftMenuNavigation(storedMenu)),
        identity: storedIdentity,
        header: storedTheme.header,
        headerHeight: storedTheme.layout.headerHeight,
      }),
    [storedMenu, storedIdentity, storedTheme]
  );

  const currentSignature = useMemo(
    () =>
      JSON.stringify({
        menu: normalizeMenuNavigationSnapshot(draftMenu),
        identity: draftIdentity,
        header: draftTheme.header,
        headerHeight: draftTheme.layout.headerHeight,
      }),
    [draftMenu, draftIdentity, draftTheme]
  );

  const isDirty = currentSignature !== baselineSignature;

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) {
      setDraftMenu(getDraftMenuNavigation(storedMenu));
      setDraftIdentity(storedIdentity);
      setDraftTheme(storedTheme);
    }
  }, [storedMenu, storedIdentity, storedTheme, isDirty]);

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible !== false && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const selectedBanner = useMemo(
    () => draftMenu.banners.find((b) => b.id === selectedBannerId) || draftMenu.banners[0] || null,
    [draftMenu.banners, selectedBannerId]
  );

  const previewBrandSettings = useMemo<BrandSettings>(
    () => ({
      ...brandSettings,
      brandIdentity: draftIdentity,
      themeStudio: draftTheme,
      menuNavigation: draftMenu,
    }),
    [brandSettings, draftIdentity, draftTheme, draftMenu]
  );

  const validateMenuDraft = (): boolean => {
    const seenLabels = new Set<string>();
    for (const link of draftMenu.headerLinks) {
      const clean = link.label.trim().toUpperCase();
      if (!clean) {
        onNotify('Header navigation links cannot have empty labels.');
        return false;
      }
      if (seenLabels.has(clean)) {
        onNotify(`Duplicate header navigation label "${clean}" is not permitted.`);
        return false;
      }
      seenLabels.add(clean);
    }

    for (const item of draftMenu.exploreItems) {
      if (!item.label.trim()) {
        onNotify('Every Menu Explore link requires a visible label.');
        return false;
      }
      if (item.destinationType === 'external' && !isValidHttpUrl(item.destination)) {
        onNotify(`External link "${item.label}" must start with https:// or http://.`);
        return false;
      }
    }

    for (const banner of draftMenu.banners) {
      if (!banner.title.trim()) {
        onNotify('Every Menu Campaign Banner requires a title.');
        return false;
      }
      if (banner.linkType === 'external' && !isValidHttpUrl(banner.linkTarget)) {
        onNotify(`Banner "${banner.title}" external target must start with https:// or http://.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveDraft = async () => {
    if (!validateMenuDraft()) return;
    setSavingDraft(true);
    try {
      const saved = await saveMenuNavigationDraftToFirestore(storedMenu, draftMenu);
      setDraftMenu(getDraftMenuNavigation(saved));
      await syncHeaderLockupToBrandingInFirestore({
        brandIdentity: draftIdentity,
        themeStudio: draftTheme,
      });
      onNotify('Navigation & Menu draft saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Navigation & Menu draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishLive = async () => {
    if (!validateMenuDraft()) return;
    setPublishing(true);
    try {
      const published = await publishMenuNavigationToFirestore(storedMenu, draftMenu);
      await syncHeaderLockupToBrandingInFirestore({
        brandIdentity: draftIdentity,
        themeStudio: draftTheme,
      });
      setDraftMenu(getDraftMenuNavigation(published));
      onNotify('Navigation Header, Brand Sizing & Editorial Menu published live.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish Navigation & Menu.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRestorePrevious = async () => {
    if (!storedMenu.previousPublished) return;
    setRestoring(true);
    try {
      const restored = await restoreMenuNavigationToFirestore(storedMenu);
      if (restored) {
        setDraftMenu(getDraftMenuNavigation(restored));
        onNotify('Restored previous published Navigation & Menu configuration.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to restore previous Menu config.');
    } finally {
      setRestoring(false);
    }
  };

  // Explore Links CRUD / Reorder
  const handleAddExploreItem = () => {
    const newId = `menu-item-${Date.now().toString(36)}`;
    const nextItem: MenuNavItem = {
      id: newId,
      label: 'New Collection Link',
      destinationType: 'route',
      destination: 'products',
      visible: true,
      sortOrder: draftMenu.exploreItems.length + 1,
    };
    setDraftMenu((prev) => ({
      ...prev,
      exploreItems: [...prev.exploreItems, nextItem].map((it, i) => ({ ...it, sortOrder: i + 1 })),
    }));
  };

  const handleMoveExplore = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draftMenu.exploreItems.length) return;
    setDraftMenu((prev) => {
      const copy = [...prev.exploreItems];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return {
        ...prev,
        exploreItems: copy.map((it, i) => ({ ...it, sortOrder: i + 1 })),
      };
    });
  };

  const handleExploreDrop = (targetId: string) => {
    if (!dragExploreId || dragExploreId === targetId) {
      setDragExploreId(null);
      return;
    }
    setDraftMenu((prev) => {
      const fromIdx = prev.exploreItems.findIndex((i) => i.id === dragExploreId);
      const toIdx = prev.exploreItems.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev.exploreItems];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return {
        ...prev,
        exploreItems: copy.map((it, i) => ({ ...it, sortOrder: i + 1 })),
      };
    });
    setDragExploreId(null);
  };

  // Menu Banners CRUD / Reorder / Cloudinary upload
  const handleAddBanner = () => {
    const newId = `menu-banner-${Date.now().toString(36)}`;
    const created: MenuBannerItem = {
      id: newId,
      kicker: 'SEASONAL CAMPAIGN',
      title: 'Bespoke Institutional Apparel 2026',
      description: 'Direct factory engineering tailored to your brand standards.',
      buttonLabel: 'Explore Collection',
      linkType: 'route',
      linkTarget: 'products',
      clickable: true,
      desktopImageUrl: '',
      desktopImagePublicId: '',
      mobileImageUrl: '',
      mobileImagePublicId: '',
      focalX: 50,
      focalY: 50,
      heightPx: 220,
      textAlign: 'left',
      textColor: '#FFFFFF',
      overlayOpacity: 45,
      animation: 'fade',
      startAt: '',
      endAt: '',
      visible: true,
      sortOrder: draftMenu.banners.length + 1,
    };
    setDraftMenu((prev) => ({
      ...prev,
      banners: [...prev.banners, created].map((b, i) => ({ ...b, sortOrder: i + 1 })),
    }));
    setSelectedBannerId(newId);
  };

  const updateSelectedBanner = (updater: (b: MenuBannerItem) => MenuBannerItem) => {
    if (!selectedBanner) return;
    setDraftMenu((prev) => ({
      ...prev,
      banners: prev.banners.map((b) => (b.id === selectedBanner.id ? updater(b) : b)),
    }));
  };

  const handleMoveBanner = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= draftMenu.banners.length) return;
    setDraftMenu((prev) => {
      const copy = [...prev.banners];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return {
        ...prev,
        banners: copy.map((b, i) => ({ ...b, sortOrder: i + 1 })),
      };
    });
  };

  const handleBannerDrop = (targetId: string) => {
    if (!dragBannerId || dragBannerId === targetId) {
      setDragBannerId(null);
      return;
    }
    setDraftMenu((prev) => {
      const fromIdx = prev.banners.findIndex((b) => b.id === dragBannerId);
      const toIdx = prev.banners.findIndex((b) => b.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev.banners];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return {
        ...prev,
        banners: copy.map((b, i) => ({ ...b, sortOrder: i + 1 })),
      };
    });
    setDragBannerId(null);
  };

  const handleUploadBannerImage = async (target: 'desktop' | 'mobile', files: FileList | null) => {
    const file = files?.[0];
    if (!file || !selectedBanner) return;
    setUploadingField(target);
    try {
      const asset = await uploadImageToCloudinary('menu-banners', file);
      updateSelectedBanner((prev) =>
        target === 'desktop'
          ? { ...prev, desktopImageUrl: asset.url, desktopImagePublicId: asset.publicId }
          : { ...prev, mobileImageUrl: asset.url, mobileImagePublicId: asset.publicId }
      );
      onNotify(`Uploaded ${target} menu banner photograph.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to upload banner photograph.');
    } finally {
      setUploadingField(null);
      if (desktopBannerInputRef.current) desktopBannerInputRef.current.value = '';
      if (mobileBannerInputRef.current) mobileBannerInputRef.current.value = '';
    }
  };

  const handleClearBannerImage = async (target: 'desktop' | 'mobile') => {
    if (!selectedBanner) return;
    const pubId =
      target === 'desktop'
        ? selectedBanner.desktopImagePublicId
        : selectedBanner.mobileImagePublicId;
    updateSelectedBanner((prev) =>
      target === 'desktop'
        ? { ...prev, desktopImageUrl: '', desktopImagePublicId: '' }
        : { ...prev, mobileImageUrl: '', mobileImagePublicId: '' }
    );
    if (pubId && pubId.startsWith('choudhary-sons/menu-banners')) {
      try {
        await deleteImageFromCloudinary(pubId, 'image');
      } catch {
        // Non-blocking
      }
    }
  };

  const hasDraftPending = Boolean(storedMenu.draftState) || isDirty;
  const canRestore = Boolean(storedMenu.previousPublished);

  return (
    <div className="space-y-6 max-w-[1400px]">
      {/* Studio Action Header */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
              <PanelTop className="w-3.5 h-3.5" />
              Navigation &amp; Editorial Menu Studio
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] border ${
                hasDraftPending
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              {hasDraftPending ? 'Unpublished Draft' : 'Published Live'}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-black">
            Header Navigation, Logo Sizing &amp; Editorial Menu
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Control the 3-link header bar, desktop/mobile logo sizing, menu Explore navigation, scheduled campaign banners, and embedded Factory Showcase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowLivePreview((prev) => !prev)}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.1em] text-black hover:border-black transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showLivePreview ? 'Hide Preview' : 'Show Preview'}</span>
          </button>

          {canRestore && (
            <button
              type="button"
              disabled={restoring}
              onClick={handleRestorePrevious}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.1em] text-neutral-700 hover:border-black hover:text-black transition-colors cursor-pointer disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5" />
              <span>{restoring ? 'Restoring...' : 'Restore Previous'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={savingDraft}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-2 px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.1em] text-black hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handlePublishLive}
            className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Section Switcher Tabs */}
      <div className="flex flex-wrap gap-2 bg-white border border-[#E5E5E5] p-2">
        {[
          { id: 'header', label: '1 · Header 3 Links & Logo Sizing' },
          { id: 'explore', label: '2 · Menu Explore Navigation' },
          { id: 'banners', label: `3 · Menu Campaign Banners (${draftMenu.banners.length})` },
          { id: 'theme', label: '4 · Menu Layout, Colors & Factory Placement' },
        ].map((tab) => {
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as typeof activeSection)}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                active ? 'bg-black text-white' : 'text-neutral-600 hover:bg-neutral-100 hover:text-black'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SECTION A: HEADER 3 LINKS & LOGO SIZING */}
      {activeSection === 'header' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* 3-Link Bounded Header Nav Editor */}
          <div className="lg:col-span-6 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
            <div className="border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-base font-semibold text-black">
                Desktop Header Primary Links (Strictly 3 Links)
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                The main storefront header enforces a clean 3-link editorial ceiling so centered branding never collides on laptop or desktop screens.
              </p>
            </div>

            <div className="space-y-3">
              {draftMenu.headerLinks.map((link, idx) => (
                <div
                  key={link.key}
                  className="p-3.5 border border-[#E5E5E5] bg-[#FAFAFA] flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                        Slot 0{idx + 1} · Route /{link.route}
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={28}
                      value={link.label}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setDraftMenu((prev) => ({
                          ...prev,
                          headerLinks: prev.headerLinks.map((item) =>
                            item.key === link.key ? { ...item, label: val } : item
                          ),
                        }));
                      }}
                      className="w-full px-3 py-1.5 bg-white border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.08em] focus:border-black focus:outline-none"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-black shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={link.visible}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDraftMenu((prev) => ({
                          ...prev,
                          headerLinks: prev.headerLinks.map((item) =>
                            item.key === link.key ? { ...item, visible: checked } : item
                          ),
                        }));
                      }}
                      className="w-4 h-4 accent-black"
                    />
                    <span>Show</span>
                  </label>
                </div>
              ))}
            </div>

            {/* Header Layout & Icon Toggles */}
            <div className="pt-4 border-t border-[#EFEFEF] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                Header Bar Behavior &amp; Utility Icons
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                    Logo Alignment
                  </label>
                  <select
                    value={draftTheme.header.logoPosition}
                    onChange={(e) =>
                      setDraftTheme((prev) => ({
                        ...prev,
                        activePresetId: 'custom',
                        header: {
                          ...prev.header,
                          logoPosition: e.target.value === 'left' ? 'left' : 'center',
                        },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
                  >
                    <option value="center">Centered Brand Lockup</option>
                    <option value="left">Left Aligned Lockup</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                    Link Spacing
                  </label>
                  <select
                    value={draftTheme.header.navSpacing}
                    onChange={(e) =>
                      setDraftTheme((prev) => ({
                        ...prev,
                        activePresetId: 'custom',
                        header: {
                          ...prev.header,
                          navSpacing: e.target.value as 'compact' | 'normal' | 'relaxed',
                        },
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
                  >
                    <option value="compact">Compact</option>
                    <option value="normal">Balanced</option>
                    <option value="relaxed">Relaxed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  { key: 'sticky', label: 'Sticky Header' },
                  { key: 'showBorder', label: 'Bottom Hairline' },
                  { key: 'showSearch', label: 'Search Icon' },
                  { key: 'showWishlist', label: 'Wishlist Icon' },
                  { key: 'showCart', label: 'Bag Icon' },
                  { key: 'showAccount', label: 'Account Icon' },
                ].map((toggle) => {
                  const k = toggle.key as keyof typeof draftTheme.header;
                  return (
                    <label key={toggle.key} className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draftTheme.header[k])}
                        onChange={(e) =>
                          setDraftTheme((prev) => ({
                            ...prev,
                            activePresetId: 'custom',
                            header: { ...prev.header, [k]: e.target.checked },
                          }))
                        }
                        className="w-3.5 h-3.5 accent-black"
                      />
                      <span>{toggle.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Responsive Logo & Monogram Sizing Controls */}
          <div className="lg:col-span-6 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
            <div className="border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-base font-semibold text-black">
                Responsive Logo &amp; Monogram Sizing
              </h2>
              <p className="mt-1 text-xs text-neutral-500">
                Fine-tune pixel proportions independently for Desktop and Mobile viewports without clipping or header overlap.
              </p>
            </div>

            <div className="space-y-4">
              {[
                {
                  key: 'desktopLogoHeightPx',
                  label: 'Desktop Custom Logo Height',
                  min: 18,
                  max: 56,
                  val: draftIdentity.desktopLogoHeightPx ?? 32,
                },
                {
                  key: 'mobileLogoHeightPx',
                  label: 'Mobile Custom Logo Height',
                  min: 16,
                  max: 40,
                  val: draftIdentity.mobileLogoHeightPx ?? 24,
                },
                {
                  key: 'desktopMonogramSizePx',
                  label: 'Desktop CS Monogram Size',
                  min: 16,
                  max: 44,
                  val: draftIdentity.desktopMonogramSizePx ?? 28,
                },
                {
                  key: 'mobileMonogramSizePx',
                  label: 'Mobile CS Monogram Size',
                  min: 14,
                  max: 36,
                  val: draftIdentity.mobileMonogramSizePx ?? 22,
                },
                {
                  key: 'logoGapPx',
                  label: 'Monogram-to-Wordmark Gap',
                  min: 4,
                  max: 24,
                  val: draftIdentity.logoGapPx ?? 10,
                },
              ].map((slider) => (
                <div key={slider.key}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-neutral-800">{slider.label}</span>
                    <span className="font-mono text-neutral-500 tabular-nums">{slider.val}px</span>
                  </div>
                  <input
                    type="range"
                    min={slider.min}
                    max={slider.max}
                    value={slider.val}
                    onChange={(e) =>
                      setDraftIdentity((prev) => ({
                        ...prev,
                        [slider.key]: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-black"
                  />
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftIdentity.showHeaderMonogram}
                  onChange={(e) =>
                    setDraftIdentity((prev) => ({ ...prev, showHeaderMonogram: e.target.checked }))
                  }
                  className="w-4 h-4 accent-black"
                />
                <span>Show CS Monogram in Header</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draftIdentity.showMonogramWithCustomLogo)}
                  onChange={(e) =>
                    setDraftIdentity((prev) => ({
                      ...prev,
                      showMonogramWithCustomLogo: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-black"
                />
                <span>Pair Monogram with Custom Logo</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftIdentity.showHeaderBrandName !== false}
                  onChange={(e) =>
                    setDraftIdentity((prev) => ({ ...prev, showHeaderBrandName: e.target.checked }))
                  }
                  className="w-4 h-4 accent-black"
                />
                <span>Display CHOUDHARY &amp; SONS Text</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* SECTION B: EXPANDED MENU EXPLORE LINKS */}
      {activeSection === 'explore' && (
        <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] pb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-black">
                Expanded Menu Explore Links
              </h2>
              <p className="text-xs text-neutral-500">
                Add, edit, hide, or drag-and-drop links displayed in the left column of the editorial Menu.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddExploreItem}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Menu Link</span>
            </button>
          </div>

          <div className="max-w-md">
            <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
              Explore Column Heading
            </label>
            <input
              type="text"
              value={draftMenu.exploreHeading}
              onChange={(e) =>
                setDraftMenu((prev) => ({ ...prev, exploreHeading: e.target.value }))
              }
              className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            {draftMenu.exploreItems.map((item, idx) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDragExploreId(item.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleExploreDrop(item.id)}
                className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
              >
                <div className="md:col-span-4 flex items-center gap-2">
                  <GripVertical className="w-4 h-4 text-neutral-400 cursor-grab shrink-0" />
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      setDraftMenu((prev) => ({
                        ...prev,
                        exploreItems: prev.exploreItems.map((it) =>
                          it.id === item.id ? { ...it, label: e.target.value } : it
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4D4] text-xs font-medium"
                  />
                </div>

                <div className="md:col-span-2">
                  <select
                    value={item.destinationType}
                    onChange={(e) => {
                      const nextType = e.target.value as MenuDestinationType;
                      const fallbackDest =
                        nextType === 'category'
                          ? activeCategories[0]?.slug || 'corporate-uniforms'
                          : nextType === 'external'
                            ? 'https://'
                            : 'products';
                      setDraftMenu((prev) => ({
                        ...prev,
                        exploreItems: prev.exploreItems.map((it) =>
                          it.id === item.id
                            ? { ...it, destinationType: nextType, destination: fallbackDest }
                            : it
                        ),
                      }));
                    }}
                    className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4D4] text-xs"
                  >
                    <option value="route">Internal Page</option>
                    <option value="category">Category Filter</option>
                    <option value="external">External URL</option>
                  </select>
                </div>

                <div className="md:col-span-4">
                  {item.destinationType === 'route' ? (
                    <select
                      value={item.destination}
                      onChange={(e) =>
                        setDraftMenu((prev) => ({
                          ...prev,
                          exploreItems: prev.exploreItems.map((it) =>
                            it.id === item.id ? { ...it, destination: e.target.value } : it
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4D4] text-xs"
                    >
                      {ROUTE_DESTINATIONS.map((r) => (
                        <option key={r.route} value={r.route}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  ) : item.destinationType === 'category' ? (
                    <select
                      value={item.destination}
                      onChange={(e) =>
                        setDraftMenu((prev) => ({
                          ...prev,
                          exploreItems: prev.exploreItems.map((it) =>
                            it.id === item.id ? { ...it, destination: e.target.value } : it
                          ),
                        }))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4D4] text-xs"
                    >
                      {activeCategories.map((c) => (
                        <option key={c.id} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="url"
                      value={item.destination}
                      onChange={(e) =>
                        setDraftMenu((prev) => ({
                          ...prev,
                          exploreItems: prev.exploreItems.map((it) =>
                            it.id === item.id ? { ...it, destination: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="https://example.com"
                      className="w-full px-2.5 py-1.5 bg-white border border-[#D4D4D4] text-xs font-mono"
                    />
                  )}
                </div>

                <div className="md:col-span-2 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveExplore(idx, -1)}
                    className="p-1.5 hover:bg-neutral-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === draftMenu.exploreItems.length - 1}
                    onClick={() => handleMoveExplore(idx, 1)}
                    className="p-1.5 hover:bg-neutral-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMenu((prev) => ({
                        ...prev,
                        exploreItems: prev.exploreItems.map((it) =>
                          it.id === item.id ? { ...it, visible: !it.visible } : it
                        ),
                      }))
                    }
                    className="p-1.5 hover:bg-neutral-200 cursor-pointer"
                  >
                    {item.visible ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-neutral-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteExploreTarget(item)}
                    className="p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION C: MENU CAMPAIGN BANNERS */}
      {activeSection === 'banners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Banner Stack */}
          <div className="lg:col-span-4 bg-white border border-[#E5E5E5] overflow-hidden">
            <div className="px-4 py-3.5 border-b border-[#EFEFEF] flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-black">
                Campaign Banners ({draftMenu.banners.length})
              </p>
              <button
                type="button"
                onClick={handleAddBanner}
                className="inline-flex items-center gap-1 px-3 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Banner</span>
              </button>
            </div>

            {draftMenu.banners.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-500">
                No menu campaign banners yet. Add one to feature seasonal campaigns inside the Menu overlay.
              </div>
            ) : (
              <div className="divide-y divide-[#EFEFEF]">
                {draftMenu.banners.map((banner, idx) => {
                  const selected = selectedBanner?.id === banner.id;
                  return (
                    <div
                      key={banner.id}
                      draggable
                      onDragStart={() => setDragBannerId(banner.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleBannerDrop(banner.id)}
                      onClick={() => setSelectedBannerId(banner.id)}
                      className={`px-3.5 py-3 flex items-center gap-2.5 cursor-pointer ${
                        selected ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#FAFAFA]'
                      }`}
                    >
                      <GripVertical className="w-4 h-4 shrink-0 text-neutral-400 cursor-grab" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{banner.title}</p>
                        <p
                          className={`text-[10px] font-mono ${
                            selected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {banner.visible ? 'Visible' : 'Hidden'} · {banner.heightPx}px
                        </p>
                      </div>
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveBanner(idx, -1)}
                          className="p-1 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftMenu.banners.length - 1}
                          onClick={() => handleMoveBanner(idx, 1)}
                          className="p-1 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteBannerTarget(banner)}
                          className={`p-1 cursor-pointer ${
                            selected ? 'text-red-300' : 'text-red-600'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Banner Inspector */}
          <div className="lg:col-span-8 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
            {selectedBanner ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-3">
                  <h3 className="font-display text-base font-semibold text-black">
                    Configure Menu Banner: {selectedBanner.title}
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedBanner.visible}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({ ...b, visible: e.target.checked }))
                      }
                      className="w-4 h-4 accent-black"
                    />
                    <span>Banner Visible</span>
                  </label>
                </div>

                {/* Desktop & Mobile Banner Photos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    [
                      {
                        kind: 'desktop',
                        label: 'Desktop Banner Image',
                        url: selectedBanner.desktopImageUrl,
                        ref: desktopBannerInputRef,
                      },
                      {
                        kind: 'mobile',
                        label: 'Mobile Banner Image (Optional)',
                        url: selectedBanner.mobileImageUrl || '',
                        ref: mobileBannerInputRef,
                      },
                    ] as const
                  ).map((slot) => (
                    <div key={slot.kind} className="border border-[#E5E5E5] p-3 space-y-2.5 bg-[#FAFAFA]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600">
                          {slot.label}
                        </span>
                        {slot.url && (
                          <button
                            type="button"
                            onClick={() => handleClearBannerImage(slot.kind)}
                            className="text-[11px] text-red-600 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="aspect-[16/9] bg-neutral-200 border border-[#E5E5E5] overflow-hidden flex items-center justify-center">
                        {slot.url ? (
                          <img
                            src={slot.url}
                            alt={slot.label}
                            referrerPolicy="no-referrer"
                            style={{
                              objectPosition: `${selectedBanner.focalX}% ${selectedBanner.focalY}%`,
                            }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-neutral-400" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={slot.ref}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          className="hidden"
                          onChange={(e) => handleUploadBannerImage(slot.kind, e.target.files)}
                        />
                        <button
                          type="button"
                          disabled={uploadingField === slot.kind}
                          onClick={() => slot.ref.current?.click()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-black text-white text-[10px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
                        >
                          {uploadingField === slot.kind ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Upload className="w-3 h-3" />
                          )}
                          <span>Upload</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPickerTarget(slot.kind)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#D4D4D4] bg-white text-[10px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
                        >
                          <FolderOpen className="w-3 h-3" />
                          <span>Library</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Clickable Focal Point Crosshair */}
                {selectedBanner.desktopImageUrl && (
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                      Click preview to reposition Focal Point ({Math.round(selectedBanner.focalX)}%,{' '}
                      {Math.round(selectedBanner.focalY)}%)
                    </span>
                    <div
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const fx = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                        const fy = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                        updateSelectedBanner((b) => ({
                          ...b,
                          focalX: Math.round(fx),
                          focalY: Math.round(fy),
                        }));
                      }}
                      className="relative h-28 w-full max-w-md border border-[#D4D4D4] overflow-hidden cursor-crosshair"
                    >
                      <img
                        src={selectedBanner.desktopImageUrl}
                        alt="Focal framing preview"
                        referrerPolicy="no-referrer"
                        style={{
                          objectPosition: `${selectedBanner.focalX}% ${selectedBanner.focalY}%`,
                        }}
                        className="w-full h-full object-cover"
                      />
                      <span
                        style={{
                          left: `${selectedBanner.focalX}%`,
                          top: `${selectedBanner.focalY}%`,
                        }}
                        className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white bg-black/60 pointer-events-none"
                      />
                    </div>
                  </div>
                )}

                {/* Copy & CTA Destination */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                      Kicker Label
                    </label>
                    <input
                      type="text"
                      value={selectedBanner.kicker || ''}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({ ...b, kicker: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-[#D4D4D4] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                      Banner Headline
                    </label>
                    <input
                      type="text"
                      value={selectedBanner.title}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({ ...b, title: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-[#D4D4D4] text-xs font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={selectedBanner.description}
                    onChange={(e) =>
                      updateSelectedBanner((b) => ({ ...b, description: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-xs resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                      CTA Button Label
                    </label>
                    <input
                      type="text"
                      value={selectedBanner.buttonLabel || ''}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({ ...b, buttonLabel: e.target.value }))
                      }
                      placeholder="Leave empty for whole-banner click"
                      className="w-full px-3 py-2 border border-[#D4D4D4] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                      Link Type
                    </label>
                    <select
                      value={selectedBanner.linkType}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          linkType: e.target.value as MenuDestinationType,
                          linkTarget:
                            e.target.value === 'category'
                              ? activeCategories[0]?.slug || 'corporate-uniforms'
                              : e.target.value === 'external'
                                ? 'https://'
                                : 'products',
                        }))
                      }
                      className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
                    >
                      <option value="route">Internal Page</option>
                      <option value="category">Category</option>
                      <option value="external">External URL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                      Target Destination
                    </label>
                    {selectedBanner.linkType === 'route' ? (
                      <select
                        value={selectedBanner.linkTarget}
                        onChange={(e) =>
                          updateSelectedBanner((b) => ({ ...b, linkTarget: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
                      >
                        {ROUTE_DESTINATIONS.map((r) => (
                          <option key={r.route} value={r.route}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    ) : selectedBanner.linkType === 'category' ? (
                      <select
                        value={selectedBanner.linkTarget}
                        onChange={(e) =>
                          updateSelectedBanner((b) => ({ ...b, linkTarget: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
                      >
                        {activeCategories.map((c) => (
                          <option key={c.id} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="url"
                        value={selectedBanner.linkTarget}
                        onChange={(e) =>
                          updateSelectedBanner((b) => ({ ...b, linkTarget: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-[#D4D4D4] text-xs font-mono"
                      />
                    )}
                  </div>
                </div>

                {/* Styling, Overlay & Scheduling */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-[#EFEFEF]">
                  <div>
                    <div className="flex justify-between text-[10px] font-mono text-neutral-500 mb-1">
                      <span>Banner Height</span>
                      <span>{selectedBanner.heightPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={460}
                      step={10}
                      value={selectedBanner.heightPx}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({ ...b, heightPx: Number(e.target.value) }))
                      }
                      className="w-full accent-black"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] font-mono text-neutral-500 mb-1">
                      <span>Overlay Darken</span>
                      <span>{selectedBanner.overlayOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={85}
                      step={5}
                      value={selectedBanner.overlayOpacity}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          overlayOpacity: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Text Alignment
                    </label>
                    <select
                      value={selectedBanner.textAlign}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          textAlign: e.target.value as 'left' | 'center' | 'right',
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#D4D4D4] text-xs bg-white"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Animation
                    </label>
                    <select
                      value={selectedBanner.animation}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          animation: e.target.value as MenuBannerAnimationPreset,
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#D4D4D4] text-xs bg-white"
                    >
                      {BANNER_ANIMATIONS.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Text Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={selectedBanner.textColor}
                        onChange={(e) =>
                          updateSelectedBanner((b) => ({ ...b, textColor: e.target.value }))
                        }
                        className="w-9 h-8 border border-[#D4D4D4] p-0.5 bg-white cursor-pointer"
                      />
                      <span className="text-xs font-mono">{selectedBanner.textColor}</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Schedule Start (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={selectedBanner.startAt ? selectedBanner.startAt.slice(0, 16) : ''}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          startAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#D4D4D4] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Schedule End (Optional)
                    </label>
                    <input
                      type="datetime-local"
                      value={selectedBanner.endAt ? selectedBanner.endAt.slice(0, 16) : ''}
                      onChange={(e) =>
                        updateSelectedBanner((b) => ({
                          ...b,
                          endAt: e.target.value ? new Date(e.target.value).toISOString() : '',
                        }))
                      }
                      className="w-full px-2.5 py-1.5 border border-[#D4D4D4] text-xs"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="py-12 text-center space-y-3">
                <p className="text-xs text-neutral-500">
                  Select a Menu Campaign Banner on the left or create a new one.
                </p>
                <button
                  type="button"
                  onClick={handleAddBanner}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Menu Banner</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION D: MENU LAYOUT, COLORS & FACTORY PLACEMENT */}
      {activeSection === 'theme' && (
        <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-black border-b border-[#EFEFEF] pb-3">
              Editorial Menu Presentation &amp; Theme
            </h2>
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1.5">
                Menu Mode
              </label>
              <select
                value={draftMenu.menuLayout}
                onChange={(e) =>
                  setDraftMenu((prev) => ({
                    ...prev,
                    menuLayout: e.target.value as MenuLayoutMode,
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
              >
                <option value="fullscreen-editorial">
                  Fullscreen Editorial Overlay (Desktop Split + Full Width)
                </option>
                <option value="split-drawer">Compact Left Drawer (520px)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1.5">
                Menu Typography
              </label>
              <select
                value={draftMenu.menuFont}
                onChange={(e) =>
                  setDraftMenu((prev) => ({
                    ...prev,
                    menuFont: e.target.value as StudioFontId,
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
              >
                {STUDIO_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} ({f.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Menu Background
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draftMenu.menuBgColor}
                    onChange={(e) =>
                      setDraftMenu((prev) => ({ ...prev, menuBgColor: e.target.value }))
                    }
                    className="w-9 h-8 border border-[#D4D4D4] p-0.5 cursor-pointer"
                  />
                  <span className="text-xs font-mono">{draftMenu.menuBgColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                  Menu Text Ink
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={draftMenu.menuTextColor}
                    onChange={(e) =>
                      setDraftMenu((prev) => ({ ...prev, menuTextColor: e.target.value }))
                    }
                    className="w-9 h-8 border border-[#D4D4D4] p-0.5 cursor-pointer"
                  />
                  <span className="text-xs font-mono">{draftMenu.menuTextColor}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-base font-semibold text-black border-b border-[#EFEFEF] pb-3">
              Menu Sections &amp; Factory Showcase Placement
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { key: 'showExplore', label: 'Show Explore Links' },
                { key: 'showCategories', label: 'Show Shop by Category' },
                { key: 'showMenuBanners', label: 'Show Menu Campaign Banners' },
                { key: 'showFactoryShowcase', label: 'Embed 9-Stage Factory Showcase' },
              ].map((item) => {
                const k = item.key as
                  | 'showExplore'
                  | 'showCategories'
                  | 'showMenuBanners'
                  | 'showFactoryShowcase';
                return (
                  <label key={item.key} className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftMenu[k]}
                      onChange={(e) =>
                        setDraftMenu((prev) => ({ ...prev, [k]: e.target.checked }))
                      }
                      className="w-4 h-4 accent-black"
                    />
                    <span>{item.label}</span>
                  </label>
                );
              })}
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1.5 flex items-center gap-1.5">
                <Factory className="w-3.5 h-3.5" />
                <span>Factory Showcase Placement Inside Menu</span>
              </label>
              <select
                value={draftMenu.factoryPlacement}
                onChange={(e) =>
                  setDraftMenu((prev) => ({
                    ...prev,
                    factoryPlacement: e.target.value as FactoryMenuPlacement,
                  }))
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] text-xs bg-white"
              >
                <option value="bottom">Full-Width Showcase Below Columns</option>
                <option value="after-banners">Right Column After Banners</option>
                <option value="right-column">Right Column Compact Panel</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE DESKTOP + MOBILE LIVE PREVIEW */}
      {showLivePreview && (
        <div className="bg-white border border-[#E5E5E5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                Interactive Live Preview (Includes Unsaved Draft)
              </p>
              <p className="text-xs font-semibold text-black">
                Header Bar &amp; Editorial Menu Preview
              </p>
            </div>
            <div className="inline-flex border border-[#D4D4D4]">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  previewViewport === 'desktop' ? 'bg-black text-white' : 'bg-white text-black'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  previewViewport === 'mobile' ? 'bg-black text-white' : 'bg-white text-black'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile (390px)</span>
              </button>
            </div>
          </div>

          <div className="p-4 sm:p-6 bg-[#F4F4F2] flex justify-center">
            <div
              data-preview-viewport={previewViewport}
              className={`bg-white border border-[#D4D4D4] shadow-sm overflow-hidden transition-all ${
                previewViewport === 'mobile' ? 'w-[390px]' : 'w-full'
              }`}
            >
              {/* Simulated Header Strip Preview */}
              <div
                style={{
                  backgroundColor: draftTheme.header.bg,
                  color: draftTheme.header.text,
                  borderBottomColor: draftTheme.header.showBorder
                    ? draftTheme.header.border
                    : 'transparent',
                }}
                className="px-4 h-16 border-b flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono uppercase tracking-[0.14em] opacity-80">
                    ☰ MENU
                  </span>
                  {previewViewport === 'desktop' && (
                    <div className="flex items-center gap-4">
                      {draftMenu.headerLinks
                        .filter((l) => l.visible)
                        .slice(0, 3)
                        .map((link) => (
                          <span
                            key={link.key}
                            className="text-[11px] font-medium uppercase tracking-[0.08em] whitespace-nowrap"
                          >
                            {link.label}
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                <BrandLogo
                  logoDataUrl={brandSettings.logoDataUrl}
                  brandIdentity={draftIdentity}
                  placement="header"
                  size="sm"
                />

                <div className="text-[10px] font-mono uppercase tracking-[0.12em] opacity-75">
                  Search · Bag
                </div>
              </div>

              {/* Embedded Editorial Menu Live Preview */}
              <div className="h-[520px]">
                <EditorialMenuOverlay
                  open
                  onClose={() => undefined}
                  brandSettings={previewBrandSettings}
                  categories={categories}
                  products={products}
                  currentRoute="home"
                  customerUser={null}
                  isAdmin
                  cartCount={0}
                  onNavigate={() => undefined}
                  onSelectCategory={() => undefined}
                  onOpenCart={() => undefined}
                  previewMenuConfig={draftMenu}
                  previewFactoryConfig={getPublishedFactoryShowcase(brandSettings.factoryShowcase)}
                  previewViewport={previewViewport}
                  embeddedPreview
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialogs */}
      {deleteExploreTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-black/55 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E5] w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-semibold text-black">
              Delete Menu Link &ldquo;{deleteExploreTarget.label}&rdquo;?
            </h3>
            <p className="text-xs text-neutral-600">
              This removes the navigation item from your Menu Explore column in the current draft.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteExploreTarget(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftMenu((prev) => ({
                    ...prev,
                    exploreItems: prev.exploreItems
                      .filter((i) => i.id !== deleteExploreTarget.id)
                      .map((it, idx) => ({ ...it, sortOrder: idx + 1 })),
                  }));
                  setDeleteExploreTarget(null);
                }}
                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold uppercase cursor-pointer"
              >
                Delete Link
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteBannerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[75] bg-black/55 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E5] w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-semibold text-black">
              Delete Menu Banner &ldquo;{deleteBannerTarget.title}&rdquo;?
            </h3>
            <p className="text-xs text-neutral-600">
              This removes the campaign banner from your current draft.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteBannerTarget(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftMenu((prev) => {
                    const remaining = prev.banners
                      .filter((b) => b.id !== deleteBannerTarget.id)
                      .map((b, idx) => ({ ...b, sortOrder: idx + 1 }));
                    if (selectedBannerId === deleteBannerTarget.id) {
                      setSelectedBannerId(remaining[0]?.id || '');
                    }
                    return { ...prev, banners: remaining };
                  });
                  setDeleteBannerTarget(null);
                }}
                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold uppercase cursor-pointer"
              >
                Delete Banner
              </button>
            </div>
          </div>
        </div>
      )}

      <CloudinaryImagePickerModal
        open={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        onSelect={(asset) => {
          if (!selectedBanner || !pickerTarget) return;
          updateSelectedBanner((b) =>
            pickerTarget === 'desktop'
              ? { ...b, desktopImageUrl: asset.url, desktopImagePublicId: asset.publicId }
              : { ...b, mobileImageUrl: asset.url, mobileImagePublicId: asset.publicId }
          );
          setPickerTarget(null);
          onNotify('Selected image from Cloudinary library.');
        }}
        defaultFolder="menu-banners"
        title="Select Menu Campaign Banner Photograph"
        banners={banners}
        products={products}
        categories={categories}
        brandSettings={brandSettings}
      />
    </div>
  );
};
