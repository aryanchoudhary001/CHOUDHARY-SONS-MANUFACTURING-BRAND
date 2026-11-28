import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Italic,
  Layout,
  Monitor,
  MousePointerClick,
  Plus,
  Sliders,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import {
  BannerAlign,
  BannerAspectRatio,
  BannerButtonConfig,
  BannerButtonLayout,
  BannerButtonSize,
  BannerButtonStyle,
  BannerClickAction,
  BannerConfig,
  BannerDestinationType,
  BannerFontFamily,
  BannerFontWeight,
  BannerImageFit,
  BannerImagePosition,
  BannerLayoutMode,
  BannerMotionMode,
  BannerPanelConfig,
  BannerTemplateItem,
  BannerTextElementConfig,
  BannerVerticalPosition,
  BannerWidthMode,
  BrandSettings,
  Category,
  HeroBanner,
  PageDesignKey,
  PageRoute,
  Product,
} from '../../types';
import {
  createDefaultBannerConfig,
  createDefaultBannerMotion,
  createDefaultBannerPanel,
  createDefaultButton,
  createDefaultTextElement,
  INTERNAL_BANNER_ROUTES,
  isValidBannerUrl,
  isValidDestination,
  resolveBannerConfig,
  VALID_INTERNAL_ROUTE_SET,
} from '../../lib/bannerUtils';
import { BUILT_IN_BANNER_TEMPLATES } from '../../lib/bannerTemplates';
import { PAGE_LAYOUT_CATALOG, STUDIO_FONTS } from '../../config/storefrontStudio';
import { deleteImageFromCloudinary } from '../../lib/cloudinary';
import { BannerSlideView, BannerViewport } from '../HeroBannerShowcase';
import { CloudinaryImagePickerModal } from './CloudinaryImagePickerModal';

export interface BannerSavePayload {
  id?: string;
  kicker: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaRoute: PageRoute;
  secondaryCtaLabel: string;
  secondaryCtaRoute: PageRoute;
  theme: 'dark' | 'light';
  imageUrl?: string;
  imagePublicId?: string;
  mobileImageUrl?: string;
  mobileImagePublicId?: string;
  bannerConfig: BannerConfig;
  active: boolean;
  sortOrder: number;
}

