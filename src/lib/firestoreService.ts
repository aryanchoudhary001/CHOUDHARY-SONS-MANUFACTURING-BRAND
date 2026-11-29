import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_BANNERS,
  INITIAL_BRAND_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
} from '../data/mockData';
import {
  isValidAnimationPreset,
  isValidThemePreset,
} from '../config/themeAndAnimation';
import {
  isValidBannerUrl,
  normalizeCarouselSettings,
} from './bannerUtils';
import {
  DEFAULT_SILHOUETTE_LIBRARY,
  normalizeSlug,
} from './catalogLibraries';
import {
  buildPublishedLayoutConfig,
  buildRestoredLayoutConfig,
  buildSavedDraftLayoutConfig,
  normalizeFeaturedProductsConfig,
  normalizeHomepageLayoutConfig,
  normalizeThemeStudioConfig,
} from '../config/storefrontStudio';
import { normalizeCustomUniformStudioConfig } from '../config/customUniformStudio';
import { normalizeBrandIdentityConfig } from '../config/brandIdentity';
import { normalizeSeoSettingsConfig } from '../config/seoConfig';
import {
  normalizeFactoryShowcaseConfig,
  normalizeFactoryShowcaseSnapshot,
  normalizeMenuNavigationConfig,
  normalizeMenuNavigationSnapshot,
} from '../config/navigationAndFactory';
import { normalizeProductImageStudio } from './productImageStudio';
import { normalizePaymentSettingsConfig } from '../config/paymentConfig';
import {
  DEFAULT_BLOG_CATEGORIES,
  INITIAL_BLOG_POSTS,
  slugifyBlogSlug,
} from '../data/journalData';
import {
  AdminUserRecord,
  AnimationPresetId,
  BannerCarouselSettings,
  BannerConfig,
  BlogBlock,
  BlogCategory,
  BlogPost,
  BlogPostStatus,
  BrandIdentityConfig,
  BrandSettings,
  CampaignStatus,
  CampaignType,
  Category,
  CustomDesignSnapshot,
  CustomerProfile,
  CustomUniformStudioConfig,
  EmailAudienceType,
  EmailCampaign,
  EmailContentBlock,
  EmailSegmentId,
  EmailTemplateItem,
  Enquiry,
  EnquiryStatus,
  FactoryShowcaseConfig,
  FeaturedProductsConfig,
  HeroBanner,
  HomepageLayoutConfig,
  MarketingPreferences,
  MenuNavigationConfig,
  NewsletterConfig,
  NewsletterSubscriber,
  Order,
  OrderAddressDetails,
  OrderLineItem,
  OrderRefundSummaryItem,
  OrderStatus,
  OrderTimelineEvent,
  PageRoute,
  PaymentMethodType,
  PaymentRefund,
  PaymentSettingsConfig,
  PaymentStatus,
  PaymentTransaction,
  Product,
  Quotation,
  QuotationItem,
  QuotationStatus,
  SavedAddress,
  SavedUniformDesign,
  SeoSettingsConfig,
  SilhouetteItem,
  SubscriberStatus,
  ThemePresetId,
  ThemeStudioConfig,
  UnsubscribeEvent,
  WebhookEventRecord,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export function generateUnsubscribeToken(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString().slice(0, 10);
  }
  if (typeof ts === 'string') return ts.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

export function slugify(text: string): string {
  const clean = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);
  return clean || `item-${Date.now()}`;
}

export function sanitizeId(id: string): string {
  const clean = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return clean || `doc-${Date.now()}`;
}

export function isStrictEmailAddress(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.trim().length >= 5 &&
    raw.trim().length <= 160 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim())
  );
}

export const VALID_CAMPAIGN_TYPES: readonly CampaignType[] = [
  'New Product Launch',
  'New Collection Launch',
  'Corporate Uniform Campaign',
  'New Customer Welcome',
  'Best Sellers',
  'Seasonal Offer',
  'Custom Uniform Enquiry',
  'Product Announcement',
  'Minimal Editorial',
  'Festival Offer',
  'Seasonal Collection',
  'Exclusive Discount',
  'Bulk Institutional Offer',
  'Catalogue Announcement',
  'Re-engagement',
  'Brand Update',
] as const;

export const VALID_EMAIL_AUDIENCE_TYPES: readonly EmailAudienceType[] = [
  'all-eligible',
  'segment',
  'selected',
  'opted-in-group',
] as const;

export function normalizeCampaignType(raw: unknown): CampaignType {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const exact = VALID_CAMPAIGN_TYPES.find((t) => t === trimmed);
    if (exact) return exact;
    const ci = VALID_CAMPAIGN_TYPES.find((t) => t.toLowerCase() === trimmed.toLowerCase());
    if (ci) return ci;
  }
  return 'Brand Update';
}

export function normalizeAudienceType(raw: unknown): EmailAudienceType {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const match = VALID_EMAIL_AUDIENCE_TYPES.find((a) => a === trimmed);
    if (match) return match;
  }
  return 'all-eligible';
}

