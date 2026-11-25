import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  ANIMATION_PRESETS,
  DEFAULT_ANIMATION_PRESET,
  DEFAULT_THEME_PRESET,
  getAnimationPresetById,
  getThemePresetById,
  THEME_PRESETS,
} from '../../config/themeAndAnimation';
import { useThemeAnimation } from '../../context/ThemeAnimationContext';
import { formatINR, INITIAL_PRODUCTS } from '../../data/mockData';
import { AnimationPresetId, BrandSettings, Product, ThemePresetId } from '../../types';
import { BrandLogo } from '../BrandLogo';
import { GarmentVisual } from '../GarmentVisual';

interface ThemeAnimationStudioPanelProps {
  brandSettings: BrandSettings;
  products: Product[];
  onPreviewLiveStorefront: () => void;
  onNotify: (message: string) => void;
}

export const ThemeAnimationStudioPanel: React.FC<ThemeAnimationStudioPanelProps> = ({
  brandSettings,
  products,
  onPreviewLiveStorefront,
  onNotify,
}) => {
  const {
    savedTheme,
    savedAnimation,
    isPreviewing,
    previewTheme,
    previewAnimation,
    savingAppearance,
    startPreview,
    clearPreview,
    applyAndSave,
    resetToDefault,
  } = useThemeAnimation();

  const [draftTheme, setDraftTheme] = useState<ThemePresetId>(previewTheme ?? savedTheme);
  const [draftAnimation, setDraftAnimation] = useState<AnimationPresetId>(
    previewAnimation ?? savedAnimation
  );
  const [replayNonce, setReplayNonce] = useState(0);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Keep draft synced if saved values update externally when not actively editing
  useEffect(() => {
    if (!isPreviewing) {
      setDraftTheme(savedTheme);
      setDraftAnimation(savedAnimation);
    }
  }, [savedTheme, savedAnimation, isPreviewing]);

  const activeThemeMeta = getThemePresetById(savedTheme);
  const activeAnimMeta = getAnimationPresetById(savedAnimation);
  const draftThemeMeta = getThemePresetById(draftTheme);
  const draftAnimMeta = getAnimationPresetById(draftAnimation);

  const hasUnsavedChanges =
    draftTheme !== savedTheme || draftAnimation !== savedAnimation;
  const isAlreadyDefault =
    savedTheme === DEFAULT_THEME_PRESET &&
    savedAnimation === DEFAULT_ANIMATION_PRESET &&
    draftTheme === DEFAULT_THEME_PRESET &&
    draftAnimation === DEFAULT_ANIMATION_PRESET;

  const previewProducts = (products.length > 0 ? products : INITIAL_PRODUCTS).slice(0, 3);

  const handleSelectTheme = (themeId: ThemePresetId) => {
    setDraftTheme(themeId);
    setSaveMessage(null);
    setErrorMessage(null);
  };

  const handleSelectAnimation = (animId: AnimationPresetId) => {
    setDraftAnimation(animId);
    setReplayNonce((n) => n + 1);
    setSaveMessage(null);
    setErrorMessage(null);
  };

  const handlePreviewStorefront = () => {
    setErrorMessage(null);
    startPreview(draftTheme, draftAnimation);
    onNotify(
      `Preview mode active: ${draftThemeMeta.name} + ${draftAnimMeta.name} (not yet applied to visitors).`
    );
    onPreviewLiveStorefront();
  };

  const handleApplyOrSave = async (actionLabel: 'applied' | 'saved') => {
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await applyAndSave(draftTheme, draftAnimation);
      const msg =
        actionLabel === 'applied'
          ? `Live storefront updated to "${draftThemeMeta.name}" with "${draftAnimMeta.name}" animation.`
          : `Theme & Animation settings saved (${draftThemeMeta.name} · ${draftAnimMeta.name}).`;
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to save theme settings. Verify your admin session and try again.';
      setErrorMessage(msg);
    }
  };

  const handleResetDefault = async () => {
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      await resetToDefault();
      setDraftTheme(DEFAULT_THEME_PRESET);
      setDraftAnimation(DEFAULT_ANIMATION_PRESET);
      setReplayNonce((n) => n + 1);
      const msg =
        'Storefront reset to default appearance (Elite Black · Minimal Motion).';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not reset appearance settings. Please try again.';
      setErrorMessage(msg);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Studio Header & Active Status Bar */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Global Storefront Customization</span>
            </div>
            <h1 className="mt-1.5 font-display text-xl sm:text-2xl font-semibold text-black">
              Theme &amp; Animation Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Select a global visual theme and motion preset for CHOUDHARY &amp; SONS. Preview
              changes safely below or on the live storefront before publishing to all visitors.
            </p>
          </div>

          {/* Currently Active Live Summary */}
          <div className="bg-[#FAFAFA] border border-[#E5E5E5] px-4 py-3 flex flex-wrap items-center gap-4 shrink-0">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Active Live Theme
              </p>
              <p className="mt-0.5 text-xs font-semibold text-black flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 border border-black/20"
                  style={{ backgroundColor: activeThemeMeta.swatches[0] }}
                />
                <span>{activeThemeMeta.name}</span>
              </p>
            </div>
            <div className="w-px h-7 bg-[#E5E5E5] hidden sm:block" />
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Active Animation
              </p>
              <p className="mt-0.5 text-xs font-semibold text-black flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-neutral-500" />
                <span>{activeAnimMeta.name}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls Bar */}
        <div className="pt-4 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePreviewStorefront}
              className="px-4 py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F5F5F5] transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview on Website</span>
            </button>

            <button
              type="button"
              disabled={savingAppearance}
              onClick={() => void handleApplyOrSave('applied')}
              className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingAppearance ? 'Applying...' : 'Apply to Website'}</span>
            </button>

            <button
              type="button"
              disabled={savingAppearance}
              onClick={() => void handleApplyOrSave('saved')}
              className="px-4 py-2.5 border border-[#D4D4D4] bg-white text-black text-xs font-semibold uppercase tracking-[0.1em] hover:border-black disabled:opacity-50 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Settings</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPreviewing && (
              <button
                type="button"
                onClick={() => {
                  clearPreview();
                  setDraftTheme(savedTheme);
                  setDraftAnimation(savedAnimation);
                  onNotify('Exited unsaved preview mode.');
                }}
                className="px-3.5 py-2 text-xs font-medium text-neutral-600 hover:text-black border border-[#E5E5E5] cursor-pointer"
              >
                Discard Preview
              </button>
            )}
            <button
              type="button"
              disabled={savingAppearance || isAlreadyDefault}
              onClick={() => void handleResetDefault()}
              className="px-4 py-2.5 border border-[#DCDCDC] text-neutral-700 text-xs font-medium hover:border-black hover:text-black disabled:opacity-40 transition-colors inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Default</span>
            </button>
          </div>
        </div>

        {/* Status Feedback */}
        {hasUnsavedChanges && !saveMessage && (
          <div className="px-4 py-2.5 bg-[#FAFAFA] border border-black/15 text-xs text-neutral-700 flex flex-wrap items-center justify-between gap-2">
            <span>
              Draft selection: <strong className="text-black">{draftThemeMeta.name}</strong> +{' '}
              <strong className="text-black">{draftAnimMeta.name}</strong> — Previewing locally.
              Click <strong>Apply to Website</strong> or <strong>Save Settings</strong> to publish
              for all visitors.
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

      {/* SECTION A: GLOBAL THEME SELECTOR */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Section 01 · Visual Identity
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-black">
              Global Website Theme Selector
            </h2>
          </div>
          <p className="text-xs text-neutral-500">
            Applies consistently across Homepage, Catalog, Product Details, Cart, Account, and B2B
            Enquiry pages.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {THEME_PRESETS.map((theme) => {
            const isSelected = draftTheme === theme.id;
            const isLive = savedTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => handleSelectTheme(theme.id)}
                aria-pressed={isSelected}
                className={`text-left bg-white border transition-all flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? 'border-black ring-1 ring-black shadow-sm'
                    : 'border-[#E5E5E5] hover:border-neutral-400'
                }`}
              >
                {/* Miniature Visual Theme Preview */}
                <div className="p-3 border-b border-[#EFEFEF] bg-[#F8F8F8]">
                  <div
                    className="border overflow-hidden"
                    style={{
                      backgroundColor: theme.tokens.pageBg,
                      borderColor: theme.tokens.border,
                    }}
                  >
                    {/* Mini Header */}
                    <div
                      className="px-2.5 py-1.5 flex items-center justify-between border-b"
                      style={{
                        backgroundColor: theme.tokens.navBg,
                        borderColor: theme.tokens.navBorder,
                        color: theme.tokens.navText,
                      }}
                    >
                      <span className="text-[7px] font-display font-semibold tracking-[0.18em] uppercase">
                        CHOUDHARY &amp; SONS
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-3 h-1 opacity-40"
                          style={{ backgroundColor: theme.tokens.navText }}
                        />
                        <span
                          className="w-1.5 h-1.5"
                          style={{ backgroundColor: theme.tokens.accent }}
                        />
                      </div>
                    </div>

                    {/* Mini Hero */}
                    <div
                      className="px-2.5 py-2.5"
                      style={{
                        backgroundColor: theme.tokens.heroBg,
                        color: theme.tokens.heroText,
                      }}
                    >
                      <div
                        className="w-10 h-1 mb-1.5 opacity-80"
                        style={{ backgroundColor: theme.tokens.accent === theme.tokens.heroBg ? theme.tokens.heroText : theme.tokens.accent }}
                      />
                      <div
                        className="w-24 h-2 mb-2"
                        style={{ backgroundColor: theme.tokens.heroText }}
                      />
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block px-2 py-0.5 text-[6px] font-mono uppercase font-semibold"
                          style={{
                            backgroundColor:
                              theme.id === 'luxury-gold'
                                ? theme.tokens.accent
                                : theme.id === 'pure-white'
                                  ? theme.tokens.buttonBg
                                  : '#FFFFFF',
                            color:
                              theme.id === 'pure-white'
                                ? '#FFFFFF'
                                : theme.id === 'luxury-gold'
                                  ? '#0D0C0A'
                                  : theme.tokens.heroBg,
                          }}
                        >
                          Shop
                        </span>
                        <span
                          className="inline-block px-2 py-0.5 text-[6px] font-mono uppercase border"
                          style={{
                            borderColor: theme.tokens.heroMuted,
                            color: theme.tokens.heroText,
                          }}
                        >
                          Bulk
                        </span>
                      </div>
                    </div>

                    {/* Mini Card Row */}
                    <div
                      className="p-2 grid grid-cols-3 gap-1.5"
                      style={{ backgroundColor: theme.tokens.pageBg }}
                    >
                      {[0, 1, 2].map((idx) => (
                        <div
                          key={idx}
                          className="p-1 border"
                          style={{
                            backgroundColor: theme.tokens.cardBg,
                            borderColor: theme.tokens.cardBorder,
                          }}
                        >
                          <div
                            className="h-6 w-full mb-1"
                            style={{ backgroundColor: theme.tokens.surfaceSubtle }}
                          />
                          <div
                            className="h-1 w-3/4 mb-0.5"
                            style={{ backgroundColor: theme.tokens.primaryText }}
                          />
                          <div
                            className="h-1 w-1/2 opacity-60"
                            style={{ backgroundColor: theme.tokens.secondaryText }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Theme Metadata & Swatches */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-black">
                        {theme.name}
                      </h3>
                      <div className="flex items-center gap-1.5">
                        {isLive && (
                          <span className="text-[10px] font-mono uppercase tracking-[0.08em] px-1.5 py-0.5 bg-black text-white">
                            Live
                          </span>
                        )}
                        {isSelected && !isLive && (
                          <span className="text-[10px] font-mono uppercase tracking-[0.08em] px-1.5 py-0.5 border border-black text-black">
                            Selected
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-0.5 text-[11px] font-mono text-neutral-500">
                      {theme.tagline}
                    </p>
                    <p className="mt-2 text-xs text-neutral-600 leading-relaxed">
                      {theme.description}
                    </p>
                  </div>

                  {/* Swatch Strip */}
                  <div className="pt-3 border-t border-[#EFEFEF] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {theme.swatches.map((hex, i) => (
                        <span
                          key={`${theme.id}-${i}`}
                          title={hex}
                          className="w-4 h-4 border border-black/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                      {theme.badge}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION B: FIVE GLOBAL ANIMATION PRESETS */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Section 02 · Motion System
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-black">
              Global Animation Presets
            </h2>
          </div>
          <p className="text-xs text-neutral-500">
            Lightweight GPU CSS transitions respecting prefers-reduced-motion.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {ANIMATION_PRESETS.map((preset) => {
            const isSelected = draftAnimation === preset.id;
            const isLive = savedAnimation === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectAnimation(preset.id)}
                aria-pressed={isSelected}
                className={`text-left bg-white border p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-black ring-1 ring-black shadow-sm'
                    : 'border-[#E5E5E5] hover:border-neutral-400'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                      {preset.durationLabel}
                    </span>
                    {isLive ? (
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 bg-black text-white">
                        Live
                      </span>
                    ) : isSelected ? (
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 border border-black text-black">
                        Selected
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-2 font-display text-sm font-semibold text-black">
                    {preset.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-neutral-500">{preset.tagline}</p>

                  {/* Mini Animated Visual Indicator */}
                  <div
                    data-cs-storefront="true"
                    data-theme={draftTheme}
                    data-animation={preset.id}
                    className="mt-3 p-2.5 bg-[#F8F8F8] border border-[#ECECEC] grid grid-cols-3 gap-1.5 overflow-hidden"
                  >
                    {[0, 1, 2].map((boxIdx) => (
                      <div
                        key={`${preset.id}-${replayNonce}-${boxIdx}`}
                        className="cs-preview-animate h-7 bg-white border border-black/10 flex flex-col justify-end p-1"
                        style={
                          {
                            '--cs-stagger-index': boxIdx,
                          } as React.CSSProperties
                        }
                      >
                        <div className="h-1 w-full bg-black/75" />
                      </div>
                    ))}
                  </div>

                  <p className="mt-3 text-xs text-neutral-600 leading-relaxed">
                    {preset.description}
                  </p>
                </div>

                <ul className="pt-2.5 border-t border-[#EFEFEF] space-y-1 text-[11px] text-neutral-600">
                  {preset.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-1.5">
                      <span className="w-1 h-1 bg-black shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION C: INTERACTIVE LIVE STOREFRONT PREVIEW AREA */}
      <section className="bg-white border border-[#E5E5E5] overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-[#E5E5E5] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Live Interactive Preview · Unsaved Sandbox
            </p>
            <h2 className="mt-0.5 font-display text-base font-semibold text-black">
              {draftThemeMeta.name} &middot; {draftAnimMeta.name}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex border border-[#DCDCDC] bg-white">
              <button
                type="button"
                onClick={() => setPreviewViewport('desktop')}
                className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  previewViewport === 'desktop'
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewViewport('mobile')}
                className={`px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  previewViewport === 'mobile'
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-black'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setReplayNonce((n) => n + 1)}
              className="px-3 py-1.5 border border-black/25 bg-white text-black text-xs font-medium hover:border-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>Replay Animation</span>
            </button>
          </div>
        </div>

        {/* Scoped Storefront Preview Canvas using the exact same global CSS rules */}
        <div className="p-4 sm:p-6 bg-[#EFEFEF] flex justify-center">
          <div
            data-cs-storefront="true"
            data-theme={draftTheme}
            data-animation={draftAnimation}
            className={`w-full border border-black/15 shadow-sm overflow-hidden transition-all duration-300 bg-white text-black ${
              previewViewport === 'mobile' ? 'max-w-[390px]' : 'max-w-full'
            }`}
          >
            {/* Simulated Storefront Header */}
            <header className="border-b border-[#E5E5E5] bg-white px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
              <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="sm" />
              {previewViewport === 'desktop' && (
                <nav className="hidden md:flex items-center gap-5 text-xs font-medium">
                  <button
                    type="button"
                    data-active="true"
                    className="nav-link-underline text-black"
                  >
                    Home
                  </button>
                  <button type="button" className="nav-link-underline text-neutral-600">
                    Products
                  </button>
                  <button type="button" className="nav-link-underline text-neutral-600">
                    Categories
                  </button>
                  <button type="button" className="nav-link-underline text-neutral-600">
                    Bulk Orders
                  </button>
                </nav>
              )}
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-black text-white text-[10px] font-mono">
                  Bag (2)
                </span>
              </div>
            </header>

            <main key={`${draftTheme}-${draftAnimation}-${replayNonce}`} className="cs-page-transition">
              {/* Simulated Storefront Hero */}
              <section className="bg-black text-white border-b border-white/10 bg-atelier-grid-dark px-5 sm:px-8 py-8 sm:py-10">
                <div className="max-w-xl cs-preview-animate">
                  <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-400">
                    CHOUDHARY &amp; SONS · Preview
                  </p>
                  <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold leading-tight text-white">
                    Tailored Precision. Built for Work.
                  </h3>
                  <p className="mt-2.5 text-xs sm:text-sm text-neutral-300 leading-relaxed">
                    Architectural uniforms crafted for corporate, industrial, hospitality, and
                    healthcare teams.
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      className="px-5 py-2.5 bg-white text-black text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Explore Collection
                    </button>
                    <button
                      type="button"
                      className="px-5 py-2.5 border border-white/35 text-white text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Request Bulk Quote
                    </button>
                  </div>
                </div>
              </section>

              {/* Simulated Real Product Cards Row */}
              <section className="bg-white px-5 sm:px-8 py-7 border-b border-[#E5E5E5]">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                      Featured Collection
                    </p>
                    <h4 className="font-display text-base font-semibold text-black">
                      Core Manufacturing Silhouettes
                    </h4>
                  </div>
                  <span className="text-[10px] font-mono text-neutral-500">
                    Hover cards to test motion
                  </span>
                </div>

                <div
                  className={`grid gap-4 ${
                    previewViewport === 'mobile'
                      ? 'grid-cols-1'
                      : 'grid-cols-1 sm:grid-cols-3'
                  }`}
                >
                  {previewProducts.map((prod, idx) => (
                    <article
                      key={prod.id}
                      style={{ '--cs-stagger-index': idx } as React.CSSProperties}
                      className="cs-product-card cs-preview-animate group flex flex-col bg-white border border-[#EFEFEF] p-3"
                    >
                      <div className="relative aspect-[4/3] w-full bg-[#F8F8F8] overflow-hidden border border-[#EFEFEF]">
                        <div className="cs-product-media w-full h-full">
                          <GarmentVisual
                            silhouette={prod.silhouette}
                            colorHex={prod.colors?.[0]?.hex}
                            accentHex={prod.colors?.[0]?.accentHex}
                            imageUrl={prod.images?.[0] || prod.imageUrl}
                            alt={prod.name}
                          />
                        </div>
                      </div>
                      <div className="pt-3 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.1em] text-neutral-500">
                            {prod.categoryName}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-black line-clamp-1">
                            {prod.name}
                          </p>
                          <p className="mt-1 text-xs font-mono font-semibold text-black">
                            {formatINR(prod.price, brandSettings.currencySymbol)}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="mt-3 w-full py-2 bg-black text-white text-[10px] font-semibold uppercase tracking-[0.12em] cursor-pointer"
                        >
                          Add to Bag
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Simulated Form Control Row */}
              <section className="bg-[#F8F8F8] px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="text"
                  readOnly
                  value="Sample input — Organisation / Bulk Quantity"
                  aria-label="Preview input field"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#D4D4D4] text-black focus:outline-none"
                />
                <button
                  type="button"
                  className="px-5 py-2 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer"
                >
                  Submit Enquiry
                </button>
              </section>
            </main>
          </div>
        </div>
      </section>
    </div>
  );
};
