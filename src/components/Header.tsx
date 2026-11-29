import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { BrandSettings, Category, PageRoute, Product } from '../types';
import { BrandLogo } from './BrandLogo';
import { EditorialMenuOverlay } from './EditorialMenuOverlay';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { useOptionalThemeAnimation } from '../context/ThemeAnimationContext';
import { hasCustomThemeOverrides } from '../config/storefrontStudio';
import { getPublishedMenuNavigation } from '../config/navigationAndFactory';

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

  const menuCfg = useMemo(
    () => getPublishedMenuNavigation(brandSettings.menuNavigation),
    [brandSettings.menuNavigation]
  );

  // Strictly enforce max 3 primary desktop links (COLLECTIONS, CUSTOM UNIFORMS, BULK ORDERS)
  const primaryHeaderLinks = useMemo(
    () => menuCfg.headerLinks.filter((l) => l.visible).slice(0, 3),
    [menuCfg.headerLinks]
  );

  const isSticky = headerCfg ? headerCfg.sticky : true;
  const showBorder = headerCfg ? headerCfg.showBorder : true;
  const logoPosition = headerCfg?.logoPosition || 'center';
  const navSpacing = headerCfg?.navSpacing || 'normal';
  const showSearch = headerCfg ? headerCfg.showSearch : true;
  const showWishlist = headerCfg ? headerCfg.showWishlist : true;
  const showCart = headerCfg ? headerCfg.showCart : true;
  const showAccount = headerCfg ? headerCfg.showAccount : true;

  const isDarkHeader = useCustomHeaderStyles && isDarkHex(headerCfg?.bg);
  const headerHeightPx =
    useCustomHeaderStyles && studio?.layout.headerHeight
      ? studio.layout.headerHeight
      : undefined;

  const navGapClass =
    navSpacing === 'compact'
      ? 'gap-3 xl:gap-4'
      : navSpacing === 'relaxed'
        ? 'gap-5 xl:gap-8'
        : 'gap-4 xl:gap-6';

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
    () =>
      categories
        .filter((c) => c.visible && c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder),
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
    ? customerUser.displayName ||
      customerUser.email?.split('@')[0] ||
      customerUser.phoneNumber ||
      'Account'
    : 'Sign In';

  const headerInlineStyle: React.CSSProperties | undefined =
    useCustomHeaderStyles && headerCfg
      ? {
          backgroundColor: headerCfg.bg,
          color: headerCfg.text,
          borderBottomColor: showBorder ? headerCfg.border : 'transparent',
        }
      : undefined;

  const headerTextClass = isDarkHeader ? 'text-white' : 'text-black';
  const headerMutedTextClass = isDarkHeader
    ? 'text-white/75 hover:text-white'
    : 'text-neutral-500 hover:text-black';

  const renderPrimaryNav = () => {
    if (primaryHeaderLinks.length === 0) return null;
    return (
      <nav
        aria-label="Primary"
        className={`hidden lg:flex items-center ${navGapClass} min-w-0`}
      >
        {primaryHeaderLinks.map((item) => {
          const isActive =
            currentRoute === item.route ||
            (item.route === 'products' &&
              (currentRoute === 'product-detail' || currentRoute === 'categories'));
          return (
            <button
              key={item.key}
              type="button"
              data-active={isActive ? 'true' : 'false'}
              onClick={() => handleGo(item.route)}
              style={
                useCustomHeaderStyles && headerCfg
                  ? { color: isActive ? headerCfg.text : undefined }
                  : undefined
              }
              className={`nav-link-underline text-[11px] xl:text-[12px] tracking-[0.06em] xl:tracking-[0.08em] uppercase font-medium whitespace-nowrap transition-colors cursor-pointer py-1 shrink-0 ${
                isActive ? headerTextClass : headerMutedTextClass
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    );
  };

  const renderBrandButton = () => (
    <button
      type="button"
      onClick={() => handleGo('home')}
      aria-label="CHOUDHARY & SONS Home"
      className="cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-current px-1 py-1 shrink-0 max-w-full"
    >
      <BrandLogo
        logoDataUrl={brandSettings.logoDataUrl}
        brandIdentity={brandSettings.brandIdentity}
        placement="header"
        variant={isDarkHeader ? 'light' : 'dark'}
        size="sm"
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
          className={`max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 ${
            headerHeightPx ? '' : 'h-16 sm:h-[72px]'
          } ${
            logoPosition === 'left'
              ? 'flex items-center justify-between gap-4'
              : 'grid grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:gap-4'
          }`}
        >
          {/* LEFT REGION */}
          <div className="flex items-center gap-3 lg:gap-5 xl:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setDrawerOpen(true);
              }}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className={`inline-flex items-center gap-2 h-10 -ml-1.5 px-2 ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
            >
              <Menu className="w-5 h-5 stroke-[1.6]" />
              <span className="hidden sm:inline text-[11px] font-mono uppercase tracking-[0.16em] font-medium">
                Menu
              </span>
            </button>

            {logoPosition === 'left' && renderBrandButton()}
            {renderPrimaryNav()}
          </div>

          {/* CENTER REGION (only when logo is centered) */}
          {logoPosition === 'center' && (
            <div className="flex items-center justify-center min-w-0 px-1">
              {renderBrandButton()}
            </div>
          )}

          {/* RIGHT REGION: Search, Wishlist, Bag, Account */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-2 min-w-0">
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
                className={`w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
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
                className={`relative w-9 h-9 sm:w-10 sm:h-10 hidden sm:inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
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
                className={`relative w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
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
                className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-1.5 sm:px-2 ${headerTextClass} hover:opacity-70 transition-opacity cursor-pointer shrink-0`}
              >
                <User className="w-[18px] h-[18px] stroke-[1.6] shrink-0" />
                <span className="hidden xl:inline text-[11px] font-mono uppercase tracking-[0.12em] max-w-[96px] truncate">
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

      {/* EXPANDED EDITORIAL NAVIGATION OVERLAY / DRAWER */}
      <EditorialMenuOverlay
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        brandSettings={brandSettings}
        categories={categories}
        products={products}
        currentRoute={currentRoute}
        customerUser={customerUser}
        isAdmin={isAdmin}
        cartCount={cartCount}
        onNavigate={handleGo}
        onSelectCategory={handleCategoryGo}
        onOpenCart={onOpenCart}
        closeButtonRef={drawerCloseRef}
      />
    </>
  );
};