function mapDocToProduct(id: string, data: Record<string, unknown>): Product {
  const images = Array.isArray(data.images) ? (data.images as string[]) : [];
  const imagePublicIds = Array.isArray(data.imagePublicIds)
    ? (data.imagePublicIds as string[])
    : [];
  const imageAngles = Array.isArray(data.imageAngles)
    ? (data.imageAngles as string[])
    : [];
  const colours = Array.isArray(data.colours)
    ? (data.colours as Product['colours'])
    : [{ name: 'Jet Black', hex: '#141414', accentHex: '#2C2C2C' }];
  const price = typeof data.price === 'number' ? data.price : 0;
  const salePrice = typeof data.salePrice === 'number' ? data.salePrice : null;
  const stock = typeof data.stock === 'number' ? data.stock : 0;

  return {
    id,
    productId: (data.productId as string) || id,
    name: (data.name as string) || '',
    slug: (data.slug as string) || slugify((data.name as string) || id),
    sku: (data.sku as string) || id,
    description: (data.description as string) || '',
    categoryId: (data.categoryId as string) || 'cat-1',
    categorySlug: (data.categorySlug as string) || 'formal-uniforms',
    categoryName: (data.categoryName as string) || 'Formal Uniforms',
    price: salePrice !== null && salePrice > 0 && salePrice < price ? salePrice : price,
    salePrice,
    compareAtPrice: salePrice !== null && salePrice > 0 && salePrice < price ? price : undefined,
    moq: typeof data.moq === 'number' ? data.moq : 25,
    images,
    imagePublicIds,
    imageAngles,
    imageStudio:
      data.imageStudio && typeof data.imageStudio === 'object'
        ? normalizeProductImageStudio(
            { images, imagePublicIds, imageAngles },
            data.imageStudio as Product['imageStudio']
          )
        : undefined,
    imageUrl: images[0],
    sizes: Array.isArray(data.sizes) ? (data.sizes as string[]) : ['S', 'M', 'L', 'XL'],
    colours,
    colors: colours,
    fabric: (data.fabric as string) || '',
    gsm: (data.gsm as string) || '',
    fit: (data.fit as string) || 'Tailored Fit',
    features: Array.isArray(data.features) ? (data.features as string[]) : [],
    careInstructions: Array.isArray(data.careInstructions)
      ? (data.careInstructions as string[])
      : [],
    silhouette: (data.silhouette as Product['silhouette']) || 'formal-blazer',
    stock,
    stockCount: stock,
    featured: Boolean(data.featured),
    published: Boolean(data.published),
    inStock: stock > 0,
    tag: typeof data.tag === 'string' && data.tag ? data.tag : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToCategory(id: string, data: Record<string, unknown>): Category {
  const visible = data.visible !== undefined ? Boolean(data.visible) : true;
  const active = data.active !== undefined ? Boolean(data.active) : visible;
  return {
    id,
    slug: (data.slug as string) || slugify((data.name as string) || id),
    name: (data.name as string) || '',
    shortDesc: (data.shortDesc as string) || '',
    fabricFocus: (data.fabricFocus as string) || '',
    moqNote: (data.moqNote as string) || 'Bulk from 25 units',
    silhouette: (data.silhouette as Category['silhouette']) || 'formal-blazer',
    swatchHex: (data.swatchHex as string) || '#141414',
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    imagePublicId:
      typeof data.imagePublicId === 'string' && data.imagePublicId
        ? data.imagePublicId
        : undefined,
    visible,
    active,
    isDefault: Boolean(data.isDefault),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToSilhouette(id: string, data: Record<string, unknown>): SilhouetteItem {
  return {
    id,
    slug: (data.slug as string) || normalizeSlug((data.name as string) || id, 60),
    name: (data.name as string) || '',
    description: typeof data.description === 'string' ? data.description : '',
    previewImageUrl:
      typeof data.previewImageUrl === 'string' && data.previewImageUrl
        ? data.previewImageUrl
        : undefined,
    previewImagePublicId:
      typeof data.previewImagePublicId === 'string' && data.previewImagePublicId
        ? data.previewImagePublicId
        : undefined,
    active: data.active !== undefined ? Boolean(data.active) : true,
    isDefault: Boolean(data.isDefault),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToBanner(id: string, data: Record<string, unknown>): HeroBanner {
  return {
    id,
    kicker: typeof data.kicker === 'string' ? data.kicker : '',
    headline: typeof data.headline === 'string' ? data.headline : '',
    subheadline: typeof data.subheadline === 'string' ? data.subheadline : '',
    primaryCtaLabel: typeof data.primaryCtaLabel === 'string' ? data.primaryCtaLabel : '',
    primaryCtaRoute: (data.primaryCtaRoute as HeroBanner['primaryCtaRoute']) || 'products',
    secondaryCtaLabel: typeof data.secondaryCtaLabel === 'string' ? data.secondaryCtaLabel : '',
    secondaryCtaRoute: (data.secondaryCtaRoute as HeroBanner['secondaryCtaRoute']) || 'bulk-orders',
    theme: data.theme === 'light' ? 'light' : 'dark',
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    imagePublicId:
      typeof data.imagePublicId === 'string' && data.imagePublicId
        ? data.imagePublicId
        : undefined,
    mobileImageUrl:
      typeof data.mobileImageUrl === 'string' && data.mobileImageUrl
        ? data.mobileImageUrl
        : undefined,
    mobileImagePublicId:
      typeof data.mobileImagePublicId === 'string' && data.mobileImagePublicId
        ? data.mobileImagePublicId
        : undefined,
    bannerConfig:
      data.bannerConfig && typeof data.bannerConfig === 'object'
        ? (data.bannerConfig as BannerConfig)
        : undefined,
    active: Boolean(data.active),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function stripUndefinedFields<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function mapDocToEnquiry(id: string, data: Record<string, unknown>): Enquiry {
  const contactPerson = (data.contactPerson as string) || '';
  const productReq = (data.productRequirement as string) || '';
  const qty = (data.quantity as string) || '';
  const custom = (data.customisationDetails as string) || '';
  const msg = (data.message as string) || '';

  return {
    id,
    enquiryId: (data.enquiryId as string) || id,
    source:
      data.source === 'Contact'
        ? 'Contact'
        : data.source === 'Custom Uniforms'
          ? 'Custom Uniforms'
          : 'Bulk Orders',
    companyName: (data.companyName as string) || '',
    contactName: contactPerson,
    contactPerson,
    phone: (data.phone as string) || '',
    email: (data.email as string) || '',
    industry: (data.industry as string) || '',
    category: productReq,
    productRequirement: productReq,
    estimatedQuantity: qty,
    quantity: qty,
    customisation: custom,
    customisationDetails: custom,
    timeline: (data.timeline as string) || '',
    notes: msg,
    message: msg,
    internalNotes: typeof data.internalNotes === 'string' ? data.internalNotes : '',
    customerUid: typeof data.customerUid === 'string' && data.customerUid ? data.customerUid : undefined,
    savedDesignId:
      typeof data.savedDesignId === 'string' && data.savedDesignId
        ? data.savedDesignId
        : undefined,
    customDesignSnapshot:
      data.customDesignSnapshot && typeof data.customDesignSnapshot === 'object'
        ? (data.customDesignSnapshot as CustomDesignSnapshot)
        : undefined,
    status: (data.status as EnquiryStatus) || 'New',
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToSavedDesign(id: string, data: Record<string, unknown>): SavedUniformDesign {
  const createdStr = formatTimestamp(data.createdAt);
  const updatedStr = formatTimestamp(data.updatedAt) || createdStr;
  return {
    id,
    designId: typeof data.designId === 'string' && data.designId ? data.designId : id,
    customerUid: typeof data.customerUid === 'string' ? data.customerUid : '',
    title: typeof data.title === 'string' && data.title ? data.title : 'Custom Uniform Design',
    industryId: (data.industryId as string) || '',
    industryName: (data.industryName as string) || '',
    otherIndustry: typeof data.otherIndustry === 'string' ? data.otherIndustry : '',
    garmentId: (data.garmentId as string) || '',
    garmentName: (data.garmentName as string) || '',
    silhouette: (data.silhouette as SavedUniformDesign['silhouette']) || 'formal-shirt',
    fabricId: (data.fabricId as string) || '',
    fabricName: (data.fabricName as string) || '',
    fabricComposition: typeof data.fabricComposition === 'string' ? data.fabricComposition : '',
    fabricGsm: typeof data.fabricGsm === 'string' ? data.fabricGsm : '',
    colors:
      data.colors && typeof data.colors === 'object'
        ? (data.colors as SavedUniformDesign['colors'])
        : {
            primary: { name: 'Midnight Navy', hex: '#1B2838' },
            secondary: { name: 'Midnight Navy', hex: '#1B2838' },
            collar: { name: 'Midnight Navy', hex: '#1B2838' },
            sleeves: { name: 'Midnight Navy', hex: '#1B2838' },
            pocket: { name: 'Midnight Navy', hex: '#1B2838' },
            trim: { name: 'Crisp White', hex: '#F5F5F3' },
            trouser: { name: 'Obsidian Black', hex: '#141414' },
          },
    logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : '',
    logoPublicId: typeof data.logoPublicId === 'string' ? data.logoPublicId : '',
    brandingMethod: (data.brandingMethod as string) || 'Precision Machine Embroidery',
    placements: Array.isArray(data.placements)
      ? (data.placements as SavedUniformDesign['placements'])
      : [],
    measurementMode:
      data.measurementMode === 'custom' || data.measurementMode === 'both'
        ? data.measurementMode
        : 'standard',
    unit: data.unit === 'cm' ? 'cm' : 'in',
    standardSizes:
      data.standardSizes && typeof data.standardSizes === 'object'
        ? (data.standardSizes as Record<string, number>)
        : {},
    customMeasurements:
      data.customMeasurements && typeof data.customMeasurements === 'object'
        ? (data.customMeasurements as Record<string, string>)
        : {},
    fitNotes: typeof data.fitNotes === 'string' ? data.fitNotes : '',
    totalUnits: typeof data.totalUnits === 'number' ? data.totalUnits : 0,
    notes: typeof data.notes === 'string' ? data.notes : '',
    deliveryTimeline: typeof data.deliveryTimeline === 'string' ? data.deliveryTimeline : '',
    repeatOrder: Boolean(data.repeatOrder),
    createdAt: createdStr,
    updatedAt: updatedStr,
  };
}

function mapDocToOrder(id: string, data: Record<string, unknown>): Order {
  const createdStr = formatTimestamp(data.createdAt);
  const items = Array.isArray(data.items)
    ? (data.items as OrderLineItem[]).filter((i) => i && typeof i === 'object')
    : undefined;
  const refunds = Array.isArray(data.refunds)
    ? (data.refunds as OrderRefundSummaryItem[]).filter((r) => r && typeof r === 'object')
    : undefined;
  const timelineEvents = Array.isArray(data.timelineEvents)
    ? (data.timelineEvents as OrderTimelineEvent[]).filter((t) => t && typeof t === 'object')
    : undefined;

  return {
    id,
    orderId: (data.orderId as string) || id,
    customerId: (data.customerId as string) || '',
    customerName: (data.customerName as string) || '',
    customerEmail: (data.customerEmail as string) || '',
    customerPhone: typeof data.customerPhone === 'string' && data.customerPhone ? data.customerPhone : undefined,
    organization: (data.organization as string) || 'Direct Order',
    deliveryAddress:
      typeof data.deliveryAddress === 'string' && data.deliveryAddress
        ? data.deliveryAddress
        : undefined,
    shippingAddress:
      data.shippingAddress && typeof data.shippingAddress === 'object'
        ? (data.shippingAddress as OrderAddressDetails)
        : undefined,
    billingAddress:
      data.billingAddress && typeof data.billingAddress === 'object'
        ? (data.billingAddress as OrderAddressDetails)
        : undefined,
    billingSameAsShipping:
      typeof data.billingSameAsShipping === 'boolean' ? data.billingSameAsShipping : undefined,
    type: data.type === 'B2B Bulk' ? 'B2B Bulk' : 'Retail',
    itemsSummary: (data.itemsSummary as string) || '',
    items,
    totalUnits: typeof data.totalUnits === 'number' ? data.totalUnits : 1,
    subtotal: typeof data.subtotal === 'number' ? data.subtotal : undefined,
    discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : undefined,
    discountCode: typeof data.discountCode === 'string' && data.discountCode ? data.discountCode : undefined,
    shippingFee: typeof data.shippingFee === 'number' ? data.shippingFee : undefined,
    codFee: typeof data.codFee === 'number' ? data.codFee : undefined,
    taxLabel: typeof data.taxLabel === 'string' && data.taxLabel ? data.taxLabel : undefined,
    taxPercent: typeof data.taxPercent === 'number' ? data.taxPercent : undefined,
    taxAmount: typeof data.taxAmount === 'number' ? data.taxAmount : undefined,
    totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
    currency: typeof data.currency === 'string' && data.currency ? data.currency : 'INR',
    paymentStatus: (data.paymentStatus as PaymentStatus) || 'Unpaid',
    paymentMethod:
      typeof data.paymentMethod === 'string' && data.paymentMethod
        ? (data.paymentMethod as PaymentMethodType)
        : undefined,
    paymentGateway:
      data.paymentGateway === 'razorpay' || data.paymentGateway === 'offline'
        ? data.paymentGateway
        : undefined,
    paymentMode:
      data.paymentMode === 'live' || data.paymentMode === 'test' ? data.paymentMode : undefined,
    razorpayOrderId:
      typeof data.razorpayOrderId === 'string' && data.razorpayOrderId
        ? data.razorpayOrderId
        : undefined,
    razorpayPaymentId:
      typeof data.razorpayPaymentId === 'string' && data.razorpayPaymentId
        ? data.razorpayPaymentId
        : undefined,
    razorpaySignature:
      typeof data.razorpaySignature === 'string' && data.razorpaySignature
        ? data.razorpaySignature
        : undefined,
    paymentGatewayVerified: data.paymentGatewayVerified === true,
    offlinePaymentRef:
      typeof data.offlinePaymentRef === 'string' && data.offlinePaymentRef
        ? data.offlinePaymentRef
        : undefined,
    paidAt: typeof data.paidAt === 'string' && data.paidAt ? data.paidAt : null,
    failedAt: typeof data.failedAt === 'string' && data.failedAt ? data.failedAt : null,
    failureReason:
      typeof data.failureReason === 'string' && data.failureReason ? data.failureReason : undefined,
    refundedAmount: typeof data.refundedAmount === 'number' ? data.refundedAmount : 0,
    refunds,
    status: (data.status as OrderStatus) || 'Pending',
    courierName: typeof data.courierName === 'string' && data.courierName ? data.courierName : undefined,
    trackingNumber:
      typeof data.trackingNumber === 'string' && data.trackingNumber ? data.trackingNumber : undefined,
    trackingUrl: typeof data.trackingUrl === 'string' && data.trackingUrl ? data.trackingUrl : undefined,
    expectedDeliveryDate:
      typeof data.expectedDeliveryDate === 'string' && data.expectedDeliveryDate
        ? data.expectedDeliveryDate
        : undefined,
    orderNotes: typeof data.orderNotes === 'string' && data.orderNotes ? data.orderNotes : undefined,
    adminNotes: typeof data.adminNotes === 'string' && data.adminNotes ? data.adminNotes : undefined,
    invoiceNumber:
      typeof data.invoiceNumber === 'string' && data.invoiceNumber ? data.invoiceNumber : undefined,
    invoiceDate:
      typeof data.invoiceDate === 'string' && data.invoiceDate ? data.invoiceDate : undefined,
    quotationId:
      typeof data.quotationId === 'string' && data.quotationId ? data.quotationId : undefined,
    quoteNumber:
      typeof data.quoteNumber === 'string' && data.quoteNumber ? data.quoteNumber : undefined,
    cancellationRequest:
      data.cancellationRequest && typeof data.cancellationRequest === 'object'
        ? (data.cancellationRequest as Order['cancellationRequest'])
        : null,
    returnRefundRequest:
      data.returnRefundRequest && typeof data.returnRefundRequest === 'object'
        ? (data.returnRefundRequest as Order['returnRefundRequest'])
        : null,
    timelineEvents,
    date: createdStr,
    createdAt: createdStr,
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToCustomer(id: string, data: Record<string, unknown>): CustomerProfile {
  const name = (data.name as string) || '';
  const addresses = Array.isArray(data.addresses)
    ? (data.addresses as SavedAddress[]).filter((a) => a && typeof a === 'object')
    : [];
  const wishlist = Array.isArray(data.wishlist)
    ? (data.wishlist as string[]).filter((w) => typeof w === 'string')
    : [];
  const prefsRaw =
    data.marketingPreferences && typeof data.marketingPreferences === 'object'
      ? (data.marketingPreferences as Partial<MarketingPreferences>)
      : {};
  return {
    uid: (data.uid as string) || id,
    name,
    fullName: name,
    email: (data.email as string) || '',
    phone: (data.phone as string) || '',
    orderCount: typeof data.orderCount === 'number' ? data.orderCount : 0,
    marketingConsent: Boolean(data.marketingConsent),
    consentTimestamp:
      typeof data.consentTimestamp === 'string' ? data.consentTimestamp : null,
    unsubscribeStatus: Boolean(data.unsubscribeStatus),
    unsubscribedAt: typeof data.unsubscribedAt === 'string' ? data.unsubscribedAt : null,
    unsubscribeToken:
      typeof data.unsubscribeToken === 'string' ? data.unsubscribeToken : undefined,
    customerType:
      data.customerType === 'Corporate' ||
      data.customerType === 'Institutional' ||
      data.customerType === 'Newsletter'
        ? data.customerType
        : 'Retail',
    industry: typeof data.industry === 'string' ? data.industry : '',
    signupSource: typeof data.signupSource === 'string' ? data.signupSource : 'account-registration',
    marketingPreferences: {
      productLaunches: prefsRaw.productLaunches !== false,
      corporateUpdates: prefsRaw.corporateUpdates !== false,
      exclusiveOffers: prefsRaw.exclusiveOffers !== false,
      newCollections: prefsRaw.newCollections !== false,
    },
    bounced: Boolean(data.bounced),
    blocklisted: Boolean(data.blocklisted),
    confirmationStatus:
      data.confirmationStatus === 'pending' || data.confirmationStatus === 'confirmed'
        ? data.confirmationStatus
        : 'not-required',
    notes: typeof data.notes === 'string' ? data.notes : '',
    addresses,
    wishlist,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToNewsletterSubscriber(
  id: string,
  data: Record<string, unknown>
): NewsletterSubscriber {
  const prefsRaw =
    data.preferences && typeof data.preferences === 'object'
      ? (data.preferences as Partial<MarketingPreferences>)
      : {};
  return {
    id,
    subscriberId: (data.subscriberId as string) || id,
    email: (data.email as string) || '',
    name: (data.name as string) || '',
    companyName: typeof data.companyName === 'string' ? data.companyName : undefined,
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    customerType:
      data.customerType === 'Retail' ||
      data.customerType === 'Corporate' ||
      data.customerType === 'Institutional'
        ? data.customerType
        : 'Newsletter',
    industry: typeof data.industry === 'string' ? data.industry : '',
    interestedCategories: Array.isArray(data.interestedCategories)
      ? (data.interestedCategories as string[])
      : [],
    subscriptionStatus: (data.subscriptionStatus as SubscriberStatus) || 'pending',
    consentStatus: Boolean(data.consentStatus),
    consentTimestamp: typeof data.consentTimestamp === 'string' ? data.consentTimestamp : null,
    consentSource: (data.consentSource as string) || 'footer-newsletter',
    consentPurpose: (data.consentPurpose as string) || 'Product & uniform campaign updates',
    preferences: {
      productLaunches: prefsRaw.productLaunches !== false,
      corporateUpdates: prefsRaw.corporateUpdates !== false,
      exclusiveOffers: prefsRaw.exclusiveOffers !== false,
      newCollections: prefsRaw.newCollections !== false,
    },
    confirmationStatus:
      data.confirmationStatus === 'pending' || data.confirmationStatus === 'confirmed'
        ? data.confirmationStatus
        : 'not-required',
    unsubscribeStatus: Boolean(data.unsubscribeStatus),
    unsubscribedAt: typeof data.unsubscribedAt === 'string' ? data.unsubscribedAt : null,
    unsubscribeToken: (data.unsubscribeToken as string) || '',
    bounced: Boolean(data.bounced),
    blocklisted: Boolean(data.blocklisted),
    notes: typeof data.notes === 'string' ? data.notes : '',
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToCampaign(id: string, data: Record<string, unknown>): EmailCampaign {
  return {
    id,
    campaignId: (typeof data.campaignId === 'string' && data.campaignId.trim()) || id,
    title: (data.title as string) || '',
    type: normalizeCampaignType(data.type),
    subject: (data.subject as string) || '',
    previewText: (data.previewText as string) || '',
    senderName: typeof data.senderName === 'string' ? data.senderName : undefined,
    replyTo: typeof data.replyTo === 'string' ? data.replyTo : undefined,
    heading: (data.heading as string) || '',
    bodyText: (data.bodyText as string) || '',
    bannerImageUrl: typeof data.bannerImageUrl === 'string' ? data.bannerImageUrl : undefined,
    bannerImagePublicId:
      typeof data.bannerImagePublicId === 'string' ? data.bannerImagePublicId : undefined,
    offerDetails: typeof data.offerDetails === 'string' ? data.offerDetails : undefined,
    discountCode: typeof data.discountCode === 'string' ? data.discountCode : undefined,
    ctaLabel: (data.ctaLabel as string) || 'Explore Collection',
    ctaUrl: (data.ctaUrl as string) || '',
    featuredProductIds: Array.isArray(data.featuredProductIds)
      ? (data.featuredProductIds as string[])
      : [],
    blocks: Array.isArray(data.blocks) ? (data.blocks as EmailContentBlock[]) : [],
    audienceType: normalizeAudienceType(data.audienceType),
    segmentId: (data.segmentId as EmailSegmentId) || 'all-eligible',
    selectedRecipientEmails: Array.isArray(data.selectedRecipientEmails)
      ? (data.selectedRecipientEmails as string[])
      : [],
    status: (data.status as CampaignStatus) || 'Draft',
    recipientCount: typeof data.recipientCount === 'number' ? data.recipientCount : 0,
    eligibleCount: typeof data.eligibleCount === 'number' ? data.eligibleCount : undefined,
    excludedCount: typeof data.excludedCount === 'number' ? data.excludedCount : undefined,
    attemptedCount: typeof data.attemptedCount === 'number' ? data.attemptedCount : undefined,
    acceptedCount:
      typeof data.acceptedCount === 'number'
        ? data.acceptedCount
        : typeof data.sentCount === 'number'
          ? data.sentCount
          : undefined,
    deliveredCount: typeof data.deliveredCount === 'number' ? data.deliveredCount : 0,
    failedCount: typeof data.failedCount === 'number' ? data.failedCount : 0,
    bouncedCount: typeof data.bouncedCount === 'number' ? data.bouncedCount : 0,
    openedCount: typeof data.openedCount === 'number' ? data.openedCount : 0,
    clickedCount: typeof data.clickedCount === 'number' ? data.clickedCount : 0,
    unsubscribedCount: typeof data.unsubscribedCount === 'number' ? data.unsubscribedCount : 0,
    idempotencyKey: typeof data.idempotencyKey === 'string' ? data.idempotencyKey : undefined,
    providerUsed: typeof data.providerUsed === 'string' ? data.providerUsed : undefined,
    providerMessageIds: Array.isArray(data.providerMessageIds)
      ? (data.providerMessageIds as string[])
      : undefined,
    providerStatusNote:
      typeof data.providerStatusNote === 'string' ? data.providerStatusNote : undefined,
    lastError: typeof data.lastError === 'string' ? data.lastError : undefined,
    scheduledAt: typeof data.scheduledAt === 'string' ? data.scheduledAt : null,
    sentAt: typeof data.sentAt === 'string' ? data.sentAt : null,
    lastTestAt: typeof data.lastTestAt === 'string' ? data.lastTestAt : null,
    lastTestRecipient:
      typeof data.lastTestRecipient === 'string' ? data.lastTestRecipient : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToQuotation(id: string, data: Record<string, unknown>): Quotation {
  const items = Array.isArray(data.items)
    ? (data.items as QuotationItem[]).filter((i) => i && typeof i === 'object')
    : [];
  const grandTotal = typeof data.grandTotal === 'number' ? data.grandTotal : 0;
  const paidAmount = typeof data.paidAmount === 'number' ? data.paidAmount : 0;
  return {
    id,
    quotationId: (data.quotationId as string) || id,
    quoteNumber: (data.quoteNumber as string) || id,
    enquiryId: typeof data.enquiryId === 'string' && data.enquiryId ? data.enquiryId : undefined,
    customerUid: typeof data.customerUid === 'string' && data.customerUid ? data.customerUid : undefined,
    customerName: (data.customerName as string) || '',
    companyName: (data.companyName as string) || '',
    customerEmail: (data.customerEmail as string) || '',
    customerPhone: (data.customerPhone as string) || '',
    items,
    subtotal: typeof data.subtotal === 'number' ? data.subtotal : 0,
    discountAmount: typeof data.discountAmount === 'number' ? data.discountAmount : 0,
    discountNote: typeof data.discountNote === 'string' ? data.discountNote : undefined,
    taxLabel: (data.taxLabel as string) || '',
    taxPercent: typeof data.taxPercent === 'number' ? data.taxPercent : 0,
    taxAmount: typeof data.taxAmount === 'number' ? data.taxAmount : 0,
    grandTotal,
    depositPercent: typeof data.depositPercent === 'number' ? data.depositPercent : undefined,
    depositAmount: typeof data.depositAmount === 'number' ? data.depositAmount : undefined,
    paidAmount,
    balanceDue:
      typeof data.balanceDue === 'number' ? data.balanceDue : Math.max(0, grandTotal - paidAmount),
    paymentStatus:
      typeof data.paymentStatus === 'string' && data.paymentStatus
        ? (data.paymentStatus as Quotation['paymentStatus'])
        : 'Unpaid',
    paymentLinkId:
      typeof data.paymentLinkId === 'string' && data.paymentLinkId ? data.paymentLinkId : undefined,
    paymentLinkUrl:
      typeof data.paymentLinkUrl === 'string' && data.paymentLinkUrl
        ? data.paymentLinkUrl
        : undefined,
    linkedOrderId:
      typeof data.linkedOrderId === 'string' && data.linkedOrderId ? data.linkedOrderId : undefined,
    customerApproval:
      data.customerApproval && typeof data.customerApproval === 'object'
        ? (data.customerApproval as Quotation['customerApproval'])
        : null,
    validUntil: (data.validUntil as string) || '',
    notes: (data.notes as string) || '',
    status: (data.status as QuotationStatus) || 'Draft',
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToTransaction(id: string, data: Record<string, unknown>): PaymentTransaction {
  return {
    id,
    transactionId: (data.transactionId as string) || id,
    orderId: (data.orderId as string) || '',
    quotationId: typeof data.quotationId === 'string' && data.quotationId ? data.quotationId : undefined,
    customerId: (data.customerId as string) || '',
    customerName: (data.customerName as string) || '',
    customerEmail: (data.customerEmail as string) || '',
    amount: typeof data.amount === 'number' ? data.amount : 0,
    currency: (data.currency as string) || 'INR',
    paymentGateway: data.paymentGateway === 'offline' ? 'offline' : 'razorpay',
    mode: data.mode === 'live' ? 'live' : 'test',
    method: (data.method as string) || 'Razorpay',
    status: (data.status as PaymentTransaction['status']) || 'Created',
    razorpayOrderId:
      typeof data.razorpayOrderId === 'string' && data.razorpayOrderId
        ? data.razorpayOrderId
        : undefined,
    razorpayPaymentId:
      typeof data.razorpayPaymentId === 'string' && data.razorpayPaymentId
        ? data.razorpayPaymentId
        : undefined,
    razorpaySignatureVerified: data.razorpaySignatureVerified === true,
    offlineReference:
      typeof data.offlineReference === 'string' && data.offlineReference
        ? data.offlineReference
        : undefined,
    refundedAmount: typeof data.refundedAmount === 'number' ? data.refundedAmount : 0,
    fee: typeof data.fee === 'number' ? data.fee : undefined,
    tax: typeof data.tax === 'number' ? data.tax : undefined,
    failureReason:
      typeof data.failureReason === 'string' && data.failureReason ? data.failureReason : undefined,
    notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToRefund(id: string, data: Record<string, unknown>): PaymentRefund {
  return {
    id,
    refundId: (data.refundId as string) || id,
    orderId: (data.orderId as string) || '',
    transactionId:
      typeof data.transactionId === 'string' && data.transactionId ? data.transactionId : undefined,
    customerId: (data.customerId as string) || '',
    customerName: typeof data.customerName === 'string' ? data.customerName : '',
    customerEmail: typeof data.customerEmail === 'string' ? data.customerEmail : '',
    razorpayPaymentId: (data.razorpayPaymentId as string) || '',
    razorpayRefundId:
      typeof data.razorpayRefundId === 'string' && data.razorpayRefundId
        ? data.razorpayRefundId
        : undefined,
    amount: typeof data.amount === 'number' ? data.amount : 0,
    currency: (data.currency as string) || 'INR',
    reason: (data.reason as string) || '',
    status: (data.status as PaymentRefund['status']) || 'Pending',
    initiatedBy: (data.initiatedBy as string) || '',
    mode: data.mode === 'live' ? 'live' : 'test',
    notes: typeof data.notes === 'string' && data.notes ? data.notes : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToWebhookEvent(id: string, data: Record<string, unknown>): WebhookEventRecord {
  return {
    id,
    eventId: (data.eventId as string) || id,
    eventType: (data.eventType as string) || '',
    razorpayOrderId:
      typeof data.razorpayOrderId === 'string' && data.razorpayOrderId
        ? data.razorpayOrderId
        : undefined,
    razorpayPaymentId:
      typeof data.razorpayPaymentId === 'string' && data.razorpayPaymentId
        ? data.razorpayPaymentId
        : undefined,
    razorpayRefundId:
      typeof data.razorpayRefundId === 'string' && data.razorpayRefundId
        ? data.razorpayRefundId
        : undefined,
    orderId: typeof data.orderId === 'string' && data.orderId ? data.orderId : undefined,
    amountPaise: typeof data.amountPaise === 'number' ? data.amountPaise : undefined,
    status: (data.status as string) || 'received',
    verified: data.verified === true,
    processed: data.processed === true,
    summary: typeof data.summary === 'string' && data.summary ? data.summary : undefined,
    createdAt: formatTimestamp(data.createdAt),
  };
}

function mapDocToBlogCategory(id: string, data: Record<string, unknown>): BlogCategory {
  return {
    id,
    slug: typeof data.slug === 'string' && data.slug ? data.slug : slugifyBlogSlug(String(data.name || id)),
    name: (data.name as string) || 'Journal Category',
    description: typeof data.description === 'string' ? data.description : '',
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    active: data.active !== false,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToBlogPost(id: string, data: Record<string, unknown>): BlogPost {
  const rawStatus = data.status;
  const status: BlogPostStatus =
    rawStatus === 'published' || rawStatus === 'scheduled' ? rawStatus : 'draft';
  return {
    id,
    postId: (typeof data.postId === 'string' && data.postId) || id,
    title: (data.title as string) || 'Untitled Article',
    slug: (typeof data.slug === 'string' && data.slug) || slugifyBlogSlug(String(data.title || id)),
    excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
    introduction: typeof data.introduction === 'string' ? data.introduction : '',
    categoryId: typeof data.categoryId === 'string' ? data.categoryId : 'blog-cat-corporate',
    categoryName: typeof data.categoryName === 'string' ? data.categoryName : 'Corporate Uniforms',
    categorySlug: typeof data.categorySlug === 'string' ? data.categorySlug : 'corporate-uniforms',
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
    coverImageUrl: typeof data.coverImageUrl === 'string' ? data.coverImageUrl : '',
    coverImagePublicId:
      typeof data.coverImagePublicId === 'string' && data.coverImagePublicId
        ? data.coverImagePublicId
        : undefined,
    coverImageAlt: typeof data.coverImageAlt === 'string' ? data.coverImageAlt : '',
    socialImageUrl:
      typeof data.socialImageUrl === 'string' && data.socialImageUrl ? data.socialImageUrl : undefined,
    authorName: typeof data.authorName === 'string' ? data.authorName : 'CHOUDHARY & SONS Editorial',
    status,
    scheduledAt: typeof data.scheduledAt === 'string' ? data.scheduledAt : null,
    publishedAt: typeof data.publishedAt === 'string' ? data.publishedAt : null,
    featured: Boolean(data.featured),
    homepageOrder: typeof data.homepageOrder === 'number' ? data.homepageOrder : 99,
    readingTimeMinutes:
      typeof data.readingTimeMinutes === 'number' && data.readingTimeMinutes >= 1
        ? data.readingTimeMinutes
        : 3,
    blocks: Array.isArray(data.blocks) ? (data.blocks as BlogBlock[]) : [],
    relatedProductIds: Array.isArray(data.relatedProductIds)
      ? data.relatedProductIds.filter((x): x is string => typeof x === 'string')
      : [],
    relatedCategorySlugs: Array.isArray(data.relatedCategorySlugs)
      ? data.relatedCategorySlugs.filter((x): x is string => typeof x === 'string')
      : [],
    ctaLabel: typeof data.ctaLabel === 'string' && data.ctaLabel ? data.ctaLabel : undefined,
    ctaRoute: typeof data.ctaRoute === 'string' && data.ctaRoute ? (data.ctaRoute as PageRoute) : undefined,
    seoTitle: typeof data.seoTitle === 'string' && data.seoTitle ? data.seoTitle : undefined,
    seoDescription:
      typeof data.seoDescription === 'string' && data.seoDescription ? data.seoDescription : undefined,
    canonicalUrl:
      typeof data.canonicalUrl === 'string' && data.canonicalUrl ? data.canonicalUrl : undefined,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

// --- REAL-TIME LISTENERS ---

export function subscribePublicProducts(
  onData: (products: Product[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'products'), where('published', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapDocToProduct(d.id, d.data()));
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products', false);
    }
  );
}

export function subscribeAllProductsAdmin(onData: (products: Product[]) => void) {
  return onSnapshot(
    collection(db, 'products'),
    (snap) => {
      const list = snap.docs.map((d) => mapDocToProduct(d.id, d.data()));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products', false);
    }
  );
}

export function subscribePublicCategories(
  onData: (categories: Category[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'categories'), where('visible', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToCategory(d.id, d.data()))
        .filter((c) => c.active !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories', false);
    }
  );
}

export function subscribeAllCategoriesAdmin(onData: (categories: Category[]) => void) {
  return onSnapshot(
    collection(db, 'categories'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToCategory(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'categories', false);
    }
  );
}

export function subscribePublicSilhouettes(
  onData: (silhouettes: SilhouetteItem[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'silhouettes'), where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToSilhouette(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'silhouettes', false);
    }
  );
}

export function subscribeAllSilhouettesAdmin(
  onData: (silhouettes: SilhouetteItem[], hasLiveDocs: boolean) => void
) {
  return onSnapshot(
    collection(db, 'silhouettes'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToSilhouette(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'silhouettes', false);
    }
  );
}

export function subscribePublicBanners(
  onData: (banners: HeroBanner[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'banners'), where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToBanner(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'banners', false);
    }
  );
}

export function subscribeAllBannersAdmin(onData: (banners: HeroBanner[]) => void) {
  return onSnapshot(
    collection(db, 'banners'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToBanner(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'banners', false);
    }
  );
}

export function subscribePublicSiteContent(onData: (settings: Partial<BrandSettings>) => void) {
  const q = query(
    collection(db, 'site_content'),
    where('docId', 'in', ['branding', 'about', 'contact', 'policies', 'custom-uniforms', 'factory', 'menu', 'payment'])
  );
  return onSnapshot(
    q,
    (snap) => {
      const merged: Partial<BrandSettings> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        if (d.id === 'branding') {
          if (typeof data.logoUrl === 'string' || data.logoUrl === null) {
            merged.logoDataUrl = (data.logoUrl as string | null) || null;
          }
          if (typeof data.logoPublicId === 'string' || data.logoPublicId === null) {
            merged.logoPublicId = (data.logoPublicId as string | null) || null;
          }
          if (typeof data.brandTagline === 'string') merged.brandTagline = data.brandTagline;
          if (typeof data.footerNote === 'string') merged.footerNote = data.footerNote;
          if (isValidThemePreset(data.themePreset)) merged.themePreset = data.themePreset;
          if (isValidAnimationPreset(data.animationPreset)) {
            merged.animationPreset = data.animationPreset;
          }
          if (data.bannerCarousel && typeof data.bannerCarousel === 'object') {
            merged.bannerCarousel = normalizeCarouselSettings(
              data.bannerCarousel as Partial<BannerCarouselSettings>
            );
          }
          if (data.themeStudio && typeof data.themeStudio === 'object') {
            merged.themeStudio = normalizeThemeStudioConfig(
              data.themeStudio as Partial<ThemeStudioConfig>,
              merged.themePreset || 'elite-black',
              merged.animationPreset || 'luxury-motion'
            );
          }
          if (data.featuredProducts && typeof data.featuredProducts === 'object') {
            merged.featuredProducts = normalizeFeaturedProductsConfig(
              data.featuredProducts as Partial<FeaturedProductsConfig>
            );
          }
          if (data.homepageLayout && typeof data.homepageLayout === 'object') {
            merged.homepageLayout = normalizeHomepageLayoutConfig(
              data.homepageLayout as Partial<HomepageLayoutConfig>
            );
          }
          if (Array.isArray(data.emailTemplates)) {
            merged.emailTemplates = data.emailTemplates as EmailTemplateItem[];
          }
          if (data.newsletterConfig && typeof data.newsletterConfig === 'object') {
            merged.newsletterConfig = data.newsletterConfig as NewsletterConfig;
          }
          if (data.brandIdentity && typeof data.brandIdentity === 'object') {
            merged.brandIdentity = normalizeBrandIdentityConfig(
              data.brandIdentity as Partial<BrandIdentityConfig>
            );
          }
          if (data.seoConfig && typeof data.seoConfig === 'object') {
            merged.seoConfig = normalizeSeoSettingsConfig(
              data.seoConfig as Partial<SeoSettingsConfig>
            );
          }
        } else if (d.id === 'about') {
          if (typeof data.aboutTitle === 'string') merged.aboutTitle = data.aboutTitle;
          if (typeof data.aboutLead === 'string') merged.aboutLead = data.aboutLead;
          if (typeof data.aboutParagraph1 === 'string') merged.aboutParagraph1 = data.aboutParagraph1;
          if (typeof data.aboutParagraph2 === 'string') merged.aboutParagraph2 = data.aboutParagraph2;
        } else if (d.id === 'contact') {
          if (typeof data.contactEmail === 'string') merged.contactEmail = data.contactEmail;
          if (typeof data.contactPhone === 'string') merged.contactPhone = data.contactPhone;
          if (typeof data.officeAddress === 'string') merged.officeAddress = data.officeAddress;
          if (typeof data.workingHours === 'string') merged.workingHours = data.workingHours;
        } else if (d.id === 'policies') {
          if (typeof data.privacyPolicy === 'string') merged.privacyPolicy = data.privacyPolicy;
          if (typeof data.shippingPolicy === 'string') merged.shippingPolicy = data.shippingPolicy;
          if (typeof data.returnsPolicy === 'string') merged.returnsPolicy = data.returnsPolicy;
        } else if (d.id === 'custom-uniforms') {
          if (data.customUniformStudio && typeof data.customUniformStudio === 'object') {
            merged.customUniformStudio = normalizeCustomUniformStudioConfig(
              data.customUniformStudio as Partial<CustomUniformStudioConfig>
            );
          }
        } else if (d.id === 'factory') {
          if (data.factoryShowcase && typeof data.factoryShowcase === 'object') {
            merged.factoryShowcase = normalizeFactoryShowcaseConfig(
              data.factoryShowcase as Partial<FactoryShowcaseConfig>
            );
          }
        } else if (d.id === 'menu') {
          if (data.menuNavigation && typeof data.menuNavigation === 'object') {
            merged.menuNavigation = normalizeMenuNavigationConfig(
              data.menuNavigation as Partial<MenuNavigationConfig>
            );
          }
        } else if (d.id === 'payment') {
          if (data.paymentSettings && typeof data.paymentSettings === 'object') {
            merged.paymentSettings = normalizePaymentSettingsConfig(
              data.paymentSettings as Partial<PaymentSettingsConfig>
            );
          }
        }
      });
      onData(merged);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'site_content', false);
    }
  );
}

export function subscribeAdminSettingsDoc(onData: (settings: Partial<BrandSettings>) => void) {
  return onSnapshot(
    doc(db, 'site_content', 'settings'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      onData({
        currencySymbol: typeof data.currencySymbol === 'string' ? data.currencySymbol : '₹',
        defaultMoq: typeof data.defaultMoq === 'number' ? data.defaultMoq : 25,
        defaultTaxLabel: typeof data.defaultTaxLabel === 'string' ? data.defaultTaxLabel : '',
        defaultTaxPercent: typeof data.defaultTaxPercent === 'number' ? data.defaultTaxPercent : 0,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'site_content/settings', false);
    }
  );
}

export function subscribeCustomerTransactions(
  uid: string,
  onData: (transactions: PaymentTransaction[]) => void
) {
  const safeUid = sanitizeId(uid);
  const q = query(collection(db, 'transactions'), where('customerId', '==', safeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToTransaction(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions', false);
    }
  );
}

export function subscribeAllTransactionsAdmin(
  onData: (transactions: PaymentTransaction[]) => void
) {
  return onSnapshot(
    collection(db, 'transactions'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToTransaction(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions', false);
    }
  );
}

export function subscribeAllRefundsAdmin(onData: (refunds: PaymentRefund[]) => void) {
  return onSnapshot(
    collection(db, 'refunds'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToRefund(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'refunds', false);
    }
  );
}

export function subscribeAllWebhookEventsAdmin(onData: (events: WebhookEventRecord[]) => void) {
  return onSnapshot(
    collection(db, 'webhook_events'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToWebhookEvent(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'webhook_events', false);
    }
  );
}

export function subscribeAllOrdersAdmin(onData: (orders: Order[]) => void) {
  return onSnapshot(
    collection(db, 'orders'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data()))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders', false);
    }
  );
}

export function subscribeCustomerOrders(uid: string, onData: (orders: Order[]) => void) {
  const safeUid = sanitizeId(uid);
  const q = query(collection(db, 'orders'), where('customerId', '==', safeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToOrder(d.id, d.data()))
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders', false);
    }
  );
}

export function subscribeCustomerProfile(
  uid: string,
  onData: (profile: CustomerProfile | null) => void
) {
  const safeUid = sanitizeId(uid);
  return onSnapshot(
    doc(db, 'customers', safeUid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToCustomer(snap.id, snap.data()));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `customers/${safeUid}`, false);
    }
  );
}

export function subscribeAllEnquiriesAdmin(onData: (enquiries: Enquiry[]) => void) {
  return onSnapshot(
    collection(db, 'enquiries'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToEnquiry(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'enquiries', false);
    }
  );
}

export function subscribeCustomerEnquiries(uid: string, onData: (enquiries: Enquiry[]) => void) {
  const safeUid = sanitizeId(uid);
  const q = query(collection(db, 'enquiries'), where('customerUid', '==', safeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToEnquiry(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'enquiries', false);
      onData([]);
    }
  );
}

export function subscribeCustomerSavedDesigns(
  uid: string,
  onData: (designs: SavedUniformDesign[]) => void
) {
  const safeUid = sanitizeId(uid);
  const q = query(collection(db, 'saved_designs'), where('customerUid', '==', safeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToSavedDesign(d.id, d.data()))
        .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'saved_designs', false);
      onData([]);
    }
  );
}

export function subscribeCustomerQuotations(
  uid: string,
  email: string | null | undefined,
  emailVerified: boolean,
  onData: (quotations: Quotation[]) => void
) {
  const safeUid = sanitizeId(uid);
  const byUid = new Map<string, Quotation>();
  const byEmail = new Map<string, Quotation>();

  const emitMerged = () => {
    const merged = new Map<string, Quotation>();
    byUid.forEach((v, k) => merged.set(k, v));
    byEmail.forEach((v, k) => merged.set(k, v));
    const sorted = Array.from(merged.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    onData(sorted);
  };

  const unsubUid = onSnapshot(
    query(collection(db, 'quotations'), where('customerUid', '==', safeUid)),
    (snap) => {
      byUid.clear();
      snap.docs.forEach((d) => byUid.set(d.id, mapDocToQuotation(d.id, d.data())));
      emitMerged();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quotations', false);
    }
  );

  let unsubEmail: (() => void) | null = null;
  if (emailVerified && email && email.trim()) {
    unsubEmail = onSnapshot(
      query(collection(db, 'quotations'), where('customerEmail', '==', email.trim())),
      (snap) => {
        byEmail.clear();
        snap.docs.forEach((d) => byEmail.set(d.id, mapDocToQuotation(d.id, d.data())));
        emitMerged();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'quotations', false);
      }
    );
  }

  return () => {
    unsubUid();
    if (unsubEmail) unsubEmail();
  };
}

export function subscribeAllCustomersAdmin(onData: (customers: CustomerProfile[]) => void) {
  return onSnapshot(
    collection(db, 'customers'),
    (snap) => {
      const list: CustomerProfile[] = snap.docs
        .map((d) => mapDocToCustomer(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'customers', false);
    }
  );
}

export function subscribeNewsletterSubscribersAdmin(
  onData: (subscribers: NewsletterSubscriber[]) => void
) {
  return onSnapshot(
    collection(db, 'newsletter_subscribers'),
    (snap) => {
      const list: NewsletterSubscriber[] = snap.docs
        .map((d) => mapDocToNewsletterSubscriber(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'newsletter_subscribers', false);
    }
  );
}

export function subscribeAllCampaignsAdmin(onData: (campaigns: EmailCampaign[]) => void) {
  return onSnapshot(
    collection(db, 'campaigns'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToCampaign(d.id, d.data()))
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'campaigns', false);
    }
  );
}

export function subscribeUnsubscribeEventsAdmin(onData: (events: UnsubscribeEvent[]) => void) {
  return onSnapshot(
    collection(db, 'unsubscribe_events'),
    (snap) => {
      const list: UnsubscribeEvent[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            eventId: (data.eventId as string) || d.id,
            uid: (data.uid as string) || '',
            email: typeof data.email === 'string' ? data.email : undefined,
            source: (data.source as UnsubscribeEvent['source']) || 'unsubscribe-link',
            collectionType:
              data.collectionType === 'newsletter_subscribers'
                ? ('newsletter_subscribers' as const)
                : ('customers' as const),
            createdAt: formatTimestamp(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'unsubscribe_events', false);
    }
  );
}

export function subscribeAllQuotationsAdmin(onData: (quotations: Quotation[]) => void) {
  return onSnapshot(
    collection(db, 'quotations'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToQuotation(d.id, d.data()))
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'quotations', false);
    }
  );
}

export function subscribeAdminRegistry(onData: (admins: AdminUserRecord[]) => void) {
  return onSnapshot(
    collection(db, 'admins'),
    (snap) => {
      const list: AdminUserRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: (data.uid as string) || d.id,
          email: (data.email as string) || '',
          name: (data.name as string) || '',
          role: 'admin',
          createdAt: formatTimestamp(data.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins', false);
    }
  );
}

// --- WRITE / CRUD OPERATIONS ---

export async function saveProductToFirestore(
  input: {
    productId?: string;
    name: string;
    slug?: string;
    sku: string;
    description: string;
    categoryId: string;
    categorySlug: string;
    categoryName: string;
    price: number;
    salePrice?: number | null;
    moq: number;
    images: string[];
    imagePublicIds?: string[];
    imageAngles?: string[];
    imageStudio?: Product['imageStudio'] | null;
    sizes: string[];
    colours: { name: string; hex: string; accentHex?: string }[];
    fabric: string;
    gsm: string;
    fit: string;
    features: string[];
    careInstructions: string[];
    silhouette: Product['silhouette'];
    stock: number;
    featured: boolean;
    published: boolean;
    tag?: string;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.productId || `prod-${Date.now()}`);
  const docRef = doc(db, 'products', id);

  const safeImages = input.images.filter(Boolean).slice(0, 10);
  const safePublicIds = (input.imagePublicIds || []).slice(0, 10).map((v) => String(v || '').slice(0, 255));
  const safeAngles = (input.imageAngles || []).slice(0, 10).map((v) => String(v || 'Front View').slice(0, 40));

  const normalizedStudio = input.imageStudio
    ? JSON.parse(
        JSON.stringify(
          normalizeProductImageStudio(
            {
              images: safeImages,
              imagePublicIds: safePublicIds,
              imageAngles: safeAngles,
            },
            input.imageStudio
          )
        )
      )
    : null;

  const safePayload = {
    name: input.name.trim().slice(0, 160),
    slug: slugify(input.slug || input.name),
    sku: input.sku.trim().slice(0, 64),
    description: input.description.trim().slice(0, 2000),
    categoryId: sanitizeId(input.categoryId),
    categorySlug: slugify(input.categorySlug),
    categoryName: input.categoryName.trim().slice(0, 120),
    price: Math.max(0, Number(input.price) || 0),
    salePrice:
      input.salePrice !== undefined && input.salePrice !== null && Number(input.salePrice) > 0
        ? Number(input.salePrice)
        : null,
    moq: Math.max(1, Number(input.moq) || 25),
    images: safeImages,
    imagePublicIds: safePublicIds,
    imageAngles: safeAngles,
    imageStudio: normalizedStudio,
    sizes: (input.sizes.length ? input.sizes : ['M', 'L', 'XL']).slice(0, 15),
    colours: (input.colours.length
      ? input.colours
      : [{ name: 'Jet Black', hex: '#141414' }]
    ).slice(0, 12),
    fabric: input.fabric.trim().slice(0, 200),
    gsm: input.gsm.trim().slice(0, 40),
    fit: (input.fit || 'Tailored Fit').trim().slice(0, 100),
    features: input.features.filter(Boolean).slice(0, 15),
    careInstructions: input.careInstructions.filter(Boolean).slice(0, 10),
    silhouette: input.silhouette,
    stock: Math.max(0, Number(input.stock) || 0),
    featured: Boolean(input.featured),
    published: Boolean(input.published),
    tag: input.tag ? input.tag.trim().slice(0, 40) : null,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        productId: id,
        ...safePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, safePayload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${id}`);
    return id;
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function saveCategoryToFirestore(
  input: {
    id?: string;
    name: string;
    slug?: string;
    shortDesc: string;
    fabricFocus: string;
    moqNote: string;
    silhouette: Category['silhouette'];
    swatchHex: string;
    imageUrl?: string;
    imagePublicId?: string;
    visible: boolean;
    active?: boolean;
    isDefault?: boolean;
    sortOrder: number;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.id || `cat-${Date.now()}`);
  const docRef = doc(db, 'categories', id);
  const cleanActive = input.active !== undefined ? Boolean(input.active) : Boolean(input.visible);
  const payload = {
    slug: normalizeSlug(input.slug || input.name, 128) || slugify(input.name),
    name: input.name.trim().slice(0, 120),
    shortDesc: (input.shortDesc || '').trim().slice(0, 500),
    fabricFocus: (input.fabricFocus || '').trim().slice(0, 200),
    moqNote: (input.moqNote || 'Bulk from 25 units').trim().slice(0, 120),
    silhouette: (input.silhouette || 'formal-blazer').slice(0, 60),
    swatchHex: (input.swatchHex || '#141414').slice(0, 16),
    imageUrl: input.imageUrl ? input.imageUrl.slice(0, 2048) : null,
    imagePublicId: input.imagePublicId ? input.imagePublicId.slice(0, 255) : null,
    visible: Boolean(input.visible),
    active: cleanActive,
    isDefault: Boolean(input.isDefault),
    sortOrder: Math.max(0, Math.min(1000, Number(input.sortOrder) || 1)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `categories/${id}`);
    return id;
  }
}

export async function setDefaultCategoryInFirestore(
  targetCategoryId: string,
  allCategories: Category[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const cat of allCategories) {
      const shouldBeDefault = cat.id === targetCategoryId;
      if (Boolean(cat.isDefault) !== shouldBeDefault) {
        batch.update(doc(db, 'categories', cat.id), {
          isDefault: shouldBeDefault,
          ...(shouldBeDefault ? { active: true } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `categories/${targetCategoryId}`);
  }
}

export async function deleteCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

/**
 * Persists the 14 built-in studio silhouettes into Firestore `/silhouettes` on the
 * admin's first silhouette mutation so built-in options are preserved and editable.
 */
async function ensureSilhouettesSeededIfNeeded(hasLiveDocs: boolean): Promise<void> {
  if (hasLiveDocs) return;
  const batch = writeBatch(db);
  for (const sil of DEFAULT_SILHOUETTE_LIBRARY) {
    batch.set(doc(db, 'silhouettes', sil.id), {
      id: sil.id,
      slug: sil.slug,
      name: sil.name,
      description: sil.description,
      previewImageUrl: null,
      previewImagePublicId: null,
      active: sil.active,
      isDefault: sil.isDefault,
      sortOrder: sil.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function saveSilhouetteToFirestore(
  input: {
    id?: string;
    name: string;
    slug?: string;
    description?: string;
    previewImageUrl?: string;
    previewImagePublicId?: string;
    active: boolean;
    isDefault?: boolean;
    sortOrder: number;
  },
  isNew: boolean,
  options?: { hasLiveDocs?: boolean; allSilhouettes?: SilhouetteItem[] }
): Promise<string> {
  const cleanSlug = normalizeSlug(input.slug || input.name, 60);
  if (!cleanSlug || cleanSlug.length < 2) {
    throw new Error('Silhouette slug must be at least 2 lowercase alphanumeric characters.');
  }
  const cleanPreviewUrl = (input.previewImageUrl || '').trim();
  if (cleanPreviewUrl && !isValidBannerUrl(cleanPreviewUrl)) {
    throw new Error('Silhouette preview image URL must be a valid http(s) or relative URL.');
  }

  const id = sanitizeId(input.id || `sil-${cleanSlug}-${Date.now().toString(36).slice(-4)}`);
  const docRef = doc(db, 'silhouettes', id);

  const payload = {
    slug: cleanSlug,
    name: input.name.trim().slice(0, 120),
    description: (input.description || '').trim().slice(0, 500),
    previewImageUrl: cleanPreviewUrl ? cleanPreviewUrl.slice(0, 2048) : null,
    previewImagePublicId: input.previewImagePublicId
      ? input.previewImagePublicId.trim().slice(0, 255)
      : null,
    active: Boolean(input.active),
    isDefault: Boolean(input.isDefault),
    sortOrder: Math.max(0, Math.min(1000, Number(input.sortOrder) || 1)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (options?.hasLiveDocs === false) {
      await ensureSilhouettesSeededIfNeeded(false);
    }

    if (isNew) {
      await setDoc(docRef, {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }

    if (payload.isDefault && options?.allSilhouettes) {
      const batch = writeBatch(db);
      let hasUpdates = false;
      for (const sil of options.allSilhouettes) {
        if (sil.id !== id && sil.isDefault) {
          batch.update(doc(db, 'silhouettes', sil.id), {
            isDefault: false,
            updatedAt: serverTimestamp(),
          });
          hasUpdates = true;
        }
      }
      if (hasUpdates) {
        await batch.commit();
      }
    }

    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `silhouettes/${id}`
    );
    return id;
  }
}

export async function setDefaultSilhouetteInFirestore(
  targetId: string,
  allSilhouettes: SilhouetteItem[],
  options?: { hasLiveDocs?: boolean }
): Promise<void> {
  try {
    if (options?.hasLiveDocs === false) {
      await ensureSilhouettesSeededIfNeeded(false);
    }
    const batch = writeBatch(db);
    for (const sil of allSilhouettes) {
      const shouldBeDefault = sil.id === targetId;
      if (Boolean(sil.isDefault) !== shouldBeDefault || (shouldBeDefault && !sil.active)) {
        batch.update(doc(db, 'silhouettes', sil.id), {
          isDefault: shouldBeDefault,
          ...(shouldBeDefault ? { active: true } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `silhouettes/${targetId}`);
  }
}

export async function reorderSilhouettesInFirestore(
  itemA: SilhouetteItem,
  orderA: number,
  itemB: SilhouetteItem,
  orderB: number,
  options?: { hasLiveDocs?: boolean }
): Promise<void> {
  try {
    if (options?.hasLiveDocs === false) {
      await ensureSilhouettesSeededIfNeeded(false);
    }
    const batch = writeBatch(db);
    batch.update(doc(db, 'silhouettes', itemA.id), {
      sortOrder: Math.max(0, Math.min(1000, orderA)),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'silhouettes', itemB.id), {
      sortOrder: Math.max(0, Math.min(1000, orderB)),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `silhouettes/${itemA.id}`);
  }
}

export async function deleteSilhouetteFromFirestore(
  silhouetteId: string,
  options?: { hasLiveDocs?: boolean }
): Promise<void> {
  try {
    if (options?.hasLiveDocs === false) {
      await ensureSilhouettesSeededIfNeeded(false);
    }
    await deleteDoc(doc(db, 'silhouettes', silhouetteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `silhouettes/${silhouetteId}`);
  }
}

export async function saveBannerToFirestore(
  input: {
    id?: string;
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCtaLabel: string;
    primaryCtaRoute: string;
    secondaryCtaLabel: string;
    secondaryCtaRoute: string;
    theme: 'dark' | 'light';
    imageUrl?: string;
    imagePublicId?: string;
    mobileImageUrl?: string;
    mobileImagePublicId?: string;
    bannerConfig?: BannerConfig;
    active: boolean;
    sortOrder: number;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.id || `ban-${Date.now()}`);
  const docRef = doc(db, 'banners', id);

  const cleanImageUrl = (input.imageUrl || '').trim();
  const cleanMobileImageUrl = (input.mobileImageUrl || '').trim();
  const cleanTabletImageUrl = (input.bannerConfig?.tabletImageUrl || '').trim();
  if (cleanImageUrl && !isValidBannerUrl(cleanImageUrl)) {
    throw new Error('Desktop banner image URL must be a valid http(s) or relative path.');
  }
  if (cleanMobileImageUrl && !isValidBannerUrl(cleanMobileImageUrl)) {
    throw new Error('Mobile banner image URL must be a valid http(s) or relative path.');
  }
  if (cleanTabletImageUrl && !isValidBannerUrl(cleanTabletImageUrl)) {
    throw new Error('Tablet banner image URL must be a valid http(s) or relative path.');
  }

  // Deep-clone bannerConfig via JSON roundtrip to strip any undefined values cleanly for Firestore
  const sanitizedConfig = input.bannerConfig
    ? (JSON.parse(JSON.stringify(input.bannerConfig)) as BannerConfig)
    : null;

  const payload: Record<string, unknown> = {
    kicker: (input.kicker || '').trim().slice(0, 120),
    headline: (input.headline || '').trim().slice(0, 180),
    subheadline: (input.subheadline || '').trim().slice(0, 500),
    primaryCtaLabel: (input.primaryCtaLabel || '').trim().slice(0, 60),
    primaryCtaRoute: (input.primaryCtaRoute || 'products').trim().slice(0, 60),
    secondaryCtaLabel: (input.secondaryCtaLabel || '').trim().slice(0, 60),
    secondaryCtaRoute: (input.secondaryCtaRoute || 'bulk-orders').trim().slice(0, 60),
    theme: input.theme === 'light' ? 'light' : 'dark',
    imageUrl: cleanImageUrl ? cleanImageUrl.slice(0, 2048) : null,
    imagePublicId: input.imagePublicId ? input.imagePublicId.trim().slice(0, 255) : null,
    mobileImageUrl: cleanMobileImageUrl ? cleanMobileImageUrl.slice(0, 2048) : null,
    mobileImagePublicId: input.mobileImagePublicId
      ? input.mobileImagePublicId.trim().slice(0, 255)
      : null,
    active: Boolean(input.active),
    sortOrder: Math.min(100, Math.max(0, Number(input.sortOrder) || 1)),
    updatedAt: serverTimestamp(),
  };

  if (sanitizedConfig !== null) {
    payload.bannerConfig = sanitizedConfig;
  }

  try {
    if (isNew) {
      await setDoc(docRef, {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `banners/${id}`);
    return id;
  }
}

export async function deleteBannerFromFirestore(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function saveSiteContentDoc(
  docId: 'branding' | 'about' | 'contact' | 'policies' | 'settings' | 'custom-uniforms' | 'factory' | 'menu',
  fields: Record<string, unknown>
): Promise<void> {
  try {
    await setDoc(
      doc(db, 'site_content', docId),
      {
        docId,
        ...fields,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `site_content/${docId}`);
  }
}

export async function saveCustomUniformStudioConfigToFirestore(
  config: CustomUniformStudioConfig
): Promise<void> {
  const normalized = stripUndefinedFields(
    normalizeCustomUniformStudioConfig({
      ...config,
      updatedAt: new Date().toISOString(),
    })
  );
  await saveSiteContentDoc('custom-uniforms', {
    customUniformStudio: normalized,
  });
}

export async function saveThemeAnimationSettingsToFirestore(
  themePreset: ThemePresetId,
  animationPreset: AnimationPresetId
): Promise<void> {
  if (!isValidThemePreset(themePreset) || !isValidAnimationPreset(animationPreset)) {
    throw new Error('Invalid theme or animation preset.');
  }
  await saveSiteContentDoc('branding', {
    themePreset,
    animationPreset,
  });
}

export async function saveBannerCarouselSettingsToFirestore(
  settings: BannerCarouselSettings
): Promise<void> {
  const normalized = normalizeCarouselSettings(settings);
  await saveSiteContentDoc('branding', {
    bannerCarousel: normalized,
  });
}

export async function saveThemeStudioConfigToFirestore(
  config: ThemeStudioConfig
): Promise<void> {
  const normalized = normalizeThemeStudioConfig(
    config,
    config.activePresetId,
    config.motion?.preset || 'luxury-motion'
  );
  const effectiveAnimation: AnimationPresetId = normalized.motion.enabled
    ? normalized.motion.preset
    : 'minimal-motion';
  await saveSiteContentDoc('branding', {
    themePreset: normalized.activePresetId,
    animationPreset: effectiveAnimation,
    themeStudio: {
      ...normalized,
      updatedAt: new Date().toISOString(),
    },
  });
}

export async function saveFeaturedProductsConfigToFirestore(
  config: FeaturedProductsConfig
): Promise<void> {
  const normalized = JSON.parse(
    JSON.stringify(normalizeFeaturedProductsConfig(config))
  ) as FeaturedProductsConfig;
  await saveSiteContentDoc('branding', {
    featuredProducts: normalized,
  });
}

export async function saveHomepageLayoutConfigToFirestore(
  config: HomepageLayoutConfig
): Promise<void> {
  const normalized = JSON.parse(
    JSON.stringify(normalizeHomepageLayoutConfig(config))
  ) as HomepageLayoutConfig;
  await saveSiteContentDoc('branding', {
    homepageLayout: normalized,
  });
}

export async function saveBrandIdentityConfigToFirestore(
  config: BrandIdentityConfig,
  extraFields?: {
    logoUrl?: string | null;
    logoPublicId?: string | null;
    brandTagline?: string;
    footerNote?: string;
  }
): Promise<void> {
  const normalized = stripUndefinedFields(
    normalizeBrandIdentityConfig({
      ...config,
      updatedAt: new Date().toISOString(),
    })
  );
  const payload: Record<string, unknown> = {
    brandIdentity: normalized,
  };
  if (extraFields) {
    if (extraFields.logoUrl !== undefined) payload.logoUrl = extraFields.logoUrl;
    if (extraFields.logoPublicId !== undefined) payload.logoPublicId = extraFields.logoPublicId;
    if (extraFields.brandTagline !== undefined) {
      payload.brandTagline = extraFields.brandTagline.trim().slice(0, 240);
    }
    if (extraFields.footerNote !== undefined) {
      payload.footerNote = extraFields.footerNote.trim().slice(0, 500);
    }
  }
  await saveSiteContentDoc('branding', payload);
}

export async function saveSeoConfigToFirestore(
  config: Partial<SeoSettingsConfig>
): Promise<SeoSettingsConfig> {
  const normalized = stripUndefinedFields(
    normalizeSeoSettingsConfig({
      ...config,
      updatedAt: new Date().toISOString(),
    })
  );
  await saveSiteContentDoc('branding', {
    seoConfig: normalized,
  });
  return normalized;
}

export async function saveHomepageLayoutDraftToFirestore(
  currentStored: HomepageLayoutConfig | undefined | null,
  draftConfig: HomepageLayoutConfig
): Promise<HomepageLayoutConfig> {
  const next = buildSavedDraftLayoutConfig(currentStored, draftConfig);
  await saveHomepageLayoutConfigToFirestore(next);
  return next;
}

export async function publishHomepageLayoutToFirestore(
  currentStored: HomepageLayoutConfig | undefined | null,
  editedConfig: HomepageLayoutConfig
): Promise<HomepageLayoutConfig> {
  const next = buildPublishedLayoutConfig(currentStored, editedConfig);
  await saveHomepageLayoutConfigToFirestore(next);
  return next;
}

export async function restorePreviousHomepageLayoutInFirestore(
  currentStored: HomepageLayoutConfig | undefined | null
): Promise<HomepageLayoutConfig | null> {
  const next = buildRestoredLayoutConfig(currentStored);
  if (!next) return null;
  await saveHomepageLayoutConfigToFirestore(next);
  return next;
}

export async function saveFactoryShowcaseDraftToFirestore(
  currentStored: FactoryShowcaseConfig | undefined | null,
  draftConfig: FactoryShowcaseConfig
): Promise<FactoryShowcaseConfig> {
  const base = normalizeFactoryShowcaseConfig(currentStored);
  const draftSnapshot = normalizeFactoryShowcaseSnapshot(draftConfig);
  const next: FactoryShowcaseConfig = stripUndefinedFields({
    ...base,
    publishStatus: 'draft',
    draftUpdatedAt: new Date().toISOString(),
    draftState: draftSnapshot,
  });
  await saveSiteContentDoc('factory', { factoryShowcase: next });
  return next;
}

export async function publishFactoryShowcaseToFirestore(
  currentStored: FactoryShowcaseConfig | undefined | null,
  editedConfig: FactoryShowcaseConfig
): Promise<FactoryShowcaseConfig> {
  const base = normalizeFactoryShowcaseConfig(currentStored);
  const liveSnap = normalizeFactoryShowcaseSnapshot(base);
  const nextSnap = normalizeFactoryShowcaseSnapshot(editedConfig);
  const nowIso = new Date().toISOString();
  const next: FactoryShowcaseConfig = stripUndefinedFields({
    version: 1,
    ...nextSnap,
    publishStatus: 'published',
    publishedAt: nowIso,
    draftUpdatedAt: nowIso,
    draftState: null,
    previousPublished: base.publishedAt ? liveSnap : base.previousPublished || null,
  });
  await saveSiteContentDoc('factory', { factoryShowcase: next });
  return next;
}

export async function restoreFactoryShowcaseToFirestore(
  currentStored: FactoryShowcaseConfig | undefined | null
): Promise<FactoryShowcaseConfig | null> {
  const base = normalizeFactoryShowcaseConfig(currentStored);
  if (!base.previousPublished) return null;
  const prevSnap = normalizeFactoryShowcaseSnapshot(base.previousPublished);
  const currentLiveSnap = normalizeFactoryShowcaseSnapshot(base);
  const nowIso = new Date().toISOString();
  const next: FactoryShowcaseConfig = stripUndefinedFields({
    version: 1,
    ...prevSnap,
    publishStatus: 'published',
    publishedAt: nowIso,
    draftUpdatedAt: nowIso,
    draftState: null,
    previousPublished: currentLiveSnap,
  });
  await saveSiteContentDoc('factory', { factoryShowcase: next });
  return next;
}

export async function saveMenuNavigationDraftToFirestore(
  currentStored: MenuNavigationConfig | undefined | null,
  draftConfig: MenuNavigationConfig
): Promise<MenuNavigationConfig> {
  const base = normalizeMenuNavigationConfig(currentStored);
  const draftSnapshot = normalizeMenuNavigationSnapshot(draftConfig);
  const next: MenuNavigationConfig = stripUndefinedFields({
    ...base,
    publishStatus: 'draft',
    draftUpdatedAt: new Date().toISOString(),
    draftState: draftSnapshot,
  });
  await saveSiteContentDoc('menu', { menuNavigation: next });
  return next;
}

export async function publishMenuNavigationToFirestore(
  currentStored: MenuNavigationConfig | undefined | null,
  editedConfig: MenuNavigationConfig
): Promise<MenuNavigationConfig> {
  const base = normalizeMenuNavigationConfig(currentStored);
  const liveSnap = normalizeMenuNavigationSnapshot(base);
  const nextSnap = normalizeMenuNavigationSnapshot(editedConfig);
  const nowIso = new Date().toISOString();
  const next: MenuNavigationConfig = stripUndefinedFields({
    version: 1,
    ...nextSnap,
    publishStatus: 'published',
    publishedAt: nowIso,
    draftUpdatedAt: nowIso,
    draftState: null,
    previousPublished: base.publishedAt ? liveSnap : base.previousPublished || null,
  });
  await saveSiteContentDoc('menu', { menuNavigation: next });
  return next;
}

export async function restoreMenuNavigationToFirestore(
  currentStored: MenuNavigationConfig | undefined | null
): Promise<MenuNavigationConfig | null> {
  const base = normalizeMenuNavigationConfig(currentStored);
  if (!base.previousPublished) return null;
  const prevSnap = normalizeMenuNavigationSnapshot(base.previousPublished);
  const currentLiveSnap = normalizeMenuNavigationSnapshot(base);
  const nowIso = new Date().toISOString();
  const next: MenuNavigationConfig = stripUndefinedFields({
    version: 1,
    ...prevSnap,
    publishStatus: 'published',
    publishedAt: nowIso,
    draftUpdatedAt: nowIso,
    draftState: null,
    previousPublished: currentLiveSnap,
  });
  await saveSiteContentDoc('menu', { menuNavigation: next });
  return next;
}

export async function syncHeaderLockupToBrandingInFirestore(input: {
  brandIdentity: BrandIdentityConfig;
  themeStudio?: ThemeStudioConfig;
}): Promise<void> {
  const normalizedIdentity = stripUndefinedFields(
    normalizeBrandIdentityConfig({
      ...input.brandIdentity,
      updatedAt: new Date().toISOString(),
    })
  );
  const payload: Record<string, unknown> = {
    brandIdentity: normalizedIdentity,
  };
  if (input.themeStudio) {
    payload.themeStudio = stripUndefinedFields({
      ...input.themeStudio,
      updatedAt: new Date().toISOString(),
    });
  }
  await saveSiteContentDoc('branding', payload);
}

export async function saveUniformDesignToFirestore(input: {
  designId?: string;
  customerUid: string;
  title: string;
  snapshot: CustomDesignSnapshot;
  isNew?: boolean;
}): Promise<string> {
  const safeUid = sanitizeId(input.customerUid);
  const isNew = input.isNew ?? !input.designId;
  const designId = sanitizeId(input.designId || `DES-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const cleanSnapshot = stripUndefinedFields(input.snapshot);
  const payload = {
    ...cleanSnapshot,
    designId,
    customerUid: safeUid,
    title: (input.title || `${cleanSnapshot.garmentName || 'Custom Uniform'} Design`).trim().slice(0, 140),
    updatedAt: serverTimestamp(),
    ...(isNew ? { createdAt: serverTimestamp() } : {}),
  };

  try {
    await setDoc(doc(db, 'saved_designs', designId), payload, { merge: true });
    return designId;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `saved_designs/${designId}`
    );
    return designId;
  }
}

export async function deleteUniformDesignFromFirestore(designId: string): Promise<void> {
  const safeId = sanitizeId(designId);
  try {
    await deleteDoc(doc(db, 'saved_designs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `saved_designs/${safeId}`);
  }
}

export async function submitEnquiryToFirestore(input: {
  source: 'Bulk Orders' | 'Contact' | 'Custom Uniforms';
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  industry: string;
  productRequirement: string;
  quantity: string;
  customisationDetails: string;
  timeline: string;
  message: string;
  customerUid?: string | null;
  savedDesignId?: string | null;
  customDesignSnapshot?: CustomDesignSnapshot | null;
}): Promise<string> {
  const enquiryId = sanitizeId(`ENQ-${Date.now()}`);
  const activeUid =
    input.customerUid !== undefined
      ? input.customerUid
      : auth.currentUser?.uid
        ? sanitizeId(auth.currentUser.uid)
        : null;
  const cleanSnapshot = input.customDesignSnapshot
    ? stripUndefinedFields(input.customDesignSnapshot)
    : null;
  try {
    await setDoc(doc(db, 'enquiries', enquiryId), {
      enquiryId,
      source: input.source,
      companyName: input.companyName.trim().slice(0, 160),
      contactPerson: input.contactPerson.trim().slice(0, 120),
      phone: (input.phone || 'Not provided').trim().slice(0, 40),
      email: input.email.trim().slice(0, 160),
      industry: (input.industry || 'General').trim().slice(0, 120),
      productRequirement: (input.productRequirement || 'Uniforms').trim().slice(0, 240),
      quantity: (input.quantity || 'To be discussed').trim().slice(0, 80),
      customisationDetails: (input.customisationDetails || 'Standard').trim().slice(0, 500),
      timeline: (input.timeline || 'Flexible').trim().slice(0, 120),
      message: (input.message || 'Quotation requested').trim().slice(0, 4000),
      customerUid: activeUid ? sanitizeId(activeUid) : null,
      ...(input.savedDesignId ? { savedDesignId: sanitizeId(input.savedDesignId) } : {}),
      ...(cleanSnapshot ? { customDesignSnapshot: cleanSnapshot } : {}),
      status: 'New',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return enquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `enquiries/${enquiryId}`);
    return enquiryId;
  }
}

export async function updateEnquiryStatusInFirestore(
  enquiryId: string,
  status: EnquiryStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${enquiryId}`);
  }
}

export async function updateEnquiryNotesInFirestore(
  enquiryId: string,
  internalNotes: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      internalNotes: internalNotes.trim().slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${enquiryId}`);
  }
}

export async function deleteEnquiryFromFirestore(enquiryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'enquiries', enquiryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `enquiries/${enquiryId}`);
  }
}

export async function createOrderInFirestore(input: {
  orderId?: string;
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
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethodType | string;
  paymentGateway?: 'razorpay' | 'offline';
  paymentMode?: 'test' | 'live';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  paymentGatewayVerified?: boolean;
  offlinePaymentRef?: string;
  paidAt?: string | null;
  status?: OrderStatus;
  orderNotes?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  quotationId?: string;
  quoteNumber?: string;
  timelineEvents?: OrderTimelineEvent[];
}): Promise<string> {
  const orderId = sanitizeId(input.orderId || `ORD-${Date.now()}`);
  const initialTimeline: OrderTimelineEvent[] =
    input.timelineEvents && input.timelineEvents.length > 0
      ? input.timelineEvents
      : [
          {
            id: `tl-${Date.now()}`,
            status: input.status || 'Pending',
            title:
              input.paymentStatus === 'Paid'
                ? 'Order Placed & Payment Verified'
                : 'Order Created',
            note:
              input.paymentMethod === 'COD'
                ? 'Cash on Delivery order placed.'
                : input.paymentMethod === 'Bank Transfer'
                  ? `Bank transfer pending verification${input.offlinePaymentRef ? ` (Ref: ${input.offlinePaymentRef})` : ''}.`
                  : 'Order initialized for checkout.',
            actor: 'customer',
            timestamp: new Date().toISOString(),
          },
        ];

  const payload = stripUndefinedFields({
    orderId,
    customerId: sanitizeId(input.customerId),
    customerName: input.customerName.trim().slice(0, 120),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone ? input.customerPhone.trim().slice(0, 40) : null,
    organization: (input.organization || 'Direct Order').trim().slice(0, 160),
    deliveryAddress: (input.deliveryAddress || '').trim().slice(0, 500) || null,
    shippingAddress: input.shippingAddress ? stripUndefinedFields(input.shippingAddress) : null,
    billingAddress: input.billingAddress ? stripUndefinedFields(input.billingAddress) : null,
    billingSameAsShipping:
      typeof input.billingSameAsShipping === 'boolean' ? input.billingSameAsShipping : true,
    type: input.type,
    itemsSummary: input.itemsSummary.trim().slice(0, 1000),
    items: Array.isArray(input.items)
      ? input.items.slice(0, 100).map((it) => stripUndefinedFields(it))
      : undefined,
    totalUnits: Math.max(1, Number(input.totalUnits) || 1),
    subtotal: typeof input.subtotal === 'number' ? Math.max(0, input.subtotal) : undefined,
    discountAmount:
      typeof input.discountAmount === 'number' ? Math.max(0, input.discountAmount) : undefined,
    discountCode: input.discountCode ? input.discountCode.trim().slice(0, 64) : undefined,
    shippingFee:
      typeof input.shippingFee === 'number' ? Math.max(0, input.shippingFee) : undefined,
    codFee: typeof input.codFee === 'number' ? Math.max(0, input.codFee) : undefined,
    taxLabel: input.taxLabel ? input.taxLabel.trim().slice(0, 60) : undefined,
    taxPercent:
      typeof input.taxPercent === 'number'
        ? Math.max(0, Math.min(100, input.taxPercent))
        : undefined,
    taxAmount: typeof input.taxAmount === 'number' ? Math.max(0, input.taxAmount) : undefined,
    totalAmount: Math.max(0, Number(input.totalAmount) || 0),
    currency: input.currency || 'INR',
    paymentStatus: input.paymentStatus || 'Unpaid',
    paymentMethod: input.paymentMethod || 'Razorpay',
    paymentGateway: input.paymentGateway || 'razorpay',
    paymentMode: input.paymentMode || 'test',
    razorpayOrderId: input.razorpayOrderId || undefined,
    razorpayPaymentId: input.razorpayPaymentId || undefined,
    razorpaySignature: input.razorpaySignature || undefined,
    paymentGatewayVerified: input.paymentGatewayVerified === true ? true : undefined,
    offlinePaymentRef: input.offlinePaymentRef || undefined,
    paidAt: input.paidAt || undefined,
    status: input.status || 'Pending',
    orderNotes: input.orderNotes ? input.orderNotes.trim().slice(0, 1000) : undefined,
    invoiceNumber: input.invoiceNumber || undefined,
    invoiceDate: input.invoiceDate || undefined,
    quotationId: input.quotationId || undefined,
    quoteNumber: input.quoteNumber || undefined,
    timelineEvents: initialTimeline,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    return orderId;
  }
}

export async function finalizeOrderPaymentInFirestore(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  paymentMethod: string;
  paymentMode: 'test' | 'live';
  paidAt: string;
  invoiceNumber: string;
  invoiceDate: string;
  existingTimeline?: OrderTimelineEvent[];
}): Promise<void> {
  const safeId = sanitizeId(params.orderId);
  const timeline = [
    ...(params.existingTimeline || []),
    {
      id: `tl-${Date.now()}`,
      status: 'Payment Confirmed',
      title: 'Payment Verified via Razorpay',
      note: `Payment ID: ${params.razorpayPaymentId} (${params.paymentMethod})`,
      actor: 'gateway' as const,
      timestamp: params.paidAt,
    },
  ].slice(-40);

  try {
    await updateDoc(doc(db, 'orders', safeId), {
      paymentStatus: 'Paid',
      status: 'Payment Confirmed',
      paymentMethod: params.paymentMethod.slice(0, 60),
      paymentGateway: 'razorpay',
      paymentMode: params.paymentMode,
      razorpayOrderId: params.razorpayOrderId,
      razorpayPaymentId: params.razorpayPaymentId,
      razorpaySignature: params.razorpaySignature,
      paymentGatewayVerified: true,
      paidAt: params.paidAt,
      invoiceNumber: params.invoiceNumber,
      invoiceDate: params.invoiceDate,
      timelineEvents: timeline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function recordOrderPaymentFailureInFirestore(params: {
  orderId: string;
  failureReason: string;
  razorpayOrderId?: string;
  existingTimeline?: OrderTimelineEvent[];
}): Promise<void> {
  const safeId = sanitizeId(params.orderId);
  const nowIso = new Date().toISOString();
  const timeline = [
    ...(params.existingTimeline || []),
    {
      id: `tl-${Date.now()}`,
      status: 'Failed',
      title: 'Payment Attempt Failed',
      note: params.failureReason.slice(0, 260),
      actor: 'gateway' as const,
      timestamp: nowIso,
    },
  ].slice(-40);

  try {
    await updateDoc(
      doc(db, 'orders', safeId),
      stripUndefinedFields({
        paymentStatus: 'Failed',
        razorpayOrderId: params.razorpayOrderId || undefined,
        failedAt: nowIso,
        failureReason: params.failureReason.slice(0, 300),
        timelineEvents: timeline,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function requestOrderCancellationInFirestore(params: {
  orderId: string;
  reason: string;
  existingTimeline?: OrderTimelineEvent[];
}): Promise<void> {
  const safeId = sanitizeId(params.orderId);
  const nowIso = new Date().toISOString();
  const timeline = [
    ...(params.existingTimeline || []),
    {
      id: `tl-${Date.now()}`,
      status: 'Cancellation Requested',
      title: 'Customer Requested Order Cancellation',
      note: params.reason.trim().slice(0, 300),
      actor: 'customer' as const,
      timestamp: nowIso,
    },
  ].slice(-40);

  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status: 'Cancellation Requested',
      cancellationRequest: {
        requestedAt: nowIso,
        reason: params.reason.trim().slice(0, 400),
        status: 'Pending',
      },
      timelineEvents: timeline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function requestOrderReturnInFirestore(params: {
  orderId: string;
  reason: string;
  existingTimeline?: OrderTimelineEvent[];
}): Promise<void> {
  const safeId = sanitizeId(params.orderId);
  const nowIso = new Date().toISOString();
  const timeline = [
    ...(params.existingTimeline || []),
    {
      id: `tl-${Date.now()}`,
      status: 'Return Requested',
      title: 'Customer Requested Return / Refund',
      note: params.reason.trim().slice(0, 300),
      actor: 'customer' as const,
      timestamp: nowIso,
    },
  ].slice(-40);

  try {
    await updateDoc(doc(db, 'orders', safeId), {
      status: 'Return Requested',
      returnRefundRequest: {
        requestedAt: nowIso,
        reason: params.reason.trim().slice(0, 400),
        status: 'Pending',
      },
      timelineEvents: timeline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function updateOrderInFirestore(
  orderId: string,
  updates: Partial<{
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: string;
    paymentGateway: 'razorpay' | 'offline';
    paymentMode: 'test' | 'live';
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
    paymentGatewayVerified: boolean;
    offlinePaymentRef: string;
    paidAt: string | null;
    refundedAmount: number;
    refunds: OrderRefundSummaryItem[];
    courierName: string;
    trackingNumber: string;
    trackingUrl: string;
    expectedDeliveryDate: string;
    adminNotes: string;
    invoiceNumber: string;
    invoiceDate: string;
    cancellationRequest: Order['cancellationRequest'];
    returnRefundRequest: Order['returnRefundRequest'];
    timelineEvents: OrderTimelineEvent[];
  }>
): Promise<void> {
  const safeId = sanitizeId(orderId);
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      ...stripUndefinedFields(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${safeId}`);
  }
}

export async function recordTransactionInFirestore(input: {
  transactionId?: string;
  orderId: string;
  quotationId?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  currency?: string;
  paymentGateway: 'razorpay' | 'offline';
  mode: 'test' | 'live';
  method: string;
  status: PaymentTransaction['status'];
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignatureVerified?: boolean;
  offlineReference?: string;
  refundedAmount?: number;
  fee?: number;
  tax?: number;
  failureReason?: string;
  notes?: string;
}): Promise<string> {
  const transactionId = sanitizeId(input.transactionId || `TXN-${Date.now()}`);
  try {
    await setDoc(
      doc(db, 'transactions', transactionId),
      stripUndefinedFields({
        transactionId,
        orderId: sanitizeId(input.orderId),
        quotationId: input.quotationId || undefined,
        customerId: sanitizeId(input.customerId),
        customerName: input.customerName.trim().slice(0, 120),
        customerEmail: input.customerEmail.trim().slice(0, 160),
        amount: Math.max(0, Number(input.amount) || 0),
        currency: input.currency || 'INR',
        paymentGateway: input.paymentGateway,
        mode: input.mode,
        method: input.method.slice(0, 60),
        status: input.status,
        razorpayOrderId: input.razorpayOrderId || undefined,
        razorpayPaymentId: input.razorpayPaymentId || undefined,
        razorpaySignatureVerified:
          typeof input.razorpaySignatureVerified === 'boolean'
            ? input.razorpaySignatureVerified
            : undefined,
        offlineReference: input.offlineReference || undefined,
        refundedAmount:
          typeof input.refundedAmount === 'number' ? input.refundedAmount : undefined,
        fee: typeof input.fee === 'number' ? input.fee : undefined,
        tax: typeof input.tax === 'number' ? input.tax : undefined,
        failureReason: input.failureReason ? input.failureReason.slice(0, 300) : undefined,
        notes: input.notes ? input.notes.slice(0, 1000) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return transactionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `transactions/${transactionId}`);
    return transactionId;
  }
}

export async function updateTransactionInFirestore(
  transactionId: string,
  updates: Partial<{
    status: PaymentTransaction['status'];
    refundedAmount: number;
    notes: string;
    razorpayPaymentId: string;
    razorpaySignatureVerified: boolean;
  }>
): Promise<void> {
  const safeId = sanitizeId(transactionId);
  try {
    await updateDoc(doc(db, 'transactions', safeId), {
      ...stripUndefinedFields(updates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${safeId}`);
  }
}

export async function recordRefundInFirestore(input: {
  refundId?: string;
  orderId: string;
  transactionId?: string;
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  razorpayPaymentId: string;
  razorpayRefundId?: string;
  amount: number;
  currency?: string;
  reason: string;
  status: PaymentRefund['status'];
  initiatedBy: string;
  mode: 'test' | 'live';
  notes?: string;
}): Promise<string> {
  const refundId = sanitizeId(input.refundId || `RFD-${Date.now()}`);
  try {
    await setDoc(
      doc(db, 'refunds', refundId),
      stripUndefinedFields({
        refundId,
        orderId: sanitizeId(input.orderId),
        transactionId: input.transactionId || undefined,
        customerId: sanitizeId(input.customerId),
        customerName: input.customerName ? input.customerName.slice(0, 120) : undefined,
        customerEmail: input.customerEmail ? input.customerEmail.slice(0, 160) : undefined,
        razorpayPaymentId: input.razorpayPaymentId.slice(0, 128),
        razorpayRefundId: input.razorpayRefundId ? input.razorpayRefundId.slice(0, 128) : undefined,
        amount: Math.max(0.01, Number(input.amount) || 0),
        currency: input.currency || 'INR',
        reason: input.reason.trim().slice(0, 400),
        status: input.status,
        initiatedBy: input.initiatedBy.slice(0, 160),
        mode: input.mode,
        notes: input.notes ? input.notes.slice(0, 1000) : undefined,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return refundId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `refunds/${refundId}`);
    return refundId;
  }
}

export async function savePaymentSettingsToFirestore(
  config: PaymentSettingsConfig
): Promise<void> {
  const cleanConfig = stripUndefinedFields({
    ...config,
    updatedAt: new Date().toISOString(),
  });
  await saveSiteContentDoc('payment', {
    paymentSettings: cleanConfig,
  });
}

export async function upsertCustomerProfileInFirestore(input: {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  marketingConsent?: boolean;
  industry?: string;
  customerType?: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
  signupSource?: string;
  marketingPreferences?: MarketingPreferences;
}): Promise<void> {
  const uid = sanitizeId(input.uid);
  const ref = doc(db, 'customers', uid);
  const nowIso = new Date().toISOString();
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      const consent = Boolean(input.marketingConsent);
      await setDoc(ref, {
        uid,
        name: (input.name || 'Customer').trim().slice(0, 120),
        email: input.email.trim().slice(0, 160),
        phone: (input.phone || '').trim().slice(0, 40),
        orderCount: 0,
        marketingConsent: consent,
        consentTimestamp: consent ? nowIso : null,
        unsubscribeStatus: false,
        unsubscribedAt: null,
        unsubscribeToken: generateUnsubscribeToken(),
        customerType: input.customerType || 'Retail',
        industry: (input.industry || '').trim().slice(0, 120),
        signupSource: (input.signupSource || 'account-registration').trim().slice(0, 80),
        marketingPreferences: input.marketingPreferences || {
          productLaunches: true,
          corporateUpdates: true,
          exclusiveOffers: true,
          newCollections: true,
        },
        bounced: false,
        blocklisted: false,
        confirmationStatus: 'not-required',
        addresses: [],
        wishlist: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = existing.data();
      const updates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (input.name && input.name.trim()) {
        updates.name = input.name.trim().slice(0, 120);
      }
      if (input.phone !== undefined) {
        updates.phone = input.phone.trim().slice(0, 40);
      }
      if (!data.unsubscribeToken) {
        updates.unsubscribeToken = generateUnsubscribeToken();
      }
      await updateDoc(ref, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `customers/${uid}`, false);
  }
}

export async function updateCustomerProfileInFirestore(
  uid: string,
  updates: {
    name?: string;
    email?: string;
    phone?: string;
    industry?: string;
    addresses?: SavedAddress[];
    wishlist?: string[];
  }
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) payload.name = updates.name.trim().slice(0, 120);
  if (updates.email !== undefined && updates.email.trim()) {
    payload.email = updates.email.trim().slice(0, 160);
  }
  if (updates.phone !== undefined) payload.phone = updates.phone.trim().slice(0, 40);
  if (updates.industry !== undefined) payload.industry = updates.industry.trim().slice(0, 120);
  if (updates.addresses !== undefined) payload.addresses = updates.addresses.slice(0, 10);
  if (updates.wishlist !== undefined) payload.wishlist = updates.wishlist.slice(0, 100);
  try {
    await updateDoc(doc(db, 'customers', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${safeUid}`);
  }
}

export async function adminUpdateCustomerRecordInFirestore(
  uid: string,
  updates: {
    name?: string;
    phone?: string;
    customerType?: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
    industry?: string;
    marketingConsent?: boolean;
    unsubscribeStatus?: boolean;
    bounced?: boolean;
    blocklisted?: boolean;
    notes?: string;
  }
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.name !== undefined) payload.name = updates.name.trim().slice(0, 120);
  if (updates.phone !== undefined) payload.phone = updates.phone.trim().slice(0, 40);
  if (updates.customerType !== undefined) payload.customerType = updates.customerType;
  if (updates.industry !== undefined) payload.industry = updates.industry.trim().slice(0, 120);
  if (updates.bounced !== undefined) payload.bounced = updates.bounced;
  if (updates.blocklisted !== undefined) payload.blocklisted = updates.blocklisted;
  if (updates.notes !== undefined) payload.notes = updates.notes.trim().slice(0, 1000);
  if (updates.marketingConsent !== undefined) {
    payload.marketingConsent = updates.marketingConsent;
    payload.consentTimestamp = updates.marketingConsent ? nowIso : null;
    payload.unsubscribeStatus = !updates.marketingConsent;
    payload.unsubscribedAt = updates.marketingConsent ? null : nowIso;
    payload.unsubscribeProof = null;
  } else if (updates.unsubscribeStatus !== undefined) {
    payload.unsubscribeStatus = updates.unsubscribeStatus;
    if (updates.unsubscribeStatus) {
      payload.marketingConsent = false;
      payload.unsubscribedAt = nowIso;
    }
  }
  try {
    await updateDoc(doc(db, 'customers', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${safeUid}`);
  }
}

export async function updateCustomerMarketingPreference(
  uid: string,
  email: string,
  optIn: boolean,
  source: 'account-preferences' | 'admin' = 'account-preferences',
  preferences?: MarketingPreferences
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const nowIso = new Date().toISOString();
  try {
    const payload: Record<string, unknown> = {
      marketingConsent: optIn,
      consentTimestamp: optIn ? nowIso : null,
      unsubscribeStatus: !optIn,
      unsubscribedAt: optIn ? null : nowIso,
      unsubscribeProof: null,
      updatedAt: serverTimestamp(),
    };
    if (preferences) {
      payload.marketingPreferences = preferences;
    }
    await updateDoc(doc(db, 'customers', safeUid), payload);
    if (!optIn) {
      const eventId = sanitizeId(`UNSUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
      await setDoc(doc(db, 'unsubscribe_events', eventId), {
        eventId,
        uid: safeUid,
        email: email.trim().slice(0, 160),
        source,
        collectionType: 'customers',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${safeUid}`);
  }
}

export async function unsubscribeCustomerByToken(uid: string, token: string): Promise<void> {
  const safeUid = sanitizeId(uid);
  const cleanToken = token.trim();
  if (!safeUid || cleanToken.length < 24) {
    throw new Error('Invalid or incomplete unsubscribe link.');
  }
  const nowIso = new Date().toISOString();
  await updateDoc(doc(db, 'customers', safeUid), {
    marketingConsent: false,
    unsubscribeStatus: true,
    unsubscribedAt: nowIso,
    unsubscribeProof: cleanToken,
    updatedAt: serverTimestamp(),
  });
  try {
    const eventId = sanitizeId(`UNSUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
    await setDoc(doc(db, 'unsubscribe_events', eventId), {
      eventId,
      uid: safeUid,
      source: 'unsubscribe-link',
      collectionType: 'customers',
      tokenUsed: cleanToken,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log error after customer opt-out already succeeded
  }
}

export async function subscribeToNewsletterInFirestore(input: {
  email: string;
  name?: string;
  companyName?: string;
  phone?: string;
  customerType?: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
  industry?: string;
  interestedCategories?: string[];
  consentSource: string;
  consentPurpose: string;
  preferences: MarketingPreferences;
  doubleOptIn?: boolean;
}): Promise<{ subscriberId: string; status: SubscriberStatus }> {
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const subscriberId = sanitizeId(
    `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );
  const status: SubscriberStatus = input.doubleOptIn ? 'pending' : 'subscribed';
  const confirmationStatus = input.doubleOptIn ? 'pending' : 'confirmed';
  const nowIso = new Date().toISOString();

  try {
    await setDoc(doc(db, 'newsletter_subscribers', subscriberId), {
      subscriberId,
      email: cleanEmail,
      name: (input.name || cleanEmail.split('@')[0]).trim().slice(0, 120),
      companyName: (input.companyName || '').trim().slice(0, 160) || null,
      phone: (input.phone || '').trim().slice(0, 40) || null,
      customerType: input.customerType || 'Newsletter',
      industry: (input.industry || '').trim().slice(0, 120) || null,
      interestedCategories: (input.interestedCategories || []).slice(0, 20),
      subscriptionStatus: status,
      consentStatus: true,
      consentTimestamp: nowIso,
      consentSource: input.consentSource.trim().slice(0, 80) || 'storefront-newsletter',
      consentPurpose:
        input.consentPurpose.trim().slice(0, 240) ||
        'Explicit opt-in for CHOUDHARY & SONS product launches, uniform updates & seasonal offers',
      preferences: input.preferences,
      confirmationStatus,
      unsubscribeStatus: false,
      unsubscribedAt: null,
      unsubscribeToken: generateUnsubscribeToken(),
      bounced: false,
      blocklisted: false,
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { subscriberId, status };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletter_subscribers/${subscriberId}`);
    return { subscriberId, status };
  }
}

export async function unsubscribeSubscriberByToken(
  subscriberId: string,
  token: string
): Promise<void> {
  const safeId = sanitizeId(subscriberId);
  const cleanToken = token.trim();
  if (!safeId || cleanToken.length < 24) {
    throw new Error('Invalid or incomplete unsubscribe link.');
  }
  const nowIso = new Date().toISOString();
  await updateDoc(doc(db, 'newsletter_subscribers', safeId), {
    consentStatus: false,
    unsubscribeStatus: true,
    subscriptionStatus: 'unsubscribed',
    unsubscribedAt: nowIso,
    unsubscribeProof: cleanToken,
    updatedAt: serverTimestamp(),
  });
  try {
    const eventId = sanitizeId(`UNSUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
    await setDoc(doc(db, 'unsubscribe_events', eventId), {
      eventId,
      uid: safeId,
      source: 'newsletter-link',
      collectionType: 'newsletter_subscribers',
      tokenUsed: cleanToken,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log error after subscriber opt-out already succeeded
  }
}

export async function saveNewsletterSubscriberByAdmin(
  input: {
    subscriberId?: string;
    email: string;
    name: string;
    companyName?: string;
    phone?: string;
    customerType: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
    industry?: string;
    interestedCategories?: string[];
    subscriptionStatus: SubscriberStatus;
    consentStatus: boolean;
    consentTimestamp?: string | null;
    consentSource: string;
    consentPurpose: string;
    preferences: MarketingPreferences;
    confirmationStatus: 'confirmed' | 'pending' | 'not-required';
    unsubscribeStatus: boolean;
    bounced?: boolean;
    blocklisted?: boolean;
    notes?: string;
  },
  isNew: boolean
): Promise<string> {
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Valid email address is required.');
  }

  const id = sanitizeId(
    input.subscriberId || `SUB-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );
  const nowIso = new Date().toISOString();

  const resolvedStatus: SubscriberStatus = input.blocklisted
    ? 'blocklisted'
    : input.bounced
      ? 'bounced'
      : input.unsubscribeStatus
        ? 'unsubscribed'
        : input.consentStatus
          ? input.subscriptionStatus === 'pending'
            ? 'pending'
            : 'subscribed'
          : 'pending';

  const payload = {
    email: cleanEmail,
    name: (input.name || cleanEmail.split('@')[0]).trim().slice(0, 120),
    companyName: (input.companyName || '').trim().slice(0, 160) || null,
    phone: (input.phone || '').trim().slice(0, 40) || null,
    customerType: input.customerType || 'Newsletter',
    industry: (input.industry || '').trim().slice(0, 120) || null,
    interestedCategories: (input.interestedCategories || []).slice(0, 20),
    subscriptionStatus: resolvedStatus,
    consentStatus: Boolean(input.consentStatus) && !input.unsubscribeStatus && !input.blocklisted,
    consentTimestamp:
      input.consentStatus && !input.unsubscribeStatus ? input.consentTimestamp || nowIso : null,
    consentSource: (input.consentSource || 'admin-manual').trim().slice(0, 80),
    consentPurpose: (
      input.consentPurpose || 'Documented opt-in recorded by administrator'
    )
      .trim()
      .slice(0, 240),
    preferences: input.preferences,
    confirmationStatus: input.confirmationStatus || 'confirmed',
    unsubscribeStatus: Boolean(input.unsubscribeStatus),
    unsubscribedAt: input.unsubscribeStatus ? nowIso : null,
    unsubscribeProof: null,
    bounced: Boolean(input.bounced),
    blocklisted: Boolean(input.blocklisted),
    notes: (input.notes || '').trim().slice(0, 1000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(doc(db, 'newsletter_subscribers', id), {
        subscriberId: id,
        unsubscribeToken: generateUnsubscribeToken(),
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'newsletter_subscribers', id), payload);
    }

    if (payload.unsubscribeStatus) {
      const eventId = sanitizeId(`UNSUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
      await setDoc(doc(db, 'unsubscribe_events', eventId), {
        eventId,
        uid: id,
        email: cleanEmail,
        source: 'admin',
        collectionType: 'newsletter_subscribers',
        createdAt: serverTimestamp(),
      });
    }

    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `newsletter_subscribers/${id}`
    );
    return id;
  }
}

export async function deleteNewsletterSubscriberFromFirestore(
  subscriberId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'newsletter_subscribers', sanitizeId(subscriberId)));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `newsletter_subscribers/${subscriberId}`
    );
  }
}

/**
 * Compliance-strict CSV importer:
 * Imported contacts NEVER automatically receive consentStatus=true or 'subscribed' unless
 * the CSV row explicitly provides verifiable documented consent proof (consent=true + timestamp).
 */
export async function importContactsCsvToFirestore(
  rows: Array<{
    email: string;
    name?: string;
    companyName?: string;
    phone?: string;
    customerType?: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
    industry?: string;
    documentedConsent?: boolean;
    consentTimestamp?: string;
    consentSource?: string;
  }>,
  existingEmails: Set<string>
): Promise<{ imported: number; skippedDuplicates: number; skippedInvalid: number }> {
  let imported = 0;
  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  const validRows: typeof rows = [];
  const seen = new Set<string>(existingEmails);

  for (const row of rows) {
    const cleanEmail = (row.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      skippedInvalid += 1;
      continue;
    }
    if (seen.has(cleanEmail)) {
      skippedDuplicates += 1;
      continue;
    }
    seen.add(cleanEmail);
    validRows.push({ ...row, email: cleanEmail });
  }

  for (let i = 0; i < validRows.length; i += 200) {
    const chunk = validRows.slice(i, i + 200);
    const batch = writeBatch(db);

    for (const row of chunk) {
      const id = sanitizeId(
        `SUB-IMP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      );
      const hasValidDocumentedConsent = Boolean(
        row.documentedConsent === true &&
          row.consentTimestamp &&
          !Number.isNaN(Date.parse(row.consentTimestamp))
      );

      batch.set(doc(db, 'newsletter_subscribers', id), {
        subscriberId: id,
        email: row.email.slice(0, 160),
        name: (row.name || row.email.split('@')[0]).trim().slice(0, 120),
        companyName: (row.companyName || '').trim().slice(0, 160) || null,
        phone: (row.phone || '').trim().slice(0, 40) || null,
        customerType: row.customerType || 'Corporate',
        industry: (row.industry || '').trim().slice(0, 120) || null,
        interestedCategories: [],
        subscriptionStatus: hasValidDocumentedConsent ? 'subscribed' : 'pending',
        consentStatus: hasValidDocumentedConsent,
        consentTimestamp: hasValidDocumentedConsent ? row.consentTimestamp : null,
        consentSource: (row.consentSource || 'csv-import').trim().slice(0, 80),
        consentPurpose: hasValidDocumentedConsent
          ? 'Imported with documented opt-in timestamp'
          : 'Imported contact awaiting documented opt-in confirmation',
        preferences: {
          productLaunches: true,
          corporateUpdates: true,
          exclusiveOffers: true,
          newCollections: true,
        },
        confirmationStatus: hasValidDocumentedConsent ? 'confirmed' : 'pending',
        unsubscribeStatus: false,
        unsubscribedAt: null,
        unsubscribeToken: generateUnsubscribeToken(),
        bounced: false,
        blocklisted: false,
        notes: hasValidDocumentedConsent ? '' : 'Imported without verified marketing consent.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      imported += 1;
    }

    await batch.commit();
  }

  return { imported, skippedDuplicates, skippedInvalid };
}

export async function saveCampaignToFirestore(
  input: {
    campaignId?: string;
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
    ctaLabel: string;
    ctaUrl: string;
    featuredProductIds: string[];
    blocks?: EmailContentBlock[];
    audienceType?: EmailAudienceType;
    segmentId?: EmailSegmentId;
    selectedRecipientEmails?: string[];
    status: CampaignStatus;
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
    idempotencyKey?: string;
    providerUsed?: string;
    providerMessageIds?: string[];
    providerStatusNote?: string;
    lastError?: string;
    scheduledAt?: string | null;
    sentAt?: string | null;
    lastTestAt?: string | null;
    lastTestRecipient?: string;
  },
  isNew: boolean
): Promise<string> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    throw new Error(
      'Verified administrator authentication is required before saving or sending campaigns.'
    );
  }

  const cleanTitle = input.title.trim().slice(0, 160);
  const cleanSubject = input.subject.trim().slice(0, 200);
  const cleanReplyTo = input.replyTo ? input.replyTo.trim().slice(0, 160) : '';

  if (cleanTitle.length < 2) {
    throw new Error('Campaign title must be at least 2 characters long.');
  }
  if (cleanSubject.length < 2) {
    throw new Error('Email subject line must be at least 2 characters long.');
  }
  if (cleanReplyTo && !isStrictEmailAddress(cleanReplyTo)) {
    throw new Error(
      `Invalid Reply-To email ("${cleanReplyTo}"). Enter a valid address such as choudharyandsons.co@gmail.com or leave Reply-To blank.`
    );
  }

  const generatedId = `CMP-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const id = sanitizeId(input.campaignId || generatedId);
  const cleanBlocks = Array.isArray(input.blocks)
    ? stripUndefinedFields(
        input.blocks
          .filter((b): b is EmailContentBlock => Boolean(b && typeof b === 'object'))
          .slice(0, 20)
      )
    : [];
  const cleanFeaturedIds = (input.featuredProductIds || [])
    .filter((pid): pid is string => typeof pid === 'string' && pid.trim().length > 0)
    .slice(0, 12);
  const cleanSelectedEmails = (input.selectedRecipientEmails || [])
    .filter((em): em is string => typeof em === 'string' && em.trim().length > 0)
    .slice(0, 500);
  const cleanProviderIds = Array.isArray(input.providerMessageIds)
    ? input.providerMessageIds
        .filter((mid): mid is string => typeof mid === 'string' && mid.trim().length > 0)
        .slice(0, 500)
    : null;

  const clampCount = (val: unknown): number => {
    const num = Number(val);
    if (!Number.isFinite(num)) return 0;
    return Math.min(1_000_000, Math.max(0, Math.trunc(num)));
  };

  const clampOptionalCount = (val: unknown): number | null => {
    if (val === undefined || val === null) return null;
    return clampCount(val);
  };

  const payload = {
    title: cleanTitle,
    type: normalizeCampaignType(input.type),
    subject: cleanSubject,
    previewText: (input.previewText || '').trim().slice(0, 240),
    senderName: input.senderName ? input.senderName.trim().slice(0, 120) : null,
    replyTo: cleanReplyTo || null,
    heading: (input.heading || cleanTitle).trim().slice(0, 200),
    bodyText: input.bodyText.trim().slice(0, 16000),
    bannerImageUrl: input.bannerImageUrl ? input.bannerImageUrl.trim().slice(0, 2048) : null,
    bannerImagePublicId: input.bannerImagePublicId
      ? input.bannerImagePublicId.trim().slice(0, 255)
      : null,
    offerDetails: input.offerDetails ? input.offerDetails.trim().slice(0, 600) : null,
    discountCode: input.discountCode ? input.discountCode.trim().slice(0, 80) : null,
    ctaLabel: (input.ctaLabel || '').trim().slice(0, 80),
    ctaUrl: (input.ctaUrl || '').trim().slice(0, 2048),
    featuredProductIds: cleanFeaturedIds,
    blocks: cleanBlocks,
    audienceType: normalizeAudienceType(input.audienceType),
    segmentId: (input.segmentId || 'all-eligible').slice(0, 80),
    selectedRecipientEmails: cleanSelectedEmails,
    status: input.status,
    recipientCount: clampCount(input.recipientCount),
    eligibleCount: clampOptionalCount(input.eligibleCount),
    excludedCount: clampOptionalCount(input.excludedCount),
    attemptedCount: clampOptionalCount(input.attemptedCount),
    acceptedCount: clampOptionalCount(input.acceptedCount),
    deliveredCount: clampCount(input.deliveredCount),
    failedCount: clampCount(input.failedCount),
    bouncedCount: clampCount(input.bouncedCount),
    openedCount: clampCount(input.openedCount),
    clickedCount: clampCount(input.clickedCount),
    unsubscribedCount: clampCount(input.unsubscribedCount),
    idempotencyKey: input.idempotencyKey ? input.idempotencyKey.trim().slice(0, 128) : null,
    providerUsed: input.providerUsed ? input.providerUsed.slice(0, 40) : null,
    providerMessageIds: cleanProviderIds,
    providerStatusNote: input.providerStatusNote
      ? input.providerStatusNote.trim().slice(0, 400)
      : null,
    lastError: input.lastError ? input.lastError.slice(0, 500) : null,
    scheduledAt: input.scheduledAt ? String(input.scheduledAt).slice(0, 64) : null,
    sentAt: input.sentAt ? String(input.sentAt).slice(0, 64) : null,
    lastTestAt: input.lastTestAt ? String(input.lastTestAt).slice(0, 64) : null,
    lastTestRecipient: input.lastTestRecipient
      ? input.lastTestRecipient.trim().slice(0, 160)
      : null,
    updatedAt: serverTimestamp(),
  };

  const docRef = doc(db, 'campaigns', id);
  let performCreate = isNew;
  let existingData: Record<string, unknown> | null = null;
  if (!isNew) {
    try {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) {
        performCreate = true;
      } else {
        existingData = existingSnap.data();
      }
    } catch (readErr) {
      const msg = readErr instanceof Error ? readErr.message : String(readErr);
      if (/permission-denied|Missing or insufficient permissions/i.test(msg)) {
        handleFirestoreError(readErr, OperationType.GET, `campaigns/${id}`);
      }
    }
  }

  try {
    if (performCreate) {
      await setDoc(docRef, {
        campaignId: id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = { ...payload };
      if (existingData) {
        const hasValidExistingCampaignId =
          typeof existingData.campaignId === 'string' &&
          /^[a-zA-Z0-9_-]{1,128}$/.test(existingData.campaignId);
        if (!hasValidExistingCampaignId) {
          updatePayload.campaignId = id;
        }
        if (!(existingData.createdAt instanceof Timestamp)) {
          updatePayload.createdAt = serverTimestamp();
        }
      }
      await updateDoc(docRef, updatePayload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      performCreate ? OperationType.CREATE : OperationType.UPDATE,
      `campaigns/${id}`
    );
    return id;
  }
}

export async function deleteCampaignFromFirestore(campaignId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'campaigns', campaignId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `campaigns/${campaignId}`);
  }
}

export async function saveEmailTemplatesConfigToFirestore(
  templates: EmailTemplateItem[]
): Promise<void> {
  const cleanTemplates = stripUndefinedFields(templates.slice(0, 50));
  await saveSiteContentDoc('branding', {
    emailTemplates: cleanTemplates,
  });
}

export async function saveNewsletterConfigToFirestore(config: NewsletterConfig): Promise<void> {
  const cleanConfig = stripUndefinedFields(config);
  await saveSiteContentDoc('branding', {
    newsletterConfig: cleanConfig,
  });
}

export async function saveQuotationToFirestore(
  input: {
    quotationId?: string;
    quoteNumber: string;
    enquiryId?: string;
    customerUid?: string | null;
    customerName: string;
    companyName: string;
    customerEmail: string;
    customerPhone: string;
    items: QuotationItem[];
    subtotal: number;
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
    paymentStatus?: Quotation['paymentStatus'];
    paymentLinkId?: string;
    paymentLinkUrl?: string;
    linkedOrderId?: string;
    validUntil: string;
    notes: string;
    status: QuotationStatus;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.quotationId || `QTN-${Date.now()}`);
  const payload = stripUndefinedFields({
    quoteNumber: input.quoteNumber.trim().slice(0, 64),
    enquiryId: input.enquiryId ? sanitizeId(input.enquiryId) : null,
    customerUid: input.customerUid ? sanitizeId(input.customerUid) : null,
    customerName: input.customerName.trim().slice(0, 120),
    companyName: input.companyName.trim().slice(0, 160),
    customerEmail: input.customerEmail.trim().slice(0, 160),
    customerPhone: input.customerPhone.trim().slice(0, 40),
    items: input.items.slice(0, 50),
    subtotal: Math.max(0, Number(input.subtotal) || 0),
    discountAmount: Math.max(0, Number(input.discountAmount) || 0),
    discountNote: input.discountNote ? input.discountNote.trim().slice(0, 200) : null,
    taxLabel: input.taxLabel.trim().slice(0, 60),
    taxPercent: Math.max(0, Math.min(100, Number(input.taxPercent) || 0)),
    taxAmount: Math.max(0, Number(input.taxAmount) || 0),
    grandTotal: Math.max(0, Number(input.grandTotal) || 0),
    depositPercent:
      typeof input.depositPercent === 'number'
        ? Math.max(0, Math.min(100, input.depositPercent))
        : undefined,
    depositAmount:
      typeof input.depositAmount === 'number' ? Math.max(0, input.depositAmount) : undefined,
    paidAmount: typeof input.paidAmount === 'number' ? Math.max(0, input.paidAmount) : undefined,
    balanceDue: typeof input.balanceDue === 'number' ? Math.max(0, input.balanceDue) : undefined,
    paymentStatus: input.paymentStatus || undefined,
    paymentLinkId: input.paymentLinkId || undefined,
    paymentLinkUrl: input.paymentLinkUrl || undefined,
    linkedOrderId: input.linkedOrderId || undefined,
    validUntil: input.validUntil.trim().slice(0, 32),
    notes: input.notes.trim().slice(0, 2000),
    status: input.status,
    updatedAt: serverTimestamp(),
  });
  try {
    if (isNew) {
      await setDoc(doc(db, 'quotations', id), {
        quotationId: id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'quotations', id), payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `quotations/${id}`);
    return id;
  }
}

export async function approveQuotationInFirestore(params: {
  quotationId: string;
  uid: string;
  email: string;
  note?: string;
}): Promise<void> {
  const safeId = sanitizeId(params.quotationId);
  try {
    await updateDoc(doc(db, 'quotations', safeId), {
      status: 'Accepted',
      customerApproval: {
        approvedAt: new Date().toISOString(),
        approvedByUid: sanitizeId(params.uid),
        approvedByEmail: params.email.trim().slice(0, 160),
        note: params.note ? params.note.trim().slice(0, 240) : '',
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `quotations/${safeId}`);
  }
}

export async function recordQuotationPaymentInFirestore(params: {
  quotationId: string;
  paidAmount: number;
  grandTotal: number;
  linkedOrderId?: string;
  approvedByUid?: string;
  approvedByEmail?: string;
}): Promise<void> {
  const safeId = sanitizeId(params.quotationId);
  const clampedPaid = Math.min(params.grandTotal, Math.max(0, params.paidAmount));
  const balanceDue = Math.max(0, Math.round((params.grandTotal - clampedPaid) * 100) / 100);
  const paymentStatus = balanceDue <= 0 ? 'Paid' : clampedPaid > 0 ? 'Partially Paid' : 'Unpaid';
  const payload: Record<string, unknown> = {
    status: 'Accepted',
    paidAmount: clampedPaid,
    balanceDue,
    paymentStatus,
    updatedAt: serverTimestamp(),
  };
  if (params.linkedOrderId) {
    payload.linkedOrderId = sanitizeId(params.linkedOrderId);
  }
  if (params.approvedByUid && params.approvedByEmail) {
    payload.customerApproval = {
      approvedAt: new Date().toISOString(),
      approvedByUid: sanitizeId(params.approvedByUid),
      approvedByEmail: params.approvedByEmail.trim().slice(0, 160),
    };
  }
  try {
    await updateDoc(doc(db, 'quotations', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `quotations/${safeId}`);
  }
}

export async function deleteQuotationFromFirestore(quotationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'quotations', quotationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quotations/${quotationId}`);
  }
}

export async function addAdminRecordInFirestore(input: {
  uid: string;
  email: string;
  name: string;
}): Promise<void> {
  const uid = sanitizeId(input.uid);
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: input.email.trim().slice(0, 160),
      name: input.name.trim().slice(0, 120),
      role: 'admin',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${uid}`);
  }
}

export async function removeAdminRecordFromFirestore(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

/**
 * Admin-only one-click seeder to populate Firestore with the initial 7 categories,
 * 14 realistic uniform products, 3 hero banners, and default site content documents.
 */
export async function seedInitialCatalogToFirestore(): Promise<void> {
  const batch = writeBatch(db);

  INITIAL_CATEGORIES.forEach((cat) => {
    batch.set(doc(db, 'categories', cat.id), {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      shortDesc: cat.shortDesc,
      fabricFocus: cat.fabricFocus,
      moqNote: cat.moqNote,
      silhouette: cat.silhouette,
      swatchHex: cat.swatchHex,
      imageUrl: cat.imageUrl || null,
      visible: true,
      sortOrder: cat.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  INITIAL_PRODUCTS.forEach((prod) => {
    const basePrice = prod.compareAtPrice ?? prod.price;
    const salePrice = prod.compareAtPrice ? prod.price : null;
    batch.set(doc(db, 'products', prod.id), {
      productId: prod.id,
      name: prod.name,
      slug: prod.slug,
      sku: prod.sku,
      description: prod.description,
      categoryId: prod.categoryId,
      categorySlug: prod.categorySlug,
      categoryName: prod.categoryName,
      price: basePrice,
      salePrice,
      moq: prod.moq,
      images: prod.images || [],
      sizes: prod.sizes,
      colours: prod.colours,
      fabric: prod.fabric,
      gsm: prod.gsm,
      fit: prod.fit,
      features: prod.features,
      careInstructions: prod.careInstructions,
      silhouette: prod.silhouette,
      stock: prod.stock,
      featured: prod.featured,
      published: true,
      tag: prod.tag || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  INITIAL_BANNERS.forEach((ban) => {
    batch.set(doc(db, 'banners', ban.id), {
      id: ban.id,
      kicker: ban.kicker,
      headline: ban.headline,
      subheadline: ban.subheadline,
      primaryCtaLabel: ban.primaryCtaLabel,
      primaryCtaRoute: ban.primaryCtaRoute,
      secondaryCtaLabel: ban.secondaryCtaLabel,
      secondaryCtaRoute: ban.secondaryCtaRoute,
      theme: ban.theme,
      imageUrl: ban.imageUrl || null,
      active: ban.active,
      sortOrder: ban.sortOrder,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch.set(doc(db, 'site_content', 'branding'), {
    docId: 'branding',
    logoUrl: INITIAL_BRAND_SETTINGS.logoDataUrl,
    brandTagline: INITIAL_BRAND_SETTINGS.brandTagline,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'site_content', 'about'), {
    docId: 'about',
    aboutTitle: INITIAL_BRAND_SETTINGS.aboutTitle,
    aboutLead: INITIAL_BRAND_SETTINGS.aboutLead,
    aboutParagraph1: INITIAL_BRAND_SETTINGS.aboutParagraph1,
    aboutParagraph2: INITIAL_BRAND_SETTINGS.aboutParagraph2,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'site_content', 'contact'), {
    docId: 'contact',
    contactEmail: INITIAL_BRAND_SETTINGS.contactEmail,
    contactPhone: INITIAL_BRAND_SETTINGS.contactPhone,
    officeAddress: INITIAL_BRAND_SETTINGS.officeAddress,
    workingHours: INITIAL_BRAND_SETTINGS.workingHours,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'site_content', 'settings'), {
    docId: 'settings',
    currencySymbol: INITIAL_BRAND_SETTINGS.currencySymbol,
    defaultMoq: INITIAL_BRAND_SETTINGS.defaultMoq,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}

// --- JOURNAL / BLOG LISTENERS & CRUD ---

export function subscribePublicBlogCategories(
  onData: (categories: BlogCategory[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'blog_categories'), where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToBlogCategory(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blog_categories', false);
    }
  );
}

export function subscribeAllBlogCategoriesAdmin(onData: (categories: BlogCategory[]) => void) {
  return onSnapshot(
    collection(db, 'blog_categories'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToBlogCategory(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blog_categories', false);
    }
  );
}

export function subscribePublicBlogPosts(
  onData: (posts: BlogPost[], hasLiveDocs: boolean) => void
) {
  const q = query(collection(db, 'blog_posts'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const list = snap.docs
        .map((d) => mapDocToBlogPost(d.id, d.data()))
        .filter((post) => {
          if (post.publishedAt) {
            const parsed = Date.parse(post.publishedAt);
            if (Number.isFinite(parsed) && parsed > nowMs) return false;
          }
          return true;
        })
        .sort((a, b) => {
          const da = Date.parse(a.publishedAt || a.createdAt || '') || 0;
          const dbMs = Date.parse(b.publishedAt || b.createdAt || '') || 0;
          return dbMs - da;
        });
      onData(list, !snap.empty);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blog_posts', false);
    }
  );
}

export function subscribeAllBlogPostsAdmin(onData: (posts: BlogPost[]) => void) {
  return onSnapshot(
    collection(db, 'blog_posts'),
    (snap) => {
      const list = snap.docs
        .map((d) => mapDocToBlogPost(d.id, d.data()))
        .sort((a, b) => {
          const da = Date.parse(a.updatedAt || a.publishedAt || a.createdAt || '') || 0;
          const dbMs = Date.parse(b.updatedAt || b.publishedAt || b.createdAt || '') || 0;
          return dbMs - da;
        });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'blog_posts', false);
    }
  );
}

export async function saveBlogCategoryToFirestore(
  input: {
    id?: string;
    name: string;
    slug?: string;
    description: string;
    active: boolean;
    sortOrder: number;
  },
  isNew: boolean
): Promise<string> {
  const cleanSlug = normalizeSlug(input.slug || input.name, 128) || slugifyBlogSlug(input.name);
  if (!cleanSlug || cleanSlug.length < 2) {
    throw new Error('Category slug must contain at least 2 lowercase letters or numbers.');
  }
  const id = sanitizeId(input.id || `blog-cat-${cleanSlug}-${Date.now().toString(36).slice(-4)}`);
  const docRef = doc(db, 'blog_categories', id);

  const payload = {
    slug: cleanSlug,
    name: input.name.trim().slice(0, 120),
    description: (input.description || '').trim().slice(0, 400),
    active: Boolean(input.active),
    sortOrder: Math.max(0, Math.min(1000, Number(input.sortOrder) || 1)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `blog_categories/${id}`
    );
    return id;
  }
}

export async function deleteBlogCategoryFromFirestore(categoryId: string): Promise<void> {
  const safeId = sanitizeId(categoryId);
  try {
    await deleteDoc(doc(db, 'blog_categories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blog_categories/${safeId}`);
  }
}

export async function saveBlogPostToFirestore(
  input: Omit<BlogPost, 'id' | 'postId' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    postId?: string;
  },
  isNew: boolean
): Promise<string> {
  const cleanSlug = normalizeSlug(input.slug || input.title, 160) || slugifyBlogSlug(input.title);
  if (!cleanSlug || cleanSlug.length < 2) {
    throw new Error('Article slug must contain at least 2 lowercase characters.');
  }

  const id = sanitizeId(input.id || input.postId || `post-${Date.now()}-${cleanSlug.slice(0, 20)}`);
  const docRef = doc(db, 'blog_posts', id);

  const cleanCoverUrl = (input.coverImageUrl || '').trim();
  if (cleanCoverUrl && !isValidBannerUrl(cleanCoverUrl)) {
    throw new Error('Cover image URL must be a valid http(s) or relative path.');
  }

  const cleanBlocks = (input.blocks || [])
    .slice(0, 40)
    .map((block) => stripUndefinedFields(block));

  const status: BlogPostStatus =
    input.status === 'published' || input.status === 'scheduled' ? input.status : 'draft';

  const payload = {
    title: input.title.trim().slice(0, 200),
    slug: cleanSlug,
    categoryId: sanitizeId(input.categoryId || 'blog-cat-corporate'),
    categorySlug: normalizeSlug(input.categorySlug || input.categoryName, 128) || 'corporate-uniforms',
    categoryName: (input.categoryName || 'Corporate Uniforms').trim().slice(0, 120),
    tags: (input.tags || []).map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 16),
    excerpt: (input.excerpt || '').trim().slice(0, 500),
    introduction: (input.introduction || '').trim().slice(0, 2000),
    coverImageUrl: cleanCoverUrl ? cleanCoverUrl.slice(0, 2048) : null,
    coverImagePublicId: input.coverImagePublicId ? input.coverImagePublicId.trim().slice(0, 255) : null,
    coverImageAlt: (input.coverImageAlt || input.title).trim().slice(0, 200),
    socialImageUrl: input.socialImageUrl ? input.socialImageUrl.trim().slice(0, 2048) : null,
    authorName: (input.authorName || 'CHOUDHARY & SONS Editorial').trim().slice(0, 120),
    status,
    scheduledAt: status === 'scheduled' && input.scheduledAt ? input.scheduledAt.slice(0, 64) : null,
    publishedAt:
      status === 'published'
        ? (input.publishedAt || new Date().toISOString()).slice(0, 64)
        : input.publishedAt
          ? input.publishedAt.slice(0, 64)
          : null,
    featured: Boolean(input.featured),
    homepageOrder: Math.max(0, Math.min(1000, Number(input.homepageOrder) || 99)),
    readingTimeMinutes: Math.max(1, Math.min(120, Math.round(Number(input.readingTimeMinutes) || 3))),
    blocks: cleanBlocks,
    relatedProductIds: (input.relatedProductIds || []).map((p) => sanitizeId(p)).slice(0, 12),
    relatedCategorySlugs: (input.relatedCategorySlugs || [])
      .map((s) => normalizeSlug(s, 128))
      .filter(Boolean)
      .slice(0, 10),
    ctaLabel: input.ctaLabel ? input.ctaLabel.trim().slice(0, 80) : null,
    ctaRoute: input.ctaRoute ? String(input.ctaRoute).trim().slice(0, 80) : null,
    seoTitle: input.seoTitle ? input.seoTitle.trim().slice(0, 160) : null,
    seoDescription: input.seoDescription ? input.seoDescription.trim().slice(0, 320) : null,
    canonicalUrl: input.canonicalUrl ? input.canonicalUrl.trim().slice(0, 512) : null,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(docRef, {
        id,
        postId: id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `blog_posts/${id}`
    );
    return id;
  }
}

export async function deleteBlogPostFromFirestore(postId: string): Promise<void> {
  const safeId = sanitizeId(postId);
  try {
    await deleteDoc(doc(db, 'blog_posts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `blog_posts/${safeId}`);
  }
}

export async function seedInitialJournalDataToFirestore(): Promise<void> {
  const batch = writeBatch(db);

  DEFAULT_BLOG_CATEGORIES.forEach((cat) => {
    batch.set(
      doc(db, 'blog_categories', cat.id),
      {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        active: cat.active,
        sortOrder: cat.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });

  INITIAL_BLOG_POSTS.forEach((post) => {
    batch.set(
      doc(db, 'blog_posts', post.id),
      {
        id: post.id,
        postId: post.postId,
        title: post.title,
        slug: post.slug,
        categoryId: post.categoryId,
        categorySlug: post.categorySlug,
        categoryName: post.categoryName,
        tags: post.tags,
        excerpt: post.excerpt,
        introduction: post.introduction,
        coverImageUrl: post.coverImageUrl || null,
        coverImagePublicId: post.coverImagePublicId || null,
        coverImageAlt: post.coverImageAlt || post.title,
        socialImageUrl: post.socialImageUrl || null,
        authorName: post.authorName,
        status: post.status,
        scheduledAt: post.scheduledAt || null,
        publishedAt: post.publishedAt || new Date().toISOString(),
        featured: post.featured,
        homepageOrder: post.homepageOrder,
        readingTimeMinutes: post.readingTimeMinutes,
        blocks: post.blocks.map((b) => stripUndefinedFields(b)),
        relatedProductIds: post.relatedProductIds,
        relatedCategorySlugs: post.relatedCategorySlugs,
        ctaLabel: post.ctaLabel || null,
        ctaRoute: post.ctaRoute || null,
        seoTitle: post.seoTitle || null,
        seoDescription: post.seoDescription || null,
        canonicalUrl: post.canonicalUrl || null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed-journal');
  }
}
