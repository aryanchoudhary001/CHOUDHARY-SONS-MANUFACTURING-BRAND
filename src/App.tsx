import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  BrandLoader,
  PageTransitionLoader,
  StorefrontSplashLoader,
} from './components/BrandLoader';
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
  normalizeBrandIdentityConfig,
  OFFICIAL_MONOGRAM_BADGE_URL,
  OFFICIAL_MONOGRAM_DARK_URL,
} from './config/brandIdentity';
import { DEFAULT_BLOG_CATEGORIES, INITIAL_BLOG_POSTS } from './data/journalData';
import {
  INITIAL_BANNERS,
  INITIAL_BRAND_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from './data/mockData';
import { resolveEffectiveSilhouettes } from './lib/catalogLibraries';
import {
  CANONICAL_SITE_ORIGIN,
  DEFAULT_BRAND_ORG_NAME,
  normalizeSeoSettingsConfig,
} from './config/seoConfig';
import { applySeoMeta, toAbsoluteAssetUrl } from './lib/seo';
import { auth, testConnection, verifyAdminAccess } from './lib/firebase';
import {
  createOrderInFirestore,
  submitEnquiryToFirestore,
  subscribeAdminRegistry,
  subscribeAdminSettingsDoc,
  subscribeAllBannersAdmin,
  subscribeAllBlogCategoriesAdmin,
  subscribeAllBlogPostsAdmin,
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
  subscribePublicBlogCategories,
  subscribePublicBlogPosts,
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
import { JournalArticlePage } from './pages/JournalArticlePage';
import { JournalPage } from './pages/JournalPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { UnsubscribePage } from './pages/UnsubscribePage';
import {
  AdminTab,
  AdminUserRecord,
  BlogCategory,
  BlogPost,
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
  if (clean === '/journal') return 'journal';
  if (clean.startsWith('/journal/') && clean.slice('/journal/'.length).trim().length > 0) {
    return 'journal-article';
  }
  if (clean.startsWith('/products/') && clean.slice('/products/'.length).trim().length > 0) {
    return 'product-detail';
  }
  if (clean.startsWith('/categories/') && clean.slice('/categories/'.length).trim().length > 0) {
    return 'products';
  }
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

function blogSlugFromPathname(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/journal/')) return '';
  const raw = clean.slice('/journal/'.length).split('/')[0] || '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function productSlugFromPathname(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/products/')) return '';
  const raw = clean.slice('/products/'.length).split('/')[0] || '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function categorySlugFromPathname(pathname: string): 'all' | CategorySlug {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/categories/')) return 'all';
  const raw = clean.slice('/categories/'.length).split('/')[0] || '';
  if (!raw) return 'all';
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function pathnameFromRoute(
  route: PageRoute,
  blogSlug?: string,
  productSlug?: string,
  categorySlug?: 'all' | CategorySlug
): string {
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
      return categorySlug && categorySlug !== 'all'
        ? `/categories/${encodeURIComponent(categorySlug)}`
        : '/products';
    case 'categories':
      return '/categories';
    case 'custom-uniforms':
      return '/custom-uniforms';
    case 'industries':
      return '/industries';
    case 'bulk-orders':
      return '/bulk-orders';
    case 'journal':
      return '/journal';
    case 'journal-article':
      return blogSlug ? `/journal/${encodeURIComponent(blogSlug)}` : '/journal';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'product-detail':
      return productSlug ? `/products/${encodeURIComponent(productSlug)}` : '/products';
    case 'home':
    default:
      return '/';
  }
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() =>
    routeFromPathname(window.location.pathname)
  );
  const [activeBlogSlug, setActiveBlogSlug] = useState<string>(() =>
    blogSlugFromPathname(window.location.pathname)
  );
  const [activeProductSlug, setActiveProductSlug] = useState<string>(() =>
    productSlugFromPathname(window.location.pathname)
  );
  const [selectedCategory, setSelectedCategory] = useState<'all' | CategorySlug>(() =>
    categorySlugFromPathname(window.location.pathname)
  );
  const [activeProduct, setActiveProduct] = useState<Product | null>(() => {
    const initialSlug = productSlugFromPathname(window.location.pathname);
    if (!initialSlug) return null;
    return (
      INITIAL_PRODUCTS.find(
        (p) => p.slug === initialSlug || p.id === initialSlug || p.productId === initialSlug
      ) || null
    );
  });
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
  const [publicBlogPosts, setPublicBlogPosts] = useState<BlogPost[]>(INITIAL_BLOG_POSTS);
  const [publicBlogCategories, setPublicBlogCategories] = useState<BlogCategory[]>(
    DEFAULT_BLOG_CATEGORIES
  );
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(INITIAL_BRAND_SETTINGS);
  const [hasSiteContentSnapshot, setHasSiteContentSnapshot] = useState(false);
  const [publicProductsReady, setPublicProductsReady] = useState(false);
  const [publicCategoriesReady, setPublicCategoriesReady] = useState(false);
  const [publicBannersReady, setPublicBannersReady] = useState(false);
  const [heroMediaReady, setHeroMediaReady] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [monogramReady, setMonogramReady] = useState(false);
  const [minSplashElapsed, setMinSplashElapsed] = useState(false);
  const [splashFailsafeElapsed, setSplashFailsafeElapsed] = useState(false);
  const [splashPhase, setSplashPhase] = useState<'visible' | 'exiting' | 'done'>(() => {
    const initialRoute = routeFromPathname(window.location.pathname);
    return initialRoute === 'admin' || initialRoute === 'admin-login' ? 'done' : 'visible';
  });
  const [routeTransitioning, setRouteTransitioning] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('overview');

  // Admin-only live Firestore state (100% real Firestore documents, zero hardcoded stats)
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [adminSilhouettes, setAdminSilhouettes] = useState<SilhouetteItem[]>([]);
  const [hasLiveAdminSilhouettes, setHasLiveAdminSilhouettes] = useState(false);
  const [adminBanners, setAdminBanners] = useState<HeroBanner[]>([]);
  const [adminBlogPosts, setAdminBlogPosts] = useState<BlogPost[]>([]);
  const [adminBlogCategories, setAdminBlogCategories] = useState<BlogCategory[]>([]);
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

  const brandIdentityConfig = normalizeBrandIdentityConfig(brandSettings.brandIdentity);
  const activeBlogPost =
    route === 'journal-article'
      ? publicBlogPosts.find((p) => p.slug === activeBlogSlug) ||
        INITIAL_BLOG_POSTS.find((p) => p.slug === activeBlogSlug) ||
        null
      : null;

  // Hydrate deep-linked /products/:slug route from live Firestore catalog
  useEffect(() => {
    if (route !== 'product-detail' || !activeProductSlug) return;
    const matched =
      publicProducts.find(
        (p) =>
          p.slug === activeProductSlug ||
          p.id === activeProductSlug ||
          p.productId === activeProductSlug
      ) ||
      INITIAL_PRODUCTS.find(
        (p) =>
          p.slug === activeProductSlug ||
          p.id === activeProductSlug ||
          p.productId === activeProductSlug
      ) ||
      null;
    if (matched) {
      setActiveProduct(matched);
    }
  }, [route, activeProductSlug, publicProducts]);

  // Dynamic SEO page titles, meta descriptions, keywords, Open Graph, Twitter cards & JSON-LD structured data per route
  useEffect(() => {
    const origin = CANONICAL_SITE_ORIGIN;
    const seoConfig = normalizeSeoSettingsConfig(brandSettings.seoConfig);
    const defaultOgImage = seoConfig.socialImageUrl || OFFICIAL_MONOGRAM_BADGE_URL;
    const baseOrgName = DEFAULT_BRAND_ORG_NAME;
    const activeCatObj =
      selectedCategory !== 'all'
        ? publicCategories.find((c) => c.slug === selectedCategory) || null
        : null;

    let title = seoConfig.pages.home.title || seoConfig.siteTitle;
    let description = seoConfig.pages.home.description || seoConfig.siteDescription;
    let canonicalPath = pathnameFromRoute(
      route,
      activeBlogSlug,
      activeProduct?.slug || activeProductSlug,
      selectedCategory
    );
    let ogType: 'website' | 'article' | 'product' = 'website';
    let imageUrl = defaultOgImage;
    let robots = 'index, follow';
    let publishedTime: string | undefined;
    let modifiedTime: string | undefined;
    let authorName: string | undefined;
    let jsonLd: Record<string, unknown> | Array<Record<string, unknown>> | undefined;

    if (route === 'product-detail' && activeProduct) {
      const prodSlug = activeProduct.slug || activeProduct.id;
      canonicalPath = `/products/${encodeURIComponent(prodSlug)}`;
      const prodUrl = `${origin}${canonicalPath}`;
      title = `${activeProduct.name} | ${activeProduct.categoryName} | ${baseOrgName}`;
      description = `${activeProduct.name} (${activeProduct.fabric}, ${activeProduct.gsm}) — ${activeProduct.description}`.slice(
        0,
        160
      );
      ogType = 'product';
      imageUrl = activeProduct.imageUrl || activeProduct.images?.[0] || defaultOgImage;
      jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: activeProduct.name,
          sku: activeProduct.sku,
          category: activeProduct.categoryName,
          description: activeProduct.description,
          url: prodUrl,
          image: toAbsoluteAssetUrl(imageUrl),
          brand: { '@type': 'Brand', name: baseOrgName },
          offers: {
            '@type': 'Offer',
            url: prodUrl,
            priceCurrency: 'INR',
            price: activeProduct.salePrice || activeProduct.price,
            availability:
              activeProduct.stock > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/MadeToOrder',
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Products', item: `${origin}/products` },
            { '@type': 'ListItem', position: 3, name: activeProduct.name, item: prodUrl },
          ],
        },
      ];
    } else if (route === 'journal-article' && activeBlogPost) {
      title = activeBlogPost.seoTitle || `${activeBlogPost.title} | ${baseOrgName} Journal`;
      description =
        activeBlogPost.seoDescription ||
        activeBlogPost.excerpt ||
        activeBlogPost.introduction.slice(0, 158);
      canonicalPath =
        activeBlogPost.canonicalUrl ||
        `/journal/${encodeURIComponent(activeBlogPost.slug)}`;
      ogType = 'article';
      imageUrl =
        activeBlogPost.socialImageUrl || activeBlogPost.coverImageUrl || defaultOgImage;
      publishedTime = activeBlogPost.publishedAt || undefined;
      modifiedTime = activeBlogPost.updatedAt || activeBlogPost.publishedAt || undefined;
      authorName = activeBlogPost.authorName || `${baseOrgName} Editorial Studio`;

      const canonicalFull = canonicalPath.startsWith('http')
        ? canonicalPath
        : `${origin}${canonicalPath}`;

      jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: activeBlogPost.title,
          description,
          image: toAbsoluteAssetUrl(imageUrl),
          datePublished: activeBlogPost.publishedAt || activeBlogPost.createdAt,
          dateModified: activeBlogPost.updatedAt || activeBlogPost.publishedAt,
          mainEntityOfPage: canonicalFull,
          author: {
            '@type': 'Organization',
            name: authorName,
          },
          publisher: {
            '@type': 'Organization',
            name: baseOrgName,
            logo: {
              '@type': 'ImageObject',
              url: `${origin}/favicon-192x192.png`,
            },
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Journal', item: `${origin}/journal` },
            { '@type': 'ListItem', position: 3, name: activeBlogPost.title, item: canonicalFull },
          ],
        },
      ];
    } else if (route === 'journal' || route === 'journal-article') {
      title = seoConfig.pages.journal.title;
      description = seoConfig.pages.journal.description;
      canonicalPath = '/journal';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Journal', item: `${origin}/journal` },
        ],
      };
    } else if (route === 'products' && activeCatObj) {
      canonicalPath = `/categories/${encodeURIComponent(activeCatObj.slug)}`;
      const catUrl = `${origin}${canonicalPath}`;
      title = `${activeCatObj.name} | Manufacturer & Bulk Supplier | ${baseOrgName}`;
      description = `${activeCatObj.shortDesc} Engineered in ${activeCatObj.fabricFocus}. ${activeCatObj.moqNote} from ${baseOrgName}.`.slice(
        0,
        160
      );
      imageUrl = activeCatObj.imageUrl || defaultOgImage;
      jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: activeCatObj.name,
          description,
          url: catUrl,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Categories', item: `${origin}/categories` },
            { '@type': 'ListItem', position: 3, name: activeCatObj.name, item: catUrl },
          ],
        },
      ];
    } else if (route === 'products') {
      title = seoConfig.pages.products.title;
      description = seoConfig.pages.products.description;
      canonicalPath = '/products';
      jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'CHOUDHARY & SONS Uniform Catalogue',
          description,
          url: `${origin}/products`,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Shop All Uniforms', item: `${origin}/products` },
          ],
        },
      ];
    } else if (route === 'categories') {
      title = seoConfig.pages.categories.title;
      description = seoConfig.pages.categories.description;
      canonicalPath = '/categories';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Uniform Categories', item: `${origin}/categories` },
        ],
      };
    } else if (route === 'custom-uniforms') {
      title = seoConfig.pages['custom-uniforms'].title;
      description = seoConfig.pages['custom-uniforms'].description;
      canonicalPath = '/custom-uniforms';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Customise Uniforms', item: `${origin}/custom-uniforms` },
        ],
      };
    } else if (route === 'industries') {
      title = seoConfig.pages.industries.title;
      description = seoConfig.pages.industries.description;
      canonicalPath = '/industries';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Industries', item: `${origin}/industries` },
        ],
      };
    } else if (route === 'bulk-orders') {
      title = seoConfig.pages['bulk-orders'].title;
      description = seoConfig.pages['bulk-orders'].description;
      canonicalPath = '/bulk-orders';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Bulk Orders & Quotations', item: `${origin}/bulk-orders` },
        ],
      };
    } else if (route === 'about') {
      title = seoConfig.pages.about.title;
      description = seoConfig.pages.about.description;
      canonicalPath = '/about';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'About Us', item: `${origin}/about` },
        ],
      };
    } else if (route === 'contact') {
      title = seoConfig.pages.contact.title;
      description = seoConfig.pages.contact.description;
      canonicalPath = '/contact';
      jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Contact Us', item: `${origin}/contact` },
        ],
      };
    } else if (
      route === 'login' ||
      route === 'register' ||
      route === 'account' ||
      route === 'email-preferences' ||
      route === 'unsubscribe' ||
      route === 'admin' ||
      route === 'admin-login'
    ) {
      robots = 'noindex, nofollow';
      if (route === 'login') title = 'Customer Sign In | CHOUDHARY & SONS';
      else if (route === 'register') title = 'Create Customer Account | CHOUDHARY & SONS';
      else if (route === 'account' || route === 'email-preferences') {
        title = 'My Account & Email Preferences | CHOUDHARY & SONS';
      } else if (route === 'unsubscribe') {
        title = 'Unsubscribe from Marketing Emails | CHOUDHARY & SONS';
      } else {
        title = 'Owner Admin Dashboard | CHOUDHARY & SONS';
      }
    } else {
      canonicalPath = '/';
    }

    applySeoMeta({
      title,
      description,
      canonicalPath,
      keywords: seoConfig.defaultKeywords,
      ogType,
      imageUrl,
      faviconUrl: seoConfig.faviconUrl,
      appleTouchIconUrl: seoConfig.appleTouchIconUrl,
      robots,
      publishedTime,
      modifiedTime,
      authorName,
      jsonLd,
    });
  }, [
    route,
    activeProduct,
    activeProductSlug,
    selectedCategory,
    publicCategories,
    activeBlogPost,
    activeBlogSlug,
    brandSettings.seoConfig,
  ]);

  // Sync browser back/forward navigation with app routes
  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = routeFromPathname(window.location.pathname);
      setRoute(nextRoute);
      setActiveBlogSlug(blogSlugFromPathname(window.location.pathname));
      setActiveProductSlug(productSlugFromPathname(window.location.pathname));
      setSelectedCategory(categorySlugFromPathname(window.location.pathname));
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
    const unsubBlogCategories = subscribePublicBlogCategories((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicBlogCategories(list);
      }
    });
    const unsubBlogPosts = subscribePublicBlogPosts((list, hasLiveDocs) => {
      if (hasLiveDocs) {
        setPublicBlogPosts(list);
      }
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
      unsubBlogCategories();
      unsubBlogPosts();
      unsubContent();
    };
  }, []);

  // Preload official CS monogram SVG/PNG artwork & web fonts before lifting splash
  useEffect(() => {
    if (splashPhase !== 'visible') return;
    let cancelled = false;
    const monoUrl = brandIdentityConfig.monogramDarkUrl || OFFICIAL_MONOGRAM_DARK_URL;
    const img = new Image();
    const finishMono = () => {
      if (!cancelled) setMonogramReady(true);
    };
    img.referrerPolicy = 'no-referrer';
    img.onload = finishMono;
    img.onerror = finishMono;
    img.src = monoUrl;
    if (img.complete) finishMono();
    const monoCap = window.setTimeout(finishMono, 500);

    const finishFonts = () => {
      if (!cancelled) setFontsReady(true);
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(finishFonts).catch(finishFonts);
    } else {
      finishFonts();
    }
    const fontCap = window.setTimeout(finishFonts, 600);

    return () => {
      cancelled = true;
      window.clearTimeout(monoCap);
      window.clearTimeout(fontCap);
    };
  }, [splashPhase, brandIdentityConfig.monogramDarkUrl]);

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

  // Respect Admin Brand Studio toggle if splash loader is disabled
  useEffect(() => {
    if (
      hasSiteContentSnapshot &&
      (!brandIdentityConfig.loadingEnabled || !brandIdentityConfig.showOnInitialLoad) &&
      splashPhase !== 'done'
    ) {
      setSplashPhase('done');
    }
  }, [
    hasSiteContentSnapshot,
    brandIdentityConfig.loadingEnabled,
    brandIdentityConfig.showOnInitialLoad,
    splashPhase,
  ]);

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
      heroMediaReady &&
      monogramReady &&
      fontsReady) ||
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
      : 14 +
        (monogramReady ? 8 : 0) +
        (fontsReady ? 8 : 0) +
        (hasSiteContentSnapshot ? 22 : 0) +
        (publicBannersReady ? 18 : 0) +
        (publicProductsReady ? 10 : 0) +
        (publicCategoriesReady ? 8 : 0) +
        (heroMediaReady ? 12 : 0);

  // Admin-only real-time Firestore subscriptions (attached strictly after verified admin auth)
  useEffect(() => {
    if (!authReady || !isAdminVerified) {
      setAdminProducts([]);
      setAdminCategories([]);
      setAdminSilhouettes([]);
      setHasLiveAdminSilhouettes(false);
      setAdminBanners([]);
      setAdminBlogPosts([]);
      setAdminBlogCategories([]);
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
      subscribeAllBlogCategoriesAdmin(setAdminBlogCategories),
      subscribeAllBlogPostsAdmin(setAdminBlogPosts),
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

  const triggerRouteTransitionIfEnabled = (nextRoute: PageRoute) => {
    if (
      splashPhase !== 'done' ||
      !brandIdentityConfig.loadingEnabled ||
      !brandIdentityConfig.showOnRouteTransitions ||
      nextRoute === 'admin' ||
      nextRoute === 'admin-login'
    ) {
      return;
    }
    setRouteTransitioning(true);
    window.setTimeout(() => setRouteTransitioning(false), 360);
  };

  const navigate = (nextRoute: PageRoute, categoryOverride?: 'all' | CategorySlug) => {
    if (nextRoute !== 'bulk-orders') {
      setBulkPrefillProduct(null);
    }
    const targetRoute: PageRoute =
      nextRoute === 'admin' && authReady && !isAdminVerified ? 'admin-login' : nextRoute;
    const effectiveCategory =
      categoryOverride !== undefined ? categoryOverride : selectedCategory;
    triggerRouteTransitionIfEnabled(targetRoute);
    setRoute(targetRoute);
    const nextPath = pathnameFromRoute(
      targetRoute,
      activeBlogSlug,
      activeProduct?.slug || activeProductSlug,
      effectiveCategory
    );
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
    navigate('products', slug);
  };

  const handleSelectProduct = (product: Product) => {
    const slug = product.slug || product.id;
    triggerRouteTransitionIfEnabled('product-detail');
    setActiveProduct(product);
    setActiveProductSlug(slug);
    setRoute('product-detail');
    const nextPath = `/products/${encodeURIComponent(slug)}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectBlogPost = (slug: string) => {
    triggerRouteTransitionIfEnabled('journal-article');
    setActiveBlogSlug(slug);
    setRoute('journal-article');
    const nextPath = `/journal/${encodeURIComponent(slug)}`;
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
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
        brandIdentity={brandIdentityConfig}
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
    route === 'product-detail' && activeProduct
      ? `${route}-${activeProduct.id}`
      : route === 'journal-article'
      ? `${route}-${activeBlogSlug}`
      : route;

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
              blogPosts={adminBlogPosts}
              blogCategories={adminBlogCategories}
              admins={adminRegistry}
              brandSettings={brandSettings}
              initialTab={adminInitialTab}
              onExitAdmin={() => navigate('home')}
              onLogout={handleSignOut}
            />
          )
      ) : (
        <>
          {splashPhase !== 'done' &&
            brandIdentityConfig.loadingEnabled &&
            brandIdentityConfig.showOnInitialLoad && (
              <StorefrontSplashLoader
                progress={splashProgress}
                exiting={splashPhase === 'exiting'}
                brandIdentity={brandIdentityConfig}
              />
            )}
          <PageTransitionLoader
            visible={routeTransitioning}
            brandIdentity={brandIdentityConfig}
          />
          <StorefrontShell
            route={route}
            pageTransitionKey={pageTransitionKey}
            splashVisible={
              splashPhase === 'visible' &&
              brandIdentityConfig.loadingEnabled &&
              brandIdentityConfig.showOnInitialLoad
            }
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
                navigate(r, r === 'products' ? 'all' : undefined);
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
                  navigate(r, r === 'products' ? 'all' : undefined);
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
              blogPosts={publicBlogPosts}
              brandSettings={brandSettings}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={navigate}
              onShopAll={(targetRoute = 'products') => {
                if (targetRoute === 'products') setSelectedCategory('all');
                navigate(targetRoute, targetRoute === 'products' ? 'all' : undefined);
              }}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onSelectBlogPost={handleSelectBlogPost}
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
                onChangeCategory={(slug) => {
                  setSelectedCategory(slug);
                  const nextPath =
                    slug === 'all' ? '/products' : `/categories/${encodeURIComponent(slug)}`;
                  if (window.location.pathname !== nextPath) {
                    window.history.pushState({}, '', nextPath);
                  }
                }}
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

          {route === 'journal' && (
            <JournalPage
              posts={publicBlogPosts}
              categories={publicBlogCategories}
              monogramUrl={brandIdentityConfig.monogramDarkUrl}
              onSelectPost={handleSelectBlogPost}
              onNavigate={navigate}
            />
          )}

          {route === 'journal-article' && (
            <JournalArticlePage
              post={activeBlogPost}
              allPublishedPosts={publicBlogPosts}
              products={publicProducts}
              categories={publicCategories}
              currencySymbol={brandSettings.currencySymbol}
              monogramUrl={brandIdentityConfig.monogramDarkUrl}
              wishlistIds={activeWishlistIds}
              onToggleWishlist={handleToggleWishlist}
              onSelectPost={handleSelectBlogPost}
              onSelectCategory={(slug) => handleSelectCategory(slug as CategorySlug)}
              onSelectProduct={handleSelectProduct}
              onQuickView={setQuickViewProduct}
              onQuickAdd={handleQuickAddProduct}
              onNavigate={navigate}
            />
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
