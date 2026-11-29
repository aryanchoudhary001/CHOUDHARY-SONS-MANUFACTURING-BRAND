import React, { useMemo } from 'react';
import { ArrowRight, ExternalLink, Phone, ShieldCheck, X } from 'lucide-react';
import {
  BrandSettings,
  Category,
  FactoryShowcaseConfig,
  MenuBannerItem,
  MenuDestinationType,
  MenuNavigationConfig,
  PageRoute,
  Product,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { FactoryShowcaseSection } from './FactoryShowcaseSection';
import {
  getPublishedMenuNavigation,
  isMenuBannerScheduledActive,
} from '../config/navigationAndFactory';
import { getFontStack } from '../config/storefrontStudio';

interface EditorialMenuOverlayProps {
  open: boolean;
  onClose: () => void;
  brandSettings: BrandSettings;
  categories: Category[];
  products: Product[];
  currentRoute: PageRoute;
  customerUser: { displayName: string | null; email: string | null; phoneNumber?: string | null } | null;
  isAdmin: boolean;
  cartCount: number;
  onNavigate: (route: PageRoute) => void;
  onSelectCategory: (slug: string) => void;
  onOpenCart: () => void;
  closeButtonRef?: React.RefObject<HTMLButtonElement | null>;
  previewMenuConfig?: MenuNavigationConfig;
  previewFactoryConfig?: FactoryShowcaseConfig;
  previewViewport?: 'desktop' | 'mobile';
  embeddedPreview?: boolean;
}

function isDarkHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

function isSafeExternalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed);
}

