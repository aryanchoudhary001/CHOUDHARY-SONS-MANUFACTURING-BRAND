import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_CUSTOM_UNIFORM_STUDIO_CONFIG,
  normalizeCustomUniformStudioConfig,
} from '../../config/customUniformStudio';
import { DEFAULT_SILHOUETTE_LIBRARY } from '../../lib/catalogLibraries';
import { uploadImageToCloudinary } from '../../lib/cloudinary';
import { saveCustomUniformStudioConfigToFirestore } from '../../lib/firestoreService';
import { validateImageFile } from '../../lib/imageFileValidation';
import {
  BrandSettings,
  CustomBrandingMethodOption,
  CustomColorOption,
  CustomColorZoneId,
  CustomFabricOption,
  CustomGarmentOption,
  CustomIndustryItem,
  CustomPlacementZoneId,
  CustomUniformStudioConfig,
  GarmentSilhouette,
  StudioFontId,
} from '../../types';

interface CustomUniformStudioPanelProps {
  brandSettings: BrandSettings;
  onNotify: (msg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

type StudioSubTab =
  | 'overview'
  | 'industries'
  | 'banners'
  | 'garments'
  | 'fabrics-colors'
  | 'branding-sizing';

const ALL_COLOR_ZONES: CustomColorZoneId[] = [
  'primary',
  'secondary',
  'collar',
  'sleeves',
  'pocket',
  'trim',
  'trouser',
];

const ALL_PLACEMENT_ZONES: CustomPlacementZoneId[] = [
  'left-chest',
  'right-chest',
  'center-front',
  'pocket',
  'collar',
  'left-sleeve',
  'right-sleeve',
  'upper-back',
  'back-center',
];

const BANNER_FONTS: { id: StudioFontId; label: string }[] = [
  { id: 'outfit', label: 'Outfit Display' },
  { id: 'plus-jakarta', label: 'Plus Jakarta Sans' },
  { id: 'dm-sans', label: 'DM Sans' },
  { id: 'manrope', label: 'Manrope' },
  { id: 'playfair', label: 'Playfair Display' },
  { id: 'cormorant', label: 'Cormorant Garamond' },
  { id: 'ibm-mono', label: 'IBM Plex Mono' },
];

const BASE_STUDIO_SILHOUETTE_OPTIONS: { value: GarmentSilhouette; label: string }[] = [
  { value: 'formal-shirt', label: 'Formal Shirt' },
  { value: 'polo-tshirt', label: 'Polo T-Shirt' },
  { value: 'corporate-blazer', label: 'Corporate Blazer' },
  { value: 'executive-suit', label: 'Executive Suit' },
  { value: 'industrial-coverall', label: 'Industrial Coverall' },
  { value: 'technician-set', label: 'Technician Set' },
  { value: 'medical-scrubs', label: 'Medical Scrubs' },
  { value: 'lab-coat', label: 'Consultation Lab Coat' },
  { value: 'chef-coat', label: 'Double-Breasted Chef Coat' },
  { value: 'hospitality-vest', label: 'Hospitality Waistcoat' },
  { value: 'chore-jacket', label: 'Utility Work Jacket' },
  { value: 'custom-softshell', label: 'All-Weather Softshell Jacket' },
  ...DEFAULT_SILHOUETTE_LIBRARY.map((s) => ({
    value: s.slug as GarmentSilhouette,
    label: s.name,
  })),
];

const STUDIO_SILHOUETTE_OPTIONS: { value: GarmentSilhouette; label: string }[] = Array.from(
  new Map(BASE_STUDIO_SILHOUETTE_OPTIONS.map((opt) => [opt.value, opt])).values()
);

export const CustomUniformStudioPanel: React.FC<CustomUniformStudioPanelProps> = ({
  brandSettings,
  onNotify,
  onDirtyChange,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>('overview');
  const [draft, setDraft] = useState<CustomUniformStudioConfig>(() =>
    normalizeCustomUniformStudioConfig(brandSettings.customUniformStudio)
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) {
      setDraft(normalizeCustomUniformStudioConfig(brandSettings.customUniformStudio));
    }
  }, [brandSettings.customUniformStudio, dirty]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const patchDraft = (updater: (prev: CustomUniformStudioConfig) => CustomUniformStudioConfig) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const handleUploadAsset = async (
    key: string,
    file: File,
    onDone: (url: string, publicId: string) => void
  ) => {
    setUploadingKey(key);
    try {
      const val = await validateImageFile(file);
      if (!val.valid) {
        onNotify(val.error || 'Invalid image file.');
        return;
      }
      const res = await uploadImageToCloudinary('custom-studio', file);
      onDone(res.url, res.publicId);
      setDirty(true);
      onNotify(`Uploaded "${file.name}" to choudhary-sons/custom-studio.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cloudinary upload failed.');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSaveLive = async () => {
    setSaving(true);
    try {
      await saveCustomUniformStudioConfigToFirestore(draft);
      setDirty(false);
      onNotify('Saved Customise Uniforms Studio configuration live to Firestore.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Custom Studio config.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(normalizeCustomUniformStudioConfig(DEFAULT_CUSTOM_UNIFORM_STUDIO_CONFIG));
    setDirty(true);
    onNotify('Loaded factory defaults into draft. Click "Save Live" to publish.');
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Top Bar */}
      <div className="bg-white border border-[#E5E5E5] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-neutral-500">
            Storefront Studio · /custom-uniforms
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold text-black">
            Customise Uniforms Studio Manager
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Manage industries, side-by-side vertical banners, garments, fabrics, multi-zone colour palettes, branding methods, and sizing guides.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {dirty && (
            <span className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-mono">
              Unsaved Changes
            </span>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 border border-[#DCDCDC] hover:border-black text-black text-[11px] font-mono uppercase tracking-[0.12em] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveLive()}
            className="px-5 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? 'Saving…' : 'Save Live'}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white border border-[#E5E5E5] p-2">
        {(
          [
            { id: 'overview', label: 'Headlines & FAQs' },
            { id: 'industries', label: `Industries (${draft.industries.length})` },
            { id: 'banners', label: `Vertical Banners (${draft.verticalBanners.length})` },
            { id: 'garments', label: `Garments (${draft.garments.length})` },
            { id: 'fabrics-colors', label: `Fabrics (${draft.fabrics.length}) & Colours (${draft.colors.length})` },
            { id: 'branding-sizing', label: 'Branding & Measurement Guide' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
              subTab === t.id ? 'bg-black text-white' : 'text-neutral-600 hover:text-black hover:bg-[#FAFAFA]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. HEADLINES & FAQS */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-black border-b border-[#EFEFEF] pb-3">
              Page Headers &amp; Copy
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-black mb-1">Hero Kicker</label>
                <input
                  type="text"
                  value={draft.heroKicker}
                  onChange={(e) => patchDraft((p) => ({ ...p, heroKicker: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-black mb-1">Hero Title</label>
                <input
                  type="text"
                  value={draft.heroTitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, heroTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-black mb-1">Hero Subtitle</label>
                <textarea
                  rows={2}
                  value={draft.heroSubtitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-black mb-1">Industry Section Heading</label>
                <input
                  type="text"
                  value={draft.industrySectionTitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, industrySectionTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-black mb-1">Industry Section Subtitle</label>
                <input
                  type="text"
                  value={draft.industrySectionSubtitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, industrySectionSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-black mb-1">Studio Builder Heading</label>
                <input
                  type="text"
                  value={draft.builderSectionTitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, builderSectionTitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-medium text-black mb-1">Studio Builder Subtitle</label>
                <input
                  type="text"
                  value={draft.builderSectionSubtitle}
                  onChange={(e) => patchDraft((p) => ({ ...p, builderSectionSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 border border-[#DCDCDC] focus:border-black focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-lg font-semibold text-black">Studio FAQs</h2>
              <button
                type="button"
                onClick={() =>
                  patchDraft((p) => ({
                    ...p,
                    faqs: [
                      ...p.faqs,
                      { id: `faq-${Date.now()}`, question: 'New Question', answer: 'Answer details...' },
                    ],
                  }))
                }
                className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add FAQ
              </button>
            </div>
            <div className="space-y-3">
              {draft.faqs.map((faq, idx) => (
                <div key={faq.id} className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          faqs: p.faqs.map((f, i) => (i === idx ? { ...f, question: e.target.value } : f)),
                        }))
                      }
                      className="flex-1 px-3 py-1.5 border border-[#DCDCDC] bg-white font-medium"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft((p) => ({
                          ...p,
                          faqs: p.faqs.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-neutral-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        faqs: p.faqs.map((f, i) => (i === idx ? { ...f, answer: e.target.value } : f)),
                      }))
                    }
                    className="w-full px-3 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. INDUSTRIES */}
      {subTab === 'industries' && (
        <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-black">
                Industry Cards ({draft.industries.length})
              </h2>
              <p className="text-xs text-neutral-500">
                Upload industry thumbnails, toggle visibility, reorder, and link recommended garments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const newItem: CustomIndustryItem = {
                  id: `ind-${Date.now()}`,
                  slug: `industry-${Date.now()}`,
                  name: 'New Industry Sector',
                  subtitle: 'Sector apparel & uniform requirements',
                  imageUrl: '',
                  imagePublicId: '',
                  recommendedGarmentIds: [draft.garments[0]?.id || 'gar-formal-shirt'],
                  active: true,
                  sortOrder: draft.industries.length + 1,
                };
                patchDraft((p) => ({ ...p, industries: [...p.industries, newItem] }));
              }}
              className="px-3.5 py-2 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Industry
            </button>
          </div>

          <div className="space-y-3">
            {draft.industries.map((ind, idx) => (
              <div key={ind.id} className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        patchDraft((p) => {
                          const next = [...p.industries];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return {
                            ...p,
                            industries: next.map((item, i) => ({ ...item, sortOrder: i + 1 })),
                          };
                        })
                      }
                      className="p-1 border border-[#DCDCDC] bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.industries.length - 1}
                      onClick={() =>
                        patchDraft((p) => {
                          const next = [...p.industries];
                          [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                          return {
                            ...p,
                            industries: next.map((item, i) => ({ ...item, sortOrder: i + 1 })),
                          };
                        })
                      }
                      className="p-1 border border-[#DCDCDC] bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <label className="inline-flex items-center gap-1.5 ml-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ind.active}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            industries: p.industries.map((item, i) =>
                              i === idx ? { ...item, active: e.target.checked } : item
                            ),
                          }))
                        }
                        className="accent-black"
                      />
                      <span className="font-mono text-[11px] uppercase">Active</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      patchDraft((p) => ({
                        ...p,
                        industries: p.industries.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 text-neutral-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Industry Name
                    </label>
                    <input
                      type="text"
                      value={ind.name}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          industries: p.industries.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full px-3 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Subtitle
                    </label>
                    <input
                      type="text"
                      value={ind.subtitle}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          industries: p.industries.map((item, i) =>
                            i === idx ? { ...item, subtitle: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full px-3 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Card Image
                    </label>
                    <div className="flex items-center gap-2">
                      {ind.imageUrl && (
                        <img
                          src={ind.imageUrl}
                          alt={ind.name}
                          className="w-10 h-8 object-cover border border-[#DCDCDC]"
                        />
                      )}
                      <label className="px-2.5 py-1.5 border border-black bg-white hover:bg-black hover:text-white text-[10px] font-mono uppercase cursor-pointer inline-flex items-center gap-1">
                        <Upload className="w-3 h-3" />
                        <span>{uploadingKey === `ind-${ind.id}` ? 'Uploading…' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              void handleUploadAsset(`ind-${ind.id}`, f, (url, publicId) => {
                                patchDraft((p) => ({
                                  ...p,
                                  industries: p.industries.map((item, i) =>
                                    i === idx ? { ...item, imageUrl: url, imagePublicId: publicId } : item
                                  ),
                                }));
                              });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {ind.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            patchDraft((p) => ({
                              ...p,
                              industries: p.industries.map((item, i) =>
                                i === idx ? { ...item, imageUrl: '', imagePublicId: '' } : item
                              ),
                            }))
                          }
                          className="text-[10px] font-mono text-neutral-500 hover:text-red-700 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. TWO VERTICAL BANNERS */}
      {subTab === 'banners' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {draft.verticalBanners.map((banner, idx) => (
            <div key={banner.id} className="bg-white border border-[#E5E5E5] p-6 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
                <h2 className="font-display text-base font-semibold text-black">
                  Vertical Banner #{idx + 1}
                </h2>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={banner.visible}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, visible: e.target.checked } : b
                        ),
                      }))
                    }
                    className="accent-black"
                  />
                  <span className="font-mono text-[11px] uppercase">Visible</span>
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Kicker</label>
                <input
                  type="text"
                  value={banner.kicker}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      verticalBanners: p.verticalBanners.map((b, i) =>
                        i === idx ? { ...b, kicker: e.target.value } : b
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 border border-[#DCDCDC]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Title</label>
                <input
                  type="text"
                  value={banner.title}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      verticalBanners: p.verticalBanners.map((b, i) =>
                        i === idx ? { ...b, title: e.target.value } : b
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 border border-[#DCDCDC]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={banner.description}
                  onChange={(e) =>
                    patchDraft((p) => ({
                      ...p,
                      verticalBanners: p.verticalBanners.map((b, i) =>
                        i === idx ? { ...b, description: e.target.value } : b
                      ),
                    }))
                  }
                  className="w-full px-3 py-1.5 border border-[#DCDCDC]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Button Text</label>
                  <input
                    type="text"
                    value={banner.buttonLabel}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, buttonLabel: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-1.5 border border-[#DCDCDC]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Link Action</label>
                  <select
                    value={banner.linkTarget}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx
                            ? {
                                ...b,
                                linkType: e.target.value.startsWith('studio-') ? 'section' : 'route',
                                linkTarget: e.target.value,
                              }
                            : b
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  >
                    <option value="studio-builder">Scroll to Studio Builder</option>
                    <option value="studio-measurements">Scroll to Sizing Section</option>
                    <option value="bulk-orders">Go to Bulk Orders Page</option>
                    <option value="products">Go to Shop Catalogue</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Background Hex</label>
                  <input
                    type="color"
                    value={banner.backgroundColor}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, backgroundColor: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full h-8 border border-[#DCDCDC]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Text Colour</label>
                  <input
                    type="color"
                    value={banner.textColor}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, textColor: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full h-8 border border-[#DCDCDC]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Font Family</label>
                  <select
                    value={banner.fontFamily}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, fontFamily: e.target.value as StudioFontId } : b
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  >
                    {BANNER_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Title Scale</label>
                  <select
                    value={banner.fontSize}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, fontSize: e.target.value as 'sm' | 'md' | 'lg' } : b
                        ),
                      }))
                    }
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  >
                    <option value="sm">Compact</option>
                    <option value="md">Balanced</option>
                    <option value="lg">Editorial Large</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-[#EFEFEF] flex items-center justify-between gap-2">
                <label className="px-3 py-1.5 border border-black text-[10px] font-mono uppercase cursor-pointer inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingKey === banner.id ? 'Uploading…' : 'Upload Banner Background'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void handleUploadAsset(banner.id, f, (url, publicId) => {
                          patchDraft((p) => ({
                            ...p,
                            verticalBanners: p.verticalBanners.map((b, i) =>
                              i === idx ? { ...b, imageUrl: url, imagePublicId: publicId } : b
                            ),
                          }));
                        });
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {banner.imageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft((p) => ({
                        ...p,
                        verticalBanners: p.verticalBanners.map((b, i) =>
                          i === idx ? { ...b, imageUrl: '', imagePublicId: '' } : b
                        ),
                      }))
                    }
                    className="text-[11px] font-mono text-red-700 cursor-pointer"
                  >
                    Remove Image
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 4. GARMENTS */}
      {subTab === 'garments' && (
        <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
            <h2 className="font-display text-lg font-semibold text-black">
              Garment Silhouettes &amp; Studio Mockups ({draft.garments.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                const nextGarment: CustomGarmentOption = {
                  id: `gar-${Date.now()}`,
                  name: 'New Custom Garment',
                  subtitle: 'Custom garment specifications',
                  silhouette: 'formal-shirt',
                  frontMockupUrl: '',
                  frontMockupPublicId: '',
                  backMockupUrl: '',
                  backMockupPublicId: '',
                  industryIds: draft.industries.slice(0, 2).map((i) => i.id),
                  compatibleFabricIds: draft.fabrics.slice(0, 2).map((f) => f.id),
                  compatibleColorIds: draft.colors.slice(0, 4).map((c) => c.id),
                  supportedColorZones: ['primary', 'collar', 'trim'],
                  supportedPlacements: ['left-chest', 'upper-back'],
                  supportedBrandingMethodIds: draft.brandingMethods.map((m) => m.id),
                  hasTrouserZone: false,
                  measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
                  moqNote: 'Minimum batch details confirmed on quote',
                  active: true,
                  sortOrder: draft.garments.length + 1,
                };
                patchDraft((p) => ({ ...p, garments: [...p.garments, nextGarment] }));
              }}
              className="px-3.5 py-2 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Garment
            </button>
          </div>

          <div className="space-y-4">
            {draft.garments.map((g, idx) => (
              <div key={g.id} className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-black">{g.name}</span>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={g.active}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            garments: p.garments.map((item, i) =>
                              i === idx ? { ...item, active: e.target.checked } : item
                            ),
                          }))
                        }
                        className="accent-black"
                      />
                      <span className="font-mono text-[10px] uppercase">Active</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft((p) => ({
                        ...p,
                        garments: p.garments.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 text-neutral-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={g.name}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        garments: p.garments.map((item, i) =>
                          i === idx ? { ...item, name: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Garment Name"
                    className="px-3 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                  <input
                    type="text"
                    value={g.subtitle}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        garments: p.garments.map((item, i) =>
                          i === idx ? { ...item, subtitle: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Subtitle"
                    className="px-3 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                  <select
                    value={g.silhouette}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        garments: p.garments.map((item, i) =>
                          i === idx ? { ...item, silhouette: e.target.value as GarmentSilhouette } : item
                        ),
                      }))
                    }
                    className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  >
                    {STUDIO_SILHOUETTE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mockup Uploads */}
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-neutral-500">Front Mockup:</span>
                    <label className="px-2.5 py-1 border border-black bg-white text-[10px] font-mono uppercase cursor-pointer">
                      {uploadingKey === `gfront-${g.id}` ? 'Uploading…' : g.frontMockupUrl ? 'Replace Front' : 'Upload Front'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            void handleUploadAsset(`gfront-${g.id}`, f, (url, publicId) => {
                              patchDraft((p) => ({
                                ...p,
                                garments: p.garments.map((item, i) =>
                                  i === idx ? { ...item, frontMockupUrl: url, frontMockupPublicId: publicId } : item
                                ),
                              }));
                            });
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {g.frontMockupUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          patchDraft((p) => ({
                            ...p,
                            garments: p.garments.map((item, i) =>
                              i === idx ? { ...item, frontMockupUrl: '', frontMockupPublicId: '' } : item
                            ),
                          }))
                        }
                        className="text-[10px] font-mono text-neutral-500 hover:text-red-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-neutral-500">Back Mockup:</span>
                    <label className="px-2.5 py-1 border border-black bg-white text-[10px] font-mono uppercase cursor-pointer">
                      {uploadingKey === `gback-${g.id}` ? 'Uploading…' : g.backMockupUrl ? 'Replace Back' : 'Upload Back'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            void handleUploadAsset(`gback-${g.id}`, f, (url, publicId) => {
                              patchDraft((p) => ({
                                ...p,
                                garments: p.garments.map((item, i) =>
                                  i === idx ? { ...item, backMockupUrl: url, backMockupPublicId: publicId } : item
                                ),
                              }));
                            });
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {g.backMockupUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          patchDraft((p) => ({
                            ...p,
                            garments: p.garments.map((item, i) =>
                              i === idx ? { ...item, backMockupUrl: '', backMockupPublicId: '' } : item
                            ),
                          }))
                        }
                        className="text-[10px] font-mono text-neutral-500 hover:text-red-700 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Color Zones & Placements checkboxes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Supported Colour Zones
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_COLOR_ZONES.map((z) => {
                        const checked = g.supportedColorZones.includes(z);
                        return (
                          <button
                            key={z}
                            type="button"
                            onClick={() =>
                              patchDraft((p) => ({
                                ...p,
                                garments: p.garments.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        supportedColorZones: checked
                                          ? item.supportedColorZones.filter((x) => x !== z)
                                          : [...item.supportedColorZones, z],
                                      }
                                    : item
                                ),
                              }))
                            }
                            className={`px-2 py-0.5 border text-[10px] font-mono cursor-pointer ${
                              checked ? 'bg-black text-white border-black' : 'bg-white text-neutral-600 border-[#DCDCDC]'
                            }`}
                          >
                            {z}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-mono uppercase text-neutral-500 mb-1">
                      Supported Branding Placements
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_PLACEMENT_ZONES.map((z) => {
                        const checked = g.supportedPlacements.includes(z);
                        return (
                          <button
                            key={z}
                            type="button"
                            onClick={() =>
                              patchDraft((p) => ({
                                ...p,
                                garments: p.garments.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        supportedPlacements: checked
                                          ? item.supportedPlacements.filter((x) => x !== z)
                                          : [...item.supportedPlacements, z],
                                      }
                                    : item
                                ),
                              }))
                            }
                            className={`px-2 py-0.5 border text-[10px] font-mono cursor-pointer ${
                              checked ? 'bg-black text-white border-black' : 'bg-white text-neutral-600 border-[#DCDCDC]'
                            }`}
                          >
                            {z}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. FABRICS & COLOURS */}
      {subTab === 'fabrics-colors' && (
        <div className="space-y-6">
          {/* Fabrics */}
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-lg font-semibold text-black">
                Fabric Mill Options ({draft.fabrics.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  const nextFab: CustomFabricOption = {
                    id: `fab-${Date.now()}`,
                    name: 'New Fabric Option',
                    description: 'Breathable uniform textile blend',
                    composition: '65% Polyester / 35% Cotton',
                    gsm: '200 GSM',
                    swatchImageUrl: '',
                    swatchImagePublicId: '',
                    swatchColorHex: '#383A3E',
                    compatibleGarmentIds: draft.garments.slice(0, 3).map((g) => g.id),
                    availableColorIds: draft.colors.map((c) => c.id),
                    indicativeDeltaNote: '',
                    active: true,
                    sortOrder: draft.fabrics.length + 1,
                  };
                  patchDraft((p) => ({ ...p, fabrics: [...p.fabrics, nextFab] }));
                }}
                className="px-3.5 py-2 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Fabric
              </button>
            </div>

            <div className="space-y-3">
              {draft.fabrics.map((f, idx) => (
                <div key={f.id} className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={f.active}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            fabrics: p.fabrics.map((item, i) =>
                              i === idx ? { ...item, active: e.target.checked } : item
                            ),
                          }))
                        }
                        className="accent-black"
                      />
                      <span className="font-semibold text-black">{f.name}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft((p) => ({
                          ...p,
                          fabrics: p.fabrics.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-neutral-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={f.name}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          fabrics: p.fabrics.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Fabric Name"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <input
                      type="text"
                      value={f.composition}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          fabrics: p.fabrics.map((item, i) =>
                            i === idx ? { ...item, composition: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Composition"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <input
                      type="text"
                      value={f.gsm}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          fabrics: p.fabrics.map((item, i) =>
                            i === idx ? { ...item, gsm: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="GSM Weight"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={f.swatchColorHex}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            fabrics: p.fabrics.map((item, i) =>
                              i === idx ? { ...item, swatchColorHex: e.target.value } : item
                            ),
                          }))
                        }
                        className="w-9 h-8 border border-[#DCDCDC]"
                      />
                      <label className="px-2 py-1 border border-black bg-white text-[10px] font-mono uppercase cursor-pointer">
                        {uploadingKey === `fab-${f.id}` ? 'Uploading…' : 'Swatch Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              void handleUploadAsset(`fab-${f.id}`, file, (url, publicId) => {
                                patchDraft((p) => ({
                                  ...p,
                                  fabrics: p.fabrics.map((item, i) =>
                                    i === idx ? { ...item, swatchImageUrl: url, swatchImagePublicId: publicId } : item
                                  ),
                                }));
                              });
                            }
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={f.description}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        fabrics: p.fabrics.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Short fabric description"
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                  <input
                    type="text"
                    value={f.indicativeDeltaNote}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        fabrics: p.fabrics.map((item, i) =>
                          i === idx ? { ...item, indicativeDeltaNote: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Optional indicative mill note (e.g., Heavyweight winter surcharge applies in quote)"
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Colours */}
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-lg font-semibold text-black">
                Dye Colour Palette ({draft.colors.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  const nextCol: CustomColorOption = {
                    id: `col-${Date.now()}`,
                    name: 'New Shade',
                    hex: '#2C3E50',
                    zones: ['primary', 'secondary', 'collar', 'sleeves'],
                    active: true,
                    sortOrder: draft.colors.length + 1,
                  };
                  patchDraft((p) => ({ ...p, colors: [...p.colors, nextCol] }));
                }}
                className="px-3.5 py-2 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Colour
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {draft.colors.map((c, idx) => (
                <div key={c.id} className="p-3 border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-1">
                    <input
                      type="color"
                      value={c.hex}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          colors: p.colors.map((item, i) =>
                            i === idx ? { ...item, hex: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-8 h-8 border border-[#DCDCDC] shrink-0"
                    />
                    <input
                      type="text"
                      value={c.name}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          colors: p.colors.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      className="flex-1 px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.active}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            colors: p.colors.map((item, i) =>
                              i === idx ? { ...item, active: e.target.checked } : item
                            ),
                          }))
                        }
                        className="accent-black"
                      />
                      <span className="text-[10px] font-mono uppercase">On</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft((p) => ({
                        ...p,
                        colors: p.colors.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 text-neutral-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. BRANDING & MEASUREMENT GUIDE */}
      {subTab === 'branding-sizing' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h2 className="font-display text-lg font-semibold text-black">
                Printing &amp; Embroidery Methods ({draft.brandingMethods.length})
              </h2>
              <button
                type="button"
                onClick={() => {
                  const nextMethod: CustomBrandingMethodOption = {
                    id: `method-${Date.now()}`,
                    name: 'New Branding Method',
                    description: 'Durable uniform application method',
                    bestFor: 'Logos & Department Text',
                    minQuantityNote: '25 pcs minimum',
                    active: true,
                    sortOrder: draft.brandingMethods.length + 1,
                  };
                  patchDraft((p) => ({ ...p, brandingMethods: [...p.brandingMethods, nextMethod] }));
                }}
                className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Method
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {draft.brandingMethods.map((m, idx) => (
                <div key={m.id} className="p-3.5 border border-[#E5E5E5] bg-[#FAFAFA] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={m.active}
                        onChange={(e) =>
                          patchDraft((p) => ({
                            ...p,
                            brandingMethods: p.brandingMethods.map((item, i) =>
                              i === idx ? { ...item, active: e.target.checked } : item
                            ),
                          }))
                        }
                        className="accent-black"
                      />
                      <span className="font-semibold text-black">{m.name}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        patchDraft((p) => ({
                          ...p,
                          brandingMethods: p.brandingMethods.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-neutral-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          brandingMethods: p.brandingMethods.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Method Name"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <input
                      type="text"
                      value={m.bestFor}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          brandingMethods: p.brandingMethods.map((item, i) =>
                            i === idx ? { ...item, bestFor: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Best For"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                    <input
                      type="text"
                      value={m.minQuantityNote}
                      onChange={(e) =>
                        patchDraft((p) => ({
                          ...p,
                          brandingMethods: p.brandingMethods.map((item, i) =>
                            i === idx ? { ...item, minQuantityNote: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="MOQ Note"
                      className="px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={m.description}
                    onChange={(e) =>
                      patchDraft((p) => ({
                        ...p,
                        brandingMethods: p.brandingMethods.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        ),
                      }))
                    }
                    placeholder="Description"
                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5E5E5] p-6 space-y-4 text-xs">
            <h2 className="font-display text-lg font-semibold text-black border-b border-[#EFEFEF] pb-3">
              Measurement Guide Modal Content
            </h2>
            <div>
              <label className="block font-medium text-black mb-1">Guide Title</label>
              <input
                type="text"
                value={draft.measurementGuide.title}
                onChange={(e) =>
                  patchDraft((p) => ({
                    ...p,
                    measurementGuide: { ...p.measurementGuide, title: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 border border-[#DCDCDC]"
              />
            </div>
            <div>
              <label className="block font-medium text-black mb-1">Instructions</label>
              <textarea
                rows={5}
                value={draft.measurementGuide.instructions}
                onChange={(e) =>
                  patchDraft((p) => ({
                    ...p,
                    measurementGuide: { ...p.measurementGuide, instructions: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 border border-[#DCDCDC]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {draft.measurementGuide.guideImageUrl && (
                <img
                  src={draft.measurementGuide.guideImageUrl}
                  alt="Measurement guide"
                  className="w-20 h-20 object-contain border border-[#E5E5E5] bg-[#FAFAFA]"
                />
              )}
              <label className="px-3.5 py-2 border border-black text-[11px] font-mono uppercase cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingKey === 'measure-guide' ? 'Uploading…' : 'Upload Measurement Diagram'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void handleUploadAsset('measure-guide', f, (url, publicId) => {
                        patchDraft((p) => ({
                          ...p,
                          measurementGuide: {
                            ...p.measurementGuide,
                            guideImageUrl: url,
                            guideImagePublicId: publicId,
                          },
                        }));
                      });
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {draft.measurementGuide.guideImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    patchDraft((p) => ({
                      ...p,
                      measurementGuide: { ...p.measurementGuide, guideImageUrl: '', guideImagePublicId: '' },
                    }))
                  }
                  className="text-[11px] font-mono text-red-700 cursor-pointer"
                >
                  Remove Diagram
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Save confirmation pill */}
      {!dirty && draft.updatedAt && (
        <p className="text-[11px] font-mono text-neutral-500 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-700" />
          <span>Synced to Firestore (last saved {new Date(draft.updatedAt).toLocaleString()}).</span>
        </p>
      )}
    </div>
  );
};
