import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Database,
  Edit3,
  Eye,
  Factory,
  FileCheck,
  FileText,
  Globe,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelTop,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { GarmentVisual } from '../components/GarmentVisual';
import { QuickViewModal } from '../components/QuickViewModal';
import { BannerBuilderModal, BannerSavePayload } from '../components/admin/BannerBuilderModal';
import { BlogStudioPanel } from '../components/admin/BlogStudioPanel';
import { BrandIdentityStudioPanel } from '../components/admin/BrandIdentityStudioPanel';
import { CategoryLibraryModal } from '../components/admin/CategoryLibraryModal';
import { CustomersMarketingPanel } from '../components/admin/CustomersMarketingPanel';
import { CustomUniformStudioPanel } from '../components/admin/CustomUniformStudioPanel';
import { EmailMarketingPanel } from '../components/admin/EmailMarketingPanel';
import { FactoryShowcaseStudioPanel } from '../components/admin/FactoryShowcaseStudioPanel';
import { FeaturedProductsStudioPanel } from '../components/admin/FeaturedProductsStudioPanel';
import { HomepageLayoutStudioPanel } from '../components/admin/HomepageLayoutStudioPanel';
import { NavigationMenuStudioPanel } from '../components/admin/NavigationMenuStudioPanel';
import { SeoBrandControlPanel } from '../components/admin/SeoBrandControlPanel';
import {
  ProductImageStudioModal,
  type StudioTabId,
} from '../components/admin/ProductImageStudioModal';
import { ProductMediaIntelligencePanel } from '../components/admin/ProductMediaIntelligencePanel';
import { QuotationsPanel } from '../components/admin/QuotationsPanel';
import { SearchableLibrarySelect, SearchableOption } from '../components/admin/SearchableLibrarySelect';
import { SilhouetteLibraryModal } from '../components/admin/SilhouetteLibraryModal';
import { StorefrontDesignStudioPanel } from '../components/admin/StorefrontDesignStudioPanel';
import { ThemeAnimationStudioPanel } from '../components/admin/ThemeAnimationStudioPanel';
import { normalizeHomepageLayoutConfig } from '../config/storefrontStudio';
import { normalizeProductImageStudio } from '../lib/productImageStudio';
import { formatINR } from '../data/mockData';
import { evaluateMarketingContacts } from '../lib/emailTemplates';
import {
  createDefaultBannerConfig,
  getBannerDisplayTitle,
  getLayoutModeLabel,
  normalizeCarouselSettings,
  resolveBannerConfig,
} from '../lib/bannerUtils';
import {
  findDuplicateCategory,
  formatSilhouetteLabel,
  getDefaultCategory,
  getDefaultSilhouette,
  normalizeSlug,
} from '../lib/catalogLibraries';
import {
  CloudinaryApiError,
  checkCloudinaryStatus,
  deleteImageFromCloudinary,
  normalizeProductImageAngle,
  runLiveCloudinaryUploadTest,
  uploadImageToCloudinary,
  type CloudinaryLiveUploadTestResult,
  type CloudinaryStatusResponse,
  type DiagnosticCheckState,
} from '../lib/cloudinary';
import {
  firebaseProjectInfo,
  OWNER_ADMIN_EMAIL,
  testConnection,
} from '../lib/firebase';
import {
  addAdminRecordInFirestore,
  deleteBannerFromFirestore,
  deleteCategoryFromFirestore,
  deleteEnquiryFromFirestore,
  deleteProductFromFirestore,
  removeAdminRecordFromFirestore,
  saveBannerCarouselSettingsToFirestore,
  saveBannerToFirestore,
  saveCategoryToFirestore,
  saveHomepageLayoutConfigToFirestore,
  saveProductToFirestore,
  saveSiteContentDoc,
  seedInitialCatalogToFirestore,
  setDefaultCategoryInFirestore,
  slugify,
  updateEnquiryNotesInFirestore,
  updateEnquiryStatusInFirestore,
  updateOrderInFirestore,
} from '../lib/firestoreService';
import {
  AdminTab,
  AdminUserRecord,
  BannerCarouselSettings,
  BannerTemplateItem,
  BlogCategory,
  BlogPost,
  BrandSettings,
  Category,
  CustomerProfile,
  EmailCampaign,
  Enquiry,
  EnquiryStatus,
  GarmentSilhouette,
  HeroBanner,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PageDesignKey,
  PageRoute,
  PaymentStatus,
  Product,
  ProductColor,
  Quotation,
  SilhouetteItem,
  UnsubscribeEvent,
} from '../types';

interface AdminDashboardProps {
  adminEmail: string;
  products: Product[];
  categories: Category[];
  silhouettes: SilhouetteItem[];
  hasLiveSilhouettes: boolean;
  orders: Order[];
  banners: HeroBanner[];
  enquiries: Enquiry[];
  customers: CustomerProfile[];
  newsletterSubscribers?: NewsletterSubscriber[];
  admins: AdminUserRecord[];
  campaigns: EmailCampaign[];
  unsubscribeEvents: UnsubscribeEvent[];
  quotations: Quotation[];
  blogPosts?: BlogPost[];
  blogCategories?: BlogCategory[];
  brandSettings: BrandSettings;
  initialTab?: AdminTab;
  onExitAdmin: () => void;
  onLogout: () => Promise<void>;
}

type SidebarGroupId =
  | 'Overview'
  | 'Catalog'
  | 'Sales & B2B'
  | 'Growth'
  | 'Storefront Studio'
  | 'System';

interface SidebarItemDef {
  id: AdminTab;
  label: string;
  group: SidebarGroupId;
  keywords?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SIDEBAR_GROUPS: SidebarGroupId[] = [
  'Overview',
  'Catalog',
  'Sales & B2B',
  'Growth',
  'Storefront Studio',
  'System',
];

const SIDEBAR_ITEMS: SidebarItemDef[] = [
  { id: 'overview', label: 'Dashboard', group: 'Overview', keywords: 'home kpi stats analytics', icon: LayoutDashboard },
  { id: 'products', label: 'Products', group: 'Catalog', keywords: 'sku inventory garments stock', icon: Package },
  { id: 'categories', label: 'Categories', group: 'Catalog', keywords: 'collections divisions silhouettes', icon: Layers },
  { id: 'featured-products', label: 'Featured Products', group: 'Catalog', keywords: 'curated spotlight trending layout', icon: Sparkles },
  { id: 'orders', label: 'Orders', group: 'Sales & B2B', keywords: 'fulfillment dispatch payment', icon: ShoppingCart },
  { id: 'enquiries', label: 'Bulk Enquiries', group: 'Sales & B2B', keywords: 'b2b leads corporate quotes', icon: Mail },
  { id: 'quotations', label: 'Quotations', group: 'Sales & B2B', keywords: 'pdf estimate proforma invoice', icon: FileCheck },
  { id: 'customers', label: 'Customers', group: 'Growth', keywords: 'accounts profiles crm', icon: Users },
  { id: 'campaigns', label: 'Email Marketing', group: 'Growth', keywords: 'newsletter brevo broadcast', icon: Send },
  { id: 'design-studio', label: 'Storefront Design Studio', group: 'Storefront Studio', keywords: 'design studio banners templates all pages sections draft publish', icon: Sparkles },
  { id: 'theme-studio', label: 'Theme & Animation Studio', group: 'Storefront Studio', keywords: 'colors typography fonts spacing header cards motion', icon: Wand2 },
  { id: 'homepage-layout', label: 'Homepage Layout', group: 'Storefront Studio', keywords: 'sections order visibility page builder', icon: LayoutTemplate },
  { id: 'navigation-menu', label: 'Navigation & Menu', group: 'Storefront Studio', keywords: 'header 3 links menu banners explore logo sizing', icon: PanelTop },
  { id: 'factory-showcase', label: 'Factory Showcase', group: 'Storefront Studio', keywords: 'factory manufacturing 9 stages video fabric stitching', icon: Factory },
  { id: 'custom-uniforms', label: 'Custom Uniform Studio', group: 'Storefront Studio', keywords: 'customise builder industries fabrics colors branding guide', icon: Sparkles },
  { id: 'banners', label: 'Homepage Banners', group: 'Storefront Studio', keywords: 'hero slider campaign images', icon: ImageIcon },
  { id: 'branding', label: 'Brand Identity & Loader', group: 'Storefront Studio', keywords: 'logo monogram loader quotes favicon branding footer', icon: Palette },
  { id: 'seo', label: 'SEO & Google Identity', group: 'Storefront Studio', keywords: 'seo google search meta description favicon sitemap keywords', icon: Globe },
  { id: 'journal', label: 'Blog & Journal', group: 'Storefront Studio', keywords: 'articles blog journal seo insights categories', icon: BookOpen },
  { id: 'content', label: 'Website Content', group: 'Storefront Studio', keywords: 'about contact policies', icon: FileText },
  { id: 'settings', label: 'Settings', group: 'System', keywords: 'admins firebase cloudinary security', icon: Settings },
];

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  'New',
  'Contacted',
  'Quotation Sent',
  'Negotiation',
  'Confirmed',
  'Completed',
  'Cancelled',
];

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'In Production',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  'Unpaid',
  'Pending Verification',
  'Paid',
  'Refunded',
];

const ALL_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];

interface ProductPhotoDraft {
  url: string;
  publicId: string;
  angle: string;
}

interface ProductFormState {
  productId?: string;
  isNew: boolean;
  name: string;
  slug: string;
  sku: string;
  description: string;
  categoryId: string;
  originalCategoryId?: string;
  originalCategorySlug?: string;
  originalCategoryName?: string;
  price: string;
  salePrice: string;
  moq: string;
  photos: ProductPhotoDraft[];
  imageStudio?: Product['imageStudio'];
  sizes: string[];
  colours: ProductColor[];
  fabric: string;
  gsm: string;
  fit: string;
  featuresText: string;
  careText: string;
  silhouette: GarmentSilhouette;
  stock: string;
  featured: boolean;
  published: boolean;
  tag: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminEmail,
  products,
  categories,
  silhouettes,
  hasLiveSilhouettes,
  orders,
  banners,
  enquiries,
  customers,
  newsletterSubscribers = [],
  admins,
  campaigns,
  unsubscribeEvents,
  quotations,
  blogPosts = [],
  blogCategories = [],
  brandSettings,
  initialTab = 'overview',
  onExitAdmin,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('cs_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickJumpQuery, setQuickJumpQuery] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [studioDirty, setStudioDirty] = useState(false);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<AdminTab | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('cs_admin_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setQuickJumpOpen(false);
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const requestTabChange = (nextTab: AdminTab) => {
    if (nextTab === activeTab) {
      setSidebarOpenMobile(false);
      return;
    }
    if (studioDirty) {
      setPendingTabSwitch(nextTab);
      setSidebarOpenMobile(false);
      return;
    }
    setActiveTab(nextTab);
    setSidebarOpenMobile(false);
  };

  // Filters & search
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState<'All' | 'Published' | 'Draft'>('All');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('All');
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');
  const [enquiryFilter, setEnquiryFilter] = useState<'All' | EnquiryStatus>('All');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [quotationPrefillEnquiryId, setQuotationPrefillEnquiryId] = useState<string | null>(null);
  const [enquiryNoteDraft, setEnquiryNoteDraft] = useState('');
  const [savingEnquiryNote, setSavingEnquiryNote] = useState(false);

  useEffect(() => {
    setEnquiryNoteDraft(selectedEnquiry?.internalNotes || '');
  }, [selectedEnquiry?.id, selectedEnquiry?.internalNotes]);

  // Product editor modal state
  const [productModal, setProductModal] = useState<ProductFormState | null>(null);
  const [imageStudioModal, setImageStudioModal] = useState<{
    source: 'product-modal' | 'direct-product';
    product: Product;
    initialPhotoIndex: number;
    initialTab: StudioTabId;
  } | null>(null);
  const [galleryDirty, setGalleryDirty] = useState(false);
  const [productUploadStatus, setProductUploadStatus] = useState<{
    type: 'idle' | 'uploading' | 'success' | 'error';
    message: string;
    progress?: string;
  }>({ type: 'idle', message: '' });

  // Dynamic library manager modals & Categories tab search/confirmation
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [silhouetteManagerOpen, setSilhouetteManagerOpen] = useState(false);
  const [categoryTabSearch, setCategoryTabSearch] = useState('');
  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<Category | null>(null);
  const [categoryModalError, setCategoryModalError] = useState<string | null>(null);

  // Category editor modal
  const [categoryModal, setCategoryModal] = useState<{
    isNew: boolean;
    id?: string;
    name: string;
    slug: string;
    shortDesc: string;
    fabricFocus: string;
    moqNote: string;
    silhouette: GarmentSilhouette;
    swatchHex: string;
    imageUrl: string;
    imagePublicId: string;
    active: boolean;
    visible: boolean;
    isDefault: boolean;
    sortOrder: number;
  } | null>(null);

  // Banner builder modal & carousel settings state
  const [bannerModal, setBannerModal] = useState<{
    isNew: boolean;
    banner: HeroBanner | null;
  } | null>(null);
  const [carouselDraft, setCarouselDraft] = useState<BannerCarouselSettings>(() =>
    normalizeCarouselSettings(brandSettings.bannerCarousel)
  );
  const [savingCarousel, setSavingCarousel] = useState(false);

  useEffect(() => {
    setCarouselDraft(normalizeCarouselSettings(brandSettings.bannerCarousel));
  }, [brandSettings.bannerCarousel]);

  // Website Content & Policy local drafts
  const [aboutTitle, setAboutTitle] = useState(brandSettings.aboutTitle);
  const [aboutLead, setAboutLead] = useState(brandSettings.aboutLead);
  const [aboutParagraph1, setAboutParagraph1] = useState(brandSettings.aboutParagraph1);
  const [aboutParagraph2, setAboutParagraph2] = useState(brandSettings.aboutParagraph2);
  const [contactEmail, setContactEmail] = useState(brandSettings.contactEmail);
  const [contactPhone, setContactPhone] = useState(brandSettings.contactPhone);
  const [officeAddress, setOfficeAddress] = useState(brandSettings.officeAddress);
  const [workingHours, setWorkingHours] = useState(brandSettings.workingHours);
  const [privacyPolicy, setPrivacyPolicy] = useState(brandSettings.privacyPolicy || '');
  const [shippingPolicy, setShippingPolicy] = useState(brandSettings.shippingPolicy || '');
  const [returnsPolicy, setReturnsPolicy] = useState(brandSettings.returnsPolicy || '');

  // Settings drafts
  const [currencySymbol, setCurrencySymbol] = useState(brandSettings.currencySymbol || '₹');
  const [defaultMoq, setDefaultMoq] = useState(String(brandSettings.defaultMoq || 25));
  const [defaultTaxLabel, setDefaultTaxLabel] = useState(brandSettings.defaultTaxLabel || '');
  const [defaultTaxPercent, setDefaultTaxPercent] = useState(
    String(brandSettings.defaultTaxPercent ?? 0)
  );
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [connCheckResult, setConnCheckResult] = useState<string | null>(null);
  const [cloudinaryReport, setCloudinaryReport] = useState<CloudinaryStatusResponse | null>(null);
  const [cloudinaryReportError, setCloudinaryReportError] = useState<{
    message: string;
    recommendedAction?: string;
    requestId?: string;
    checkedAt: string;
  } | null>(null);
  const [verifyingCloudinary, setVerifyingCloudinary] = useState(false);
  const [liveUploadTestResult, setLiveUploadTestResult] =
    useState<CloudinaryLiveUploadTestResult | null>(null);
  const [testingLiveUpload, setTestingLiveUpload] = useState(false);

  const notify = (msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast(null), 3500);
  };

  // Real Firestore metrics (zero hardcoded dashboard statistics)
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const newEnquiriesCount = enquiries.filter((e) => e.status === 'New').length;
  const publishedProductsCount = products.filter((p) => p.published).length;
  const draftProductsCount = products.filter((p) => !p.published).length;
  const pendingQuotationsCount = quotations.filter(
    (q) => q.status === 'Draft' || q.status === 'Sent' || q.status === 'Revised'
  ).length;
  const subscribedCustomersCount = useMemo(
    () =>
      evaluateMarketingContacts({
        customers,
        newsletterSubscribers,
        enquiries,
        unsubscribeEvents,
      }).eligibleContacts.length,
    [customers, newsletterSubscribers, enquiries, unsubscribeEvents]
  );
  const verifiedPaidSales = orders
    .filter((o) => o.paymentStatus === 'Paid')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const filteredProducts = products.filter((p) => {
    if (productStatusFilter === 'Published' && !p.published) return false;
    if (productStatusFilter === 'Draft' && p.published) return false;
    if (productCategoryFilter !== 'All' && p.categorySlug !== productCategoryFilter) return false;
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) =>
    orderFilter === 'All' ? true : o.status === orderFilter
  );

