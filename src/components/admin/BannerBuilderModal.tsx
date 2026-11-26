import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layout,
  Minus,
  Monitor,
  MousePointerClick,
  Plus,
  Sliders,
  Smartphone,
  Tablet,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  BannerAlign,
  BannerButtonConfig,
  BannerButtonLayout,
  BannerButtonSize,
  BannerButtonStyle,
  BannerConfig,
  BannerFontFamily,
  BannerFontWeight,
  BannerImageFit,
  BannerImagePosition,
  BannerLayoutMode,
  BannerTextElementConfig,
  BannerTextsConfig,
  BannerVerticalPosition,
  HeroBanner,
  PageRoute,
} from '../../types';
import {
  createDefaultBannerConfig,
  createDefaultButton,
  INTERNAL_BANNER_ROUTES,
  isValidBannerUrl,
  isValidDestination,
  resolveBannerConfig,
} from '../../lib/bannerUtils';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import { BannerSlideView, BannerViewport } from '../HeroBannerShowcase';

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
  banner: HeroBanner | null; // null when creating new
  isNew: boolean;
  defaultSortOrder: number;
  onClose: () => void;
  onSave: (payload: BannerSavePayload, isNew: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
}

type EditorTab = 'layout' | 'image' | 'text' | 'buttons' | 'responsive';
type TextElementKey = keyof BannerTextsConfig;

const TEXT_ELEMENT_META: { key: TextElementKey; label: string; placeholder: string; multiline?: boolean }[] = [
  {
    key: 'kicker',
    label: 'Kicker / Small Label',
    placeholder: 'e.g., CHOUDHARY & SONS · AUTUMN / WINTER EDITION',
  },
  {
    key: 'headline',
    label: 'Main Headline',
    placeholder: 'e.g., Uniforms That Define Your Identity.',
  },
  {
    key: 'description',
    label: 'Description',
    placeholder: 'Short editorial subheadline or campaign overview...',
    multiline: true,
  },
  {
    key: 'supportingText',
    label: 'Supporting Text',
    placeholder: 'e.g., Direct from our manufacturing floor · Custom logo embroidery & size grading',
    multiline: true,
  },
  {
    key: 'footerText',
    label: 'Small Footer / Campaign Note',
    placeholder: 'e.g., MOQ 25+ UNITS · PAN-INDIA INSTITUTIONAL DISPATCH',
  },
];

const LAYOUT_OPTIONS: { value: BannerLayoutMode; label: string; desc: string }[] = [
  {
    value: 'image-only',
    label: 'Image Only',
    desc: 'Pure visual banner — hides all text and buttons.',
  },
  {
    value: 'text-overlay',
    label: 'Text Overlay on Image',
    desc: 'Full-bleed photo with adjustable scrim and positioned copy.',
  },
  {
    value: 'image-with-text',
    label: 'Image with Text',
    desc: 'Clean visual banner with crisp editorial text below.',
  },
  {
    value: 'split',
    label: 'Split Layout',
    desc: 'Side-by-side copy panel and edge-to-edge photography.',
  },
  {
    value: 'custom',
    label: 'Custom Layout',
    desc: 'Independent top/center/bottom text regions & custom backdrop.',
  },
];

