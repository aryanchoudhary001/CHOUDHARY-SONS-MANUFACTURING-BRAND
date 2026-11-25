import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  Edit3,
  Eye,
  FileCheck,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Package,
  Palette,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  ShoppingCart,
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
import { CustomersMarketingPanel } from '../components/admin/CustomersMarketingPanel';
import { EmailMarketingPanel } from '../components/admin/EmailMarketingPanel';
import { QuotationsPanel } from '../components/admin/QuotationsPanel';
import { ThemeAnimationStudioPanel } from '../components/admin/ThemeAnimationStudioPanel';
import { formatINR } from '../data/mockData';
import {
  checkCloudinaryStatus,
  deleteImageFromCloudinary,
  formatOrdinalPosition,
  normalizeProductImageAngle,
  PRODUCT_IMAGE_ANGLES,
  uploadImageToCloudinary,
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
  saveBannerToFirestore,
  saveCategoryToFirestore,
  saveProductToFirestore,
  saveSiteContentDoc,
  seedInitialCatalogToFirestore,
  slugify,
  updateEnquiryNotesInFirestore,
  updateEnquiryStatusInFirestore,
  updateOrderInFirestore,
} from '../lib/firestoreService';
import {
  AdminTab,
  AdminUserRecord,
  BrandSettings,
  Category,
  CustomerProfile,
  EmailCampaign,
  Enquiry,
  EnquiryStatus,
  GarmentSilhouette,
  HeroBanner,
  Order,
  OrderStatus,
  PageRoute,
  PaymentStatus,
  Product,
  ProductColor,
  Quotation,
  UnsubscribeEvent,
} from '../types';

interface AdminDashboardProps {
  adminEmail: string;
  products: Product[];
  categories: Category[];
  orders: Order[];
  banners: HeroBanner[];
  enquiries: Enquiry[];
  customers: CustomerProfile[];
  admins: AdminUserRecord[];
  campaigns: EmailCampaign[];
  unsubscribeEvents: UnsubscribeEvent[];
  quotations: Quotation[];
  brandSettings: BrandSettings;
  initialTab?: AdminTab;
  onExitAdmin: () => void;
  onLogout: () => Promise<void>;
}

