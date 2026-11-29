export type CategorySlug = string;

export type BuiltInGarmentSilhouette =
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

export type GarmentSilhouette = string;

export interface SilhouetteItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  previewImageUrl?: string;
  previewImagePublicId?: string;
  active: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductColor {
  name: string;
  hex: string;
  accentHex?: string;
}

export type ImageCropRatioPreset =
  | 'original'
  | '1:1'
  | '4:5'
  | '3:4'
  | '16:9'
  | 'custom';

export interface ImageCropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageFocalPoint {
  x: number;
  y: number;
}

export interface ProductImageEditConfig {
  cropRatio: ImageCropRatioPreset;
  cropArea: ImageCropArea;
  zoom: number;
  rotation: 0 | 90 | 180 | 270;
  flipHorizontal: boolean;
  flipVertical: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  focalPoint: ImageFocalPoint;
  mobileFocalPoint?: ImageFocalPoint;
  useSeparateMobilePosition?: boolean;
}

export interface ProductImageStudioItem {
  id: string;
  originalUrl: string;
  originalPublicId?: string;
  editedUrl: string;
  angle: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  isPrimary?: boolean;
  edit: ProductImageEditConfig;
  updatedAt?: string;
}

export type ProductDisplayFit = 'cover' | 'contain';

export type ProductDisplayAlignment =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'custom';

export interface ProductImageDisplaySettings {
  fit: ProductDisplayFit;
  alignment: ProductDisplayAlignment;
  backgroundColor: string;
  aspectRatio: '3/4' | '4/5' | '1/1' | '4/3' | 'auto';
  desktopPosition: ImageFocalPoint;
  mobilePosition: ImageFocalPoint;
  hoverBehavior: 'secondary-image' | 'zoom' | 'none';
  hoverImageIndex: number;
  galleryThumbnailMode: 'strip' | 'grid' | 'compact';
}