  const filteredEnquiries = enquiries.filter((e) => {
    if (enquiryFilter !== 'All' && e.status !== enquiryFilter) return false;
    const q = enquirySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      e.companyName.toLowerCase().includes(q) ||
      e.contactPerson.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.phone.toLowerCase().includes(q) ||
      e.productRequirement.toLowerCase().includes(q) ||
      e.id.toLowerCase().includes(q)
    );
  });

  const handleDuplicateProduct = async (prod: Product) => {
    setBusyAction(`dup-${prod.id}`);
    try {
      const suffix = String(Date.now()).slice(-4);
      const basePrice = prod.compareAtPrice ?? prod.price;
      await saveProductToFirestore(
        {
          name: `${prod.name} (Copy)`,
          slug: slugify(`${prod.slug || prod.name}-${suffix}`),
          sku: `${prod.sku}-C${suffix.slice(-2)}`,
          description: prod.description,
          categoryId: prod.categoryId,
          categorySlug: prod.categorySlug,
          categoryName: prod.categoryName,
          price: basePrice,
          salePrice: prod.salePrice ?? null,
          moq: prod.moq,
          images: prod.images || [],
          imagePublicIds: prod.imagePublicIds || [],
          imageAngles: prod.imageAngles || [],
          imageStudio: prod.imageStudio ?? null,
          sizes: prod.sizes || ['S', 'M', 'L', 'XL'],
          colours: prod.colors || [{ name: 'Jet Black', hex: '#141414' }],
          fabric: prod.fabric,
          gsm: prod.gsm,
          fit: prod.fit,
          features: prod.features || [],
          careInstructions: prod.careInstructions || [],
          silhouette: prod.silhouette,
          stock: prod.stock,
          featured: false,
          published: false,
          tag: prod.tag || '',
        },
        true
      );
      notify(`Duplicated "${prod.name}" as a Draft product.`);
    } catch {
      notify('Unable to duplicate product right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMoveCategoryOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= categories.length) return;
    const current = categories[index];
    const swap = categories[targetIdx];
    const currentOrder = current.sortOrder;
    const swapOrder = swap.sortOrder === currentOrder ? currentOrder + direction : swap.sortOrder;
    try {
      await Promise.all([
        saveCategoryToFirestore({ ...current, sortOrder: Math.max(0, swapOrder) }, false),
        saveCategoryToFirestore({ ...swap, sortOrder: Math.max(0, currentOrder) }, false),
      ]);
      notify(`Reordered "${current.name}".`);
    } catch {
      notify('Unable to update category order.');
    }
  };

  const handleMoveBannerOrder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const current = banners[index];
    const swap = banners[targetIdx];
    const currentOrder = current.sortOrder;
    const swapOrder = swap.sortOrder === currentOrder ? currentOrder + direction : swap.sortOrder;
    try {
      await Promise.all([
        saveBannerToFirestore({ ...current, sortOrder: Math.max(0, swapOrder) }, false),
        saveBannerToFirestore({ ...swap, sortOrder: Math.max(0, currentOrder) }, false),
      ]);
      notify(`Reordered campaign banner "${getBannerDisplayTitle(current)}".`);
    } catch {
      notify('Unable to update banner order.');
    }
  };

  const handleSaveEnquiryNote = async () => {
    if (!selectedEnquiry) return;
    setSavingEnquiryNote(true);
    try {
      await updateEnquiryNotesInFirestore(selectedEnquiry.id, enquiryNoteDraft);
      setSelectedEnquiry({ ...selectedEnquiry, internalNotes: enquiryNoteDraft.trim() });
      notify(`Saved internal notes for ${selectedEnquiry.id}.`);
    } catch {
      notify('Unable to save enquiry notes.');
    } finally {
      setSavingEnquiryNote(false);
    }
  };

  const openAddProductModal = () => {
    const defaultCat = getDefaultCategory(categories);
    const defaultSil = getDefaultSilhouette(silhouettes, defaultCat?.silhouette);
    setGalleryDirty(false);
    setProductUploadStatus({ type: 'idle', message: '' });
    setProductModal({
      isNew: true,
      name: '',
      slug: '',
      sku: `CS-${Math.floor(1000 + Math.random() * 8999)}`,
      description: '',
      categoryId: defaultCat?.id || 'cat-1',
      price: '2490',
      salePrice: '',
      moq: String(brandSettings.defaultMoq || 25),
      photos: [],
      imageStudio: normalizeProductImageStudio({ images: [] }),
      sizes: ['S', 'M', 'L', 'XL', '2XL'],
      colours: [
        { name: 'Jet Black', hex: '#141414', accentHex: '#2C2C2C' },
        { name: 'Charcoal', hex: '#383A3E', accentHex: '#52555B' },
      ],
      fabric: '100% Combed Cotton Twill',
      gsm: '220 GSM',
      fit: 'Tailored Fit',
      featuresText: 'Reinforced stitching\nSupports custom chest logo embroidery',
      careText: 'Machine wash cold\nWarm iron',
      silhouette: defaultSil?.slug || 'formal-blazer',
      stock: '100',
      featured: false,
      published: true,
      tag: '',
    });
  };

  const openEditProductModal = (prod: Product) => {
    const basePrice = prod.compareAtPrice ?? prod.price;
    const sale = prod.salePrice ?? (prod.compareAtPrice ? prod.price : null);
    const urls = prod.images?.length ? prod.images : prod.imageUrl ? [prod.imageUrl] : [];
    const photos: ProductPhotoDraft[] = urls.map((url, idx) => ({
      url,
      publicId: prod.imagePublicIds?.[idx] || '',
      angle: normalizeProductImageAngle(prod.imageAngles?.[idx], idx),
    }));

    setGalleryDirty(false);
    setProductUploadStatus({ type: 'idle', message: '' });
    setProductModal({
      isNew: false,
      productId: prod.productId || prod.id,
      name: prod.name,
      slug: prod.slug,
      sku: prod.sku,
      description: prod.description,
      categoryId: prod.categoryId,
      originalCategoryId: prod.categoryId,
      originalCategorySlug: prod.categorySlug,
      originalCategoryName: prod.categoryName,
      price: String(basePrice),
      salePrice: sale ? String(sale) : '',
      moq: String(prod.moq || 25),
      photos,
      imageStudio: normalizeProductImageStudio(prod, prod.imageStudio),
      sizes: prod.sizes || ['S', 'M', 'L', 'XL'],
      colours: prod.colours || prod.colors || [{ name: 'Jet Black', hex: '#141414' }],
      fabric: prod.fabric,
      gsm: prod.gsm,
      fit: prod.fit,
      featuresText: (prod.features || []).join('\n'),
      careText: (prod.careInstructions || []).join('\n'),
      silhouette: prod.silhouette,
      stock: String(prod.stock ?? prod.stockCount ?? 0),
      featured: prod.featured,
      published: prod.published,
      tag: prod.tag || '',
    });
  };

  const persistProductModal = async (
    publishOverride?: boolean,
    studioOverride?: Product['imageStudio'],
    photosOverride?: ProductPhotoDraft[]
  ) => {
    if (!productModal || !productModal.name.trim()) {
      setProductUploadStatus({
        type: 'error',
        message: 'Product Name is required before saving.',
      });
      return;
    }
    const finalPublished =
      typeof publishOverride === 'boolean' ? publishOverride : productModal.published;
    setBusyAction('save-product');
    try {
      const matchedCat = categories.find((c) => c.id === productModal.categoryId);
      const isPreservingLegacyCat =
        !matchedCat &&
        !productModal.isNew &&
        productModal.originalCategoryId &&
        productModal.categoryId === productModal.originalCategoryId;
      const fallbackCat = getDefaultCategory(categories);
      const resolvedCategoryId = isPreservingLegacyCat
        ? productModal.originalCategoryId!
        : matchedCat?.id || fallbackCat?.id || 'cat-1';
      const resolvedCategorySlug = isPreservingLegacyCat
        ? productModal.originalCategorySlug || slugify(productModal.originalCategoryName || 'uniforms')
        : matchedCat?.slug || fallbackCat?.slug || 'formal-uniforms';
      const resolvedCategoryName = isPreservingLegacyCat
        ? productModal.originalCategoryName || 'Archived Category'
        : matchedCat?.name || fallbackCat?.name || 'Formal Uniforms';

      const sourcePhotos = photosOverride || productModal.photos;
      const validPhotos = sourcePhotos.filter(
        (p) => typeof p.url === 'string' && /^https?:\/\//i.test(p.url.trim())
      );
      const nextImages = validPhotos.map((p) => p.url.trim());
      const nextPublicIds = validPhotos.map((p) => p.publicId);
      const nextAngles = validPhotos.map((p) => p.angle);
      const nextStudio = normalizeProductImageStudio(
        {
          images: nextImages,
          imagePublicIds: nextPublicIds,
          imageAngles: nextAngles,
        },
        studioOverride || productModal.imageStudio
      );

      await saveProductToFirestore(
        {
          productId: productModal.productId,
          name: productModal.name,
          slug: productModal.slug || slugify(productModal.name),
          sku: productModal.sku,
          description: productModal.description,
          categoryId: resolvedCategoryId,
          categorySlug: resolvedCategorySlug,
          categoryName: resolvedCategoryName,
          price: Number(productModal.price) || 0,
          salePrice: productModal.salePrice ? Number(productModal.salePrice) : null,
          moq: Number(productModal.moq) || 25,
          images: nextImages,
          imagePublicIds: nextPublicIds,
          imageAngles: nextAngles,
          imageStudio: nextStudio,
          sizes: productModal.sizes,
          colours: productModal.colours,
          fabric: productModal.fabric,
          gsm: productModal.gsm,
          fit: productModal.fit,
          features: productModal.featuresText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          careInstructions: productModal.careText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          silhouette: productModal.silhouette,
          stock: Number(productModal.stock) || 0,
          featured: productModal.featured,
          published: finalPublished,
          tag: productModal.tag || undefined,
        },
        productModal.isNew
      );
      setGalleryDirty(false);
      setProductModal(null);
      notify(
        publishOverride === false
          ? 'Product saved as Draft (hidden from public storefront).'
          : productModal.isNew
            ? 'Product and photographs saved to Firestore.'
            : 'Product, image order, and angle labels saved to Firestore.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save product.';
      setProductUploadStatus({ type: 'error', message: `Save failed: ${msg}` });
      notify(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistProductModal();
  };

  const handleDeleteProduct = async (prod: Product) => {
    setBusyAction(`delete-product-${prod.id}`);
    try {
      const publicIds = (prod.imagePublicIds || []).filter(Boolean);
      for (const pid of publicIds) {
        try {
          await deleteImageFromCloudinary(pid);
        } catch {
          // Continue deleting remaining assets & product document
        }
      }
      await deleteProductFromFirestore(prod.id);
      notify(`Deleted ${prod.name} and cleaned up Cloudinary assets.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSeedDatabase = async () => {
    setBusyAction('seed-db');
    try {
      await seedInitialCatalogToFirestore();
      notify('Seeded 7 categories, 14 uniform products, 3 banners, and site content to Firestore.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryModal || !categoryModal.name.trim()) return;
    const cleanSlug = normalizeSlug(categoryModal.slug || categoryModal.name, 128);
    const dupErr = findDuplicateCategory(categories, {
      id: categoryModal.id,
      name: categoryModal.name,
      slug: cleanSlug,
    });
    if (dupErr) {
      setCategoryModalError(dupErr);
      return;
    }
    setCategoryModalError(null);
    setBusyAction('save-category');
    try {
      const savedId = await saveCategoryToFirestore(
        {
          id: categoryModal.id,
          name: categoryModal.name.trim(),
          slug: cleanSlug,
          shortDesc: categoryModal.shortDesc,
          fabricFocus: categoryModal.fabricFocus,
          moqNote: categoryModal.moqNote,
          silhouette: categoryModal.silhouette,
          swatchHex: categoryModal.swatchHex,
          imageUrl: categoryModal.imageUrl || undefined,
          imagePublicId: categoryModal.imagePublicId || undefined,
          active: categoryModal.active,
          visible: categoryModal.active ? categoryModal.visible : false,
          isDefault: categoryModal.isDefault,
          sortOrder: categoryModal.sortOrder,
        },
        categoryModal.isNew
      );
      if (categoryModal.isDefault) {
        const nextList = categoryModal.isNew
          ? [
              ...categories,
              {
                id: savedId,
                slug: cleanSlug,
                name: categoryModal.name.trim(),
                shortDesc: categoryModal.shortDesc,
                fabricFocus: categoryModal.fabricFocus,
                moqNote: categoryModal.moqNote,
                silhouette: categoryModal.silhouette,
                swatchHex: categoryModal.swatchHex,
                active: categoryModal.active,
                visible: categoryModal.active ? categoryModal.visible : false,
                isDefault: true,
                sortOrder: categoryModal.sortOrder,
              },
            ]
          : categories;
        await setDefaultCategoryInFirestore(savedId, nextList);
      }
      setCategoryModal(null);
      notify(categoryModal.isNew ? 'Category added to Firestore.' : 'Category updated.');
    } catch (err) {
      setCategoryModalError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    setBusyAction(`delete-category-${cat.id}`);
    try {
      if (cat.imagePublicId) {
        try {
          await deleteImageFromCloudinary(cat.imagePublicId);
        } catch {
          // Proceed with Firestore delete
        }
      }
      await deleteCategoryFromFirestore(cat.id);
      setConfirmDeleteCategory(null);
      notify(`Deleted category "${cat.name}". Existing product records were preserved.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete category.');
    } finally {
      setBusyAction(null);
    }
  };

  const productCategoryOptions = useMemo<SearchableOption[]>(() => {
    const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
    const activeOnly = sorted.filter((c) => c.active !== false);
    const opts: SearchableOption[] = activeOnly.map((c) => ({
      value: c.id,
      label: c.name,
      sublabel: `/${c.slug}`,
      badge: c.isDefault ? 'Default' : !c.visible ? 'Hidden' : undefined,
      thumbnail: (
        <GarmentVisual
          silhouette={c.silhouette}
          colorHex={c.swatchHex}
          imageUrl={c.imageUrl}
          alt={c.name}
        />
      ),
    }));

    if (productModal && !productModal.isNew && productModal.categoryId) {
      const alreadyIncluded = opts.some((o) => o.value === productModal.categoryId);
      if (!alreadyIncluded) {
        const inactiveMatch = sorted.find((c) => c.id === productModal.categoryId);
        if (inactiveMatch) {
          opts.unshift({
            value: inactiveMatch.id,
            label: inactiveMatch.name,
            sublabel: `/${inactiveMatch.slug}`,
            badge: 'Inactive · Current',
            isLegacy: true,
            thumbnail: (
              <GarmentVisual
                silhouette={inactiveMatch.silhouette}
                colorHex={inactiveMatch.swatchHex}
                imageUrl={inactiveMatch.imageUrl}
                alt={inactiveMatch.name}
              />
            ),
          });
        } else {
          opts.unshift({
            value: productModal.categoryId,
            label: productModal.originalCategoryName || 'Archived Category',
            sublabel: productModal.originalCategorySlug
              ? `/${productModal.originalCategorySlug}`
              : productModal.categoryId,
            badge: 'Archived · Current',
            isLegacy: true,
          });
        }
      }
    }
    return opts;
  }, [categories, productModal]);

  const productSilhouetteOptions = useMemo<SearchableOption[]>(() => {
    const sorted = [...silhouettes].sort((a, b) => a.sortOrder - b.sortOrder);
    const activeOnly = sorted.filter((s) => s.active);
    const opts: SearchableOption[] = activeOnly.map((s) => ({
      value: s.slug,
      label: s.name,
      sublabel: s.slug,
      badge: s.isDefault ? 'Default' : undefined,
      thumbnail: (
        <GarmentVisual
          silhouette={s.slug}
          silhouettePreviewUrl={s.previewImageUrl}
          alt={s.name}
        />
      ),
    }));

    if (productModal && productModal.silhouette) {
      const alreadyIncluded = opts.some((o) => o.value === productModal.silhouette);
      if (!alreadyIncluded) {
        const inactiveMatch = sorted.find((s) => s.slug === productModal.silhouette);
        opts.unshift({
          value: productModal.silhouette,
          label: inactiveMatch
            ? inactiveMatch.name
            : formatSilhouetteLabel(productModal.silhouette, silhouettes),
          sublabel: productModal.silhouette,
          badge: inactiveMatch ? 'Disabled · Current' : 'Legacy · Current',
          isLegacy: true,
          thumbnail: (
            <GarmentVisual
              silhouette={productModal.silhouette}
              silhouettePreviewUrl={inactiveMatch?.previewImageUrl}
              alt={inactiveMatch?.name || productModal.silhouette}
            />
          ),
        });
      }
    }
    return opts;
  }, [silhouettes, productModal]);

  const categoryModalSilhouetteOptions = useMemo<SearchableOption[]>(() => {
    const sorted = [...silhouettes].sort((a, b) => a.sortOrder - b.sortOrder);
    const activeOnly = sorted.filter((s) => s.active);
    const opts: SearchableOption[] = activeOnly.map((s) => ({
      value: s.slug,
      label: s.name,
      sublabel: s.slug,
      badge: s.isDefault ? 'Default' : undefined,
      thumbnail: (
        <GarmentVisual
          silhouette={s.slug}
          silhouettePreviewUrl={s.previewImageUrl}
          alt={s.name}
        />
      ),
    }));
    if (categoryModal && categoryModal.silhouette && !opts.some((o) => o.value === categoryModal.silhouette)) {
      const match = sorted.find((s) => s.slug === categoryModal.silhouette);
      opts.unshift({
        value: categoryModal.silhouette,
        label: match ? match.name : formatSilhouetteLabel(categoryModal.silhouette, silhouettes),
        sublabel: categoryModal.silhouette,
        badge: match ? 'Disabled · Current' : 'Legacy · Current',
        isLegacy: true,
        thumbnail: (
          <GarmentVisual
            silhouette={categoryModal.silhouette}
            silhouettePreviewUrl={match?.previewImageUrl}
            alt={match?.name || categoryModal.silhouette}
          />
        ),
      });
    }
    return opts;
  }, [silhouettes, categoryModal]);

  const filteredCategoriesTab = useMemo(() => {
    const q = categoryTabSearch.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.shortDesc || '').toLowerCase().includes(q)
    );
  }, [categories, categoryTabSearch]);

  const handleSaveBanner = async (payload: BannerSavePayload, isNew: boolean) => {
    setBusyAction('save-banner');
    try {
      await saveBannerToFirestore(payload, isNew);
      setBannerModal(null);
      notify(
        !payload.active
          ? isNew
            ? 'Homepage banner saved as draft (hidden).'
            : 'Homepage banner saved as draft.'
          : isNew
            ? 'Homepage banner published live.'
            : 'Homepage banner updated.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save banner.';
      notify(msg);
      throw err;
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveCarouselSettings = async () => {
    setSavingCarousel(true);
    try {
      await saveBannerCarouselSettingsToFirestore(carouselDraft);
      notify('Homepage carousel playback settings saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save carousel settings.');
    } finally {
      setSavingCarousel(false);
    }
  };

  const handleQuickResizeBanner = async (
    ban: HeroBanner,
    target: 'desktop' | 'mobile',
    delta: number
  ) => {
    const resolved = resolveBannerConfig(ban);
    const nextDesktop =
      target === 'desktop'
        ? Math.max(240, Math.min(950, resolved.layout.desktopHeight + delta))
        : resolved.layout.desktopHeight;
    const baseMobile = resolved.responsive.mobile.customized
      ? resolved.responsive.mobile.height
      : resolved.layout.mobileHeight;
    const nextMobile =
      target === 'mobile'
        ? Math.max(200, Math.min(850, baseMobile + delta))
        : resolved.layout.mobileHeight;

    const updatedConfig = {
      ...resolved,
      layout: {
        ...resolved.layout,
        desktopHeight: nextDesktop,
        mobileHeight: nextMobile,
      },
      responsive: {
        ...resolved.responsive,
        mobile:
          target === 'mobile'
            ? { ...resolved.responsive.mobile, customized: true, height: nextMobile }
            : resolved.responsive.mobile,
      },
    };

    try {
      await saveBannerToFirestore({ ...ban, bannerConfig: updatedConfig }, false);
      notify(
        `${target === 'desktop' ? 'Desktop' : 'Mobile'} banner height updated to ${
          target === 'desktop' ? nextDesktop : nextMobile
        }px.`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to resize banner.');
    }
  };

  const handleDuplicateBanner = async (ban: HeroBanner) => {
    setBusyAction(`dup-banner-${ban.id}`);
    try {
      const resolved = resolveBannerConfig(ban);
      await saveBannerToFirestore(
        {
          ...ban,
          id: undefined,
          headline: `${getBannerDisplayTitle(ban)} (Copy)`,
          active: false,
          sortOrder: banners.length + 1,
          bannerConfig: {
            ...resolved,
            texts: {
              ...resolved.texts,
              headline: {
                ...resolved.texts.headline,
                text: `${resolved.texts.headline.text || getBannerDisplayTitle(ban)} (Copy)`,
              },
            },
          },
        },
        true
      );
      notify(`Duplicated "${getBannerDisplayTitle(ban)}" as Draft.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to duplicate banner.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenNewBannerForPage = (defaultPage?: PageDesignKey) => {
    if (!defaultPage || defaultPage === 'home') {
      setBannerModal({ isNew: true, banner: null });
      return;
    }
    const baseCfg = createDefaultBannerConfig('dark', 'full-hero');
    const starter: HeroBanner = {
      id: '',
      kicker: baseCfg.texts.kicker.text,
      headline: baseCfg.texts.headline.text,
      subheadline: baseCfg.texts.description.text,
      primaryCtaLabel: baseCfg.buttons[0]?.label || 'Explore Collection',
      primaryCtaRoute: 'products',
      secondaryCtaLabel: '',
      secondaryCtaRoute: 'bulk-orders',
      theme: 'dark',
      active: true,
      sortOrder: banners.length + 1,
      bannerConfig: {
        ...baseCfg,
        pageTargets: [defaultPage],
      },
    };
    setBannerModal({ isNew: true, banner: starter });
  };

  const handleOpenBannerWithTemplate = (template: BannerTemplateItem) => {
    const cfg = JSON.parse(JSON.stringify(template.bannerConfig));
    const starter: HeroBanner = {
      id: '',
      kicker: cfg.texts?.kicker?.text || '',
      headline: cfg.texts?.headline?.text || template.name,
      subheadline: cfg.texts?.description?.text || '',
      primaryCtaLabel: cfg.buttons?.[0]?.label || 'Explore Collection',
      primaryCtaRoute: 'products',
      secondaryCtaLabel: cfg.buttons?.[1]?.label || '',
      secondaryCtaRoute: 'bulk-orders',
      theme: template.theme,
      imageUrl: template.defaultImageUrl || undefined,
      active: false,
      sortOrder: banners.length + 1,
      bannerConfig: cfg,
    };
    setBannerModal({ isNew: true, banner: starter });
  };

  const handleSaveBannerTemplate = async (tpl: BannerTemplateItem) => {
    const current = normalizeHomepageLayoutConfig(brandSettings.homepageLayout);
    const nextTemplates = [
      ...(current.bannerTemplates || []).filter((t) => t.id !== tpl.id),
      tpl,
    ].slice(0, 30);
    await saveHomepageLayoutConfigToFirestore({
      ...current,
      bannerTemplates: nextTemplates,
      draftState: current.draftState
        ? { ...current.draftState, bannerTemplates: nextTemplates }
        : current.draftState,
    });
  };

  const handleDeleteBanner = async (ban: HeroBanner) => {
    setBusyAction(`delete-banner-${ban.id}`);
    try {
      const publicIds = [ban.imagePublicId, ban.mobileImagePublicId].filter(
        (id): id is string => Boolean(id && id.trim())
      );
      for (const pubId of publicIds) {
        try {
          await deleteImageFromCloudinary(pubId);
        } catch {
          // Proceed with Firestore delete
        }
      }
      await deleteBannerFromFirestore(ban.id);
      notify('Banner deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete banner.');
    } finally {
      setBusyAction(null);
    }
  };

  const currentTabMeta =
    SIDEBAR_ITEMS.find((s) => s.id === activeTab) || SIDEBAR_ITEMS[0];
  const currentTabLabel = currentTabMeta.label;
  const currentTabGroup = currentTabMeta.group;

  const quickJumpResults = useMemo(() => {
    const q = quickJumpQuery.trim().toLowerCase();
    if (!q) return SIDEBAR_ITEMS;
    return SIDEBAR_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords && item.keywords.toLowerCase().includes(q))
    );
  }, [quickJumpQuery]);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F5F5F5] text-black flex">
      {/* Collapsible Monochrome Admin Studio Sidebar (Desktop) */}
      <aside
        className={`hidden lg:flex ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        } bg-[#0A0A0A] text-white flex-col justify-between shrink-0 border-r border-white/10 transition-[width] duration-200 sticky top-0 h-screen`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand & Collapse Header */}
          <div
            className={`h-16 ${
              sidebarCollapsed ? 'px-3 justify-center' : 'px-5 justify-between'
            } flex items-center border-b border-white/10 shrink-0 gap-2`}
          >
            {!sidebarCollapsed && (
              <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="sm" />
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="w-8 h-8 inline-flex items-center justify-center text-neutral-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Grouped Scrollable Navigation */}
          <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5 cs-scrollbar-hide">
            {SIDEBAR_GROUPS.map((group) => {
              const items = SIDEBAR_ITEMS.filter((i) => i.group === group);
              return (
                <div key={group}>
                  {!sidebarCollapsed && (
                    <p className="px-3 mb-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                      {group}
                    </p>
                  )}
                  <nav className="space-y-0.5" aria-label={group}>
                    {items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      const badgeCount =
                        item.id === 'enquiries'
                          ? newEnquiriesCount
                          : item.id === 'orders'
                            ? pendingOrdersCount
                            : 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => requestTabChange(item.id)}
                          title={sidebarCollapsed ? `${item.label} (${item.group})` : undefined}
                          className={`relative w-full flex items-center ${
                            sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
                          } py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-black'
                              : 'text-neutral-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon className="w-4 h-4 stroke-[1.75] shrink-0" />
                            {!sidebarCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {!sidebarCollapsed && badgeCount > 0 && (
                            <span
                              className={`font-mono text-[10px] tabular-nums shrink-0 ${
                                active ? 'text-black font-semibold' : 'text-white'
                              }`}
                            >
                              {badgeCount}
                            </span>
                          )}
                          {sidebarCollapsed && badgeCount > 0 && (
                            <span className="absolute top-1.5 right-2 w-1.5 h-1.5 bg-white rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          {!sidebarCollapsed && (
            <div className="px-2 pb-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                Verified Admin
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-300 truncate">{adminEmail}</p>
            </div>
          )}
          <button
            type="button"
            onClick={onExitAdmin}
            title={sidebarCollapsed ? 'View Storefront' : undefined}
            className={`w-full py-2.5 ${
              sidebarCollapsed ? 'px-0' : 'px-3'
            } border border-white/20 text-xs font-medium text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer`}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>View Storefront</span>}
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            title={sidebarCollapsed ? 'Logout' : undefined}
            className={`w-full py-2.5 ${
              sidebarCollapsed ? 'px-0' : 'px-3'
            } bg-white/10 text-xs font-medium text-neutral-200 hover:bg-white hover:text-black transition-colors inline-flex items-center justify-center gap-2 cursor-pointer`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {sidebarOpenMobile && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setSidebarOpenMobile(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0A0A0A] text-white h-full flex flex-col justify-between overflow-hidden shadow-2xl">
            <div className="px-5 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
              <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="sm" />
              <button
                type="button"
                onClick={() => setSidebarOpenMobile(false)}
                aria-label="Close admin menu"
                className="w-9 h-9 inline-flex items-center justify-center text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
              {SIDEBAR_GROUPS.map((group) => {
                const items = SIDEBAR_ITEMS.filter((i) => i.group === group);
                return (
                  <div key={group}>
                    <p className="px-3 mb-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                      {group}
                    </p>
                    <nav className="space-y-0.5">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const active = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => requestTabChange(item.id)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium cursor-pointer ${
                              active
                                ? 'bg-white text-black'
                                : 'text-neutral-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <span className="flex items-center gap-3">
                              <Icon className="w-4 h-4" />
                              <span>{item.label}</span>
                            </span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-white/10 space-y-2 shrink-0">
              <p className="text-[11px] text-neutral-400 truncate pb-1">{adminEmail}</p>
              <button
                type="button"
                onClick={onExitAdmin}
                className="w-full py-2.5 border border-white/25 text-xs text-white cursor-pointer"
              >
                View Storefront
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-full py-2.5 bg-white text-black text-xs font-semibold cursor-pointer"
              >
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E5E5] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          {/* Left: Mobile Drawer Trigger + Breadcrumb & Title */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 shrink-0 inline-flex items-center justify-center border border-[#E5E5E5] hover:border-black cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-400">
                <span>Admin Studio</span>
                <span aria-hidden="true">/</span>
                <span>{currentTabGroup}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-display text-sm sm:text-base font-semibold text-black truncate">
                  {currentTabLabel}
                </span>
                {studioDirty && (
                  <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-800 whitespace-nowrap">
                    Unsaved
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Quick Search + Contextual Primary Action + Storefront + Admin Profile Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuickJumpQuery('');
                setQuickJumpOpen(true);
              }}
              aria-label="Quick jump search"
              className="hidden md:inline-flex items-center gap-2 px-3 py-2 border border-[#E0E0E0] hover:border-black bg-[#FAFAFA] text-xs text-neutral-500 hover:text-black transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Jump to section...</span>
              <kbd className="ml-1 px-1.5 py-0.5 text-[10px] font-mono bg-white border border-[#DCDCDC] text-neutral-500">
                Ctrl K
              </kbd>
            </button>

            {activeTab === 'products' && (
              <>
                <button
                  type="button"
                  onClick={() => setSilhouetteManagerOpen(true)}
                  className="px-2.5 sm:px-3.5 py-2 border border-[#D4D4D4] bg-white text-black text-[11px] sm:text-xs font-medium hover:border-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Silhouettes</span>
                </button>
                <button
                  type="button"
                  onClick={openAddProductModal}
                  className="px-2.5 sm:px-4 py-2 bg-black text-white text-[11px] sm:text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
              </>
            )}
            {activeTab === 'categories' && (
              <button
                type="button"
                onClick={() => {
                  const defaultSil = getDefaultSilhouette(silhouettes);
                  setCategoryModalError(null);
                  setCategoryModal({
                    isNew: true,
                    name: '',
                    slug: '',
                    shortDesc: '',
                    fabricFocus: '',
                    moqNote: 'Single sets & bulk from 25 units',
                    silhouette: defaultSil?.slug || 'formal-blazer',
                    swatchHex: '#141414',
                    imageUrl: '',
                    imagePublicId: '',
                    active: true,
                    visible: true,
                    isDefault: categories.length === 0,
                    sortOrder:
                      categories.length > 0
                        ? Math.max(...categories.map((c) => c.sortOrder || 0)) + 1
                        : 1,
                  });
                }}
                className="px-2.5 sm:px-4 py-2 bg-black text-white text-[11px] sm:text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Category</span>
              </button>
            )}
            {activeTab === 'banners' && (
              <button
                type="button"
                onClick={() =>
                  setBannerModal({
                    isNew: true,
                    banner: null,
                  })
                }
                className="px-2.5 sm:px-4 py-2 bg-black text-white text-[11px] sm:text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Banner</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExitAdmin}
              className="px-2.5 sm:px-3.5 py-2 border border-black/20 text-[11px] sm:text-xs font-medium text-black hover:border-black whitespace-nowrap cursor-pointer"
            >
              <span className="hidden sm:inline">View </span>Storefront
            </button>

            {/* Admin Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-label="Admin profile menu"
                aria-expanded={profileMenuOpen}
                className="h-9 px-2.5 border border-[#E0E0E0] hover:border-black bg-white inline-flex items-center gap-1.5 text-xs font-medium text-black cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <ChevronDown className="w-3 h-3 text-neutral-500" />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-60 bg-white border border-black/15 shadow-xl z-50 py-1.5">
                    <div className="px-3.5 py-2 border-b border-[#EFEFEF]">
                      <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-400">
                        Signed In Admin
                      </p>
                      <p className="text-xs font-medium text-black truncate mt-0.5">
                        {adminEmail}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        requestTabChange('theme-studio');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-neutral-700 hover:bg-[#F5F5F5] hover:text-black flex items-center gap-2 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Theme &amp; Animation Studio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        requestTabChange('settings');
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-neutral-700 hover:bg-[#F5F5F5] hover:text-black flex items-center gap-2 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Admin Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onExitAdmin();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs text-neutral-700 hover:bg-[#F5F5F5] hover:text-black flex items-center gap-2 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Live Storefront</span>
                    </button>
                    <div className="border-t border-[#EFEFEF] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void onLogout();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Quick Jump Command Modal (Ctrl+K) */}
        {quickJumpOpen && (
          <div
            className="fixed inset-0 z-[75] bg-black/50 flex items-start justify-center pt-20 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation search"
            onClick={() => setQuickJumpOpen(false)}
          >
            <div
              className="bg-white max-w-lg w-full border border-black/20 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-[#EFEFEF] flex items-center gap-2.5">
                <Search className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={quickJumpQuery}
                  onChange={(e) => setQuickJumpQuery(e.target.value)}
                  placeholder="Jump to Products, Theme Studio, Featured Products, Homepage Layout..."
                  className="w-full text-sm text-black placeholder:text-neutral-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuickJumpOpen(false)}
                  className="p-1 text-neutral-400 hover:text-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F4F4F4]">
                {quickJumpResults.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setQuickJumpOpen(false);
                        requestTabChange(item.id);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAFA] cursor-pointer"
                    >
                      <span className="flex items-center gap-3 text-xs font-medium text-black">
                        <Icon className="w-4 h-4 text-neutral-500" />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[10px] font-mono uppercase text-neutral-400">
                        {item.group}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Unsaved Studio Changes Guard Modal */}
        {pendingTabSwitch && (
          <div
            className="fixed inset-0 z-[75] bg-black/60 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white max-w-md w-full border border-black/20 p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-3">
                <h3 className="font-display text-base font-semibold text-black">
                  Leave With Unsaved Changes?
                </h3>
                <button
                  type="button"
                  onClick={() => setPendingTabSwitch(null)}
                  className="p-1 text-neutral-500 hover:text-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">
                You have unsaved changes in <strong>{currentTabLabel}</strong>. Leaving this
                section will discard unpublished edits.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingTabSwitch(null)}
                  className="px-4 py-2 border border-[#D4D4D4] text-xs font-medium text-black cursor-pointer"
                >
                  Stay &amp; Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingTabSwitch;
                    setPendingTabSwitch(null);
                    setStudioDirty(false);
                    setActiveTab(target);
                  }}
                  className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                >
                  Discard &amp; Switch
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Live Action Feedback Toast (always visible above modals) */}
        {statusToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-5 sm:right-5 z-[70] sm:max-w-md bg-black text-white px-4 sm:px-5 py-3 text-xs flex items-start justify-between gap-3 shadow-2xl border border-white/15"
          >
            <span className="flex items-start gap-2 leading-relaxed">
              <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>{statusToast}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusToast(null)}
              aria-label="Dismiss notification"
              className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full min-w-0 mx-auto">
          {/* 1. DASHBOARD OVERVIEW (Real Firestore Statistics) */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="font-display text-xl sm:text-2xl font-semibold text-black">
                    CHOUDHARY &amp; SONS — Admin Dashboard
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500 break-words">
                    Your Trusted Uniform Manufacturer · Live metrics synced directly from Cloud Firestore ({firebaseProjectInfo.projectId}).
                  </p>
                </div>

                {products.length === 0 && (
                  <button
                    type="button"
                    disabled={busyAction === 'seed-db'}
                    onClick={() => void handleSeedDatabase()}
                    className="w-full sm:w-auto px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-normal sm:whitespace-nowrap text-left sm:text-center"
                  >
                    <Database className="w-4 h-4 shrink-0" />
                    <span>
                      {busyAction === 'seed-db'
                        ? 'Seeding Firestore...'
                        : 'Initialize Firestore Catalog (7 Categories & 14 Products)'}
                    </span>
                  </button>
                )}
              </div>

              {/* Live Firestore KPIs (100% real database counts, zero fabricated figures) */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {[
                  {
                    label: 'Total Products',
                    value: String(products.length),
                    meta: `${categories.filter((c) => c.visible).length} active categories`,
                    tab: 'products' as AdminTab,
                  },
                  {
                    label: 'Published Live',
                    value: String(publishedProductsCount),
                    meta: 'Visible on storefront',
                    tab: 'products' as AdminTab,
                  },
                  {
                    label: 'Draft Products',
                    value: String(draftProductsCount),
                    meta: 'Hidden from public',
                    tab: 'products' as AdminTab,
                  },
                  {
                    label: 'New Enquiries',
                    value: String(newEnquiriesCount),
                    meta: `${enquiries.length} total enquiries`,
                    tab: 'enquiries' as AdminTab,
                  },
                  {
                    label: 'Pending Quotes',
                    value: String(pendingQuotationsCount),
                    meta: `${quotations.length} total quotations`,
                    tab: 'quotations' as AdminTab,
                  },
                  {
                    label: 'Total Orders',
                    value: String(orders.length),
                    meta: `Paid: ${formatINR(verifiedPaidSales, brandSettings.currencySymbol)} · ${customers.length} clients (${subscribedCustomersCount} opted-in)`,
                    tab: 'orders' as AdminTab,
                  },
                ].map((kpi) => (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={() => setActiveTab(kpi.tab)}
                    className="bg-white border border-[#E5E5E5] hover:border-black transition-colors p-5 text-left cursor-pointer group"
                  >
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 group-hover:text-black">
                      {kpi.label}
                    </p>
                    <p className="mt-2.5 font-display text-2xl sm:text-3xl font-semibold text-black font-mono tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1.5 text-[11px] text-neutral-500 truncate">{kpi.meta}</p>
                  </button>
                ))}
              </div>

              {/* Quick Storefront Access Studio Strip */}
              <div className="bg-white border border-[#E5E5E5] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                      Direct Storefront Access
                    </p>
                    <h2 className="text-sm font-semibold text-black">
                      Manage Every Homepage Section, Banner Size, Category &amp; Footer
                    </h2>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {(
                    [
                      { tab: 'homepage-layout' as AdminTab, label: 'Homepage Layout', sub: 'Promo Banners & Cards' },
                      { tab: 'banners' as AdminTab, label: 'Hero Banners', sub: 'Sizes & Slides' },
                      { tab: 'categories' as AdminTab, label: 'Categories', sub: 'Images & Order' },
                      { tab: 'featured-products' as AdminTab, label: 'Featured & Tabs', sub: 'Filters & Cards' },
                      { tab: 'theme-studio' as AdminTab, label: 'Theme & Motion', sub: 'Colors & Fonts' },
                      { tab: 'content' as AdminTab, label: 'Footer & Copy', sub: 'Contact & Policies' },
                    ]
                  ).map((item) => (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => requestTabChange(item.tab)}
                      className="p-3 border border-[#E5E5E5] hover:border-black bg-[#FAFAFA] hover:bg-white text-left transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-black">{item.label}</p>
                      <p className="text-[10px] text-neutral-500 mt-0.5 truncate">{item.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-[#E5E5E5]">
                  <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-black">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs text-neutral-500 hover:text-black cursor-pointer"
                    >
                      View all &rarr;
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500">
                      No orders recorded in Firestore yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="border-b border-[#EFEFEF] text-neutral-500 font-mono uppercase">
                            <th className="py-3 px-5">Order ID</th>
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F2F2F2]">
                          {orders.slice(0, 5).map((ord) => (
                            <tr key={ord.id} className="hover:bg-[#FAFAFA]">
                              <td className="py-3 px-5 font-mono text-black">{ord.orderId}</td>
                              <td className="py-3 px-4">
                                <p className="font-medium text-black">{ord.customerName}</p>
                                <p className="text-[11px] text-neutral-500">{ord.organization}</p>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums">
                                {formatINR(ord.totalAmount, brandSettings.currencySymbol)}
                              </td>
                              <td className="py-3 px-5 text-right font-medium text-neutral-700">
                                {ord.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E5E5E5]">
                  <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-black">Latest Bulk Enquiries</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('enquiries')}
                      className="text-xs text-neutral-500 hover:text-black cursor-pointer"
                    >
                      Manage &rarr;
                    </button>
                  </div>
                  {enquiries.length === 0 ? (
                    <div className="p-8 text-center text-xs text-neutral-500">
                      No bulk enquiries submitted to Firestore yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F2F2F2]">
                      {enquiries.slice(0, 5).map((enq) => (
                        <button
                          key={enq.id}
                          type="button"
                          onClick={() => {
                            setSelectedEnquiry(enq);
                            setActiveTab('enquiries');
                          }}
                          className="w-full p-4 text-left hover:bg-[#FAFAFA] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                            <span>
                              {enq.id} · {enq.source}
                            </span>
                            <span className="text-black font-medium">{enq.status}</span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-black">{enq.companyName}</p>
                          <p className="text-xs text-neutral-500 truncate">
                            {enq.productRequirement} · {enq.quantity}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS MANAGEMENT */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-black">
                    Products Management
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500">
                    Published products appear immediately on the public storefront. Draft products stay visible only here.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {products.length === 0 && (
                    <button
                      type="button"
                      onClick={() => void handleSeedDatabase()}
                      className="px-3.5 py-2 border border-black text-xs font-medium hover:bg-black hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      Seed 14 Sample Products
                    </button>
                  )}
                  <div className="flex items-center border border-[#DCDCDC] bg-white p-0.5">
                    {(['All', 'Published', 'Draft'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setProductStatusFilter(st)}
                        className={`px-2.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] cursor-pointer ${
                          productStatusFilter === st
                            ? 'bg-black text-white'
                            : 'text-neutral-600 hover:text-black'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <select
                    value={productCategoryFilter}
                    onChange={(e) => setProductCategoryFilter(e.target.value)}
                    aria-label="Filter products by category"
                    className="px-3 py-2 bg-white text-xs border border-[#DCDCDC] focus:border-black focus:outline-none cursor-pointer"
                  >
                    <option value="All">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <div className="relative w-full sm:w-56">
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search SKU, name, category..."
                      className="w-full pl-9 pr-3 py-2 bg-white text-xs border border-[#DCDCDC] focus:border-black focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
                {filteredProducts.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <p className="text-sm font-medium text-black">No products in Firestore yet</p>
                    <p className="text-xs text-neutral-500">
                      Create your first uniform SKU or initialize the default CHOUDHARY &amp; SONS catalog.
                    </p>
                    <div className="flex justify-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={openAddProductModal}
                        className="px-4 py-2 bg-black text-white text-xs font-medium cursor-pointer"
                      >
                        Add Product
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSeedDatabase()}
                        className="px-4 py-2 border border-black text-xs font-medium cursor-pointer"
                      >
                        Seed Initial Catalog
                      </button>
                    </div>
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-neutral-500 font-mono uppercase">
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4 text-right">Price</th>
                        <th className="py-3 px-4 text-right">Stock</th>
                        <th className="py-3 px-4 text-center">Featured</th>
                        <th className="py-3 px-4 text-center">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {filteredProducts.map((prod) => (
                        <tr key={prod.id} className="hover:bg-[#FAFAFA]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-12 bg-[#F8F8F8] border border-[#EAEAEA] shrink-0">
                                <GarmentVisual
                                  silhouette={prod.silhouette}
                                  colorHex={prod.colors[0]?.hex}
                                  imageUrl={prod.images?.[0] || prod.imageUrl}
                                  alt={prod.name}
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-black truncate max-w-[210px]">
                                  {prod.name}
                                </p>
                                <p className="text-[11px] text-neutral-500">
                                  {prod.gsm} · {prod.images?.length || 0} photos
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-neutral-600 whitespace-nowrap">
                            {prod.sku}
                          </td>
                          <td className="py-3 px-4 text-neutral-700 whitespace-nowrap">
                            {prod.categoryName}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            <span className="text-black font-medium">
                              {formatINR(prod.price, brandSettings.currencySymbol)}
                            </span>
                            {prod.compareAtPrice && (
                              <span className="block text-[10px] text-neutral-400 line-through">
                                {formatINR(prod.compareAtPrice, brandSettings.currencySymbol)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                            {prod.stock}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                void saveProductToFirestore(
                                  {
                                    ...prod,
                                    price: prod.compareAtPrice ?? prod.price,
                                    salePrice: prod.salePrice ?? null,
                                    featured: !prod.featured,
                                  },
                                  false
                                ).then(() => notify('Featured flag updated.'))
                              }
                              className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer ${
                                prod.featured
                                  ? 'bg-black text-white border-black'
                                  : 'bg-white text-neutral-500 border-[#DCDCDC]'
                              }`}
                            >
                              {prod.featured ? 'Featured' : 'Standard'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                void saveProductToFirestore(
                                  {
                                    ...prod,
                                    price: prod.compareAtPrice ?? prod.price,
                                    salePrice: prod.salePrice ?? null,
                                    published: !prod.published,
                                  },
                                  false
                                ).then(() =>
                                  notify(
                                    !prod.published
                                      ? 'Product published to live catalog.'
                                      : 'Product moved to draft (hidden from public).'
                                  )
                                )
                              }
                              className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer ${
                                prod.published
                                  ? 'bg-black text-white border-black'
                                  : 'bg-[#F5F5F5] text-neutral-600 border-[#DCDCDC]'
                              }`}
                            >
                              {prod.published ? 'Published' : 'Draft'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setImageStudioModal({
                                  source: 'direct-product',
                                  product: prod,
                                  initialPhotoIndex: 0,
                                  initialTab: 'editor',
                                })
                              }
                              aria-label={`Open Image Studio for ${prod.name}`}
                              title="Product Image Studio (Crop, Focal & Display)"
                              className="p-1.5 text-neutral-600 hover:text-black cursor-pointer mr-0.5"
                            >
                              <Crop className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewProduct(prod)}
                              aria-label={`Preview ${prod.name}`}
                              title="Preview Storefront Card"
                              className="p-1.5 text-neutral-500 hover:text-black cursor-pointer mr-0.5"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `dup-${prod.id}`}
                              onClick={() => void handleDuplicateProduct(prod)}
                              aria-label={`Duplicate ${prod.name}`}
                              title="Duplicate as Draft"
                              className="p-1.5 text-neutral-500 hover:text-black cursor-pointer mr-0.5 disabled:opacity-40"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditProductModal(prod)}
                              aria-label={`Edit ${prod.name}`}
                              title="Edit Product"
                              className="p-1.5 text-neutral-600 hover:text-black cursor-pointer mr-0.5"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteProduct(prod)}
                              aria-label={`Delete ${prod.name}`}
                              title="Delete Product"
                              className="p-1.5 text-neutral-400 hover:text-black cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* 3. CATEGORIES MANAGEMENT */}
          {activeTab === 'categories' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-black">
                    Categories Management
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500">
                    Add, edit, reorder, set a default category, toggle active product assignment or storefront visibility, and upload original category photography to Cloudinary.
                  </p>
                </div>
                {categories.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={categoryTabSearch}
                      onChange={(e) => setCategoryTabSearch(e.target.value)}
                      placeholder="Search categories..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#DCDCDC] focus:border-black focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {confirmDeleteCategory && (
                <div className="p-4 border border-red-300 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-900">
                        Delete category &ldquo;{confirmDeleteCategory.name}&rdquo;?
                      </p>
                      <p className="text-red-800 mt-0.5">
                        {(() => {
                          const linked = products.filter(
                            (p) =>
                              p.categoryId === confirmDeleteCategory.id ||
                              p.categorySlug === confirmDeleteCategory.slug
                          ).length;
                          return linked > 0
                            ? `${linked} existing product(s) reference this category. Deleting removes it from future assignments while preserving existing products safely.`
                            : 'No existing products use this category. It will be removed from Firestore.';
                        })()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteCategory(null)}
                      className="px-3 py-1.5 bg-white border border-[#D4D4D4] text-black hover:border-black cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busyAction === `delete-category-${confirmDeleteCategory.id}`}
                      onClick={() => void handleDeleteCategory(confirmDeleteCategory)}
                      className="px-3.5 py-1.5 bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      {busyAction === `delete-category-${confirmDeleteCategory.id}`
                        ? 'Deleting...'
                        : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              )}

              {categories.length === 0 ? (
                <div className="bg-white border border-[#E5E5E5] p-12 text-center space-y-3">
                  <p className="text-sm font-medium">No categories stored in Firestore yet.</p>
                  <button
                    type="button"
                    onClick={() => void handleSeedDatabase()}
                    className="px-5 py-2.5 bg-black text-white text-xs font-medium cursor-pointer"
                  >
                    Seed Default 7 Uniform Categories
                  </button>
                </div>
              ) : filteredCategoriesTab.length === 0 ? (
                <div className="bg-white border border-[#E5E5E5] p-10 text-center text-xs text-neutral-500">
                  No categories match &ldquo;{categoryTabSearch}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCategoriesTab.map((cat) => {
                    const idx = categories.findIndex((c) => c.id === cat.id);
                    const count = products.filter(
                      (p) => p.categoryId === cat.id || p.categorySlug === cat.slug
                    ).length;
                    const isActive = cat.active !== false;
                    return (
                      <div
                        key={cat.id}
                        className="bg-white border border-[#E5E5E5] p-5 flex gap-4 justify-between"
                      >
                        <div className="w-20 h-24 bg-[#F8F8F8] border border-[#EAEAEA] shrink-0">
                          <GarmentVisual
                            silhouette={cat.silhouette}
                            colorHex={cat.swatchHex}
                            imageUrl={cat.imageUrl}
                            alt={cat.name}
                          />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h2 className="font-display text-base font-semibold text-black">
                                    {cat.name}
                                  </h2>
                                  {cat.isDefault && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-mono bg-black text-white">
                                      Default
                                    </span>
                                  )}
                                  {!isActive && (
                                    <span className="px-1.5 py-0.5 text-[10px] font-mono border border-amber-300 bg-amber-50 text-amber-800">
                                      Inactive
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] font-mono text-neutral-500">
                                  /{cat.slug} · {count} styles · Order #{cat.sortOrder}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx <= 0}
                                  onClick={() => void handleMoveCategoryOrder(idx, -1)}
                                  aria-label={`Move ${cat.name} up`}
                                  className="p-1 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx < 0 || idx === categories.length - 1}
                                  onClick={() => void handleMoveCategoryOrder(idx, 1)}
                                  aria-label={`Move ${cat.name} down`}
                                  className="p-1 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                {!cat.isDefault && (
                                  <button
                                    type="button"
                                    title="Set as default category"
                                    onClick={() =>
                                      void setDefaultCategoryInFirestore(cat.id, categories).then(
                                        () => notify(`"${cat.name}" set as default category.`)
                                      )
                                    }
                                    className="p-1 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black cursor-pointer"
                                  >
                                    <Star className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextActive = !isActive;
                                    void saveCategoryToFirestore(
                                      {
                                        ...cat,
                                        active: nextActive,
                                        visible: nextActive ? cat.visible : false,
                                      },
                                      false
                                    ).then(() =>
                                      notify(
                                        `"${cat.name}" marked ${nextActive ? 'Active' : 'Inactive'}.`
                                      )
                                    );
                                  }}
                                  className={`px-2 py-1 text-[11px] font-mono border cursor-pointer ${
                                    isActive
                                      ? 'bg-white text-black border-[#DCDCDC] hover:border-black'
                                      : 'bg-amber-50 text-amber-800 border-amber-300'
                                  }`}
                                >
                                  {isActive ? 'Active' : 'Inactive'}
                                </button>
                                <button
                                  type="button"
                                  disabled={!isActive}
                                  onClick={() =>
                                    void saveCategoryToFirestore(
                                      { ...cat, visible: !cat.visible },
                                      false
                                    ).then(() => notify('Storefront visibility updated.'))
                                  }
                                  className={`px-2 py-1 text-[11px] font-mono border disabled:opacity-40 cursor-pointer ${
                                    cat.visible && isActive
                                      ? 'bg-black text-white border-black'
                                      : 'bg-white text-neutral-500 border-[#DCDCDC]'
                                  }`}
                                >
                                  {cat.visible && isActive ? 'Visible' : 'Hidden'}
                                </button>
                              </div>
                            </div>
                            <p className="mt-2 text-xs text-neutral-600 line-clamp-2">
                              {cat.shortDesc}
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between text-xs">
                            <span className="text-[11px] text-neutral-500 truncate">
                              {cat.fabricFocus || formatSilhouetteLabel(cat.silhouette, silhouettes)}
                            </span>
                            <div className="flex items-center gap-3 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setCategoryModalError(null);
                                  setCategoryModal({
                                    isNew: false,
                                    id: cat.id,
                                    name: cat.name,
                                    slug: cat.slug,
                                    shortDesc: cat.shortDesc,
                                    fabricFocus: cat.fabricFocus,
                                    moqNote: cat.moqNote,
                                    silhouette: cat.silhouette,
                                    swatchHex: cat.swatchHex,
                                    imageUrl: cat.imageUrl || '',
                                    imagePublicId: cat.imagePublicId || '',
                                    active: isActive,
                                    visible: cat.visible,
                                    isDefault: Boolean(cat.isDefault),
                                    sortOrder: cat.sortOrder,
                                  });
                                }}
                                className="font-medium text-black hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCategory(cat)}
                                className="text-neutral-400 hover:text-red-600 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. ORDERS MANAGEMENT */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-black">
                    Orders Management
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500">
                    Admin-only order fulfillment and payment verification controls. Customers cannot modify totals or payment statuses.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] overflow-x-auto">
                  {(['All', ...ORDER_STATUSES] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                        orderFilter === st
                          ? 'bg-black text-white'
                          : 'text-neutral-600 hover:text-black'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E5] overflow-x-auto">
                {filteredOrders.length === 0 ? (
                  <div className="p-12 text-center text-xs text-neutral-500">
                    No orders match this status filter.
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-neutral-500 font-mono uppercase">
                        <th className="py-3 px-4">Order ID</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Customer / Org</th>
                        <th className="py-3 px-4">Items</th>
                        <th className="py-3 px-4 text-right">Total</th>
                        <th className="py-3 px-4">Payment</th>
                        <th className="py-3 px-4 text-right">Order Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0]">
                      {filteredOrders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FAFAFA]">
                          <td className="py-3.5 px-4 font-mono text-black whitespace-nowrap">
                            {ord.orderId}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-neutral-500 whitespace-nowrap">
                            {ord.date}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-black">{ord.customerName}</p>
                            <p className="text-[11px] text-neutral-500">
                              {ord.organization} · {ord.customerEmail}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-neutral-600 max-w-[240px] truncate">
                            {ord.itemsSummary}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-black whitespace-nowrap">
                            {formatINR(ord.totalAmount, brandSettings.currencySymbol)}
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={ord.paymentStatus}
                              onChange={(e) =>
                                void updateOrderInFirestore(ord.id, {
                                  paymentStatus: e.target.value as PaymentStatus,
                                }).then(() => notify(`Payment status updated for ${ord.orderId}.`))
                              }
                              className="px-2 py-1 text-xs border border-[#DCDCDC] bg-white cursor-pointer"
                            >
                              {PAYMENT_STATUSES.map((ps) => (
                                <option key={ps} value={ps}>
                                  {ps}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                void updateOrderInFirestore(ord.id, {
                                  status: e.target.value as OrderStatus,
                                }).then(() => notify(`Order status updated for ${ord.orderId}.`))
                              }
                              className="px-2.5 py-1 text-xs border border-[#DCDCDC] bg-white cursor-pointer"
                            >
                              {ORDER_STATUSES.map((os) => (
                                <option key={os} value={os}>
                                  {os}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {/* 5. BULK ENQUIRIES MANAGEMENT */}
          {activeTab === 'enquiries' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-semibold text-black">
                    Bulk Enquiries &amp; Contact Queue
                  </h1>
                  <p className="mt-1 text-xs text-neutral-500">
                    Protected by Firestore Security Rules — only authorised administrators can access enquiry records.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={enquirySearch}
                    onChange={(e) => setEnquirySearch(e.target.value)}
                    placeholder="Search company, contact, email..."
                    className="w-full pl-9 pr-3 py-2 bg-white text-xs border border-[#DCDCDC] focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] overflow-x-auto">
                {(['All', ...ENQUIRY_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEnquiryFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      enquiryFilter === st
                        ? 'bg-black text-white'
                        : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-[#E5E5E5] divide-y divide-[#F0F0F0]">
                  {filteredEnquiries.length === 0 ? (
                    <div className="p-10 text-center text-xs text-neutral-500">
                      No matching enquiries found in Firestore.
                    </div>
                  ) : (
                    filteredEnquiries.map((enq) => {
                      const isSelected = selectedEnquiry?.id === enq.id;
                      return (
                        <div
                          key={enq.id}
                          onClick={() => setSelectedEnquiry(enq)}
                          className={`p-5 cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#F4F4F4]' : 'hover:bg-[#FAFAFA]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-neutral-500">
                            <span>
                              {enq.id} · {enq.source} · {enq.createdAt}
                            </span>
                            <select
                              value={enq.status}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => {
                                const next = e.target.value as EnquiryStatus;
                                void updateEnquiryStatusInFirestore(enq.id, next).then(() => {
                                  notify(`Enquiry ${enq.id} set to ${next}.`);
                                  if (selectedEnquiry?.id === enq.id) {
                                    setSelectedEnquiry({ ...enq, status: next });
                                  }
                                });
                              }}
                              className="px-2 py-1 text-[11px] bg-white border border-[#DCDCDC] text-black cursor-pointer"
                            >
                              {ENQUIRY_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-black">
                            {enq.companyName}
                          </h3>
                          <p className="mt-0.5 text-xs text-neutral-600">
                            {enq.contactPerson} · {enq.productRequirement} · {enq.quantity}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E5E5E5] p-6">
                  {selectedEnquiry ? (
                    <div className="space-y-4">
                      <div className="pb-4 border-b border-[#EFEFEF] flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-mono text-neutral-500">
                            {selectedEnquiry.id} · {selectedEnquiry.source}
                          </p>
                          <h2 className="mt-1 font-display text-lg font-semibold text-black">
                            {selectedEnquiry.companyName}
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = selectedEnquiry.id;
                            void deleteEnquiryFromFirestore(targetId).then(() => {
                              setSelectedEnquiry(null);
                              notify(`Deleted enquiry ${targetId}.`);
                            });
                          }}
                          className="p-1.5 text-neutral-400 hover:text-black cursor-pointer"
                          aria-label="Delete enquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <dl className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <dt className="text-neutral-500">Contact Person</dt>
                          <dd className="mt-0.5 font-medium text-black">
                            {selectedEnquiry.contactPerson}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Email</dt>
                          <dd className="mt-0.5 font-medium text-black break-all">
                            {selectedEnquiry.email}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Phone</dt>
                          <dd className="mt-0.5 text-black">{selectedEnquiry.phone}</dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Industry</dt>
                          <dd className="mt-0.5 text-black">{selectedEnquiry.industry}</dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Product Requirement</dt>
                          <dd className="mt-0.5 text-black">{selectedEnquiry.productRequirement}</dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Quantity</dt>
                          <dd className="mt-0.5 font-mono text-black">{selectedEnquiry.quantity}</dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Customisation</dt>
                          <dd className="mt-0.5 text-black">
                            {selectedEnquiry.customisationDetails}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-neutral-500">Status</dt>
                          <dd className="mt-0.5 font-semibold text-black">
                            {selectedEnquiry.status}
                          </dd>
                        </div>
                      </dl>

                      <div className="pt-4 border-t border-[#EFEFEF]">
                        <p className="text-[11px] font-mono uppercase text-neutral-500 mb-1.5">
                          Message &amp; Specifications
                        </p>
                        <p className="text-xs text-neutral-700 leading-relaxed bg-[#F8F8F8] p-3.5 border border-[#EFEFEF] whitespace-pre-line">
                          {selectedEnquiry.message}
                        </p>
                      </div>

                      {selectedEnquiry.customDesignSnapshot && (
                        <div className="pt-4 border-t border-[#EFEFEF] space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-[11px] font-mono uppercase text-black font-semibold">
                              Custom Uniform Studio Specification
                            </p>
                            {selectedEnquiry.savedDesignId && (
                              <span className="text-[10px] font-mono text-neutral-500">
                                Design Ref: {selectedEnquiry.savedDesignId}
                              </span>
                            )}
                          </div>
                          <div className="p-3.5 bg-[#FAFAFA] border border-[#E5E5E5] space-y-2.5 text-xs">
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <p className="font-semibold text-black">
                                  {selectedEnquiry.customDesignSnapshot.garmentName} ·{' '}
                                  {selectedEnquiry.customDesignSnapshot.fabricName}
                                  {selectedEnquiry.customDesignSnapshot.fabricGsm
                                    ? ` (${selectedEnquiry.customDesignSnapshot.fabricGsm})`
                                    : ''}
                                </p>
                                <p className="text-neutral-600">
                                  Primary Shade: {selectedEnquiry.customDesignSnapshot.colors?.primary?.name} (
                                  {selectedEnquiry.customDesignSnapshot.colors?.primary?.hex})
                                </p>
                                <p className="text-neutral-600">
                                  Branding Method: {selectedEnquiry.customDesignSnapshot.brandingMethod} (
                                  {selectedEnquiry.customDesignSnapshot.placements?.length || 0} slots)
                                </p>
                              </div>
                              {selectedEnquiry.customDesignSnapshot.logoUrl && (
                                <a
                                  href={selectedEnquiry.customDesignSnapshot.logoUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="w-14 h-14 border border-[#DCDCDC] bg-white p-1 flex items-center justify-center shrink-0"
                                  title="Open uploaded customer logo"
                                >
                                  <img
                                    src={selectedEnquiry.customDesignSnapshot.logoUrl}
                                    alt="Customer uploaded logo"
                                    className="max-w-full max-h-full object-contain"
                                  />
                                </a>
                              )}
                            </div>

                            {selectedEnquiry.customDesignSnapshot.placements &&
                              selectedEnquiry.customDesignSnapshot.placements.length > 0 && (
                                <div className="pt-2 border-t border-[#EAEAEA] space-y-1">
                                  <p className="text-[10px] font-mono uppercase text-neutral-500">
                                    Placements Breakdown
                                  </p>
                                  {selectedEnquiry.customDesignSnapshot.placements.map((p) => (
                                    <p key={p.id} className="text-[11px] text-neutral-700">
                                      • {p.zone}: {p.type === 'text' ? `Text "${p.textContent}"` : 'Logo'} ({p.methodName}, {p.sizePreset})
                                    </p>
                                  ))}
                                </div>
                              )}
                          </div>
                        </div>
                      )}

                      {/* Quick Direct Contact Actions */}
                      <div className="pt-3 flex flex-wrap items-center gap-2">
                        {selectedEnquiry.phone && selectedEnquiry.phone.replace(/\D/g, '').length >= 10 && (
                          <>
                            <a
                              href={`https://wa.me/${selectedEnquiry.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                                `Hello ${selectedEnquiry.contactPerson}, thank you for contacting CHOUDHARY & SONS regarding ${selectedEnquiry.productRequirement} (${selectedEnquiry.id}).`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] hover:bg-neutral-800 inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                            <a
                              href={`tel:${selectedEnquiry.phone.replace(/[^+\d]/g, '')}`}
                              className="px-3.5 py-2 border border-[#DCDCDC] hover:border-black text-black text-[11px] font-mono uppercase tracking-[0.1em] inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call</span>
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setQuotationPrefillEnquiryId(selectedEnquiry.id);
                            setActiveTab('quotations');
                          }}
                          className="px-3.5 py-2 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.1em] transition-colors cursor-pointer"
                        >
                          Create Quotation
                        </button>
                      </div>

                      {/* Internal Admin Notes (Persisted in Firestore) */}
                      <div className="pt-4 border-t border-[#EFEFEF] space-y-2">
                        <label className="block text-[11px] font-mono uppercase text-neutral-500">
                          Internal Admin Notes (Private)
                        </label>
                        <textarea
                          rows={3}
                          value={enquiryNoteDraft}
                          onChange={(e) => setEnquiryNoteDraft(e.target.value)}
                          placeholder="Add factory follow-up notes, pricing benchmarks, or sample dispatch tracking..."
                          className="w-full px-3 py-2 text-xs border border-[#DCDCDC] focus:border-black focus:outline-none bg-white"
                        />
                        <button
                          type="button"
                          disabled={savingEnquiryNote}
                          onClick={() => void handleSaveEnquiryNote()}
                          className="px-4 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.12em] hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                        >
                          {savingEnquiryNote ? 'Saving Note…' : 'Save Internal Note'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-neutral-500">
                      Select an enquiry row to inspect full quotation specifications.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 5B. QUOTATIONS GENERATOR & ARCHIVE */}
          {activeTab === 'quotations' && (
            <QuotationsPanel
              quotations={quotations}
              enquiries={enquiries}
              products={products}
              brandSettings={brandSettings}
              prefillEnquiryId={quotationPrefillEnquiryId}
              onClearPrefill={() => setQuotationPrefillEnquiryId(null)}
            />
          )}

          {/* 6. CUSTOMERS & MARKETING CONSENT DATABASE */}
          {activeTab === 'customers' && (
            <CustomersMarketingPanel
              customers={customers}
              newsletterSubscribers={newsletterSubscribers}
              orders={orders}
              enquiries={enquiries}
              unsubscribeEvents={unsubscribeEvents}
              brandSettings={brandSettings}
            />
          )}

          {/* 6B. EMAIL MARKETING CAMPAIGNS */}
          {activeTab === 'campaigns' && (
            <EmailMarketingPanel
              adminEmail={adminEmail}
              customers={customers}
              newsletterSubscribers={newsletterSubscribers}
              enquiries={enquiries}
              products={products}
              categories={categories}
              banners={banners}
              campaigns={campaigns}
              unsubscribeEvents={unsubscribeEvents}
              brandSettings={brandSettings}
            />
          )}

          {/* 7. HOMEPAGE BANNERS */}
          {activeTab === 'banners' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold text-black">
                  Homepage Banners
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  Build image-only, editorial overlay, split, or custom responsive hero banners with live Desktop, Tablet, and Mobile preview. Uploads save directly to Cloudinary (choudhary-sons/banners/).
                </p>
              </div>

              {/* HOMEPAGE CAROUSEL CONFIGURATION CARD */}
              <div className="bg-white border border-[#E5E5E5] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFEFEF]">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-black">
                      Homepage Banner Carousel Settings
                    </h2>
                    <p className="text-[11px] text-neutral-500">
                      Control sliding speed, transition style, navigation arrows, pagination dots, hover/interaction pause, and mobile swipe.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingCarousel}
                    onClick={() => void handleSaveCarouselSettings()}
                    className="px-4 py-2 bg-black text-white text-xs font-semibold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                  >
                    {savingCarousel ? 'Saving...' : 'Save Carousel Settings'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="block font-medium mb-1">Transition Style</label>
                    <select
                      value={carouselDraft.transitionStyle}
                      onChange={(e) =>
                        setCarouselDraft((prev) => ({
                          ...prev,
                          transitionStyle: e.target.value === 'fade' ? 'fade' : 'slide',
                        }))
                      }
                      className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                    >
                      <option value="slide">Horizontal Slide</option>
                      <option value="fade">Crossfade</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium mb-1">
                      Slide Duration ({(carouselDraft.slideDurationMs / 1000).toFixed(1)}s)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={30}
                      step={0.5}
                      value={+(carouselDraft.slideDurationMs / 1000).toFixed(1)}
                      onChange={(e) => {
                        const sec = Math.max(2, Math.min(30, Number(e.target.value) || 6.5));
                        setCarouselDraft((prev) => ({
                          ...prev,
                          slideDurationMs: Math.round(sec * 1000),
                        }));
                      }}
                      className="w-full px-3 py-2 border border-[#D4D4D4] font-mono tabular-nums"
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.autoSlide}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({ ...prev, autoSlide: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Enable Auto-Slide</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.showArrows}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({ ...prev, showArrows: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Show Navigation Arrows</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.showDots}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({ ...prev, showDots: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Show Pagination Dots</span>
                    </label>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.pauseOnHover}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({ ...prev, pauseOnHover: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Pause on Hover</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.pauseOnInteract}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({
                            ...prev,
                            pauseOnInteract: e.target.checked,
                          }))
                        }
                        className="accent-black"
                      />
                      <span>Pause on User Interaction</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={carouselDraft.enableSwipe}
                        onChange={(e) =>
                          setCarouselDraft((prev) => ({ ...prev, enableSwipe: e.target.checked }))
                        }
                        className="accent-black"
                      />
                      <span>Mobile Swipe Support</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* BANNER LIST */}
              <div className="space-y-4">
                {banners.length === 0 && (
                  <div className="bg-white border border-[#E5E5E5] p-8 text-center space-y-2">
                    <p className="font-display text-base font-semibold text-black">
                      No homepage banners yet
                    </p>
                    <p className="text-xs text-neutral-500">
                      Click "Add Banner" above to create an image-only or fully customized campaign banner.
                    </p>
                  </div>
                )}

                {banners.map((ban, idx) => {
                  const resolved = resolveBannerConfig(ban);
                  const displayTitle = getBannerDisplayTitle(ban);
                  const enabledButtons =
                    resolved.layout.mode === 'image-only'
                      ? []
                      : resolved.buttons.filter((b) => b.enabled && b.label.trim());

                  return (
                    <div
                      key={ban.id}
                      className="bg-white border border-[#E5E5E5] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                    >
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div
                          className={`w-32 h-20 shrink-0 border border-[#E5E5E5] overflow-hidden flex items-center justify-center relative ${
                            ban.theme === 'dark' ? 'bg-black text-white' : 'bg-[#F8F8F8] text-black'
                          }`}
                        >
                          {ban.imageUrl || ban.mobileImageUrl ? (
                            <img
                              src={ban.imageUrl || ban.mobileImageUrl}
                              alt={displayTitle}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[10px] font-mono uppercase">{ban.theme}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono uppercase text-neutral-500">
                            {getLayoutModeLabel(resolved.layout.mode)} · Order #{ban.sortOrder}
                            {ban.mobileImageUrl ? ' · Custom Mobile Photo' : ''}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-semibold text-black truncate">
                            {displayTitle}
                          </h3>
                          {resolved.layout.mode !== 'image-only' &&
                            resolved.texts.description.visible &&
                            resolved.texts.description.text.trim() && (
                              <p className="mt-1 text-xs text-neutral-600 line-clamp-2">
                                {resolved.texts.description.text}
                              </p>
                            )}
                          <p className="mt-2 text-[11px] font-mono text-neutral-500">
                            {resolved.layout.mode === 'image-only'
                              ? 'Image Only · No text or buttons rendered'
                              : enabledButtons.length === 0
                                ? 'No buttons enabled'
                                : enabledButtons
                                    .map((b, bIdx) => `Btn ${bIdx + 1}: ${b.label} (${b.destination})`)
                                    .join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Quick Banner Size Up / Down Controls */}
                        <div className="flex items-center border border-[#E5E5E5] bg-[#FAFAFA] text-[10px] font-mono">
                          <span className="px-2 py-1.5 text-neutral-500 border-r border-[#E5E5E5]">
                            D: {resolved.layout.desktopHeight}px
                          </span>
                          <button
                            type="button"
                            title="Decrease desktop banner height by 40px"
                            onClick={() => void handleQuickResizeBanner(ban, 'desktop', -40)}
                            className="px-2 py-1.5 hover:bg-black hover:text-white transition-colors cursor-pointer border-r border-[#E5E5E5]"
                          >
                            −40
                          </button>
                          <button
                            type="button"
                            title="Increase desktop banner height by 40px"
                            onClick={() => void handleQuickResizeBanner(ban, 'desktop', 40)}
                            className="px-2 py-1.5 hover:bg-black hover:text-white transition-colors cursor-pointer"
                          >
                            +40
                          </button>
                        </div>

                        <div className="flex items-center border border-[#E5E5E5] bg-[#FAFAFA] text-[10px] font-mono">
                          <span className="px-2 py-1.5 text-neutral-500 border-r border-[#E5E5E5]">
                            M: {resolved.responsive.mobile.customized ? resolved.responsive.mobile.height : resolved.layout.mobileHeight}px
                          </span>
                          <button
                            type="button"
                            title="Decrease mobile banner height by 30px"
                            onClick={() => void handleQuickResizeBanner(ban, 'mobile', -30)}
                            className="px-2 py-1.5 hover:bg-black hover:text-white transition-colors cursor-pointer border-r border-[#E5E5E5]"
                          >
                            −30
                          </button>
                          <button
                            type="button"
                            title="Increase mobile banner height by 30px"
                            onClick={() => void handleQuickResizeBanner(ban, 'mobile', 30)}
                            className="px-2 py-1.5 hover:bg-black hover:text-white transition-colors cursor-pointer"
                          >
                            +30
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveBannerOrder(idx, -1)}
                          aria-label={`Move ${displayTitle} up`}
                          className="p-1.5 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === banners.length - 1}
                          onClick={() => void handleMoveBannerOrder(idx, 1)}
                          aria-label={`Move ${displayTitle} down`}
                          className="p-1.5 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void saveBannerToFirestore({ ...ban, active: !ban.active }, false).then(
                              () => notify('Banner active state updated.')
                            )
                          }
                          className={`px-3 py-1.5 text-xs font-mono border cursor-pointer ${
                            ban.active
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-neutral-500 border-[#DCDCDC]'
                          }`}
                        >
                          {ban.active ? 'Active' : 'Draft'}
                        </button>
                        <button
                          type="button"
                          title="Duplicate banner"
                          disabled={busyAction === `dup-banner-${ban.id}`}
                          onClick={() => void handleDuplicateBanner(ban)}
                          className="p-1.5 border border-[#DCDCDC] text-neutral-600 hover:text-black hover:border-black cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBannerModal({
                              isNew: false,
                              banner: ban,
                            })
                          }
                          className="px-3 py-1.5 border border-[#DCDCDC] text-xs hover:border-black cursor-pointer"
                        >
                          Customize
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBanner(ban)}
                          className="p-2 text-neutral-400 hover:text-black cursor-pointer"
                          aria-label="Delete banner"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 8. BRAND IDENTITY, CS MONOGRAM & LOADER STUDIO */}
          {activeTab === 'branding' && (
            <BrandIdentityStudioPanel
              brandSettings={brandSettings}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8Y. SEO, GOOGLE SEARCH IDENTITY & FAVICON STUDIO */}
          {activeTab === 'seo' && (
            <SeoBrandControlPanel
              brandSettings={brandSettings}
              blogPostCount={blogPosts.length}
              onNavigateTab={requestTabChange}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8Z. BLOG & JOURNAL STUDIO */}
          {activeTab === 'journal' && (
            <BlogStudioPanel
              posts={blogPosts}
              blogCategories={blogCategories}
              products={products}
              catalogCategories={categories}
              brandSettings={brandSettings}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8A. UNIFIED STOREFRONT DESIGN STUDIO */}
          {activeTab === 'design-studio' && (
            <StorefrontDesignStudioPanel
              brandSettings={brandSettings}
              banners={banners}
              categories={categories}
              products={products}
              onNavigateTab={requestTabChange}
              onOpenNewBanner={handleOpenNewBannerForPage}
              onOpenBannerWithTemplate={handleOpenBannerWithTemplate}
              onEditBanner={(ban) => setBannerModal({ isNew: false, banner: ban })}
              onDuplicateBanner={handleDuplicateBanner}
              onToggleBannerActive={async (ban) => {
                await saveBannerToFirestore({ ...ban, active: !ban.active }, false);
                notify(ban.active ? 'Banner moved to Draft.' : 'Banner published live.');
              }}
              onDeleteBanner={handleDeleteBanner}
              onPreviewStorefront={onExitAdmin}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8B. THEME & ANIMATION STUDIO */}
          {activeTab === 'theme-studio' && (
            <ThemeAnimationStudioPanel
              brandSettings={brandSettings}
              products={products}
              banners={banners}
              onPreviewLiveStorefront={onExitAdmin}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8C. FEATURED PRODUCTS STUDIO */}
          {activeTab === 'featured-products' && (
            <FeaturedProductsStudioPanel
              brandSettings={brandSettings}
              products={products}
              categories={categories}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8D. HOMEPAGE LAYOUT STUDIO */}
          {activeTab === 'homepage-layout' && (
            <HomepageLayoutStudioPanel
              brandSettings={brandSettings}
              banners={banners}
              categories={categories}
              products={products}
              onNavigateTab={requestTabChange}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
              onOpenBannerBuilder={() => handleOpenNewBannerForPage('home')}
            />
          )}

          {/* 8E. CUSTOM UNIFORM STUDIO */}
          {activeTab === 'custom-uniforms' && (
            <CustomUniformStudioPanel
              brandSettings={brandSettings}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8F. NAVIGATION, HEADER & EDITORIAL MENU STUDIO */}
          {activeTab === 'navigation-menu' && (
            <NavigationMenuStudioPanel
              brandSettings={brandSettings}
              categories={categories}
              products={products}
              banners={banners}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 8G. FACTORY & MANUFACTURING SHOWCASE STUDIO */}
          {activeTab === 'factory-showcase' && (
            <FactoryShowcaseStudioPanel
              brandSettings={brandSettings}
              banners={banners}
              products={products}
              categories={categories}
              onNotify={notify}
              onDirtyChange={setStudioDirty}
            />
          )}

          {/* 9. WEBSITE CONTENT (About Us & Contact Info) */}
          {activeTab === 'content' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h1 className="font-display text-2xl font-semibold text-black">
                  Website Content
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  Update About Us copy and official contact information directly in Firestore without modifying source code.
                </p>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-black border-b border-[#EFEFEF] pb-3">
                  About Us Section
                </h2>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Headline
                  </label>
                  <input
                    type="text"
                    value={aboutTitle}
                    onChange={(e) => setAboutTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Lead Summary
                  </label>
                  <textarea
                    rows={2}
                    value={aboutLead}
                    onChange={(e) => setAboutLead(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Body Paragraph 1
                  </label>
                  <textarea
                    rows={3}
                    value={aboutParagraph1}
                    onChange={(e) => setAboutParagraph1(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Body Paragraph 2
                  </label>
                  <textarea
                    rows={3}
                    value={aboutParagraph2}
                    onChange={(e) => setAboutParagraph2(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSiteContentDoc('about', {
                      aboutTitle,
                      aboutLead,
                      aboutParagraph1,
                      aboutParagraph2,
                    }).then(() => notify('About Us content saved live to Firestore.'))
                  }
                  className="px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                >
                  Save About Us Content
                </button>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-black border-b border-[#EFEFEF] pb-3">
                  Official Contact Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Official Email
                    </label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="sales@yourcompany.com"
                      className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Official Phone
                    </label>
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="Enter official phone number"
                      className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-black mb-1">
                      Registered Office / Manufacturing Unit Address
                    </label>
                    <input
                      type="text"
                      value={officeAddress}
                      onChange={(e) => setOfficeAddress(e.target.value)}
                      placeholder="Enter verified address"
                      className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-black mb-1">
                      Working Hours
                    </label>
                    <input
                      type="text"
                      value={workingHours}
                      onChange={(e) => setWorkingHours(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSiteContentDoc('contact', {
                      contactEmail,
                      contactPhone,
                      officeAddress,
                      workingHours,
                    }).then(() => notify('Contact details updated across Footer and Contact page.'))
                  }
                  className="px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                >
                  Save Contact Information
                </button>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold text-black border-b border-[#EFEFEF] pb-3">
                  Storefront Policies (Shown in Footer Modal)
                </h2>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Privacy &amp; Data Policy
                  </label>
                  <textarea
                    rows={3}
                    value={privacyPolicy}
                    onChange={(e) => setPrivacyPolicy(e.target.value)}
                    placeholder="Enter your official privacy and customer data handling policy..."
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Shipping &amp; Dispatch Policy
                  </label>
                  <textarea
                    rows={3}
                    value={shippingPolicy}
                    onChange={(e) => setShippingPolicy(e.target.value)}
                    placeholder="Enter dispatch timelines, bulk logistics, and courier terms..."
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Returns &amp; Alterations Policy
                  </label>
                  <textarea
                    rows={3}
                    value={returnsPolicy}
                    onChange={(e) => setReturnsPolicy(e.target.value)}
                    placeholder="Enter your return, exchange, and bespoke sizing alteration terms..."
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveSiteContentDoc('policies', {
                      privacyPolicy,
                      shippingPolicy,
                      returnsPolicy,
                    }).then(() => notify('Storefront policies saved live to Firestore.'))
                  }
                  className="px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                >
                  Save Storefront Policies
                </button>
              </div>
            </div>
          )}

          {/* 10. SETTINGS & ADMIN PROVISIONING */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-4xl">
              <div>
                <h1 className="font-display text-2xl font-semibold text-black">
                  System &amp; Security Settings
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  Manage storefront defaults, verify Firebase connectivity, and provision authorised administrator accounts.
                </p>
              </div>

              {/* Storefront Defaults */}
              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <h2 className="font-display text-base font-semibold text-black">
                  Storefront &amp; Quotation Defaults
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Currency Symbol
                    </label>
                    <input
                      type="text"
                      value={currencySymbol}
                      onChange={(e) => setCurrencySymbol(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D4] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Default Bulk MOQ (Units)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={defaultMoq}
                      onChange={(e) => setDefaultMoq(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D4] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Optional Quotation Tax Label (Leave blank if not applicable)
                    </label>
                    <input
                      type="text"
                      value={defaultTaxLabel}
                      onChange={(e) => setDefaultTaxLabel(e.target.value)}
                      placeholder="e.g., GST (Optional)"
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D4]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-black mb-1">
                      Optional Default Tax Rate (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={defaultTaxPercent}
                      onChange={(e) => setDefaultTaxPercent(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#D4D4D4] font-mono"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Tax rates are never invented automatically. Keep at 0% unless you explicitly configure your authorised quotation tax rate.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void saveSiteContentDoc('settings', {
                      currencySymbol: currencySymbol || '₹',
                      defaultMoq: Math.max(1, Number(defaultMoq) || 25),
                      defaultTaxLabel: defaultTaxLabel.trim(),
                      defaultTaxPercent: Math.max(0, Math.min(100, Number(defaultTaxPercent) || 0)),
                    }).then(() => notify('Settings saved to Firestore.'))
                  }
                  className="px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                >
                  Save Settings
                </button>
              </div>

              {/* Authorised Administrators Registry */}
              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-black">
                      Authorised Administrators (/admins)
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Primary verified owner: <span className="font-mono text-black">{OWNER_ADMIN_EMAIL}</span>
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-black" />
                </div>

                {admins.length > 0 && (
                  <div className="divide-y divide-[#EFEFEF] border-y border-[#EFEFEF]">
                    {admins.map((adm) => (
                      <div key={adm.uid} className="py-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-black">{adm.name}</p>
                          <p className="text-neutral-500 font-mono">
                            {adm.email} · UID: {adm.uid}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void removeAdminRecordFromFirestore(adm.uid).then(() =>
                              notify(`Removed admin ${adm.email}.`)
                            )
                          }
                          className="text-neutral-400 hover:text-black cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
                    void addAdminRecordInFirestore({
                      uid: newAdminUid.trim(),
                      email: newAdminEmail.trim(),
                      name: newAdminName.trim() || 'Administrator',
                    }).then(() => {
                      setNewAdminUid('');
                      setNewAdminEmail('');
                      setNewAdminName('');
                      notify('Authorised administrator added to /admins.');
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2"
                >
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase Auth UID *"
                    className="px-3 py-2 text-xs border border-[#D4D4D4] font-mono"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="Admin Email *"
                    className="px-3 py-2 text-xs border border-[#D4D4D4]"
                  />
                  <input
                    type="text"
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    placeholder="Full Name"
                    className="px-3 py-2 text-xs border border-[#D4D4D4]"
                  />
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      className="px-5 py-2 bg-black text-white text-xs font-medium cursor-pointer"
                    >
                      Provision Additional Admin
                    </button>
                  </div>
                </form>
              </div>

              {/* Firebase & Cloudinary Diagnostics */}
              <div className="bg-white border border-[#E5E5E5] p-6 space-y-4 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-black">
                      Firebase &amp; Cloudinary Environment
                    </h2>
                    <p className="mt-0.5 text-[11px] text-neutral-600">
                      Each backend, SDK, signing, and live upload check is reported independently. No secrets are ever displayed.
                    </p>
                  </div>
                  {(cloudinaryReport?.verifiedAt || cloudinaryReportError?.checkedAt) && (
                    <div className="text-right font-mono text-[11px] tabular-nums text-neutral-500">
                      <div>
                        Last verified:{' '}
                        <span className="text-neutral-800">
                          {new Date(
                            cloudinaryReport?.verifiedAt || cloudinaryReportError!.checkedAt
                          ).toLocaleString()}
                        </span>
                      </div>
                      {(cloudinaryReport?.requestId || cloudinaryReportError?.requestId) && (
                        <div>
                          Request ID:{' '}
                          <span className="text-neutral-800">
                            {cloudinaryReport?.requestId || cloudinaryReportError?.requestId}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-b border-[#EFEFEF] py-3">
                  <div>
                    <div className="text-[11px] text-neutral-500">Firebase Project ID</div>
                    <div className="mt-0.5 font-mono text-black break-all">
                      {firebaseProjectInfo.projectId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-neutral-500">Firestore Database</div>
                    <div className="mt-0.5 font-mono text-black break-all">
                      {firebaseProjectInfo.firestoreDatabaseId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-neutral-500">Media Hosting</div>
                    <div className="mt-0.5 font-mono text-black">
                      Cloudinary Signed ({cloudinaryReport?.cloudName || 'x56ktp1h'} ·{' '}
                      {cloudinaryReport?.uploadPreset || 'choudhary_sons_products'})
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await testConnection();
                      setConnCheckResult(res.message);
                    }}
                    className="px-4 py-2 border border-black text-xs font-medium whitespace-nowrap hover:bg-black hover:text-white cursor-pointer"
                  >
                    Test Firestore Connection
                  </button>
                  <button
                    type="button"
                    disabled={verifyingCloudinary || testingLiveUpload}
                    onClick={async () => {
                      setVerifyingCloudinary(true);
                      setCloudinaryReportError(null);
                      try {
                        const status = await checkCloudinaryStatus();
                        setCloudinaryReport(status);
                      } catch (err) {
                        setCloudinaryReport(null);
                        if (err instanceof CloudinaryApiError) {
                          setCloudinaryReportError({
                            message: err.message,
                            recommendedAction: err.recommendedAction,
                            requestId: err.requestId,
                            checkedAt: new Date().toISOString(),
                          });
                        } else {
                          setCloudinaryReportError({
                            message:
                              err instanceof Error
                                ? err.message
                                : 'Cloudinary backend is unavailable. Check the backend runtime and server logs.',
                            checkedAt: new Date().toISOString(),
                          });
                        }
                      } finally {
                        setVerifyingCloudinary(false);
                      }
                    }}
                    className="px-4 py-2 bg-black text-white text-xs font-medium whitespace-nowrap hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                  >
                    {verifyingCloudinary ? 'Verifying Signing...' : 'Verify Cloudinary Signing'}
                  </button>
                  <button
                    type="button"
                    disabled={testingLiveUpload || verifyingCloudinary}
                    onClick={async () => {
                      setTestingLiveUpload(true);
                      try {
                        const result = await runLiveCloudinaryUploadTest();
                        setLiveUploadTestResult(result);
                      } finally {
                        setTestingLiveUpload(false);
                      }
                    }}
                    className="px-4 py-2 border border-black text-xs font-medium whitespace-nowrap hover:bg-black hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    {testingLiveUpload ? 'Running Live Upload Test...' : 'Run Live Upload Test'}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'seed-db'}
                    onClick={() => void handleSeedDatabase()}
                    className="px-4 py-2 border border-[#DCDCDC] text-xs whitespace-nowrap hover:border-black cursor-pointer"
                  >
                    Re-seed Sample Catalog
                  </button>
                </div>

                {connCheckResult && (
                  <p className="font-mono text-[11px] text-neutral-700 border-l-2 border-black pl-3 py-0.5">
                    Firestore: {connCheckResult}
                  </p>
                )}

                {/* Independent 5-Check Cloudinary Diagnostic Matrix */}
                {(cloudinaryReport || cloudinaryReportError || liveUploadTestResult) && (() => {
                  const renderStateLabel = (state: DiagnosticCheckState | 'not_run') => {
                    if (state === 'pass') return { text: 'PASS', cls: 'text-emerald-800 font-semibold' };
                    if (state === 'fail') return { text: 'FAIL', cls: 'text-red-700 font-semibold' };
                    if (state === 'warning') return { text: 'WARNING', cls: 'text-amber-800 font-semibold' };
                    if (state === 'skipped') return { text: 'SKIPPED', cls: 'text-neutral-500 font-medium' };
                    return { text: 'NOT RUN', cls: 'text-neutral-500 font-medium' };
                  };

                  const rows: Array<{
                    label: string;
                    state: DiagnosticCheckState | 'not_run';
                    detail: string;
                  }> = [
                    {
                      label: '1. Backend API availability',
                      state: cloudinaryReportError
                        ? 'fail'
                        : cloudinaryReport?.checks?.backendApi.state ||
                          (cloudinaryReport ? 'pass' : 'not_run'),
                      detail: cloudinaryReportError
                        ? cloudinaryReportError.message
                        : cloudinaryReport?.checks?.backendApi.message ||
                          'Click "Verify Cloudinary Signing" to test the backend API endpoint.',
                    },
                    {
                      label: '2. Cloudinary environment configuration',
                      state: cloudinaryReportError
                        ? 'skipped'
                        : cloudinaryReport?.checks?.environment.state ||
                          (cloudinaryReport ? (cloudinaryReport.configured ? 'pass' : 'fail') : 'not_run'),
                      detail: cloudinaryReportError
                        ? 'Cannot inspect backend environment variables while backend API check failed.'
                        : cloudinaryReport?.checks?.environment.message ||
                          'Not checked yet.',
                    },
                    {
                      label: '3. Cloudinary SDK initialization',
                      state: cloudinaryReportError
                        ? 'skipped'
                        : cloudinaryReport?.checks?.sdkInitialization.state || 'not_run',
                      detail: cloudinaryReportError
                        ? 'Skipped until backend API responds.'
                        : cloudinaryReport?.checks?.sdkInitialization.message ||
                          'Not checked yet.',
                    },
                    {
                      label: '4. Signature generation',
                      state: cloudinaryReportError
                        ? 'skipped'
                        : cloudinaryReport?.checks?.signatureGeneration.state || 'not_run',
                      detail: cloudinaryReportError
                        ? 'Skipped until backend API responds.'
                        : cloudinaryReport?.checks?.signatureGeneration.message ||
                          'Not checked yet.',
                    },
                    {
                      label: '5. Actual upload test',
                      state: liveUploadTestResult
                        ? liveUploadTestResult.ok
                          ? 'pass'
                          : 'fail'
                        : 'not_run',
                      detail: liveUploadTestResult
                        ? `${liveUploadTestResult.message}${
                            liveUploadTestResult.requestId
                              ? ` (Request ID: ${liveUploadTestResult.requestId})`
                              : ''
                          }`
                        : 'Not run yet. Click "Run Live Upload Test" to verify real signed image delivery and cleanup.',
                    },
                  ];

                  if (cloudinaryReport?.checks?.accountConnectivity) {
                    rows.push({
                      label: 'Account & preset reachability (Admin API)',
                      state: cloudinaryReport.checks.accountConnectivity.state,
                      detail: cloudinaryReport.checks.accountConnectivity.message,
                    });
                  }

                  const recommendedAction =
                    liveUploadTestResult && !liveUploadTestResult.ok && liveUploadTestResult.recommendedAction
                      ? liveUploadTestResult.recommendedAction
                      : cloudinaryReportError?.recommendedAction ||
                        cloudinaryReport?.recommendedAction;

                  return (
                    <div className="border border-[#E5E5E5] divide-y divide-[#EFEFEF]">
                      {rows.map((row) => {
                        const badge = renderStateLabel(row.state);
                        return (
                          <div
                            key={row.label}
                            className="px-3.5 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-3 items-baseline bg-[#FAFAFA]/60"
                          >
                            <div className="sm:col-span-4 font-medium text-black">{row.label}</div>
                            <div className={`sm:col-span-2 font-mono text-[11px] ${badge.cls}`}>
                              {badge.text}
                            </div>
                            <div className="sm:col-span-6 text-[11px] text-neutral-700 leading-relaxed">
                              {row.detail}
                            </div>
                          </div>
                        );
                      })}
                      {recommendedAction && (
                        <div className="px-3.5 py-3 bg-[#F8F8F8] text-[11px] text-neutral-800 leading-relaxed">
                          <span className="font-semibold text-black">Recommended action: </span>
                          {recommendedAction}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* PRODUCT ADD / EDIT MODAL */}
      {productModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
        >
          <div className="fixed inset-0" onClick={() => setProductModal(null)} />
          <div className="relative z-10 w-full max-w-3xl bg-white border border-black/15 p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFEFEF]">
              <h2 className="font-display text-lg font-semibold text-black">
                {productModal.isNew ? 'Add New Uniform Product' : `Edit ${productModal.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setProductModal(null)}
                className="w-8 h-8 inline-flex items-center justify-center hover:bg-[#F8F8F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProductForm} className="mt-5 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-black mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={productModal.name}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        name: e.target.value,
                        slug: productModal.isNew ? slugify(e.target.value) : productModal.slug,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">URL Slug *</label>
                  <input
                    type="text"
                    required
                    value={productModal.slug}
                    onChange={(e) =>
                      setProductModal({ ...productModal, slug: slugify(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={productModal.sku}
                    onChange={(e) => setProductModal({ ...productModal, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-medium text-black">Category *</label>
                    <button
                      type="button"
                      onClick={() => setCategoryManagerOpen(true)}
                      className="text-[11px] font-medium text-neutral-600 hover:text-black underline underline-offset-2 cursor-pointer"
                    >
                      Manage Categories
                    </button>
                  </div>
                  <SearchableLibrarySelect
                    value={productModal.categoryId}
                    options={productCategoryOptions}
                    placeholder="Select category..."
                    searchPlaceholder="Search categories..."
                    emptyText="No matching active categories."
                    manageLabel="Manage Categories"
                    onChange={(val) => setProductModal({ ...productModal, categoryId: val })}
                    onOpenManage={() => setCategoryManagerOpen(true)}
                    ariaLabel="Product Category"
                  />
                </div>

                <div>
                  <label className="block font-medium text-black mb-1">Regular Price *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={productModal.price}
                    onChange={(e) => setProductModal({ ...productModal, price: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">
                    Sale Price (Optional)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={productModal.salePrice}
                    onChange={(e) =>
                      setProductModal({ ...productModal, salePrice: e.target.value })
                    }
                    placeholder="Leave blank if no sale"
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-black mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={productModal.stock}
                    onChange={(e) => setProductModal({ ...productModal, stock: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">Bulk MOQ (Units)</label>
                  <input
                    type="number"
                    min={1}
                    value={productModal.moq}
                    onChange={(e) => setProductModal({ ...productModal, moq: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-black mb-1">Fabric Specification</label>
                  <input
                    type="text"
                    value={productModal.fabric}
                    onChange={(e) => setProductModal({ ...productModal, fabric: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">GSM / Weight</label>
                  <input
                    type="text"
                    value={productModal.gsm}
                    onChange={(e) => setProductModal({ ...productModal, gsm: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-black mb-1">Fit Profile</label>
                  <input
                    type="text"
                    value={productModal.fit}
                    onChange={(e) => setProductModal({ ...productModal, fit: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-medium text-black">
                      Studio Fallback Silhouette
                    </label>
                    <button
                      type="button"
                      onClick={() => setSilhouetteManagerOpen(true)}
                      className="text-[11px] font-medium text-neutral-600 hover:text-black underline underline-offset-2 cursor-pointer"
                    >
                      Manage Silhouettes
                    </button>
                  </div>
                  <SearchableLibrarySelect
                    value={productModal.silhouette}
                    options={productSilhouetteOptions}
                    placeholder="Select studio silhouette..."
                    searchPlaceholder="Search silhouettes..."
                    emptyText="No matching active silhouettes."
                    manageLabel="Manage Silhouettes"
                    onChange={(val) =>
                      setProductModal({
                        ...productModal,
                        silhouette: val as GarmentSilhouette,
                      })
                    }
                    onOpenManage={() => setSilhouetteManagerOpen(true)}
                    ariaLabel="Studio Fallback Silhouette"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-medium text-black mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={productModal.description}
                    onChange={(e) =>
                      setProductModal({ ...productModal, description: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>

                {/* Intelligent Product Photography (Original + PDF + ZIP) & Auto Pixel Colour Swatches */}
                <ProductMediaIntelligencePanel
                  key={productModal.productId || 'new-product'}
                  productName={productModal.name}
                  photos={productModal.photos}
                  colours={productModal.colours}
                  galleryDirty={galleryDirty}
                  busyAction={busyAction}
                  onBusyChange={setBusyAction}
                  onUpdatePhotos={(updater) =>
                    setProductModal((prev) => {
                      if (!prev) return prev;
                      const nextPhotos = updater(prev.photos);
                      const nextStudio = normalizeProductImageStudio(
                        {
                          images: nextPhotos.map((p) => p.url),
                          imagePublicIds: nextPhotos.map((p) => p.publicId),
                          imageAngles: nextPhotos.map((p) => p.angle),
                        },
                        prev.imageStudio
                      );
                      return { ...prev, photos: nextPhotos, imageStudio: nextStudio };
                    })
                  }
                  onUpdateColours={(updater) =>
                    setProductModal((prev) =>
                      prev ? { ...prev, colours: updater(prev.colours) } : prev
                    )
                  }
                  onMarkGalleryDirty={() => setGalleryDirty(true)}
                  onNotify={notify}
                  onOpenImageStudio={(photoIdx = 0, initialTab = 'editor') => {
                    const matchedCat = categories.find((c) => c.id === productModal.categoryId);
                    const draftProduct: Product = {
                      id: productModal.productId || 'draft-product',
                      productId: productModal.productId || 'draft-product',
                      name: productModal.name || 'Untitled Garment',
                      slug: productModal.slug || slugify(productModal.name || 'draft-product'),
                      sku: productModal.sku || 'CS-DRAFT',
                      description: productModal.description,
                      categoryId: productModal.categoryId,
                      categorySlug: matchedCat?.slug || productModal.originalCategorySlug || 'uniforms',
                      categoryName: matchedCat?.name || productModal.originalCategoryName || 'Uniforms',
                      price: Number(productModal.price) || 0,
                      salePrice: productModal.salePrice ? Number(productModal.salePrice) : null,
                      moq: Number(productModal.moq) || 25,
                      images: productModal.photos.map((p) => p.url),
                      imagePublicIds: productModal.photos.map((p) => p.publicId),
                      imageAngles: productModal.photos.map((p) => p.angle),
                      imageUrl: productModal.photos[0]?.url,
                      imageStudio: productModal.imageStudio,
                      sizes: productModal.sizes,
                      colours: productModal.colours,
                      colors: productModal.colours,
                      fabric: productModal.fabric,
                      gsm: productModal.gsm,
                      fit: productModal.fit,
                      features: productModal.featuresText
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                      careInstructions: productModal.careText
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                      silhouette: productModal.silhouette,
                      stock: Number(productModal.stock) || 0,
                      stockCount: Number(productModal.stock) || 0,
                      featured: productModal.featured,
                      published: productModal.published,
                      inStock: (Number(productModal.stock) || 0) > 0,
                      tag: productModal.tag || undefined,
                      createdAt: '',
                      updatedAt: '',
                    };
                    setImageStudioModal({
                      source: 'product-modal',
                      product: draftProduct,
                      initialPhotoIndex: photoIdx,
                      initialTab,
                    });
                  }}
                />

                {/* Sizes */}
                <div className="sm:col-span-2">
                  <label className="block font-medium text-black mb-1.5">Available Sizes</label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_SIZES.map((sz) => {
                      const active = productModal.sizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() =>
                            setProductModal({
                              ...productModal,
                              sizes: active
                                ? productModal.sizes.filter((s) => s !== sz)
                                : [...productModal.sizes, sz],
                            })
                          }
                          className={`px-3 py-1.5 font-mono border cursor-pointer ${
                            active
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#DCDCDC]'
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Features & Care */}
                <div>
                  <label className="block font-medium text-black mb-1">
                    Key Features (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={productModal.featuresText}
                    onChange={(e) =>
                      setProductModal({ ...productModal, featuresText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">
                    Care Instructions (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={productModal.careText}
                    onChange={(e) =>
                      setProductModal({ ...productModal, careText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>

                {/* Flags */}
                <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productModal.published}
                      onChange={(e) =>
                        setProductModal({ ...productModal, published: e.target.checked })
                      }
                    />
                    <span className="font-medium text-black">Published on public website</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={productModal.featured}
                      onChange={(e) =>
                        setProductModal({ ...productModal, featured: e.target.checked })
                      }
                    />
                    <span className="font-medium text-black">Featured on Homepage</span>
                  </label>
                </div>
              </div>

              {productUploadStatus.type !== 'idle' && (
                <div
                  role={productUploadStatus.type === 'error' ? 'alert' : 'status'}
                  className={`p-3 border text-[11px] flex items-start justify-between gap-2 ${
                    productUploadStatus.type === 'error'
                      ? 'bg-red-50 border-red-300 text-red-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {productUploadStatus.type === 'error' ? (
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    ) : (
                      <Check className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <span>{productUploadStatus.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProductUploadStatus({ type: 'idle', message: '' })}
                    aria-label="Dismiss save status"
                    className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="pt-4 border-t border-[#EFEFEF] flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setProductModal(null)}
                  className="px-4 py-2.5 border border-[#DCDCDC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'save-product' || busyAction === 'upload-product-images'}
                  onClick={() => void persistProductModal(false)}
                  className="px-4 py-2.5 border border-black text-black font-semibold uppercase tracking-[0.1em] hover:bg-neutral-100 disabled:opacity-50 cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="submit"
                  disabled={busyAction === 'save-product' || busyAction === 'upload-product-images'}
                  className="px-6 py-2.5 bg-black text-white font-semibold uppercase tracking-[0.1em] disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === 'save-product' ? 'Saving...' : 'Save to Firestore'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CATEGORY ADD / EDIT MODAL */}
      {categoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="fixed inset-0" onClick={() => setCategoryModal(null)} />
          <div className="relative z-10 w-full max-w-lg bg-white border border-black/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFEFEF]">
              <h2 className="font-display text-lg font-semibold">
                {categoryModal.isNew ? 'Add Category' : `Edit ${categoryModal.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setCategoryModal(null)}
                className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="mt-4 space-y-3.5 text-xs">
              {categoryModalError && (
                <div className="p-3 border border-red-200 bg-red-50 text-red-700 text-xs">
                  {categoryModalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    value={categoryModal.name}
                    onChange={(e) =>
                      setCategoryModal({
                        ...categoryModal,
                        name: e.target.value,
                        slug: categoryModal.isNew
                          ? normalizeSlug(e.target.value, 128)
                          : categoryModal.slug,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Unique Slug *</label>
                  <input
                    type="text"
                    required
                    value={categoryModal.slug}
                    onChange={(e) =>
                      setCategoryModal({
                        ...categoryModal,
                        slug: normalizeSlug(e.target.value, 128),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={categoryModal.shortDesc}
                  onChange={(e) =>
                    setCategoryModal({ ...categoryModal, shortDesc: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#D4D4D4]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Fabric Focus</label>
                  <input
                    type="text"
                    value={categoryModal.fabricFocus}
                    onChange={(e) =>
                      setCategoryModal({ ...categoryModal, fabricFocus: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">MOQ Note</label>
                  <input
                    type="text"
                    value={categoryModal.moqNote}
                    onChange={(e) =>
                      setCategoryModal({ ...categoryModal, moqNote: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-medium">Default Studio Silhouette</label>
                    <button
                      type="button"
                      onClick={() => setSilhouetteManagerOpen(true)}
                      className="text-[11px] text-neutral-600 hover:text-black underline cursor-pointer"
                    >
                      Manage Silhouettes
                    </button>
                  </div>
                  <SearchableLibrarySelect
                    value={categoryModal.silhouette}
                    options={categoryModalSilhouetteOptions}
                    searchPlaceholder="Search silhouettes..."
                    manageLabel="Manage Silhouettes"
                    onChange={(val) => setCategoryModal({ ...categoryModal, silhouette: val })}
                    onOpenManage={() => setSilhouetteManagerOpen(true)}
                    ariaLabel="Category default silhouette"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Display Order</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={categoryModal.sortOrder}
                    onChange={(e) =>
                      setCategoryModal({
                        ...categoryModal,
                        sortOrder: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="block font-medium">
                  Category Photograph (Cloudinary · choudhary-sons/categories/)
                </label>
                {categoryModal.imageUrl && (
                  <div className="w-24 aspect-[3/4] border border-[#E5E5E5] bg-[#F8F8F8] overflow-hidden">
                    <img
                      src={categoryModal.imageUrl}
                      alt={categoryModal.name || 'Category preview'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] hover:border-black cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'upload-category-image'
                        ? 'Uploading...'
                        : categoryModal.imageUrl
                          ? 'Replace Category Photo'
                          : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setBusyAction('upload-category-image');
                        try {
                          const prevPublicId = categoryModal.imagePublicId;
                          const asset = await uploadImageToCloudinary('categories', file);
                          if (prevPublicId && prevPublicId !== asset.publicId) {
                            try {
                              await deleteImageFromCloudinary(prevPublicId);
                            } catch {
                              // Non-fatal cleanup
                            }
                          }
                          setCategoryModal({
                            ...categoryModal,
                            imageUrl: asset.url,
                            imagePublicId: asset.publicId,
                          });
                          notify('Category photograph uploaded to Cloudinary.');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Upload failed.');
                        } finally {
                          setBusyAction(null);
                        }
                      }}
                    />
                  </label>
                  {categoryModal.imageUrl && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (categoryModal.imagePublicId) {
                            await deleteImageFromCloudinary(categoryModal.imagePublicId);
                          }
                          setCategoryModal({
                            ...categoryModal,
                            imageUrl: '',
                            imagePublicId: '',
                          });
                          notify('Category image removed.');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Failed to remove image.');
                        }
                      }}
                      className="text-neutral-500 hover:text-black cursor-pointer"
                    >
                      Remove image
                    </button>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryModal.active}
                    onChange={(e) =>
                      setCategoryModal({
                        ...categoryModal,
                        active: e.target.checked,
                        visible: e.target.checked ? categoryModal.visible : false,
                      })
                    }
                  />
                  <span>Active (available in Product Form)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryModal.visible && categoryModal.active}
                    disabled={!categoryModal.active}
                    onChange={(e) =>
                      setCategoryModal({ ...categoryModal, visible: e.target.checked })
                    }
                  />
                  <span className={!categoryModal.active ? 'text-neutral-400' : ''}>
                    Visible on public storefront
                  </span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={categoryModal.isDefault}
                    onChange={(e) =>
                      setCategoryModal({
                        ...categoryModal,
                        isDefault: e.target.checked,
                        active: e.target.checked ? true : categoryModal.active,
                      })
                    }
                  />
                  <span>Default category</span>
                </label>
              </div>
              <div className="pt-4 border-t border-[#EFEFEF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryModal(null);
                    setCategoryModalError(null);
                  }}
                  className="px-4 py-2 border border-[#DCDCDC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === 'save-category'}
                  className="px-5 py-2 bg-black text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === 'save-category' ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INLINE CATEGORY LIBRARY MANAGER MODAL (opened from Product Form without losing edits) */}
      <CategoryLibraryModal
        open={categoryManagerOpen}
        categories={categories}
        products={products}
        silhouettes={silhouettes}
        onClose={() => setCategoryManagerOpen(false)}
        onNotify={notify}
        onSelectCategory={
          productModal
            ? (cat) => {
                setProductModal((prev) => (prev ? { ...prev, categoryId: cat.id } : prev));
              }
            : undefined
        }
      />

      {/* INLINE SILHOUETTE LIBRARY MANAGER MODAL (opened from Product Form, Products bar, or Category Form) */}
      <SilhouetteLibraryModal
        open={silhouetteManagerOpen}
        silhouettes={silhouettes}
        hasLiveSilhouettes={hasLiveSilhouettes}
        products={products}
        onClose={() => setSilhouetteManagerOpen(false)}
        onNotify={notify}
        onSelectSilhouette={
          productModal
            ? (slug) => {
                setProductModal((prev) => (prev ? { ...prev, silhouette: slug } : prev));
              }
            : categoryModal
              ? (slug) => {
                  setCategoryModal((prev) => (prev ? { ...prev, silhouette: slug } : prev));
                }
              : undefined
        }
      />

      {/* RESPONSIVE BANNER BUILDER MODAL */}
      {bannerModal && (
        <BannerBuilderModal
          banner={bannerModal.banner}
          isNew={bannerModal.isNew}
          defaultSortOrder={banners.length + 1}
          onClose={() => setBannerModal(null)}
          onSave={handleSaveBanner}
          onNotify={notify}
          products={products}
          categories={categories}
          banners={banners}
          brandSettings={brandSettings}
          savedTemplates={brandSettings.homepageLayout?.bannerTemplates || []}
          onSaveTemplate={handleSaveBannerTemplate}
        />
      )}

      {/* LIVE STOREFRONT PRODUCT PREVIEW MODAL (Draft or Published) */}
      <QuickViewModal
        product={previewProduct}
        onClose={() => setPreviewProduct(null)}
        onAddToCart={() => {
          setPreviewProduct(null);
          notify('Preview mode: add-to-bag is simulated inside Admin.');
        }}
        onViewFullProduct={() => {
          setPreviewProduct(null);
          onExitAdmin();
        }}
      />

      {/* PRODUCT IMAGE STUDIO MODAL */}
      {imageStudioModal && (
        <ProductImageStudioModal
          open={Boolean(imageStudioModal)}
          product={imageStudioModal.product}
          initialPhotoIndex={imageStudioModal.initialPhotoIndex}
          initialTab={imageStudioModal.initialTab}
          showPublishButton={
            imageStudioModal.source === 'direct-product' ||
            Boolean(productModal && productModal.name.trim())
          }
          onClose={() => setImageStudioModal(null)}
          onNotify={notify}
          onSaveDraft={async (nextStudio, synced) => {
            if (imageStudioModal.source === 'product-modal') {
              const nextPhotos: ProductPhotoDraft[] = synced.images.map((url, idx) => ({
                url,
                publicId: synced.imagePublicIds[idx] || '',
                angle: synced.imageAngles[idx] || 'Front View',
              }));
              setProductModal((prev) =>
                prev
                  ? {
                      ...prev,
                      photos: nextPhotos,
                      imageStudio: nextStudio,
                    }
                  : prev
              );
              setGalleryDirty(true);
            } else {
              const prod = imageStudioModal.product;
              await saveProductToFirestore(
                {
                  productId: prod.productId || prod.id,
                  name: prod.name,
                  slug: prod.slug,
                  sku: prod.sku,
                  description: prod.description,
                  categoryId: prod.categoryId,
                  categorySlug: prod.categorySlug,
                  categoryName: prod.categoryName,
                  price: prod.compareAtPrice ?? prod.price,
                  salePrice: prod.salePrice ?? null,
                  moq: prod.moq,
                  images: synced.images,
                  imagePublicIds: synced.imagePublicIds,
                  imageAngles: synced.imageAngles,
                  imageStudio: nextStudio,
                  sizes: prod.sizes,
                  colours: prod.colours || prod.colors,
                  fabric: prod.fabric,
                  gsm: prod.gsm,
                  fit: prod.fit,
                  features: prod.features,
                  careInstructions: prod.careInstructions,
                  silhouette: prod.silhouette,
                  stock: prod.stock,
                  featured: prod.featured,
                  published: prod.published,
                  tag: prod.tag,
                },
                false
              );
            }
          }}
          onPublish={async (nextStudio, synced) => {
            if (imageStudioModal.source === 'product-modal') {
              const nextPhotos: ProductPhotoDraft[] = synced.images.map((url, idx) => ({
                url,
                publicId: synced.imagePublicIds[idx] || '',
                angle: synced.imageAngles[idx] || 'Front View',
              }));
              setProductModal((prev) =>
                prev
                  ? {
                      ...prev,
                      photos: nextPhotos,
                      imageStudio: nextStudio,
                      published: true,
                    }
                  : prev
              );
              await persistProductModal(true, nextStudio, nextPhotos);
            } else {
              const prod = imageStudioModal.product;
              await saveProductToFirestore(
                {
                  productId: prod.productId || prod.id,
                  name: prod.name,
                  slug: prod.slug,
                  sku: prod.sku,
                  description: prod.description,
                  categoryId: prod.categoryId,
                  categorySlug: prod.categorySlug,
                  categoryName: prod.categoryName,
                  price: prod.compareAtPrice ?? prod.price,
                  salePrice: prod.salePrice ?? null,
                  moq: prod.moq,
                  images: synced.images,
                  imagePublicIds: synced.imagePublicIds,
                  imageAngles: synced.imageAngles,
                  imageStudio: nextStudio,
                  sizes: prod.sizes,
                  colours: prod.colours || prod.colors,
                  fabric: prod.fabric,
                  gsm: prod.gsm,
                  fit: prod.fit,
                  features: prod.features,
                  careInstructions: prod.careInstructions,
                  silhouette: prod.silhouette,
                  stock: prod.stock,
                  featured: prod.featured,
                  published: true,
                  tag: prod.tag,
                },
                false
              );
            }
          }}
        />
      )}
    </div>
  );
};