export const BannerBuilderModal: React.FC<BannerBuilderModalProps> = ({
  banner,
  isNew,
  defaultSortOrder,
  onClose,
  onSave,
  onNotify,
}) => {
  const initialConfig = useMemo<BannerConfig>(() => {
    if (banner) {
      return resolveBannerConfig(banner);
    }
    return createDefaultBannerConfig('dark', 'text-overlay');
  }, [banner]);

  const [theme, setTheme] = useState<'dark' | 'light'>(banner?.theme || 'dark');
  const [active, setActive] = useState<boolean>(banner ? banner.active : false);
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
  const [expandedText, setExpandedText] = useState<TextElementKey>('headline');

  const [uploadingSlot, setUploadingSlot] = useState<'desktop' | 'mobile' | null>(null);
  const [uploadProgressText, setUploadProgressText] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Build live HeroBanner object for the exact storefront BannerSlideView preview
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
    return (Object.values(config.texts) as BannerTextElementConfig[]).filter(
      (t) => t.visible && t.text.trim().length > 0
    ).length;
  }, [config.texts, config.layout.mode]);

  const enabledButtonCount = useMemo(() => {
    if (config.layout.mode === 'image-only') return 0;
    return config.buttons.filter((b) => b.enabled && b.label.trim().length > 0).length;
  }, [config.buttons, config.layout.mode]);

  // Helpers to update nested config immutably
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

  const updateTextElement = (key: TextElementKey, patch: Partial<BannerTextElementConfig>) => {
    setConfig((prev) => {
      const nextEl = { ...prev.texts[key], ...patch };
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

  const handleMoveButton = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.buttons.length) return;
    setConfig((prev) => {
      const next = [...prev.buttons];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        buttons: next.map((b, idx) => ({ ...b, order: idx + 1 })),
      };
    });
  };

  const handleSelectLayoutMode = (mode: BannerLayoutMode) => {
    setConfig((prev) => ({
      ...prev,
      image: {
        ...prev.image,
        visible: mode === 'image-only' ? true : prev.image.visible,
      },
      layout: {
        ...prev.layout,
        mode,
        overlayOpacity:
          mode === 'image-only'
            ? 0
            : prev.layout.overlayOpacity === 0 && (mode === 'text-overlay' || mode === 'custom')
              ? 48
              : prev.layout.overlayOpacity,
      },
    }));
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

  const handleImageUpload = async (slot: 'desktop' | 'mobile', file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setUploadingSlot(slot);
    setUploadProgressText(`Uploading ${slot} image to Cloudinary...`);
    try {
      const prevPublicId = slot === 'desktop' ? imagePublicId : mobileImagePublicId;
      const asset = await uploadImageToCloudinary('banners', file, (info) => {
        setUploadProgressText(info.label);
      });
      if (prevPublicId && prevPublicId !== asset.publicId) {
        try {
          await deleteImageFromCloudinary(prevPublicId);
        } catch {
          // Non-fatal cleanup of replaced asset
        }
      }
      if (slot === 'desktop') {
        setImageUrl(asset.url);
        setImagePublicId(asset.publicId);
        updateImageConfig({ visible: true });
      } else {
        setMobileImageUrl(asset.url);
        setMobileImagePublicId(asset.publicId);
        updateImageConfig({ visible: true });
      }
      onNotify(
        slot === 'desktop'
          ? 'Desktop banner image uploaded to Cloudinary.'
          : 'Mobile banner image uploaded to Cloudinary.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingSlot(null);
      setUploadProgressText('');
    }
  };

  const handleRemoveImage = async (slot: 'desktop' | 'mobile') => {
    setFormError(null);
    const pubId = slot === 'desktop' ? imagePublicId : mobileImagePublicId;
    try {
      if (pubId) {
        await deleteImageFromCloudinary(pubId);
      }
      if (slot === 'desktop') {
        setImageUrl('');
        setImagePublicId('');
      } else {
        setMobileImageUrl('');
        setMobileImagePublicId('');
      }
      onNotify(slot === 'desktop' ? 'Desktop banner image removed.' : 'Mobile banner image removed.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to remove image.');
    }
  };

  const handleSubmit = async (publishActive: boolean) => {
    setFormError(null);

    // 1. Validate URLs
    if (imageUrl.trim() && !isValidBannerUrl(imageUrl)) {
      setFormError('Desktop image URL must be a valid https://, http://, or relative / path.');
      setActiveTab('image');
      return;
    }
    if (mobileImageUrl.trim() && !isValidBannerUrl(mobileImageUrl)) {
      setFormError('Mobile image URL must be a valid https://, http://, or relative / path.');
      setActiveTab('image');
      return;
    }

    // 2. Validate enabled button destinations (unless image-only)
    if (config.layout.mode !== 'image-only') {
      for (const btn of config.buttons) {
        if (btn.enabled && btn.label.trim()) {
          if (!isValidDestination(btn.destinationType, btn.destination)) {
            setFormError(
              `Button "${btn.label}" has an invalid destination link. Use an internal page or a valid https:// URL.`
            );
            setActiveTab('buttons');
            return;
          }
        }
      }
    }

    // 3. Ensure banner isn't completely empty
    const hasImage = config.image.visible && (Boolean(imageUrl.trim()) || Boolean(mobileImageUrl.trim()));
    if (config.layout.mode === 'image-only' && !hasImage) {
      setFormError('Image-Only banners require a desktop or mobile banner image.');
      setActiveTab('image');
      return;
    }
    if (!hasImage && visibleTextCount === 0 && enabledButtonCount === 0) {
      setFormError('Please add at least an image, a visible text element, or an enabled button before saving.');
      return;
    }

    // Derive backward-compatible top-level legacy fields from bannerConfig
    const enabledBtns =
      config.layout.mode === 'image-only'
        ? []
        : config.buttons.filter((b) => b.enabled && b.label.trim()).sort((a, b) => a.order - b.order);

    const firstInternal = enabledBtns[0];
    const secondInternal = enabledBtns[1];

    const payload: BannerSavePayload = {
      id: banner?.id,
      kicker:
        config.layout.mode !== 'image-only' && config.texts.kicker.visible
          ? config.texts.kicker.text.trim()
          : '',
      headline:
        config.layout.mode !== 'image-only' && config.texts.headline.visible
          ? config.texts.headline.text.trim()
          : '',
      subheadline:
        config.layout.mode !== 'image-only' && config.texts.description.visible
          ? config.texts.description.text.trim()
          : '',
      primaryCtaLabel: firstInternal ? firstInternal.label.trim() : '',
      primaryCtaRoute:
        firstInternal && firstInternal.destinationType === 'internal'
          ? (firstInternal.destination as PageRoute)
          : 'products',
      secondaryCtaLabel: secondInternal ? secondInternal.label.trim() : '',
      secondaryCtaRoute:
        secondInternal && secondInternal.destinationType === 'internal'
          ? (secondInternal.destination as PageRoute)
          : 'bulk-orders',
      theme,
      imageUrl: imageUrl.trim() || undefined,
      imagePublicId: imagePublicId || undefined,
      mobileImageUrl: mobileImageUrl.trim() || undefined,
      mobileImagePublicId: mobileImagePublicId || undefined,
      bannerConfig: config,
      active: publishActive,
      sortOrder: Math.max(1, Number(sortOrder) || 1),
    };

    setSaving(true);
    try {
      await onSave(payload, isNew);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save banner.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-[1360px] h-[94vh] bg-white border border-black/20 shadow-2xl flex flex-col overflow-hidden">
        {/* TOP HEADER BAR */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-[#E5E5E5] bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-semibold text-black truncate">
              {isNew ? 'Create Homepage Banner' : 'Edit Homepage Banner'}
            </h2>
            <p className="text-[11px] font-mono text-neutral-500">
              {config.layout.mode} · {visibleTextCount} {visibleTextCount === 1 ? 'text' : 'texts'} ·{' '}
              {enabledButtonCount} {enabledButtonCount === 1 ? 'button' : 'buttons'} ·{' '}
              {active ? 'Active' : 'Draft / Hidden'}
            </p>
          </div>

          {/* Device Preview Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[#F4F4F4] border border-[#E5E5E5]">
            {(
              [
                { id: 'desktop', label: 'Desktop', icon: Monitor },
                { id: 'tablet', label: 'Tablet', icon: Tablet },
                { id: 'mobile', label: 'Mobile', icon: Smartphone },
              ] as const
            ).map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setPreviewDevice(d.id)}
                  className={`px-2.5 py-1.5 text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    previewDevice === d.id
                      ? 'bg-black text-white'
                      : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{d.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close banner builder"
            className="w-8 h-8 inline-flex items-center justify-center border border-[#E5E5E5] hover:border-black cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ERROR / UPLOAD PROGRESS BANNER */}
        {(formError || uploadProgressText) && (
          <div
            className={`px-5 py-2.5 text-xs border-b shrink-0 flex items-center justify-between gap-3 ${
              formError
                ? 'bg-neutral-950 text-white border-black'
                : 'bg-[#F5F5F5] text-black border-[#E5E5E5]'
            }`}
          >
            <span>{formError || uploadProgressText}</span>
            {formError && (
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-neutral-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* MAIN SPLIT BODY: LIVE PREVIEW + TABBED CONTROLS */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT: LIVE PREVIEW STAGE */}
          <div className="lg:col-span-7 bg-[#EFEFEF] border-b lg:border-b-0 lg:border-r border-[#E5E5E5] overflow-y-auto p-4 sm:p-6 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-[11px] font-mono text-neutral-600">
              <span>
                Live {previewDevice.charAt(0).toUpperCase() + previewDevice.slice(1)} Preview
                {previewDevice === 'tablet' ? ' (768px)' : previewDevice === 'mobile' ? ' (375px)' : ' (Full Width)'}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-neutral-500">
                  Height:{' '}
                  <strong className="text-black">
                    {previewDevice === 'desktop'
                      ? config.layout.desktopHeight
                      : previewDevice === 'tablet'
                        ? config.responsive.tablet.customized
                          ? config.responsive.tablet.height
                          : Math.round(config.layout.desktopHeight * 0.85)
                        : config.responsive.mobile.customized
                          ? config.responsive.mobile.height
                          : Math.min(400, Number(config.layout.mobileHeight) || 360)}
                    px
                  </strong>
                </span>
                <button
                  type="button"
                  title="Decrease banner height by 40px"
                  onClick={() => {
                    if (previewDevice === 'desktop') {
                      updateLayout({
                        desktopHeight: Math.max(240, config.layout.desktopHeight - 40),
                      });
                    } else if (previewDevice === 'tablet') {
                      const base = config.responsive.tablet.customized
                        ? config.responsive.tablet.height
                        : Math.round(config.layout.desktopHeight * 0.85);
                      setConfig((prev) => ({
                        ...prev,
                        responsive: {
                          ...prev.responsive,
                          tablet: {
                            ...prev.responsive.tablet,
                            customized: true,
                            height: Math.max(200, base - 40),
                          },
                        },
                      }));
                    } else {
                      const base = config.responsive.mobile.customized
                        ? config.responsive.mobile.height
                        : Math.min(400, Number(config.layout.mobileHeight) || 360);
                      const nextH = Math.max(200, base - 40);
                      setConfig((prev) => ({
                        ...prev,
                        layout: { ...prev.layout, mobileHeight: nextH },
                        responsive: {
                          ...prev.responsive,
                          mobile: {
                            ...prev.responsive.mobile,
                            customized: true,
                            height: nextH,
                          },
                        },
                      }));
                    }
                  }}
                  className="px-2 py-0.5 border border-[#D4D4D4] bg-white hover:border-black text-black inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                  <span>40</span>
                </button>
                <button
                  type="button"
                  title="Increase banner height by 40px"
                  onClick={() => {
                    if (previewDevice === 'desktop') {
                      updateLayout({
                        desktopHeight: Math.min(950, config.layout.desktopHeight + 40),
                      });
                    } else if (previewDevice === 'tablet') {
                      const base = config.responsive.tablet.customized
                        ? config.responsive.tablet.height
                        : Math.round(config.layout.desktopHeight * 0.85);
                      setConfig((prev) => ({
                        ...prev,
                        responsive: {
                          ...prev.responsive,
                          tablet: {
                            ...prev.responsive.tablet,
                            customized: true,
                            height: Math.min(900, base + 40),
                          },
                        },
                      }));
                    } else {
                      const base = config.responsive.mobile.customized
                        ? config.responsive.mobile.height
                        : Math.min(400, Number(config.layout.mobileHeight) || 360);
                      const nextH = Math.min(850, base + 40);
                      setConfig((prev) => ({
                        ...prev,
                        layout: { ...prev.layout, mobileHeight: nextH },
                        responsive: {
                          ...prev.responsive,
                          mobile: {
                            ...prev.responsive.mobile,
                            customized: true,
                            height: nextH,
                          },
                        },
                      }));
                    }
                  }}
                  className="px-2 py-0.5 border border-[#D4D4D4] bg-white hover:border-black text-black inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>40</span>
                </button>
                <span className="hidden sm:inline text-neutral-400">·</span>
                <span className="hidden sm:inline">
                  {previewDevice === 'mobile' && mobileImageUrl
                    ? 'Mobile Photo'
                    : imageUrl
                      ? 'Desktop Photo'
                      : 'No Photo'}
                </span>
              </div>
            </div>

            <div className="flex-1 flex items-start justify-center">
              <div
                className="bg-white border border-black/15 shadow-lg overflow-hidden transition-all duration-200"
                style={{
                  width:
                    previewDevice === 'mobile'
                      ? '375px'
                      : previewDevice === 'tablet'
                        ? '768px'
                        : '100%',
                  maxWidth: '100%',
                }}
              >
                <BannerSlideView
                  banner={previewBanner}
                  previewViewport={previewDevice}
                  isPreview
                />
              </div>
            </div>
          </div>

          {/* RIGHT: TABBED BUILDER CONTROLS */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-white">
            {/* Editor Tab Navigation */}
            <div className="grid grid-cols-5 border-b border-[#E5E5E5] bg-[#FAFAFA] shrink-0">
              {(
                [
                  { id: 'layout', label: 'Layout', icon: Layout },
                  { id: 'image', label: 'Image', icon: ImageIcon },
                  { id: 'text', label: 'Text', icon: Type },
                  { id: 'buttons', label: 'Buttons', icon: MousePointerClick },
                  { id: 'responsive', label: 'Devices', icon: Sliders },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2.5 px-1 text-[11px] font-medium flex flex-col items-center justify-center gap-1 border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-black text-black bg-white'
                        : 'border-transparent text-neutral-500 hover:text-black'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Scrollable Controls Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs">
              {/* TAB 1: LAYOUT DESIGNER */}
              {activeTab === 'layout' && (
                <div className="space-y-5">
                  <div>
                    <label className="block font-semibold text-black mb-2">
                      Banner Layout Mode
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {LAYOUT_OPTIONS.map((opt) => {
                        const selected = config.layout.mode === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleSelectLayoutMode(opt.value)}
                            className={`text-left p-3 border transition-colors cursor-pointer ${
                              selected
                                ? 'border-black bg-black text-white'
                                : 'border-[#E5E5E5] hover:border-black bg-white text-black'
                            }`}
                          >
                            <div className="font-semibold text-xs">{opt.label}</div>
                            <div
                              className={`text-[11px] mt-0.5 ${
                                selected ? 'text-neutral-300' : 'text-neutral-500'
                              }`}
                            >
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFEFEF]">
                    <div>
                      <label className="block font-medium mb-1">Surface Theme</label>
                      <select
                        value={theme}
                        onChange={(e) => handleThemeSwitch(e.target.value as 'dark' | 'light')}
                        className="w-full px-2.5 py-2 border border-[#D4D4D4] bg-white"
                      >
                        <option value="dark">Black Monochrome</option>
                        <option value="light">Off-White Editorial</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Slide Order</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={sortOrder}
                        onChange={(e) => setSortOrder(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-2.5 py-2 border border-[#D4D4D4] font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#EFEFEF]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-black">Banner Size &amp; Height</span>
                      <div className="flex items-center gap-1">
                        {[
                          { label: 'Compact', d: 420, m: 300 },
                          { label: 'Editorial', d: 540, m: 360 },
                          { label: 'Full Hero', d: 660, m: 420 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  desktopHeight: preset.d,
                                  mobileHeight: preset.m,
                                },
                              }))
                            }
                            className={`px-2 py-1 text-[10px] font-mono border cursor-pointer ${
                              config.layout.desktopHeight === preset.d
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-neutral-700 border-[#D4D4D4] hover:border-black'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium mb-1">Desktop Height (px)</label>
                        <div className="flex items-stretch gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateLayout({
                                desktopHeight: Math.max(240, config.layout.desktopHeight - 20),
                              })
                            }
                            aria-label="Decrease desktop height"
                            className="px-2 border border-[#D4D4D4] hover:border-black bg-[#FAFAFA] font-mono cursor-pointer"
                          >
                            −20
                          </button>
                          <input
                            type="number"
                            min={240}
                            max={950}
                            step={10}
                            value={config.layout.desktopHeight}
                            onChange={(e) =>
                              updateLayout({
                                desktopHeight: Math.max(240, Math.min(950, Number(e.target.value) || 620)),
                              })
                            }
                            className="w-full px-2.5 py-2 border border-[#D4D4D4] font-mono tabular-nums text-center"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateLayout({
                                desktopHeight: Math.min(950, config.layout.desktopHeight + 20),
                              })
                            }
                            aria-label="Increase desktop height"
                            className="px-2 border border-[#D4D4D4] hover:border-black bg-[#FAFAFA] font-mono cursor-pointer"
                          >
                            +20
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Mobile Height (px)</label>
                        <div className="flex items-stretch gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const nextH = Math.max(200, config.layout.mobileHeight - 20);
                              setConfig((prev) => ({
                                ...prev,
                                layout: { ...prev.layout, mobileHeight: nextH },
                                responsive: {
                                  ...prev.responsive,
                                  mobile: { ...prev.responsive.mobile, height: nextH },
                                },
                              }));
                            }}
                            aria-label="Decrease mobile height"
                            className="px-2 border border-[#D4D4D4] hover:border-black bg-[#FAFAFA] font-mono cursor-pointer"
                          >
                            −20
                          </button>
                          <input
                            type="number"
                            min={200}
                            max={850}
                            step={10}
                            value={config.layout.mobileHeight}
                            onChange={(e) => {
                              const nextH = Math.max(200, Math.min(850, Number(e.target.value) || 360));
                              setConfig((prev) => ({
                                ...prev,
                                layout: { ...prev.layout, mobileHeight: nextH },
                                responsive: {
                                  ...prev.responsive,
                                  mobile: { ...prev.responsive.mobile, height: nextH },
                                },
                              }));
                            }}
                            className="w-full px-2.5 py-2 border border-[#D4D4D4] font-mono tabular-nums text-center"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nextH = Math.min(850, config.layout.mobileHeight + 20);
                              setConfig((prev) => ({
                                ...prev,
                                layout: { ...prev.layout, mobileHeight: nextH },
                                responsive: {
                                  ...prev.responsive,
                                  mobile: { ...prev.responsive.mobile, height: nextH },
                                },
                              }));
                            }}
                            aria-label="Increase mobile height"
                            className="px-2 border border-[#D4D4D4] hover:border-black bg-[#FAFAFA] font-mono cursor-pointer"
                          >
                            +20
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium mb-1">Background Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={config.layout.backgroundColor || '#090909'}
                          onChange={(e) => updateLayout({ backgroundColor: e.target.value })}
                          className="w-9 h-9 border border-[#D4D4D4] cursor-pointer p-0.5"
                        />
                        <input
                          type="text"
                          value={config.layout.backgroundColor}
                          onChange={(e) => updateLayout({ backgroundColor: e.target.value })}
                          className="flex-1 px-2.5 py-2 border border-[#D4D4D4] font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Content Max Width</label>
                      <select
                        value={config.layout.contentWidth}
                        onChange={(e) => updateLayout({ contentWidth: e.target.value })}
                        className="w-full px-2.5 py-2 border border-[#D4D4D4] bg-white"
                      >
                        <option value="520px">Narrow (520px)</option>
                        <option value="680px">Standard (680px)</option>
                        <option value="860px">Wide (860px)</option>
                        <option value="100%">Full Width (100%)</option>
                      </select>
                    </div>
                  </div>

                  {config.layout.mode !== 'image-only' && (
                    <>
                      <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#EFEFEF]">
                        <div>
                          <label className="block font-medium mb-1">Horizontal Pos</label>
                          <select
                            value={config.layout.horizontalPosition}
                            onChange={(e) => {
                              const val = e.target.value as BannerAlign;
                              setConfig((prev) => ({
                                ...prev,
                                layout: { ...prev.layout, horizontalPosition: val },
                                responsive: {
                                  ...prev.responsive,
                                  desktop: { ...prev.responsive.desktop, textPosition: val },
                                },
                              }));
                            }}
                            className="w-full px-2 py-2 border border-[#D4D4D4] bg-white"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Vertical Pos</label>
                          <select
                            value={config.layout.verticalPosition}
                            onChange={(e) =>
                              updateLayout({
                                verticalPosition: e.target.value as BannerVerticalPosition,
                              })
                            }
                            className="w-full px-2 py-2 border border-[#D4D4D4] bg-white"
                          >
                            <option value="top">Top</option>
                            <option value="center">Center</option>
                            <option value="bottom">Bottom</option>
                          </select>
                        </div>
                        <div>
                          <label className="block font-medium mb-1">Content Align</label>
                          <select
                            value={config.layout.contentAlign}
                            onChange={(e) => {
                              const align = e.target.value as BannerAlign;
                              setConfig((prev) => ({
                                ...prev,
                                layout: { ...prev.layout, contentAlign: align },
                                texts: {
                                  kicker: { ...prev.texts.kicker, align },
                                  headline: { ...prev.texts.headline, align },
                                  description: { ...prev.texts.description, align },
                                  supportingText: { ...prev.texts.supportingText, align },
                                  footerText: { ...prev.texts.footerText, align },
                                },
                                buttons: prev.buttons.map((b) => ({ ...b, position: align })),
                              }));
                            }}
                            className="w-full px-2 py-2 border border-[#D4D4D4] bg-white"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                          </select>
                        </div>
                      </div>

                      {/* Overlay Opacity & Color */}
                      <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
                        <div className="flex items-center justify-between">
                          <label className="font-medium">Image Overlay Opacity</label>
                          <span className="font-mono tabular-nums text-neutral-600">
                            {config.layout.overlayOpacity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          value={config.layout.overlayOpacity}
                          onChange={(e) =>
                            updateLayout({ overlayOpacity: Number(e.target.value) })
                          }
                          className="w-full accent-black cursor-pointer"
                        />
                        <div className="flex items-center gap-2">
                          <span className="text-neutral-500">Overlay Tint:</span>
                          <input
                            type="color"
                            value={config.layout.overlayColor || '#000000'}
                            onChange={(e) => updateLayout({ overlayColor: e.target.value })}
                            className="w-7 h-7 border border-[#D4D4D4] cursor-pointer p-0.5"
                          />
                          <input
                            type="text"
                            value={config.layout.overlayColor}
                            onChange={(e) => updateLayout({ overlayColor: e.target.value })}
                            className="w-24 px-2 py-1 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                      </div>

                      {/* Optional Text Area Backdrop */}
                      <div className="space-y-2.5 pt-2 border-t border-[#EFEFEF]">
                        <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                          <input
                            type="checkbox"
                            checked={config.layout.textAreaBgEnabled}
                            onChange={(e) =>
                              updateLayout({ textAreaBgEnabled: e.target.checked })
                            }
                            className="accent-black"
                          />
                          <span>Add subtle background behind text block</span>
                        </label>
                        {config.layout.textAreaBgEnabled && (
                          <div className="grid grid-cols-2 gap-3 pl-5">
                            <div>
                              <label className="block text-[11px] text-neutral-500 mb-1">
                                Text Area Color
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={config.layout.textAreaBgColor || '#090909'}
                                  onChange={(e) =>
                                    updateLayout({ textAreaBgColor: e.target.value })
                                  }
                                  className="w-8 h-8 border border-[#D4D4D4] p-0.5"
                                />
                                <input
                                  type="text"
                                  value={config.layout.textAreaBgColor}
                                  onChange={(e) =>
                                    updateLayout({ textAreaBgColor: e.target.value })
                                  }
                                  className="flex-1 px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] text-neutral-500 mb-1">
                                Opacity ({config.layout.textAreaBgOpacity}%)
                              </label>
                              <input
                                type="range"
                                min={10}
                                max={100}
                                value={config.layout.textAreaBgOpacity}
                                onChange={(e) =>
                                  updateLayout({ textAreaBgOpacity: Number(e.target.value) })
                                }
                                className="w-full accent-black cursor-pointer mt-2"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 2: IMAGE CONTROLS */}
              {activeTab === 'image' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFEFEF]">
                    <label className="inline-flex items-center gap-2 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.image.visible}
                        onChange={(e) => updateImageConfig({ visible: e.target.checked })}
                        className="accent-black"
                      />
                      <span>Show Banner Image</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectLayoutMode(
                          config.layout.mode === 'image-only' ? 'text-overlay' : 'image-only'
                        )
                      }
                      className={`px-3 py-1.5 border text-[11px] font-medium cursor-pointer ${
                        config.layout.mode === 'image-only'
                          ? 'bg-black text-white border-black'
                          : 'border-[#D4D4D4] hover:border-black'
                      }`}
                    >
                      {config.layout.mode === 'image-only'
                        ? 'Image-Only Mode Active'
                        : 'Use Image-Only Mode'}
                    </button>
                  </div>

                  {/* Desktop Image Upload */}
                  <div className="space-y-2">
                    <label className="block font-semibold text-black">
                      Desktop Banner Image (Cloudinary · choudhary-sons/banners/)
                    </label>
                    {imageUrl && (
                      <div className="w-full aspect-[16/7] border border-[#E5E5E5] bg-[#F5F5F5] overflow-hidden">
                        <img
                          src={imageUrl}
                          alt={config.image.altText || 'Desktop banner preview'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-black bg-black text-white hover:bg-neutral-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingSlot === 'desktop'
                            ? 'Uploading...'
                            : imageUrl
                              ? 'Replace Desktop Image'
                              : 'Upload Desktop Image'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingSlot !== null}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleImageUpload('desktop', f);
                          }}
                        />
                      </label>
                      {imageUrl && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveImage('desktop')}
                          className="px-3 py-2 border border-[#D4D4D4] hover:border-black text-neutral-700 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Mobile Image Upload (Optional) */}
                  <div className="space-y-2 pt-3 border-t border-[#EFEFEF]">
                    <label className="block font-semibold text-black">
                      Mobile Banner Image (Optional)
                    </label>
                    <p className="text-[11px] text-neutral-500">
                      If not uploaded, mobile automatically uses the desktop image with responsive crop.
                    </p>
                    {mobileImageUrl && (
                      <div className="w-40 aspect-[4/5] border border-[#E5E5E5] bg-[#F5F5F5] overflow-hidden">
                        <img
                          src={mobileImageUrl}
                          alt={config.image.altText || 'Mobile banner preview'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] hover:border-black cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingSlot === 'mobile'
                            ? 'Uploading...'
                            : mobileImageUrl
                              ? 'Replace Mobile Image'
                              : 'Upload Mobile Image'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingSlot !== null}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleImageUpload('mobile', f);
                          }}
                        />
                      </label>
                      {mobileImageUrl && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveImage('mobile')}
                          className="px-3 py-2 border border-[#D4D4D4] hover:border-black text-neutral-700 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Image Fit & Position */}
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#EFEFEF]">
                    <div>
                      <label className="block font-medium mb-1">Image Fitting</label>
                      <select
                        value={config.image.fit}
                        onChange={(e) =>
                          updateImageConfig({ fit: e.target.value as BannerImageFit })
                        }
                        className="w-full px-2.5 py-2 border border-[#D4D4D4] bg-white"
                      >
                        <option value="cover">Cover (Fill Frame)</option>
                        <option value="contain">Contain (Full Image)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-medium mb-1">Image Position</label>
                      <select
                        value={config.image.position}
                        onChange={(e) =>
                          updateImageConfig({ position: e.target.value as BannerImagePosition })
                        }
                        className="w-full px-2.5 py-2 border border-[#D4D4D4] bg-white"
                      >
                        <option value="center">Center</option>
                        <option value="top">Top</option>
                        <option value="bottom">Bottom</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                        <option value="custom">Custom Position (X / Y %)</option>
                      </select>
                    </div>
                  </div>

                  {config.image.position === 'custom' && (
                    <div className="grid grid-cols-2 gap-3 p-3 bg-[#FAFAFA] border border-[#E5E5E5]">
                      <div>
                        <label className="block text-[11px] mb-1 font-mono">
                          Horizontal X: {config.image.customX}%
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={config.image.customX}
                          onChange={(e) => updateImageConfig({ customX: Number(e.target.value) })}
                          className="w-full accent-black cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1 font-mono">
                          Vertical Y: {config.image.customY}%
                        </label>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={config.image.customY}
                          onChange={(e) => updateImageConfig({ customY: Number(e.target.value) })}
                          className="w-full accent-black cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  {/* Alt Text */}
                  <div>
                    <label className="block font-medium mb-1">Image Alt Text (Optional)</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={config.image.altText}
                      onChange={(e) => updateImageConfig({ altText: e.target.value })}
                      placeholder="Describe the banner image for accessibility & SEO"
                      className="w-full px-3 py-2 border border-[#D4D4D4]"
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: TEXT ELEMENTS */}
              {activeTab === 'text' && (
                <div className="space-y-3">
                  {config.layout.mode === 'image-only' && (
                    <div className="p-3 bg-[#FAFAFA] border border-[#DCDCDC] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-700">
                        Layout is currently set to <strong>Image Only</strong>. Switch layout to show text.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectLayoutMode('text-overlay')}
                        className="px-2.5 py-1 bg-black text-white text-[11px] shrink-0 cursor-pointer"
                      >
                        Enable Text Overlay
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-neutral-500">
                    Every text block is optional. Toggle each element on/off independently — empty or hidden text is never rendered.
                  </p>

                  {TEXT_ELEMENT_META.map((meta) => {
                    const el = config.texts[meta.key];
                    const isOpen = expandedText === meta.key;

                    return (
                      <div key={meta.key} className="border border-[#E5E5E5] bg-white">
                        <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-[#FAFAFA]">
                          <button
                            type="button"
                            onClick={() => setExpandedText(isOpen ? ('' as TextElementKey) : meta.key)}
                            className="flex-1 flex items-center gap-2 text-left cursor-pointer min-w-0"
                          >
                            {isOpen ? (
                              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="font-semibold text-black truncate">{meta.label}</span>
                            {el.text.trim() && (
                              <span className="text-[10px] text-neutral-400 truncate">
                                · {el.text.trim().slice(0, 24)}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => updateTextElement(meta.key, { visible: !el.visible })}
                            className={`px-2 py-1 text-[10px] font-mono border inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                              el.visible
                                ? 'bg-black text-white border-black'
                                : 'bg-white text-neutral-500 border-[#D4D4D4]'
                            }`}
                          >
                            {el.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{el.visible ? 'Shown' : 'Hidden'}</span>
                          </button>
                        </div>

                        {isOpen && (
                          <div className="p-3 space-y-3 border-t border-[#EFEFEF]">
                            <div>
                              <label className="block text-[11px] font-medium mb-1">Text Content</label>
                              {meta.multiline ? (
                                <textarea
                                  rows={2}
                                  value={el.text}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { text: e.target.value })
                                  }
                                  placeholder={meta.placeholder}
                                  className="w-full px-2.5 py-2 border border-[#D4D4D4]"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={el.text}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { text: e.target.value })
                                  }
                                  placeholder={meta.placeholder}
                                  className="w-full px-2.5 py-2 border border-[#D4D4D4]"
                                />
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[11px] mb-1">Font Family</label>
                                <select
                                  value={el.fontFamily}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, {
                                      fontFamily: e.target.value as BannerFontFamily,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                                >
                                  <option value="display">Display Sans</option>
                                  <option value="sans">Clean Body Sans</option>
                                  <option value="serif">Editorial Serif</option>
                                  <option value="mono">Monospace</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Font Weight</label>
                                <select
                                  value={el.fontWeight}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, {
                                      fontWeight: e.target.value as BannerFontWeight,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                                >
                                  <option value="400">Regular (400)</option>
                                  <option value="500">Medium (500)</option>
                                  <option value="600">SemiBold (600)</option>
                                  <option value="700">Bold (700)</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Font Size (px / rem)</label>
                                <input
                                  type="text"
                                  value={el.fontSize}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { fontSize: e.target.value })
                                  }
                                  placeholder="e.g., 56px or 3.5rem"
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Text Color</label>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="color"
                                    value={el.color || '#FFFFFF'}
                                    onChange={(e) =>
                                      updateTextElement(meta.key, { color: e.target.value })
                                    }
                                    className="w-8 h-8 border border-[#D4D4D4] p-0.5 cursor-pointer"
                                  />
                                  <input
                                    type="text"
                                    value={el.color}
                                    onChange={(e) =>
                                      updateTextElement(meta.key, { color: e.target.value })
                                    }
                                    className="flex-1 px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                  />
                                </div>
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Letter Spacing</label>
                                <input
                                  type="text"
                                  value={el.letterSpacing}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { letterSpacing: e.target.value })
                                  }
                                  placeholder="-0.02em / 0.16em"
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Line Height</label>
                                <input
                                  type="text"
                                  value={el.lineHeight}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { lineHeight: e.target.value })
                                  }
                                  placeholder="1.08 / 1.5"
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Alignment</label>
                                <select
                                  value={el.align}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, {
                                      align: e.target.value as BannerAlign,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                                >
                                  <option value="left">Left</option>
                                  <option value="center">Center</option>
                                  <option value="right">Right</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Position (Custom)</label>
                                <select
                                  value={el.verticalPosition}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, {
                                      verticalPosition: e.target.value as BannerVerticalPosition,
                                    })
                                  }
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                                >
                                  <option value="top">Top</option>
                                  <option value="center">Center</option>
                                  <option value="bottom">Bottom</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] mb-1">Max Text Width</label>
                                <input
                                  type="text"
                                  value={el.maxWidth}
                                  onChange={(e) =>
                                    updateTextElement(meta.key, { maxWidth: e.target.value })
                                  }
                                  placeholder="640px or 100%"
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              </div>
                              <div className="flex items-end pb-1.5">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={el.textShadow}
                                    onChange={(e) =>
                                      updateTextElement(meta.key, { textShadow: e.target.checked })
                                    }
                                    className="accent-black"
                                  />
                                  <span>Text Shadow</span>
                                </label>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 4: FLEXIBLE BUTTON MANAGER */}
              {activeTab === 'buttons' && (
                <div className="space-y-4">
                  {config.layout.mode === 'image-only' && (
                    <div className="p-3 bg-[#FAFAFA] border border-[#DCDCDC] flex items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-700">
                        Buttons are hidden while <strong>Image Only</strong> mode is selected.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectLayoutMode('text-overlay')}
                        className="px-2.5 py-1 bg-black text-white text-[11px] shrink-0 cursor-pointer"
                      >
                        Switch Layout
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-black">Banner Buttons</h3>
                      <p className="text-[11px] text-neutral-500">
                        Add zero, one, two, or multiple buttons. Disabled buttons leave zero empty space.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddButton}
                      className="px-3 py-1.5 bg-black text-white text-[11px] font-medium inline-flex items-center gap-1.5 hover:bg-neutral-800 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Button</span>
                    </button>
                  </div>

                  {config.buttons.length === 0 ? (
                    <div className="p-6 border border-dashed border-[#D4D4D4] text-center space-y-2">
                      <p className="text-xs font-medium text-black">No buttons configured</p>
                      <p className="text-[11px] text-neutral-500">
                        This banner will display cleanly with no button area or extra bottom padding.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {config.buttons.map((btn, idx) => (
                        <div key={btn.id} className="border border-[#E5E5E5] bg-white p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFEFEF]">
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-mono text-neutral-500">
                                #{idx + 1}
                              </span>
                              <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={btn.enabled}
                                  onChange={(e) =>
                                    updateButton(btn.id, { enabled: e.target.checked })
                                  }
                                  className="accent-black"
                                />
                                <span>{btn.enabled ? 'Enabled' : 'Disabled'}</span>
                              </label>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveButton(idx, -1)}
                                aria-label="Move button up"
                                className="p-1 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === config.buttons.length - 1}
                                onClick={() => handleMoveButton(idx, 1)}
                                aria-label="Move button down"
                                className="p-1 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveButton(btn.id)}
                                aria-label="Remove button"
                                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="col-span-2">
                              <label className="block text-[11px] mb-1">Button Label</label>
                              <input
                                type="text"
                                maxLength={60}
                                value={btn.label}
                                onChange={(e) => updateButton(btn.id, { label: e.target.value })}
                                placeholder="e.g., Explore Collections"
                                className="w-full px-2.5 py-1.5 border border-[#D4D4D4]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Link Type</label>
                              <select
                                value={btn.destinationType}
                                onChange={(e) => {
                                  const t = e.target.value as 'internal' | 'external';
                                  updateButton(btn.id, {
                                    destinationType: t,
                                    destination: t === 'internal' ? 'products' : 'https://',
                                  });
                                }}
                                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                              >
                                <option value="internal">Storefront Page</option>
                                <option value="external">Custom URL</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Destination</label>
                              {btn.destinationType === 'internal' ? (
                                <select
                                  value={btn.destination}
                                  onChange={(e) =>
                                    updateButton(btn.id, { destination: e.target.value })
                                  }
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                                >
                                  {INTERNAL_BANNER_ROUTES.map((r) => (
                                    <option key={r.value} value={r.value}>
                                      {r.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="url"
                                  value={btn.destination}
                                  onChange={(e) =>
                                    updateButton(btn.id, { destination: e.target.value })
                                  }
                                  placeholder="https://... or /products"
                                  className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                                />
                              )}
                            </div>

                            <div>
                              <label className="block text-[11px] mb-1">Style</label>
                              <select
                                value={btn.style}
                                onChange={(e) =>
                                  updateButton(btn.id, {
                                    style: e.target.value as BannerButtonStyle,
                                  })
                                }
                                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                              >
                                <option value="solid">Solid</option>
                                <option value="outline">Outline</option>
                                <option value="text">Text Only</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Size</label>
                              <select
                                value={btn.size}
                                onChange={(e) =>
                                  updateButton(btn.id, {
                                    size: e.target.value as BannerButtonSize,
                                  })
                                }
                                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                              >
                                <option value="sm">Small</option>
                                <option value="md">Medium</option>
                                <option value="lg">Large</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[11px] mb-1">Background</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={
                                    btn.bgColor && btn.bgColor.startsWith('#')
                                      ? btn.bgColor
                                      : '#FFFFFF'
                                  }
                                  onChange={(e) =>
                                    updateButton(btn.id, { bgColor: e.target.value })
                                  }
                                  className="w-7 h-7 border border-[#D4D4D4] p-0.5 cursor-pointer"
                                />
                                <input
                                  type="text"
                                  value={btn.bgColor}
                                  onChange={(e) =>
                                    updateButton(btn.id, { bgColor: e.target.value })
                                  }
                                  className="flex-1 px-2 py-1 border border-[#D4D4D4] font-mono text-[11px]"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Text Color</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={btn.textColor || '#0A0A0A'}
                                  onChange={(e) =>
                                    updateButton(btn.id, { textColor: e.target.value })
                                  }
                                  className="w-7 h-7 border border-[#D4D4D4] p-0.5 cursor-pointer"
                                />
                                <input
                                  type="text"
                                  value={btn.textColor}
                                  onChange={(e) =>
                                    updateButton(btn.id, { textColor: e.target.value })
                                  }
                                  className="flex-1 px-2 py-1 border border-[#D4D4D4] font-mono text-[11px]"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Border Color</label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="color"
                                  value={btn.borderColor || '#FFFFFF'}
                                  onChange={(e) =>
                                    updateButton(btn.id, { borderColor: e.target.value })
                                  }
                                  className="w-7 h-7 border border-[#D4D4D4] p-0.5 cursor-pointer"
                                />
                                <input
                                  type="text"
                                  value={btn.borderColor}
                                  onChange={(e) =>
                                    updateButton(btn.id, { borderColor: e.target.value })
                                  }
                                  className="flex-1 px-2 py-1 border border-[#D4D4D4] font-mono text-[11px]"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[11px] mb-1">Position</label>
                              <select
                                value={btn.position}
                                onChange={(e) =>
                                  updateButton(btn.id, {
                                    position: e.target.value as BannerAlign,
                                  })
                                }
                                className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                              >
                                <option value="left">Left</option>
                                <option value="center">Center</option>
                                <option value="right">Right</option>
                              </select>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: RESPONSIVE DESKTOP / TABLET / MOBILE */}
              {activeTab === 'responsive' && (
                <div className="space-y-5">
                  {/* DESKTOP */}
                  <div className="border border-[#E5E5E5] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-black inline-flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5" /> Desktop / Laptop
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('desktop')}
                        className="text-[11px] underline text-neutral-600 hover:text-black cursor-pointer"
                      >
                        Preview Desktop
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] mb-1">Banner Height (px)</label>
                        <input
                          type="number"
                          min={240}
                          max={950}
                          value={config.layout.desktopHeight}
                          onChange={(e) =>
                            updateLayout({ desktopHeight: Number(e.target.value) || 620 })
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1">Button Layout</label>
                        <select
                          value={config.responsive.desktop.buttonLayout}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              responsive: {
                                ...prev.responsive,
                                desktop: {
                                  ...prev.responsive.desktop,
                                  buttonLayout: e.target.value as BannerButtonLayout,
                                },
                              },
                            }))
                          }
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                        >
                          <option value="inline">Inline (Row)</option>
                          <option value="stacked">Stacked (Column)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1">Headline Size</label>
                        <input
                          type="text"
                          value={config.responsive.desktop.headlineSize}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConfig((prev) => ({
                              ...prev,
                              texts: {
                                ...prev.texts,
                                headline: { ...prev.texts.headline, fontSize: val },
                              },
                              responsive: {
                                ...prev.responsive,
                                desktop: { ...prev.responsive.desktop, headlineSize: val },
                              },
                            }));
                          }}
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] mb-1">Description Size</label>
                        <input
                          type="text"
                          value={config.responsive.desktop.descriptionSize}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConfig((prev) => ({
                              ...prev,
                              texts: {
                                ...prev.texts,
                                description: { ...prev.texts.description, fontSize: val },
                              },
                              responsive: {
                                ...prev.responsive,
                                desktop: { ...prev.responsive.desktop, descriptionSize: val },
                              },
                            }));
                          }}
                          className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  {/* TABLET */}
                  <div className="border border-[#E5E5E5] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 font-semibold text-black cursor-pointer">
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
                        <Tablet className="w-3.5 h-3.5" />
                        <span>Customize Tablet Settings</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('tablet')}
                        className="text-[11px] underline text-neutral-600 hover:text-black cursor-pointer"
                      >
                        Preview Tablet
                      </button>
                    </div>
                    {!config.responsive.tablet.customized ? (
                      <p className="text-[11px] text-neutral-500">
                        Automatically scaling proportionally from Desktop settings.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] mb-1">Tablet Height (px)</label>
                          <input
                            type="number"
                            min={220}
                            max={900}
                            value={config.responsive.tablet.height}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    height: Number(e.target.value) || 540,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Content Align</label>
                          <select
                            value={config.responsive.tablet.contentAlign}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    contentAlign: e.target.value as BannerAlign,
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
                          <label className="block text-[11px] mb-1">Headline Size</label>
                          <input
                            type="text"
                            value={config.responsive.tablet.headlineSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    headlineSize: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Description Size</label>
                          <input
                            type="text"
                            value={config.responsive.tablet.descriptionSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    descriptionSize: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Image Fit</label>
                          <select
                            value={config.responsive.tablet.imageFit}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    imageFit: e.target.value as BannerImageFit,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="cover">Cover</option>
                            <option value="contain">Contain</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Image Position</label>
                          <select
                            value={config.responsive.tablet.imagePosition}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  tablet: {
                                    ...prev.responsive.tablet,
                                    imagePosition: e.target.value as BannerImagePosition,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="center">Center</option>
                            <option value="top">Top</option>
                            <option value="bottom">Bottom</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                            <option value="custom">Custom</option>
                          </select>
                        </div>
                        {config.responsive.tablet.imagePosition === 'custom' && (
                          <div className="col-span-2 grid grid-cols-2 gap-3 p-2.5 bg-[#FAFAFA] border border-[#E5E5E5]">
                            <div>
                              <label className="block text-[11px] font-mono mb-1">
                                Tablet X: {config.responsive.tablet.imageCustomX}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={config.responsive.tablet.imageCustomX}
                                onChange={(e) =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    responsive: {
                                      ...prev.responsive,
                                      tablet: {
                                        ...prev.responsive.tablet,
                                        imageCustomX: Number(e.target.value),
                                      },
                                    },
                                  }))
                                }
                                className="w-full accent-black cursor-pointer"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-mono mb-1">
                                Tablet Y: {config.responsive.tablet.imageCustomY}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={config.responsive.tablet.imageCustomY}
                                onChange={(e) =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    responsive: {
                                      ...prev.responsive,
                                      tablet: {
                                        ...prev.responsive.tablet,
                                        imageCustomY: Number(e.target.value),
                                      },
                                    },
                                  }))
                                }
                                className="w-full accent-black cursor-pointer"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* MOBILE */}
                  <div className="border border-[#E5E5E5] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 font-semibold text-black cursor-pointer">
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
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Customize Mobile Settings</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setPreviewDevice('mobile')}
                        className="text-[11px] underline text-neutral-600 hover:text-black cursor-pointer"
                      >
                        Preview Mobile
                      </button>
                    </div>
                    {!config.responsive.mobile.customized ? (
                      <p className="text-[11px] text-neutral-500">
                        Using responsive mobile defaults (scaled typography, stacked buttons, safe crop).
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] mb-1">Mobile Height (px)</label>
                          <input
                            type="number"
                            min={200}
                            max={850}
                            value={config.responsive.mobile.height}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    height: Number(e.target.value) || 460,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Text Alignment</label>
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
                          <label className="block text-[11px] mb-1">Headline Size</label>
                          <input
                            type="text"
                            value={config.responsive.mobile.headlineSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    headlineSize: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Description Size</label>
                          <input
                            type="text"
                            value={config.responsive.mobile.descriptionSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    descriptionSize: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Content Vertical Pos</label>
                          <select
                            value={config.responsive.mobile.contentVerticalPosition}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    contentVerticalPosition: e.target
                                      .value as BannerVerticalPosition,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="top">Top</option>
                            <option value="center">Center</option>
                            <option value="bottom">Bottom</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Content Horizontal Pos</label>
                          <select
                            value={config.responsive.mobile.contentHorizontalPosition}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    contentHorizontalPosition: e.target.value as BannerAlign,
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
                          <label className="block text-[11px] mb-1">Button Layout</label>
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
                            <option value="stacked">Stacked</option>
                            <option value="inline">Inline</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Button Size</label>
                          <select
                            value={config.responsive.mobile.buttonSize}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    buttonSize: e.target.value as BannerButtonSize,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="sm">Small</option>
                            <option value="md">Medium</option>
                            <option value="lg">Large</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Mobile Image Fit</label>
                          <select
                            value={config.responsive.mobile.imageFit}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    imageFit: e.target.value as BannerImageFit,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="cover">Cover</option>
                            <option value="contain">Contain</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] mb-1">Mobile Crop Position</label>
                          <select
                            value={config.responsive.mobile.imagePosition}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                responsive: {
                                  ...prev.responsive,
                                  mobile: {
                                    ...prev.responsive.mobile,
                                    imagePosition: e.target.value as BannerImagePosition,
                                  },
                                },
                              }))
                            }
                            className="w-full px-2 py-1.5 border border-[#D4D4D4] bg-white"
                          >
                            <option value="center">Center</option>
                            <option value="top">Top</option>
                            <option value="bottom">Bottom</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                            <option value="custom">Custom</option>
                          </select>
                        </div>
                        {config.responsive.mobile.imagePosition === 'custom' && (
                          <div className="col-span-2 grid grid-cols-2 gap-3 p-2.5 bg-[#FAFAFA] border border-[#E5E5E5]">
                            <div>
                              <label className="block text-[11px] font-mono mb-1">
                                Mobile X: {config.responsive.mobile.imageCustomX}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={config.responsive.mobile.imageCustomX}
                                onChange={(e) =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    responsive: {
                                      ...prev.responsive,
                                      mobile: {
                                        ...prev.responsive.mobile,
                                        imageCustomX: Number(e.target.value),
                                      },
                                    },
                                  }))
                                }
                                className="w-full accent-black cursor-pointer"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-mono mb-1">
                                Mobile Y: {config.responsive.mobile.imageCustomY}%
                              </label>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={config.responsive.mobile.imageCustomY}
                                onChange={(e) =>
                                  setConfig((prev) => ({
                                    ...prev,
                                    responsive: {
                                      ...prev.responsive,
                                      mobile: {
                                        ...prev.responsive.mobile,
                                        imageCustomY: Number(e.target.value),
                                      },
                                    },
                                  }))
                                }
                                className="w-full accent-black cursor-pointer"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* FOOTER ACTIONS */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-[#E5E5E5] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-black"
                />
                <span>Active on Homepage</span>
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
                  disabled={saving || uploadingSlot !== null}
                  onClick={() => void handleSubmit(false)}
                  className="px-3.5 py-2 border border-black bg-white text-black text-xs font-medium hover:bg-[#F4F4F4] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  disabled={saving || uploadingSlot !== null}
                  onClick={() => void handleSubmit(active)}
                  className="px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? 'Saving...'
                    : isNew
                      ? active
                        ? 'Save & Publish'
                        : 'Save Banner'
                      : 'Update Banner'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