export const EditorialMenuOverlay: React.FC<EditorialMenuOverlayProps> = ({
  open,
  onClose,
  brandSettings,
  categories,
  products,
  currentRoute,
  customerUser,
  isAdmin,
  cartCount,
  onNavigate,
  onSelectCategory,
  onOpenCart,
  closeButtonRef,
  previewMenuConfig,
  previewFactoryConfig,
  previewViewport,
  embeddedPreview = false,
}) => {
  const menuCfg = useMemo(() => {
    if (previewMenuConfig) return previewMenuConfig;
    return getPublishedMenuNavigation(brandSettings.menuNavigation);
  }, [previewMenuConfig, brandSettings.menuNavigation]);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.visible && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const visibleExploreItems = useMemo(
    () =>
      menuCfg.exploreItems
        .filter((item) => item.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [menuCfg.exploreItems]
  );

  const activeMenuBanners = useMemo(
    () =>
      menuCfg.banners
        .filter((b) => isMenuBannerScheduledActive(b))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [menuCfg.banners]
  );

  if (!open) return null;

  const isDarkMenu = isDarkHex(menuCfg.menuBgColor);
  const isFullscreen =
    menuCfg.menuLayout === 'fullscreen-editorial' && previewViewport !== 'mobile';
  const fontStack = getFontStack(menuCfg.menuFont);
  const borderClass = isDarkMenu ? 'border-white/15' : 'border-[#E5E5E5]';
  const mutedTextClass = isDarkMenu ? 'text-white/65' : 'text-neutral-500';
  const subtleCardBg = isDarkMenu ? 'bg-white/[0.04]' : 'bg-[#FAFAFA]';

  const cleanPhoneHref = brandSettings.contactPhone
    ? `tel:${brandSettings.contactPhone.replace(/[^+\d]/g, '')}`
    : null;

  const handleDestination = (destType: MenuDestinationType, target: string) => {
    if (embeddedPreview) return;
    if (destType === 'external') {
      if (isSafeExternalUrl(target)) {
        window.location.assign(target);
      }
      return;
    }
    onClose();
    if (destType === 'category') {
      onSelectCategory(target);
      return;
    }
    onNavigate((target as PageRoute) || 'home');
  };

  const renderMenuBannerCard = (banner: MenuBannerItem) => {
    const isMobilePreview = previewViewport === 'mobile';
    const desktopSrc = banner.desktopImageUrl || banner.mobileImageUrl;
    const mobileSrc = banner.mobileImageUrl || banner.desktopImageUrl;
    const chosenSrc = isMobilePreview ? mobileSrc : desktopSrc;
    const animClass =
      banner.animation === 'fade'
        ? 'cs-menu-banner-fade'
        : banner.animation === 'slide'
          ? 'cs-menu-banner-slide'
          : banner.animation === 'zoom'
            ? 'cs-menu-banner-zoom'
            : '';
    const alignClass =
      banner.textAlign === 'center'
        ? 'items-center text-center'
        : banner.textAlign === 'right'
          ? 'items-end text-right'
          : 'items-start text-left';

    const innerContent = (
      <div
        style={{
          minHeight: `${isMobilePreview ? Math.min(220, banner.heightPx) : banner.heightPx}px`,
          color: banner.textColor || '#FFFFFF',
        }}
        className={`relative w-full overflow-hidden border ${borderClass} flex flex-col justify-end p-5 sm:p-7 ${alignClass} ${animClass} group`}
      >
        {chosenSrc ? (
          <img
            src={chosenSrc}
            alt={banner.title || 'Editorial campaign banner'}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={{
              objectPosition: `${banner.focalX}% ${banner.focalY}%`,
            }}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="absolute inset-0 bg-[#141414]" />
        )}
        <div
          aria-hidden="true"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${Math.min(0.85, Math.max(0, banner.overlayOpacity / 100))})`,
          }}
          className="absolute inset-0"
        />

        <div className={`relative z-10 max-w-xl space-y-1.5 flex flex-col ${alignClass}`}>
          {banner.kicker && (
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-85">
              {banner.kicker}
            </span>
          )}
          <h4 className="font-display text-lg sm:text-2xl font-semibold leading-tight">
            {banner.title}
          </h4>
          {banner.description && (
            <p className="text-xs sm:text-sm opacity-90 leading-relaxed max-w-md">
              {banner.description}
            </p>
          )}
          {banner.buttonLabel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDestination(banner.linkType, banner.linkTarget);
              }}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 bg-white text-black text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              <span>{banner.buttonLabel}</span>
              {banner.linkType === 'external' ? (
                <ExternalLink className="w-3.5 h-3.5" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    );

    if (banner.clickable && !banner.buttonLabel) {
      return (
        <button
          key={banner.id}
          type="button"
          onClick={() => handleDestination(banner.linkType, banner.linkTarget)}
          className="w-full text-left cursor-pointer"
        >
          {innerContent}
        </button>
      );
    }

    return <div key={banner.id}>{innerContent}</div>;
  };

  const renderFactoryBlock = () => {
    if (!menuCfg.showFactoryShowcase) return null;
    return (
      <div className={`pt-8 border-t ${borderClass}`}>
        <FactoryShowcaseSection
          config={previewFactoryConfig || brandSettings.factoryShowcase}
          variant={embeddedPreview ? 'preview' : 'menu'}
          isDarkSurface={isDarkMenu}
          compact
        />
      </div>
    );
  };

  const shellContent = (
    <div
      style={{
        backgroundColor: menuCfg.menuBgColor,
        color: menuCfg.menuTextColor,
        fontFamily: fontStack,
      }}
      className="flex flex-col h-full w-full overflow-hidden"
    >
      {/* Top Bar */}
      <div className={`px-5 sm:px-8 h-16 sm:h-[72px] border-b ${borderClass} flex items-center justify-between shrink-0`}>
        <button
          type="button"
          onClick={() => {
            if (embeddedPreview) return;
            onClose();
            onNavigate('home');
          }}
          className="cursor-pointer text-left"
        >
          <BrandLogo
            logoDataUrl={brandSettings.logoDataUrl}
            brandIdentity={brandSettings.brandIdentity}
            placement="drawer"
            variant={isDarkMenu ? 'light' : 'dark'}
            size="sm"
          />
        </button>

        <div className="flex items-center gap-3">
          {!embeddedPreview && cleanPhoneHref && (
            <a
              href={cleanPhoneHref}
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-mono hover:underline ${mutedTextClass}`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="tabular-nums">{brandSettings.contactPhone}</span>
            </a>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className={`w-10 h-10 -mr-2 inline-flex items-center justify-center hover:opacity-65 transition-opacity cursor-pointer`}
          >
            <X className="w-5 h-5 stroke-[1.6]" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto">
        <div
          className={`${
            isFullscreen ? 'max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-8 sm:py-10' : 'px-5 sm:px-8 py-8'
          } space-y-10`}
        >
          <div
            className={
              isFullscreen
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start'
                : 'space-y-9'
            }
          >
            {/* LEFT COLUMN: Explore + Categories + Customer Desk */}
            <div className={isFullscreen ? 'lg:col-span-5 space-y-8' : 'space-y-8'}>
              {menuCfg.showExplore && visibleExploreItems.length > 0 && (
                <div>
                  <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass} mb-4`}>
                    {menuCfg.exploreHeading || 'Explore CHOUDHARY & SONS'}
                  </p>
                  <ul className="space-y-1">
                    {visibleExploreItems.map((item) => {
                      const isCurrent =
                        item.destinationType === 'route' &&
                        (currentRoute === item.destination ||
                          (item.destination === 'journal' && currentRoute === 'journal-article')) &&
                        item.label !== 'Request a Quotation';
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => handleDestination(item.destinationType, item.destination)}
                            className={`w-full py-2 flex items-center justify-between text-left tracking-[-0.015em] transition-colors cursor-pointer group ${
                              isFullscreen
                                ? 'text-xl sm:text-2xl'
                                : 'text-lg sm:text-xl'
                            } ${isCurrent ? 'font-semibold' : 'font-normal opacity-85 hover:opacity-100'}`}
                          >
                            <span>{item.label}</span>
                            {item.destinationType === 'external' ? (
                              <ExternalLink className={`w-4 h-4 ${mutedTextClass}`} />
                            ) : (
                              <ArrowRight
                                className={`w-4 h-4 transition-transform group-hover:translate-x-1 ${mutedTextClass}`}
                              />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {menuCfg.showCategories && visibleCategories.length > 0 && (
                <div className={`pt-6 border-t ${borderClass}`}>
                  <div className="flex items-center justify-between mb-4">
                    <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass}`}>
                      Shop by Category
                    </p>
                    <button
                      type="button"
                      onClick={() => handleDestination('route', 'products')}
                      className="text-[11px] font-mono uppercase tracking-[0.12em] underline underline-offset-4 cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                    {visibleCategories.map((cat) => {
                      const styleCount = products.filter(
                        (p) =>
                          p.published &&
                          (p.categoryId === cat.id || p.categorySlug === cat.slug)
                      ).length;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleDestination('category', cat.slug)}
                          className={`py-2 flex items-center justify-between text-left hover:pl-1 transition-all cursor-pointer group border-b ${borderClass}`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="text-sm font-medium group-hover:underline underline-offset-4 truncate">
                              {cat.name}
                            </p>
                            {cat.fabricFocus && (
                              <p className={`text-[11px] mt-0.5 truncate ${mutedTextClass}`}>
                                {cat.fabricFocus}
                              </p>
                            )}
                          </div>
                          <span className={`text-[11px] font-mono tabular-nums shrink-0 ${mutedTextClass}`}>
                            {styleCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Account & Quick Utility */}
              <div className={`pt-6 border-t ${borderClass} space-y-3`}>
                <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass}`}>
                  Customer Desk
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleDestination('route', customerUser ? 'account' : 'login')
                    }
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer text-center ${
                      isDarkMenu
                        ? 'bg-white text-black hover:bg-neutral-200'
                        : 'bg-black text-white hover:bg-neutral-800'
                    }`}
                  >
                    {customerUser ? 'My Account' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (embeddedPreview) return;
                      onClose();
                      onOpenCart();
                    }}
                    className={`px-4 py-3 border text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer text-center ${
                      isDarkMenu
                        ? 'border-white/40 text-white hover:bg-white/10'
                        : 'border-black text-black hover:bg-[#F5F5F5]'
                    }`}
                  >
                    Bag ({cartCount})
                  </button>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDestination('route', 'admin')}
                    className={`w-full px-4 py-2.5 border text-xs font-mono uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer ${borderClass}`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Menu Banners + Optional Right-Column / After-Banners Factory Showcase */}
            {(isFullscreen ||
              (menuCfg.showMenuBanners && activeMenuBanners.length > 0) ||
              (menuCfg.showFactoryShowcase &&
                (menuCfg.factoryPlacement === 'right-column' ||
                  menuCfg.factoryPlacement === 'after-banners'))) && (
              <div className={isFullscreen ? 'lg:col-span-7 space-y-6' : 'space-y-6'}>
                {menuCfg.showMenuBanners && activeMenuBanners.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass}`}>
                        Featured Campaigns
                      </p>
                      <span className={`text-[10px] font-mono ${mutedTextClass} tabular-nums`}>
                        {activeMenuBanners.length} Active
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                      {activeMenuBanners.map((banner) => renderMenuBannerCard(banner))}
                    </div>
                  </div>
                )}

                {menuCfg.showMenuBanners && activeMenuBanners.length === 0 && isFullscreen && (
                  <div className={`border ${borderClass} ${subtleCardBg} p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                    <div>
                      <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass}`}>
                        Institutional Tailoring Desk
                      </p>
                      <h3 className="mt-1 font-display text-xl sm:text-2xl font-semibold">
                        Customise Uniforms for Your Entire Team
                      </h3>
                      <p className={`mt-1.5 text-xs sm:text-sm ${mutedTextClass} max-w-lg`}>
                        Configure garments, GSM fabrics, branded embroidery placement, and graded size sheets with batch-matched precision.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDestination('route', 'custom-uniforms')}
                      className={`px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] shrink-0 inline-flex items-center gap-2 cursor-pointer ${
                        isDarkMenu
                          ? 'bg-white text-black hover:bg-neutral-200'
                          : 'bg-black text-white hover:bg-neutral-800'
                      }`}
                    >
                      <span>Customise Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {(menuCfg.factoryPlacement === 'right-column' ||
                  menuCfg.factoryPlacement === 'after-banners') &&
                  renderFactoryBlock()}
              </div>
            )}
          </div>

          {/* BOTTOM PLACEMENT: Full-Width Factory Showcase */}
          {menuCfg.factoryPlacement === 'bottom' && renderFactoryBlock()}
        </div>
      </div>

      {/* Footer Strip */}
      <div className={`px-5 sm:px-8 py-3.5 border-t ${borderClass} flex items-center justify-between gap-3 text-xs shrink-0`}>
        <span className={`font-mono text-[10px] uppercase tracking-[0.16em] ${mutedTextClass}`}>
          CHOUDHARY &amp; SONS · UNIFORM MANUFACTURING
        </span>
        {cleanPhoneHref && (
          <a href={cleanPhoneHref} className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline">
            <Phone className="w-3.5 h-3.5" />
            <span className="tabular-nums">{brandSettings.contactPhone}</span>
          </a>
        )}
      </div>
    </div>
  );

  if (embeddedPreview) {
    return (
      <div
        data-preview-viewport={previewViewport}
        className="w-full h-full overflow-hidden border border-[#E5E5E5]"
      >
        {shellContent}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex"
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation"
    >
      <div
        onClick={onClose}
        className="cs-backdrop-fade fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <aside
        className={`relative z-10 h-full overflow-hidden shadow-2xl ${
          isFullscreen
            ? 'cs-menu-fullscreen w-full'
            : `cs-drawer-left w-full max-w-[520px] border-r ${borderClass}`
        }`}
      >
        {shellContent}
      </aside>
    </div>
  );
};
