import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  LayoutTemplate,
  Monitor,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import {
  DEFAULT_HOMEPAGE_LAYOUT,
  normalizeHomepageLayoutConfig,
} from '../../config/storefrontStudio';
import { saveHomepageLayoutConfigToFirestore } from '../../lib/firestoreService';
import {
  AdminTab,
  BrandSettings,
  Category,
  HeroBanner,
  HomepageLayoutConfig,
  HomepageSectionConfig,
  HomepageSectionId,
  Product,
} from '../../types';

interface HomepageLayoutStudioPanelProps {
  brandSettings: BrandSettings;
  banners: HeroBanner[];
  categories: Category[];
  products: Product[];
  onNavigateTab: (tab: AdminTab) => void;
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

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

export const HomepageLayoutStudioPanel: React.FC<HomepageLayoutStudioPanelProps> = ({
  brandSettings,
  banners,
  categories,
  products,
  onNavigateTab,
  onNotify,
  onDirtyChange,
}) => {
  const savedLayout = useMemo(
    () => normalizeHomepageLayoutConfig(brandSettings.homepageLayout),
    [brandSettings.homepageLayout]
  );

  const [draft, setDraft] = useState<HomepageLayoutConfig>(savedLayout);
  const [expandedId, setExpandedId] = useState<HomepageSectionId | null>('shop-by-category');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedLayout),
    [draft, savedLayout]
  );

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

  const handleSave = async () => {
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const normalized = normalizeHomepageLayoutConfig(draft);
      await saveHomepageLayoutConfigToFirestore(normalized);
      setDraft(normalized);
      const msg = 'Homepage Layout saved and published to the live storefront.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save Homepage Layout.'
      );
    } finally {
      setSaving(false);
    }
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
              <span>Storefront Studio · Page Architecture</span>
            </div>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-black">
              Homepage Layout Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Reorder homepage sections via drag-and-drop, toggle section visibility, customize
              titles and layouts, and preview the exact page flow across Desktop, Tablet, and Mobile
              before publishing.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
              <span>{saving ? 'Saving...' : 'Save Homepage Layout'}</span>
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
                Cancel Changes
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
              {visibleCount} of {draft.sections.length} sections visible
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmResetOpen(true)}
              className="px-3.5 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Layout</span>
            </button>
          </div>
        </div>

        {isDirty && !saveMessage && (
          <div className="px-4 py-2.5 bg-[#FAFAFA] border border-black/15 text-xs text-neutral-700">
            Unsaved layout changes are active in the preview below. Click{' '}
            <strong className="text-black">Save Homepage Layout</strong> to publish to visitors.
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

      {/* Main Split Workspace: Section Stack + Live Flow Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: Reorderable Section Manager */}
        <div className="xl:col-span-7 bg-white border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
          <div className="px-5 py-4 bg-[#FAFAFA] flex items-center justify-between">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Drag or Use Arrows to Reorder
              </p>
              <h2 className="font-display text-sm font-semibold text-black">
                Homepage Section Stack
              </h2>
            </div>
            <span className="text-[10px] font-mono uppercase text-neutral-400">
              Top → Bottom
            </span>
          </div>

          {draft.sections.map((section, idx) => {
            const isExpanded = expandedId === section.id;
            const layoutChoices = SECTION_LAYOUT_CHOICES[section.id];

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
                        {section.title || section.subtitle}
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
                    {/* Quick Link for Dedicated Studios */}
                    {section.id === 'hero-banner' && (
                      <div className="p-3 bg-white border border-[#E5E5E5] flex items-center justify-between gap-3">
                        <p className="text-xs text-neutral-600">
                          Manage banner slides, desktop/mobile imagery, typography, and buttons in
                          Homepage Banners.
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
                          Select specific products, reorder items, pick from 5 layouts, and
                          customize card fields in Featured Products Studio.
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

                    {section.id !== 'hero-banner' && section.id !== 'featured-products' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-1">
                            Kicker
                          </label>
                          <input
                            type="text"
                            value={section.kicker || ''}
                            onChange={(e) =>
                              updateSection(section.id, (s) => ({ ...s, kicker: e.target.value }))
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
                              updateSection(section.id, (s) => ({ ...s, subtitle: e.target.value }))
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

                    {/* Category Selector for Shop by Category */}
                    {section.id === 'shop-by-category' && activeCategories.length > 0 && (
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
                                const pinned = (section.selectedProductIds || []).includes(prod.id);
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
                  </div>
                )}
              </div>
            );
          })}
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

          <div className="p-4 bg-[#EFEFEF] flex justify-center max-h-[640px] overflow-y-auto">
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
                              Hero Banner
                            </p>
                            <p className="text-xs font-display font-semibold leading-tight truncate">
                              {activeBanner?.headline || 'Uniforms That Define Your Identity.'}
                            </p>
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
                            {[0, 1, 2].slice(0, previewViewport === 'mobile' ? 2 : 3).map((i) => (
                              <div key={i} className="aspect-[4/5] bg-[#161616] p-1.5 flex items-end">
                                <div className="w-2/3 h-1 bg-white/70" />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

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
                              : [{ id: '1', name: 'Formal' }, { id: '2', name: 'Corporate' }, { id: '3', name: 'Industrial' }, { id: '4', name: 'Hospitality' }]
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
                            {[0, 1, 2, 3].slice(0, previewViewport === 'mobile' ? 2 : 4).map((i) => (
                              <div key={i} className="space-y-1">
                                <div className="aspect-[3/4] bg-[#F4F4F4] border border-[#ECECEC]" />
                                <div className="h-1.5 w-3/4 bg-neutral-800" />
                                <div className="h-1 w-1/2 bg-neutral-300" />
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
