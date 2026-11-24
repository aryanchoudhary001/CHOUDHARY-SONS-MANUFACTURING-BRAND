import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { QuickViewModal } from './components/QuickViewModal';
import {
  INITIAL_BANNERS,
  INITIAL_BRAND_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from './data/mockData';
import { auth, testConnection, verifyAdminAccess } from './lib/firebase';
import {
  createOrderInFirestore,
  submitEnquiryToFirestore,
  subscribeAdminRegistry,
  subscribeAdminSettingsDoc,
  subscribeAllBannersAdmin,
  subscribeAllCampaignsAdmin,
  subscribeAllCategoriesAdmin,
  subscribeAllCustomersAdmin,
  subscribeAllEnquiriesAdmin,
  subscribeAllOrdersAdmin,
  subscribeAllProductsAdmin,
  subscribeAllQuotationsAdmin,
  subscribeCustomerOrders,
  subscribeCustomerProfile,
  subscribePublicBanners,
  subscribePublicCategories,
  subscribePublicProducts,
  subscribePublicSiteContent,
  subscribeUnsubscribeEventsAdmin,
  updateCustomerProfileInFirestore,
  upsertCustomerProfileInFirestore,
} from './lib/firestoreService';
import { AboutPage, ContactPage, PublicEnquiryPayload } from './pages/AboutContactPages';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BulkOrdersPage } from './pages/BulkOrdersPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { CustomerAuthPages } from './pages/CustomerAuthPages';
import { HomePage } from './pages/HomePage';
import { IndustriesPage } from './pages/IndustriesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { UnsubscribePage } from './pages/UnsubscribePage';
import {
  AdminUserRecord,
  BrandSettings,
  CartItem,
  Category,
  CategorySlug,
  CustomerProfile,
  EmailCampaign,
  Enquiry,
  HeroBanner,
  Order,
  PageRoute,
  Product,
  ProductColor,
  Quotation,
  UnsubscribeEvent,
} from './types';

function routeFromPathname(pathname: string): PageRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/admin/login':
      return 'admin-login';
    case '/admin':
      return 'admin';
    case '/login':
      return 'login';
    case '/register':
      return 'register';
    case '/account':
      return 'account';
    case '/email-preferences':
      return 'email-preferences';
    case '/unsubscribe':
      return 'unsubscribe';
    case '/products':
      return 'products';
    case '/categories':
      return 'categories';
    case '/industries':
      return 'industries';
    case '/bulk-orders':
      return 'bulk-orders';
    case '/about':
      return 'about';
    case '/contact':
      return 'contact';
    default:
      return 'home';
  }
}