export interface ProductImageStudioConfig {
  version: 1;
  items: ProductImageStudioItem[];
  display: ProductImageDisplaySettings;
  updatedAt?: string;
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
  imageStudio?: ProductImageStudioConfig;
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
  isDefault?: boolean;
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

export type BannerLayoutMode =
  | 'image-only'
  | 'image-with-text'
  | 'text-overlay'
  | 'split'
  | 'full-hero'
  | 'horizontal-promo'
  | 'editorial-large'
  | 'three-panel'
  | 'four-panel'
  | 'text-only'
  | 'showcase'
  | 'custom-grid'
  | 'custom-aspect'
  | 'custom';

export type BannerImageFit = 'cover' | 'contain';
export type BannerImagePosition = 'center' | 'left' | 'right' | 'top' | 'bottom' | 'custom';
export type BannerAlign = 'left' | 'center' | 'right';
export type BannerVerticalPosition = 'top' | 'center' | 'bottom';
export type BannerFontFamily = 'display' | 'sans' | 'serif' | 'mono' | StudioFontId;
export type BannerFontWeight = '300' | '400' | '500' | '600' | '700' | '800' | '900';
export type BannerButtonStyle = 'solid' | 'outline' | 'text';
export type BannerButtonSize = 'sm' | 'md' | 'lg';
export type BannerButtonLayout = 'inline' | 'stacked';

export type BannerClickAction =
  | 'none'
  | 'entire-banner'
  | 'panels'
  | 'text-area'
  | 'buttons-only';

export type BannerDestinationType =
  | 'none'
  | 'home'
  | 'products'
  | 'product'
  | 'category'
  | 'collection'
  | 'custom-uniforms'
  | 'custom-uniform-studio'
  | 'bulk-orders'
  | 'about'
  | 'contact'
  | 'journal'
  | 'internal'
  | 'external';

export interface BannerDestination {
  type: BannerDestinationType;
  target: string; // route slug, category slug, product id, collection key, or https url
  label?: string;
  openInNewTab?: boolean;
}

export type BannerWidthMode = 'full-bleed' | 'contained' | 'custom';
export type BannerAspectRatio = 'auto' | '16/9' | '21/9' | '4/3' | '3/2' | '3/4' | '1/1';

export type BannerMotionMode =
  | 'static'
  | 'auto-carousel'
  | 'manual-carousel'
  | 'dots-carousel'
  | 'multi-panel-slider'
  | 'editorial-slider'
  | 'continuous-strip'
  | 'text-ticker'
  | 'product-slider';

export interface BannerMotionConfig {
  mode: BannerMotionMode;
  autoSlide: boolean;
  slideIntervalMs: number;
  transitionStyle: 'fade' | 'slide' | 'zoom-fade' | 'smooth-panel';
  showArrows: boolean;
  showDots: boolean;
  showCounter: boolean;
  pauseOnHover: boolean;
  enableSwipe: boolean;
  hoverZoom: boolean;
  textAnimation: 'none' | 'fade-up' | 'slide-in' | 'luxury-reveal';
  tickerSpeedSec?: number;
  tickerText?: string;
}

export interface BannerPanelConfig {
  id: string;
  imageUrl: string;
  imagePublicId?: string;
  altText?: string;
  kicker?: string;
  title?: string;
  subtitle?: string;
  ctaLabel?: string;
  overlayOpacity?: number;
  textColor?: string;
  fontFamily?: BannerFontFamily;
  isBold?: boolean;
  destination: BannerDestination;
}

export interface BannerImageConfig {
  visible: boolean;
  fit: BannerImageFit;
  position: BannerImagePosition;
  customX: number;
  customY: number;
  altText: string;
}

export interface BannerTextElementConfig {
  visible: boolean;
  text: string;
  fontFamily: BannerFontFamily;
  fontSize: string;
  fontWeight: BannerFontWeight;
  isBold?: boolean;
  isItalic?: boolean;
  textTransform?: 'none' | 'uppercase' | 'capitalize';
  color: string;
  letterSpacing: string;
  lineHeight: string;
  align: BannerAlign;
  verticalPosition: BannerVerticalPosition;
  maxWidth: string;
  textShadow: boolean;
}

export interface BannerTextsConfig {
  kicker: BannerTextElementConfig;
  headline: BannerTextElementConfig;
  description: BannerTextElementConfig;
  supportingText: BannerTextElementConfig;
  footerText: BannerTextElementConfig;
  promotionalText?: BannerTextElementConfig;
  extraLines?: BannerTextElementConfig[];
}

export interface BannerButtonConfig {
  id: string;
  enabled: boolean;
  label: string;
  destinationType: 'internal' | 'external' | BannerDestinationType;
  destination: string;
  style: BannerButtonStyle;
  bgColor: string;
  textColor: string;
  borderColor: string;
  size: BannerButtonSize;
  position: BannerAlign;
  order: number;
  isBold?: boolean;
}

export interface BannerLayoutConfig {
  mode: BannerLayoutMode;
  horizontalPosition: BannerAlign;
  verticalPosition: BannerVerticalPosition;
  contentAlign: BannerAlign;
  contentWidth: string;
  overlayOpacity: number;
  overlayColor: string;
  backgroundColor: string;
  textAreaBgEnabled: boolean;
  textAreaBgColor: string;
  textAreaBgOpacity: number;
  desktopHeight: number;
  tabletHeight: number;
  mobileHeight: number;
  widthMode?: BannerWidthMode;
  maxWidthPx?: number;
  aspectRatio?: BannerAspectRatio;
  sectionSpacingY?: number;
  borderRadius?: number;
  contentPaddingPx?: number;
  imageGapPx?: number;
}

export interface BannerResponsiveConfig {
  desktop: {
    headlineSize: string;
    descriptionSize: string;
    textPosition: BannerAlign;
    buttonLayout: BannerButtonLayout;
  };
  tablet: {
    customized: boolean;
    height: number;
    headlineSize: string;
    descriptionSize: string;
    contentAlign: BannerAlign;
    imageFit: BannerImageFit;
    imagePosition: BannerImagePosition;
    imageCustomX: number;
    imageCustomY: number;
  };
  mobile: {
    customized: boolean;
    height: number;
    headlineSize: string;
    descriptionSize: string;
    textAlign: BannerAlign;
    contentVerticalPosition: BannerVerticalPosition;
    contentHorizontalPosition: BannerAlign;
    buttonLayout: BannerButtonLayout;
    buttonSize: BannerButtonSize;
    imageFit: BannerImageFit;
    imagePosition: BannerImagePosition;
    imageCustomX: number;
    imageCustomY: number;
  };
}

export interface BannerConfig {
  version: 2;
  bannerName?: string;
  bannerType?: 'hero' | 'editorial' | 'promo' | 'campaign' | 'collection' | 'announcement' | 'custom';
  status?: 'draft' | 'published';
  tabletImageUrl?: string;
  tabletImagePublicId?: string;
  panels?: BannerPanelConfig[];
  clickAction?: BannerClickAction;
  bannerDestination?: BannerDestination;
  motion?: BannerMotionConfig;
  pageTargets?: PageDesignKey[];
  image: BannerImageConfig;
  texts: BannerTextsConfig;
  buttons: BannerButtonConfig[];
  layout: BannerLayoutConfig;
  responsive: BannerResponsiveConfig;
}

export interface BannerCarouselSettings {
  autoSlide: boolean;
  slideDurationMs: number;
  transitionStyle: 'fade' | 'slide';
  showArrows: boolean;
  showDots: boolean;
  pauseOnHover: boolean;
  pauseOnInteract: boolean;
  enableSwipe: boolean;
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
  mobileImageUrl?: string;
  mobileImagePublicId?: string;
  bannerConfig?: BannerConfig;
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus =
  | 'Pending'
  | 'Payment Confirmed'
  | 'Processing'
  | 'In Production'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Dispatched'
  | 'Cancellation Requested'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned';

export type PaymentStatus =
  | 'Unpaid'
  | 'Pending Verification'
  | 'Authorized'
  | 'Paid'
  | 'Partially Refunded'
  | 'Refunded'
  | 'Failed';

export type PaymentMethodType =
  | 'Razorpay'
  | 'UPI'
  | 'Card'
  | 'NetBanking'
  | 'Wallet'
  | 'EMI'
  | 'COD'
  | 'Bank Transfer';

export interface OrderLineItem {
  productId: string;
  name: string;
  sku: string;
  categoryName?: string;
  colorName: string;
  colorHex: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  hsnCode?: string;
  imageUrl?: string;
}

export interface OrderAddressDetails {
  fullName: string;
  phone: string;
  email: string;
  organization?: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  companyGstin?: string;
}

export interface OrderTimelineEvent {
  id: string;
  status: string;
  title: string;
  note?: string;
  actor?: 'customer' | 'admin' | 'gateway' | 'system';
  timestamp: string;
}

export interface OrderRefundSummaryItem {
  refundId: string;
  razorpayRefundId?: string;
  amount: number;
  reason?: string;
  status: 'Pending' | 'Processed' | 'Failed';
  initiatedBy?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  organization: string;
  deliveryAddress?: string;
  shippingAddress?: OrderAddressDetails;
  billingAddress?: OrderAddressDetails;
  billingSameAsShipping?: boolean;
  type: 'Retail' | 'B2B Bulk';
  itemsSummary: string;
  items?: OrderLineItem[];
  totalUnits: number;
  subtotal?: number;
  discountAmount?: number;
  discountCode?: string;
  shippingFee?: number;
  codFee?: number;
  taxLabel?: string;
  taxPercent?: number;
  taxAmount?: number;
  totalAmount: number;
  currency?: string;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethodType | string;
  paymentGateway?: 'razorpay' | 'offline';
  paymentMode?: 'test' | 'live';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  paymentGatewayVerified?: boolean;
  offlinePaymentRef?: string;
  paidAt?: string | null;
  failedAt?: string | null;
  failureReason?: string;
  refundedAmount?: number;
  refunds?: OrderRefundSummaryItem[];
  status: OrderStatus;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  expectedDeliveryDate?: string;
  orderNotes?: string;
  adminNotes?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  quotationId?: string;
  quoteNumber?: string;
  cancellationRequest?: {
    requestedAt: string;
    reason: string;
    status: 'Pending' | 'Approved' | 'Rejected';
    adminNote?: string;
    resolvedAt?: string;
  } | null;
  returnRefundRequest?: {
    requestedAt: string;
    reason: string;
    status: 'Pending' | 'Approved' | 'Rejected' | 'Refunded';
    adminNote?: string;
    resolvedAt?: string;
  } | null;
  timelineEvents?: OrderTimelineEvent[];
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
  source: 'Bulk Orders' | 'Contact' | 'Custom Uniforms';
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
  savedDesignId?: string;
  customDesignSnapshot?: CustomDesignSnapshot;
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

export interface MarketingPreferences {
  productLaunches: boolean;
  corporateUpdates: boolean;
  exclusiveOffers: boolean;
  newCollections: boolean;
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
  customerType?: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
  industry?: string;
  signupSource?: string;
  marketingPreferences?: MarketingPreferences;
  bounced?: boolean;
  blocklisted?: boolean;
  confirmationStatus?: 'confirmed' | 'pending' | 'not-required';
  notes?: string;
  addresses?: SavedAddress[];
  wishlist?: string[];
  createdAt: string;
  updatedAt?: string;
}

export type SubscriberStatus =
  | 'subscribed'
  | 'pending'
  | 'unsubscribed'
  | 'bounced'
  | 'blocklisted';

export interface NewsletterSubscriber {
  id: string;
  subscriberId: string;
  email: string;
  name: string;
  companyName?: string;
  phone?: string;
  customerType: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
  industry?: string;
  interestedCategories?: string[];
  subscriptionStatus: SubscriberStatus;
  consentStatus: boolean;
  consentTimestamp: string | null;
  consentSource: string;
  consentPurpose: string;
  preferences: MarketingPreferences;
  confirmationStatus: 'confirmed' | 'pending' | 'not-required';
  unsubscribeStatus: boolean;
  unsubscribedAt?: string | null;
  unsubscribeToken: string;
  bounced?: boolean;
  blocklisted?: boolean;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type CampaignType =
  | 'New Product Launch'
  | 'New Collection Launch'
  | 'Corporate Uniform Campaign'
  | 'New Customer Welcome'
  | 'Best Sellers'
  | 'Seasonal Offer'
  | 'Custom Uniform Enquiry'
  | 'Product Announcement'
  | 'Minimal Editorial'
  | 'Festival Offer'
  | 'Seasonal Collection'
  | 'Exclusive Discount'
  | 'Bulk Institutional Offer'
  | 'Catalogue Announcement'
  | 'Re-engagement'
  | 'Brand Update';

export type CampaignStatus =
  | 'Draft'
  | 'Scheduled'
  | 'Sending'
  | 'Test Sent'
  | 'Sent'
  | 'Partially Sent'
  | 'Failed';

export type EmailBlockType =
  | 'heading'
  | 'paragraph'
  | 'image'
  | 'image-text'
  | 'multi-image'
  | 'promo-banner'
  | 'coupon'
  | 'product-collection'
  | 'cta';

export interface EmailBlockImageItem {
  url: string;
  publicId?: string;
  caption?: string;
  linkUrl?: string;
}

export interface EmailContentBlock {
  id: string;
  type: EmailBlockType;
  title?: string;
  text?: string;
  imageUrl?: string;
  imagePublicId?: string;
  images?: EmailBlockImageItem[];
  ctaLabel?: string;
  ctaUrl?: string;
  couponCode?: string;
  badgeText?: string;
  alignment?: 'left' | 'center';
}

export type EmailAudienceType =
  | 'all-eligible'
  | 'segment'
  | 'selected'
  | 'opted-in-group';

export type EmailSegmentId =
  | 'all-eligible'
  | 'new-subscribers'
  | 'existing-customers'
  | 'corporate-enquiries'
  | 'healthcare-enquiries'
  | 'industrial-enquiries'
  | 'formal-wear-interest'
  | 'opted-in-offers'
  | 'opted-in-product-updates'
  | 'opted-in-new-collections';

export interface EmailCampaign {
  id: string;
  campaignId: string;
  title: string;
  type: CampaignType;
  subject: string;
  previewText: string;
  senderName?: string;
  replyTo?: string;
  heading: string;
  bodyText: string;
  bannerImageUrl?: string;
  bannerImagePublicId?: string;
  offerDetails?: string;
  discountCode?: string;
  featuredProductIds: string[];
  blocks?: EmailContentBlock[];
  ctaLabel: string;
  ctaUrl: string;
  audienceType?: EmailAudienceType;
  segmentId?: EmailSegmentId;
  selectedRecipientEmails?: string[];
  recipientCount: number;
  eligibleCount?: number;
  excludedCount?: number;
  attemptedCount?: number;
  acceptedCount?: number;
  deliveredCount: number;
  failedCount: number;
  bouncedCount?: number;
  openedCount?: number;
  clickedCount?: number;
  unsubscribedCount?: number;
  status: CampaignStatus;
  idempotencyKey?: string;
  providerUsed?: string;
  providerMessageIds?: string[];
  providerStatusNote?: string;
  lastError?: string;
  scheduledAt?: string | null;
  sentAt?: string | null;
  lastTestAt?: string | null;
  lastTestRecipient?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface EmailTemplateItem {
  id: string;
  name: string;
  category: CampaignType;
  description: string;
  subject: string;
  previewText: string;
  heading: string;
  bodyText: string;
  bannerImageUrl?: string;
  offerDetails?: string;
  discountCode?: string;
  ctaLabel: string;
  ctaUrl: string;
  blocks: EmailContentBlock[];
  isBuiltIn?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface NewsletterConfig {
  enabled: boolean;
  doubleOptInEnabled: boolean;
  popupEnabled: boolean;
  heading: string;
  subheading: string;
}

export interface UnsubscribeEvent {
  id: string;
  eventId: string;
  uid: string;
  email?: string;
  source:
    | 'email-link'
    | 'unsubscribe-link'
    | 'newsletter-link'
    | 'account-preferences'
    | 'admin';
  collectionType?: 'customers' | 'newsletter_subscribers';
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
  depositPercent?: number;
  depositAmount?: number;
  paidAmount?: number;
  balanceDue?: number;
  paymentStatus?: PaymentStatus | 'Partially Paid';
  paymentLinkId?: string;
  paymentLinkUrl?: string;
  linkedOrderId?: string;
  customerApproval?: {
    approvedAt: string;
    approvedByUid: string;
    approvedByEmail: string;
    note?: string;
  } | null;
  notes: string;
  validUntil: string;
  status: QuotationStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface PaymentTransaction {
  id: string;
  transactionId: string;
  orderId: string;
  quotationId?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency: string;
  paymentGateway: 'razorpay' | 'offline';
  mode: 'test' | 'live';
  method: string;
  status: 'Created' | 'Authorized' | 'Captured' | 'Failed' | 'Partially Refunded' | 'Refunded';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified?: boolean;
  offlineReference?: string;
  refundedAmount?: number;
  fee?: number;
  tax?: number;
  failureReason?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PaymentRefund {
  id: string;
  refundId: string;
  orderId: string;
  transactionId?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  razorpayPaymentId: string;
  razorpayRefundId?: string;
  amount: number;
  currency: string;
  reason: string;
  status: 'Pending' | 'Processed' | 'Failed';
  initiatedBy: string;
  mode: 'test' | 'live';
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WebhookEventRecord {
  id: string;
  eventId: string;
  eventType: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpayRefundId?: string;
  orderId?: string;
  amountPaise?: number;
  status: string;
  verified: boolean;
  processed: boolean;
  summary?: string;
  createdAt: string;
}

export interface PaymentSettingsConfig {
  version: 1;
  razorpayEnabled: boolean;
  checkoutMode: 'test' | 'live';
  currency: 'INR';
  enabledMethods: {
    upi: boolean;
    cards: boolean;
    netbanking: boolean;
    wallets: boolean;
    emi: boolean;
    paylater: boolean;
  };
  codEnabled: boolean;
  codMaxAmount: number;
  codFee: number;
  bankTransferEnabled: boolean;
  bankTransferInstructions: string;
  shippingFee: number;
  freeShippingThreshold: number;
  taxLabel: string;
  taxPercent: number;
  defaultHsnCode: string;
  legalBusinessName: string;
  businessGstin: string;
  businessPan: string;
  businessState: string;
  businessAddress: string;
  invoicePrefix: string;
  invoiceTerms: string;
  checkoutThemeColor: string;
  checkoutSuccessHeadline: string;
  checkoutSuccessMessage: string;
  checkoutFailureMessage: string;
  paymentInstructions: string;
  cancellationPolicySummary: string;
  refundPolicySummary: string;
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
  | 'luxury-sand'
  | 'midnight-navy'
  | 'editorial-grey'
  | 'luxury-gold'
  | 'corporate-blue'
  | 'custom';

export type AnimationPresetId =
  | 'elegant-fade'
  | 'staggered-reveal'
  | 'luxury-motion'
  | 'smooth-slide'
  | 'minimal-motion';

export type StudioFontId =
  | 'outfit'
  | 'plus-jakarta'
  | 'dm-sans'
  | 'manrope'
  | 'playfair'
  | 'cormorant'
  | 'ibm-mono'
  | 'georgia'
  | 'system-sans';

export type ProductAspectRatioOption = '3/4' | '4/5' | '1/1' | '4/3';

export interface ThemeColorsConfig {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  heading: string;
  body: string;
  muted: string;
  border: string;
  buttonBg: string;
  buttonText: string;
  accent: string;
  link: string;
}

export interface ThemeTypographyConfig {
  headingFont: StudioFontId;
  bodyFont: StudioFontId;
  navFont: StudioFontId;
  buttonFont: StudioFontId;
  headingWeight: '400' | '500' | '600' | '700';
  letterSpacing: 'tight' | 'normal' | 'wide';
  lineHeight: 'compact' | 'normal' | 'relaxed';
  scale: number; // 0.9 - 1.15
  sizes: {
    heroHeadline: number; // px
    sectionHeading: number; // px
    productTitle: number; // px
    productPrice: number; // px
    bodyText: number; // px
    navText: number; // px
    buttonText: number; // px
  };
}

export interface ThemeLayoutConfig {
  densityPreset: 'compact' | 'balanced' | 'spacious';
  contentWidth: 'narrow' | 'standard' | 'wide' | 'full';
  sectionSpacing: number; // px vertical padding
  containerPadding: number; // px horizontal padding
  gridGap: number; // px
  cardRadius: number; // px
  buttonRadius: number; // px
  headerHeight: number; // px
  footerSpacing: number; // px
  imageAspectRatio: ProductAspectRatioOption;
}

export interface ThemeHeaderConfig {
  bg: string;
  text: string;
  border: string;
  logoSize: 'sm' | 'md' | 'lg';
  logoPosition: 'center' | 'left';
  navSpacing: 'compact' | 'normal' | 'relaxed';
  sticky: boolean;
  showBorder: boolean;
  mobileMenuStyle: 'light' | 'dark';
  showSearch: boolean;
  showWishlist: boolean;
  showCart: boolean;
  showAccount: boolean;
}

export interface ThemeProductCardConfig {
  bg: string;
  border: string;
  showBorder: boolean;
  imageRatio: ProductAspectRatioOption;
  titleSize: 'sm' | 'md' | 'lg';
  priceSize: 'sm' | 'md' | 'lg';
  saleBadgeStyle: 'minimal' | 'solid' | 'outline';
  desktopColumns: 2 | 3 | 4 | 5;
  mobileColumns: 1 | 2;
  cardPadding: 'none' | 'compact' | 'comfortable';
  cardGap: 'tight' | 'normal' | 'spacious';
  hoverAnimation: 'none' | 'lift' | 'border' | 'shadow';
  imageHoverEffect: 'none' | 'zoom' | 'swap';
}

export interface ThemeMotionConfig {
  enabled: boolean;
  userDisabled?: boolean;
  preset: AnimationPresetId;
  pageTransition: 'none' | 'fade' | 'slide' | 'scale';
  bannerTransition: 'fade' | 'slide';
  cardHover: 'none' | 'lift' | 'zoom' | 'subtle';
  buttonHover: 'none' | 'darken' | 'lift' | 'border';
  sectionReveal: 'none' | 'fade' | 'stagger' | 'slide';
  speed: 'slow' | 'normal' | 'fast';
}

export interface ThemeStudioSnapshot {
  activePresetId: ThemePresetId;
  activeCustomThemeId?: string | null;
  colors: ThemeColorsConfig;
  typography: ThemeTypographyConfig;
  layout: ThemeLayoutConfig;
  header: ThemeHeaderConfig;
  productCard: ThemeProductCardConfig;
  motion: ThemeMotionConfig;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  description: string;
  basePresetId: ThemePresetId;
  createdAt: string;
  updatedAt: string;
  snapshot: ThemeStudioSnapshot;
}

export interface ThemeStudioConfig extends ThemeStudioSnapshot {
  version: 2;
  customThemes: SavedCustomTheme[];
  previousTheme?: ThemeStudioSnapshot | null;
  updatedAt?: string;
}

export type FeaturedProductsLayout =
  | 'grid'
  | 'carousel'
  | 'editorial'
  | 'hero-feature'
  | 'minimal';

export interface FeaturedProductEntry {
  productId: string;
  enabled: boolean;
  sortOrder: number;
}

export interface FeaturedProductCardOptions {
  showPrice: boolean;
  showSalePrice: boolean;
  showBadges: boolean;
  showSku: boolean;
  showCategory: boolean;
  showQuickView: boolean;
  showWishlist: boolean;
  imageAspectRatio: ProductAspectRatioOption;
  cardSpacing: 'tight' | 'normal' | 'spacious';
  desktopColumns: 2 | 3 | 4 | 5;
  mobileColumns: 1 | 2;
}

export interface FeaturedProductsConfig {
  version: 1;
  visible: boolean;
  kicker: string;
  title: string;
  subtitle: string;
  layout: FeaturedProductsLayout;
  maxDisplay: number;
  items: FeaturedProductEntry[];
  cardOptions: FeaturedProductCardOptions;
  showCategoryFilters: boolean;
  selectedFilterCategorySlugs: string[];
  showCollectionTabs: boolean;
}

export type BuiltInHomepageSectionId =
  | 'hero-banner'
  | 'custom-uniform-banner'
  | 'shop-by-category'
  | 'shop-all-cta'
  | 'campaign-banner-2'
  | 'promo-cards'
  | 'featured-products'
  | 'editorial-campaigns'
  | 'new-arrivals'
  | 'brand-editorial'
  | 'bulk-enquiry'
  | 'journal-highlights'
  | 'testimonials';

export type HomepageSectionId = BuiltInHomepageSectionId | (string & {});

export type SectionLibraryType =
  | 'hero-banner'
  | 'editorial-banner'
  | 'horizontal-promo'
  | 'multi-image-banner'
  | 'campaign-slider'
  | 'category-grid'
  | 'product-collection'
  | 'featured-products'
  | 'trending-products'
  | 'best-sellers'
  | 'new-arrivals'
  | 'brand-story'
  | 'custom-uniform-promo'
  | 'industry-collection'
  | 'text-and-image'
  | 'image-gallery'
  | 'promo-cards'
  | 'custom-content'
  | 'shop-all-cta'
  | 'brand-editorial'
  | 'journal-highlights'
  | 'testimonials'
  | 'bulk-enquiry';

export type PageDesignKey =
  | 'home'
  | 'products'
  | 'categories'
  | 'product-detail'
  | 'custom-uniforms'
  | 'industries'
  | 'bulk-orders'
  | 'about'
  | 'contact';

export interface HomepageSectionImageItem {
  id: string;
  imageUrl: string;
  imagePublicId?: string;
  title?: string;
  subtitle?: string;
  linkType?: BannerDestinationType;
  linkTarget?: string;
}

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  sectionType?: SectionLibraryType;
  label: string;
  visible: boolean;
  sortOrder: number;
  kicker: string;
  title: string;
  subtitle: string;
  layout: string;
  maxItems?: number;
  selectedCategorySlugs?: string[];
  selectedProductIds?: string[];
  // Extended Design Studio styling & content fields
  backgroundColor?: string;
  textColor?: string;
  paddingY?: number;
  widthMode?: 'full-bleed' | 'contained' | 'narrow';
  headingFont?: StudioFontId | BannerFontFamily;
  bodyFont?: StudioFontId | BannerFontFamily;
  headingBold?: boolean;
  bodyBold?: boolean;
  animationStyle?: 'none' | 'fade-up' | 'stagger' | 'zoom' | 'slide';
  showHeader?: boolean;
  bannerIds?: string[];
  bannerDisplayMode?: 'single' | 'carousel' | 'grid' | 'split' | 'strip';
  carouselSettings?: Partial<BannerCarouselSettings>;
  bodyContent?: string;
  ctaLabel?: string;
  ctaLinkType?: BannerDestinationType;
  ctaTarget?: string;
  customImages?: HomepageSectionImageItem[];
}

export interface HorizontalPromoBannerConfig {
  kicker: string;
  title: string;
  subtitle: string;
  buttonLabel: string;
  buttonLinkType: 'route' | 'category' | 'external';
  buttonTarget: string;
  clickableBanner: boolean;
  imageUrl: string;
  imagePublicId: string;
  theme: 'black' | 'charcoal' | 'light' | 'neutral';
  styleVariant: 'split-minimal' | 'centered-strip' | 'editorial-bar';
  heightPx: number;
  mobileHeightPx: number;
  overlayOpacity: number;
}

export interface ShopAllCtaConfig {
  buttonLabel: string;
  helperText: string;
  buttonRoute: PageRoute;
  style: 'solid' | 'outline';
}

export interface SmallPromoCardItem {
  id: string;
  enabled: boolean;
  sortOrder: number;
  kicker: string;
  title: string;
  description: string;
  imageUrl: string;
  imagePublicId: string;
  ctaLabel: string;
  linkType: 'category' | 'route' | 'external';
  linkTarget: string;
  theme: 'light' | 'dark' | 'neutral';
}

export interface PromoCardsSectionConfig {
  layout: '3-col' | '2-col';
  cardStyle: 'minimal' | 'bordered' | 'overlay';
  items: SmallPromoCardItem[];
}

export interface CategoryDisplayConfig {
  cardStyle: 'minimal-square' | 'editorial-4x5' | 'compact-row';
  progressiveRevealEnabled: boolean;
  initialRows: number;
  revealDelayMs: number;
  showProductCount: boolean;
  showBespokeTile: boolean;
}

export interface FooterExtrasConfig {
  showCategories: boolean;
  showNavigation: boolean;
  showContact: boolean;
  showAccountColumn: boolean;
  showTermsLink: boolean;
  termsAndConditions: string;
  instagramUrl: string;
  linkedinUrl: string;
  whatsappUrl: string;
  copyrightText: string;
}

export interface PageTypographyOverride {
  headingFont?: StudioFontId;
  bodyFont?: StudioFontId;
  headingBold?: boolean;
  bodyBold?: boolean;
}

export interface PageLayoutConfig {
  pageKey: PageDesignKey;
  enabled: boolean;
  heroBannerIds?: string[];
  topSections: HomepageSectionConfig[];
  bottomSections: HomepageSectionConfig[];
  typographyOverride?: PageTypographyOverride;
  pageHeaderOverride?: {
    enabled: boolean;
    kicker?: string;
    title?: string;
    subtitle?: string;
  };
  updatedAt?: string;
}

export interface BannerTemplateItem {
  id: string;
  name: string;
  category: 'hero' | 'editorial' | 'promo' | 'collection' | 'industry' | 'announcement';
  description: string;
  theme: 'dark' | 'light';
  bannerConfig: BannerConfig;
  defaultImageUrl?: string;
  isBuiltIn?: boolean;
  createdAt?: string;
}

export interface HomepageLayoutDraftSnapshot {
  sections: HomepageSectionConfig[];
  footerVisible: boolean;
  customUniformBanner?: HorizontalPromoBannerConfig;
  shopAllCta?: ShopAllCtaConfig;
  campaignBanner2?: HorizontalPromoBannerConfig;
  promoCards?: PromoCardsSectionConfig;
  categorySettings?: CategoryDisplayConfig;
  footerExtras?: FooterExtrasConfig;
  pageLayouts?: Partial<Record<PageDesignKey, PageLayoutConfig>>;
  bannerTemplates?: BannerTemplateItem[];
}

export interface HomepageLayoutConfig extends HomepageLayoutDraftSnapshot {
  version: 1;
  publishStatus?: 'published' | 'draft';
  publishedAt?: string | null;
  draftUpdatedAt?: string | null;
  draftState?: HomepageLayoutDraftSnapshot | null;
  previousPublished?: HomepageLayoutDraftSnapshot | null;
}

// --- STEP 2: CUSTOMISE UNIFORMS STUDIO TYPES ---

export type CustomPlacementZoneId =
  | 'left-chest'
  | 'right-chest'
  | 'center-front'
  | 'upper-back'
  | 'back-center'
  | 'left-sleeve'
  | 'right-sleeve'
  | 'collar'
  | 'pocket';

export type CustomColorZoneId =
  | 'primary'
  | 'secondary'
  | 'collar'
  | 'sleeves'
  | 'pocket'
  | 'trim'
  | 'trouser';

export interface CustomIndustryItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  imagePublicId: string;
  recommendedGarmentIds: string[];
  active: boolean;
  sortOrder: number;
}

export interface CustomVerticalBannerConfig {
  id: string;
  kicker: string;
  title: string;
  description: string;
  buttonLabel: string;
  linkType: 'route' | 'section' | 'external';
  linkTarget: string;
  imageUrl: string;
  imagePublicId: string;
  backgroundColor: string;
  textColor: string;
  fontFamily: StudioFontId;
  fontSize: 'sm' | 'md' | 'lg';
  visible: boolean;
  sortOrder: number;
}

export interface CustomPlacementZone {
  id: CustomPlacementZoneId;
  label: string;
  view: 'front' | 'back';
  xPercent: number;
  yPercent: number;
  defaultWidthPercent: number;
  enabled: boolean;
}

export interface MeasurementFieldDef {
  id: string;
  label: string;
  hint: string;
  required?: boolean;
}

export interface CustomGarmentOption {
  id: string;
  name: string;
  subtitle: string;
  silhouette: GarmentSilhouette;
  frontMockupUrl: string;
  frontMockupPublicId: string;
  backMockupUrl: string;
  backMockupPublicId: string;
  industryIds: string[];
  compatibleFabricIds: string[];
  compatibleColorIds: string[];
  supportedColorZones: CustomColorZoneId[];
  supportedPlacements: CustomPlacementZoneId[];
  supportedBrandingMethodIds: string[];
  hasTrouserZone: boolean;
  measurementFieldIds: string[];
  moqNote: string;
  active: boolean;
  sortOrder: number;
}

export interface CustomFabricOption {
  id: string;
  name: string;
  description: string;
  composition: string;
  gsm: string;
  swatchImageUrl: string;
  swatchImagePublicId: string;
  swatchColorHex: string;
  compatibleGarmentIds: string[];
  availableColorIds: string[];
  indicativeDeltaNote: string;
  active: boolean;
  sortOrder: number;
}

export interface CustomColorOption {
  id: string;
  name: string;
  hex: string;
  zones: CustomColorZoneId[];
  active: boolean;
  sortOrder: number;
}

export interface CustomBrandingMethodOption {
  id: string;
  name: string;
  description: string;
  bestFor: string;
  minQuantityNote: string;
  active: boolean;
  sortOrder: number;
}

export interface CustomMeasurementGuide {
  title: string;
  instructions: string;
  guideImageUrl: string;
  guideImagePublicId: string;
  fields: MeasurementFieldDef[];
}

export interface CustomStudioFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface CustomUniformStudioConfig {
  version: 1;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  industrySectionTitle: string;
  industrySectionSubtitle: string;
  builderSectionTitle: string;
  builderSectionSubtitle: string;
  industries: CustomIndustryItem[];
  verticalBanners: CustomVerticalBannerConfig[];
  garments: CustomGarmentOption[];
  fabrics: CustomFabricOption[];
  colors: CustomColorOption[];
  brandingMethods: CustomBrandingMethodOption[];
  placementZones: CustomPlacementZone[];
  standardSizes: string[];
  approvedFonts: { id: string; label: string; cssFamily: string }[];
  logoSizePresets: string[];
  measurementGuide: CustomMeasurementGuide;
  faqs: CustomStudioFaqItem[];
  updatedAt?: string;
}

export interface CustomBrandingPlacementItem {
  id: string;
  type: 'logo' | 'text';
  zone: CustomPlacementZoneId;
  methodId: string;
  methodName: string;
  sizePreset: string;
  textContent?: string;
  fontId?: string;
  fontSizePx?: number;
  textColorHex?: string;
  alignment?: 'left' | 'center' | 'right';
  lineSpacing?: 'tight' | 'normal' | 'relaxed';
  notes?: string;
}

export interface CustomDesignColorSelection {
  primary: { name: string; hex: string };
  secondary: { name: string; hex: string };
  collar: { name: string; hex: string };
  sleeves: { name: string; hex: string };
  pocket: { name: string; hex: string };
  trim: { name: string; hex: string };
  trouser: { name: string; hex: string };
}

export interface CustomDesignSnapshot {
  industryId: string;
  industryName: string;
  otherIndustry?: string;
  garmentId: string;
  garmentName: string;
  silhouette: GarmentSilhouette;
  fabricId: string;
  fabricName: string;
  fabricComposition?: string;
  fabricGsm?: string;
  colors: CustomDesignColorSelection;
  logoUrl?: string;
  logoPublicId?: string;
  brandingMethod: string;
  placements: CustomBrandingPlacementItem[];
  measurementMode: 'standard' | 'custom' | 'both';
  unit: 'in' | 'cm';
  standardSizes: Record<string, number>;
  customMeasurements: Record<string, string>;
  fitNotes?: string;
  totalUnits: number;
  notes?: string;
  deliveryTimeline?: string;
  repeatOrder?: boolean;
}

export interface SavedUniformDesign extends CustomDesignSnapshot {
  id: string;
  designId: string;
  customerUid: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

// --- BRAND IDENTITY, MONOGRAM & LOADING SCREEN TYPES ---

export type MonogramAnimationStyle =
  | 'elegant-reveal'
  | 'smooth-fade'
  | 'subtle-scale'
  | 'rotating-ring'
  | 'geometric-reveal'
  | 'mask-reveal'
  | 'gentle-float'
  | 'minimal-motion';

export type LoadingIndicatorStyle = 'minimal-bar' | 'pulse-dot' | 'ring-sweep' | 'none';

export interface LoadingQuoteItem {
  id: string;
  text: string;
  enabled: boolean;
  sortOrder: number;
}

export interface BrandIdentityConfig {
  version: 1;
  monogramDarkUrl: string;
  monogramDarkPublicId?: string;
  monogramLightUrl: string;
  monogramLightPublicId?: string;
  showHeaderMonogram: boolean;
  showFooterMonogram: boolean;
  showDrawerMonogram: boolean;
  showMonogramWithCustomLogo?: boolean;
  showHeaderBrandName?: boolean;
  desktopLogoHeightPx?: number;
  mobileLogoHeightPx?: number;
  desktopMonogramSizePx?: number;
  mobileMonogramSizePx?: number;
  logoGapPx?: number;
  accentColor: string;
  loadingEnabled: boolean;
  showOnInitialLoad: boolean;
  showOnRouteTransitions: boolean;
  loadingBgMode: 'white' | 'off-white' | 'dark' | 'custom';
  loadingCustomBg: string;
  loadingMonogramVariant: 'dark' | 'light';
  loadingMonogramSizePx: number;
  loadingAnimationStyle: MonogramAnimationStyle;
  loadingSpeed: 'slow' | 'normal' | 'fast';
  loadingIndicatorStyle: LoadingIndicatorStyle;
  quoteOrderMode: 'random' | 'sequential';
  quotes: LoadingQuoteItem[];
  updatedAt?: string;
}

// --- FACTORY & MANUFACTURING SHOWCASE TYPES ---

export type FactoryMediaCropRatio = 'original' | '1:1' | '4:3' | '16:9' | '4:5';

export interface FactoryStageImage {
  id: string;
  url: string;
  originalUrl?: string;
  publicId?: string;
  alt?: string;
  focalX: number; // 0-100
  focalY: number; // 0-100
  cropRatio: FactoryMediaCropRatio;
  zoom: number; // 1.0 - 2.0
}

export interface FactoryStageItem {
  id: string;
  stepNumber: number;
  title: string;
  description: string;
  images: FactoryStageImage[];
  videoUrl?: string;
  videoPublicId?: string;
  videoPosterUrl?: string;
  visible: boolean;
  sortOrder: number;
}

export type FactoryShowcaseLayout = 'editorial-cards' | 'timeline' | 'horizontal-strip';

export interface FactoryShowcaseSnapshot {
  enabled: boolean;
  sectionKicker: string;
  sectionTitle: string;
  sectionSubtitle: string;
  layout: FactoryShowcaseLayout;
  stages: FactoryStageItem[];
}

export interface FactoryShowcaseConfig extends FactoryShowcaseSnapshot {
  version: 1;
  publishStatus?: 'published' | 'draft';
  publishedAt?: string | null;
  draftUpdatedAt?: string | null;
  draftState?: FactoryShowcaseSnapshot | null;
  previousPublished?: FactoryShowcaseSnapshot | null;
}

// --- NAVIGATION & MENU STUDIO TYPES ---

export type HeaderNavKey = 'collections' | 'custom-uniforms' | 'bulk-orders';

export interface HeaderPrimaryLinkConfig {
  key: HeaderNavKey;
  label: string;
  route: PageRoute;
  visible: boolean;
}

export type MenuDestinationType = 'route' | 'category' | 'external';

export interface MenuNavItem {
  id: string;
  label: string;
  destinationType: MenuDestinationType;
  destination: string;
  visible: boolean;
  sortOrder: number;
}

export type MenuBannerAnimationPreset = 'none' | 'fade' | 'slide' | 'zoom';

export interface MenuBannerItem {
  id: string;
  kicker?: string;
  title: string;
  description: string;
  buttonLabel?: string;
  linkType: MenuDestinationType;
  linkTarget: string;
  clickable: boolean;
  desktopImageUrl: string;
  desktopImagePublicId?: string;
  mobileImageUrl?: string;
  mobileImagePublicId?: string;
  focalX: number; // 0-100
  focalY: number; // 0-100
  heightPx: number;
  textAlign: 'left' | 'center' | 'right';
  textColor: string;
  overlayOpacity: number; // 0-85
  animation: MenuBannerAnimationPreset;
  startAt?: string;
  endAt?: string;
  visible: boolean;
  sortOrder: number;
}

export type MenuLayoutMode = 'fullscreen-editorial' | 'split-drawer';
export type FactoryMenuPlacement = 'bottom' | 'right-column' | 'after-banners';

export interface MenuNavigationSnapshot {
  headerLinks: HeaderPrimaryLinkConfig[]; // max 3 primary links (COLLECTIONS, CUSTOM UNIFORMS, BULK ORDERS)
  menuLayout: MenuLayoutMode;
  menuBgColor: string;
  menuTextColor: string;
  menuFont: StudioFontId;
  showExplore: boolean;
  showCategories: boolean;
  showMenuBanners: boolean;
  showFactoryShowcase: boolean;
  factoryPlacement: FactoryMenuPlacement;
  exploreHeading: string;
  exploreItems: MenuNavItem[];
  banners: MenuBannerItem[];
}

export interface MenuNavigationConfig extends MenuNavigationSnapshot {
  version: 1;
  publishStatus?: 'published' | 'draft';
  publishedAt?: string | null;
  draftUpdatedAt?: string | null;
  draftState?: MenuNavigationSnapshot | null;
  previousPublished?: MenuNavigationSnapshot | null;
}

// --- JOURNAL / BLOG STUDIO TYPES ---

export type BlogBlockType = 'heading' | 'paragraph' | 'list' | 'image' | 'quote' | 'cta';

export interface BlogBlock {
  id: string;
  type: BlogBlockType;
  headingLevel?: 'h2' | 'h3';
  text?: string;
  items?: string[];
  imageUrl?: string;
  imagePublicId?: string;
  imageAlt?: string;
  imageCaption?: string;
  attribution?: string;
  ctaLabel?: string;
  ctaRoute?: PageRoute;
  ctaCategorySlug?: string;
}

export interface BlogCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type BlogPostStatus = 'draft' | 'published' | 'scheduled';

export interface BlogPost {
  id: string;
  postId: string;
  title: string;
  slug: string;
  excerpt: string;
  introduction: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  tags: string[];
  coverImageUrl: string;
  coverImagePublicId?: string;
  coverImageAlt: string;
  socialImageUrl?: string;
  authorName: string;
  status: BlogPostStatus;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  featured: boolean;
  homepageOrder: number;
  readingTimeMinutes: number;
  blocks: BlogBlock[];
  relatedProductIds: string[];
  relatedCategorySlugs: string[];
  ctaLabel?: string;
  ctaRoute?: PageRoute;
  seoTitle?: string;
  seoDescription?: string;
  canonicalUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type SeoPageKey =
  | 'home'
  | 'products'
  | 'categories'
  | 'custom-uniforms'
  | 'industries'
  | 'bulk-orders'
  | 'about'
  | 'contact'
  | 'journal';

export interface SeoPageEntry {
  title: string;
  description: string;
}

export interface SeoSettingsSnapshot {
  siteTitle: string;
  siteDescription: string;
  defaultKeywords: string[];
  faviconUrl: string;
  faviconPublicId?: string;
  appleTouchIconUrl?: string;
  socialImageUrl: string;
  socialImagePublicId?: string;
  pages: Record<SeoPageKey, SeoPageEntry>;
}

export interface SeoSettingsConfig extends SeoSettingsSnapshot {
  version: 1;
  publishStatus?: 'published' | 'draft';
  draftState?: SeoSettingsSnapshot | null;
  publishedAt?: string | null;
  draftUpdatedAt?: string | null;
  updatedAt?: string;
}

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
  bannerCarousel?: BannerCarouselSettings;
  themeStudio?: ThemeStudioConfig;
  featuredProducts?: FeaturedProductsConfig;
  homepageLayout?: HomepageLayoutConfig;
  customUniformStudio?: CustomUniformStudioConfig;
  brandIdentity?: BrandIdentityConfig;
  seoConfig?: SeoSettingsConfig;
  factoryShowcase?: FactoryShowcaseConfig;
  menuNavigation?: MenuNavigationConfig;
  paymentSettings?: PaymentSettingsConfig;
  emailTemplates?: EmailTemplateItem[];
  newsletterConfig?: NewsletterConfig;
}

export type PageRoute =
  | 'home'
  | 'products'
  | 'product-detail'
  | 'categories'
  | 'custom-uniforms'
  | 'industries'
  | 'bulk-orders'
  | 'journal'
  | 'journal-article'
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
  | 'design-studio'
  | 'products'
  | 'categories'
  | 'featured-products'
  | 'homepage-layout'
  | 'custom-uniforms'
  | 'factory-showcase'
  | 'navigation-menu'
  | 'orders'
  | 'payments'
  | 'payment-settings'
  | 'enquiries'
  | 'quotations'
  | 'customers'
  | 'campaigns'
  | 'journal'
  | 'banners'
  | 'branding'
  | 'seo'
  | 'theme-studio'
  | 'content'
  | 'settings';
