import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Monitor,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_FEATURED_PRODUCTS_CONFIG,
  normalizeFeaturedProductsConfig,
} from '../../config/storefrontStudio';
import { formatINR } from '../../data/mockData';
import { saveFeaturedProductsConfigToFirestore } from '../../lib/firestoreService';
import {
  BrandSettings,
  Category,
  FeaturedProductsConfig,
  FeaturedProductsLayout,
  Product,
  ProductAspectRatioOption,
} from '../../types';
import { FeaturedProductsSection } from '../FeaturedProductsSection';
import { GarmentVisual } from '../GarmentVisual';

interface FeaturedProductsStudioPanelProps {
  brandSettings: BrandSettings;
  products: Product[];
  categories: Category[];
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const LAYOUT_OPTIONS: {
  id: FeaturedProductsLayout;
  name: string;
  desc: string;
}[] = [
  {
    id: 'grid',
    name: 'Premium Product Grid',
    desc: 'Balanced multi-column merchandising grid with configurable columns.',
  },
  {
    id: 'carousel',
    name: 'Horizontal Carousel',
    desc: 'Swipeable horizontal showcase with arrow controls for dense catalogs.',
  },
  {
    id: 'editorial',
    name: 'Editorial Collection',
    desc: 'Asymmetrical fashion lookbook rhythm mixing wide hero frames and tiles.',
  },
  {
    id: 'hero-feature',
    name: 'Hero Feature + Grid',
    desc: 'One flagship spotlight garment paired alongside four supporting styles.',
  },
  {
    id: 'minimal',
    name: 'Minimal Showcase',
    desc: 'Quiet gallery presentation focusing purely on silhouette, title, and price.',
  },
];

export const FeaturedProductsStudioPanel: React.FC<FeaturedProductsStudioPanelProps> = ({
  brandSettings,
  products,
  categories,
  onNotify,
  onDirtyChange,
}) => {
  const savedConfig = useMemo(
    () => normalizeFeaturedProductsConfig(brandSettings.featuredProducts),
    [brandSettings.featuredProducts]
  );

  const [draft, setDraft] = useState<FeaturedProductsConfig>(savedConfig);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('all');
  const [cardOptionsOpen, setCardOptionsOpen] = useState(true);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedConfig),
    [draft, savedConfig]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  // Sync from Firestore when external updates arrive and admin has no local unsaved draft
  useEffect(() => {
    if (!isDirty) {
      setDraft(savedConfig);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedConfig]);

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const selectedIds = useMemo(
    () => new Set(draft.items.map((item) => item.productId)),
    [draft.items]
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogCategory !== 'all' && p.categorySlug !== catalogCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
      );
    });
  }, [products, catalogSearch, catalogCategory]);

  const addProductToFeatured = (productId: string) => {
    if (selectedIds.has(productId)) return;
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          productId,
          enabled: true,
          sortOrder: prev.items.length + 1,
        },
      ],
    }));
  };

  const removeFeaturedItem = (productId: string) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      items: prev.items
        .filter((i) => i.productId !== productId)
        .map((i, idx) => ({ ...i, sortOrder: idx + 1 })),
    }));
  };

  const toggleItemEnabled = (productId: string) => {
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.productId === productId ? { ...i, enabled: !i.enabled } : i
      ),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.items.length) return;
    setSaveMessage(null);
    setDraft((prev) => {
      const copy = [...prev.items];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return {
        ...prev,
        items: copy.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
      };
    });
  };

  const handleDropItem = (dropIdx: number) => {
    if (dragIndex === null || dragIndex === dropIdx) {
      setDragIndex(null);
      return;
    }
    setSaveMessage(null);
    setDraft((prev) => {
      const copy = [...prev.items];
      const [moved] = copy.splice(dragIndex, 1);
      copy.splice(dropIdx, 0, moved);
      return {
        ...prev,
        items: copy.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
      };
    });
    setDragIndex(null);
  };

  const handleAutoPopulateFeatured = () => {
    const published = products.filter((p) => p.published);
    const preferred = published.filter((p) => p.featured);
    const source = (preferred.length > 0 ? preferred : published).slice(0, draft.maxDisplay);
    if (source.length === 0) return;
    setSaveMessage(null);
    setDraft((prev) => ({
      ...prev,
      items: source.map((p, idx) => ({
        productId: p.id,
        enabled: true,
        sortOrder: idx + 1,
      })),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const normalized = normalizeFeaturedProductsConfig(draft);
      await saveFeaturedProductsConfigToFirestore(normalized);
      setDraft(normalized);
      const msg = 'Featured Products Studio settings saved and live on the storefront.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save Featured Products configuration.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setConfirmResetOpen(false);
    setSaving(true);
    setErrorMessage(null);
    try {
      await saveFeaturedProductsConfigToFirestore(DEFAULT_FEATURED_PRODUCTS_CONFIG);
      setDraft(DEFAULT_FEATURED_PRODUCTS_CONFIG);
      const msg = 'Featured Products Studio reset to default configuration.';
      setSaveMessage(msg);
      onNotify(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not reset Featured Products configuration.'
      );
    } finally {
      setSaving(false);
    }
  };

  const enabledPublishedCount = draft.items.filter((item) => {
    const p = productById.get(item.productId);
    return item.enabled && p && p.published;
  }).length;

  return (
    <div className="space-y-6">
      {/* Top Studio Header & Actions */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
              Storefront Studio · Merchandising
            </p>
            <h1 className="mt-1 font-display text-xl sm:text-2xl font-semibold text-black">
              Featured Products Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-600 max-w-2xl leading-relaxed">
              Curate exact products from your live Firestore catalog, control their display order,
              choose from five merchandising layouts, and fine-tune every card element before
              publishing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSaveMessage(null);
                setDraft((prev) => ({ ...prev, visible: !prev.visible }));
              }}
              aria-pressed={draft.visible}
              className={`px-3.5 py-2 border text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                draft.visible
                  ? 'border-black bg-black text-white'
                  : 'border-[#D4D4D4] bg-white text-neutral-700 hover:border-black'
              }`}
            >
              {draft.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{draft.visible ? 'Section Visible' : 'Section Hidden'}</span>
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
              <span>{saving ? 'Saving...' : 'Save & Publish'}</span>
            </button>

            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setDraft(savedConfig);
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
              {draft.items.length > 0
                ? `${enabledPublishedCount} live curated of ${draft.items.length} selected`
                : 'Auto-curated mode (uses Trending / Featured tabs)'}
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmResetOpen(true)}
              className="px-3.5 py-2 border border-[#DCDCDC] text-xs font-medium text-neutral-700 hover:border-black hover:text-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        {isDirty && !saveMessage && (
          <div className="px-4 py-2.5 bg-[#FAFAFA] border border-black/15 text-xs text-neutral-700">
            You have unsaved changes in Featured Products Studio. Review the live preview below and
            click <strong className="text-black">Save &amp; Publish</strong> to apply.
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

      {/* Section Copy & 5 Layout Styles */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#EFEFEF] pb-3">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Section Copy &amp; Limit
            </p>
            <h2 className="mt-0.5 font-display text-base font-semibold text-black">
              Header &amp; Display Count
            </h2>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1">
                Kicker Label
              </label>
              <input
                type="text"
                value={draft.kicker}
                onChange={(e) => setDraft((prev) => ({ ...prev, kicker: e.target.value }))}
                placeholder="e.g., Curated Selection"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1">
                Section Title
              </label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Trending & Featured Apparel"
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 mb-1">
                Section Subtitle (Optional)
              </label>
              <textarea
                rows={2}
                value={draft.subtitle}
                onChange={(e) => setDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="Short editorial line under the heading..."
                className="w-full px-3 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500">
                  Max Products Displayed
                </label>
                <span className="text-xs font-mono font-semibold text-black tabular-nums">
                  {draft.maxDisplay} products
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={16}
                value={draft.maxDisplay}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, maxDisplay: Number(e.target.value) }))
                }
                className="w-full accent-black cursor-pointer"
              />
            </div>

            <div className="pt-3 border-t border-[#EFEFEF] space-y-2.5">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Interactive Filter Tabs
              </p>
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span>Show Category Filter Tabs</span>
                <input
                  type="checkbox"
                  checked={draft.showCategoryFilters}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showCategoryFilters: e.target.checked }))
                  }
                  className="accent-black"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
                <span>Show Trending / Featured Tabs (Auto Mode)</span>
                <input
                  type="checkbox"
                  checked={draft.showCollectionTabs}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showCollectionTabs: e.target.checked }))
                  }
                  className="accent-black"
                />
              </label>

              {draft.showCategoryFilters && categories.length > 0 && (
                <div className="pt-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-mono uppercase text-neutral-500">
                      Tabs Shown (Empty = All Active)
                    </span>
                    {draft.selectedFilterCategorySlugs.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, selectedFilterCategorySlugs: [] }))
                        }
                        className="text-[10px] font-mono text-neutral-500 hover:text-black cursor-pointer"
                      >
                        Reset All
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                    {categories
                      .filter((c) => c.visible && c.active !== false)
                      .map((cat) => {
                        const checked = draft.selectedFilterCategorySlugs.includes(cat.slug);
                        return (
                          <label
                            key={cat.id}
                            className={`px-2 py-1 border text-[11px] flex items-center gap-1.5 cursor-pointer ${
                              checked
                                ? 'border-black bg-[#FAFAFA] text-black font-medium'
                                : 'border-[#E5E5E5] text-neutral-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  selectedFilterCategorySlugs: checked
                                    ? prev.selectedFilterCategorySlugs.filter((s) => s !== cat.slug)
                                    : [...prev.selectedFilterCategorySlugs, cat.slug],
                                }))
                              }
                              className="accent-black shrink-0"
                            />
                            <span className="truncate">{cat.name}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 5 Layout Selector Cards */}
        <div className="xl:col-span-7 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[#EFEFEF] pb-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Section Layout
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-black">
                Choose Merchandising Layout
              </h2>
            </div>
            <span className="text-[11px] font-mono text-neutral-500 uppercase">5 Templates</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LAYOUT_OPTIONS.map((opt) => {
              const active = draft.layout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, layout: opt.id }))}
                  aria-pressed={active}
                  className={`text-left p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    active
                      ? 'border-black bg-[#FAFAFA] ring-1 ring-black'
                      : 'border-[#E5E5E5] bg-white hover:border-neutral-400'
                  }`}
                >
                  {/* Mini Wireframe Schematic */}
                  <div className="h-12 w-full bg-white border border-[#ECECEC] p-1.5">
                    {opt.id === 'grid' && (
                      <div className="grid grid-cols-4 gap-1 h-full">
                        {[0, 1, 2, 3].map((i) => (
                          <div key={i} className="bg-neutral-200 h-full" />
                        ))}
                      </div>
                    )}
                    {opt.id === 'carousel' && (
                      <div className="flex gap-1 h-full overflow-hidden">
                        <div className="bg-neutral-300 w-1/3 h-full shrink-0" />
                        <div className="bg-neutral-200 w-1/3 h-full shrink-0" />
                        <div className="bg-neutral-200 w-1/3 h-full shrink-0" />
                        <div className="bg-neutral-100 w-1/5 h-full shrink-0" />
                      </div>
                    )}
                    {opt.id === 'editorial' && (
                      <div className="grid grid-cols-4 gap-1 h-full">
                        <div className="col-span-2 bg-neutral-300 h-full" />
                        <div className="col-span-1 bg-neutral-200 h-full" />
                        <div className="col-span-1 bg-neutral-200 h-full" />
                      </div>
                    )}
                    {opt.id === 'hero-feature' && (
                      <div className="grid grid-cols-2 gap-1 h-full">
                        <div className="bg-neutral-800 h-full" />
                        <div className="grid grid-cols-2 grid-rows-2 gap-1 h-full">
                          <div className="bg-neutral-200" />
                          <div className="bg-neutral-200" />
                          <div className="bg-neutral-200" />
                          <div className="bg-neutral-200" />
                        </div>
                      </div>
                    )}
                    {opt.id === 'minimal' && (
                      <div className="grid grid-cols-3 gap-2 h-full px-1">
                        <div className="bg-neutral-100 border border-neutral-300 h-full" />
                        <div className="bg-neutral-100 border border-neutral-300 h-full" />
                        <div className="bg-neutral-100 border border-neutral-300 h-full" />
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-black">{opt.name}</span>
                      {active && <Check className="w-3.5 h-3.5 text-black shrink-0" />}
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-500 leading-snug">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Product Curation & Drag Ordering */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Firestore Catalog Picker */}
        <div className="xl:col-span-6 bg-white border border-[#E5E5E5] flex flex-col">
          <div className="p-5 border-b border-[#EFEFEF] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Real Firestore Catalog
                </p>
                <h2 className="mt-0.5 font-display text-base font-semibold text-black">
                  Select Products to Feature
                </h2>
              </div>
              <button
                type="button"
                onClick={handleAutoPopulateFeatured}
                className="px-3 py-1.5 border border-[#D4D4D4] hover:border-black text-[11px] font-medium text-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                <span>Auto-Fill Featured</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search by product name or SKU..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>
              <select
                value={catalogCategory}
                onChange={(e) => setCatalogCategory(e.target.value)}
                aria-label="Filter catalog by category"
                className="px-3 py-2 text-xs border border-[#D4D4D4] bg-white focus:border-black focus:outline-none cursor-pointer"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-[#F2F2F2] max-h-[420px] overflow-y-auto">
            {filteredCatalog.length === 0 ? (
              <div className="p-8 text-center text-xs text-neutral-500">
                No products matched your search criteria.
              </div>
            ) : (
              filteredCatalog.map((prod) => {
                const isAdded = selectedIds.has(prod.id);
                return (
                  <div
                    key={prod.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#FAFAFA]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-14 bg-[#F5F5F5] border border-[#EFEFEF] shrink-0 overflow-hidden">
                        <GarmentVisual
                          silhouette={prod.silhouette}
                          colorHex={prod.colors[0]?.hex}
                          imageUrl={prod.images?.[0] || prod.imageUrl}
                          alt={prod.name}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-black truncate">{prod.name}</p>
                        <p className="text-[10px] font-mono text-neutral-500 truncate mt-0.5">
                          {prod.sku} · {prod.categoryName} ·{' '}
                          <span className="tabular-nums">
                            {formatINR(prod.price, brandSettings.currencySymbol)}
                          </span>
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-[10px] font-mono uppercase">
                          {!prod.published && (
                            <span className="text-amber-700">Draft</span>
                          )}
                          {prod.stock <= 0 && (
                            <span className="text-neutral-500">Made to Order</span>
                          )}
                          {prod.featured && (
                            <span className="text-black">Flagged Featured</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        isAdded ? removeFeaturedItem(prod.id) : addProductToFeatured(prod.id)
                      }
                      className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.1em] border inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                        isAdded
                          ? 'bg-black text-white border-black hover:bg-neutral-800'
                          : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Ordered Curated Queue */}
        <div className="xl:col-span-6 bg-white border border-[#E5E5E5] flex flex-col">
          <div className="p-5 border-b border-[#EFEFEF] flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Active Display Sequence
              </p>
              <h2 className="mt-0.5 font-display text-base font-semibold text-black">
                Curated Featured Queue ({draft.items.length})
              </h2>
            </div>

            {draft.items.length > 0 && (
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, items: [] }))}
                className="text-[11px] font-mono uppercase tracking-[0.1em] text-neutral-500 hover:text-black cursor-pointer"
              >
                Clear List
              </button>
            )}
          </div>

          {draft.items.length === 0 ? (
            <div className="p-8 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-black">Automatic Merchandising Active</p>
              <p className="text-xs text-neutral-500 max-w-sm leading-relaxed">
                When no specific products are queued here, the storefront displays interactive
                Trending, Featured, New Arrivals, and Best Sellers tabs automatically. Add products
                from the left to lock in a hand-curated lineup.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#F2F2F2] max-h-[420px] overflow-y-auto">
              {draft.items.map((item, idx) => {
                const prod = productById.get(item.productId);
                const isUnavailable = !prod || !prod.published;
                return (
                  <div
                    key={item.productId}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropItem(idx)}
                    className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                      dragIndex === idx ? 'bg-[#F5F5F5]' : 'bg-white hover:bg-[#FAFAFA]'
                    } ${!item.enabled ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        title="Drag to reorder"
                        className="text-neutral-400 hover:text-black cursor-grab shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <span className="text-[10px] font-mono text-neutral-400 tabular-nums w-5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {prod ? (
                        <div className="w-10 h-12 bg-[#F5F5F5] border border-[#EFEFEF] shrink-0 overflow-hidden">
                          <GarmentVisual
                            silhouette={prod.silhouette}
                            colorHex={prod.colors[0]?.hex}
                            imageUrl={prod.images?.[0] || prod.imageUrl}
                            alt={prod.name}
                          />
                        </div>
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-black truncate">
                          {prod ? prod.name : `Deleted Product (${item.productId})`}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10px] font-mono text-neutral-500">
                          {prod && <span>{prod.sku}</span>}
                          {isUnavailable && (
                            <span className="inline-flex items-center gap-1 text-amber-700">
                              <AlertTriangle className="w-3 h-3" />
                              {prod ? 'Draft (hidden on storefront)' : 'Missing'}
                            </span>
                          )}
                          {prod && prod.stock <= 0 && (
                            <span className="text-neutral-500">Out of stock</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        aria-label="Move product up"
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        aria-label="Move product down"
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleItemEnabled(item.productId)}
                        title={item.enabled ? 'Disable in featured section' : 'Enable in featured section'}
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-black inline-flex items-center justify-center cursor-pointer"
                      >
                        {item.enabled ? (
                          <Eye className="w-3.5 h-3.5 text-black" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-neutral-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFeaturedItem(item.productId)}
                        aria-label="Remove product"
                        className="w-7 h-7 border border-[#E5E5E5] hover:border-red-600 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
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
      </div>

      {/* Collapsible Product Card Customization */}
      <div className="bg-white border border-[#E5E5E5]">
        <button
          type="button"
          onClick={() => setCardOptionsOpen((v) => !v)}
          className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#FAFAFA]"
        >
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-black" />
            <div>
              <h2 className="font-display text-base font-semibold text-black">
                Product Card Customization
              </h2>
              <p className="text-xs text-neutral-500">
                Toggle card metadata, aspect ratios, spacing, and responsive column counts.
              </p>
            </div>
          </div>
          {cardOptionsOpen ? (
            <ChevronUp className="w-4 h-4 text-neutral-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-neutral-500" />
          )}
        </button>

        {cardOptionsOpen && (
          <div className="px-5 sm:px-6 pb-6 pt-4 border-t border-[#EFEFEF] grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Visibility Toggles */}
            <div className="lg:col-span-6 space-y-3">
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                Visible Card Elements
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(
                  [
                    { key: 'showPrice', label: 'Price' },
                    { key: 'showSalePrice', label: 'Sale Price' },
                    { key: 'showBadges', label: 'Badges / Tags' },
                    { key: 'showSku', label: 'SKU Code' },
                    { key: 'showCategory', label: 'Category' },
                    { key: 'showQuickView', label: 'Quick View' },
                    { key: 'showWishlist', label: 'Wishlist Heart' },
                  ] as const
                ).map((item) => {
                  const checked = draft.cardOptions[item.key];
                  return (
                    <label
                      key={item.key}
                      className={`px-3 py-2.5 border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        checked ? 'border-black bg-[#FAFAFA] text-black' : 'border-[#E5E5E5] text-neutral-600'
                      }`}
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            cardOptions: {
                              ...prev.cardOptions,
                              [item.key]: e.target.checked,
                            },
                          }))
                        }
                        className="accent-black cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Frame & Grid Controls */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Image Aspect Ratio
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['3/4', '4/5', '1/1', '4/3'] as ProductAspectRatioOption[]).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          cardOptions: { ...prev.cardOptions, imageAspectRatio: ratio },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.cardOptions.imageAspectRatio === ratio
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Card Spacing
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['tight', 'normal', 'spacious'] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          cardOptions: { ...prev.cardOptions, cardSpacing: sp },
                        }))
                      }
                      className={`py-2 text-xs capitalize border cursor-pointer ${
                        draft.cardOptions.cardSpacing === sp
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Desktop Columns
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {([2, 3, 4, 5] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          cardOptions: { ...prev.cardOptions, desktopColumns: cols },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.cardOptions.desktopColumns === cols
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {cols} Col
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-1.5">
                  Mobile Columns
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {([1, 2] as const).map((cols) => (
                    <button
                      key={cols}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          cardOptions: { ...prev.cardOptions, mobileColumns: cols },
                        }))
                      }
                      className={`py-2 text-xs font-mono border cursor-pointer ${
                        draft.cardOptions.mobileColumns === cols
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {cols} {cols === 1 ? 'Column' : 'Columns'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Responsive Storefront Preview */}
      <div className="bg-white border border-[#E5E5E5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E5E5] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
              Live Storefront Preview
            </p>
            <h2 className="font-display text-sm font-semibold text-black">
              {LAYOUT_OPTIONS.find((l) => l.id === draft.layout)?.name} ·{' '}
              {draft.visible ? 'Visible' : 'Hidden on Homepage'}
            </h2>
          </div>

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
        </div>

        <div className="p-4 sm:p-6 bg-[#EFEFEF] flex justify-center">
          <div
            className={`w-full bg-white border border-black/15 shadow-sm overflow-hidden transition-all duration-300 ${
              previewViewport === 'mobile'
                ? 'max-w-[390px]'
                : previewViewport === 'tablet'
                  ? 'max-w-[768px]'
                  : 'max-w-full'
            }`}
          >
            {!draft.visible ? (
              <div className="py-16 px-6 text-center text-xs text-neutral-500">
                Featured Products section is currently toggled <strong>Hidden</strong>. Toggle{' '}
                <strong>Section Visible</strong> above to display it on the homepage.
              </div>
            ) : (
              <FeaturedProductsSection
                config={draft}
                products={products}
                categories={categories}
                currencySymbol={brandSettings.currencySymbol}
                onSelectProduct={() => {}}
                onQuickView={() => {}}
                onQuickAdd={() => {}}
                onNavigate={() => {}}
                previewViewport={previewViewport}
              />
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Reset */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
              <h3 className="font-display text-base font-semibold text-black">
                Reset Featured Products Studio?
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
              This will restore the default Featured Products layout, clear any manual product
              queue (reverting to automatic Trending/Featured tabs), and reset card display options.
              Your Firestore products will not be affected.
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
                onClick={() => void handleResetDefault()}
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
