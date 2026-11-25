export type CategorySlug = string;

export type GarmentSilhouette =
  | 'formal-blazer'
  | 'poplin-shirt'
  | 'corporate-overshirt'
  | 'executive-suit'
  | 'industrial-coverall'
  | 'chore-jacket'
  | 'technician-set'
  | 'utility-polo'
  | 'chef-coat'
  | 'hospitality-vest'
  | 'medical-scrubs'
  | 'lab-coat'
  | 'custom-polo'
  | 'custom-softshell';

export interface ProductColor {
  name: string;
  hex: string;
  accentHex?: string;
}

export interface Product {
  id: string;
  productId: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  categoryId: string;
  categorySlug: CategorySlug;
  categoryName: string;
  price: number;
  salePrice?: number | null;
  compareAtPrice?: number;
  moq: number;
  images: string[];
  imagePublicIds?: string[];
  imageAngles?: string[];
  imageUrl?: string;
  sizes: string[];
  colours: ProductColor[];
  colors: ProductColor[];
  fabric: string;
  gsm: string;
  fit: string;
  features: string[];
  careInstructions: string[];
  silhouette: GarmentSilhouette;
  stock: number;
  stockCount: number;
  featured: boolean;
  published: boolean;
  inStock: boolean;
  tag?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  shortDesc: string;
  fabricFocus: string;
  moqNote: string;
  silhouette: GarmentSilhouette;
  swatchHex: string;
  visible: boolean;
  active: boolean;
  sortOrder: number;
  imageUrl?: string;
  imagePublicId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  sku: string;
  categoryName: string;
  price: number;
  color: ProductColor;
  size: string;
  quantity: number;
  silhouette: GarmentSilhouette;
  imageUrl?: string;
}

export interface HeroBanner {
  id: string;
  kicker: string;
  headline: string;
  subheadline: string;
  primaryCtaLabel: string;
  primaryCtaRoute: PageRoute;
  secondaryCtaLabel: string;
  secondaryCtaRoute: PageRoute;
  theme: 'dark' | 'light';
  active: boolean;
  sortOrder: number;
  imageUrl?: string;
  imagePublicId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus = 'Pending' | 'In Production' | 'Dispatched' | 'Delivered' | 'Cancelled';
export type PaymentStatus = 'Unpaid' | 'Pending Verification' | 'Paid' | 'Refunded';

export interface Order {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  organization: string;
  deliveryAddress?: string;
  type: 'Retail' | 'B2B Bulk';
  itemsSummary: string;
  totalUnits: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  date: string;
  createdAt?: string;
  updatedAt?: string;
}

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Quotation Sent'
  | 'Negotiation'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled';

export interface Enquiry {
  id: string;
  enquiryId: string;
  source: 'Bulk Orders' | 'Contact';
  companyName: string;
  contactName: string;
  contactPerson: string;
  email: string;
  phone: string;
  industry: string;
  category: string;
  productRequirement: string;
  estimatedQuantity: string;
  quantity: string;
  customisation: string;
  customisationDetails: string;
  timeline: string;
  notes: string;
  message: string;
  internalNotes?: string;
  customerUid?: string;
  status: EnquiryStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  fullName?: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isDefault?: boolean;
}

export interface CustomerProfile {
  uid: string;
  name: string;
  fullName?: string;
  email: string;
  phone: string;
  orderCount: number;
  marketingConsent?: boolean;
  consentTimestamp?: string | null;
  unsubscribeStatus?: boolean;
  unsubscribedAt?: string | null;
  unsubscribeToken?: string;
  addresses?: SavedAddress[];
  wishlist?: string[];
  createdAt: string;
  updatedAt?: string;
}

export type CampaignType =
  | 'New Product Launch'
  | 'Festival Offer'
  | 'Seasonal Collection'
  | 'Exclusive Discount'
  | 'Bulk Institutional Offer'
  | 'Catalogue Announcement'
  | 'Brand Update';

export type CampaignStatus = 'Draft' | 'Test Sent' | 'Sent' | 'Failed';

export interface EmailCampaign {
  id: string;
  campaignId: string;
  title: string;
  type: CampaignType;
  subject: string;
  previewText: string;
  heading: string;
  bodyText: string;
  featuredProductIds: string[];
  ctaLabel: string;
  ctaUrl: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  status: CampaignStatus;
  providerUsed?: string;
  lastError?: string;
  createdAt: string;
  sentAt?: string | null;
  updatedAt?: string;
}

export interface UnsubscribeEvent {
  id: string;
  eventId: string;
  uid: string;
  email?: string;
  source: 'email-link' | 'unsubscribe-link' | 'account-preferences' | 'admin';
  createdAt: string;
}

export type QuotationStatus =
  | 'Draft'
  | 'Sent'
  | 'Accepted'
  | 'Revised'
  | 'Expired'
  | 'Cancelled';

export interface QuotationItem {
  productId?: string;
  sku?: string;
  description: string;
  specification?: string;
  quantity: number;
  unitPrice: number;
  lineTotal?: number;
}

export interface Quotation {
  id: string;
  quotationId: string;
  quoteNumber: string;
  enquiryId?: string;
  customerUid?: string;
  customerName: string;
  companyName: string;
  customerEmail: string;
  customerPhone: string;
  items: QuotationItem[];
  subtotal: number;
  discountPercent?: number;
  discountAmount: number;
  discountNote?: string;
  taxLabel: string;
  taxPercent: number;
  taxAmount: number;
  grandTotal: number;
  notes: string;
  validUntil: string;
  status: QuotationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  name: string;
  role: 'admin';
  createdAt: string;
}

export interface IndustrySector {
  id: string;
  name: string;
  summary: string;
  recommendedCategory: CategorySlug;
  garments: string[];
  silhouette: GarmentSilhouette;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  role: string;
  organization: string;
  programScale: string;
}

export type ThemePresetId =
  | 'elite-black'
  | 'pure-white'
  | 'luxury-gold'
  | 'corporate-blue';

export type AnimationPresetId =
  | 'elegant-fade'
  | 'staggered-reveal'
  | 'luxury-motion'
  | 'smooth-slide'
  | 'minimal-motion';

export interface BrandSettings {
  logoDataUrl: string | null;
  logoPublicId?: string | null;
  brandTagline: string;
  aboutTitle: string;
  aboutLead: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  workingHours: string;
  currencySymbol: string;
  defaultMoq: number;
  footerNote?: string;
  privacyPolicy?: string;
  shippingPolicy?: string;
  returnsPolicy?: string;
  defaultTaxLabel?: string;
  defaultTaxPercent?: number;
  themePreset?: ThemePresetId;
  animationPreset?: AnimationPresetId;
}

export type PageRoute =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'categories'
  | 'industries'
  | 'bulk-orders'
  | 'about'
  | 'contact'
  | 'login'
  | 'register'
  | 'account'
  | 'email-preferences'
  | 'unsubscribe'
  | 'admin-login'
  | 'admin';

export type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'enquiries'
  | 'quotations'
  | 'customers'
  | 'campaigns'
  | 'banners'
  | 'branding'
  | 'theme-studio'
  | 'content'
  | 'settings';