interface BannerBuilderModalProps {
  banner: HeroBanner | null;
  isNew: boolean;
  defaultSortOrder: number;
  onClose: () => void;
  onSave: (payload: BannerSavePayload, isNew: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
  products?: Product[];
  categories?: Category[];
  banners?: HeroBanner[];
  brandSettings?: BrandSettings;
  savedTemplates?: BannerTemplateItem[];
  onSaveTemplate?: (tpl: BannerTemplateItem) => Promise<void>;
}

type EditorTab = 'layout' | 'image' | 'text' | 'buttons' | 'motion' | 'responsive';
type CoreTextKey = 'kicker' | 'headline' | 'description' | 'supportingText' | 'promotionalText' | 'footerText';

const TEXT_ELEMENT_META: { key: CoreTextKey; label: string; placeholder: string; multiline?: boolean }[] = [
  {
    key: 'kicker',
    label: 'Kicker / Eyebrow Label',
    placeholder: 'e.g., CHOUDHARY & SONS · SEASON 2026',
  },
  {
    key: 'headline',
    label: 'Main Headline',
    placeholder: 'e.g., Uniforms That Define Your Identity.',
  },
  {
    key: 'description',
    label: 'Description / Subheadline',
    placeholder: 'Short editorial subheadline or campaign overview...',
    multiline: true,
  },
  {
    key: 'supportingText',
    label: 'Supporting Detail Copy',
    placeholder: 'e.g., Direct from our manufacturing floor · Custom logo embroidery & size grading',
    multiline: true,
  },
  {
    key: 'promotionalText',
    label: 'Promotional Badge / Highlight Line',
    placeholder: 'e.g., MOQ 25+ UNITS · FREE SWATCH KIT ON BULK ORDERS',
  },
  {
    key: 'footerText',
    label: 'Footer / Caption Note',
    placeholder: 'e.g., PAN-INDIA & EXPORT INSTITUTIONAL DISPATCH',
  },
];

const LAYOUT_OPTIONS: { value: BannerLayoutMode; label: string; desc: string }[] = [
  { value: 'full-hero', label: 'Full-Width Hero', desc: 'High-impact architectural hero with full backdrop & CTAs.' },
  { value: 'text-overlay', label: 'Text Overlay on Image', desc: 'Photo backdrop with adjustable scrim and positioned copy.' },
  { value: 'split', label: 'Split Banner (Text + Image)', desc: 'Editorial 50/50 split combining copy and photography.' },
  { value: 'three-panel', label: '3-Image Editorial Grid', desc: 'SNITCH-inspired 3-column clickable lookbook panels.' },
  { value: 'four-panel', label: '4-Image Lookbook Showcase', desc: 'Four vertical clickable panels for collections or categories.' },
  { value: 'horizontal-promo', label: 'Horizontal Strip Promo', desc: 'Sleek compact campaign strip between storefront sections.' },
  { value: 'editorial-large', label: 'Large Editorial Feature', desc: 'Balanced editorial campaign banner with rich typography.' },
  { value: 'image-with-text', label: 'Image with Text Below', desc: 'Clean image framed cleanly above editorial copy.' },
  { value: 'image-only', label: 'Image Only (Zero Text)', desc: 'Pure visual photography — hides all text overlays & buttons.' },
  { value: 'text-only', label: 'Text-Only Editorial Strip', desc: 'Pure typographic statement banner with custom background.' },
  { value: 'showcase', label: 'Product / Collection Showcase', desc: 'Copy on left paired with featured visual card on right.' },
  { value: 'custom-grid', label: 'Custom Multi-Panel Grid', desc: 'Flexible 2–4 clickable photo panels.' },
  { value: 'custom-aspect', label: 'Custom Aspect Frame', desc: 'Maintains exact locked aspect ratio (16/9, 4/3, 3/4, 1/1).' },
  { value: 'custom', label: 'Custom Freeform Regions', desc: 'Independent top, center, and bottom text zones.' },
];

const DESTINATION_TYPE_OPTIONS: { value: BannerDestinationType; label: string }[] = [
  { value: 'none', label: 'No Link (Static)' },
  { value: 'products', label: 'All Products Catalog' },
  { value: 'category', label: 'Specific Category' },
  { value: 'product', label: 'Specific Product' },
  { value: 'custom-uniforms', label: 'Customise Uniforms Studio' },
  { value: 'bulk-orders', label: 'Bulk Orders Page' },
  { value: 'journal', label: 'Uniform Journal & Insights' },
  { value: 'contact', label: 'Contact Page' },
  { value: 'home', label: 'Homepage' },
  { value: 'internal', label: 'Other Storefront Page' },
  { value: 'external', label: 'External Website URL (https://)' },
];

export const BannerBuilderModal: React.FC<BannerBuilderModalProps> = ({
  banner,
  isNew,
  defaultSortOrder,
  onClose,
  onSave,
  onNotify,
  products = [],
  categories = [],
  banners = [],
  brandSettings,
  savedTemplates = [],
  onSaveTemplate,
}) => {
  const initialConfig = useMemo<BannerConfig>(() => {
    if (banner) return resolveBannerConfig(banner);
    return createDefaultBannerConfig('dark', 'full-hero');
  }, [banner]);

  const [theme, setTheme] = useState<'dark' | 'light'>(banner?.theme || 'dark');
  const [active, setActive] = useState<boolean>(banner ? banner.active : true);
  const [sortOrder, setSortOrder] = useState<number>(banner?.sortOrder ?? defaultSortOrder);

  const [imageUrl, setImageUrl] = useState<string>(banner?.imageUrl || '');
  const [imagePublicId, setImagePublicId] = useState<string>(banner?.imagePublicId || '');
  const [mobileImageUrl, setMobileImageUrl] = useState<string>(banner?.mobileImageUrl || '');
  const [mobileImagePublicId, setMobileImagePublicId] = useState<string>(
    banner?.mobileImagePublicId || ''
  );

  const [config, setConfig] = useState<BannerConfig>(initialConfig);
  const [activeTab, setActiveTab] = useState<EditorTab>('layout');
  const [previewDevice, setPreviewDevice] = useState<BannerViewport>('desktop');
  const [expandedText, setExpandedText] = useState<CoreTextKey>('headline');
  const [showTemplatesDrawer, setShowTemplatesDrawer] = useState(false);

  const [pickerTarget, setPickerTarget] = useState<
    null | { kind: 'desktop' | 'tablet' | 'mobile' } | { kind: 'panel'; panelId: string }
  >(null);

  const [saving, setSaving] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const allTemplates = useMemo(
    () => [...BUILT_IN_BANNER_TEMPLATES, ...savedTemplates],
    [savedTemplates]
  );

  const previewBanner: HeroBanner = useMemo(
    () => ({
      id: banner?.id || 'preview-banner',
      kicker: config.texts.kicker.visible ? config.texts.kicker.text : '',
      headline: config.texts.headline.visible ? config.texts.headline.text : '',
      subheadline: config.texts.description.visible ? config.texts.description.text : '',
      primaryCtaLabel: config.buttons.find((b) => b.enabled)?.label || '',
      primaryCtaRoute: 'products',
      secondaryCtaLabel: config.buttons.filter((b) => b.enabled)[1]?.label || '',
      secondaryCtaRoute: 'bulk-orders',
      theme,
      active,
      sortOrder,
      imageUrl: imageUrl.trim() || undefined,
      imagePublicId: imagePublicId || undefined,
      mobileImageUrl: mobileImageUrl.trim() || undefined,
      mobileImagePublicId: mobileImagePublicId || undefined,
      bannerConfig: config,
    }),
    [banner?.id, config, theme, active, sortOrder, imageUrl, imagePublicId, mobileImageUrl, mobileImagePublicId]
  );

  const visibleTextCount = useMemo(() => {
    if (config.layout.mode === 'image-only') return 0;
    const core = [
      config.texts.kicker,
      config.texts.headline,
      config.texts.description,
      config.texts.supportingText,
      config.texts.footerText,
      config.texts.promotionalText,
      ...(config.texts.extraLines || []),
    ].filter((t): t is BannerTextElementConfig => Boolean(t));
    return core.filter((t) => t.visible && t.text.trim().length > 0).length;
  }, [config.texts, config.layout.mode]);

  const enabledButtonCount = useMemo(() => {
    if (config.layout.mode === 'image-only') return 0;
    return config.buttons.filter((b) => b.enabled && b.label.trim().length > 0).length;
  }, [config.buttons, config.layout.mode]);

  const isMultiPanelMode =
    config.layout.mode === 'three-panel' ||
    config.layout.mode === 'four-panel' ||
    config.layout.mode === 'custom-grid';

  const updateLayout = (patch: Partial<BannerConfig['layout']>) => {
    setConfig((prev) => ({
      ...prev,
      layout: { ...prev.layout, ...patch },
    }));
  };

  const updateImageConfig = (patch: Partial<BannerConfig['image']>) => {
    setConfig((prev) => ({
      ...prev,
      image: { ...prev.image, ...patch },
    }));
  };

  const updateMotion = (patch: Partial<NonNullable<BannerConfig['motion']>>) => {
    setConfig((prev) => ({
      ...prev,
      motion: {
        ...(prev.motion || createDefaultBannerMotion()),
        ...patch,
      },
    }));
  };

  const updateTextElement = (key: CoreTextKey, patch: Partial<BannerTextElementConfig>) => {
    setConfig((prev) => {
      const current = prev.texts[key] || createDefaultTextElement();
      const nextEl = { ...current, ...patch };
      const nextResp = { ...prev.responsive };
      if (key === 'headline' && patch.fontSize) {
        nextResp.desktop = { ...nextResp.desktop, headlineSize: patch.fontSize };
      }
      if (key === 'description' && patch.fontSize) {
        nextResp.desktop = { ...nextResp.desktop, descriptionSize: patch.fontSize };
      }
      return {
        ...prev,
        texts: { ...prev.texts, [key]: nextEl },
        responsive: nextResp,
      };
    });
  };

  const updateExtraLine = (idx: number, patch: Partial<BannerTextElementConfig>) => {
    setConfig((prev) => {
      const lines = [...(prev.texts.extraLines || [])];
      if (!lines[idx]) return prev;
      lines[idx] = { ...lines[idx], ...patch };
      return {
        ...prev,
        texts: { ...prev.texts, extraLines: lines },
      };
    });
  };

  const addExtraLine = () => {
    setConfig((prev) => {
      const lines = [...(prev.texts.extraLines || [])];
      if (lines.length >= 5) return prev;
      lines.push(
        createDefaultTextElement({
          visible: true,
          text: 'Custom Atelier Specification Line',
          fontSize: '14px',
          color: theme === 'dark' ? '#E5E5E5' : '#262626',
        })
      );
      return { ...prev, texts: { ...prev.texts, extraLines: lines } };
    });
  };

  const removeExtraLine = (idx: number) => {
    setConfig((prev) => ({
      ...prev,
      texts: {
        ...prev.texts,
        extraLines: (prev.texts.extraLines || []).filter((_, i) => i !== idx),
      },
    }));
  };

  const updateButton = (id: string, patch: Partial<BannerButtonConfig>) => {
    setConfig((prev) => ({
      ...prev,
      buttons: prev.buttons.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleAddButton = () => {
    if (config.buttons.length >= 6) {
      setFormError('Maximum of 6 buttons per banner to keep layout clean.');
      return;
    }
    setFormError(null);
    const nextBtn = createDefaultButton(theme, config.buttons.length, {
      position: config.layout.contentAlign,
    });
    setConfig((prev) => ({
      ...prev,
      buttons: [...prev.buttons, nextBtn],
    }));
  };

  const handleRemoveButton = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      buttons: prev.buttons
        .filter((b) => b.id !== id)
        .map((b, idx) => ({ ...b, order: idx + 1 })),
    }));
  };

  const moveButton = (id: string, dir: -1 | 1) => {
    const idx = config.buttons.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const swap = idx + dir;
    if (swap < 0 || swap >= config.buttons.length) return;
    const copy = [...config.buttons];
    [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
    setConfig((prev) => ({
      ...prev,
      buttons: copy.map((b, i) => ({ ...b, order: i + 1 })),
    }));
  };

  const ensurePanelsCount = (mode: BannerLayoutMode) => {
    const needed = mode === 'four-panel' ? 4 : mode === 'three-panel' || mode === 'custom-grid' ? 3 : 0;
    if (needed === 0) return config.panels || [];
    const current = [...(config.panels || [])];
    while (current.length < needed) {
      current.push(createDefaultBannerPanel(current.length, theme));
    }
    return current.slice(0, 4);
  };

  const handleSelectLayoutMode = (mode: BannerLayoutMode) => {
    const nextPanels =
      mode === 'three-panel' || mode === 'four-panel' || mode === 'custom-grid'
        ? ensurePanelsCount(mode)
        : config.panels || [];

    setConfig((prev) => ({
      ...prev,
      panels: nextPanels,
      clickAction:
        mode === 'three-panel' || mode === 'four-panel' || mode === 'custom-grid'
          ? 'panels'
          : prev.clickAction,
      image: {
        ...prev.image,
        visible: mode === 'image-only' ? true : mode === 'text-only' ? false : prev.image.visible,
      },
      layout: {
        ...prev.layout,
        mode,
        desktopHeight:
          mode === 'horizontal-promo'
            ? 230
            : mode === 'text-only'
              ? 120
              : mode === 'full-hero'
                ? 680
                : prev.layout.desktopHeight < 250
                  ? 560
                  : prev.layout.desktopHeight,
        overlayOpacity:
          mode === 'image-only'
            ? 0
            : prev.layout.overlayOpacity === 0 &&
                (mode === 'text-overlay' || mode === 'full-hero' || mode === 'editorial-large')
              ? 48
              : prev.layout.overlayOpacity,
      },
    }));
  };

  const handleApplyTemplate = (tpl: BannerTemplateItem) => {
    setTheme(tpl.theme);
    setConfig(JSON.parse(JSON.stringify(tpl.bannerConfig)) as BannerConfig);
    if (tpl.defaultImageUrl && !imageUrl) {
      setImageUrl(tpl.defaultImageUrl);
    }
    setShowTemplatesDrawer(false);
    onNotify(`Template "${tpl.name}" loaded into Banner Studio. Customize freely and save.`);
  };

  const handleSaveAsTemplate = async () => {
    if (!onSaveTemplate) return;
    const name = (templateNameInput || config.bannerName || config.texts.headline.text || 'Custom Banner Template').trim();
    setSavingTemplate(true);
    try {
      await onSaveTemplate({
        id: `tpl-custom-${Date.now().toString(36)}`,
        name: name.slice(0, 80),
        category: (config.bannerType === 'hero' || config.bannerType === 'editorial' || config.bannerType === 'promo' || config.bannerType === 'collection' || config.bannerType === 'announcement')
          ? config.bannerType
          : 'editorial',
        description: `Saved from Banner Studio (${config.layout.mode} layout)`,
        theme,
        defaultImageUrl: imageUrl || undefined,
        bannerConfig: JSON.parse(JSON.stringify(config)) as BannerConfig,
        isBuiltIn: false,
        createdAt: new Date().toISOString(),
      });
      setTemplateNameInput('');
      onNotify(`Saved "${name}" to your Reusable Banner Templates.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save banner template.');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleThemeSwitch = (nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    const dark = nextTheme === 'dark';
    setConfig((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        backgroundColor: dark ? '#090909' : '#F6F6F6',
        overlayColor: dark ? '#000000' : '#FFFFFF',
      },
      texts: {
        ...prev.texts,
        kicker: { ...prev.texts.kicker, color: dark ? '#D4D4D4' : '#525252' },
        headline: { ...prev.texts.headline, color: dark ? '#FFFFFF' : '#0A0A0A' },
        description: { ...prev.texts.description, color: dark ? '#E5E5E5' : '#404040' },
        supportingText: { ...prev.texts.supportingText, color: dark ? '#D4D4D4' : '#525252' },
        footerText: { ...prev.texts.footerText, color: dark ? '#A3A3A3' : '#525252' },
      },
    }));
  };

  const handleRemoveImage = async (slot: 'desktop' | 'tablet' | 'mobile') => {
    setFormError(null);
    const pubId =
      slot === 'desktop'
        ? imagePublicId
        : slot === 'tablet'
          ? config.tabletImagePublicId || ''
          : mobileImagePublicId;
    try {
      if (pubId) {
        try {
          await deleteImageFromCloudinary(pubId);
        } catch {
          // Non-fatal if image is reused elsewhere
        }
      }
      if (slot === 'desktop') {
        setImageUrl('');
        setImagePublicId('');
      } else if (slot === 'tablet') {
        setConfig((prev) => ({ ...prev, tabletImageUrl: '', tabletImagePublicId: '' }));
      } else {
        setMobileImageUrl('');
        setMobileImagePublicId('');
      }
      onNotify(`${slot.charAt(0).toUpperCase() + slot.slice(1)} image cleared.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to remove image.');
    }
  };

  const updatePanel = (panelId: string, patch: Partial<BannerPanelConfig>) => {
    setConfig((prev) => ({
      ...prev,
      panels: (prev.panels || []).map((p) => (p.id === panelId ? { ...p, ...patch } : p)),
    }));
  };

  const addPanel = () => {
    const current = config.panels || [];
    if (current.length >= 4) return;
    setConfig((prev) => ({
      ...prev,
      panels: [...current, createDefaultBannerPanel(current.length, theme)],
    }));
  };

  const removePanel = (panelId: string) => {
    setConfig((prev) => ({
      ...prev,
      panels: (prev.panels || []).filter((p) => p.id !== panelId),
    }));
  };

  const togglePageTarget = (pageKey: PageDesignKey) => {
    setConfig((prev) => {
      const current = prev.pageTargets || ['home'];
      const next = current.includes(pageKey)
        ? current.filter((p) => p !== pageKey)
        : [...current, pageKey];
      return { ...prev, pageTargets: next.length > 0 ? next : ['home'] };
    });
  };

  const handleSubmit = async (publishActive: boolean) => {
    setFormError(null);

    if (imageUrl.trim() && !isValidBannerUrl(imageUrl)) {
      setFormError('Desktop image URL must be valid.');
      setActiveTab('image');
      return;
    }
    if (mobileImageUrl.trim() && !isValidBannerUrl(mobileImageUrl)) {
      setFormError('Mobile image URL must be valid.');
      setActiveTab('image');
      return;
    }
    if (config.tabletImageUrl?.trim() && !isValidBannerUrl(config.tabletImageUrl)) {
      setFormError('Tablet image URL must be valid.');
      setActiveTab('image');
      return;
    }

    if (config.layout.mode !== 'image-only') {
      for (const btn of config.buttons) {
        if (btn.enabled && btn.label.trim()) {
          if (!isValidDestination(btn.destinationType, btn.destination)) {
            setFormError(`Button "${btn.label}" needs a valid target link or page.`);
            setActiveTab('buttons');
            return;
          }
        }
      }
    }

    const hasPanelsImage =
      isMultiPanelMode && (config.panels || []).some((p) => Boolean(p.imageUrl?.trim()) || Boolean(p.title?.trim()));
    const hasImage =
      config.image.visible &&
      (Boolean(imageUrl.trim()) || Boolean(mobileImageUrl.trim()) || Boolean(config.tabletImageUrl?.trim()));

    if (config.layout.mode === 'image-only' && !hasImage) {
      setFormError('Image-Only banners require a desktop, tablet, or mobile image.');
      setActiveTab('image');
      return;
    }

    if (!hasImage && !hasPanelsImage && visibleTextCount === 0 && enabledButtonCount === 0) {
      setFormError('Add an image, panel, visible text element, or button before saving.');
      return;
    }

    const enabledBtns =
      config.layout.mode === 'image-only'
        ? []
        : config.buttons.filter((b) => b.enabled && b.label.trim()).sort((a, b) => a.order - b.order);

    const firstBtn = enabledBtns[0];
    const secondBtn = enabledBtns[1];

    const mapToValidRoute = (dest: string | undefined, fallback: PageRoute): PageRoute => {
      if (dest && VALID_INTERNAL_ROUTE_SET.has(dest)) return dest as PageRoute;
      return fallback;
    };

    const payload: BannerSavePayload = {
      id: banner?.id,
      kicker:
        config.layout.mode !== 'image-only' && config.texts.kicker.visible
          ? config.texts.kicker.text.trim().slice(0, 120)
          : '',
      headline:
        config.layout.mode !== 'image-only' && config.texts.headline.visible
          ? config.texts.headline.text.trim().slice(0, 180)
          : config.bannerName?.trim().slice(0, 180) || '',
      subheadline:
        config.layout.mode !== 'image-only' && config.texts.description.visible
          ? config.texts.description.text.trim().slice(0, 500)
          : '',
      primaryCtaLabel: firstBtn ? firstBtn.label.trim().slice(0, 60) : '',
      primaryCtaRoute: mapToValidRoute(firstBtn?.destination, 'products'),
      secondaryCtaLabel: secondBtn ? secondBtn.label.trim().slice(0, 60) : '',
      secondaryCtaRoute: mapToValidRoute(secondBtn?.destination, 'bulk-orders'),
      theme,
      imageUrl: imageUrl.trim() || undefined,
      imagePublicId: imagePublicId || undefined,
      mobileImageUrl: mobileImageUrl.trim() || undefined,
      mobileImagePublicId: mobileImagePublicId || undefined,
      bannerConfig: {
        ...config,
        status: publishActive ? 'published' : 'draft',
      },
      active: publishActive,
      sortOrder: Math.max(1, Number(sortOrder) || 1),
    };

    setSaving(true);
    try {
      await onSave(payload, isNew);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save banner.');
      setSaving(false);
    }
  };

  const renderDestinationControls = (
    destType: BannerDestinationType,
    destTarget: string,
    onChangeType: (t: BannerDestinationType) => void,
    onChangeTarget: (val: string) => void
  ) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div>
        <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
          Destination Type
        </label>
        <select
          value={destType}
          onChange={(e) => {
            const next = e.target.value as BannerDestinationType;
            onChangeType(next);
            if (next === 'products' || next === 'custom-uniforms' || next === 'bulk-orders' || next === 'contact' || next === 'home') {
              onChangeTarget(next);
            } else if (next === 'category' && categories[0]) {
              onChangeTarget(categories[0].slug);
            } else if (next === 'product' && products[0]) {
              onChangeTarget(products[0].id);
            } else if (next === 'internal') {
              onChangeTarget('products');
            } else if (next === 'none') {
              onChangeTarget('');
            }
          }}
          className="w-full px-2.5 py-2 text-xs border border-[#D4D4D4] bg-white"
        >
          {DESTINATION_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {destType === 'category' || destType === 'collection' ? (
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
            Target Category
          </label>
          <select
            value={destTarget}
            onChange={(e) => onChangeTarget(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-[#D4D4D4] bg-white"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : destType === 'product' ? (
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
            Target Product
          </label>
          <select
            value={destTarget}
            onChange={(e) => onChangeTarget(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-[#D4D4D4] bg-white"
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </select>
        </div>
      ) : destType === 'internal' ? (
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
            Storefront Page
          </label>
          <select
            value={destTarget}
            onChange={(e) => onChangeTarget(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-[#D4D4D4] bg-white"
          >
            {INTERNAL_BANNER_ROUTES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      ) : destType === 'external' ? (
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
            External URL
          </label>
          <input
            type="url"
            value={destTarget}
            onChange={(e) => onChangeTarget(e.target.value)}
            placeholder="https://example.com"
            className="w-full px-2.5 py-2 text-xs border border-[#D4D4D4] bg-white"
          />
        </div>
      ) : null}
    </div>
  );

  const renderTextEditorCard = (
    label: string,
    el: BannerTextElementConfig,
    placeholder: string,
    multiline: boolean | undefined,
    onUpdate: (patch: Partial<BannerTextElementConfig>) => void,
    isExpanded: boolean,
    onToggleExpand: () => void,
    extraActions?: React.ReactNode
  ) => (
    <div className="border border-black/15 bg-white">
      <div className="px-3.5 py-2.5 bg-[#FAFAFA] border-b border-black/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleExpand}
          className="flex items-center gap-2 text-left text-xs font-semibold text-black cursor-pointer flex-1 min-w-0"
        >
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
          <span className="truncate">{label}</span>
          {el.text.trim() && (
            <span className="text-[10px] font-normal text-neutral-500 truncate max-w-[160px]">
              — {el.text.trim()}
            </span>
          )}
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            title="Toggle Bold"
            onClick={() =>
              onUpdate({
                isBold: !el.isBold,
                fontWeight: !el.isBold ? '700' : '400',
              })
            }
            className={`w-7 h-7 border inline-flex items-center justify-center text-xs cursor-pointer ${
              el.isBold ? 'bg-black text-white border-black' : 'bg-white text-neutral-700 border-black/15'
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={el.visible ? 'Hide element' : 'Show element'}
            onClick={() => onUpdate({ visible: !el.visible })}
            className={`px-2 py-1 text-[10px] font-mono uppercase border cursor-pointer inline-flex items-center gap-1 ${
              el.visible ? 'bg-black text-white border-black' : 'bg-white text-neutral-500 border-black/15'
            }`}
          >
            {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {el.visible ? 'Shown' : 'Hidden'}
          </button>
          {extraActions}
        </div>
      </div>

      {isExpanded && (
        <div className="p-3.5 space-y-3 text-xs">
          <div>
            {multiline ? (
              <textarea
                rows={2}
                value={el.text}
                onChange={(e) => onUpdate({ text: e.target.value, visible: true })}
                placeholder={placeholder}
                className="w-full px-3 py-2 border border-black/20 focus:outline-none focus:border-black"
              />
            ) : (
              <input
                type="text"
                value={el.text}
                onChange={(e) => onUpdate({ text: e.target.value, visible: true })}
                placeholder={placeholder}
                className="w-full px-3 py-2 border border-black/20 focus:outline-none focus:border-black"
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Font Family
              </label>
              <select
                value={el.fontFamily}
                onChange={(e) => onUpdate({ fontFamily: e.target.value as BannerFontFamily })}
                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
              >
                <option value="display">Studio Display</option>
                <option value="sans">Modern Sans</option>
                <option value="serif">Editorial Serif</option>
                <option value="mono">Technical Mono</option>
                {STUDIO_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Font Size
              </label>
              <input
                type="text"
                value={el.fontSize}
                onChange={(e) => onUpdate({ fontSize: e.target.value })}
                placeholder="48px"
                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Weight
              </label>
              <select
                value={el.fontWeight}
                onChange={(e) =>
                  onUpdate({
                    fontWeight: e.target.value as BannerFontWeight,
                    isBold: Number(e.target.value) >= 700,
                  })
                }
                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
              >
                <option value="300">300 · Light</option>
                <option value="400">400 · Regular</option>
                <option value="500">500 · Medium</option>
                <option value="600">600 · SemiBold</option>
                <option value="700">700 · Bold</option>
                <option value="800">800 · ExtraBold</option>
                <option value="900">900 · Black</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Style &amp; Case
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onUpdate({ isItalic: !el.isItalic })}
                  className={`px-2 py-1.5 border cursor-pointer ${
                    el.isItalic ? 'bg-black text-white border-black' : 'bg-white border-[#D4D4D4]'
                  }`}
                  title="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <select
                  value={el.textTransform || 'none'}
                  onChange={(e) =>
                    onUpdate({ textTransform: e.target.value as 'none' | 'uppercase' | 'capitalize' })
                  }
                  className="flex-1 px-2 py-1.5 border border-[#D4D4D4] bg-white text-[11px]"
                >
                  <option value="none">Normal</option>
                  <option value="uppercase">UPPERCASE</option>
                  <option value="capitalize">Capitalize</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Color
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={el.color || '#FFFFFF'}
                  onChange={(e) => onUpdate({ color: e.target.value })}
                  className="w-8 h-7 border border-[#D4D4D4] cursor-pointer"
                />
                <input
                  type="text"
                  value={el.color}
                  onChange={(e) => onUpdate({ color: e.target.value })}
                  className="w-full px-2 py-1 border border-[#D4D4D4] font-mono text-[11px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                Alignment
              </label>
              <select
                value={el.align}
                onChange={(e) => onUpdate({ align: e.target.value as BannerAlign })}
                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={el.textShadow}
                onChange={(e) => onUpdate({ textShadow: e.target.checked })}
                className="accent-black"
              />
              <span>Subtle Text Drop Shadow</span>
            </label>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase text-neutral-500">Max Width:</span>
              <input
                type="text"
                value={el.maxWidth}
                onChange={(e) => onUpdate({ maxWidth: e.target.value })}
                className="w-20 px-2 py-1 border border-[#D4D4D4] font-mono text-[11px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Banner Builder Studio"
    >
      <div className="bg-white w-full max-w-[1440px] h-[94vh] flex flex-col border border-black/20 shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-black/10 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              ADVANCED BANNER STUDIO
            </p>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-black">
              {isNew ? 'Create Storefront Banner' : `Editing: ${config.bannerName || banner?.headline || 'Banner'}`}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTemplatesDrawer((s) => !s)}
              className="px-3.5 py-2 border border-black/20 bg-[#FAFAFA] hover:border-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Template ({allTemplates.length})
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 border border-black/15 inline-flex items-center justify-center text-neutral-600 hover:bg-black hover:text-white cursor-pointer"
              aria-label="Close Banner Studio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Templates Drawer */}
        {showTemplatesDrawer && (
          <div className="p-4 sm:px-6 bg-[#FAFAFA] border-b border-black/15 max-h-[42vh] overflow-y-auto shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-black">
                  Choose an Editable Banner Template
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Clicking any template loads its layout, typography, panels, and CTAs so you can upload your photos &amp; edit every line.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatesDrawer(false)}
                className="text-xs text-neutral-500 hover:text-black cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {allTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="text-left p-3.5 bg-white border border-black/15 hover:border-black transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-neutral-100 text-neutral-700">
                      {tpl.category}
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400">
                      {tpl.theme.toUpperCase()}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-black group-hover:underline">
                    {tpl.name}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500 line-clamp-2">{tpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Split: Left Live Preview + Right Controls */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: LIVE PREVIEW */}
          <div className="lg:col-span-6 bg-[#EFEFEF] border-b lg:border-b-0 lg:border-r border-black/10 flex flex-col min-h-[260px] overflow-hidden">
            <div className="px-4 py-2.5 bg-[#FAFAFA] border-b border-black/10 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                LIVE STOREFRONT PREVIEW ({previewDevice.toUpperCase()})
              </span>
              <div className="flex items-center gap-1">
                {(['desktop', 'tablet', 'mobile'] as BannerViewport[]).map((vp) => (
                  <button
                    key={vp}
                    type="button"
                    onClick={() => setPreviewDevice(vp)}
                    className={`px-2.5 py-1 text-[10px] font-mono uppercase border cursor-pointer inline-flex items-center gap-1 ${
                      previewDevice === vp
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-neutral-600 border-black/15'
                    }`}
                  >
                    {vp === 'desktop' ? (
                      <Monitor className="w-3 h-3" />
                    ) : vp === 'tablet' ? (
                      <Tablet className="w-3 h-3" />
                    ) : (
                      <Smartphone className="w-3 h-3" />
                    )}
                    {vp}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 flex items-start justify-center">
              <div
                className="bg-white shadow-xl border border-black/10 w-full transition-all overflow-hidden"
                style={{
                  maxWidth:
                    previewDevice === 'mobile'
                      ? '390px'
                      : previewDevice === 'tablet'
                        ? '768px'
                        : '100%',
                }}
              >
                <BannerSlideView
                  banner={previewBanner}
                  previewViewport={previewDevice}
                  isPreview
                  fallbackProduct={products[0]}
                />
              </div>
            </div>
          </div>

          {/* RIGHT: STUDIO INSPECTOR */}
          <div className="lg:col-span-6 flex flex-col min-h-0 bg-white">
            {/* Inspector Tabs */}
            <div className="px-4 py-2.5 bg-[#FAFAFA] border-b border-black/10 flex flex-wrap gap-1.5 shrink-0">
              {(
                [
                  { id: 'layout', label: 'Layout & Size', icon: Layout },
                  { id: 'image', label: 'Images & Panels', icon: ImageIcon },
                  { id: 'text', label: 'Text & Bold', icon: Type },
                  { id: 'buttons', label: 'Links & Buttons', icon: MousePointerClick },
                  { id: 'motion', label: 'Animation', icon: Sparkles },
                  { id: 'responsive', label: 'Responsive', icon: Sliders },
                ] as { id: EditorTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                      activeTab === tab.id
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-neutral-700 border-black/15 hover:border-black'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {formError && (
              <div className="mx-4 mt-3 p-3 border border-red-200 bg-red-50 text-red-800 text-xs">
                {formError}
              </div>
            )}

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* TAB 1: LAYOUT & DIMENSIONS */}
              {activeTab === 'layout' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
                        Friendly Banner Name (Admin Label)
                      </label>
                      <input
                        type="text"
                        value={config.bannerName || ''}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, bannerName: e.target.value }))
                        }
                        placeholder="e.g., Corporate Suiting 3-Panel Hero"
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1">
                        Display Order
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={sortOrder}
                        onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D4]"
                      />
                    </div>
                  </div>

                  {/* Theme & Page Assignment */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                        Color Theme Mode
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['dark', 'light'] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => handleThemeSwitch(t)}
                            className={`py-2 text-xs font-semibold border cursor-pointer capitalize ${
                              theme === t
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-black border-[#D4D4D4]'
                            }`}
                          >
                            {t} Theme
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                        Banner Category Tag
                      </label>
                      <select
                        value={config.bannerType || 'hero'}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            bannerType: e.target.value as BannerConfig['bannerType'],
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border border-[#D4D4D4] bg-white"
                      >
                        <option value="hero">Main Hero</option>
                        <option value="editorial">Editorial Lookbook</option>
                        <option value="promo">Promotional Strip</option>
                        <option value="campaign">Seasonal Campaign</option>
                        <option value="collection">Collection Feature</option>
                        <option value="announcement">Announcement / Ticker</option>
                      </select>
                    </div>
                  </div>

                  {/* Page Assignment */}
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-1.5">
                      Show on Pages (Optional Auto-Placement)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PAGE_LAYOUT_CATALOG.map((p) => {
                        const selected = (config.pageTargets || ['home']).includes(p.pageKey);
                        return (
                          <button
                            key={p.pageKey}
                            type="button"
                            onClick={() => togglePageTarget(p.pageKey)}
                            className={`px-2.5 py-1 text-[11px] border cursor-pointer ${
                              selected
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-neutral-600 border-black/15 hover:border-black'
                            }`}
                          >
                            {p.label.replace(' Page', '')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 14 Layout Modes */}
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-2">
                      Banner Layout Architecture ({LAYOUT_OPTIONS.length} Styles)
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {LAYOUT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleSelectLayoutMode(opt.value)}
                          className={`p-3 text-left border cursor-pointer transition-all ${
                            config.layout.mode === opt.value
                              ? 'border-black bg-black text-white'
                              : 'border-black/15 bg-white hover:border-black text-black'
                          }`}
                        >
                          <p className="text-xs font-bold">{opt.label}</p>
                          <p
                            className={`text-[10px] mt-0.5 ${
                              config.layout.mode === opt.value ? 'text-neutral-300' : 'text-neutral-500'
                            }`}
                          >
                            {opt.desc}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dimensions, Width & Overlay */}
                  <div className="p-4 bg-[#FAFAFA] border border-black/10 space-y-4">
                    <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-black">
                      Dimensions, Width &amp; Scrim Controls
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] text-neutral-500 mb-1">Width Mode</label>
                        <select
                          value={config.layout.widthMode || 'full-bleed'}
                          onChange={(e) =>
                            updateLayout({ widthMode: e.target.value as BannerWidthMode })
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="full-bleed">Full Width</option>
                          <option value="contained">Contained (1440px)</option>
                          <option value="custom">Custom Max Width</option>
                        </select>
                      </div>
                      {config.layout.widthMode === 'custom' && (
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">Max Width (px)</label>
                          <input
                            type="number"
                            min={480}
                            max={1920}
                            value={config.layout.maxWidthPx || 1280}
                            onChange={(e) => updateLayout({ maxWidthPx: Number(e.target.value) })}
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          />
                        </div>
                      )}
                      <div>
                        <label className="block text-[10px] text-neutral-500 mb-1">Aspect Ratio</label>
                        <select
                          value={config.layout.aspectRatio || 'auto'}
                          onChange={(e) =>
                            updateLayout({ aspectRatio: e.target.value as BannerAspectRatio })
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="auto">Auto (Use Height)</option>
                          <option value="21/9">21:9 Cinema</option>
                          <option value="16/9">16:9 Widescreen</option>
                          <option value="3/2">3:2 Editorial</option>
                          <option value="4/3">4:3 Standard</option>
                          <option value="3/4">3:4 Portrait</option>
                          <option value="1/1">1:1 Square</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-neutral-500 mb-1">
                          Desktop Height ({config.layout.desktopHeight}px)
                        </label>
                        <input
                          type="range"
                          min={80}
                          max={900}
                          step={10}
                          value={config.layout.desktopHeight}
                          onChange={(e) => updateLayout({ desktopHeight: Number(e.target.value) })}
                          className="w-full accent-black"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-neutral-500 mb-1">
                          Overlay Scrim ({config.layout.overlayOpacity}%)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          value={config.layout.overlayOpacity}
                          onChange={(e) => updateLayout({ overlayOpacity: Number(e.target.value) })}
                          className="w-full accent-black"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-neutral-500 mb-1">
                          Corner Radius ({config.layout.borderRadius || 0}px)
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={32}
                          value={config.layout.borderRadius || 0}
                          onChange={(e) => updateLayout({ borderRadius: Number(e.target.value) })}
                          className="w-full accent-black"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: IMAGES & MULTI-PANEL BUILDER */}
              {activeTab === 'image' && (
                <div className="space-y-5">
                  {/* Single / Responsive Slots */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-[0.14em]">
                        Responsive Banner Photography (Desktop / Tablet / Mobile)
                      </h3>
                      <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.image.visible}
                          onChange={(e) => updateImageConfig({ visible: e.target.checked })}
                          className="accent-black"
                        />
                        <span>Show Background Image</span>
                      </label>
                    </div>

                    {(
                      [
                        {
                          slot: 'desktop' as const,
                          label: 'Desktop Image (Recommended 1920 × 800)',
                          url: imageUrl,
                          setUrl: setImageUrl,
                        },
                        {
                          slot: 'tablet' as const,
                          label: 'Tablet Image Override (Optional)',
                          url: config.tabletImageUrl || '',
                          setUrl: (val: string) =>
                            setConfig((prev) => ({ ...prev, tabletImageUrl: val })),
                        },
                        {
                          slot: 'mobile' as const,
                          label: 'Mobile Image Override (Recommended 900 × 1100)',
                          url: mobileImageUrl,
                          setUrl: setMobileImageUrl,
                        },
                      ]
                    ).map((item) => (
                      <div key={item.slot} className="p-3.5 border border-black/15 bg-[#FAFAFA] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-black">{item.label}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPickerTarget({ kind: item.slot })}
                              className="px-3 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-wider cursor-pointer hover:bg-neutral-800"
                            >
                              Pick / Upload Photo
                            </button>
                            {item.url && (
                              <button
                                type="button"
                                onClick={() => void handleRemoveImage(item.slot)}
                                className="px-2.5 py-1.5 border border-red-300 text-red-700 text-[11px] cursor-pointer hover:bg-red-50"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={item.url}
                          onChange={(e) => item.setUrl(e.target.value)}
                          placeholder="Paste image URL or click Pick / Upload Photo"
                          className="w-full px-3 py-1.5 text-xs border border-black/15 bg-white"
                        />
                      </div>
                    ))}

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Image Fit
                        </label>
                        <select
                          value={config.image.fit}
                          onChange={(e) =>
                            updateImageConfig({ fit: e.target.value as BannerImageFit })
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="cover">Cover (Full Bleed)</option>
                          <option value="contain">Contain (No Crop)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Focal Position
                        </label>
                        <select
                          value={config.image.position}
                          onChange={(e) =>
                            updateImageConfig({ position: e.target.value as BannerImagePosition })
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="center">Center</option>
                          <option value="top">Top</option>
                          <option value="bottom">Bottom</option>
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                          <option value="custom">Custom X/Y</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Image Alt Text
                        </label>
                        <input
                          type="text"
                          value={config.image.altText}
                          onChange={(e) => updateImageConfig({ altText: e.target.value })}
                          placeholder="Accessibility description"
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* MULTI-PANEL EDITOR (SNITCH-STYLE 3-PANEL / 4-PANEL) */}
                  <div className="pt-4 border-t border-black/10 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-[0.14em]">
                          Multi-Panel Grid Editor ({(config.panels || []).length} Panels)
                        </h3>
                        <p className="text-[11px] text-neutral-500">
                          Used automatically in 3-Image Grid, 4-Image Showcase, and Custom Grid layouts.
                        </p>
                      </div>
                      {(config.panels || []).length < 4 && (
                        <button
                          type="button"
                          onClick={addPanel}
                          className="px-3 py-1.5 border border-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-black hover:text-white"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Panel
                        </button>
                      )}
                    </div>

                    {(config.panels || []).map((panel, idx) => (
                      <div key={panel.id} className="p-3.5 border border-black/15 bg-white space-y-3">
                        <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2">
                          <span className="text-xs font-bold">Panel 0{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPickerTarget({ kind: 'panel', panelId: panel.id })}
                              className="px-2.5 py-1 bg-black text-white text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                            >
                              Pick / Upload Image
                            </button>
                            <button
                              type="button"
                              onClick={() => removePanel(panel.id)}
                              className="p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                              title="Remove panel"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          <input
                            type="text"
                            value={panel.imageUrl}
                            onChange={(e) => updatePanel(panel.id, { imageUrl: e.target.value })}
                            placeholder="Panel image URL"
                            className="sm:col-span-2 px-2.5 py-1.5 border border-[#D4D4D4]"
                          />
                          <input
                            type="text"
                            value={panel.kicker || ''}
                            onChange={(e) => updatePanel(panel.id, { kicker: e.target.value })}
                            placeholder="Small kicker (e.g., DIVISION 01)"
                            className="px-2.5 py-1.5 border border-[#D4D4D4]"
                          />
                          <input
                            type="text"
                            value={panel.title || ''}
                            onChange={(e) => updatePanel(panel.id, { title: e.target.value })}
                            placeholder="Panel Title (e.g., Executive Corporate)"
                            className="px-2.5 py-1.5 border border-[#D4D4D4]"
                          />
                          <input
                            type="text"
                            value={panel.subtitle || ''}
                            onChange={(e) => updatePanel(panel.id, { subtitle: e.target.value })}
                            placeholder="Short subtitle"
                            className="px-2.5 py-1.5 border border-[#D4D4D4]"
                          />
                          <input
                            type="text"
                            value={panel.ctaLabel || ''}
                            onChange={(e) => updatePanel(panel.id, { ctaLabel: e.target.value })}
                            placeholder="Link label (e.g., Shop Now)"
                            className="px-2.5 py-1.5 border border-[#D4D4D4]"
                          />
                        </div>

                        {renderDestinationControls(
                          panel.destination?.type || 'products',
                          panel.destination?.target || 'products',
                          (t) =>
                            updatePanel(panel.id, {
                              destination: { ...panel.destination, type: t },
                            }),
                          (val) =>
                            updatePanel(panel.id, {
                              destination: { ...panel.destination, target: val },
                            })
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: TYPOGRAPHY & COPY */}
              {activeTab === 'text' && (
                <div className="space-y-3">
                  {config.layout.mode === 'image-only' && (
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                      Layout mode is currently <strong>Image Only</strong>. Switch layout mode in the first tab to display text layers on storefront.
                    </div>
                  )}

                  {TEXT_ELEMENT_META.map((meta) => {
                    const el = config.texts[meta.key] || createDefaultTextElement();
                    return (
                      <React.Fragment key={meta.key}>
                        {renderTextEditorCard(
                          meta.label,
                          el,
                          meta.placeholder,
                          meta.multiline,
                          (patch) => updateTextElement(meta.key, patch),
                          expandedText === meta.key,
                          () => setExpandedText(meta.key)
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Extra Custom Text Lines */}
                  <div className="pt-3 border-t border-black/10 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider">
                        Extra Custom Copy Lines ({(config.texts.extraLines || []).length}/5)
                      </span>
                      <button
                        type="button"
                        onClick={addExtraLine}
                        disabled={(config.texts.extraLines || []).length >= 5}
                        className="px-3 py-1 border border-black text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Text Line
                      </button>
                    </div>
                    {(config.texts.extraLines || []).map((line, idx) => (
                      <React.Fragment key={idx}>
                        {renderTextEditorCard(
                          `Custom Text Line #${idx + 1}`,
                          line,
                          'Enter custom copy...',
                          false,
                          (patch) => updateExtraLine(idx, patch),
                          true,
                          () => {},
                          <button
                            type="button"
                            onClick={() => removeExtraLine(idx)}
                            className="p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                            title="Delete text line"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: CLICK ACTIONS & BUTTONS */}
              {activeTab === 'buttons' && (
                <div className="space-y-5">
                  <div className="p-4 bg-[#FAFAFA] border border-black/10 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-[0.14em]">
                      Whole-Banner Click Behavior
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {(
                        [
                          { id: 'buttons-only', label: 'Buttons Only' },
                          { id: 'entire-banner', label: 'Entire Banner Clickable' },
                          { id: 'panels', label: 'Individual Panels Clickable' },
                          { id: 'text-area', label: 'Text Region Clickable' },
                          { id: 'none', label: 'No Click Action' },
                        ] as { id: BannerClickAction; label: string }[]
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({ ...prev, clickAction: opt.id }))
                          }
                          className={`px-2.5 py-2 border text-left cursor-pointer ${
                            (config.clickAction || 'buttons-only') === opt.id
                              ? 'bg-black text-white border-black font-semibold'
                              : 'bg-white text-black border-[#D4D4D4]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {(config.clickAction === 'entire-banner' || config.clickAction === 'text-area') && (
                      <div className="pt-2 border-t border-black/10">
                        {renderDestinationControls(
                          config.bannerDestination?.type || 'products',
                          config.bannerDestination?.target || 'products',
                          (t) =>
                            setConfig((prev) => ({
                              ...prev,
                              bannerDestination: {
                                ...(prev.bannerDestination || { type: 'products', target: 'products' }),
                                type: t,
                              },
                            })),
                          (val) =>
                            setConfig((prev) => ({
                              ...prev,
                              bannerDestination: {
                                ...(prev.bannerDestination || { type: 'products', target: 'products' }),
                                target: val,
                              },
                            }))
                        )}
                      </div>
                    )}
                  </div>

                  {/* Buttons */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-[0.14em]">
                        CTA Buttons ({config.buttons.length}/6)
                      </h3>
                      <button
                        type="button"
                        onClick={handleAddButton}
                        className="px-3 py-1.5 bg-black text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Button
                      </button>
                    </div>

                    {config.buttons.map((btn, idx) => (
                      <div key={btn.id} className="p-3.5 border border-black/15 bg-white space-y-3 text-xs">
                        <div className="flex items-center justify-between gap-2 border-b border-black/10 pb-2">
                          <span className="font-bold">Button #{idx + 1}</span>
                          <div className="flex items-center gap-1.5">
                            <label className="inline-flex items-center gap-1 cursor-pointer mr-2">
                              <input
                                type="checkbox"
                                checked={btn.enabled}
                                onChange={(e) => updateButton(btn.id, { enabled: e.target.checked })}
                                className="accent-black"
                              />
                              <span>Enabled</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => moveButton(btn.id, -1)}
                              className="p-1 border border-black/15 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveButton(btn.id, 1)}
                              className="p-1 border border-black/15 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveButton(btn.id)}
                              className="p-1 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Button Label
                            </label>
                            <input
                              type="text"
                              value={btn.label}
                              onChange={(e) => updateButton(btn.id, { label: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-[#D4D4D4]"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                              Style
                            </label>
                            <select
                              value={btn.style}
                              onChange={(e) =>
                                updateButton(btn.id, { style: e.target.value as BannerButtonStyle })
                              }
                              className="w-full px-2.5 py-1.5 border border-[#D4D4D4] bg-white"
                            >
                              <option value="solid">Solid</option>
                              <option value="outline">Outline</option>
                              <option value="text">Text Underline</option>
                            </select>
                          </div>
                        </div>

                        {renderDestinationControls(
                          btn.destinationType as BannerDestinationType,
                          btn.destination,
                          (t) => updateButton(btn.id, { destinationType: t }),
                          (val) => updateButton(btn.id, { destination: val })
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: MOTION & CAROUSEL */}
              {activeTab === 'motion' && (
                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-neutral-500 mb-2">
                      Banner Motion / Carousel Mode
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'auto-carousel', label: 'Auto-Playing Carousel' },
                          { id: 'manual-carousel', label: 'Manual Slider' },
                          { id: 'dots-carousel', label: 'Minimal Dots Slider' },
                          { id: 'continuous-strip', label: 'Continuous Image Strip' },
                          { id: 'text-ticker', label: 'Scrolling Text Ticker' },
                          { id: 'static', label: 'Static (No Slide)' },
                        ] as { id: BannerMotionMode; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateMotion({ mode: m.id })}
                          className={`px-3 py-2 border text-left cursor-pointer ${
                            (config.motion?.mode || 'auto-carousel') === m.id
                              ? 'bg-black text-white border-black font-semibold'
                              : 'bg-white border-[#D4D4D4]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {config.motion?.mode === 'text-ticker' && (
                    <div className="p-3.5 bg-[#FAFAFA] border border-black/15 space-y-3">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Scrolling Ticker Message
                        </label>
                        <input
                          type="text"
                          value={config.motion?.tickerText || ''}
                          onChange={(e) => updateMotion({ tickerText: e.target.value })}
                          placeholder="CHOUDHARY & SONS · FACTORY DIRECT CORPORATE UNIFORMS · MOQ 25 UNITS"
                          className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Scroll Duration ({config.motion?.tickerSpeedSec || 22} seconds)
                        </label>
                        <input
                          type="range"
                          min={8}
                          max={60}
                          value={config.motion?.tickerSpeedSec || 22}
                          onChange={(e) => updateMotion({ tickerSpeedSec: Number(e.target.value) })}
                          className="w-full accent-black"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#FAFAFA] border border-black/10">
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                        Text Entrance Animation
                      </label>
                      <select
                        value={config.motion?.textAnimation || 'fade-up'}
                        onChange={(e) =>
                          updateMotion({
                            textAnimation: e.target.value as 'none' | 'fade-up' | 'slide-in' | 'luxury-reveal',
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-[#D4D4D4] bg-white"
                      >
                        <option value="fade-up">Editorial Fade Up</option>
                        <option value="luxury-reveal">Luxury Scale Reveal</option>
                        <option value="slide-in">Smooth Slide In</option>
                        <option value="none">Instant (No Motion)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                        Slide Interval ({Math.round((config.motion?.slideIntervalMs || 6500) / 1000)}s)
                      </label>
                      <input
                        type="range"
                        min={2500}
                        max={15000}
                        step={500}
                        value={config.motion?.slideIntervalMs || 6500}
                        onChange={(e) => updateMotion({ slideIntervalMs: Number(e.target.value) })}
                        className="w-full accent-black"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.motion?.hoverZoom !== false}
                        onChange={(e) => updateMotion({ hoverZoom: e.target.checked })}
                        className="accent-black"
                      />
                      <span>Smooth Image Hover Zoom</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.motion?.showCounter !== false}
                        onChange={(e) => updateMotion({ showCounter: e.target.checked })}
                        className="accent-black"
                      />
                      <span>Show Slide Counter (01 / 04)</span>
                    </label>
                  </div>

                  {/* Save as Reusable Template */}
                  {onSaveTemplate && (
                    <div className="p-4 border border-black/15 bg-white space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <BookmarkPlus className="w-4 h-4" />
                        Save Current Design as Reusable Template
                      </p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={templateNameInput}
                          onChange={(e) => setTemplateNameInput(e.target.value)}
                          placeholder="Template name (e.g., Festive Launch 3-Panel)"
                          className="flex-1 px-3 py-1.5 border border-[#D4D4D4]"
                        />
                        <button
                          type="button"
                          disabled={savingTemplate}
                          onClick={() => void handleSaveAsTemplate()}
                          className="px-4 py-1.5 border border-black bg-black text-white font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {savingTemplate ? 'Saving...' : 'Save Template'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 6: RESPONSIVE DESKTOP / TABLET / MOBILE */}
              {activeTab === 'responsive' && (
                <div className="space-y-4 text-xs">
                  {/* Tablet Overrides */}
                  <div className="p-4 border border-black/15 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Tablet Breakpoint Overrides</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.responsive.tablet.customized}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              responsive: {
                                ...prev.responsive,
                                tablet: { ...prev.responsive.tablet, customized: e.target.checked },
                              },
                            }))
                          }
                          className="accent-black"
                        />
                        <span>Enable Tablet Overrides</span>
                      </label>
                    </div>
                    {config.responsive.tablet.customized && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/10">
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Tablet Height (px)
                          </label>
                          <input
                            type="number"
                            value={config.responsive.tablet.height}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: { ...prev.responsive.tablet, height: Number(e.target.value) },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Tablet Headline Size
                          </label>
                          <input
                            type="text"
                            value={config.responsive.tablet.headlineSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: { ...prev.responsive.tablet, headlineSize: e.target.value },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4]"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mobile Overrides */}
                  <div className="p-4 border border-black/15 bg-white space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold">Mobile Breakpoint Overrides</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.responsive.mobile.customized}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              responsive: {
                                ...prev.responsive,
                                mobile: { ...prev.responsive.mobile, customized: e.target.checked },
                              },
                            }))
                          }
                          className="accent-black"
                        />
                        <span>Enable Mobile Overrides</span>
                      </label>
                    </div>
                    {config.responsive.mobile.customized && (
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-black/10">
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Mobile Height (px)
                          </label>
                          <input
                            type="number"
                            value={config.responsive.mobile.height}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: { ...prev.responsive.mobile, height: Number(e.target.value) },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Mobile Headline Size
                          </label>
                          <input
                            type="text"
                            value={config.responsive.mobile.headlineSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: { ...prev.responsive.mobile, headlineSize: e.target.value },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Mobile Alignment
                          </label>
                          <select
                            value={config.responsive.mobile.textAlign}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    textAlign: e.target.value as BannerAlign,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-neutral-500 mb-1">
                            Button Stack
                          </label>
                          <select
                            value={config.responsive.mobile.buttonLayout}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    buttonLayout: e.target.value as BannerButtonLayout,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="stacked">Stacked Full Width</option>
                            <option value="inline">Inline</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-black/10 bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-black"
                />
                <span className="font-medium">Published &amp; Visible on Storefront</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={saving}
                  className="px-3.5 py-2 border border-[#D4D4D4] bg-white text-xs hover:border-black cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit(false)}
                  className="px-3.5 py-2 border border-black bg-white text-black text-xs font-medium hover:bg-[#F4F4F4] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit(true)}
                  className="px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Publishing...' : 'Publish Live'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Integrated Cloudinary Media Picker */}
      <CloudinaryImagePickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        defaultFolder="banners"
        banners={banners}
        products={products}
        categories={categories}
        brandSettings={brandSettings}
        onSelect={(asset) => {
          if (!pickerTarget) return;
          if (pickerTarget.kind === 'desktop') {
            setImageUrl(asset.url);
            setImagePublicId(asset.publicId);
            updateImageConfig({ visible: true });
          } else if (pickerTarget.kind === 'tablet') {
            setConfig((prev) => ({
              ...prev,
              tabletImageUrl: asset.url,
              tabletImagePublicId: asset.publicId,
            }));
          } else if (pickerTarget.kind === 'mobile') {
            setMobileImageUrl(asset.url);
            setMobileImagePublicId(asset.publicId);
            updateImageConfig({ visible: true });
          } else if (pickerTarget.kind === 'panel') {
            updatePanel(pickerTarget.panelId, {
              imageUrl: asset.url,
              imagePublicId: asset.publicId,
            });
          }
          onNotify('Image applied to banner.');
        }}
      />
    </div>
  );
};
