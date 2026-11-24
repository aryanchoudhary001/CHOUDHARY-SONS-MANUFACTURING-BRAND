import React, { useEffect, useState } from 'react';
import {
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  ArrowRight,
  LayoutDashboard,
  FileText,
  Package,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { GarmentVisual } from './GarmentVisual';
import { formatINR } from '../data/mockData';
import { BrandSettings, PageRoute, Product } from '../types';

interface HeaderProps {
  currentRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
  onSelectProduct: (product: Product) => void;
  onOpenCart: () => void;
  cartCount: number;
  products: Product[];
  brandSettings: BrandSettings;
  signedInEmail?: string | null;
  isAdminVerified?: boolean;
  onSignOut?: () => void;
}

const NAV_ITEMS: { label: string; route: PageRoute }[] = [
  { label: 'Home', route: 'home' },
  { label: 'Products', route: 'products' },
  { label: 'Categories', route: 'categories' },
  { label: 'Industries', route: 'industries' },
  { label: 'Bulk Orders', route: 'bulk-orders' },
  { label: 'About Us', route: 'about' },
  { label: 'Contact', route: 'contact' },
];

export const Header: React.FC<HeaderProps> = ({
  currentRoute,
  onNavigate,
  onSelectProduct,
  onOpenCart,
  cartCount,
  products,
  brandSettings,
  signedInEmail,
  isAdminVerified,
  onSignOut,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setAccountOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const searchResults = searchQuery.trim()
    ? products
        .filter((p) => {
          const q = searchQuery.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.fabric.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : products.filter((p) => p.featured).slice(0, 4);

  const handleNavClick = (route: PageRoute) => {
    onNavigate(route);
    setMobileMenuOpen(false);
    setAccountOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-[#E5E5E5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Logo + Mobile Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 text-black hover:bg-[#F8F8F8] transition-colors"
            >
              <Menu className="w-5 h-5 stroke-[1.75]" />
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              aria-label="Choudhary & Sons Home"
              className="text-left focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="md" />
            </button>
          </div>

          {/* Zone 2: Single-line Primary Navigation */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-6 xl:gap-8 text-[13px] font-medium tracking-[0.04em] text-neutral-700"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentRoute === item.route ||
                (item.route === 'products' && currentRoute === 'product-detail');
              return (
                <button
                  key={item.route}
                  type="button"
                  data-active={isActive ? 'true' : 'false'}
                  onClick={() => handleNavClick(item.route)}
                  className={`nav-link-underline py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive ? 'text-black font-semibold' : 'hover:text-black'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Utility Icons (Search, Account, Shopping Bag) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAccountOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label="Search catalog"
              className="inline-flex items-center justify-center w-10 h-10 text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
            >
              <Search className="w-[19px] h-[19px] stroke-[1.75]" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setAccountOpen((prev) => !prev);
                }}
                aria-label="Account and Admin Portal"
                aria-expanded={accountOpen}
                className="inline-flex items-center justify-center w-10 h-10 text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
              >
                <User className="w-[19px] h-[19px] stroke-[1.75]" />
              </button>

              {accountOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setAccountOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-black/15 shadow-xl z-50 p-5">
                    <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                      Customer Account
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-black truncate">
                      {signedInEmail || 'Welcome to Choudhary & Sons'}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500 leading-relaxed">
                      {isAdminVerified
                        ? 'Owner administrator session active.'
                        : signedInEmail
                          ? 'Manage orders, saved addresses, wishlist, and email preferences.'
                          : 'Sign in or register to track orders and save delivery details.'}
                    </p>
                    <div className="mt-4 pt-4 border-t border-[#E5E5E5] space-y-1.5">
                      {signedInEmail ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleNavClick('account')}
                            className="w-full flex items-center justify-between px-3 py-2.5 text-xs font-semibold bg-black text-white hover:bg-neutral-800 transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 whitespace-nowrap">
                              <User className="w-4 h-4" />
                              My Account &amp; Orders
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavClick('email-preferences')}
                            className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
                          >
                            <span>Email Preferences</span>
                            <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                          </button>
                        </>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 pb-1">
                          <button
                            type="button"
                            onClick={() => handleNavClick('login')}
                            className="py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer"
                          >
                            Sign In
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNavClick('register')}
                            className="py-2.5 border border-black text-black text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F8F8F8] cursor-pointer"
                          >
                            Register
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => handleNavClick('bulk-orders')}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          <FileText className="w-4 h-4 text-neutral-600" />
                          B2B Bulk Quotation Form
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                      </button>

                      {isAdminVerified && (
                        <button
                          type="button"
                          onClick={() => handleNavClick('admin')}
                          className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-black border border-black/20 hover:bg-[#F8F8F8] transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2.5 whitespace-nowrap">
                            <LayoutDashboard className="w-4 h-4" />
                            Owner Admin Dashboard
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleNavClick('products')}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          <Package className="w-4 h-4 text-neutral-600" />
                          Browse Full Catalog
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-neutral-400" />
                      </button>

                      {signedInEmail && onSignOut && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            onSignOut();
                          }}
                          className="w-full text-left px-3 py-2 text-xs text-neutral-500 hover:text-black border-t border-[#EFEFEF] mt-1 pt-2.5 cursor-pointer"
                        >
                          Sign out ({signedInEmail})
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping bag with ${cartCount} items`}
              className="relative inline-flex items-center justify-center w-10 h-10 text-black hover:bg-[#F8F8F8] transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-[19px] h-[19px] stroke-[1.75]" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1 min-w-[17px] h-[17px] px-1 bg-black text-white text-[10px] font-mono font-medium flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Live Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]">
          <div className="bg-white border-b border-black/15 shadow-2xl">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
              <div className="flex items-center gap-4 border-b border-black pb-3">
                <Search className="w-5 h-5 text-neutral-500 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search uniforms by name, category, fabric, or SKU..."
                  className="w-full text-base sm:text-lg bg-transparent text-black placeholder:text-neutral-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs font-medium text-neutral-500 hover:text-black px-2 py-1 whitespace-nowrap cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="w-9 h-9 inline-flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-xs font-mono uppercase tracking-[0.12em] text-neutral-500">
                    {searchQuery.trim()
                      ? `${searchResults.length} Matching Styles`
                      : 'Featured Uniform Styles'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      onNavigate('products');
                    }}
                    className="text-xs font-medium text-black hover:underline cursor-pointer"
                  >
                    View all products
                  </button>
                </div>

                {searchResults.length === 0 ? (
                  <p className="py-8 text-sm text-neutral-500">
                    No uniforms matched &ldquo;{searchQuery}&rdquo;. Try searching for Blazer, Coverall, Scrubs, Chef Coat, or Polo.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                    {searchResults.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setSearchQuery('');
                          onSelectProduct(product);
                        }}
                        className="group text-left cursor-pointer"
                      >
                        <div className="aspect-[3/4] bg-[#F8F8F8] overflow-hidden border border-transparent group-hover:border-black/20 transition-colors">
                          <GarmentVisual
                            silhouette={product.silhouette}
                            colorHex={product.colors[0]?.hex}
                            accentHex={product.colors[0]?.accentHex}
                            imageUrl={product.images?.[0] || product.imageUrl}
                            alt={product.name}
                          />
                        </div>
                        <p className="mt-2 text-[11px] text-neutral-500 truncate">
                          {product.categoryName}
                        </p>
                        <p className="text-xs font-medium text-black truncate group-hover:underline">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs font-mono tabular-nums text-neutral-800">
                          {formatINR(product.price)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="h-full" onClick={() => setSearchOpen(false)} aria-hidden="true" />
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[84%] max-w-sm bg-white h-full flex flex-col justify-between p-6 shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#E5E5E5]">
                <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-10 h-10 inline-flex items-center justify-center hover:bg-[#F8F8F8]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav aria-label="Mobile Navigation" className="mt-4 flex flex-col divide-y divide-[#F0F0F0]">
                {NAV_ITEMS.map((item) => {
                  const isActive = currentRoute === item.route;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      onClick={() => handleNavClick(item.route)}
                      className={`py-3.5 text-left text-sm flex items-center justify-between ${
                        isActive ? 'font-semibold text-black' : 'text-neutral-700'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="w-4 h-4 text-neutral-400" />
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-5 border-t border-[#E5E5E5] space-y-2.5">
              {signedInEmail ? (
                <button
                  type="button"
                  onClick={() => handleNavClick('account')}
                  className="w-full py-3 px-4 bg-black text-white text-xs font-semibold tracking-[0.08em] uppercase"
                >
                  My Account &amp; Orders
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleNavClick('login')}
                    className="py-3 bg-black text-white text-xs font-semibold tracking-[0.08em] uppercase"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('register')}
                    className="py-3 border border-black text-black text-xs font-semibold tracking-[0.08em] uppercase"
                  >
                    Register
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => handleNavClick('bulk-orders')}
                className="w-full py-3 px-4 border border-black text-black text-xs font-semibold tracking-[0.08em] uppercase"
              >
                Request Bulk Quote
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
