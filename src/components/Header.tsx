import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Heart,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { BrandSettings, Category, PageRoute, Product } from '../types';
import { BrandLogo } from './BrandLogo';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { hasCustomThemeOverrides } from '../config/storefrontStudio';

interface HeaderProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  cartCount: number;
  wishlistCount?: number;
  onOpenCart: () => void;
  onSelectCategory?: (slug: string) => void;
  brandSettings: BrandSettings;
  products: Product[];
  categories?: Category[];
  onSelectProduct: (product: Product) => void;
  customerUser: { displayName: string | null; email: string | null; phoneNumber?: string | null } | null;
  isAdmin: boolean;
}

const DESKTOP_PRIMARY_NAV: { label: string; route: PageRoute }[] = [
  { label: 'Collections', route: 'products' },
  { label: 'Custom Uniforms', route: 'custom-uniforms' },
  { label: 'Bulk Orders', route: 'bulk-orders' },
  { label: 'Journal', route: 'journal' },
  { label: 'About', route: 'about' },
];

function isDarkHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.slice(1);
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export const Header: React.FC<HeaderProps> = ({
  currentRoute,
  onNavigate,
  cartCount,
  wishlistCount = 0,
  onOpenCart,
  onSelectCategory,
  brandSettings,
  products,
  categories = [],
  onSelectProduct,
  customerUser,
  isAdmin,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);

  const themeCtx = useOptionalThemeAnimation();
  const studio = themeCtx?.activeThemeStudio;
  const headerCfg = studio?.header;
  const useCustomHeaderStyles = Boolean(studio && hasCustomThemeOverrides(studio));

  const isSticky = headerCfg ? headerCfg.sticky : true;
  const showBorder = headerCfg ? headerCfg.showBorder : true;
  const logoPosition = headerCfg?.logoPosition || 'center';
  const logoSize = headerCfg?.logoSize || 'md';
  const navSpacing = headerCfg?.navSpacing || 'normal';
  const mobileMenuDark = headerCfg?.mobileMenuStyle === 'dark';
  const showSearch = headerCfg ? headerCfg.showSearch : true;
  const showWishlist = headerCfg ? headerCfg.showWishlist : true;
  const showCart = headerCfg ? headerCfg.showCart : true;
  const showAccount = headerCfg ? headerCfg.showAccount : true;

  const isDarkHeader = useCustomHeaderStyles && isDarkHex(headerCfg?.bg);
  const headerHeightPx = useCustomHeaderStyles && studio?.layout.headerHeight
    ? studio.layout.headerHeight
    : undefined;

  const navGapClass =
    navSpacing === 'compact' ? 'gap-4' : navSpacing === 'relaxed' ? 'gap-9' : 'gap-6';

  const logoScaleClass =
    logoSize === 'sm' ? 'scale-90' : logoSize === 'lg' ? 'sm:scale-115' : 'sm:scale-105';

  useEffect(() => {
    if (!showSearch && searchOpen) {
      setSearchOpen(false);
    }
  }, [showSearch, searchOpen]);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Lock background scroll & handle Escape key for drawer and search
  useEffect(() => {
    if (!drawerOpen && !searchOpen) return;
    const prevOverflow = document.body.style.overflow;
    if (drawerOpen) {
      document.body.style.overflow = 'hidden';
      window.setTimeout(() => drawerCloseRef.current?.focus(), 60);
    }
    if (searchOpen) {
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [drawerOpen, searchOpen]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.visible && c.active !== false).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => p.published)
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  const handleGo = (route: PageRoute) => {
    setDrawerOpen(false);
    setSearchOpen(false);
    onNavigate(route);
  };

  const handleCategoryGo = (slug: string) => {
    setDrawerOpen(false);
    setSearchOpen(false);
    if (onSelectCategory) {
      onSelectCategory(slug);
    } else {
      onNavigate('products');
    }
  };

  const accountDisplayLabel = customerUser
    ? (customerUser.displayName || customerUser.email?.split('@')[0] || customerUser.phoneNumber || 'Account')
    : 'Sign In';

  const cleanPhoneHref = brandSettings.contactPhone
    ? `tel:${brandSettings.contactPhone.replace(/[^+\d]/g, '')}`
    : null;

  const headerInlineStyle: React.CSSProperties | undefined = useCustomHeaderStyles && headerCfg
    ? {
        backgroundColor: headerCfg.bg,
        color: headerCfg.text,
        borderBottomColor: showBorder ? headerCfg.border : 'transparent',
      }
    : undefined;

  const headerTextClass = isDarkHeader ? 'text-white' : 'text-black';
  const headerMutedTextClass = isDarkHeader
    ? 'text-white/70 hover:text-white'
    : 'text-neutral-500 hover:text-black';

  const renderPrimaryNav = () => (
    <nav aria-label="Primary" className={`hidden lg:flex items-center ${navGapClass}`}>
      {DESKTOP_PRIMARY_NAV.map((item) => {
        const isActive =
          currentRoute === item.route ||
          (item.route === 'products' && currentRoute === 'product-detail') ||
          (item.route === 'journal' && currentRoute === 'journal-article');
        return (
          <button
            key={item.route}
            type="button"
            onClick={() => handleGo(item.route)}
            style={
              useCustomHeaderStyles && headerCfg
                ? { color: isActive ? headerCfg.text : undefined }
                : undefined
            }
            className={`relative text-[12px] tracking-[0.06em] uppercase font-medium whitespace-nowrap transition-colors cursor-pointer py-1 ${
              isActive ? headerTextClass : headerMutedTextClass
            }`}
          >
            {item.label}
            {isActive && (
              <span
                className={`absolute left-0 right-0 -bottom-0.5 h-[1.5px] ${
                  isDarkHeader ? 'bg-white' : 'bg-black'
                }`}
              />
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderBrandButton = () => (
    <button
      type="button"
      onClick={() => handleGo('home')}
      aria-label="CHOUDHARY & SONS Home"
      className="cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-current px-1 py-1 shrink-0"
    >
      <BrandLogo
        logoDataUrl={brandSettings.logoDataUrl}
        brandIdentity={brandSettings.brandIdentity}
        placement="header"
        variant={isDarkHeader ? 'light' : 'dark'}
        size="sm"
        className={logoScaleClass}
      />
    </button>
  );

  return (
    <>
      <header
        style={headerInlineStyle}
        className={`${isSticky ? 'sticky top-0' : 'relative'} z-40 w-full transition-colors duration-200 ${
          !useCustomHeaderStyles
            ? isScrolled
              ? 'bg-white/95 backdrop-blur-md'
              : 'bg-white'
            : ''
        } ${
          showBorder
            ? isScrolled
              ? 'border-b border-[#E5E5E5]'
              : 'border-b border-[#EFEFEF]'
            : 'border-b-0'
        }`}
      >
        <div
          style={headerHeightPx ? { height: `${headerHeightPx}px` } : undefined}
          className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 ${
            headerHeightPx ? '' : 'h-16 sm:h-[72px]'
          } ${
            logoPosition === 'left'
              ? 'flex items-center justify-between gap-4'
              : 'grid grid-cols-3 items-center gap-2'
          }`}
        >
          {/* LEFT REGION */}
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setDrawerOpen(true);
              }}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className={`inline-flex items-center gap-2.5 h-10 -ml-1.5 px-2 ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
            >
              <Menu className="w-5 h-5 stroke-[1.6]" />
              <span className="hidden sm:inline text-[11px] font-mono uppercase tracking-[0.18em] font-medium">
                Menu
              </span>
            </button>

            {logoPosition === 'left' && renderBrandButton()}
            {renderPrimaryNav()}
          </div>

          {/* CENTER REGION (only when logo is centered) */}
          {logoPosition === 'center' && (
            <div className="flex items-center justify-center min-w-0">
              {renderBrandButton()}
            </div>
          )}

          {/* RIGHT: Clean Minimal Action Bar (Search, Wishlist, Bag, Account) */}
          <div className="flex items-center justify-end gap-1 sm:gap-2.5 min-w-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleGo('admin')}
                title="Admin Dashboard"
                className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 border text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                  isDarkHeader
                    ? 'border-white/30 hover:border-white text-white'
                    : 'border-[#DCDCDC] hover:border-black text-black'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 stroke-[1.7]" />
                <span>Admin</span>
              </button>
            )}

            {showSearch && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setSearchOpen((prev) => !prev);
                }}
                aria-label="Search catalog"
                aria-expanded={searchOpen}
                className={`w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer`}
              >
                {searchOpen ? (
                  <X className="w-[18px] h-[18px] stroke-[1.7]" />
                ) : (
                  <Search className="w-[18px] h-[18px] stroke-[1.6]" />
                )}
              </button>
            )}

            {showWishlist && (
              <button
                type="button"
                onClick={() => handleGo(customerUser ? 'account' : 'login')}
                aria-label={
                  wishlistCount > 0 ? `Saved products (${wishlistCount})` : 'Saved products'
                }
                className={`relative w-9 h-9 sm:w-10 sm:h-10 hidden sm:inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer`}
              >
                <Heart className="w-[18px] h-[18px] stroke-[1.6]" />
                {wishlistCount > 0 && (
                  <span
                    className={`absolute top-1.5 right-1 min-w-[15px] h-[15px] px-1 text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums ${
                      isDarkHeader ? 'bg-white text-black' : 'bg-black text-white'
                    }`}
                  >
                    {wishlistCount}
                  </span>
                )}
              </button>
            )}

            {showCart && (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Shopping bag (${cartCount} items)`}
                className={`relative w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer`}
              >
                <ShoppingBag className="w-[18px] h-[18px] stroke-[1.6]" />
                {cartCount > 0 && (
                  <span
                    className={`absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums ${
                      isDarkHeader ? 'bg-white text-black' : 'bg-black text-white'
                    }`}
                  >
                    {cartCount}
                  </span>
                )}
              </button>
            )}

            {showAccount && (
              <button
                type="button"
                onClick={() => handleGo(customerUser ? 'account' : 'login')}
                aria-label={customerUser ? 'My account' : 'Sign in'}
                className={`inline-flex items-center gap-2 h-9 sm:h-10 px-1.5 sm:px-2.5 ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer`}
              >
                <User className="w-[18px] h-[18px] stroke-[1.6] shrink-0" />
                <span className="hidden xl:inline text-[11px] font-mono uppercase tracking-[0.12em] max-w-[110px] truncate">
                  {accountDisplayLabel}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* EXPANDABLE FULL-WIDTH SEARCH OVERLAY BAR */}
        {showSearch && searchOpen && (
          <div className="cs-search-drop border-t border-[#E5E5E5] bg-white text-black">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-5">
              <div className="relative flex items-center border-b border-black pb-2">
                <Search className="w-4 h-4 text-neutral-500 mr-3 shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search corporate shirts, industrial coveralls, SKU, GSM fabric..."
                  className="w-full text-sm sm:text-base text-black placeholder:text-neutral-400 focus:outline-none bg-transparent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-neutral-400 hover:text-black cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {searchQuery.trim() ? (
                <div className="mt-5">
                  {searchResults.length === 0 ? (
                    <div className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-xs text-neutral-500">
                        No catalog garments matched &ldquo;{searchQuery}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleGo('bulk-orders')}
                        className="text-xs font-mono uppercase tracking-[0.12em] text-black underline underline-offset-4 cursor-pointer self-start sm:self-auto"
                      >
                        Request Custom Manufacturing
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {searchResults.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            setSearchQuery('');
                            onSelectProduct(prod);
                          }}
                          className="flex items-center gap-3.5 p-2.5 border border-[#EFEFEF] hover:border-black transition-colors text-left cursor-pointer group"
                        >
                          <div className="w-14 h-16 bg-[#F8F8F8] shrink-0 overflow-hidden">
                            <GarmentVisual
                              silhouette={prod.silhouette}
                              colorHex={prod.colors[0]?.hex}
                              imageUrl={prod.images?.[0] || prod.imageUrl}
                              alt={prod.name}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500 truncate">
                              {prod.categoryName} · {prod.sku}
                            </p>
                            <p className="mt-0.5 text-sm font-medium text-black truncate group-hover:underline">
                              {prod.name}
                            </p>
                            <p className="mt-1 text-xs font-mono tabular-nums text-neutral-700">
                              {formatINR(prod.price, brandSettings.currencySymbol)}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                visibleCategories.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-400">
                      Popular Categories
                    </span>
                    {visibleCategories.slice(0, 6).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryGo(cat.slug)}
                        className="text-xs text-neutral-700 hover:text-black hover:underline underline-offset-4 cursor-pointer"
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </header>

      {/* SPACIOUS TOP-LEFT EDITORIAL NAVIGATION DRAWER */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          {/* Scrim Backdrop */}
          <div
            onClick={() => setDrawerOpen(false)}
            className="cs-backdrop-fade fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
            aria-hidden="true"
          />

          {/* Spacious Editorial Panel */}
          <aside
            className={`cs-drawer-left relative z-10 w-full max-w-[460px] h-full flex flex-col border-r shadow-2xl overflow-hidden ${
              mobileMenuDark
                ? 'bg-[#0B0B0B] text-white border-white/10'
                : 'bg-white text-black border-[#E5E5E5]'
            }`}
          >
            {/* Drawer Header */}
            <div
              className={`px-6 sm:px-8 h-16 sm:h-[72px] border-b flex items-center justify-between shrink-0 ${
                mobileMenuDark ? 'border-white/10' : 'border-[#EFEFEF]'
              }`}
            >
              <button
                type="button"
                onClick={() => handleGo('home')}
                className="cursor-pointer text-left"
              >
                <BrandLogo
                  logoDataUrl={brandSettings.logoDataUrl}
                  brandIdentity={brandSettings.brandIdentity}
                  placement="drawer"
                  variant={mobileMenuDark ? 'light' : 'dark'}
                  size="sm"
                />
              </button>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className={`w-10 h-10 -mr-2 inline-flex items-center justify-center hover:opacity-65 transition-opacity cursor-pointer ${
                  mobileMenuDark ? 'text-white' : 'text-black'
                }`}
              >
                <X className="w-5 h-5 stroke-[1.6]" />
              </button>
            </div>

            {/* Scrollable Navigation Body */}
            <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-8 space-y-9">
              {/* Main Navigation */}
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400 mb-4">
                  Explore
                </p>
                <ul className="space-y-1">
                  {[
                    { label: 'Home', route: 'home' as PageRoute },
                    { label: 'Shop All Apparel', route: 'products' as PageRoute },
                    { label: 'Customise Uniforms', route: 'custom-uniforms' as PageRoute },
                    { label: 'Bulk Orders & Institutional', route: 'bulk-orders' as PageRoute },
                    { label: 'Request a Quotation', route: 'bulk-orders' as PageRoute },
                    { label: 'Journal & Insights', route: 'journal' as PageRoute },
                    { label: 'About Choudhary & Sons', route: 'about' as PageRoute },
                    { label: 'Contact & Factory Desk', route: 'contact' as PageRoute },
                  ].map((item) => {
                    const isCurrent =
                      (currentRoute === item.route ||
                        (item.route === 'journal' && currentRoute === 'journal-article')) &&
                      item.label !== 'Request a Quotation';
                    return (
                      <li key={item.label}>
                        <button
                          type="button"
                          onClick={() => handleGo(item.route)}
                          className={`w-full py-2.5 flex items-center justify-between text-left font-display text-xl sm:text-2xl tracking-[-0.015em] transition-colors cursor-pointer group ${
                            mobileMenuDark
                              ? isCurrent
                                ? 'text-white font-semibold'
                                : 'text-neutral-300 hover:text-white font-normal'
                              : isCurrent
                                ? 'text-black font-semibold'
                                : 'text-neutral-800 hover:text-black font-normal'
                          }`}
                        >
                          <span>{item.label}</span>
                          <ArrowRight
                            className={`w-4 h-4 transition-all group-hover:translate-x-1 ${
                              mobileMenuDark
                                ? 'text-neutral-500 group-hover:text-white'
                                : 'text-neutral-400 group-hover:text-black'
                            }`}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Dynamic Categories Hierarchy */}
              {visibleCategories.length > 0 && (
                <div
                  className={`pt-6 border-t ${
                    mobileMenuDark ? 'border-white/10' : 'border-[#EFEFEF]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                      Shop by Category
                    </p>
                    <button
                      type="button"
                      onClick={() => handleGo('products')}
                      className={`text-[11px] font-mono uppercase tracking-[0.12em] underline underline-offset-4 cursor-pointer ${
                        mobileMenuDark ? 'text-white' : 'text-black'
                      }`}
                    >
                      View All
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1">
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
                          onClick={() => handleCategoryGo(cat.slug)}
                          className={`py-2.5 flex items-center justify-between text-left hover:pl-1.5 transition-all cursor-pointer group border-b last:border-b-0 ${
                            mobileMenuDark ? 'border-white/10' : 'border-[#F5F5F5]'
                          }`}
                        >
                          <div>
                            <p
                              className={`text-sm font-medium group-hover:underline underline-offset-4 ${
                                mobileMenuDark ? 'text-white' : 'text-black'
                              }`}
                            >
                              {cat.name}
                            </p>
                            {cat.fabricFocus && (
                              <p className="text-[11px] text-neutral-500 mt-0.5 line-clamp-1">
                                {cat.fabricFocus}
                              </p>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-neutral-400 tabular-nums shrink-0 ml-3">
                            {styleCount} {styleCount === 1 ? 'style' : 'styles'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Account & Quick Utility */}
              <div
                className={`pt-6 border-t space-y-3 ${
                  mobileMenuDark ? 'border-white/10' : 'border-[#EFEFEF]'
                }`}
              >
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                  Customer Desk
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleGo(customerUser ? 'account' : 'login')}
                    className={`px-4 py-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer text-center ${
                      mobileMenuDark
                        ? 'bg-white text-black hover:bg-neutral-200'
                        : 'bg-black text-white hover:bg-neutral-800'
                    }`}
                  >
                    {customerUser ? 'My Account' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenCart();
                    }}
                    className={`px-4 py-3 border text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer text-center ${
                      mobileMenuDark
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
                    onClick={() => handleGo('admin')}
                    className={`w-full px-4 py-2.5 border text-xs font-mono uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer ${
                      mobileMenuDark
                        ? 'border-white/25 hover:border-white text-white'
                        : 'border-[#DCDCDC] hover:border-black text-black'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}
              </div>
            </div>

            {/* Drawer Footer Contact Strip */}
            <div
              className={`px-6 sm:px-8 py-4 border-t flex items-center justify-between gap-3 text-xs shrink-0 ${
                mobileMenuDark
                  ? 'border-white/10 bg-black text-neutral-400'
                  : 'border-[#EFEFEF] bg-[#FAFAFA] text-neutral-600'
              }`}
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                CHOUDHARY &amp; SONS
              </span>
              {cleanPhoneHref && (
                <a
                  href={cleanPhoneHref}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium hover:underline ${
                    mobileMenuDark ? 'text-white' : 'text-black'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="tabular-nums">{brandSettings.contactPhone}</span>
                </a>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