const SIDEBAR_ITEMS: {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: Layers },
  { id: 'orders', label: 'Orders', icon: ShoppingCart },
  { id: 'enquiries', label: 'Bulk Enquiries', icon: Mail },
  { id: 'quotations', label: 'Quotations', icon: FileCheck },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'campaigns', label: 'Email Marketing', icon: Send },
  { id: 'banners', label: 'Homepage Banners', icon: ImageIcon },
  { id: 'branding', label: 'Logo & Branding', icon: Palette },
  { id: 'theme-studio', label: 'Theme & Animation Studio', icon: Wand2 },
  { id: 'content', label: 'Website Content', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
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

const SILHOUETTE_OPTIONS: { value: GarmentSilhouette; label: string }[] = [
  { value: 'formal-blazer', label: 'Formal Blazer' },
  { value: 'executive-suit', label: 'Executive Suit' },
  { value: 'poplin-shirt', label: 'Poplin Dress Shirt' },
  { value: 'corporate-overshirt', label: 'Mandarin Overshirt' },
  { value: 'industrial-coverall', label: 'Industrial Coverall' },
  { value: 'chore-jacket', label: 'Canvas Chore Jacket' },
  { value: 'technician-set', label: 'Technician Utility Set' },
  { value: 'utility-polo', label: 'Service Utility Polo' },
  { value: 'chef-coat', label: 'Double-Breasted Chef Coat' },
  { value: 'hospitality-vest', label: 'Concierge Waistcoat' },
  { value: 'medical-scrubs', label: 'Clinical Medical Scrubs' },
  { value: 'lab-coat', label: 'Consultation Lab Coat' },
  { value: 'custom-polo', label: 'Monogram Corporate Polo' },
  { value: 'custom-softshell', label: 'Technical Softshell Jacket' },
];

const ROUTE_OPTIONS: { value: PageRoute; label: string }[] = [
  { value: 'products', label: 'Products Catalog' },
  { value: 'categories', label: 'Categories Page' },
  { value: 'industries', label: 'Industries Page' },
  { value: 'bulk-orders', label: 'Bulk Orders Page' },
  { value: 'about', label: 'About Us Page' },
  { value: 'contact', label: 'Contact Page' },
];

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
  price: string;
  salePrice: string;
  moq: string;
  photos: ProductPhotoDraft[];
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
  orders,
  banners,
  enquiries,
  customers,
  admins,
  campaigns,
  unsubscribeEvents,
  quotations,
  brandSettings,
  initialTab = 'overview',
  onExitAdmin,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Filters & search
  const [productSearch, setProductSearch] = useState('');
  const [productStatusFilter, setProductStatusFilter] = useState<'All' | 'Published' | 'Draft'>('All');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('All');
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');
  const [enquiryFilter, setEnquiryFilter] = useState<'All' | EnquiryStatus>('All');
  const [enquirySearch, setEnquirySearch] = useState('');
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [enquiryNoteDraft, setEnquiryNoteDraft] = useState('');
  const [savingEnquiryNote, setSavingEnquiryNote] = useState(false);

  useEffect(() => {
    setEnquiryNoteDraft(selectedEnquiry?.internalNotes || '');
  }, [selectedEnquiry?.id, selectedEnquiry?.internalNotes]);

  // Product editor modal + horizontal gallery & upload state
  const [productModal, setProductModal] = useState<ProductFormState | null>(null);
  const [newColourName, setNewColourName] = useState('');
  const [newColourHex, setNewColourHex] = useState('#141414');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [draggedPhotoIdx, setDraggedPhotoIdx] = useState<number | null>(null);
  const [dragOverPhotoIdx, setDragOverPhotoIdx] = useState<number | null>(null);
  const [failedUploadFiles, setFailedUploadFiles] = useState<File[]>([]);
  const [galleryDirty, setGalleryDirty] = useState(false);
  const [productUploadStatus, setProductUploadStatus] = useState<{
    type: 'idle' | 'uploading' | 'success' | 'error';
    message: string;
    progress?: string;
  }>({ type: 'idle', message: '' });
  const uploadInProgressRef = useRef(false);
  const adminGalleryScrollRef = useRef<HTMLDivElement | null>(null);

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
    visible: boolean;
    sortOrder: number;
  } | null>(null);

  // Banner editor modal
  const [bannerModal, setBannerModal] = useState<{
    isNew: boolean;
    id?: string;
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCtaLabel: string;
    primaryCtaRoute: PageRoute;
    secondaryCtaLabel: string;
    secondaryCtaRoute: PageRoute;
    theme: 'dark' | 'light';
    imageUrl: string;
    imagePublicId: string;
    active: boolean;
    sortOrder: number;
  } | null>(null);

  // Branding, Website Content & Policy local drafts
  const [brandTagline, setBrandTagline] = useState(brandSettings.brandTagline);
  const [footerNote, setFooterNote] = useState(brandSettings.footerNote || '');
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
  const [cloudinaryCheckResult, setCloudinaryCheckResult] = useState<string | null>(null);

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
  const subscribedCustomersCount = customers.filter(
    (c) => Boolean(c.marketingConsent) && !Boolean(c.unsubscribeStatus)
  ).length;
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
      notify(`Reordered campaign banner "${current.headline}".`);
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
    const defaultCat = categories[0];
    setSelectedPhotoIdx(0);
    setDraggedPhotoIdx(null);
    setDragOverPhotoIdx(null);
    setFailedUploadFiles([]);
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
      silhouette: defaultCat?.silhouette || 'formal-blazer',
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

    setSelectedPhotoIdx(0);
    setDraggedPhotoIdx(null);
    setDragOverPhotoIdx(null);
    setFailedUploadFiles([]);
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
      price: String(basePrice),
      salePrice: sale ? String(sale) : '',
      moq: String(prod.moq || 25),
      photos,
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

  const persistProductModal = async (publishOverride?: boolean) => {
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
      const cat =
        categories.find((c) => c.id === productModal.categoryId) || categories[0];
      await saveProductToFirestore(
        {
          productId: productModal.productId,
          name: productModal.name,
          slug: productModal.slug || slugify(productModal.name),
          sku: productModal.sku,
          description: productModal.description,
          categoryId: cat?.id || 'cat-1',
          categorySlug: cat?.slug || 'formal-uniforms',
          categoryName: cat?.name || 'Formal Uniforms',
          price: Number(productModal.price) || 0,
          salePrice: productModal.salePrice ? Number(productModal.salePrice) : null,
          moq: Number(productModal.moq) || 25,
          images: productModal.photos.map((p) => p.url),
          imagePublicIds: productModal.photos.map((p) => p.publicId),
          imageAngles: productModal.photos.map((p) => p.angle),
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

  const handleProductMultiImageUpload = async (filesInput: FileList | File[] | null) => {
    if (!filesInput || !productModal) return;
    const rawFiles = Array.isArray(filesInput) ? filesInput : Array.from(filesInput);
    if (!rawFiles.length) return;

    // Prevent duplicate uploads caused by rapid or repeated clicks
    if (uploadInProgressRef.current) return;

    const currentCount = productModal.photos.length;
    const remainingSlots = Math.max(0, 10 - currentCount);
    if (remainingSlots === 0) {
      const limitMsg = 'Maximum 10 original photographs allowed per product.';
      setProductUploadStatus({ type: 'error', message: limitMsg });
      notify(limitMsg);
      return;
    }

    uploadInProgressRef.current = true;
    setBusyAction('upload-product-images');
    setFailedUploadFiles([]);

    const selectedFiles = rawFiles.slice(0, remainingSlots);
    const failedFiles: File[] = [];
    const errorMessages: string[] = [];
    let uploadedCount = 0;
    let runningPhotoCount = currentCount;

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const fileCounter = `${i + 1} / ${selectedFiles.length}`;
        setProductUploadStatus({
          type: 'uploading',
          message: `Preparing "${file.name}" (${fileCounter})...`,
          progress: fileCounter,
        });

        try {
          const asset = await uploadImageToCloudinary('products', file, (info) => {
            const pctSuffix =
              typeof info.percent === 'number' ? ` · ${info.percent}%` : '';
            setProductUploadStatus({
              type: 'uploading',
              message: info.label,
              progress: `${fileCounter}${pctSuffix}`,
            });
          });
          if (!asset.url || !asset.publicId) {
            throw new Error(`Cloudinary did not return a valid image URL for "${file.name}".`);
          }

          uploadedCount += 1;
          runningPhotoCount = Math.min(10, runningPhotoCount + 1);
          const nextSelectedIdx = Math.max(0, runningPhotoCount - 1);

          setProductModal((prev) => {
            if (!prev) return prev;
            if (prev.photos.length >= 10) return prev;
            const defaultAngle =
              prev.photos.length === 0 ? 'Front View' : 'Other';
            const nextPhotos = [
              ...prev.photos,
              {
                url: asset.url,
                publicId: asset.publicId,
                angle: defaultAngle,
              },
            ].slice(0, 10);
            return {
              ...prev,
              photos: nextPhotos,
            };
          });
          setSelectedPhotoIdx(nextSelectedIdx);
          setGalleryDirty(true);
        } catch (fileErr) {
          failedFiles.push(file);
          const errMsg =
            fileErr instanceof Error
              ? fileErr.message
              : `Upload failed for "${file.name}".`;
          errorMessages.push(errMsg);
          console.error('[Product Image Upload Error]', errMsg);
        }
      }

      if (failedFiles.length > 0) {
        setFailedUploadFiles(failedFiles);
        const combinedError =
          uploadedCount > 0
            ? `Uploaded ${uploadedCount} photo(s), but ${failedFiles.length} failed: ${errorMessages[0]}`
            : errorMessages[0] || 'Cloudinary upload failed.';
        setProductUploadStatus({ type: 'error', message: combinedError });
        notify(combinedError);
      } else if (uploadedCount > 0) {
        const successMsg = `Uploaded ${uploadedCount} original photograph${
          uploadedCount === 1 ? '' : 's'
        } to Cloudinary. Click "Save to Firestore" to persist.`;
        setProductUploadStatus({ type: 'success', message: successMsg });
        notify(successMsg);
      }
    } finally {
      uploadInProgressRef.current = false;
      setBusyAction(null);
    }
  };

  const handleRemoveProductPhoto = async (index: number) => {
    if (!productModal) return;
    const target = productModal.photos[index];
    if (!target) return;
    const nextLength = Math.max(0, productModal.photos.length - 1);
    setBusyAction(`delete-photo-${index}`);
    try {
      if (target.publicId) {
        await deleteImageFromCloudinary(target.publicId);
      }
      setProductModal((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          photos: prev.photos.filter((_, i) => i !== index),
        };
      });
      setSelectedPhotoIdx((curr) => {
        if (nextLength === 0) return 0;
        if (curr >= nextLength) return nextLength - 1;
        if (curr > index) return curr - 1;
        return curr;
      });
      setGalleryDirty(true);
      const removedMsg = target.publicId
        ? 'Photograph removed and deleted from Cloudinary.'
        : 'Photograph removed from product.';
      setProductUploadStatus({ type: 'success', message: removedMsg });
      notify(removedMsg);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to delete photograph from Cloudinary.';
      setProductUploadStatus({ type: 'error', message: msg });
      notify(msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleReorderProductPhoto = (fromIndex: number, toIndex: number) => {
    if (!productModal) return;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= productModal.photos.length ||
      toIndex >= productModal.photos.length
    ) {
      return;
    }
    const copy = [...productModal.photos];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    setProductModal({ ...productModal, photos: copy });
    setSelectedPhotoIdx(toIndex);
    setGalleryDirty(true);
  };

  const handleMoveProductPhoto = (index: number, direction: -1 | 1) => {
    handleReorderProductPhoto(index, index + direction);
  };

  const handleSetMainProductPhoto = (index: number) => {
    if (index <= 0) return;
    handleReorderProductPhoto(index, 0);
    setProductUploadStatus({
      type: 'success',
      message: 'Updated 1st (Main) product photograph. Click Save to persist order.',
    });
  };

  const scrollAdminGallery = (direction: -1 | 1) => {
    if (!adminGalleryScrollRef.current) return;
    adminGalleryScrollRef.current.scrollBy({ left: direction * 260, behavior: 'smooth' });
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
    setBusyAction('save-category');
    try {
      await saveCategoryToFirestore(
        {
          id: categoryModal.id,
          name: categoryModal.name,
          slug: categoryModal.slug || slugify(categoryModal.name),
          shortDesc: categoryModal.shortDesc,
          fabricFocus: categoryModal.fabricFocus,
          moqNote: categoryModal.moqNote,
          silhouette: categoryModal.silhouette,
          swatchHex: categoryModal.swatchHex,
          imageUrl: categoryModal.imageUrl || undefined,
          imagePublicId: categoryModal.imagePublicId || undefined,
          visible: categoryModal.visible,
          sortOrder: categoryModal.sortOrder,
        },
        categoryModal.isNew
      );
      setCategoryModal(null);
      notify(categoryModal.isNew ? 'Category added to Firestore.' : 'Category updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save category.');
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
      notify(`Deleted category ${cat.name}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete category.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerModal || !bannerModal.headline.trim()) return;
    setBusyAction('save-banner');
    try {
      await saveBannerToFirestore(
        {
          id: bannerModal.id,
          kicker: bannerModal.kicker,
          headline: bannerModal.headline,
          subheadline: bannerModal.subheadline,
          primaryCtaLabel: bannerModal.primaryCtaLabel,
          primaryCtaRoute: bannerModal.primaryCtaRoute,
          secondaryCtaLabel: bannerModal.secondaryCtaLabel,
          secondaryCtaRoute: bannerModal.secondaryCtaRoute,
          theme: bannerModal.theme,
          imageUrl: bannerModal.imageUrl || undefined,
          imagePublicId: bannerModal.imagePublicId || undefined,
          active: bannerModal.active,
          sortOrder: bannerModal.sortOrder,
        },
        bannerModal.isNew
      );
      setBannerModal(null);
      notify(bannerModal.isNew ? 'Homepage banner published.' : 'Homepage banner updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save banner.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteBanner = async (ban: HeroBanner) => {
    setBusyAction(`delete-banner-${ban.id}`);
    try {
      if (ban.imagePublicId) {
        try {
          await deleteImageFromCloudinary(ban.imagePublicId);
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

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusyAction('upload-logo');
    try {
      const previousPublicId = brandSettings.logoPublicId;
      const asset = await uploadImageToCloudinary('branding', file);
      await saveSiteContentDoc('branding', {
        logoUrl: asset.url,
        logoPublicId: asset.publicId,
        brandTagline,
      });
      if (previousPublicId && previousPublicId !== asset.publicId) {
        try {
          await deleteImageFromCloudinary(previousPublicId);
        } catch {
          // Non-fatal cleanup
        }
      }
      notify('Company logo uploaded to Cloudinary and synced live.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevertLogo = async () => {
    setBusyAction('delete-logo');
    try {
      if (brandSettings.logoPublicId) {
        await deleteImageFromCloudinary(brandSettings.logoPublicId);
      }
      await saveSiteContentDoc('branding', {
        logoUrl: null,
        logoPublicId: null,
        brandTagline,
      });
      notify('Logo removed from Cloudinary and reverted to typographic wordmark.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove logo.');
    } finally {
      setBusyAction(null);
    }
  };

  const currentTabLabel =
    SIDEBAR_ITEMS.find((s) => s.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F5F5F5] text-black flex">
      {/* Dark Monochrome Admin Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#0A0A0A] text-white flex-col justify-between shrink-0 border-r border-white/10">
        <div>
          <div className="h-16 px-6 flex items-center border-b border-white/10">
            <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="sm" />
          </div>
          <div className="px-3.5 py-5">
            <p className="px-3 mb-2 text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
              CHOUDHARY &amp; SONS · Admin
            </p>
            <nav className="space-y-0.5">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-black'
                        : 'text-neutral-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-3 whitespace-nowrap">
                      <Icon className="w-4 h-4 stroke-[1.75]" />
                      {item.label}
                    </span>
                    {item.id === 'enquiries' && newEnquiriesCount > 0 && (
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? 'text-black font-semibold' : 'text-white'
                        }`}
                      >
                        {newEnquiriesCount}
                      </span>
                    )}
                    {item.id === 'orders' && pendingOrdersCount > 0 && (
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? 'text-black font-semibold' : 'text-white'
                        }`}
                      >
                        {pendingOrdersCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="px-2 pb-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
              Signed in as Admin
            </p>
            <p className="mt-0.5 text-[11px] text-neutral-300 truncate">{adminEmail}</p>
          </div>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full py-2.5 px-3 border border-white/20 text-xs font-medium text-white hover:bg-white/10 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="w-full py-2.5 px-3 bg-white/10 text-xs font-medium text-neutral-200 hover:bg-white hover:text-black transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpenMobile(false)} />
          <aside className="relative z-10 w-64 bg-[#0A0A0A] text-white h-full flex flex-col justify-between p-5 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="sm" />
                <button
                  type="button"
                  onClick={() => setSidebarOpenMobile(false)}
                  aria-label="Close admin menu"
                  className="p-1.5 text-neutral-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setSidebarOpenMobile(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium ${
                        activeTab === item.id ? 'bg-white text-black' : 'text-neutral-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="pt-4 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={onExitAdmin}
                className="w-full py-2.5 border border-white/25 text-xs text-white"
              >
                View Storefront
              </button>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="w-full py-2.5 bg-white text-black text-xs font-semibold"
              >
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 sm:h-16 bg-white border-b border-[#E5E5E5] px-3 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpenMobile(true)}
              aria-label="Open admin menu"
              className="lg:hidden w-9 h-9 shrink-0 inline-flex items-center justify-center border border-[#E5E5E5]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-neutral-500 min-w-0 truncate">
              <span className="hidden sm:inline font-mono uppercase tracking-[0.12em]">/admin</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-black truncate">{currentTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {activeTab === 'products' && (
              <button
                type="button"
                onClick={openAddProductModal}
                className="px-2.5 sm:px-4 py-2 bg-black text-white text-[11px] sm:text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            )}
            {activeTab === 'categories' && (
              <button
                type="button"
                onClick={() =>
                  setCategoryModal({
                    isNew: true,
                    name: '',
                    slug: '',
                    shortDesc: '',
                    fabricFocus: '',
                    moqNote: 'Single sets & bulk from 25 units',
                    silhouette: 'formal-blazer',
                    swatchHex: '#141414',
                    imageUrl: '',
                    imagePublicId: '',
                    visible: true,
                    sortOrder: categories.length + 1,
                  })
                }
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
                    kicker: 'CHOUDHARY & SONS Campaign',
                    headline: '',
                    subheadline: '',
                    primaryCtaLabel: 'Explore Collection',
                    primaryCtaRoute: 'products',
                    secondaryCtaLabel: 'Request Bulk Quote',
                    secondaryCtaRoute: 'bulk-orders',
                    theme: 'dark',
                    imageUrl: '',
                    imagePublicId: '',
                    active: true,
                    sortOrder: banners.length + 1,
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
              className="px-2.5 sm:px-4 py-2 border border-black/20 text-[11px] sm:text-xs font-medium text-black hover:border-black whitespace-nowrap cursor-pointer"
            >
              <span className="hidden sm:inline">View </span>Storefront
            </button>
          </div>
        </header>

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
              <div>
                <h1 className="font-display text-2xl font-semibold text-black">
                  Categories Management
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  Add, edit, upload original category photography to Cloudinary (choudhary-sons/categories/), toggle visibility, or remove categories.
                </p>
              </div>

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
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {categories.map((cat, idx) => {
                    const count = products.filter((p) => p.categoryId === cat.id || p.categorySlug === cat.slug).length;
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
                              <div>
                                <h2 className="font-display text-base font-semibold text-black">
                                  {cat.name}
                                </h2>
                                <p className="text-[11px] font-mono text-neutral-500">
                                  /{cat.slug} · {count} styles · Order #{cat.sortOrder}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void handleMoveCategoryOrder(idx, -1)}
                                  aria-label={`Move ${cat.name} up`}
                                  className="p-1 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === categories.length - 1}
                                  onClick={() => void handleMoveCategoryOrder(idx, 1)}
                                  aria-label={`Move ${cat.name} down`}
                                  className="p-1 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void saveCategoryToFirestore(
                                      { ...cat, visible: !cat.visible },
                                      false
                                    ).then(() => notify('Category visibility updated.'))
                                  }
                                  className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer ${
                                    cat.visible
                                      ? 'bg-black text-white border-black'
                                      : 'bg-white text-neutral-500 border-[#DCDCDC]'
                                  }`}
                                >
                                  {cat.visible ? 'Visible' : 'Hidden'}
                                </button>
                              </div>
                            </div>
                            <p className="mt-2 text-xs text-neutral-600 line-clamp-2">
                              {cat.shortDesc}
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between text-xs">
                            <span className="text-[11px] text-neutral-500 truncate">
                              {cat.fabricFocus}
                            </span>
                            <div className="flex items-center gap-3 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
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
                                    visible: cat.visible,
                                    sortOrder: cat.sortOrder,
                                  })
                                }
                                className="font-medium text-black hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteCategory(cat)}
                                className="text-neutral-400 hover:text-black cursor-pointer"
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
                        <p className="text-xs text-neutral-700 leading-relaxed bg-[#F8F8F8] p-3.5 border border-[#EFEFEF]">
                          {selectedEnquiry.message}
                        </p>
                      </div>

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
                          onClick={() => setActiveTab('quotations')}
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
            />
          )}

          {/* 6. CUSTOMERS & MARKETING CONSENT DATABASE */}
          {activeTab === 'customers' && (
            <CustomersMarketingPanel
              customers={customers}
              orders={orders}
              brandSettings={brandSettings}
            />
          )}

          {/* 6B. EMAIL MARKETING CAMPAIGNS */}
          {activeTab === 'campaigns' && (
            <EmailMarketingPanel
              adminEmail={adminEmail}
              customers={customers}
              products={products}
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
                  Upload original campaign photography to Cloudinary (choudhary-sons/banners/), edit headlines, descriptions, and button destinations live.
                </p>
              </div>

              <div className="space-y-4">
                {banners.map((ban, idx) => (
                  <div
                    key={ban.id}
                    className="bg-white border border-[#E5E5E5] p-5 flex flex-col md:flex-row md:items-center justify-between gap-5"
                  >
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div
                        className={`w-28 h-20 shrink-0 border border-[#E5E5E5] overflow-hidden flex items-center justify-center ${
                          ban.theme === 'dark' ? 'bg-black text-white' : 'bg-[#F8F8F8] text-black'
                        }`}
                      >
                        {ban.imageUrl ? (
                          <img
                            src={ban.imageUrl}
                            alt={ban.headline}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[10px] font-mono uppercase">{ban.theme}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono uppercase text-neutral-500">
                          {ban.kicker} · Order #{ban.sortOrder}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-semibold text-black">
                          {ban.headline}
                        </h3>
                        <p className="mt-1 text-xs text-neutral-600 line-clamp-2">
                          {ban.subheadline}
                        </p>
                        <p className="mt-2 text-[11px] font-mono text-neutral-500">
                          CTA 1: {ban.primaryCtaLabel} ({ban.primaryCtaRoute}) · CTA 2:{' '}
                          {ban.secondaryCtaLabel} ({ban.secondaryCtaRoute})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveBannerOrder(idx, -1)}
                        aria-label={`Move ${ban.headline} up`}
                        className="p-1.5 border border-[#E5E5E5] text-neutral-500 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === banners.length - 1}
                        onClick={() => void handleMoveBannerOrder(idx, 1)}
                        aria-label={`Move ${ban.headline} down`}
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
                        {ban.active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBannerModal({
                            isNew: false,
                            id: ban.id,
                            kicker: ban.kicker,
                            headline: ban.headline,
                            subheadline: ban.subheadline,
                            primaryCtaLabel: ban.primaryCtaLabel,
                            primaryCtaRoute: ban.primaryCtaRoute,
                            secondaryCtaLabel: ban.secondaryCtaLabel,
                            secondaryCtaRoute: ban.secondaryCtaRoute,
                            theme: ban.theme,
                            imageUrl: ban.imageUrl || '',
                            imagePublicId: ban.imagePublicId || '',
                            active: ban.active,
                            sortOrder: ban.sortOrder,
                          })
                        }
                        className="px-3 py-1.5 border border-[#DCDCDC] text-xs hover:border-black cursor-pointer"
                      >
                        Edit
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
                ))}
              </div>
            </div>
          )}

          {/* 8. LOGO & BRANDING */}
          {activeTab === 'branding' && (
            <div className="space-y-6 max-w-3xl">
              <div>
                <h1 className="font-display text-2xl font-semibold text-black">
                  Logo &amp; Branding
                </h1>
                <p className="mt-1 text-xs text-neutral-500">
                  Upload your official CHOUDHARY &amp; SONS logo to Cloudinary (choudhary-sons/branding/). Original artwork is preserved with no modification.
                </p>
              </div>

              <div className="bg-white border border-[#E5E5E5] p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-6 bg-[#F8F8F8] border border-[#E5E5E5] flex flex-col items-center justify-center min-h-[120px] gap-2">
                    <span className="text-[10px] font-mono uppercase text-neutral-400">
                      Light Surface Preview
                    </span>
                    <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="dark" size="lg" />
                  </div>
                  <div className="p-6 bg-black border border-black flex flex-col items-center justify-center min-h-[120px] gap-2">
                    <span className="text-[10px] font-mono uppercase text-neutral-500">
                      Dark Footer Preview
                    </span>
                    <BrandLogo logoDataUrl={brandSettings.logoDataUrl} variant="light" size="lg" />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-5 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'upload-logo'
                        ? 'Uploading to Cloudinary...'
                        : 'Upload Company Logo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const pickedFile = e.target.files?.[0];
                        e.target.value = '';
                        void handleLogoUpload(pickedFile);
                      }}
                    />
                  </label>
                  {brandSettings.logoDataUrl && (
                    <button
                      type="button"
                      disabled={busyAction === 'delete-logo'}
                      onClick={() => void handleRevertLogo()}
                      className="px-4 py-2.5 border border-[#DCDCDC] text-xs hover:border-black cursor-pointer"
                    >
                      {busyAction === 'delete-logo' ? 'Removing...' : 'Remove & Revert to Wordmark'}
                    </button>
                  )}
                </div>

                <div className="pt-5 border-t border-[#EFEFEF] space-y-3">
                  <label className="block text-xs font-medium text-black">
                    Footer Brand Description / Tagline
                  </label>
                  <textarea
                    rows={3}
                    value={brandTagline}
                    onChange={(e) => setBrandTagline(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                  <label className="block text-xs font-medium text-black pt-1">
                    Footer Note (Manufacturing / Compliance Notice)
                  </label>
                  <input
                    type="text"
                    value={footerNote}
                    onChange={(e) => setFooterNote(e.target.value)}
                    placeholder="e.g., Direct institutional & corporate apparel manufacturing across India."
                    className="w-full px-3.5 py-2 text-sm border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void saveSiteContentDoc('branding', {
                        logoUrl: brandSettings.logoDataUrl,
                        logoPublicId: brandSettings.logoPublicId || null,
                        brandTagline,
                        footerNote,
                      }).then(() => notify('Branding settings saved to Firestore.'))
                    }
                    className="px-6 py-2.5 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                  >
                    Save Branding Copy
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 8B. THEME & ANIMATION STUDIO */}
          {activeTab === 'theme-studio' && (
            <ThemeAnimationStudioPanel
              brandSettings={brandSettings}
              products={products}
              onPreviewLiveStorefront={onExitAdmin}
              onNotify={notify}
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
              <div className="bg-white border border-[#E5E5E5] p-6 space-y-3 text-xs">
                <h2 className="font-display text-base font-semibold text-black">
                  Firebase &amp; Cloudinary Environment
                </h2>
                <p className="text-neutral-600">
                  Firebase Project ID:{' '}
                  <span className="font-mono text-black">{firebaseProjectInfo.projectId}</span>
                </p>
                <p className="text-neutral-600">
                  Firestore Database:{' '}
                  <span className="font-mono text-black">{firebaseProjectInfo.firestoreDatabaseId}</span>
                </p>
                <p className="text-neutral-600">
                  Media Hosting:{' '}
                  <span className="font-mono text-black">
                    Cloudinary Signed Uploads (x56ktp1h · choudhary_sons_products)
                  </span>
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await testConnection();
                      setConnCheckResult(res.message);
                    }}
                    className="px-4 py-2 border border-black text-xs font-medium hover:bg-black hover:text-white cursor-pointer"
                  >
                    Test Firestore Connection
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setCloudinaryCheckResult('Checking Cloudinary connectivity & permissions...');
                      try {
                        const status = await checkCloudinaryStatus();
                        setCloudinaryCheckResult(
                          status.diagnosticMessage ||
                            (status.configured
                              ? `Cloudinary ready (${status.cloudName} · signed mode active).`
                              : 'Cloudinary API key/secret missing in server Secrets.')
                        );
                      } catch (err) {
                        setCloudinaryCheckResult(
                          err instanceof Error ? err.message : 'Cloudinary check failed.'
                        );
                      }
                    }}
                    className="px-4 py-2 border border-black text-xs font-medium hover:bg-black hover:text-white cursor-pointer"
                  >
                    Verify Cloudinary Signing
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'seed-db'}
                    onClick={() => void handleSeedDatabase()}
                    className="px-4 py-2 border border-[#DCDCDC] text-xs hover:border-black cursor-pointer"
                  >
                    Re-seed Sample Catalog
                  </button>
                </div>
                {connCheckResult && (
                  <p className="font-mono text-neutral-700">{connCheckResult}</p>
                )}
                {cloudinaryCheckResult && (
                  <p className="font-mono text-neutral-700">{cloudinaryCheckResult}</p>
                )}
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
                  <label className="block font-medium text-black mb-1">Category *</label>
                  <select
                    value={productModal.categoryId}
                    onChange={(e) =>
                      setProductModal({ ...productModal, categoryId: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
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
                  <label className="block font-medium text-black mb-1">
                    Studio Fallback Silhouette
                  </label>
                  <select
                    value={productModal.silhouette}
                    onChange={(e) =>
                      setProductModal({
                        ...productModal,
                        silhouette: e.target.value as GarmentSilhouette,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                  >
                    {SILHOUETTE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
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

                {/* Multi-Image Signed Upload + Horizontal Draggable Gallery (choudhary-sons/products/) */}
                <div className="sm:col-span-2 space-y-3 border border-[#E5E5E5] bg-[#FAFAFA] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label className="block font-semibold text-black">
                        Original Product Photography (Cloudinary Signed · choudhary-sons/products/)
                      </label>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        Upload up to 10 original photographs. Drag thumbnails or use Move Left / Right to reorder — the 1st photo is always the main storefront image.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {galleryDirty && (
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-mono uppercase">
                          Unsaved Changes
                        </span>
                      )}
                      <span className="text-[11px] font-mono font-semibold text-black px-2 py-0.5 bg-white border border-[#DCDCDC]">
                        {productModal.photos.length} / 10
                      </span>
                    </div>
                  </div>

                  {/* Upload Controls */}
                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      className={`inline-flex items-center gap-2 px-4 py-2 bg-black text-white cursor-pointer transition-colors ${
                        productModal.photos.length >= 10 || busyAction === 'upload-product-images'
                          ? 'opacity-50 pointer-events-none'
                          : 'hover:bg-neutral-800'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {busyAction === 'upload-product-images'
                          ? `Uploading Original Photos (${productUploadStatus.progress || '...'})`
                          : 'Upload Original Photographs'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={
                          productModal.photos.length >= 10 || busyAction === 'upload-product-images'
                        }
                        className="hidden"
                        onChange={(e) => {
                          const pickedFiles = e.target.files ? Array.from(e.target.files) : [];
                          e.target.value = '';
                          void handleProductMultiImageUpload(pickedFiles);
                        }}
                      />
                    </label>

                    {failedUploadFiles.length > 0 && busyAction !== 'upload-product-images' && (
                      <button
                        type="button"
                        onClick={() => void handleProductMultiImageUpload(failedUploadFiles)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-red-700 bg-white text-red-800 font-medium hover:bg-red-50 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Retry Failed Upload ({failedUploadFiles.length})</span>
                      </button>
                    )}
                  </div>

                  {/* Dedicated In-Modal Upload Status & Error Banner (never hidden behind modal) */}
                  {productUploadStatus.type !== 'idle' && (
                    <div
                      role={productUploadStatus.type === 'error' ? 'alert' : 'status'}
                      className={`p-3 border text-[11px] leading-relaxed flex items-start justify-between gap-3 ${
                        productUploadStatus.type === 'error'
                          ? 'bg-red-50 border-red-300 text-red-900'
                          : productUploadStatus.type === 'success'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-white border-black/20 text-black'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {productUploadStatus.type === 'error' ? (
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                        ) : (
                          <Check className="w-4 h-4 shrink-0 mt-0.5" />
                        )}
                        <span className="break-words">{productUploadStatus.message}</span>
                      </div>
                      {productUploadStatus.type !== 'uploading' && (
                        <button
                          type="button"
                          onClick={() => setProductUploadStatus({ type: 'idle', message: '' })}
                          aria-label="Dismiss upload message"
                          className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Selected Large Preview + Horizontal Scrollable Draggable Gallery */}
                  {productModal.photos.length > 0 && (() => {
                    const safePreviewIdx = Math.min(
                      selectedPhotoIdx,
                      productModal.photos.length - 1
                    );
                    const previewPhoto = productModal.photos[safePreviewIdx];
                    return (
                      <div className="space-y-3 pt-1">
                        {/* Large Selected Image Preview */}
                        {previewPhoto && (
                          <div className="bg-white border border-[#E0E0E0] p-3 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                            <div className="relative w-full sm:w-44 aspect-[3/4] bg-[#F4F4F4] border border-[#E5E5E5] overflow-hidden shrink-0">
                              <img
                                src={previewPhoto.url}
                                alt={`${productModal.name || 'Product'} — ${previewPhoto.angle}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-center"
                              />
                              <span className="absolute top-2 left-2 px-2 py-0.5 bg-black text-white text-[10px] font-mono uppercase">
                                {formatOrdinalPosition(safePreviewIdx)}
                                {safePreviewIdx === 0 ? ' · Main' : ''}
                              </span>
                            </div>

                            <div className="flex-1 w-full space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-[10px] font-mono uppercase tracking-[0.12em] text-neutral-500">
                                    Selected Preview ({safePreviewIdx + 1} of{' '}
                                    {productModal.photos.length})
                                  </p>
                                  <p className="mt-0.5 text-sm font-semibold text-black">
                                    {formatOrdinalPosition(safePreviewIdx)} Photograph —{' '}
                                    {previewPhoto.angle}
                                  </p>
                                </div>
                                {safePreviewIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetMainProductPhoto(safePreviewIdx)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-black text-black text-[11px] font-medium hover:bg-black hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Star className="w-3 h-3" />
                                    <span>Set as 1st (Main Image)</span>
                                  </button>
                                )}
                              </div>

                              <div>
                                <label className="block text-[11px] font-medium text-neutral-700 mb-1">
                                  Angle / View Label
                                </label>
                                <select
                                  aria-label="Selected photograph angle label"
                                  value={previewPhoto.angle}
                                  onChange={(e) => {
                                    const nextAngle = e.target.value;
                                    setProductModal({
                                      ...productModal,
                                      photos: productModal.photos.map((p, i) =>
                                        i === safePreviewIdx ? { ...p, angle: nextAngle } : p
                                      ),
                                    });
                                    setGalleryDirty(true);
                                  }}
                                  className="w-full sm:max-w-xs px-2.5 py-1.5 text-xs border border-[#D4D4D4] bg-white focus:border-black focus:outline-none"
                                >
                                  {PRODUCT_IMAGE_ANGLES.map((angle) => (
                                    <option key={angle} value={angle}>
                                      {angle}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={safePreviewIdx === 0}
                                  onClick={() => setSelectedPhotoIdx((i) => Math.max(0, i - 1))}
                                  className="px-2.5 py-1 border border-[#D4D4D4] bg-white text-[11px] disabled:opacity-35 hover:border-black inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                  <span>Prev Preview</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={safePreviewIdx === productModal.photos.length - 1}
                                  onClick={() =>
                                    setSelectedPhotoIdx((i) =>
                                      Math.min(productModal.photos.length - 1, i + 1)
                                    )
                                  }
                                  className="px-2.5 py-1 border border-[#D4D4D4] bg-white text-[11px] disabled:opacity-35 hover:border-black inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Next Preview</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Horizontal Scrollable Thumbnail Strip with Left / Right Arrows + Drag-and-Drop */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-neutral-600">
                              Horizontal Gallery — Drag to Reorder or Use Arrows
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => scrollAdminGallery(-1)}
                                aria-label="Scroll gallery left"
                                className="w-7 h-7 border border-[#D4D4D4] bg-white inline-flex items-center justify-center hover:border-black cursor-pointer"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => scrollAdminGallery(1)}
                                aria-label="Scroll gallery right"
                                className="w-7 h-7 border border-[#D4D4D4] bg-white inline-flex items-center justify-center hover:border-black cursor-pointer"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div
                            ref={adminGalleryScrollRef}
                            className="flex items-stretch gap-3 overflow-x-auto scroll-smooth pb-2 pt-0.5"
                          >
                            {productModal.photos.map((photo, idx) => {
                              const isSelected = safePreviewIdx === idx;
                              const isDragOver =
                                dragOverPhotoIdx === idx && draggedPhotoIdx !== idx;
                              return (
                                <div
                                  key={`${photo.url}-${idx}`}
                                  draggable
                                  onDragStart={() => setDraggedPhotoIdx(idx)}
                                  onDragOver={(e) => {
                                    e.preventDefault();
                                    if (dragOverPhotoIdx !== idx) {
                                      setDragOverPhotoIdx(idx);
                                    }
                                  }}
                                  onDragLeave={() => {
                                    if (dragOverPhotoIdx === idx) {
                                      setDragOverPhotoIdx(null);
                                    }
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    if (draggedPhotoIdx !== null) {
                                      handleReorderProductPhoto(draggedPhotoIdx, idx);
                                    }
                                    setDraggedPhotoIdx(null);
                                    setDragOverPhotoIdx(null);
                                  }}
                                  onDragEnd={() => {
                                    setDraggedPhotoIdx(null);
                                    setDragOverPhotoIdx(null);
                                  }}
                                  className={`w-40 sm:w-44 shrink-0 bg-white flex flex-col transition-all ${
                                    isSelected
                                      ? 'border-2 border-black shadow-sm'
                                      : 'border border-[#DCDCDC] hover:border-neutral-500'
                                  } ${isDragOver ? 'ring-2 ring-black ring-offset-2' : ''} ${
                                    draggedPhotoIdx === idx ? 'opacity-50' : ''
                                  }`}
                                >
                                  {/* Drag Handle + Position Bar */}
                                  <div className="px-2 py-1 bg-[#F8F8F8] border-b border-[#EFEFEF] flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-black">
                                      <GripVertical className="w-3 h-3 text-neutral-400" />
                                      <span>{formatOrdinalPosition(idx)}</span>
                                      {idx === 0 && (
                                        <span className="ml-0.5 px-1 py-0.2 bg-black text-white text-[9px] uppercase">
                                          Main
                                        </span>
                                      )}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={busyAction === `delete-photo-${idx}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void handleRemoveProductPhoto(idx);
                                      }}
                                      className="w-5 h-5 text-neutral-500 hover:bg-black hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                                      aria-label={`Remove ${formatOrdinalPosition(idx)} photograph`}
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>

                                  {/* Clickable Thumbnail */}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedPhotoIdx(idx)}
                                    className="relative aspect-[3/4] w-full bg-[#F4F4F4] overflow-hidden cursor-pointer text-left"
                                  >
                                    <img
                                      src={photo.url}
                                      alt={`${productModal.name || 'Product'} — ${photo.angle}`}
                                      referrerPolicy="no-referrer"
                                      draggable={false}
                                      className="w-full h-full object-cover object-center"
                                    />
                                  </button>

                                  {/* Angle Label + Reorder Controls */}
                                  <div className="p-2 space-y-1.5 bg-white border-t border-[#EFEFEF]">
                                    <p
                                      className="text-[10px] font-medium text-black truncate"
                                      title={photo.angle}
                                    >
                                      {photo.angle}
                                    </p>
                                    <select
                                      aria-label={`Angle label for ${formatOrdinalPosition(idx)} photograph`}
                                      value={photo.angle}
                                      onChange={(e) => {
                                        const nextAngle = e.target.value;
                                        setProductModal({
                                          ...productModal,
                                          photos: productModal.photos.map((p, i) =>
                                            i === idx ? { ...p, angle: nextAngle } : p
                                          ),
                                        });
                                        setGalleryDirty(true);
                                      }}
                                      className="w-full px-1.5 py-1 text-[10px] font-mono border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                                    >
                                      {PRODUCT_IMAGE_ANGLES.map((angle) => (
                                        <option key={angle} value={angle}>
                                          {angle}
                                        </option>
                                      ))}
                                    </select>

                                    <div className="flex items-center justify-between gap-1">
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => handleMoveProductPhoto(idx, -1)}
                                        aria-label="Move photo left"
                                        title="Move Left"
                                        className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                                      >
                                        <ChevronLeft className="w-3 h-3" />
                                      </button>
                                      {idx > 0 ? (
                                        <button
                                          type="button"
                                          onClick={() => handleSetMainProductPhoto(idx)}
                                          title="Make 1st (Main Image)"
                                          className="px-1.5 py-1 border border-[#E0E0E0] text-[9px] font-mono uppercase hover:border-black hover:bg-black hover:text-white cursor-pointer"
                                        >
                                          1st
                                        </button>
                                      ) : (
                                        <span className="px-1.5 py-1 text-[9px] font-mono uppercase text-neutral-500">
                                          Cover
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        disabled={idx === productModal.photos.length - 1}
                                        onClick={() => handleMoveProductPhoto(idx, 1)}
                                        aria-label="Move photo right"
                                        title="Move Right"
                                        className="flex-1 py-1 border border-[#E0E0E0] flex items-center justify-center disabled:opacity-30 hover:border-black cursor-pointer"
                                      >
                                        <ChevronRight className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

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

                {/* Colours */}
                <div className="sm:col-span-2 space-y-2">
                  <label className="block font-medium text-black">Colour Swatches</label>
                  <div className="flex flex-wrap gap-2">
                    {productModal.colours.map((col, idx) => (
                      <div
                        key={`${col.name}-${idx}`}
                        className="inline-flex items-center gap-2 px-2.5 py-1 border border-[#DCDCDC]"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span>{col.name}</span>
                        {productModal.colours.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductModal({
                                ...productModal,
                                colours: productModal.colours.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-neutral-400 hover:text-black cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newColourHex}
                      onChange={(e) => setNewColourHex(e.target.value)}
                      className="w-9 h-8 border border-[#D4D4D4] cursor-pointer"
                    />
                    <input
                      type="text"
                      value={newColourName}
                      onChange={(e) => setNewColourName(e.target.value)}
                      placeholder="Colour name (e.g., Charcoal Slate)"
                      className="flex-1 px-3 py-1.5 border border-[#D4D4D4]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newColourName.trim()) return;
                        setProductModal({
                          ...productModal,
                          colours: [
                            ...productModal.colours,
                            { name: newColourName.trim(), hex: newColourHex },
                          ],
                        });
                        setNewColourName('');
                      }}
                      className="px-3 py-1.5 border border-black text-black cursor-pointer"
                    >
                      Add Colour
                    </button>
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
                      slug: categoryModal.isNew ? slugify(e.target.value) : categoryModal.slug,
                    })
                  }
                  className="w-full px-3 py-2 border border-[#D4D4D4]"
                />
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
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={categoryModal.visible}
                  onChange={(e) =>
                    setCategoryModal({ ...categoryModal, visible: e.target.checked })
                  }
                />
                <span>Visible on public storefront</span>
              </label>
              <div className="pt-4 border-t border-[#EFEFEF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCategoryModal(null)}
                  className="px-4 py-2 border border-[#DCDCDC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-black text-white font-semibold cursor-pointer"
                >
                  Save Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BANNER ADD / EDIT MODAL */}
      {bannerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="fixed inset-0" onClick={() => setBannerModal(null)} />
          <div className="relative z-10 w-full max-w-xl bg-white border border-black/15 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#EFEFEF]">
              <h2 className="font-display text-lg font-semibold">
                {bannerModal.isNew ? 'Add Homepage Banner' : 'Edit Homepage Banner'}
              </h2>
              <button
                type="button"
                onClick={() => setBannerModal(null)}
                className="w-8 h-8 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBanner} className="mt-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Kicker Label</label>
                  <input
                    type="text"
                    value={bannerModal.kicker}
                    onChange={(e) => setBannerModal({ ...bannerModal, kicker: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Banner Surface Theme</label>
                  <select
                    value={bannerModal.theme}
                    onChange={(e) =>
                      setBannerModal({
                        ...bannerModal,
                        theme: e.target.value as 'dark' | 'light',
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                  >
                    <option value="dark">Black Monochrome</option>
                    <option value="light">Off-White Editorial</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Headline *</label>
                  <input
                    type="text"
                    required
                    value={bannerModal.headline}
                    onChange={(e) =>
                      setBannerModal({ ...bannerModal, headline: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={bannerModal.subheadline}
                    onChange={(e) =>
                      setBannerModal({ ...bannerModal, subheadline: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Primary Button Text</label>
                  <input
                    type="text"
                    value={bannerModal.primaryCtaLabel}
                    onChange={(e) =>
                      setBannerModal({ ...bannerModal, primaryCtaLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Primary Button Link</label>
                  <select
                    value={bannerModal.primaryCtaRoute}
                    onChange={(e) =>
                      setBannerModal({
                        ...bannerModal,
                        primaryCtaRoute: e.target.value as PageRoute,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                  >
                    {ROUTE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Secondary Button Text</label>
                  <input
                    type="text"
                    value={bannerModal.secondaryCtaLabel}
                    onChange={(e) =>
                      setBannerModal({ ...bannerModal, secondaryCtaLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Secondary Button Link</label>
                  <select
                    value={bannerModal.secondaryCtaRoute}
                    onChange={(e) =>
                      setBannerModal({
                        ...bannerModal,
                        secondaryCtaRoute: e.target.value as PageRoute,
                      })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] bg-white"
                  >
                    {ROUTE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block font-medium">
                    Banner Background Photo (Cloudinary · choudhary-sons/banners/)
                  </label>
                  {bannerModal.imageUrl && (
                    <div className="w-full max-w-xs aspect-[16/9] border border-[#E5E5E5] bg-[#F8F8F8] overflow-hidden">
                      <img
                        src={bannerModal.imageUrl}
                        alt={bannerModal.headline || 'Banner preview'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] hover:border-black cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {busyAction === 'upload-banner-image'
                          ? 'Uploading...'
                          : bannerModal.imageUrl
                            ? 'Replace Banner Image'
                            : 'Upload Banner Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setBusyAction('upload-banner-image');
                          try {
                            const prevPublicId = bannerModal.imagePublicId;
                            const asset = await uploadImageToCloudinary('banners', file);
                            if (prevPublicId && prevPublicId !== asset.publicId) {
                              try {
                                await deleteImageFromCloudinary(prevPublicId);
                              } catch {
                                // Non-fatal cleanup
                              }
                            }
                            setBannerModal({
                              ...bannerModal,
                              imageUrl: asset.url,
                              imagePublicId: asset.publicId,
                            });
                            notify('Banner photograph uploaded to Cloudinary.');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Upload failed.');
                          } finally {
                            setBusyAction(null);
                          }
                        }}
                      />
                    </label>
                    {bannerModal.imageUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (bannerModal.imagePublicId) {
                              await deleteImageFromCloudinary(bannerModal.imagePublicId);
                            }
                            setBannerModal({
                              ...bannerModal,
                              imageUrl: '',
                              imagePublicId: '',
                            });
                            notify('Banner image removed.');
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
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bannerModal.active}
                  onChange={(e) => setBannerModal({ ...bannerModal, active: e.target.checked })}
                />
                <span>Active on Homepage</span>
              </label>
              <div className="pt-4 border-t border-[#EFEFEF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBannerModal(null)}
                  className="px-4 py-2 border border-[#DCDCDC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-black text-white font-semibold cursor-pointer"
                >
                  Save Banner
                </button>
              </div>
            </form>
          </div>
        </div>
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
    </div>
  );
};
