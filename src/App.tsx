import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { BrandLoader, StorefrontSplashLoader } from './components/BrandLoader';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { NewsletterSignupSection } from './components/NewsletterSignupSection';
import { PageDesignZoneWrapper } from './components/PageDesignZoneWrapper';
import { QuickViewModal } from './components/QuickViewModal';
import {
  getAnimationPresetById,
  getThemePresetById,
} from './config/themeAndAnimation';
import {
  buildStorefrontCssVars,
  hasCustomThemeOverrides,
  normalizeHomepageLayoutConfig,
} from './config/storefrontStudio';
import {
  ThemeAnimationProvider,
  useThemeAnimation,
} from './context/ThemeAnimationContext';
import { SilhouetteLibraryProvider } from './context/SilhouetteLibraryContext';
import {
  INITIAL_BANNERS,
  INITIAL_BRAND_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from './data/mockData';
import { resolveEffectiveSilhouettes } from './lib/catalogLibraries';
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
  subscribeAllSilhouettesAdmin,
  subscribeCustomerEnquiries,
  subscribeCustomerOrders,
  subscribeCustomerProfile,
  subscribeCustomerQuotations,
  subscribeCustomerSavedDesigns,
  subscribeNewsletterSubscribersAdmin,
  subscribePublicBanners,
  subscribePublicCategories,
  subscribePublicProducts,
  subscribePublicSilhouettes,
  subscribePublicSiteContent,
  subscribeUnsubscribeEventsAdmin,
  updateCustomerProfileInFirestore,
  upsertCustomerProfileInFirestore,
} from './lib/firestoreService';
import { CUSTOM_AUTH_RETURN_KEY } from './config/customUniformStudio';
import { AboutPage, ContactPage, PublicEnquiryPayload } from './pages/AboutContactPages';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { BulkOrdersPage } from './pages/BulkOrdersPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CustomerAccountPage } from './pages/CustomerAccountPage';
import { CustomerAuthPages } from './pages/CustomerAuthPages';
import {
  CustomUniformEnquiryPayload,
  CustomUniformsPage,
} from './pages/CustomUniformsPage';
import { HomePage } from './pages/HomePage';
import { IndustriesPage } from './pages/IndustriesPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { UnsubscribePage } from './pages/UnsubscribePage';
import {
  AdminTab,
  AdminUserRecord,
  BrandSettings,
  CartItem,
  Category,
  CategorySlug,
  CustomerProfile,
  EmailCampaign,
  Enquiry,
  HeroBanner,
  NewsletterSubscriber,
  Order,
  PageRoute,
  Product,
  ProductColor,
  Quotation,
  SavedUniformDesign,
  SilhouetteItem,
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
    case '/custom-uniforms':
      return 'custom-uniforms';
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
    case 'custom-uniforms':
      return '/custom-uniforms';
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
  const [publicSilhouettes, setPublicSilhouettes] = useState<SilhouetteItem[]>([]);
  const [hasLivePublicSilhouettes, setHasLivePublicSilhouettes] = useState(false);
  const [publicBanners, setPublicBanners] = useState<HeroBanner[]>(INITIAL_BANNERS);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(INITIAL_BRAND_SETTINGS);
  const [hasSiteContentSnapshot, setHasSiteContentSnapshot] = useState(false);
  const [publicProductsReady, setPublicProductsReady] = useState(false);
  const [publicCategoriesReady, setPublicCategoriesReady] = useState(false);
  const [publicBannersReady, setPublicBannersReady] = useState(false);
  const [heroMediaReady, setHeroMediaReady] = useState(false);
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const [splashFailsafeElapsed, setSplashFailsafeElapsed] = useState(false);
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>(() => {
    const initialRoute = routeFromPathname(window.location.pathname);
    return initialRoute === 'admin' || initialRoute === 'admin-login' ? 'done' : 'visible';
  });
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('overview');

  // Admin-only live Firestore state (100% real Firestore documents, zero hardcoded stats)
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [adminSilhouettes, setAdminSilhouettes] = useState<SilhouetteItem[]>([]);
  const [hasLiveAdminSilhouettes, setHasLiveAdminSilhouettes] = useState(false);
  const [adminBanners, setAdminBanners] = useState<HeroBanner[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminEnquiries, setAdminEnquiries] = useState<Enquiry[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<CustomerProfile[]>([]);
  const [adminNewsletterSubscribers, setAdminNewsletterSubscribers] = useState<
    NewsletterSubscriber[]
  >([]);
  const [adminCampaigns, setAdminCampaigns] = useState<EmailCampaign[]>([]);
  const [adminUnsubscribeEvents, setAdminUnsubscribeEvents] = useState<UnsubscribeEvent[]>([]);
  const [adminQuotations, setAdminQuotations] = useState<Quotation[]>([]);
  const [adminRegistry, setAdminRegistry] = useState<AdminUserRecord[]>([]);
  const [nlPopupOpen, setNlPopupOpen] = useState(false);

  // Signed-in Customer live Firestore profile, orders, enquiries, quotations & saved uniform designs
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [customerEnquiries, setCustomerEnquiries] = useState<Enquiry[]>([]);
  const [customerQuotations, setCustomerQuotations] = useState<Quotation[]>([]);
  const [customerSavedDesigns, setCustomerSavedDesigns] = useState<SavedUniformDesign[]>([]);
  const [editingSavedDesign, setEditingSavedDesign] = useState<SavedUniformDesign | null>(null);
  const [editingDesignIntent, setEditingDesignIntent] = useState<'edit' | 'reorder' | null>(null);
  const [guestWishlist, setGuestWishlist] = useState<string[]>([]);

  const [cart, setCart] = useState<CartItem[]>([]);

  // Dynamic SEO page titles & meta descriptions per route
  useEffect(() => {
    const metaDesc = document.querySelector('meta[name="description"]');
    let title = 'CHOUDHARY & SONS | Your Trusted Uniform Manufacturer';
    let desc =
      'CHOUDHARY & SONS — Your Trusted Uniform Manufacturer. Tailored formal, corporate, industrial, technician, hospitality, healthcare, and bespoke institutional uniforms.';

    if (route === 'product-detail' && activeProduct) {
      title = `${activeProduct.name} | CHOUDHARY & SONS`;
      desc = `${activeProduct.name} (${activeProduct.fabric}, ${activeProduct.gsm}) — ${activeProduct.description.slice(0, 140)}`;
    } else if (route === 'products') {
      title = 'Uniform Catalogue & Collections | CHOUDHARY & SONS';
    } else if (route === 'categories') {
      title = 'Uniform Categories | CHOUDHARY & SONS';
    } else if (route === 'custom-uniforms') {
      title = 'Create Your Signature Uniform | CHOUDHARY & SONS';
    } else if (route === 'industries') {
      title = 'Industries We Serve | CHOUDHARY & SONS';
    } else if (route === 'bulk-orders') {
      title = 'B2B Bulk Uniform Orders & Quotations | CHOUDHARY & SONS';
    } else if (route === 'about') {
      title = 'About CHOUDHARY & SONS | Your Trusted Uniform Manufacturer';
    } else if (route === 'contact') {
      title = 'Contact CHOUDHARY & SONS | Factory & Institutional Enquiries';
    } else if (route === 'login') {
      title = 'Customer Sign In | CHOUDHARY & SONS';
    } else if (route === 'register') {
      title = 'Create Customer Account | CHOUDHARY & SONS';
    } else if (route === 'account' || route === 'email-preferences') {
      title = 'My Account & Email Preferences | CHOUDHARY & SONS';
    } else if (route === 'unsubscribe') {
      title = 'Unsubscribe from Marketing Emails | CHOUDHARY & SONS';
    } else if (route === 'admin' || route === 'admin-login') {
      title = 'Owner Admin Dashboard | CHOUDHARY & SONS';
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
        setCustomerEnquiries([]);
        setCustomerQuotations([]);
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

  // Signed-in Customer real-time Firestore profile, order history, enquiries & quotations
  useEffect(() => {
    if (!currentUser) {
      setCustomerProfile(null);
      setCustomerOrders([]);
      setCustomerEnquiries([]);
      setCustomerQuotations([]);
      setCustomerSavedDesigns([]);
      return;
    }
    const unsubProfile = subscribeCustomerProfile(currentUser.uid, setCustomerProfile);
    const unsubOrders = subscribeCustomerOrders(currentUser.uid, setCustomerOrders);
    const unsubEnquiries = subscribeCustomerEnquiries(currentUser.uid, setCustomerEnquiries);
    const unsubSavedDesigns = subscribeCustomerSavedDesigns(currentUser.uid, setCustomerSavedDesigns);
    const unsubQuotations = subscribeCustomerQuotations(
      currentUser.uid,
      currentUser.email,
      Boolean(currentUser.emailVerified),
      setCustomerQuotations
    );
    return () => {
      unsubProfile();
      unsubOrders();
      unsubEnquiries();
      unsubSavedDesigns();
      unsubQuotations();
    };
  }, [currentUser]);

  // Public Firestore real-time subscriptions (published products, visible categories, active banners, site_content)
  useEffect(() => {
    const unsubProducts = subscribePublicProducts((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicProducts(list);
      }
      setPublicProductsReady(true);
    });
    const unsubCategories = subscribePublicCategories((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicCategories(list);
      }
      setPublicCategoriesReady(true);
    });
    const unsubSilhouettes = subscribePublicSilhouettes((list, hasLiveDocs) => {
      setPublicSilhouettes(list);
      setHasLivePublicSilhouettes(hasLiveDocs);
    });
    const unsubBanners = subscribePublicBanners((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicBanners(list);
      }
      setPublicBannersReady(true);
    });
    const unsubContent = subscribePublicSiteContent((partial) => {
      setBrandSettings((prev) => ({ ...prev, ...partial }));
      setHasSiteContentSnapshot(true);
    });

    return () => {
      unsubProducts();
      unsubCategories();
      unsubSilhouettes();
      unsubBanners();
      unsubContent();
    };
  }, []);

  // Preload critical above-the-fold hero banner image before lifting splash
  useEffect(() => {
    if (splashPhase !== 'visible' || !publicBannersReady) return;
    const activeHero = [...publicBanners]
      .filter((b) => b.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)[0];
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
    const heroImg = isMobile
      ? activeHero?.mobileImageUrl || activeHero?.imageUrl
      : activeHero?.imageUrl || activeHero?.mobileImageUrl;

    if (!heroImg) {
      setHeroMediaReady(true);
      return;
    }

    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        setHeroMediaReady(true);
      }
    };
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = finish;
    img.onerror = finish;
    img.src = heroImg;
    if (img.complete) finish();

    const capTimer = window.setTimeout(finish, 800);
    return () => {
      settled = true;
      window.clearTimeout(capTimer);
    };
  }, [splashPhase, publicBannersReady, publicBanners]);

  // Minimum CS monogram showcase duration + hard network failsafe for initial splash
  useEffect(() => {
    if (splashPhase !== 'visible') return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minTimer = window.setTimeout(
      () => setMinSplashElapsed(true),
      prefersReduced ? 320 : 980
    );
    const maxTimer = window.setTimeout(() => setSplashFailsafeElapsed(true), 2600);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [splashPhase]);

  // Lock background scroll while splash covers storefront
  useEffect(() => {
    if (splashPhase !== 'visible') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [splashPhase]);

  const criticalStorefrontReady =
    (hasSiteContentSnapshot &&
      publicBannersReady &&
      publicProductsReady &&
      publicCategoriesReady &&
      heroMediaReady) ||
    splashFailsafeElapsed;

  // Transition splash smoothly once minimum monogram showcase & critical content are ready
  useEffect(() => {
    if (splashPhase !== 'visible') return;
    if (route === 'admin' || route === 'admin-login') {
      setSplashPhase('done');
      return;
    }
    if (minSplashElapsed && criticalStorefrontReady) {
      setSplashPhase('exiting');
    }
  }, [splashPhase, route, minSplashElapsed, criticalStorefrontReady]);

  useEffect(() => {
    if (splashPhase !== 'exiting') return;
    const timer = window.setTimeout(() => setSplashPhase('done'), 520);
    return () => window.clearTimeout(timer);
  }, [splashPhase]);

  const splashProgress =
    splashPhase !== 'visible'
      ? 100
      : 18 +
        (hasSiteContentSnapshot ? 24 : 0) +
        (publicBannersReady ? 20 : 0) +
        (publicProductsReady ? 14 : 0) +
        (publicCategoriesReady ? 10 : 0) +
        (heroMediaReady ? 14 : 0);

  // Admin-only real-time Firestore subscriptions (attached strictly after verified admin auth)
  useEffect(() => {
    if (!authReady || !isAdminVerified) {
      setAdminProducts([]);
      setAdminCategories([]);
      setAdminSilhouettes([]);
      setHasLiveAdminSilhouettes(false);
      setAdminBanners([]);
      setAdminOrders([]);
      setAdminEnquiries([]);
      setAdminCustomers([]);
      setAdminNewsletterSubscribers([]);
      setAdminCampaigns([]);
      setAdminUnsubscribeEvents([]);
      setAdminQuotations([]);
      setAdminRegistry([]);
      return;
    }

    const unsubs = [
      subscribeAllProductsAdmin(setAdminProducts),
      subscribeAllCategoriesAdmin(setAdminCategories),
      subscribeAllSilhouettesAdmin((list, hasLiveDocs) => {
        setAdminSilhouettes(list);
        setHasLiveAdminSilhouettes(hasLiveDocs);
      }),
      subscribeAllBannersAdmin(setAdminBanners),
      subscribeAllOrdersAdmin(setAdminOrders),
      subscribeAllEnquiriesAdmin(setAdminEnquiries),
      subscribeAllCustomersAdmin(setAdminCustomers),
      subscribeNewsletterSubscribersAdmin(setAdminNewsletterSubscribers),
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

  // Controlled optional storefront newsletter popup (only if enabled by Admin, never intrusive)
  useEffect(() => {
    const cfg = brandSettings.newsletterConfig;
    if (!cfg?.enabled || !cfg?.popupEnabled) {
      setNlPopupOpen(false);
      return;
    }
    const excludedRoutes: PageRoute[] = [
      'admin',
      'admin-login',
      'login',
      'register',
      'unsubscribe',
      'email-preferences',
    ];
    if (excludedRoutes.includes(route)) return;
    try {
      if (window.sessionStorage.getItem('cs_nl_popup_dismissed') === '1') return;
    } catch {
      // ignore storage failure
    }
    const timer = window.setTimeout(() => {
      setNlPopupOpen(true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [brandSettings.newsletterConfig, route]);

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

  const handleSubmitEnquiry = async (
    payload: PublicEnquiryPayload | CustomUniformEnquiryPayload
  ): Promise<string> => {
    return submitEnquiryToFirestore(payload);
  };

  const handleSubmitPublicEnquiry = async (payload: PublicEnquiryPayload): Promise<void> => {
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
    setCustomerEnquiries([]);
    setCustomerQuotations([]);
    if (route === 'admin') {
      navigate('admin-login');
    } else if (route === 'account' || route === 'email-preferences') {
      navigate('home');
    }
  };

  const handleQuickAddProduct = (product: Product) => {
    const needsVariantChoice =
      product.stock <= 0 || product.sizes.length > 1 || product.colors.length > 1;
    if (needsVariantChoice) {
      setQuickViewProduct(product);
      return;
    }
    const defaultColor: ProductColor = product.colors[0] || {
      name: 'Obsidian Black',
      hex: '#141414',
    };
    const defaultSize = product.sizes[0] || 'M';
    handleAddToCart(product, defaultColor, defaultSize, 1);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Loading gate while verifying Firebase Auth state for protected /admin route
  if ((route === 'admin' || route === 'admin-login') && !authReady) {
    return (
      <BrandLoader
        fullScreen
        dark
        label="Verifying Administrator Session"
      />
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

  const pageTransitionKey =
    route === 'product-detail' && activeProduct ? `${route}-${activeProduct.id}` : route;

  const effectivePublicSilhouettes = resolveEffectiveSilhouettes(
    publicSilhouettes,
    hasLivePublicSilhouettes
  );
  const effectiveAdminSilhouettes = resolveEffectiveSilhouettes(
    adminSilhouettes,
    hasLiveAdminSilhouettes
  );

  return (
    <SilhouetteLibraryProvider
      silhouettes={route === 'admin' ? effectiveAdminSilhouettes : effectivePublicSilhouettes}
    >
      <ThemeAnimationProvider
        firestoreTheme={brandSettings.themePreset}
        firestoreAnimation={brandSettings.animationPreset}
        firestoreThemeStudio={brandSettings.themeStudio}
        hasFirestoreSnapshot={hasSiteContentSnapshot}
        routeKey={pageTransitionKey}
        splashReady={splashPhase !== 'visible'}
      >
        {route === 'admin' ? (
          !isAdminVerified || !currentUser ? (
            <AdminLoginPage
              brandSettings={brandSettings}
              unauthorizedReason={
                unauthorizedReason ||
                'Administrator sign-in is required to access the CHOUDHARY & SONS dashboard.'
              }
              onLoginSuccess={() => {
                setIsAdminVerified(true);
                setUnauthorizedReason(null);
                navigate('admin');
              }}
              onReturnStorefront={() => navigate('home')}
            />
          ) : (
            <AdminDashboard
              adminEmail={currentUser.email || 'Verified Admin'}
              products={adminProducts}
              categories={adminCategories}
              silhouettes={effectiveAdminSilhouettes}
              hasLiveSilhouettes={hasLiveAdminSilhouettes}
              orders={adminOrders}
              banners={adminBanners}
              enquiries={adminEnquiries}
              customers={adminCustomers}
              newsletterSubscribers={adminNewsletterSubscribers}
              campaigns={adminCampaigns}
              unsubscribeEvents={adminUnsubscribeEvents}
              quotations={adminQuotations}
              admins={adminRegistry}
              brandSettings={brandSettings}
              initialTab={adminInitialTab}
              onExitAdmin={() => navigate('home')}
              onLogout={handleSignOut}
            />
          )
      ) : (
        <>
          {splashPhase !== 'done' && (
            <StorefrontSplashLoader
              progress={splashProgress}
              exiting={splashPhase === 'exiting'}
            />
          )}
          <StorefrontShell
            route={route}
            pageTransitionKey={pageTransitionKey}
            splashVisible={splashPhase === 'visible'}
            isAdminVerified={isAdminVerified}
            onBackToStudio={() => {
              setAdminInitialTab('theme-studio');
              navigate('admin');
            }}
          header={
            <Header
              currentRoute={route}
              onNavigate={(r) => {
                if (r === 'products') setSelectedCategory('all');
                if (r === 'admin') setAdminInitialTab('overview');
                navigate(r);
              }}
              onSelectProduct={handleSelectProduct}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onOpenCart={() => setCartOpen(true)}
              cartCount={cartCount}
              wishlistCount={activeWishlistIds.length}
              products={publicProducts}
              categories={publicCategories}
              brandSettings={brandSettings}
              customerUser={
                currentUser
                  ? {
                      displayName: customerProfile?.name || currentUser.displayName,
                      email: currentUser.email,
                      phoneNumber: customerProfile?.phone || currentUser.phoneNumber,
                    }
                  : null
              }
              isAdmin={isAdminVerified}
            />
          }
          footer={
            normalizeHomepageLayoutConfig(brandSettings.homepageLayout).footerVisible ? (
              <Footer
                categories={publicCategories}
                brandSettings={brandSettings}
                onNavigate={(r) => {
                  if (r === 'products') setSelectedCategory('all');
                  if (r === 'admin') setAdminInitialTab('overview');
                  navigate(r);
                }}
                onSelectCategory={handleSelectCategory}
              />
            ) : null
          }
          overlays={
            <>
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

              {nlPopupOpen && (
                <NewsletterSignupSection
                  variant="popup"
                  brandSettings={brandSettings}
                  onNavigate={(r) => {
                    setNlPopupOpen(false);
                    try {
                      window.sessionStorage.setItem('cs_nl_popup_dismissed', '1');
                    } catch {
                      // ignore
                    }
                    navigate(r);
                  }}
                  onClosePopup={() => {
                    setNlPopupOpen(false);
                    try {
                      window.sessionStorage.setItem('cs_nl_popup_dismissed', '1');
                    } catch {
                      // ignore
                    }
                  }}
                />
              )}
            </>
          }
        >
          {route === 'home' && (
            <HomePage
              banners={publicBanners}
              categories={publicCategories}
              products={publicProducts}
              brandSettings={brandSettings}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onShopAll={(targetRoute = 'products') => {
                if (targetRoute === 'products') setSelectedCategory('all');
                navigate(targetRoute);
              }}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            />
          )}

          {route === 'products' && (
            <PageDesignZoneWrapper
              pageKey="products"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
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
            </PageDesignZoneWrapper>
          )}

          {route === 'product-detail' && activeProduct && (
            <PageDesignZoneWrapper
              pageKey="product-detail"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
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
            </PageDesignZoneWrapper>
          )}

          {route === 'categories' && (
            <PageDesignZoneWrapper
              pageKey="categories"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <CategoriesPage
                categories={publicCategories}
                products={publicProducts}
                onSelectCategory={handleSelectCategory}
                onNavigate={navigate}
              />
            </PageDesignZoneWrapper>
          )}

          {route === 'custom-uniforms' && (
            <PageDesignZoneWrapper
              pageKey="custom-uniforms"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <CustomUniformsPage
                brandSettings={brandSettings}
                customerUser={
                  currentUser
                    ? {
                        uid: currentUser.uid,
                        displayName: currentUser.displayName,
                        email: currentUser.email,
                        phoneNumber: currentUser.phoneNumber,
                      }
                    : null
                }
                customerProfile={customerProfile}
                initialSavedDesign={editingSavedDesign}
                initialDesignIntent={editingDesignIntent}
                onClearInitialDesign={() => {
                  setEditingSavedDesign(null);
                  setEditingDesignIntent(null);
                }}
                onNavigate={navigate}
                onSubmitEnquiry={handleSubmitEnquiry}
              />
            </PageDesignZoneWrapper>
          )}

          {route === 'industries' && (
            <PageDesignZoneWrapper
              pageKey="industries"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <IndustriesPage
                onSelectCategory={handleSelectCategory}
                onNavigate={navigate}
              />
            </PageDesignZoneWrapper>
          )}

          {route === 'bulk-orders' && (
            <PageDesignZoneWrapper
              pageKey="bulk-orders"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <BulkOrdersPage
                categories={publicCategories}
                prefillProduct={bulkPrefillProduct}
                onSubmitEnquiry={handleSubmitPublicEnquiry}
                onNavigate={navigate}
              />
            </PageDesignZoneWrapper>
          )}

          {route === 'about' && (
            <PageDesignZoneWrapper
              pageKey="about"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <AboutPage brandSettings={brandSettings} onNavigate={navigate} />
            </PageDesignZoneWrapper>
          )}

          {route === 'contact' && (
            <PageDesignZoneWrapper
              pageKey="contact"
              brandSettings={brandSettings}
              banners={publicBanners}
              products={publicProducts}
              categories={publicCategories}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
            >
              <ContactPage
                brandSettings={brandSettings}
                onSubmitEnquiry={handleSubmitPublicEnquiry}
                onNavigate={navigate}
              />
            </PageDesignZoneWrapper>
          )}

          {(route === 'login' || route === 'register') && (
            <CustomerAuthPages
              mode={route}
              brandSettings={brandSettings}
              onNavigate={navigate}
              onAuthSuccess={() => {
                let returnRoute: string | null = null;
                try {
                  returnRoute = sessionStorage.getItem(CUSTOM_AUTH_RETURN_KEY);
                  if (returnRoute) sessionStorage.removeItem(CUSTOM_AUTH_RETURN_KEY);
                } catch {
                  returnRoute = null;
                }
                navigate(returnRoute === 'custom-uniforms' ? 'custom-uniforms' : 'account');
              }}
            />
          )}

          {(route === 'account' || route === 'email-preferences') && (
            <CustomerAccountPage
              user={currentUser}
              profile={customerProfile}
              orders={customerOrders}
              enquiries={customerEnquiries}
              quotations={customerQuotations}
              savedDesigns={customerSavedDesigns}
              products={publicProducts}
              brandSettings={brandSettings}
              initialTab={route === 'email-preferences' ? 'email-preferences' : 'profile'}
              onNavigate={navigate}
              onSelectProduct={handleSelectProduct}
              onQuickAdd={handleQuickAddProduct}
              onEditSavedDesign={(design) => {
                setEditingSavedDesign(design);
                setEditingDesignIntent('edit');
                navigate('custom-uniforms');
              }}
              onReorderSavedDesign={(design) => {
                setEditingSavedDesign(design);
                setEditingDesignIntent('reorder');
                navigate('custom-uniforms');
              }}
              onSignOut={handleSignOut}
            />
          )}

          {route === 'unsubscribe' && (
            <UnsubscribePage firebaseUser={currentUser} onNavigate={navigate} />
          )}
        </StorefrontShell>
        </>
      )}
      </ThemeAnimationProvider>
    </SilhouetteLibraryProvider>
  );
}

interface StorefrontShellProps {
  route: PageRoute;
  pageTransitionKey: string;
  splashVisible?: boolean;
  isAdminVerified: boolean;
  onBackToStudio: () => void;
  header: React.ReactNode;
  footer: React.ReactNode;
  overlays: React.ReactNode;
  children: React.ReactNode;
}

function StorefrontShell({
  pageTransitionKey,
  splashVisible = false,
  isAdminVerified,
  onBackToStudio,
  header,
  footer,
  overlays,
  children,
}: StorefrontShellProps) {
  const {
    activeTheme,
    activeAnimation,
    activeThemeStudio,
    isPreviewing,
    savingAppearance,
    applyThemeStudio,
    clearPreview,
  } = useThemeAnimation();

  const themeMeta = getThemePresetById(activeTheme);
  const animMeta = getAnimationPresetById(activeAnimation);
  const customTokensActive = hasCustomThemeOverrides(activeThemeStudio);
  const cssVars = customTokensActive ? buildStorefrontCssVars(activeThemeStudio) : undefined;

  return (
    <div
      data-cs-storefront="true"
      data-cs-main-shell="true"
      data-theme={activeTheme}
      data-animation={activeAnimation}
      data-cs-custom-tokens={customTokensActive ? 'true' : 'false'}
      data-btn-hover={activeThemeStudio.motion.buttonHover}
      data-card-hover={activeThemeStudio.motion.cardHover}
      data-motion-enabled={activeThemeStudio.motion.enabled ? 'true' : 'false'}
      aria-hidden={splashVisible ? true : undefined}
      style={cssVars}
      className={`min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-white text-black transition-opacity duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        splashVisible ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {header}

      <main className="flex-1 w-full min-w-0">
        <div key={pageTransitionKey} className="cs-page-transition w-full min-w-0">
          {children}
        </div>
      </main>

      {footer}
      {overlays}

      {/* Non-intrusive Admin Preview Control Bar (visible ONLY to signed-in Admin during unsaved preview) */}
      {isAdminVerified && isPreviewing && (
        <div
          role="region"
          aria-label="Theme preview controls"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[65] w-[calc(100%-1.5rem)] max-w-2xl bg-[#0D0D0D] text-white border border-white/20 px-4 py-3 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-400">
              Admin Preview Mode (Not Live Yet)
            </p>
            <p className="text-xs font-medium text-white truncate">
              {themeMeta.name} &middot; {animMeta.name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={savingAppearance}
              onClick={() => void applyThemeStudio(activeThemeStudio)}
              className="px-3.5 py-1.5 bg-white text-black text-[11px] font-semibold uppercase tracking-[0.1em] hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
            >
              {savingAppearance ? 'Applying...' : 'Apply Live'}
            </button>
            <button
              type="button"
              onClick={onBackToStudio}
              className="px-3 py-1.5 border border-white/30 text-white text-[11px] font-medium hover:bg-white/10 cursor-pointer"
            >
              Back to Studio
            </button>
            <button
              type="button"
              onClick={clearPreview}
              className="px-3 py-1.5 text-neutral-300 hover:text-white text-[11px] cursor-pointer"
            >
              Exit Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
