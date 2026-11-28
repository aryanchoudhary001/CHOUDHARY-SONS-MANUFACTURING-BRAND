import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Upload,
  X,
} from 'lucide-react';
import {
  CANONICAL_SITE_ORIGIN,
  DEFAULT_PAGE_SEO,
  DEFAULT_SEO_KEYWORDS,
  DEFAULT_SOCIAL_IMAGE_URL,
  createDefaultSeoSnapshot,
  normalizeSeoSettingsConfig,
} from '../../config/seoConfig';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import { saveSeoConfigToFirestore } from '../../lib/firestoreService';
import type {
  AdminTab,
  BrandSettings,
  SeoPageKey,
  SeoSettingsConfig,
  SeoSettingsSnapshot,
} from '../../types';

interface SeoBrandControlPanelProps {
  brandSettings: BrandSettings;
  blogPostCount?: number;
  onNavigateTab?: (tab: AdminTab) => void;
  onNotify: (msg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const SEO_PAGE_KEYS = Object.keys(DEFAULT_PAGE_SEO) as SeoPageKey[];

function extractSnapshotFromConfig(cfg: SeoSettingsConfig): SeoSettingsSnapshot {
  if (cfg.publishStatus === 'draft' && cfg.draftState) {
    return {
      siteTitle: cfg.draftState.siteTitle,
      siteDescription: cfg.draftState.siteDescription,
      defaultKeywords: [...cfg.draftState.defaultKeywords],
      faviconUrl: cfg.draftState.faviconUrl,
      faviconPublicId: cfg.draftState.faviconPublicId,
      appleTouchIconUrl: cfg.draftState.appleTouchIconUrl,
      socialImageUrl: cfg.draftState.socialImageUrl,
      socialImagePublicId: cfg.draftState.socialImagePublicId,
      pages: { ...cfg.draftState.pages },
    };
  }
  return {
    siteTitle: cfg.siteTitle,
    siteDescription: cfg.siteDescription,
    defaultKeywords: [...cfg.defaultKeywords],
    faviconUrl: cfg.faviconUrl,
    faviconPublicId: cfg.faviconPublicId,
    appleTouchIconUrl: cfg.appleTouchIconUrl,
    socialImageUrl: cfg.socialImageUrl,
    socialImagePublicId: cfg.socialImagePublicId,
    pages: { ...cfg.pages },
  };
}

export const SeoBrandControlPanel: React.FC<SeoBrandControlPanelProps> = ({
  brandSettings,
  blogPostCount = 0,
  onNavigateTab,
  onNotify,
  onDirtyChange,
}) => {
  const storedConfig = normalizeSeoSettingsConfig(brandSettings.seoConfig);
  const [draft, setDraft] = useState<SeoSettingsSnapshot>(() =>
    extractSnapshotFromConfig(storedConfig)
  );
  const [activePageKey, setActivePageKey] = useState<SeoPageKey>('home');
  const [keywordInput, setKeywordInput] = useState('');
  const [dirty, setDirty] = useState(false);
  const [savingMode, setSavingMode] = useState<'draft' | 'publish' | null>(null);
  const [uploadingKey, setUploadingKey] = useState<'favicon' | 'social' | null>(null);

  useEffect(() => {
    if (!dirty) {
      setDraft(extractSnapshotFromConfig(normalizeSeoSettingsConfig(brandSettings.seoConfig)));
    }
  }, [brandSettings.seoConfig, dirty]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const updateDraft = (patch: Partial<SeoSettingsSnapshot>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const updatePageEntry = (key: SeoPageKey, field: 'title' | 'description', value: string) => {
    setDraft((prev) => {
      const nextPages = {
        ...prev.pages,
        [key]: {
          ...prev.pages[key],
          [field]: value,
        },
      };
      return {
        ...prev,
        ...(key === 'home' && field === 'title' ? { siteTitle: value } : {}),
        ...(key === 'home' && field === 'description' ? { siteDescription: value } : {}),
        pages: nextPages,
      };
    });
    setDirty(true);
  };

  const handleUploadAsset = async (target: 'favicon' | 'social', file?: File) => {
    if (!file) return;
    setUploadingKey(target);
    try {
      const asset = await uploadImageToCloudinary('branding', file);
      if (target === 'favicon') {
        if (draft.faviconPublicId && draft.faviconPublicId !== asset.publicId) {
          try {
            await deleteImageFromCloudinary(draft.faviconPublicId);
          } catch {
            // non-fatal cleanup
          }
        }
        updateDraft({
          faviconUrl: asset.url,
          faviconPublicId: asset.publicId,
          appleTouchIconUrl: asset.url,
        });
        onNotify('Custom favicon uploaded. Save Draft or Publish Live to apply.');
      } else {
        if (draft.socialImagePublicId && draft.socialImagePublicId !== asset.publicId) {
          try {
            await deleteImageFromCloudinary(draft.socialImagePublicId);
          } catch {
            // non-fatal cleanup
          }
        }
        updateDraft({
          socialImageUrl: asset.url,
          socialImagePublicId: asset.publicId,
        });
        onNotify('Social sharing image uploaded. Save Draft or Publish Live to apply.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cloudinary upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveDraft = async () => {
    setSavingMode('draft');
    try {
      const nowIso = new Date().toISOString();
      await saveSeoConfigToFirestore({
        ...storedConfig,
        publishStatus: 'draft',
        draftState: draft,
        draftUpdatedAt: nowIso,
      });
      setDirty(false);
      onNotify('SEO changes saved as Draft (not published to live storefront yet).');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save SEO draft.');
    } finally {
      setSavingMode(null);
    }
  };

  const handlePublishLive = async () => {
    setSavingMode('publish');
    try {
      const nowIso = new Date().toISOString();
      await saveSeoConfigToFirestore({
        version: 1,
        ...draft,
        publishStatus: 'published',
        draftState: null,
        publishedAt: nowIso,
        draftUpdatedAt: null,
      });
      setDirty(false);
      onNotify('SEO titles, descriptions, keywords & favicon settings published live.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish SEO configuration.');
    } finally {
      setSavingMode(null);
    }
  };

  const handleAddKeyword = () => {
    const clean = keywordInput.trim();
    if (!clean) return;
    if (draft.defaultKeywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      setKeywordInput('');
      return;
    }
    updateDraft({ defaultKeywords: [...draft.defaultKeywords, clean].slice(0, 24) });
    setKeywordInput('');
  };

  const handleRestoreDefaults = () => {
    const defaults = createDefaultSeoSnapshot();
    setDraft(defaults);
    setDirty(true);
    onNotify('Restored default CHOUDHARY & SONS SEO titles, descriptions, and keywords. Publish Live to apply.');
  };

  const previewMeta = draft.pages[activePageKey] || DEFAULT_PAGE_SEO[activePageKey];
  const previewPath = DEFAULT_PAGE_SEO[activePageKey].path;
  const effectiveFaviconPreview = draft.faviconUrl || '/favicon-48x48.png';
  const titleLen = previewMeta.title.trim().length;
  const descLen = previewMeta.description.trim().length;

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5E5E5] pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold text-black">
            SEO, Google Search Identity &amp; Favicon Studio
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Control Google Search titles, meta descriptions, canonical metadata, CS monogram favicons, and Open Graph images for{' '}
            <span className="font-mono text-black">{CANONICAL_SITE_ORIGIN}</span> without editing source code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {storedConfig.publishStatus === 'draft' && (
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] px-2.5 py-1 bg-neutral-100 border border-neutral-300 text-black">
              Draft Pending Publish
            </span>
          )}
          {dirty && (
            <span className="text-[11px] font-mono uppercase tracking-[0.12em] px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900">
              Unsaved Edits
            </span>
          )}
          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-black bg-white text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingMode === 'draft' ? 'Saving Draft...' : 'Save Draft'}</span>
          </button>
          <button
            type="button"
            disabled={savingMode !== null}
            onClick={() => void handlePublishLive()}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{savingMode === 'publish' ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: GOOGLE SEARCH LIVE PREVIEW & CORE HOMEPAGE SEO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E5E5] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-black inline-flex items-center gap-2">
                <Search className="w-4 h-4" />
                <span>1. Website &amp; Page SEO Metadata</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Configure search titles and meta descriptions for every key page on the storefront.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4D4D4] text-[11px] font-medium hover:border-black cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore SEO Defaults</span>
            </button>
          </div>

          {/* Page Selector Tabs */}
          <div className="flex flex-wrap gap-1.5 pb-2 border-b border-[#EFEFEF]">
            {SEO_PAGE_KEYS.map((key) => {
              const selected = activePageKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActivePageKey(key)}
                  className={`px-3 py-1.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-black text-white border-black'
                      : 'bg-[#FAFAFA] text-neutral-700 border-[#E5E5E5] hover:border-black'
                  }`}
                >
                  {DEFAULT_PAGE_SEO[key].label}
                </button>
              );
            })}
          </div>

          {/* Active Page Fields */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
              <span>Canonical URL Preview</span>
              <span className="text-black">
                {CANONICAL_SITE_ORIGIN}
                {previewPath}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-black">
                  {DEFAULT_PAGE_SEO[activePageKey].label} SEO Title
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    titleLen >= 35 && titleLen <= 65 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {titleLen} / 65 chars
                </span>
              </div>
              <input
                type="text"
                maxLength={160}
                value={previewMeta.title}
                onChange={(e) => updatePageEntry(activePageKey, 'title', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-black">
                  {DEFAULT_PAGE_SEO[activePageKey].label} Meta Description
                </label>
                <span
                  className={`text-[11px] font-mono ${
                    descLen >= 110 && descLen <= 165 ? 'text-emerald-700' : 'text-neutral-500'
                  }`}
                >
                  {descLen} chars (120–160 recommended)
                </span>
              </div>
              <textarea
                rows={4}
                maxLength={320}
                value={previewMeta.description}
                onChange={(e) => updatePageEntry(activePageKey, 'description', e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>
          </div>

          {/* Default Keywords */}
          <div className="pt-4 border-t border-[#EFEFEF] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-[0.12em] text-black">
                Default Uniform SEO Keywords ({draft.defaultKeywords.length})
              </label>
              <button
                type="button"
                onClick={() => updateDraft({ defaultKeywords: [...DEFAULT_SEO_KEYWORDS] })}
                className="text-[11px] text-neutral-600 hover:text-black cursor-pointer"
              >
                Reset 11 Core Keywords
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.defaultKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAFAFA] border border-[#E5E5E5] text-xs text-black"
                >
                  <span>{kw}</span>
                  <button
                    type="button"
                    aria-label={`Remove keyword ${kw}`}
                    onClick={() =>
                      updateDraft({
                        defaultKeywords: draft.defaultKeywords.filter((item) => item !== kw),
                      })
                    }
                    className="text-neutral-400 hover:text-black cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddKeyword();
                  }
                }}
                placeholder="Add keyword (e.g., Corporate Uniform Manufacturer)"
                className="flex-1 px-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddKeyword}
                disabled={!keywordInput.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>

        {/* Live Google Search Snippet & Technical Status */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-black inline-flex items-center gap-2">
                <Globe className="w-4 h-4" />
                <span>Google Search Result Preview</span>
              </h2>
              <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Desktop SERP
              </span>
            </div>

            <div className="border border-[#E5E5E5] bg-white p-5 space-y-1.5">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full border border-[#E5E5E5] bg-white flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={effectiveFaviconPreview}
                    alt="CS Monogram Search Favicon"
                    className="w-5 h-5 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#202124] leading-tight">
                    CHOUDHARY &amp; SONS
                  </p>
                  <p className="text-[11px] text-[#4d5156] truncate">
                    {CANONICAL_SITE_ORIGIN}
                    {previewPath === '/' ? '' : previewPath}
                  </p>
                </div>
              </div>
              <p className="pt-1 text-[17px] leading-snug text-[#1a0dab] font-normal">
                {previewMeta.title}
              </p>
              <p className="text-xs leading-relaxed text-[#4d5156] line-clamp-3">
                {previewMeta.description}
              </p>
            </div>

            <p className="text-[11px] text-neutral-500 leading-relaxed">
              Google automatically indexes updated titles, descriptions, and favicons during periodic site crawls. Refreshing search snippets typically takes several days to a few weeks after deployment.
            </p>
          </div>

          {/* Blog SEO & Crawl Endpoints Quick Links */}
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-black">
              Crawl Readiness &amp; Blog SEO
            </h2>
            <ul className="space-y-2 text-xs text-neutral-700">
              <li className="flex items-center justify-between py-1.5 border-b border-[#F2F2F2]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Canonical Domain
                </span>
                <span className="font-mono text-black">{CANONICAL_SITE_ORIGIN}</span>
              </li>
              <li className="flex items-center justify-between py-1.5 border-b border-[#F2F2F2]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Dynamic XML Sitemap
                </span>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-black underline inline-flex items-center gap-1"
                >
                  /sitemap.xml <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li className="flex items-center justify-between py-1.5 border-b border-[#F2F2F2]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Robots Crawl Policy
                </span>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-black underline inline-flex items-center gap-1"
                >
                  /robots.txt <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>

            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('journal')}
                className="w-full py-2.5 px-4 border border-black text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center justify-between hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Edit Individual Blog Post SEO ({blogPostCount})</span>
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 2: FAVICON & SOCIAL SHARING ASSETS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Favicon Control */}
        <div className="bg-white border border-[#E5E5E5] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-black">
                2. CS Monogram Favicon Pack
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Multi-resolution official CS monogram icons (16x16, 32x32, 48x48, 192x192, apple-touch-icon, and favicon.ico) or optional custom Cloudinary override.
              </p>
            </div>
            {draft.faviconUrl && (
              <button
                type="button"
                onClick={() =>
                  updateDraft({
                    faviconUrl: '',
                    faviconPublicId: '',
                    appleTouchIconUrl: '',
                  })
                }
                className="text-[11px] text-neutral-600 hover:text-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Use Official Pack
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 gap-3">
            {[
              { label: '16px Tab', src: draft.faviconUrl || '/favicon-16x16.png', size: 16 },
              { label: '32px Tab', src: draft.faviconUrl || '/favicon-32x32.png', size: 32 },
              { label: '48px Search', src: draft.faviconUrl || '/favicon-48x48.png', size: 44 },
              { label: '192px Icon', src: draft.faviconUrl || '/favicon-192x192.png', size: 48 },
            ].map((item) => (
              <div
                key={item.label}
                className="border border-[#EAEAEA] bg-[#FAFAFA] p-3 flex flex-col items-center justify-center gap-2"
              >
                <div className="h-12 flex items-center justify-center">
                  <img
                    src={item.src}
                    alt={item.label}
                    style={{ width: item.size, height: item.size }}
                    className="object-contain border border-black/10 bg-white"
                  />
                </div>
                <span className="text-[10px] font-mono uppercase text-neutral-600 text-center">
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingKey === 'favicon' ? 'Uploading...' : 'Upload Custom Favicon Override'}
              </span>
              <input
                type="file"
                accept="image/png,image/webp,image/svg+xml,image/x-icon"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleUploadAsset('favicon', file);
                }}
              />
            </label>
          </div>
        </div>

        {/* Social Share (OG) Image Control */}
        <div className="bg-white border border-[#E5E5E5] p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-black inline-flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                <span>3. Social Sharing Image (Open Graph / X)</span>
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Default preview image used when CHOUDHARY &amp; SONS URLs are shared on WhatsApp, LinkedIn, or X.
              </p>
            </div>
            {draft.socialImageUrl !== DEFAULT_SOCIAL_IMAGE_URL && (
              <button
                type="button"
                onClick={() =>
                  updateDraft({
                    socialImageUrl: DEFAULT_SOCIAL_IMAGE_URL,
                    socialImagePublicId: '',
                  })
                }
                className="text-[11px] text-neutral-600 hover:text-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Revert Badge
              </button>
            )}
          </div>

          <div className="border border-[#E5E5E5] bg-[#FAFAFA] h-40 flex items-center justify-center p-4 overflow-hidden">
            <img
              src={
                draft.socialImageUrl.startsWith(CANONICAL_SITE_ORIGIN)
                  ? draft.socialImageUrl.replace(CANONICAL_SITE_ORIGIN, '')
                  : draft.socialImageUrl
              }
              alt="Social Sharing Preview"
              className="max-h-full max-w-full object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>
                {uploadingKey === 'social' ? 'Uploading...' : 'Upload Social Share Image'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleUploadAsset('social', file);
                }}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