function pathnameFromRoute(route: PageRoute): string {
  switch (route) {
    case 'admin-login':
      return '/admin/login';
    case 'admin':
      return '/admin';
    case 'login':
      return '/login';
    case 'register':
      return '/register';
    case 'account':
      return '/account';
    case 'email-preferences':
      return '/email-preferences';
    case 'unsubscribe':
      return '/unsubscribe';
    case 'products':
      return '/products';
    case 'categories':
      return '/categories';
    case 'industries':
      return '/industries';
    case 'bulk-orders':
      return '/bulk-orders';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'product-detail':
      return '/products';
    case 'home':
    default:
      return '/';
  }
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() =>
    routeFromPathname(window.location.pathname)
  );
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategorySlug>('all');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [bulkPrefillProduct, setBulkPrefillProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Firebase Auth & strict owner-only Admin verification state
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [unauthorizedReason, setUnauthorizedReason] = useState<string | null>(null);

  // Public storefront live Firestore state (falls back cleanly to initial catalog until admin seeds Firestore)
  const [publicProducts, setPublicProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [publicCategories, setPublicCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [publicBanners, setPublicBanners] = useState<HeroBanner[]>(INITIAL_BANNERS);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(INITIAL_BRAND_SETTINGS);

  // Admin-only live Firestore state (100% real Firestore documents, zero hardcoded stats)
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [adminBanners, setAdminBanners] = useState<HeroBanner[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<Enquiry[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<CustomerProfile[]>([]);
  const [adminCampaigns, setAdminCampaigns] = useState<EmailCampaign[]>([]);
  const [adminUnsubscribeEvents, setAdminUnsubscribeEvents] = useState<UnsubscribeEvent[]>([]);
  const [adminQuotations, setAdminQuotations] = useState<Quotation[]>([]);
  const [adminRegistry, setAdminRegistry] = useState<AdminUserRecord[]>([]);

  // Signed-in Customer live Firestore profile & orders + local guest wishlist fallback
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [guestWishlist, setGuestWishlist] = useState<string[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);

  // Dynamic SEO page titles & meta descriptions per route
  useEffect(() => {
    const metaDesc = document.querySelector('meta[name="description"]');
    let title = 'Choudhary & Sons — Premium Uniform Manufacturing & Institutional Apparel';
    let desc =
      'Fashion-grade formal, corporate, industrial, technician, hospitality, healthcare, and bespoke institutional uniform manufacturing by Choudhary & Sons.';

    if (route === 'product-detail' && activeProduct) {
      title = `${activeProduct.name} | Choudhary & Sons`;
      desc = `${activeProduct.name} (${activeProduct.fabric}, ${activeProduct.gsm}) — ${activeProduct.description.slice(0, 140)}`;
    } else if (route === 'products') {
      title = 'Uniform Catalogue & Collections | Choudhary & Sons';
    } else if (route === 'categories') {
      title = 'Uniform Categories | Choudhary & Sons';
    } else if (route === 'industries') {
      title = 'Industries We Serve | Choudhary & Sons';
    } else if (route === 'bulk-orders') {
      title = 'B2B Bulk Uniform Orders & Quotations | Choudhary & Sons';
    } else if (route === 'about') {
      title = 'About Choudhary & Sons | Uniform Manufacturing Heritage';
    } else if (route === 'contact') {
      title = 'Contact Choudhary & Sons | Factory & Institutional Enquiries';
    } else if (route === 'login') {
      title = 'Customer Sign In | Choudhary & Sons';
    } else if (route === 'register') {
      title = 'Create Customer Account | Choudhary & Sons';
    } else if (route === 'account' || route === 'email-preferences') {
      title = 'My Account & Email Preferences | Choudhary & Sons';
    } else if (route === 'unsubscribe') {
      title = 'Unsubscribe from Marketing Emails | Choudhary & Sons';
    } else if (route === 'admin' || route === 'admin-login') {
      title = 'Owner Admin Portal | Choudhary & Sons';
    }

    document.title = title;
    if (metaDesc) {
      metaDesc.setAttribute('content', desc);
    }
  }, [route, activeProduct]);

  // Sync browser back/forward navigation with app routes
  useEffect(() => {
    const handlePopState = () => {
      setRoute(routeFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Verify Firestore connectivity on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Firebase Auth listener + explicit admin verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setIsAdminVerified(false);
        setUnauthorizedReason(null);
        setCustomerProfile(null);
        setCustomerOrders([]);
        setAuthReady(true);
        return;
      }
      const check = await verifyAdminAccess(user);
      setIsAdminVerified(check.isAdmin);
      setUnauthorizedReason(check.isAdmin ? null : check.reason || null);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Signed-in Customer real-time Firestore profile & order history
  useEffect(() => {
    if (!currentUser) {
      setCustomerProfile(null);
      setCustomerOrders([]);
      return;
    }
    const unsubProfile = subscribeCustomerProfile(currentUser.uid, setCustomerProfile);
    const unsubOrders = subscribeCustomerOrders(currentUser.uid, setCustomerOrders);
    return () => {
      unsubProfile();
      unsubOrders();
    };
  }, [currentUser]);

  // Public Firestore real-time subscriptions (published products, visible categories, active banners, site_content)
  useEffect(() => {
    const unsubProducts = subscribePublicProducts((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicProducts(list);
      }
    });
    const unsubCategories = subscribePublicCategories((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicCategories(list);
      }
    });
    const unsubBanners = subscribePublicBanners((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicBanners(list);
      }
    });
    const unsubContent = subscribePublicSiteContent((partial) => {
      setBrandSettings((prev) => ({ ...prev, ...partial }));
    });

    return () => {
      unsubProducts();
      unsubCategories();
      unsubBanners();
      unsubContent();
    };
  }, []);

  // Admin-only real-time Firestore subscriptions (attached strictly after verified admin auth)
  useEffect(() => {
    if (!authReady || !isAdminVerified) {
      setAdminProducts([]);
      setAdminCategories([]);
      setAdminBanners([]);
      setAdminOrders([]);
      setAdminEnquiries([]);
      setAdminCustomers([]);
      setAdminCampaigns([]);
      setAdminUnsubscribeEvents([]);
      setAdminQuotations([]);
      setAdminRegistry([]);
      return;
    }

    const unsubs = [
      subscribeAllProductsAdmin(setAdminProducts),
      subscribeAllCategoriesAdmin(setAdminCategories),
      subscribeAllBannersAdmin(setAdminBanners),
      subscribeAllOrdersAdmin(setAdminOrders),
      subscribeAllEnquiriesAdmin(setAdminEnquiries),
      subscribeAllCustomersAdmin(setAdminCustomers),
      subscribeAllCampaignsAdmin(setAdminCampaigns),
      subscribeUnsubscribeEventsAdmin(setAdminUnsubscribeEvents),
      subscribeAllQuotationsAdmin(setAdminQuotations),
      subscribeAdminRegistry(setAdminRegistry),
      subscribeAdminSettingsDoc((partial) => {
        setBrandSettings((prev) => ({ ...prev, ...partial }));
      }),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, isAdminVerified]);

  const navigate = (nextRoute: PageRoute) => {
    if (nextRoute !== 'bulk-orders') {
      setBulkPrefillProduct(null);
    }
    const targetRoute: PageRoute =
      nextRoute === 'admin' && authReady && !isAdminVerified ? 'admin-login' : nextRoute;
    setRoute(targetRoute);
    const nextPath = pathnameFromRoute(targetRoute);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enforce route protection: redirect unauthorised users away from /admin -> /admin/login
  useEffect(() => {
    if (!authReady) return;
    if (route === 'admin' && !isAdminVerified) {
      setRoute('admin-login');
      if (window.location.pathname !== '/admin/login') {
        window.history.replaceState({}, '', '/admin/login');
      }
    } else if (route === 'admin-login' && isAdminVerified) {
      setRoute('admin');
      if (window.location.pathname !== '/admin') {
        window.history.replaceState({}, '', '/admin');
      }
    }
  }, [authReady, route, isAdminVerified]);

  const handleSelectCategory = (slug: CategorySlug) => {
    setSelectedCategory(slug);
    navigate('products');
  };

  const handleSelectProduct = (product: Product) => {
    setActiveProduct(product);
    setRoute('product-detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (
    product: Product,
    color: ProductColor,
    size: string,
    quantity = 1
  ) => {
    const key = `${product.id}__${color.name}__${size}`;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + quantity } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          sku: product.sku,
          categoryName: product.categoryName,
          price: product.price,
          color,
          size,
          quantity,
          silhouette: product.silhouette,
          imageUrl: product.imageUrl || product.images?.[0],
        },
      ];
    });
  };

  const handleUpdateCartQuantity = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSubmitEnquiry = async (payload: PublicEnquiryPayload) => {
    await submitEnquiryToFirestore(payload);
  };

  const activeWishlistIds = currentUser
    ? customerProfile?.wishlist || []
    : guestWishlist;

  const handleToggleWishlist = async (productId: string) => {
    const exists = activeWishlistIds.includes(productId);
    const next = exists
      ? activeWishlistIds.filter((id) => id !== productId)
      : [...activeWishlistIds, productId];

    if (!currentUser) {
      setGuestWishlist(next);
      return;
    }

    try {
      if (!customerProfile && currentUser.email) {
        await upsertCustomerProfileInFirestore({
          uid: currentUser.uid,
          name: currentUser.displayName || currentUser.email.split('@')[0],
          email: currentUser.email,
        });
      }
      await updateCustomerProfileInFirestore(currentUser.uid, { wishlist: next });
    } catch {
      // Non-blocking fallback
    }
  };

  const handleSubmitOrder = async (
    customerName: string,
    organization: string,
    phone: string,
    deliveryAddress: string
  ): Promise<string> => {
    if (!currentUser || !currentUser.email) {
      throw new Error('Authentication required to submit orders.');
    }
    const totalUnits = cart.reduce((s, i) => s + i.quantity, 0);
    const totalAmount = cart.reduce((s, i) => s + i.price * i.quantity, 0);
    const itemsSummary = cart
      .map((i) => `${i.name} · ${i.color.name} · ${i.size} (x${i.quantity})`)
      .join(', ');

    await upsertCustomerProfileInFirestore({
      uid: currentUser.uid,
      name: customerName,
      email: currentUser.email,
      phone,
    });

    return createOrderInFirestore({
      customerId: currentUser.uid,
      customerName,
      customerEmail: currentUser.email,
      organization,
      deliveryAddress,
      type: totalUnits >= 20 ? 'B2B Bulk' : 'Retail',
      itemsSummary,
      totalUnits,
      totalAmount,
    });
  };

  const handleRequestBulkForProduct = (product: Product) => {
    setBulkPrefillProduct(product);
    navigate('bulk-orders');
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdminVerified(false);
    setCustomerProfile(null);
    setCustomerOrders([]);
    if (route === 'admin') {
      navigate('admin-login');
    } else if (route === 'account' || route === 'email-preferences') {
      navigate('home');
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Loading gate while verifying Firebase Auth state for protected /admin route
  if ((route === 'admin' || route === 'admin-login') && !authReady) {
    return (
      <div className="min-h-screen bg-[#0D0D0D] text-white flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-7 h-7 border-2 border-white/25 border-t-white rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-400">
            Verifying Administrator Session
          </p>
        </div>
      </div>
    );
  }

  // Dedicated /admin/login route
  if (route === 'admin-login') {
    return (
      <AdminLoginPage
        brandSettings={brandSettings}
        unauthorizedReason={unauthorizedReason}
        onLoginSuccess={() => {
          setIsAdminVerified(true);
          setUnauthorizedReason(null);
          navigate('admin');
        }}
        onReturnStorefront={() => navigate('home')}
      />
    );
  }

  // Strictly protected Owner-Only /admin route
  if (route === 'admin') {
    if (!isAdminVerified || !currentUser) {
      return (
        <AdminLoginPage
          brandSettings={brandSettings}
          unauthorizedReason={
            unauthorizedReason ||
            'Administrator sign-in is required to access the Choudhary & Sons dashboard.'
          }
          onLoginSuccess={() => {
            setIsAdminVerified(true);
            setUnauthorizedReason(null);
            navigate('admin');
          }}
          onReturnStorefront={() => navigate('home')}
        />
      );
    }

    return (
      <AdminDashboard
        adminEmail={currentUser.email || 'Verified Admin'}
        products={adminProducts}
        categories={adminCategories}
        orders={adminOrders}
        banners={adminBanners}
        enquiries={adminEnquiries}
        customers={adminCustomers}
        campaigns={adminCampaigns}
        unsubscribeEvents={adminUnsubscribeEvents}
        quotations={adminQuotations}
        admins={adminRegistry}
        brandSettings={brandSettings}
        onExitAdmin={() => navigate('home')}
        onLogout={handleSignOut}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-black">
      <Header
        currentRoute={route}
        onNavigate={(r) => {
          if (r === 'products') setSelectedCategory('all');
          navigate(r);
        }}
        onSelectProduct={handleSelectProduct}
        onOpenCart={() => setCartOpen(true)}
        cartCount={cartCount}
        products={publicProducts}
        brandSettings={brandSettings}
        signedInEmail={currentUser?.email || null}
        isAdminVerified={isAdminVerified}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            banners={publicBanners}
            categories={publicCategories}
            products={publicProducts}
            brandSettings={brandSettings}
            wishlistIds={activeWishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onNavigate={navigate}
            onSelectCategory={handleSelectCategory}
            onSelectProduct={handleSelectProduct}
            onQuickView={setQuickViewProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {route === 'products' && (
          <ProductsPage
            products={publicProducts}
            categories={publicCategories}
            initialCategory={selectedCategory}
            wishlistIds={activeWishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onChangeCategory={setSelectedCategory}
            onSelectProduct={handleSelectProduct}
            onQuickView={setQuickViewProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {route === 'product-detail' && activeProduct && (
          <ProductDetailPage
            product={publicProducts.find((p) => p.id === activeProduct.id) || activeProduct}
            allProducts={publicProducts}
            wishlistIds={activeWishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onBack={() => navigate('products')}
            onSelectProduct={handleSelectProduct}
            onQuickView={setQuickViewProduct}
            onAddToCart={handleAddToCart}
            onRequestBulkForProduct={handleRequestBulkForProduct}
            onNavigate={navigate}
          />
        )}

        {route === 'categories' && (
          <CategoriesPage
            categories={publicCategories}
            products={publicProducts}
            onSelectCategory={handleSelectCategory}
            onNavigate={navigate}
          />
        )}

        {route === 'industries' && (
          <IndustriesPage
            onSelectCategory={handleSelectCategory}
            onNavigate={navigate}
          />
        )}

        {route === 'bulk-orders' && (
          <BulkOrdersPage
            categories={publicCategories}
            prefillProduct={bulkPrefillProduct}
            onSubmitEnquiry={handleSubmitEnquiry}
            onNavigate={navigate}
          />
        )}

        {route === 'about' && (
          <AboutPage brandSettings={brandSettings} onNavigate={navigate} />
        )}

        {route === 'contact' && (
          <ContactPage
            brandSettings={brandSettings}
            onSubmitEnquiry={handleSubmitEnquiry}
            onNavigate={navigate}
          />
        )}

        {(route === 'login' || route === 'register') && (
          <CustomerAuthPages
            mode={route}
            onNavigate={navigate}
            onSuccessRedirect={() => navigate('account')}
          />
        )}

        {(route === 'account' || route === 'email-preferences') && (
          <CustomerAccountPage
            firebaseUser={currentUser}
            customerProfile={customerProfile}
            orders={customerOrders}
            products={publicProducts}
            brandSettings={brandSettings}
            initialTab={route === 'email-preferences' ? 'email-preferences' : 'profile'}
            onNavigate={navigate}
            onSelectProduct={handleSelectProduct}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {route === 'unsubscribe' && (
          <UnsubscribePage firebaseUser={currentUser} onNavigate={navigate} />
        )}
      </main>

      <Footer
        categories={publicCategories}
        brandSettings={brandSettings}
        onNavigate={(r) => {
          if (r === 'products') setSelectedCategory('all');
          navigate(r);
        }}
        onSelectCategory={handleSelectCategory}
      />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(product, color, size, qty) => {
          handleAddToCart(product, color, size, qty);
          setCartOpen(true);
        }}
        onViewFullProduct={handleSelectProduct}
      />

      <CartDrawer
        isOpen={cartOpen}
        items={cart}
        signedInUser={
          currentUser && currentUser.email
            ? {
                uid: currentUser.uid,
                email: currentUser.email,
                displayName: customerProfile?.name || currentUser.displayName || '',
              }
            : null
        }
        savedAddresses={customerProfile?.addresses || []}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onNavigate={navigate}
        onSubmitOrder={handleSubmitOrder}
      />
    </div>
  );
}
