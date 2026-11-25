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
  { label: 'Bulk Orders', route: 'bulk-orders' },
  { label: 'About', route: 'about' },
];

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
    () => categories.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder),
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

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-[#E5E5E5]'
            : 'bg-white border-b border-[#EFEFEF]'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 sm:h-[72px] grid grid-cols-3 items-center gap-2">
          {/* LEFT: Always-Accessible Editorial Menu Trigger + Concise Desktop Quick Links */}
          <div className="flex items-center gap-5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setDrawerOpen(true);
              }}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="inline-flex items-center gap-2.5 h-10 -ml-1.5 px-2 text-black hover:opacity-70 transition-opacity cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5 stroke-[1.6]" />
              <span className="hidden sm:inline text-[11px] font-mono uppercase tracking-[0.18em] font-medium">
                Menu
              </span>
            </button>

            <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
              {DESKTOP_PRIMARY_NAV.map((item) => {
                const isActive =
                  currentRoute === item.route ||
                  (item.route === 'products' && currentRoute === 'product-detail');
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleGo(item.route)}
                    className={`relative text-[12px] tracking-[0.06em] uppercase font-medium whitespace-nowrap transition-colors cursor-pointer py-1 ${
                      isActive ? 'text-black' : 'text-neutral-500 hover:text-black'
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-black" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* CENTER: Official Brand Wordmark / Logo */}
          <div className="flex items-center justify-center min-w-0">
            <button
              type="button"
              onClick={() => handleGo('home')}
              aria-label="CHOUDHARY & SONS Home"
              className="cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-black px-1 py-1"
            >
              <BrandLogo
                logoDataUrl={brandSettings.logoDataUrl}
                variant="dark"
                size="sm"
                className="sm:scale-105"
              />
            </button>
          </div>

          {/* RIGHT: Clean Minimal Action Bar (Search, Wishlist, Bag, Account) */}
          <div className="flex items-center justify-end gap-1 sm:gap-2.5 min-w-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => handleGo('admin')}
                title="Admin Dashboard"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[#DCDCDC] hover:border-black text-[11px] font-mono uppercase tracking-[0.12em] text-black transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5 stroke-[1.7]" />
                <span>Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label="Search catalog"
              aria-expanded={searchOpen}
              className="w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center text-black hover:opacity-70 transition-opacity cursor-pointer"
            >
              {searchOpen ? (
                <X className="w-[18px] h-[18px] stroke-[1.7]" />
              ) : (
                <Search className="w-[18px] h-[18px] stroke-[1.6]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleGo(customerUser ? 'account' : 'login')}
              aria-label={
                wishlistCount > 0 ? `Saved products (${wishlistCount})` : 'Saved products'
              }
              className="relative w-9 h-9 sm:w-10 sm:h-10 hidden sm:inline-flex items-center justify-center text-black hover:opacity-70 transition-opacity cursor-pointer"
            >
              <Heart className="w-[18px] h-[18px] stroke-[1.6]" />
              {wishlistCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[15px] h-[15px] px-1 bg-black text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping bag (${cartCount} items)`}
              className="relative w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center text-black hover:opacity-70 transition-opacity cursor-pointer"
            >
              <ShoppingBag className="w-[18px] h-[18px] stroke-[1.6]" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 bg-black text-white text-[9px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleGo(customerUser ? 'account' : 'login')}
              aria-label={customerUser ? 'My account' : 'Sign in'}
              className="inline-flex items-center gap-2 h-9 sm:h-10 px-1.5 sm:px-2.5 text-black hover:opacity-70 transition-opacity cursor-pointer"
            >
              <User className="w-[18px] h-[18px] stroke-[1.6] shrink-0" />
              <span className="hidden xl:inline text-[11px] font-mono uppercase tracking-[0.12em] max-w-[110px] truncate">
                {accountDisplayLabel}
              </span>
            </button>
          </div>
        </div>

        {/* EXPANDABLE FULL-WIDTH SEARCH OVERLAY BAR */}
        {searchOpen && (
          <div className="border-t border-[#E5E5E5] bg-white">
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
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
            aria-hidden="true"
          />

          {/* Spacious Editorial Panel */}
          <aside className="relative z-10 w-full max-w-[460px] bg-white h-full flex flex-col border-r border-[#E5E5E5] shadow-2xl overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 sm:px-8 h-16 sm:h-[72px] border-b border-[#EFEFEF] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => handleGo('home')}
                className="cursor-pointer text-left"
              >
                <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="sm" />
              </button>
              <button
                ref={drawerCloseRef}
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="w-10 h-10 -mr-2 inline-flex items-center justify-center text-black hover:opacity-65 transition-opacity cursor-pointer"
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
                    { label: 'Bulk Orders & Institutional', route: 'bulk-orders' as PageRoute },
                    { label: 'Request a Quotation', route: 'bulk-orders' as PageRoute },
                    { label: 'About Choudhary & Sons', route: 'about' as PageRoute },
                    { label: 'Contact & Factory Desk', route: 'contact' as PageRoute },
                  ].map((item) => {
                    const isCurrent = currentRoute === item.route && item.label !== 'Request a Quotation';
                    return (
                      <li key={item.label}>
                        <button
                          type="button"
                          onClick={() => handleGo(item.route)}
                          className={`w-full py-2.5 flex items-center justify-between text-left font-display text-xl sm:text-2xl tracking-[-0.015em] transition-colors cursor-pointer group ${
                            isCurrent ? 'text-black font-semibold' : 'text-neutral-800 hover:text-black font-normal'
                          }`}
                        >
                          <span>{item.label}</span>
                          <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-black group-hover:translate-x-1 transition-all" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Dynamic Categories Hierarchy */}
              {visibleCategories.length > 0 && (
                <div className="pt-6 border-t border-[#EFEFEF]">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                      Shop by Category
                    </p>
                    <button
                      type="button"
                      onClick={() => handleGo('products')}
                      className="text-[11px] font-mono uppercase tracking-[0.12em] text-black underline underline-offset-4 cursor-pointer"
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
                          className="py-2.5 flex items-center justify-between text-left hover:pl-1.5 transition-all cursor-pointer group border-b border-[#F5F5F5] last:border-b-0"
                        >
                          <div>
                            <p className="text-sm font-medium text-black group-hover:underline underline-offset-4">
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
              <div className="pt-6 border-t border-[#EFEFEF] space-y-3">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-400">
                  Customer Desk
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleGo(customerUser ? 'account' : 'login')}
                    className="px-4 py-3 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer text-center"
                  >
                    {customerUser ? 'My Account' : 'Sign In / OTP'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      onOpenCart();
                    }}
                    className="px-4 py-3 border border-black text-black text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F5F5F5] transition-colors cursor-pointer text-center"
                  >
                    Bag ({cartCount})
                  </button>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleGo('admin')}
                    className="w-full px-4 py-2.5 border border-[#DCDCDC] hover:border-black text-xs font-mono uppercase tracking-[0.14em] text-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}
              </div>
            </div>

            {/* Drawer Footer Contact Strip */}
            <div className="px-6 sm:px-8 py-4 border-t border-[#EFEFEF] bg-[#FAFAFA] flex items-center justify-between gap-3 text-xs text-neutral-600 shrink-0">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-500">
                CHOUDHARY &amp; SONS
              </span>
              {cleanPhoneHref && (
                <a
                  href={cleanPhoneHref}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-black hover:underline"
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
