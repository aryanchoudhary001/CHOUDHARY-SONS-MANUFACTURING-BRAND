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
  AdminUserRecord,
  AnimationPresetId,
  BrandSettings,
  CampaignStatus,
  CampaignType,
  Category,
  CustomerProfile,
  EmailCampaign,
  Enquiry,
  EnquiryStatus,
  HeroBanner,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Quotation,
  QuotationItem,
  QuotationStatus,
  SavedAddress,
  ThemePresetId,
  UnsubscribeEvent,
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
    active: visible,
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToBanner(id: string, data: Record<string, unknown>): HeroBanner {
  return {
    id,
    kicker: (data.kicker as string) || '',
    headline: (data.headline as string) || '',
    subheadline: (data.subheadline as string) || '',
    primaryCtaLabel: (data.primaryCtaLabel as string) || 'Explore Collection',
    primaryCtaRoute: (data.primaryCtaRoute as HeroBanner['primaryCtaRoute']) || 'products',
    secondaryCtaLabel: (data.secondaryCtaLabel as string) || 'Request Bulk Quote',
    secondaryCtaRoute: (data.secondaryCtaRoute as HeroBanner['secondaryCtaRoute']) || 'bulk-orders',
    theme: data.theme === 'light' ? 'light' : 'dark',
    imageUrl: typeof data.imageUrl === 'string' && data.imageUrl ? data.imageUrl : undefined,
    imagePublicId:
      typeof data.imagePublicId === 'string' && data.imagePublicId
        ? data.imagePublicId
        : undefined,
    active: Boolean(data.active),
    sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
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
    source: data.source === 'Contact' ? 'Contact' : 'Bulk Orders',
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
    status: (data.status as EnquiryStatus) || 'New',
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToOrder(id: string, data: Record<string, unknown>): Order {
  const createdStr = formatTimestamp(data.createdAt);
  return {
    id,
    orderId: (data.orderId as string) || id,
    customerId: (data.customerId as string) || '',
    customerName: (data.customerName as string) || '',
    customerEmail: (data.customerEmail as string) || '',
    organization: (data.organization as string) || 'Direct Order',
    deliveryAddress:
      typeof data.deliveryAddress === 'string' && data.deliveryAddress
        ? data.deliveryAddress
        : undefined,
    type: data.type === 'B2B Bulk' ? 'B2B Bulk' : 'Retail',
    itemsSummary: (data.itemsSummary as string) || '',
    totalUnits: typeof data.totalUnits === 'number' ? data.totalUnits : 1,
    totalAmount: typeof data.totalAmount === 'number' ? data.totalAmount : 0,
    paymentStatus: (data.paymentStatus as PaymentStatus) || 'Unpaid',
    status: (data.status as OrderStatus) || 'Pending',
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
    addresses,
    wishlist,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToCampaign(id: string, data: Record<string, unknown>): EmailCampaign {
  return {
    id,
    campaignId: (data.campaignId as string) || id,
    title: (data.title as string) || '',
    type: (data.type as CampaignType) || 'Brand Update',
    subject: (data.subject as string) || '',
    previewText: (data.previewText as string) || '',
    heading: (data.heading as string) || '',
    bodyText: (data.bodyText as string) || '',
    ctaLabel: (data.ctaLabel as string) || 'Explore Collection',
    ctaUrl: (data.ctaUrl as string) || '',
    featuredProductIds: Array.isArray(data.featuredProductIds)
      ? (data.featuredProductIds as string[])
      : [],
    status: (data.status as CampaignStatus) || 'Draft',
    recipientCount: typeof data.recipientCount === 'number' ? data.recipientCount : 0,
    deliveredCount: typeof data.deliveredCount === 'number' ? data.deliveredCount : 0,
    failedCount: typeof data.failedCount === 'number' ? data.failedCount : 0,
    providerUsed: typeof data.providerUsed === 'string' ? data.providerUsed : undefined,
    lastError: typeof data.lastError === 'string' ? data.lastError : undefined,
    sentAt: typeof data.sentAt === 'string' ? data.sentAt : null,
    createdAt: formatTimestamp(data.createdAt),
    updatedAt: formatTimestamp(data.updatedAt),
  };
}

function mapDocToQuotation(id: string, data: Record<string, unknown>): Quotation {
  const items = Array.isArray(data.items)
    ? (data.items as QuotationItem[]).filter((i) => i && typeof i === 'object')
    : [];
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
    grandTotal: typeof data.grandTotal === 'number' ? data.grandTotal : 0,
    validUntil: (data.validUntil as string) || '',
    notes: (data.notes as string) || '',
    status: (data.status as QuotationStatus) || 'Draft',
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
    where('docId', 'in', ['branding', 'about', 'contact', 'policies'])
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
    images: input.images.filter(Boolean).slice(0, 10),
    imagePublicIds: (input.imagePublicIds || []).slice(0, 10).map((v) => String(v || '').slice(0, 255)),
    imageAngles: (input.imageAngles || []).slice(0, 10).map((v) => String(v || 'Front View').slice(0, 40)),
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
    sortOrder: number;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.id || `cat-${Date.now()}`);
  const docRef = doc(db, 'categories', id);
  const payload = {
    slug: slugify(input.slug || input.name),
    name: input.name.trim().slice(0, 120),
    shortDesc: input.shortDesc.trim().slice(0, 500),
    fabricFocus: input.fabricFocus.trim().slice(0, 200),
    moqNote: input.moqNote.trim().slice(0, 120),
    silhouette: input.silhouette,
    swatchHex: input.swatchHex.slice(0, 16),
    imageUrl: input.imageUrl ? input.imageUrl.slice(0, 2048) : null,
    imagePublicId: input.imagePublicId ? input.imagePublicId.slice(0, 255) : null,
    visible: Boolean(input.visible),
    sortOrder: Math.max(0, Number(input.sortOrder) || 1),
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

export async function deleteCategoryFromFirestore(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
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
    active: boolean;
    sortOrder: number;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.id || `ban-${Date.now()}`);
  const docRef = doc(db, 'banners', id);
  const payload = {
    kicker: input.kicker.trim().slice(0, 120),
    headline: input.headline.trim().slice(0, 180),
    subheadline: input.subheadline.trim().slice(0, 500),
    primaryCtaLabel: input.primaryCtaLabel.trim().slice(0, 60),
    primaryCtaRoute: input.primaryCtaRoute.trim().slice(0, 60),
    secondaryCtaLabel: input.secondaryCtaLabel.trim().slice(0, 60),
    secondaryCtaRoute: input.secondaryCtaRoute.trim().slice(0, 60),
    theme: input.theme,
    imageUrl: input.imageUrl ? input.imageUrl.slice(0, 2048) : null,
    imagePublicId: input.imagePublicId ? input.imagePublicId.slice(0, 255) : null,
    active: Boolean(input.active),
    sortOrder: Math.max(0, Number(input.sortOrder) || 1),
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
  docId: 'branding' | 'about' | 'contact' | 'policies' | 'settings',
  fields: Record<string, string | number | null>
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

export async function submitEnquiryToFirestore(input: {
  source: 'Bulk Orders' | 'Contact';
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
}): Promise<string> {
  const enquiryId = sanitizeId(`ENQ-${Date.now()}`);
  const activeUid =
    input.customerUid !== undefined
      ? input.customerUid
      : auth.currentUser?.uid
        ? sanitizeId(auth.currentUser.uid)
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
      productRequirement: (input.productRequirement || 'Uniforms').trim().slice(0, 200),
      quantity: (input.quantity || 'To be discussed').trim().slice(0, 80),
      customisationDetails: (input.customisationDetails || 'Standard').trim().slice(0, 240),
      timeline: (input.timeline || 'Flexible').trim().slice(0, 120),
      message: (input.message || 'Quotation requested').trim().slice(0, 2000),
      customerUid: activeUid ? sanitizeId(activeUid) : null,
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
  customerId: string;
  customerName: string;
  customerEmail: string;
  organization: string;
  deliveryAddress?: string;
  type: 'Retail' | 'B2B Bulk';
  itemsSummary: string;
  totalUnits: number;
  totalAmount: number;
}): Promise<string> {
  const orderId = sanitizeId(`ORD-${Date.now()}`);
  try {
    await setDoc(doc(db, 'orders', orderId), {
      orderId,
      customerId: sanitizeId(input.customerId),
      customerName: input.customerName.trim().slice(0, 120),
      customerEmail: input.customerEmail.trim().slice(0, 160),
      organization: (input.organization || 'Direct Order').trim().slice(0, 160),
      deliveryAddress: (input.deliveryAddress || '').trim().slice(0, 500) || null,
      type: input.type,
      itemsSummary: input.itemsSummary.trim().slice(0, 1000),
      totalUnits: Math.max(1, Number(input.totalUnits) || 1),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      paymentStatus: 'Unpaid',
      status: 'Pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    return orderId;
  }
}

export async function updateOrderInFirestore(
  orderId: string,
  updates: { status?: OrderStatus; paymentStatus?: PaymentStatus }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function upsertCustomerProfileInFirestore(input: {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  marketingConsent?: boolean;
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
      // Ensure existing legacy customer accounts receive an unsubscribeToken if absent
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
  if (updates.addresses !== undefined) payload.addresses = updates.addresses.slice(0, 10);
  if (updates.wishlist !== undefined) payload.wishlist = updates.wishlist.slice(0, 100);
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
  source: 'account-preferences' | 'admin' = 'account-preferences'
): Promise<void> {
  const safeUid = sanitizeId(uid);
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'customers', safeUid), {
      marketingConsent: optIn,
      consentTimestamp: optIn ? nowIso : null,
      unsubscribeStatus: !optIn,
      unsubscribedAt: optIn ? null : nowIso,
      unsubscribeProof: null,
      updatedAt: serverTimestamp(),
    });
    if (!optIn) {
      const eventId = sanitizeId(`UNSUB-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
      await setDoc(doc(db, 'unsubscribe_events', eventId), {
        eventId,
        uid: safeUid,
        email: email.trim().slice(0, 160),
        source,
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
      tokenUsed: cleanToken,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log error after customer opt-out already succeeded
  }
}

export async function saveCampaignToFirestore(
  input: {
    campaignId?: string;
    title: string;
    type: CampaignType;
    subject: string;
    previewText: string;
    heading: string;
    bodyText: string;
    ctaLabel: string;
    ctaUrl: string;
    featuredProductIds: string[];
    status: CampaignStatus;
    recipientCount: number;
    deliveredCount: number;
    failedCount: number;
    providerUsed?: string;
    lastError?: string;
    sentAt?: string | null;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.campaignId || `CMP-${Date.now()}`);
  const payload = {
    title: input.title.trim().slice(0, 160),
    type: input.type,
    subject: input.subject.trim().slice(0, 200),
    previewText: input.previewText.trim().slice(0, 240),
    heading: input.heading.trim().slice(0, 200),
    bodyText: input.bodyText.trim().slice(0, 8000),
    ctaLabel: input.ctaLabel.trim().slice(0, 80),
    ctaUrl: input.ctaUrl.trim().slice(0, 2048),
    featuredProductIds: input.featuredProductIds.slice(0, 8),
    status: input.status,
    recipientCount: Math.max(0, Number(input.recipientCount) || 0),
    deliveredCount: Math.max(0, Number(input.deliveredCount) || 0),
    failedCount: Math.max(0, Number(input.failedCount) || 0),
    providerUsed: input.providerUsed ? input.providerUsed.slice(0, 40) : null,
    lastError: input.lastError ? input.lastError.slice(0, 500) : null,
    sentAt: input.sentAt || null,
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(doc(db, 'campaigns', id), {
        campaignId: id,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'campaigns', id), payload);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `campaigns/${id}`);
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
    validUntil: string;
    notes: string;
    status: QuotationStatus;
  },
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(input.quotationId || `QTN-${Date.now()}`);
  const payload = {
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
    validUntil: input.validUntil.trim().slice(0, 32),
    notes: input.notes.trim().slice(0, 2000),
    status: input.status,
    updatedAt: serverTimestamp(),
  };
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
