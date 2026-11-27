import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  Heart,
  History,
  LayoutGrid,
  Monitor,
  Navigation,
  Palette,
  Play,
  RotateCcw,
  Save,
  Search,
  ShoppingBag,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  User,
  Wand2,
  X,
} from 'lucide-react';
import {
  areThemeSnapshotsEqual,
  buildPresetSnapshot,
  buildStorefrontCssVars,
  DEFAULT_LAYOUT,
  DEFAULT_MOTION,
  DEFAULT_TYPOGRAPHY,
  extractThemeSnapshot,
  getFontStack,
  hasCustomThemeOverrides,
  LAYOUT_DENSITY_PRESETS,
  normalizeThemeStudioConfig,
  STUDIO_FONTS,
  STUDIO_THEME_PRESETS,
} from '../../config/storefrontStudio';
import {
  ANIMATION_PRESETS,
  DEFAULT_ANIMATION_PRESET,
  DEFAULT_THEME_PRESET,
  getAnimationPresetById,
  getThemePresetById,
} from '../../config/themeAndAnimation';
import { useThemeAnimation } from '../../context/ThemeAnimationContext';
import { formatINR, INITIAL_PRODUCTS } from '../../data/mockData';
import {
  AnimationPresetId,
  BrandSettings,
  HeroBanner,
  Product,
  ProductAspectRatioOption,
  SavedCustomTheme,
  StudioFontId,
  ThemeColorsConfig,
  ThemePresetId,
  ThemeStudioConfig,
} from '../../types';
import { BrandLogo } from '../BrandLogo';
import { GarmentVisual } from '../GarmentVisual';

type StudioSubTab =
  | 'themes'
  | 'colors'
  | 'typography'
  | 'layout'
  | 'header'
  | 'cards'
  | 'motion';

const STUDIO_DRAFT_KEY = 'cs_theme_studio_draft_v2';

interface ThemeAnimationStudioPanelProps {
  brandSettings: BrandSettings;
  products: Product[];
  banners?: HeroBanner[];
  onPreviewLiveStorefront: () => void;
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const COLOR_FIELDS: { key: keyof ThemeColorsConfig; label: string; group: 'Core' | 'Typography' | 'Actions' }[] = [
  { key: 'primary', label: 'Primary Color', group: 'Core' },
  { key: 'secondary', label: 'Secondary Color', group: 'Core' },
  { key: 'background', label: 'Page Background', group: 'Core' },
  { key: 'surface', label: 'Surface / Card Tint', group: 'Core' },
  { key: 'border', label: 'Border Hairline', group: 'Core' },
  { key: 'heading', label: 'Heading Ink', group: 'Typography' },
  { key: 'body', label: 'Body Text Ink', group: 'Typography' },
  { key: 'muted', label: 'Muted Secondary Text', group: 'Typography' },
  { key: 'buttonBg', label: 'Button Background', group: 'Actions' },
  { key: 'buttonText', label: 'Button Text', group: 'Actions' },
  { key: 'accent', label: 'Brand Accent', group: 'Actions' },
  { key: 'link', label: 'Link Color', group: 'Actions' },
];

const SUB_TABS: {
  id: StudioSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'themes', label: 'Themes', icon: Wand2 },
  { id: 'colors', label: 'Colors', icon: Palette },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'layout', label: 'Layout & Spacing', icon: Sliders },
  { id: 'header', label: 'Header & Nav', icon: Navigation },
  { id: 'cards', label: 'Product Cards', icon: LayoutGrid },
  { id: 'motion', label: 'Motion', icon: Sparkles },
];

function isDarkHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

