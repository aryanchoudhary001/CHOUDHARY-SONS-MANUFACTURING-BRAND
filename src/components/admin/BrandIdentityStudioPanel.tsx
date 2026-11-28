import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  Play,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { CsMonogram } from '../CsMonogram';
import { StorefrontSplashLoader } from '../BrandLoader';
import {
  DEFAULT_LOADING_QUOTES,
  LOADING_INDICATOR_STYLES,
  MONOGRAM_ANIMATION_STYLES,
  OFFICIAL_MONOGRAM_DARK_URL,
  OFFICIAL_MONOGRAM_LIGHT_URL,
  normalizeBrandIdentityConfig,
} from '../../config/brandIdentity';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import { saveBrandIdentityConfigToFirestore } from '../../lib/firestoreService';
import {
  BrandIdentityConfig,
  BrandSettings,
  LoadingIndicatorStyle,
  LoadingQuoteItem,
  MonogramAnimationStyle,
} from '../../types';

interface BrandIdentityStudioPanelProps {
  brandSettings: BrandSettings;
  onNotify: (msg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

export const BrandIdentityStudioPanel: React.FC<BrandIdentityStudioPanelProps> = ({
  brandSettings,
  onNotify,
  onDirtyChange,
}) => {
  const [draft, setDraft] = useState<BrandIdentityConfig>(() =>
    normalizeBrandIdentityConfig(brandSettings.brandIdentity)
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(brandSettings.logoDataUrl);
  const [logoPublicId, setLogoPublicId] = useState<string | null>(
    brandSettings.logoPublicId || null
  );
  const [brandTagline, setBrandTagline] = useState(brandSettings.brandTagline);
  const [footerNote, setFooterNote] = useState(brandSettings.footerNote || '');

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [fullscreenTestOpen, setFullscreenTestOpen] = useState(false);

  const [newQuoteText, setNewQuoteText] = useState('');

  useEffect(() => {
    if (!dirty) {
      setDraft(normalizeBrandIdentityConfig(brandSettings.brandIdentity));
      setLogoUrl(brandSettings.logoDataUrl);
      setLogoPublicId(brandSettings.logoPublicId || null);
      setBrandTagline(brandSettings.brandTagline);
      setFooterNote(brandSettings.footerNote || '');
    }
  }, [brandSettings, dirty]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const updateDraft = (patch: Partial<BrandIdentityConfig>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleUploadAsset = async (
    target: 'monogramDark' | 'monogramLight' | 'fullLogo',
    file?: File
  ) => {
    if (!file) return;
    setUploadingKey(target);
    try {
      const asset = await uploadImageToCloudinary('branding', file);
      if (target === 'monogramDark') {
        if (draft.monogramDarkPublicId && draft.monogramDarkPublicId !== asset.publicId) {
          try {
            await deleteImageFromCloudinary(draft.monogramDarkPublicId);
          } catch {
            // non-fatal cleanup
          }
        }
        updateDraft({ monogramDarkUrl: asset.url, monogramDarkPublicId: asset.publicId });
        onNotify('Dark monogram uploaded. Click "Save Brand Identity & Loader" to publish live.');
      } else if (target === 'monogramLight') {
        if (draft.monogramLightPublicId && draft.monogramLightPublicId !== asset.publicId) {
          try {
            await deleteImageFromCloudinary(draft.monogramLightPublicId);
          } catch {
            // non-fatal cleanup
          }
        }
        updateDraft({ monogramLightUrl: asset.url, monogramLightPublicId: asset.publicId });
        onNotify('Light monogram uploaded. Click "Save Brand Identity & Loader" to publish live.');
      } else {
        if (logoPublicId && logoPublicId !== asset.publicId) {
          try {
            await deleteImageFromCloudinary(logoPublicId);
          } catch {
            // non-fatal cleanup
          }
        }
        setLogoUrl(asset.url);
        setLogoPublicId(asset.publicId);
        setDirty(true);
        onNotify('Full wordmark/logo uploaded. Click "Save Brand Identity & Loader" to publish live.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cloudinary upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await saveBrandIdentityConfigToFirestore(draft, {
        logoUrl,
        logoPublicId,
        brandTagline,
        footerNote,
      });
      setDirty(false);
      onNotify('Official CS Monogram, Loading Experience, and Brand Copy saved to Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save brand identity settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddQuote = () => {
    const clean = newQuoteText.trim();
    if (!clean) return;
    const item: LoadingQuoteItem = {
      id: `quote-${Date.now().toString(36)}`,
      text: clean.slice(0, 220),
      enabled: true,
      sortOrder: draft.quotes.length + 1,
    };
    updateDraft({ quotes: [...draft.quotes, item] });
    setNewQuoteText('');
  };

  const handleMoveQuote = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.quotes.length) return;
    const next = [...draft.quotes];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateDraft({
      quotes: next.map((q, idx) => ({ ...q, sortOrder: idx + 1 })),
    });
  };

  const handleRestoreDefaultQuotes = () => {
    updateDraft({
      quotes: DEFAULT_LOADING_QUOTES.map((q) => ({ ...q })),
    });
    onNotify('Restored 32 curated CHOUDHARY & SONS loading quotes.');
  };

  const previewSurfaceBg =
    draft.loadingBgMode === 'white'
      ? '#FFFFFF'
      : draft.loadingBgMode === 'dark'
        ? '#0A0A0A'
        : draft.loadingBgMode === 'custom'
          ? draft.loadingCustomBg
          : '#FCFBF9';

  const previewIsDark = draft.loadingBgMode === 'dark' || draft.loadingMonogramVariant === 'light';
  const enabledQuotesCount = draft.quotes.filter((q) => q.enabled && q.text.trim()).length;
  const activeSampleQuote =
    draft.quotes.find((q) => q.enabled && q.text.trim())?.text ||
    DEFAULT_LOADING_QUOTES[0].text;

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Header & Global Save Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-black">
            Brand Identity, Official CS Monogram &amp; Loader
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Manage your interlocking CS monogram, storefront placements, entrance loading experience, favicons, and fashion quotation collection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {dirty && (
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900">
              Unsaved Changes
            </span>
          )}
          <button
            type="button"
            onClick={() => setFullscreenTestOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#D4D4D4] bg-white text-xs font-semibold uppercase tracking-[0.12em] hover:border-black cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Test Full-Screen Loader</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Brand Identity & Loader'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: OFFICIAL CS MONOGRAM ASSETS */}
      <div className="bg-white border border-[#E5E5E5] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-black">
              1. Official CS Monogram Assets
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Exact interlocking CS brand symbol preserved at native proportions (never stretched or redrawn).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500">
              Accent Tone
            </label>
            <input
              type="color"
              value={draft.accentColor}
              onChange={(e) => updateDraft({ accentColor: e.target.value })}
              className="w-8 h-8 border border-[#D4D4D4] cursor-pointer bg-white"
              aria-label="Monogram accent color"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Dark Monogram (for White/Light surfaces) */}
          <div className="border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                Primary Monogram (Light Surfaces)
              </span>
              {draft.monogramDarkUrl !== OFFICIAL_MONOGRAM_DARK_URL && (
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      monogramDarkUrl: OFFICIAL_MONOGRAM_DARK_URL,
                      monogramDarkPublicId: '',
                    })
                  }
                  className="text-[11px] text-neutral-600 hover:text-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Revert Official
                </button>
              )}
            </div>
            <div className="h-32 bg-[#FAFAFA] border border-[#EAEAEA] flex items-center justify-center p-4">
              <img
                src={draft.monogramDarkUrl}
                alt="CS Dark Monogram"
                className="h-20 w-20 object-contain"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingKey === 'monogramDark' ? 'Uploading...' : 'Replace Dark Monogram'}
              </span>
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleUploadAsset('monogramDark', file);
                }}
              />
            </label>
          </div>

          {/* Light Monogram (for Black/Dark surfaces) */}
          <div className="border border-[#E5E5E5] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                Inverted Monogram (Dark Surfaces)
              </span>
              {draft.monogramLightUrl !== OFFICIAL_MONOGRAM_LIGHT_URL && (
                <button
                  type="button"
                  onClick={() =>
                    updateDraft({
                      monogramLightUrl: OFFICIAL_MONOGRAM_LIGHT_URL,
                      monogramLightPublicId: '',
                    })
                  }
                  className="text-[11px] text-neutral-600 hover:text-black inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Revert Official
                </button>
              )}
            </div>
            <div className="h-32 bg-[#0B0B0B] border border-black flex items-center justify-center p-4">
              <img
                src={draft.monogramLightUrl}
                alt="CS Light Monogram"
                className="h-20 w-20 object-contain"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingKey === 'monogramLight' ? 'Uploading...' : 'Replace Light Monogram'}
              </span>
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleUploadAsset('monogramLight', file);
                }}
              />
            </label>
          </div>
        </div>

        {/* Storefront Placement Toggles */}
        <div className="pt-4 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              key: 'showHeaderMonogram' as const,
              label: 'Header Navigation Brand',
              desc: 'Pair official CS monogram beside CHOUDHARY & SONS.',
            },
            {
              key: 'showDrawerMonogram' as const,
              label: 'Mobile Menu Drawer',
              desc: 'Show CS monogram emblem inside mobile drawer header.',
            },
            {
              key: 'showFooterMonogram' as const,
              label: 'Storefront Footer Brand',
              desc: 'Display inverted CS monogram mark in site footer.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-start gap-3 p-3.5 border border-[#EAEAEA] bg-[#FAFAFA] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={draft[item.key]}
                onChange={(e) => updateDraft({ [item.key]: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-black"
              />
              <div>
                <p className="text-xs font-semibold text-black">{item.label}</p>
                <p className="text-[11px] text-neutral-500 mt-0.5">{item.desc}</p>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* SECTION 2: FULL BRAND LOGO & FAVICON PACK VERIFICATION */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E5E5] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-black">
              2. Wordmark Lockup, Custom Logo &amp; Footer Copy
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Optional custom full logo image (replaces typographic wordmark) plus footer description.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 bg-[#FAFAFA] border border-[#E5E5E5] flex flex-col items-center justify-center min-h-[110px] gap-2">
              <span className="text-[10px] font-mono uppercase text-neutral-400">
                Header Preview
              </span>
              <BrandLogo
                logoDataUrl={logoUrl}
                brandIdentity={draft}
                placement="header"
                variant="dark"
                size="md"
              />
            </div>
            <div className="p-5 bg-black border border-black flex flex-col items-center justify-center min-h-[110px] gap-2">
              <span className="text-[10px] font-mono uppercase text-neutral-500">
                Footer Preview
              </span>
              <BrandLogo
                logoDataUrl={logoUrl}
                brandIdentity={draft}
                placement="footer"
                variant="light"
                size="md"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingKey === 'fullLogo' ? 'Uploading...' : 'Upload Custom Full Logo'}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleUploadAsset('fullLogo', file);
                }}
              />
            </label>
            {logoUrl && (
              <button
                type="button"
                onClick={() => {
                  setLogoUrl(null);
                  setLogoPublicId(null);
                  setDirty(true);
                }}
                className="px-3.5 py-2 border border-[#D4D4D4] text-xs hover:border-black cursor-pointer"
              >
                Use Official CS Wordmark Lockup
              </button>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-medium text-black mb-1">
                Footer Brand Tagline
              </label>
              <textarea
                rows={2}
                value={brandTagline}
                onChange={(e) => {
                  setBrandTagline(e.target.value);
                  setDirty(true);
                }}
                className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-black mb-1">
                Footer Compliance / Manufacturing Notice
              </label>
              <input
                type="text"
                value={footerNote}
                onChange={(e) => {
                  setFooterNote(e.target.value);
                  setDirty(true);
                }}
                placeholder="Direct institutional & corporate apparel manufacturing across India."
                className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Browser Favicon & App Icon Pack Verification */}
        <div className="lg:col-span-5 bg-white border border-[#E5E5E5] p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-black">
              Favicon &amp; App Icon Pack
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Generated directly from your official CS monogram with crisp anti-aliased padding for browser tabs, iOS home screens, and Google Search snippets.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { label: '16px Tab', src: '/favicon-16x16.png', box: 16 },
              { label: '32px Standard', src: '/favicon-32x32.png', box: 32 },
              { label: '48px Search', src: '/favicon-48x48.png', box: 48 },
              { label: '180px Apple Touch', src: '/apple-touch-icon.png', box: 56 },
            ].map((item) => (
              <div
                key={item.label}
                className="border border-[#EAEAEA] bg-[#FAFAFA] p-4 flex flex-col items-center justify-center gap-2.5"
              >
                <div className="h-14 flex items-center justify-center">
                  <img
                    src={item.src}
                    alt={item.label}
                    style={{ width: item.box, height: item.box }}
                    className="object-contain border border-black/10 bg-white rounded-sm"
                  />
                </div>
                <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-600">
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA] flex items-center gap-3">
            <img
              src="/favicon-192x192.png"
              alt="Google Search & PWA 192px Icon"
              className="w-10 h-10 object-contain border border-black/10 rounded-md shrink-0"
            />
            <div className="text-[11px] text-neutral-600 leading-snug">
              <p className="font-semibold text-black">favicon-192x192.png &amp; Schema Active</p>
              <p>Linked via favicon pack, site.webmanifest, apple-touch-icon, and Organization JSON-LD.</p>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: LOADING SCREEN STUDIO + LIVE INTERACTIVE PREVIEW */}
      <div className="bg-white border border-[#E5E5E5] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-black">
              3. Full-Screen CS Monogram Loader &amp; Animation Studio
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Customize entrance motion, background tone, monogram size, and subtle indicator. Never displays full wordmark text during loading.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPreviewNonce((n) => n + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white transition-colors cursor-pointer self-start"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Replay Preview</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { key: 'loadingEnabled' as const, label: 'Enable Loader' },
                { key: 'showOnInitialLoad' as const, label: 'Show on Initial Open' },
                { key: 'showOnRouteTransitions' as const, label: 'Page Route Transitions' },
              ].map((t) => (
                <label
                  key={t.key}
                  className="flex items-center gap-2.5 p-3 border border-[#E5E5E5] bg-[#FAFAFA] cursor-pointer text-xs font-medium text-black"
                >
                  <input
                    type="checkbox"
                    checked={draft[t.key]}
                    onChange={(e) => updateDraft({ [t.key]: e.target.checked })}
                    className="h-4 w-4 accent-black"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>

            {/* Background, Variant, Speed, Indicator */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Backdrop Theme
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['white', 'off-white', 'dark', 'custom'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateDraft({ loadingBgMode: mode })}
                      className={`py-2 text-[11px] font-mono uppercase border cursor-pointer ${
                        draft.loadingBgMode === mode
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-neutral-700 border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {mode === 'off-white' ? 'Ivory' : mode}
                    </button>
                  ))}
                </div>
                {draft.loadingBgMode === 'custom' && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      value={draft.loadingCustomBg}
                      onChange={(e) => updateDraft({ loadingCustomBg: e.target.value })}
                      className="w-8 h-8 border border-[#D4D4D4] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft.loadingCustomBg}
                      onChange={(e) => updateDraft({ loadingCustomBg: e.target.value })}
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-[#D4D4D4]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Monogram Contrast &amp; Speed
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={draft.loadingMonogramVariant}
                    onChange={(e) =>
                      updateDraft({
                        loadingMonogramVariant: e.target.value as 'dark' | 'light',
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
                  >
                    <option value="dark">Dark Ink CS</option>
                    <option value="light">White CS</option>
                  </select>
                  <select
                    value={draft.loadingSpeed}
                    onChange={(e) =>
                      updateDraft({
                        loadingSpeed: e.target.value as 'slow' | 'normal' | 'fast',
                      })
                    }
                    className="px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
                  >
                    <option value="slow">Slow &amp; Poised</option>
                    <option value="normal">Normal Couture</option>
                    <option value="fast">Brisk</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Size Slider & Progress Indicator */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  <span>Monogram Size</span>
                  <span className="text-black font-semibold">{draft.loadingMonogramSizePx}px</span>
                </div>
                <input
                  type="range"
                  min={48}
                  max={160}
                  step={4}
                  value={draft.loadingMonogramSizePx}
                  onChange={(e) =>
                    updateDraft({ loadingMonogramSizePx: Number(e.target.value) })
                  }
                  className="w-full accent-black cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Loading Indicator Style
                </label>
                <select
                  value={draft.loadingIndicatorStyle}
                  onChange={(e) =>
                    updateDraft({
                      loadingIndicatorStyle: e.target.value as LoadingIndicatorStyle,
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
                >
                  {LOADING_INDICATOR_STYLES.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 8 Animation Presets */}
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-2">
                Select CS Monogram Entrance Animation (8 Styles)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MONOGRAM_ANIMATION_STYLES.map((preset) => {
                  const selected = draft.loadingAnimationStyle === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        updateDraft({ loadingAnimationStyle: preset.id as MonogramAnimationStyle });
                        setPreviewNonce((n) => n + 1);
                      }}
                      className={`text-left p-3 border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                        selected
                          ? 'border-black bg-black text-white'
                          : 'border-[#E5E5E5] bg-[#FAFAFA] text-black hover:border-black'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold">{preset.name}</p>
                        <p
                          className={`text-[11px] mt-0.5 leading-snug ${
                            selected ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        >
                          {preset.description}
                        </p>
                      </div>
                      {selected && <Check className="w-4 h-4 shrink-0 mt-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Interactive Preview Box */}
          <div className="lg:col-span-5">
            <div className="border border-black overflow-hidden">
              <div className="px-4 py-2.5 bg-black text-white flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.16em]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  Live Entrance Preview
                </span>
                <span>{draft.loadingAnimationStyle}</span>
              </div>

              <div
                key={previewNonce}
                style={{ backgroundColor: previewSurfaceBg }}
                className="min-h-[340px] p-8 flex flex-col items-center justify-center text-center transition-colors"
              >
                <CsMonogram
                  size={draft.loadingMonogramSizePx}
                  dark={previewIsDark}
                  animated
                  animationStyle={draft.loadingAnimationStyle}
                  speed={draft.loadingSpeed}
                  srcOverride={previewIsDark ? draft.monogramLightUrl : draft.monogramDarkUrl}
                  accentColor={draft.accentColor}
                />

                {enabledQuotesCount > 0 && (
                  <p
                    className={`mt-6 font-display text-sm max-w-xs leading-relaxed ${
                      previewIsDark ? 'text-neutral-300' : 'text-neutral-700'
                    }`}
                  >
                    &ldquo;{activeSampleQuote}&rdquo;
                  </p>
                )}

                {draft.loadingIndicatorStyle === 'minimal-bar' && (
                  <div className="mt-5 w-36 h-[1.5px] bg-black/15 overflow-hidden">
                    <div
                      style={{ backgroundColor: draft.accentColor || '#0A0A0A' }}
                      className="h-full w-2/3"
                    />
                  </div>
                )}
                {draft.loadingIndicatorStyle === 'ring-sweep' && (
                  <div className="mt-5 w-5 h-5 rounded-full border-[1.5px] border-black/20 border-t-black animate-spin" />
                )}
                {draft.loadingIndicatorStyle === 'pulse-dot' && (
                  <div className="mt-5 flex items-center gap-2">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        style={{ backgroundColor: draft.accentColor || '#0A0A0A' }}
                        className="w-1.5 h-1.5 rounded-full cs-pulse-dot"
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 4: QUOTE COLLECTION MANAGER (32+ QUOTES) */}
      <div className="bg-white border border-[#E5E5E5] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-black inline-flex items-center gap-2">
              <Quote className="w-4 h-4" />
              <span>
                4. Loading Quotation Collection ({enabledQuotesCount} active / {draft.quotes.length} total)
              </span>
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Displayed one at a time beneath the CS monogram. Non-repeating random avoids showing the same quote twice in a row.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={draft.quoteOrderMode}
              onChange={(e) =>
                updateDraft({ quoteOrderMode: e.target.value as 'random' | 'sequential' })
              }
              className="px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
            >
              <option value="random">Random (Non-Repeating)</option>
              <option value="sequential">Sequential Order</option>
            </select>
            <button
              type="button"
              onClick={handleRestoreDefaultQuotes}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#D4D4D4] text-xs hover:border-black cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore 32 Default Quotes</span>
            </button>
          </div>
        </div>

        {/* Add Quote Form */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-[#FAFAFA] border border-[#EAEAEA] p-3.5">
          <input
            type="text"
            value={newQuoteText}
            onChange={(e) => setNewQuoteText(e.target.value)}
            placeholder="Add a fashion or uniform craftsmanship quote..."
            className="sm:col-span-10 px-3 py-2 text-sm bg-white border border-[#D4D4D4] focus:border-black focus:outline-none"
          />
          <button
            type="button"
            onClick={handleAddQuote}
            disabled={!newQuoteText.trim()}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {/* Quotes List */}
        <div className="max-h-[420px] overflow-y-auto divide-y divide-[#EFEFEF] border border-[#E5E5E5]">
          {draft.quotes.map((item, idx) => (
            <div
              key={item.id}
              className={`p-3 flex flex-col sm:flex-row sm:items-center gap-3 ${
                item.enabled ? 'bg-white' : 'bg-[#FAFAFA] opacity-65'
              }`}
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => {
                    const next = [...draft.quotes];
                    next[idx] = { ...item, enabled: e.target.checked };
                    updateDraft({ quotes: next });
                  }}
                  aria-label="Enable quote"
                  className="h-4 w-4 accent-black shrink-0"
                />
                <span className="text-[11px] font-mono text-neutral-400 w-6 shrink-0">
                  #{idx + 1}
                </span>
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => {
                    const next = [...draft.quotes];
                    next[idx] = { ...item, text: e.target.value };
                    updateDraft({ quotes: next });
                  }}
                  className="flex-1 min-w-0 px-2.5 py-1 text-sm border border-transparent hover:border-[#D4D4D4] focus:border-black focus:outline-none bg-transparent"
                />
              </div>

              <div className="flex items-center gap-1 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => handleMoveQuote(idx, -1)}
                  title="Move up"
                  className="p-1.5 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === draft.quotes.length - 1}
                  onClick={() => handleMoveQuote(idx, 1)}
                  title="Move down"
                  className="p-1.5 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = draft.quotes
                      .filter((q) => q.id !== item.id)
                      .map((q, i) => ({ ...q, sortOrder: i + 1 }));
                    updateDraft({ quotes: next });
                  }}
                  title="Remove quote"
                  className="p-1.5 border border-[#E5E5E5] text-red-600 hover:border-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Full-Screen Interactive Loader Test Modal */}
      {fullscreenTestOpen && (
        <div className="fixed inset-0 z-[110]">
          <StorefrontSplashLoader
            progress={86}
            exiting={false}
            brandIdentity={draft}
          />
          <button
            type="button"
            onClick={() => setFullscreenTestOpen(false)}
            className="fixed top-5 right-5 z-[120] inline-flex items-center gap-2 px-4 py-2 bg-black text-white border border-white/25 text-xs font-semibold uppercase tracking-[0.14em] shadow-xl hover:bg-neutral-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close Test Loader</span>
          </button>
        </div>
      )}
    </div>
  );
};