export const ThemeAnimationStudioPanel: React.FC<ThemeAnimationStudioPanelProps> = ({
  brandSettings,
  products,
  banners = [],
  onPreviewLiveStorefront,
  onNotify,
  onDirtyChange,
}) => {
  const {
    savedThemeStudio,
    previewThemeStudio,
    isPreviewing,
    savingAppearance,
    startStudioPreview,
    clearPreview,
    applyThemeStudio,
    saveCustomThemesOnly,
    restorePreviousTheme,
    resetToDefault,
  } = useThemeAnimation();

  const [subTab, setSubTab] = useState<StudioSubTab>('themes');
  const [draft, setDraft] = useState<ThemeStudioConfig>(
    () => previewThemeStudio ?? savedThemeStudio
  );
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [replayNonce, setReplayNonce] = useState(0);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Custom theme creation / rename modal states
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customThemeName, setCustomThemeName] = useState('');
  const [renamingThemeId, setRenamingThemeId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Confirmation modal for Apply / Reset / Restore
  const [confirmModal, setConfirmModal] = useState<null | 'apply' | 'reset' | 'restore'>(null);
  const [hasSavedDraftStorage, setHasSavedDraftStorage] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(window.localStorage.getItem(STUDIO_DRAFT_KEY));
    } catch {
      return false;
    }
  });

  const isDirty = useMemo(
    () => !areThemeSnapshotsEqual(draft, savedThemeStudio),
    [draft, savedThemeStudio]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  // Keep draft synced when savedThemeStudio changes externally and user is not editing
  useEffect(() => {
    if (!isPreviewing && !isDirty) {
      setDraft(savedThemeStudio);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedThemeStudio]);

  const savedThemeMeta = getThemePresetById(savedThemeStudio.activePresetId);
  const savedAnimMeta = getAnimationPresetById(
    savedThemeStudio.motion.enabled ? savedThemeStudio.motion.preset : 'minimal-motion'
  );
  const draftThemeMeta = getThemePresetById(draft.activePresetId);
  const draftAnimId: AnimationPresetId = draft.motion.enabled
    ? draft.motion.preset
    : 'minimal-motion';
  const draftAnimMeta = getAnimationPresetById(draftAnimId);

  const previewProducts = useMemo(() => {
    const published = products.filter((p) => p.published);
    return (published.length > 0 ? published : INITIAL_PRODUCTS).slice(0, 4);
  }, [products]);

  const activeBanner = useMemo(
    () => banners.find((b) => b.active) || banners[0] || null,
    [banners]
  );

  const selectPreset = (presetId: ThemePresetId) => {
    const snap = buildPresetSnapshot(presetId, draft.motion.preset);
    setSaveMessage(null);
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      ...snap,
      motion: {
        ...snap.motion,
        enabled: prev.motion.enabled,
        preset: prev.motion.preset,
        speed: prev.motion.speed,
        bannerTransition: prev.motion.bannerTransition,
        pageTransition: prev.motion.pageTransition,
        buttonHover: prev.motion.buttonHover,
      },
    }));
  };

  const selectCustomTheme = (ct: SavedCustomTheme) => {
    setSaveMessage(null);
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      ...extractThemeSnapshot(ct.snapshot),
      activePresetId: 'custom',
      activeCustomThemeId: ct.id,
    }));
  };

  const handleSaveDraftLocal = () => {
    try {
      window.localStorage.setItem(STUDIO_DRAFT_KEY, JSON.stringify(draft));
      setHasSavedDraftStorage(true);
      const msg = 'Theme draft saved locally in your browser (not live to visitors yet).';
      setSaveMessage(msg);
      onNotify(msg);
    } catch {
      setErrorMessage('Browser storage is unavailable to save local drafts.');
    }
  };

  const handleLoadDraftLocal = () => {
    try {
      const raw = window.localStorage.getItem(STUDIO_DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<ThemeStudioConfig>;
      setDraft(normalizeThemeStudioConfig(parsed, DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET));
      onNotify('Restored saved local draft into Theme Studio.');
    } catch {
      setErrorMessage('Could not load saved local draft.');
    }
  };

  const handlePreviewStorefront = () => {
    setErrorMessage(null);
    startStudioPreview(draft);
    onNotify(
      `Storefront preview active (${draftThemeMeta.name} · ${draftAnimMeta.name}). Visitors still see the live saved theme.`
    );
    onPreviewLiveStorefront();
  };

  const handleConfirmApply = async () => {
    setConfirmModal(null);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await applyThemeStudio(draft);
      try {
        window.localStorage.removeItem(STUDIO_DRAFT_KEY);
        setHasSavedDraftStorage(false);
      } catch {
        // ignore
      }
      const msg = `Live storefront updated to "${draftThemeMeta.name}" with "${draftAnimMeta.name}".`;
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to publish theme settings to Firestore.'
      );
    }
  };

  const handleConfirmReset = async () => {
    setConfirmModal(null);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await resetToDefault();
      const def = normalizeThemeStudioConfig(
        { customThemes: savedThemeStudio.customThemes },
        DEFAULT_THEME_PRESET,
        DEFAULT_ANIMATION_PRESET
      );
      setDraft(def);
      setReplayNonce((n) => n + 1);
      const msg = 'Storefront reset to default Elite Black theme and Minimal Motion.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reset storefront theme.');
    }
  };

  const handleConfirmRestore = async () => {
    setConfirmModal(null);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await restorePreviousTheme();
      const msg = 'Previous storefront theme snapshot restored and published.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to restore previous theme snapshot.'
      );
    }
  };

  const handleSaveAsCustomTheme = async () => {
    const trimmed = customThemeName.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const newTheme: SavedCustomTheme = {
      id: `ct-${Date.now()}`,
      name: trimmed.slice(0, 60),
      description: `Custom storefront theme based on ${draftThemeMeta.name}`,
      basePresetId: draft.activePresetId,
      createdAt: now,
      updatedAt: now,
      snapshot: {
        ...extractThemeSnapshot(draft),
        activePresetId: 'custom',
      },
    };
    const nextList = [newTheme, ...(savedThemeStudio.customThemes || [])].slice(0, 12);
    try {
      await saveCustomThemesOnly(nextList);
      setDraft((prev) => ({
        ...prev,
        activePresetId: 'custom',
        activeCustomThemeId: newTheme.id,
        customThemes: nextList,
      }));
      setCustomModalOpen(false);
      setCustomThemeName('');
      onNotify(`Saved custom theme "${newTheme.name}" to your library.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save custom theme.');
    }
  };

  const handleDuplicateCustomTheme = async (ct: SavedCustomTheme) => {
    const now = new Date().toISOString();
    const copy: SavedCustomTheme = {
      id: `ct-${Date.now()}`,
      name: `${ct.name} (Copy)`.slice(0, 60),
      description: ct.description || 'Duplicated custom storefront theme',
      basePresetId: ct.basePresetId || 'custom',
      createdAt: now,
      updatedAt: now,
      snapshot: extractThemeSnapshot(ct.snapshot),
    };
    const nextList = [copy, ...(savedThemeStudio.customThemes || [])].slice(0, 12);
    try {
      await saveCustomThemesOnly(nextList);
      setDraft((prev) => ({ ...prev, customThemes: nextList }));
      onNotify(`Duplicated custom theme "${copy.name}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not duplicate custom theme.');
    }
  };

  const handleRenameCustomTheme = async (id: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    const nextList = (savedThemeStudio.customThemes || []).map((t) =>
      t.id === id ? { ...t, name: trimmed.slice(0, 60) } : t
    );
    try {
      await saveCustomThemesOnly(nextList);
      setDraft((prev) => ({ ...prev, customThemes: nextList }));
      setRenamingThemeId(null);
      onNotify(`Renamed custom theme to "${trimmed}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not rename custom theme.');
    }
  };

  const handleDeleteCustomTheme = async (id: string) => {
    const nextList = (savedThemeStudio.customThemes || []).filter((t) => t.id !== id);
    try {
      await saveCustomThemesOnly(nextList);
      setDraft((prev) => ({
        ...prev,
        customThemes: nextList,
        activeCustomThemeId: prev.activeCustomThemeId === id ? null : prev.activeCustomThemeId,
      }));
      onNotify('Custom theme removed from library.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not delete custom theme.');
    }
  };

  const resetCurrentSection = () => {
    const basePreset = buildPresetSnapshot(
      draft.activePresetId === 'custom' ? 'elite-black' : draft.activePresetId,
      DEFAULT_ANIMATION_PRESET
    );
    setSaveMessage(null);
    if (subTab === 'colors') {
      setDraft((prev) => ({ ...prev, colors: { ...basePreset.colors } }));
    } else if (subTab === 'typography') {
      setDraft((prev) => ({ ...prev, typography: { ...DEFAULT_TYPOGRAPHY, sizes: { ...DEFAULT_TYPOGRAPHY.sizes } } }));
    } else if (subTab === 'layout') {
      setDraft((prev) => ({ ...prev, layout: { ...DEFAULT_LAYOUT } }));
    } else if (subTab === 'header') {
      setDraft((prev) => ({ ...prev, header: { ...basePreset.header } }));
    } else if (subTab === 'cards') {
      setDraft((prev) => ({ ...prev, productCard: { ...basePreset.productCard } }));
    } else if (subTab === 'motion') {
      setDraft((prev) => ({ ...prev, motion: { ...DEFAULT_MOTION } }));
    }
    onNotify(`Reset ${subTab} settings to preset defaults.`);
  };

  const previewCssVars = useMemo(() => buildStorefrontCssVars(draft), [draft]);
  const previewCustomTokens = useMemo(() => hasCustomThemeOverrides(draft), [draft]);
  const previewDarkHeader = isDarkHex(draft.header.bg);

  const customThemesList = savedThemeStudio.customThemes || [];
  const baseColorPreset = useMemo(
    () =>
      buildPresetSnapshot(
        draft.activePresetId === 'custom' ? 'elite-black' : draft.activePresetId
      ).colors,
    [draft.activePresetId]
  );

  return (
    <div className="space-y-6">
      {/* TOP STUDIO HEADER & GLOBAL WORKFLOW ACTIONS */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Storefront Studio · Design System</span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-black">
              Visual Theme &amp; Animation Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Customize themes, colors, typography, spacing, header layout, product cards, and
              motion presets across CHOUDHARY &amp; SONS. Preview every adjustment live before
              publishing.
            </p>
          </div>

          <div className="bg-[#FAFAFA] border border-[#E5E5E5] px-4 py-3 flex flex-wrap items-center gap-4 shrink-0">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Active Live Theme
              </p>
              <p className="mt-0.5 text-xs font-semibold text-black flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 border border-black/20"
                  style={{ backgroundColor: savedThemeStudio.colors.primary }}
                />
                <span>{savedThemeMeta.name}</span>
              </p>
            </div>
            <div className="w-px h-7 bg-[#E5E5E5] hidden sm:block" />
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Active Motion
              </p>
              <p className="mt-0.5 text-xs font-semibold text-black">
                {savedThemeStudio.motion.enabled ? savedAnimMeta.name : 'Disabled'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Workflow Bar */}
        <div className="pt-4 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingAppearance}
              onClick={() => setConfirmModal('apply')}
              className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.11em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingAppearance ? 'Publishing...' : 'Apply to Storefront'}</span>
            </button>

            <button
              type="button"
              onClick={handlePreviewStorefront}
              className="px-4 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F5F5F5] inline-flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Full Site</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraftLocal}
              className="px-3.5 py-2.5 border border-[#D4D4D4] bg-white text-black text-xs font-medium hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Draft</span>
            </button>

            {hasSavedDraftStorage && (
              <button
                type="button"
                onClick={handleLoadDraftLocal}
                className="px-3 py-2.5 text-xs font-medium text-neutral-600 hover:text-black underline underline-offset-4 cursor-pointer"
              >
                Load Draft
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setCustomThemeName('');
                setCustomModalOpen(true);
              }}
              className="px-3.5 py-2.5 border border-[#D4D4D4] bg-white text-black text-xs font-medium hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save Custom Theme</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isDirty && (
              <button
                type="button"
                onClick={() => {
                  clearPreview();
                  setDraft(savedThemeStudio);
                  setSaveMessage(null);
                  setErrorMessage(null);
                }}
                className="px-3.5 py-2 border border-[#E5E5E5] text-xs font-medium text-neutral-600 hover:text-black hover:border-black cursor-pointer"
              >
                Cancel Changes
              </button>
            )}

            {savedThemeStudio.previousTheme && (
              <button
                type="button"
                disabled={savingAppearance}
                onClick={() => setConfirmModal('restore')}
                className="px-3.5 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Restore Previous</span>
              </button>
            )}

            <button
              type="button"
              disabled={savingAppearance}
              onClick={() => setConfirmModal('reset')}
              className="px-3.5 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        {/* Status Banners */}
        {isDirty && !saveMessage && (
          <div className="px-4 py-2.5 bg-[#FAFAFA] border border-black/15 text-xs text-neutral-700 flex flex-wrap items-center justify-between gap-2">
            <span>
              Editing draft: <strong className="text-black">{draftThemeMeta.name}</strong> ·{' '}
              <strong className="text-black">{draftAnimMeta.name}</strong>. Changes appear live in
              the preview canvas below and remain unpublished until you click{' '}
              <strong className="text-black">Apply to Storefront</strong>.
            </span>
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

      {/* 7-TAB STUDIO NAVIGATION BAR */}
      <div className="bg-white border border-[#E5E5E5] px-2 py-2 flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1">
          {SUB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-black hover:bg-[#F5F5F5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {subTab !== 'themes' && (
          <button
            type="button"
            onClick={resetCurrentSection}
            className="px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] text-neutral-500 hover:text-black whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset {SUB_TABS.find((t) => t.id === subTab)?.label}
          </button>
        )}
      </div>

      {/* TAB CONTENT PANELS */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6">
        {/* TAB 1: GLOBAL THEME PRESETS + CUSTOM THEMES */}
        {subTab === 'themes' && (
          <div className="space-y-8">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                    Curated Design Systems
                  </p>
                  <h2 className="font-display text-lg font-semibold text-black">
                    Global Website Themes
                  </h2>
                </div>
                <p className="text-xs text-neutral-500">
                  Select a base theme, then fine-tune any token across Colors, Typography, Layout,
                  Header, Cards, and Motion.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {STUDIO_THEME_PRESETS.map((preset) => {
                  const isSelected = draft.activePresetId === preset.id;
                  const isLive = savedThemeStudio.activePresetId === preset.id;
                  const headerDark = isDarkHex(preset.header.bg);

                  return (
                    <div
                      key={preset.id}
                      className={`bg-white border transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-black ring-1 ring-black shadow-sm'
                          : 'border-[#E5E5E5] hover:border-neutral-400'
                      }`}
                    >
                      {/* Visual Mini Storefront Preview Card */}
                      <button
                        type="button"
                        onClick={() => selectPreset(preset.id)}
                        className="text-left w-full cursor-pointer"
                      >
                        <div className="p-3 border-b border-[#EFEFEF] bg-[#F5F5F5]">
                          <div
                            className="border overflow-hidden"
                            style={{
                              backgroundColor: preset.colors.background,
                              borderColor: preset.colors.border,
                            }}
                          >
                            {/* Mini Header */}
                            <div
                              className="px-2.5 py-1.5 flex items-center justify-between border-b"
                              style={{
                                backgroundColor: preset.header.bg,
                                borderColor: preset.header.border,
                                color: preset.header.text,
                              }}
                            >
                              <span className="text-[7px] font-display font-semibold tracking-[0.16em] uppercase">
                                CHOUDHARY &amp; SONS
                              </span>
                              <div className="flex items-center gap-1">
                                <span
                                  className="w-2.5 h-1 opacity-50"
                                  style={{ backgroundColor: preset.header.text }}
                                />
                                <span
                                  className="w-1.5 h-1.5"
                                  style={{ backgroundColor: preset.colors.accent }}
                                />
                              </div>
                            </div>

                            {/* Mini Hero */}
                            <div
                              className="px-2.5 py-2.5"
                              style={{
                                backgroundColor:
                                  preset.id === 'pure-white'
                                    ? preset.colors.surface
                                    : preset.colors.primary,
                                color:
                                  preset.id === 'pure-white'
                                    ? preset.colors.heading
                                    : '#FFFFFF',
                              }}
                            >
                              <p
                                className="text-[9px] font-semibold leading-tight"
                                style={{
                                  fontFamily: getFontStack(preset.typography.headingFont),
                                }}
                              >
                                Tailored Precision.
                              </p>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <span
                                  className="px-1.5 py-0.5 text-[6px] font-mono uppercase font-semibold"
                                  style={{
                                    backgroundColor:
                                      preset.id === 'pure-white'
                                        ? preset.colors.buttonBg
                                        : preset.colors.accent === preset.colors.primary
                                          ? '#FFFFFF'
                                          : preset.colors.accent,
                                    color:
                                      preset.id === 'pure-white'
                                        ? '#FFFFFF'
                                        : headerDark && preset.id === 'luxury-gold'
                                          ? '#0D0C0A'
                                          : preset.colors.primary,
                                  }}
                                >
                                  Shop
                                </span>
                                <span className="text-[6px] font-mono opacity-75">
                                  {preset.typography.headingFont}
                                </span>
                              </div>
                            </div>

                            {/* Mini Card Row */}
                            <div
                              className="p-2 grid grid-cols-3 gap-1.5"
                              style={{ backgroundColor: preset.colors.background }}
                            >
                              {[0, 1, 2].map((i) => (
                                <div
                                  key={i}
                                  className="p-1 border"
                                  style={{
                                    backgroundColor: preset.productCard.bg,
                                    borderColor: preset.productCard.border,
                                  }}
                                >
                                  <div
                                    className="h-5 w-full mb-1"
                                    style={{ backgroundColor: preset.colors.surface }}
                                  />
                                  <div
                                    className="h-1 w-3/4 mb-0.5"
                                    style={{ backgroundColor: preset.colors.heading }}
                                  />
                                  <div
                                    className="h-1 w-1/2 opacity-50"
                                    style={{ backgroundColor: preset.colors.muted }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-semibold text-black">
                              {preset.name}
                            </h3>
                            <div className="flex items-center gap-1">
                              {isLive && (
                                <span className="px-1.5 py-0.5 bg-black text-white text-[9px] font-mono uppercase">
                                  Live
                                </span>
                              )}
                              {isSelected && !isLive && (
                                <span className="px-1.5 py-0.5 border border-black text-black text-[9px] font-mono uppercase">
                                  Draft
                                </span>
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] font-mono text-neutral-500">{preset.tagline}</p>
                          <p className="text-xs text-neutral-600 leading-relaxed line-clamp-2">
                            {preset.description}
                          </p>
                        </div>
                      </button>

                      <div className="px-4 pb-3.5 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {preset.swatches.map((hex, i) => (
                            <span
                              key={`${preset.id}-${i}`}
                              title={hex}
                              className="w-3.5 h-3.5 border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            selectPreset(preset.id);
                            setSubTab('colors');
                          }}
                          className="text-[10px] font-mono uppercase tracking-[0.1em] text-black hover:underline cursor-pointer"
                        >
                          Customize →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Saved Custom Themes Library */}
            <div className="pt-6 border-t border-[#EFEFEF] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                    Your Brand Library
                  </p>
                  <h3 className="font-display text-base font-semibold text-black">
                    Saved Custom Themes ({customThemesList.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomThemeName('');
                    setCustomModalOpen(true);
                  }}
                  className="px-3.5 py-2 border border-black text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-black hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Save Current Settings as Custom Theme</span>
                </button>
              </div>

              {customThemesList.length === 0 ? (
                <div className="p-6 border border-dashed border-[#DCDCDC] bg-[#FAFAFA] text-xs text-neutral-500">
                  No custom themes saved yet. Customize colors, typography, or layout across the
                  studio tabs and save your signature combination here for instant reuse.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {customThemesList.map((ct) => {
                    const isSelected =
                      draft.activePresetId === 'custom' && draft.activeCustomThemeId === ct.id;
                    const isLive =
                      savedThemeStudio.activePresetId === 'custom' &&
                      savedThemeStudio.activeCustomThemeId === ct.id;

                    return (
                      <div
                        key={ct.id}
                        className={`p-4 border flex flex-col justify-between gap-3 ${
                          isSelected ? 'border-black ring-1 ring-black' : 'border-[#E5E5E5]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            {renamingThemeId === ct.id ? (
                              <div className="flex items-center gap-1 flex-1">
                                <input
                                  type="text"
                                  value={renameDraft}
                                  onChange={(e) => setRenameDraft(e.target.value)}
                                  className="flex-1 px-2 py-1 text-xs border border-black focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleRenameCustomTheme(ct.id)}
                                  className="px-2 py-1 bg-black text-white text-[10px] cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => selectCustomTheme(ct)}
                                className="text-left font-display text-sm font-semibold text-black hover:underline cursor-pointer truncate"
                              >
                                {ct.name}
                              </button>
                            )}
                            {isLive && (
                              <span className="px-1.5 py-0.5 bg-black text-white text-[9px] font-mono uppercase shrink-0">
                                Live
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex items-center gap-1.5">
                            {[
                              ct.snapshot.colors.primary,
                              ct.snapshot.colors.background,
                              ct.snapshot.colors.surface,
                              ct.snapshot.colors.accent,
                            ].map((hex, i) => (
                              <span
                                key={i}
                                className="w-5 h-5 border border-black/15"
                                style={{ backgroundColor: hex }}
                                title={hex}
                              />
                            ))}
                            <span className="ml-2 text-[10px] font-mono text-neutral-500 truncate">
                              {ct.snapshot.typography.headingFont} / {ct.snapshot.typography.bodyFont}
                            </span>
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[#EFEFEF] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => selectCustomTheme(ct)}
                            className="text-[11px] font-mono uppercase tracking-[0.1em] text-black hover:underline cursor-pointer"
                          >
                            Load in Studio
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDuplicateCustomTheme(ct)}
                              title="Duplicate"
                              className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingThemeId(ct.id);
                                setRenameDraft(ct.name);
                              }}
                              title="Rename"
                              className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustomTheme(ct.id)}
                              title="Delete"
                              className="p-1.5 text-neutral-500 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: GLOBAL COLOR CUSTOMIZATION (12 TOKENS) */}
        {subTab === 'colors' && (
          <div className="space-y-6">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                12 Semantic Design Tokens
              </p>
              <h2 className="font-display text-lg font-semibold text-black">
                Global Color Palette
              </h2>
            </div>

            {(['Core', 'Typography', 'Actions'] as const).map((group) => (
              <div key={group} className="space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-[0.14em] text-neutral-500 border-b border-[#EFEFEF] pb-1.5">
                  {group} Colors
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {COLOR_FIELDS.filter((f) => f.group === group).map((field) => {
                    const value = draft.colors[field.key];
                    const defaultVal = baseColorPreset[field.key];
                    const changed = value.toLowerCase() !== defaultVal.toLowerCase();
                    return (
                      <div
                        key={field.key}
                        className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-medium text-black">{field.label}</label>
                          {changed && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  colors: { ...prev.colors, [field.key]: defaultVal },
                                }))
                              }
                              title="Reset to preset color"
                              className="text-[10px] font-mono text-neutral-500 hover:text-black cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                colors: { ...prev.colors, [field.key]: e.target.value.toUpperCase() },
                              }))
                            }
                            aria-label={field.label}
                            className="w-9 h-9 border border-[#D4D4D4] bg-white p-0.5 cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={value}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                colors: { ...prev.colors, [field.key]: e.target.value },
                              }))
                            }
                            className="w-full px-2.5 py-2 text-xs font-mono uppercase bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: TYPOGRAPHY STUDIO */}
        {subTab === 'typography' && (
          <div className="space-y-6">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Typefaces, Hierarchy &amp; Scale
              </p>
              <h2 className="font-display text-lg font-semibold text-black">Typography Studio</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { key: 'headingFont', label: 'Heading Font' },
                  { key: 'bodyFont', label: 'Body Font' },
                  { key: 'navFont', label: 'Navigation Font' },
                  { key: 'buttonFont', label: 'Button Font' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                    {item.label}
                  </label>
                  <select
                    value={draft.typography[item.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        typography: {
                          ...prev.typography,
                          [item.key]: e.target.value as StudioFontId,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white focus:border-black focus:outline-none cursor-pointer"
                  >
                    {STUDIO_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label} ({f.category})
                      </option>
                    ))}
                  </select>
                  <p
                    className="text-xs text-neutral-600 pt-1 truncate"
                    style={{ fontFamily: getFontStack(draft.typography[item.key]) }}
                  >
                    CHOUDHARY &amp; SONS — Precision
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#EFEFEF]">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Heading Weight
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['400', '500', '600', '700'] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, headingWeight: w },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.typography.headingWeight === w
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Letter Spacing
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['tight', 'normal', 'wide'] as const).map((ls) => (
                    <button
                      key={ls}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, letterSpacing: ls },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.typography.letterSpacing === ls
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {ls}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Line Height
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['compact', 'normal', 'relaxed'] as const).map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          typography: { ...prev.typography, lineHeight: lh },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.typography.lineHeight === lh
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {lh}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                    Global Font Scale
                  </label>
                  <span className="text-xs font-mono font-semibold tabular-nums">
                    {Math.round((draft.typography.scale || 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.88}
                  max={1.15}
                  step={0.01}
                  value={draft.typography.scale || 1}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      typography: { ...prev.typography, scale: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-black cursor-pointer"
                />
              </div>
            </div>

            {/* Granular Type Sizes */}
            <div className="pt-4 border-t border-[#EFEFEF]">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-3">
                Element Font Sizes (px)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
                {(
                  [
                    { key: 'heroHeadline', label: 'Hero Title', min: 32, max: 76 },
                    { key: 'sectionHeading', label: 'Section H2', min: 22, max: 48 },
                    { key: 'productTitle', label: 'Product Title', min: 12, max: 22 },
                    { key: 'productPrice', label: 'Price', min: 12, max: 20 },
                    { key: 'bodyText', label: 'Body', min: 13, max: 19 },
                    { key: 'navText', label: 'Nav Link', min: 10, max: 16 },
                    { key: 'buttonText', label: 'Button', min: 10, max: 16 },
                  ] as const
                ).map((sz) => (
                  <div key={sz.key} className="p-2.5 border border-[#E5E5E5] bg-[#FAFAFA] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-neutral-600">{sz.label}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {draft.typography.sizes[sz.key]}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={sz.min}
                      max={sz.max}
                      value={draft.typography.sizes[sz.key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          typography: {
                            ...prev.typography,
                            sizes: {
                              ...prev.typography.sizes,
                              [sz.key]: Number(e.target.value),
                            },
                          },
                        }))
                      }
                      className="w-full accent-black cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LAYOUT & SPACING STUDIO */}
        {subTab === 'layout' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Density, Width &amp; Geometry
                </p>
                <h2 className="font-display text-lg font-semibold text-black">
                  Layout &amp; Spacing Studio
                </h2>
              </div>

              <div className="inline-flex border border-[#D4D4D4]">
                {(['compact', 'balanced', 'spacious'] as const).map((presetKey) => (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        layout: {
                          ...prev.layout,
                          ...LAYOUT_DENSITY_PRESETS[presetKey],
                        },
                      }))
                    }
                    className={`px-3.5 py-2 text-xs font-medium capitalize cursor-pointer ${
                      draft.layout.densityPreset === presetKey
                        ? 'bg-black text-white'
                        : 'bg-white text-neutral-700 hover:text-black'
                    }`}
                  >
                    {presetKey}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Content Max Width
                </label>
                <select
                  value={draft.layout.contentWidth}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      layout: {
                        ...prev.layout,
                        contentWidth: e.target.value as ThemeStudioConfig['layout']['contentWidth'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="narrow">Narrow (1160px)</option>
                  <option value="standard">Standard (1280px)</option>
                  <option value="wide">Wide (1440px)</option>
                  <option value="full">Full Editorial (1680px)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Default Image Ratio
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['3/4', '4/5', '1/1', '4/3'] as ProductAspectRatioOption[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          layout: { ...prev.layout, imageAspectRatio: r },
                          productCard: { ...prev.productCard, imageRatio: r },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.layout.imageAspectRatio === r
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {(
                [
                  { key: 'sectionSpacing', label: 'Section Spacing', min: 28, max: 112 },
                  { key: 'containerPadding', label: 'Container Padding', min: 16, max: 64 },
                  { key: 'gridGap', label: 'Grid Gap', min: 12, max: 40 },
                  { key: 'cardRadius', label: 'Card Border Radius', min: 0, max: 16 },
                  { key: 'buttonRadius', label: 'Button Border Radius', min: 0, max: 24 },
                  { key: 'headerHeight', label: 'Header Height', min: 56, max: 92 },
                  { key: 'footerSpacing', label: 'Footer Vertical Padding', min: 32, max: 96 },
                ] as const
              ).map((metric) => (
                <div key={metric.key} className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-700">{metric.label}</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {draft.layout[metric.key]}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={metric.min}
                    max={metric.max}
                    value={draft.layout[metric.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        layout: {
                          ...prev.layout,
                          [metric.key]: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-black cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: HEADER & NAVIGATION CUSTOMIZER */}
        {subTab === 'header' && (
          <div className="space-y-6">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Top Bar &amp; Navigation Drawer
              </p>
              <h2 className="font-display text-lg font-semibold text-black">
                Header &amp; Navigation Customizer
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(
                [
                  { key: 'bg', label: 'Header Background' },
                  { key: 'text', label: 'Header Text & Icons' },
                  { key: 'border', label: 'Header Border Color' },
                ] as const
              ).map((c) => (
                <div key={c.key} className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                  <label className="block text-xs font-medium text-black">{c.label}</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9a-fA-F]{6}$/.test(draft.header[c.key]) ? draft.header[c.key] : '#FFFFFF'}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, [c.key]: e.target.value.toUpperCase() },
                        }))
                      }
                      className="w-9 h-9 border border-[#D4D4D4] bg-white p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft.header[c.key]}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, [c.key]: e.target.value },
                        }))
                      }
                      className="w-full px-2.5 py-2 text-xs font-mono uppercase bg-white border border-[#D4D4D4]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#EFEFEF]">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Logo Position
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['center', 'left'] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, logoPosition: pos },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.header.logoPosition === pos
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Logo Size
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, logoSize: sz },
                        }))
                      }
                      className={`py-2 text-xs uppercase font-mono border cursor-pointer ${
                        draft.header.logoSize === sz
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Nav Link Spacing
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['compact', 'normal', 'relaxed'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, navSpacing: sp },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.header.navSpacing === sp
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Slide-Out Menu Theme
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['light', 'dark'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          header: { ...prev.header, mobileMenuStyle: st },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.header.mobileMenuStyle === st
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

            <div className="pt-4 border-t border-[#EFEFEF] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {(
                [
                  { key: 'sticky', label: 'Sticky Header' },
                  { key: 'showBorder', label: 'Bottom Border' },
                  { key: 'showSearch', label: 'Search Icon' },
                  { key: 'showWishlist', label: 'Wishlist Icon' },
                  { key: 'showCart', label: 'Bag Icon' },
                  { key: 'showAccount', label: 'Account Icon' },
                ] as const
              ).map((toggle) => (
                <label
                  key={toggle.key}
                  className={`px-3 py-2.5 border text-xs flex items-center justify-between gap-2 cursor-pointer ${
                    draft.header[toggle.key]
                      ? 'border-black bg-[#FAFAFA] text-black'
                      : 'border-[#E5E5E5] text-neutral-500'
                  }`}
                >
                  <span>{toggle.label}</span>
                  <input
                    type="checkbox"
                    checked={draft.header[toggle.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        header: { ...prev.header, [toggle.key]: e.target.checked },
                      }))
                    }
                    className="accent-black"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: PRODUCT CARD & CATALOG THEME */}
        {subTab === 'cards' && (
          <div className="space-y-6">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Catalog &amp; Collection Cards
              </p>
              <h2 className="font-display text-lg font-semibold text-black">
                Product Card Styling
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                <label className="block text-xs font-medium text-black">Card Background</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.productCard.bg) ? draft.productCard.bg : '#FFFFFF'}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        productCard: { ...prev.productCard, bg: e.target.value.toUpperCase() },
                      }))
                    }
                    className="w-9 h-9 border border-[#D4D4D4] bg-white p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.productCard.bg}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        productCard: { ...prev.productCard, bg: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-2 text-xs font-mono uppercase bg-white border border-[#D4D4D4]"
                  />
                </div>
              </div>

              <div className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                <label className="block text-xs font-medium text-black">Card Border Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(draft.productCard.border) ? draft.productCard.border : '#EFEFEF'}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        productCard: { ...prev.productCard, border: e.target.value.toUpperCase() },
                      }))
                    }
                    className="w-9 h-9 border border-[#D4D4D4] bg-white p-0.5 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={draft.productCard.border}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        productCard: { ...prev.productCard, border: e.target.value },
                      }))
                    }
                    className="w-full px-2.5 py-2 text-xs font-mono uppercase bg-white border border-[#D4D4D4]"
                  />
                </div>
              </div>

              <label className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <span className="block text-xs font-medium text-black">Show Card Borders</span>
                  <span className="text-[11px] text-neutral-500">Hairline frame around tiles</span>
                </div>
                <input
                  type="checkbox"
                  checked={draft.productCard.showBorder}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      productCard: { ...prev.productCard, showBorder: e.target.checked },
                    }))
                  }
                  className="accent-black"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#EFEFEF]">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Image Aspect Ratio
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {(['3/4', '4/5', '1/1', '4/3'] as ProductAspectRatioOption[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, imageRatio: r },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.productCard.imageRatio === r
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Title &amp; Price Size
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, titleSize: sz, priceSize: sz },
                        }))
                      }
                      className={`py-2 text-xs uppercase font-mono border cursor-pointer ${
                        draft.productCard.titleSize === sz
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Badge Style
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['minimal', 'solid', 'outline'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, saleBadgeStyle: st },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.productCard.saleBadgeStyle === st
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Card Inner Padding
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['none', 'compact', 'comfortable'] as const).map((pad) => (
                    <button
                      key={pad}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, cardPadding: pad },
                        }))
                      }
                      className={`py-2 text-[11px] capitalize font-mono border cursor-pointer ${
                        draft.productCard.cardPadding === pad
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {pad === 'comfortable' ? 'Comfy' : pad}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Catalog Desktop Columns
                </label>
                <div className="grid grid-cols-4 gap-1">
                  {([2, 3, 4, 5] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, desktopColumns: c },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.productCard.desktopColumns === c
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Catalog Mobile Columns
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {([1, 2] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          productCard: { ...prev.productCard, mobileColumns: c },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.productCard.mobileColumns === c
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {c} Col
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Card Hover Effect
                </label>
                <select
                  value={draft.productCard.hoverAnimation}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      productCard: {
                        ...prev.productCard,
                        hoverAnimation: e.target.value as ThemeStudioConfig['productCard']['hoverAnimation'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="none">None</option>
                  <option value="lift">Subtle Lift</option>
                  <option value="shadow">Elevation Shadow</option>
                  <option value="border">Border Emphasis</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Image Hover Effect
                </label>
                <select
                  value={draft.productCard.imageHoverEffect}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      productCard: {
                        ...prev.productCard,
                        imageHoverEffect: e.target.value as ThemeStudioConfig['productCard']['imageHoverEffect'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="zoom">Smooth Zoom</option>
                  <option value="secondary">Alternate Angle Only</option>
                  <option value="none">Static</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: ANIMATION & MOTION CONTROLS */}
        {subTab === 'motion' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  GPU CSS Transitions · Respects prefers-reduced-motion
                </p>
                <h2 className="font-display text-lg font-semibold text-black">
                  Motion &amp; Animation Studio
                </h2>
              </div>

              <label className="px-4 py-2 border border-black bg-[#FAFAFA] text-xs font-medium text-black flex items-center gap-2.5 cursor-pointer">
                <span>Enable Storefront Animations</span>
                <input
                  type="checkbox"
                  checked={draft.motion.enabled}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      motion: {
                        ...prev.motion,
                        enabled: e.target.checked,
                        userDisabled: !e.target.checked,
                      },
                    }))
                  }
                  className="accent-black"
                />
              </label>
            </div>

            {/* 5 Global Motion Presets */}
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 ${
                !draft.motion.enabled ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              {ANIMATION_PRESETS.map((preset) => {
                const selected = draft.motion.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({
                        ...prev,
                        motion: {
                          ...prev.motion,
                          enabled: true,
                          userDisabled: false,
                          preset: preset.id,
                          sectionReveal:
                            preset.id === 'staggered-reveal'
                              ? 'stagger'
                              : preset.id === 'smooth-slide'
                                ? 'slide'
                                : preset.id === 'minimal-motion'
                                  ? 'none'
                                  : 'fade',
                        },
                      }));
                      setReplayNonce((n) => n + 1);
                    }}
                    className={`text-left p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      selected
                        ? 'border-black ring-1 ring-black bg-[#FAFAFA]'
                        : 'border-[#E5E5E5] bg-white hover:border-neutral-400'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-mono uppercase text-neutral-500">
                          {preset.durationLabel}
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 text-black" />}
                      </div>
                      <h3 className="mt-1.5 font-display text-sm font-semibold text-black">
                        {preset.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-neutral-500">{preset.tagline}</p>

                      <div
                        data-cs-storefront="true"
                        data-theme={draft.activePresetId}
                        data-animation={preset.id}
                        className="mt-2.5 p-2 bg-[#F5F5F5] border border-[#ECECEC] grid grid-cols-3 gap-1 overflow-hidden"
                      >
                        {[0, 1, 2].map((i) => (
                          <div
                            key={`${preset.id}-${replayNonce}-${i}`}
                            className="cs-preview-animate h-6 bg-white border border-black/10"
                            style={{ '--cs-stagger-index': i } as React.CSSProperties}
                          />
                        ))}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Granular Motion Controls */}
            <div className="pt-4 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Animation Speed
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {(['slow', 'normal', 'fast'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          motion: { ...prev.motion, speed: sp },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.motion.speed === sp
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Banner Transition
                </label>
                <div className="grid grid-cols-2 gap-1">
                  {(['fade', 'slide'] as const).map((tr) => (
                    <button
                      key={tr}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          motion: { ...prev.motion, bannerTransition: tr },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.motion.bannerTransition === tr
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4]'
                      }`}
                    >
                      {tr}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Section Reveal
                </label>
                <select
                  value={draft.motion.sectionReveal}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      motion: {
                        ...prev.motion,
                        sectionReveal: e.target.value as ThemeStudioConfig['motion']['sectionReveal'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="none">None (Instant)</option>
                  <option value="fade">Gentle Fade</option>
                  <option value="slide">Upward Slide</option>
                  <option value="stagger">Staggered Sequence</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Button Hover
                </label>
                <select
                  value={draft.motion.buttonHover}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      motion: {
                        ...prev.motion,
                        buttonHover: e.target.value as ThemeStudioConfig['motion']['buttonHover'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="darken">Subtle Contrast</option>
                  <option value="lift">Micro Lift</option>
                  <option value="fill">Fill Emphasis</option>
                  <option value="none">None</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1.5">
                  Card Hover
                </label>
                <select
                  value={draft.motion.cardHover}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      motion: {
                        ...prev.motion,
                        cardHover: e.target.value as ThemeStudioConfig['motion']['cardHover'],
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white cursor-pointer"
                >
                  <option value="subtle">Subtle</option>
                  <option value="lift">Lift</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PERSISTENT LIVE RESPONSIVE STOREFRONT PREVIEW CANVAS */}
      <section className="bg-white border border-[#E5E5E5] overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#E5E5E5] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Live Interactive Storefront Preview · Unsaved Sandbox
            </p>
            <h2 className="mt-0.5 font-display text-sm font-semibold text-black">
              {draftThemeMeta.name} &middot; {draft.typography.headingFont} / {draft.typography.bodyFont}{' '}
              &middot; {draft.motion.enabled ? draftAnimMeta.name : 'Motion Off'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border border-[#DCDCDC] bg-white">
              {(
                [
                  { id: 'desktop', label: 'Desktop', icon: Monitor },
                  { id: 'tablet', label: 'Tablet', icon: Tablet },
                  { id: 'mobile', label: 'Mobile', icon: Smartphone },
                ] as const
              ).map((vp) => {
                const Icon = vp.icon;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => setPreviewViewport(vp.id)}
                    className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                      previewViewport === vp.id
                        ? 'bg-black text-white'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{vp.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setReplayNonce((n) => n + 1)}
              className="px-3 py-1.5 border border-black/25 bg-white text-black text-xs font-medium hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>Replay Motion</span>
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 bg-[#EFEFEF] flex justify-center">
          <div
            data-cs-storefront="true"
            data-theme={draft.activePresetId}
            data-animation={draftAnimId}
            data-cs-custom-tokens={previewCustomTokens ? 'true' : 'false'}
            data-btn-hover={draft.motion.buttonHover}
            data-card-hover={draft.motion.cardHover}
            data-motion-enabled={draft.motion.enabled ? 'true' : 'false'}
            style={previewCssVars}
            className={`w-full border border-black/15 shadow-sm overflow-hidden transition-all duration-300 ${
              previewViewport === 'mobile'
                ? 'max-w-[390px]'
                : previewViewport === 'tablet'
                  ? 'max-w-[768px]'
                  : 'max-w-full'
            }`}
          >
            {/* Preview Header reflecting Header Customizer */}
            <header
              style={{
                backgroundColor: draft.header.bg,
                color: draft.header.text,
                borderBottom: draft.header.showBorder
                  ? `1px solid ${draft.header.border}`
                  : 'none',
                height: `${draft.layout.headerHeight}px`,
              }}
              className={`px-4 sm:px-6 flex items-center justify-between gap-4`}
            >
              <div className="flex items-center gap-4">
                {draft.header.logoPosition === 'left' && (
                  <BrandLogo
                    logoDataUrl={brandSettings.logoDataUrl}
                    variant={previewDarkHeader ? 'light' : 'dark'}
                    size="sm"
                  />
                )}
                {previewViewport !== 'mobile' && (
                  <nav
                    className={`flex items-center text-xs font-medium ${
                      draft.header.navSpacing === 'compact'
                        ? 'gap-3'
                        : draft.header.navSpacing === 'relaxed'
                          ? 'gap-7'
                          : 'gap-5'
                    }`}
                    style={{ fontFamily: getFontStack(draft.typography.navFont) }}
                  >
                    <span>Collections</span>
                    <span className="opacity-70">Bulk Orders</span>
                    <span className="opacity-70">About</span>
                  </nav>
                )}
              </div>

              {draft.header.logoPosition === 'center' && (
                <BrandLogo
                  logoDataUrl={brandSettings.logoDataUrl}
                  variant={previewDarkHeader ? 'light' : 'dark'}
                  size="sm"
                />
              )}

              <div className="flex items-center gap-3">
                {draft.header.showSearch && <Search className="w-4 h-4" />}
                {draft.header.showWishlist && previewViewport !== 'mobile' && (
                  <Heart className="w-4 h-4" />
                )}
                {draft.header.showCart && <ShoppingBag className="w-4 h-4" />}
                {draft.header.showAccount && <User className="w-4 h-4" />}
              </div>
            </header>

            <main
              key={`${draft.activePresetId}-${draftAnimId}-${replayNonce}`}
              className="cs-page-transition"
              style={{
                backgroundColor: draft.colors.background,
                color: draft.colors.body,
                fontFamily: getFontStack(draft.typography.bodyFont),
              }}
            >
              {/* Preview Hero using Real Active Banner */}
              <section
                className="relative px-5 sm:px-8 py-8 sm:py-11 overflow-hidden"
                style={{
                  backgroundColor: draft.colors.primary,
                  color: '#FFFFFF',
                }}
              >
                {activeBanner?.imageUrl && (
                  <img
                    src={activeBanner.imageUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                )}
                <div className="relative z-10 max-w-xl cs-preview-animate">
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] opacity-80">
                    {activeBanner?.kicker || 'CHOUDHARY & SONS · DIRECT MANUFACTURER'}
                  </p>
                  <h3
                    className="mt-2 leading-tight"
                    style={{
                      fontFamily: getFontStack(draft.typography.headingFont),
                      fontWeight: Number(draft.typography.headingWeight),
                      fontSize: `${Math.min(
                        previewViewport === 'mobile' ? 28 : 42,
                        Math.round(draft.typography.sizes.heroHeadline * 0.72)
                      )}px`,
                    }}
                  >
                    {activeBanner?.headline || 'Uniforms That Define Your Identity.'}
                  </h3>
                  <p className="mt-2.5 text-xs sm:text-sm opacity-85 leading-relaxed line-clamp-2">
                    {activeBanner?.subheadline ||
                      'Precision-tailored corporate suiting, industrial workwear, and hospitality ensembles.'}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <span
                      className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.12em] inline-block"
                      style={{
                        backgroundColor: draft.colors.buttonBg === draft.colors.primary ? '#FFFFFF' : draft.colors.buttonBg,
                        color: draft.colors.buttonBg === draft.colors.primary ? draft.colors.primary : draft.colors.buttonText,
                        borderRadius: `${draft.layout.buttonRadius}px`,
                        fontFamily: getFontStack(draft.typography.buttonFont),
                      }}
                    >
                      Explore Collection
                    </span>
                    <span
                      className="px-5 py-2.5 border border-white/40 text-white text-[11px] font-semibold uppercase tracking-[0.12em] inline-block"
                      style={{
                        borderRadius: `${draft.layout.buttonRadius}px`,
                        fontFamily: getFontStack(draft.typography.buttonFont),
                      }}
                    >
                      Request Bulk Quote
                    </span>
                  </div>
                </div>
              </section>

              {/* Preview Real Product Cards Grid */}
              <section
                style={{
                  backgroundColor: draft.colors.background,
                  borderBottom: `1px solid ${draft.colors.border}`,
                  paddingTop: `${Math.round(draft.layout.sectionSpacing * 0.55)}px`,
                  paddingBottom: `${Math.round(draft.layout.sectionSpacing * 0.55)}px`,
                }}
                className="px-5 sm:px-8"
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p
                      className="text-[10px] font-mono uppercase tracking-[0.14em]"
                      style={{ color: draft.colors.muted }}
                    >
                      Featured Collection
                    </p>
                    <h4
                      className="mt-0.5"
                      style={{
                        fontFamily: getFontStack(draft.typography.headingFont),
                        fontWeight: Number(draft.typography.headingWeight),
                        color: draft.colors.heading,
                        fontSize: `${Math.round(draft.typography.sizes.sectionHeading * 0.65)}px`,
                      }}
                    >
                      Core Manufacturing Silhouettes
                    </h4>
                  </div>
                </div>

                <div
                  className="grid"
                  style={{
                    gap: `${Math.round(draft.layout.gridGap * 0.75)}px`,
                    gridTemplateColumns:
                      previewViewport === 'mobile'
                        ? `repeat(${draft.productCard.mobileColumns}, minmax(0, 1fr))`
                        : previewViewport === 'tablet'
                          ? `repeat(${Math.min(draft.productCard.desktopColumns, 3)}, minmax(0, 1fr))`
                          : `repeat(${Math.min(draft.productCard.desktopColumns, 4)}, minmax(0, 1fr))`,
                  }}
                >
                  {previewProducts
                    .slice(0, previewViewport === 'mobile' ? 2 : Math.min(draft.productCard.desktopColumns, 4))
                    .map((prod, idx) => (
                      <article
                        key={prod.id}
                        style={{
                          '--cs-stagger-index': idx,
                          backgroundColor: draft.productCard.bg,
                          border: draft.productCard.showBorder
                            ? `1px solid ${draft.productCard.border}`
                            : 'none',
                          borderRadius: `${draft.layout.cardRadius}px`,
                          padding:
                            draft.productCard.cardPadding === 'comfortable'
                              ? '12px'
                              : draft.productCard.cardPadding === 'compact'
                                ? '8px'
                                : '0px',
                        } as React.CSSProperties}
                        className="cs-product-card cs-preview-animate flex flex-col overflow-hidden"
                      >
                        <div
                          className={`relative w-full overflow-hidden ${
                            draft.productCard.imageRatio === '1/1'
                              ? 'aspect-square'
                              : draft.productCard.imageRatio === '4/3'
                                ? 'aspect-[4/3]'
                                : draft.productCard.imageRatio === '4/5'
                                  ? 'aspect-[4/5]'
                                  : 'aspect-[3/4]'
                          }`}
                          style={{ backgroundColor: draft.colors.surface }}
                        >
                          <GarmentVisual
                            silhouette={prod.silhouette}
                            colorHex={prod.colors?.[0]?.hex}
                            imageUrl={prod.images?.[0] || prod.imageUrl}
                            alt={prod.name}
                          />
                        </div>
                        <div className="pt-2.5 px-1 pb-1">
                          <p
                            className="text-[9px] font-mono uppercase truncate"
                            style={{ color: draft.colors.muted }}
                          >
                            {prod.categoryName}
                          </p>
                          <p
                            className="mt-0.5 font-medium truncate"
                            style={{
                              fontFamily: getFontStack(draft.typography.headingFont),
                              color: draft.colors.heading,
                              fontSize: `${draft.typography.sizes.productTitle}px`,
                            }}
                          >
                            {prod.name}
                          </p>
                          <p
                            className="mt-1 font-mono font-semibold tabular-nums"
                            style={{
                              color: draft.colors.heading,
                              fontSize: `${draft.typography.sizes.productPrice}px`,
                            }}
                          >
                            {formatINR(prod.price, brandSettings.currencySymbol)}
                          </p>
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            </main>
          </div>
        </div>
      </section>

      {/* SAVE CUSTOM THEME MODAL */}
      {customModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="font-display text-base font-semibold text-black">
                Save as Custom Theme
              </h3>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-black mb-1.5">Theme Name</label>
              <input
                type="text"
                value={customThemeName}
                onChange={(e) => setCustomThemeName(e.target.value)}
                placeholder="e.g., Festive Sandstone, Monsoon Navy"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-medium text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!customThemeName.trim() || savingAppearance}
                onClick={() => void handleSaveAsCustomTheme()}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] disabled:opacity-50 cursor-pointer"
              >
                Save Theme
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION DIALOG FOR APPLY / RESET / RESTORE */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="font-display text-base font-semibold text-black">
                {confirmModal === 'apply'
                  ? 'Publish Theme to Live Storefront?'
                  : confirmModal === 'restore'
                    ? 'Restore Previous Storefront Theme?'
                    : 'Reset Entire Theme to Default?'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              {confirmModal === 'apply'
                ? `This will publish "${draftThemeMeta.name}" with "${draftAnimMeta.name}" and all customized colors, typography, layout, header, and product card tokens to all storefront visitors. Your current live theme will be saved for one-click restore.`
                : confirmModal === 'restore'
                  ? 'This will immediately roll back the live storefront to the theme snapshot that was active before your last publish.'
                  : 'This will restore CHOUDHARY & SONS to its signature Elite Black theme and Minimal Motion preset. Your saved custom themes will remain in your library.'}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-medium text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAppearance}
                onClick={() => {
                  if (confirmModal === 'apply') void handleConfirmApply();
                  else if (confirmModal === 'restore') void handleConfirmRestore();
                  else void handleConfirmReset();
                }}
                className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
              >
                {confirmModal === 'apply'
                  ? 'Confirm & Publish'
                  : confirmModal === 'restore'
                    ? 'Confirm Restore'
                    : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
