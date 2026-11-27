import {
  CustomerProfile,
  EmailCampaign,
  EmailContentBlock,
  EmailSegmentId,
  EmailTemplateItem,
  Enquiry,
  MarketingPreferences,
  NewsletterConfig,
  NewsletterSubscriber,
  Product,
  UnsubscribeEvent,
} from '../types';

export const DEFAULT_NEWSLETTER_CONFIG: NewsletterConfig = {
  enabled: true,
  doubleOptInEnabled: false,
  popupEnabled: false,
  heading: 'Receive Private Collection Previews & Uniform Briefs',
  subheading:
    'Subscribe for curated uniform launches, corporate apparel lookbooks, and institutional seasonal offers from CHOUDHARY & SONS.',
};

export const DEFAULT_MARKETING_PREFERENCES: MarketingPreferences = {
  productLaunches: true,
  corporateUpdates: true,
  exclusiveOffers: true,
  newCollections: true,
};

export const BUILTIN_EMAIL_TEMPLATES: EmailTemplateItem[] = [
  {
    id: 'tpl-new-collection-launch',
    name: 'New Collection Launch',
    category: 'New Collection Launch',
    description: 'Editorial showcase for newly milled corporate, hospitality, or industrial uniform collections.',
    subject: 'Introducing Our New Tailored Uniform Collection | CHOUDHARY & SONS',
    previewText: 'Explore precision-crafted corporate and institutional silhouettes engineered for enduring daily wear.',
    heading: 'The New Tailored Collection Is Here',
    bodyText:
      'Discover our newest generation of corporate shirting, suiting, and architectural workwear. Crafted from breathable high-twist weaves with reinforced seams and colourfast dye consistency across multi-location reorders.',
    offerDetails: 'Complimentary fabric swatch folio & custom logo sampling on corporate orders of 50+ units.',
    discountCode: '',
    ctaLabel: 'Explore the Collection',
    ctaUrl: 'https://choudharyandsons.co.in/products',
    blocks: [
      {
        id: 'blk-ncl-1',
        type: 'heading',
        badgeText: 'Editorial Highlight',
        title: 'Engineered for Consistency Across Every Department',
        alignment: 'left',
      },
      {
        id: 'blk-ncl-2',
        type: 'paragraph',
        text: 'From boardroom tailoring to front-desk hospitality and technical workshops, every garment pairs clean architectural lines with industrial wash durability.',
        alignment: 'left',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-corporate-uniform-campaign',
    name: 'Corporate Uniform Campaign',
    category: 'Corporate Uniform Campaign',
    description: 'B2B executive suiting, formal shirting, and turnkey multi-branch uniform programme outreach.',
    subject: 'Turnkey Corporate Uniform Programmes — Precision Tailoring at Scale',
    previewText: 'Standardised sizing, branded embroidery, and scheduled replenishment for enterprise teams.',
    heading: 'Elevate Your Organization’s Visual Identity',
    bodyText:
      'CHOUDHARY & SONS partners with corporate offices, luxury hospitality groups, healthcare networks, and retail chains to manufacture cohesive uniform wardrobes built for multi-year team consistency.',
    offerDetails: 'Dedicated account sizing kits, embroidered branding proofs, and GST-invoiced bulk pricing.',
    discountCode: 'CORP-PROGRAM',
    ctaLabel: 'Customise Your Uniforms',
    ctaUrl: 'https://choudharyandsons.co.in/custom-uniforms',
    blocks: [
      {
        id: 'blk-corp-1',
        type: 'promo-banner',
        badgeText: 'B2B Uniform Studio',
        title: 'Build Your Custom Specification Online',
        text: 'Choose fabrics, pantone-matched collar trims, logo placement zones, and upload artwork directly for rapid quotation.',
        ctaLabel: 'Open Uniform Studio',
        ctaUrl: 'https://choudharyandsons.co.in/custom-uniforms',
        alignment: 'left',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-new-customer-welcome',
    name: 'New Customer Welcome',
    category: 'New Customer Welcome',
    description: 'Warm, structured welcome message introducing CHOUDHARY & SONS craftsmanship and bulk workflow.',
    subject: 'Welcome to CHOUDHARY & SONS — Elite Apparel & Uniform Manufacturing',
    previewText: 'Thank you for connecting with CHOUDHARY & SONS. Explore our catalogue and bespoke uniform studio.',
    heading: 'Welcome to CHOUDHARY & SONS',
    bodyText:
      'Thank you for joining CHOUDHARY & SONS. Whether you are outfitting an executive office, hospitality property, clinical staff, or industrial facility, our manufacturing atelier combines bespoke tailoring standards with dependable wholesale production.',
    offerDetails: 'First-order priority sampling available when you submit a specification from your account.',
    discountCode: 'WELCOME-CS',
    ctaLabel: 'Browse Uniform Catalogue',
    ctaUrl: 'https://choudharyandsons.co.in/products',
    blocks: [
      {
        id: 'blk-wel-1',
        type: 'paragraph',
        text: 'As a registered partner or subscriber, you will only receive updates matching your chosen preferences — including new collection lookbooks, technical fabric releases, and seasonal institutional pricing.',
        alignment: 'left',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-best-sellers',
    name: 'Best Sellers',
    category: 'Best Sellers',
    description: 'Curated grid of top-ordered corporate shirts, blazers, scrubs, and industrial sets.',
    subject: 'Client Favourites: Our Most Reordered Uniform Silhouettes',
    previewText: 'See the high-retention uniforms trusted by procurement teams nationwide.',
    heading: 'Most-Requested Silhouettes Across Industries',
    bodyText:
      'Trusted for repeat replenishment orders, these proven silhouettes deliver exceptional drape, moisture management, and colour retention through demanding workdays.',
    offerDetails: 'Guaranteed fabric dye-lot continuity on scheduled quarterly reorders.',
    discountCode: '',
    ctaLabel: 'View Best Sellers',
    ctaUrl: 'https://choudharyandsons.co.in/products',
    blocks: [
      {
        id: 'blk-bs-1',
        type: 'heading',
        badgeText: 'Client Favourites',
        title: 'Featured Core Silhouettes',
        alignment: 'left',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-seasonal-offer',
    name: 'Seasonal Offer',
    category: 'Seasonal Offer',
    description: 'Clean seasonal & festival procurement privilege announcement with dedicated offer code box.',
    subject: 'Seasonal Institutional Procurement Privilege — CHOUDHARY & SONS',
    previewText: 'Lock in seasonal wholesale pricing and priority loom allocation for upcoming uniform rollouts.',
    heading: 'Seasonal Procurement Privilege',
    bodyText:
      'Plan your upcoming seasonal uniform rollout ahead of peak production cycles. Lock in dedicated loom allocation, custom embroidery scheduling, and volume-tiered pricing on confirmed orders placed this month.',
    offerDetails: 'Volume savings apply on 100+ unit orders across corporate, healthcare, and industrial lines.',
    discountCode: 'SEASONAL15',
    ctaLabel: 'Request Bulk Quote',
    ctaUrl: 'https://choudharyandsons.co.in/bulk-orders',
    blocks: [
      {
        id: 'blk-sea-1',
        type: 'coupon',
        title: 'Quote Reference Code for Bulk Enquiries',
        couponCode: 'SEASONAL15',
        text: 'Mention this reference in your Bulk Orders or Custom Uniforms enquiry before month-end.',
        alignment: 'center',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-custom-uniform-enquiry',
    name: 'Custom Uniform Enquiry',
    category: 'Custom Uniform Enquiry',
    description: 'Invitation to configure custom garments, brand logos, fabrics, and measurements.',
    subject: 'Design Your Organisation’s Custom Uniforms Online',
    previewText: 'Configure colours, collar accents, embroidery placements, and size breakdowns in minutes.',
    heading: 'Customise Uniforms Built Around Your Brand',
    bodyText:
      'Our interactive Custom Uniform Studio lets your procurement and HR team specify fabric GSM, trim colours, high-density embroidery or screen printing placements, and standard or custom measurement charts — saved directly to your CHOUDHARY & SONS account.',
    offerDetails: 'Receive a tailored formal quotation and production lead-time schedule within 24 business hours.',
    discountCode: '',
    ctaLabel: 'Launch Custom Uniform Studio',
    ctaUrl: 'https://choudharyandsons.co.in/custom-uniforms',
    blocks: [
      {
        id: 'blk-cust-1',
        type: 'paragraph',
        text: 'Need bespoke guidance? Reply directly to this email or attach your company brand guidelines inside the studio.',
        alignment: 'left',
      },
    ],
    isBuiltIn: true,
  },
  {
    id: 'tpl-product-announcement',
    name: 'Product Announcement',
    category: 'Product Announcement',
    description: 'Single-focus announcement for a newly added SKU, technical fabric, or flagship garment.',
    subject: 'New Release: Precision Performance Uniform Line | CHOUDHARY & SONS',
    previewText: 'Engineered with breathable stretch weave and reinforced bartack construction.',
    heading: 'New Release: Engineered for All-Day Poise',
    bodyText:
      'Meet our newest flagship release — designed after extensive feedback from hospitality leaders, corporate teams, and clinical administrators seeking crisp structure without restricting movement.',
    offerDetails: 'Ready stock available in core sizes XS–4XL with custom branding turnaround in 10–14 days.',
    discountCode: '',
    ctaLabel: 'Inspect Product Specifications',
    ctaUrl: 'https://choudharyandsons.co.in/products',
    blocks: [],
    isBuiltIn: true,
  },
  {
    id: 'tpl-minimal-editorial',
    name: 'Minimal Editorial Email',
    category: 'Minimal Editorial',
    description: 'Understated architectural letter for executive announcements, catalogue notes, and client follow-ups.',
    subject: 'A Note from the CHOUDHARY & SONS Tailoring Desk',
    previewText: 'Craftsmanship standards, material provenance, and upcoming seasonal production windows.',
    heading: 'Precision in Every Seam',
    bodyText:
      'Dear Partner,\n\nEvery uniform represents the people who wear it. At CHOUDHARY & SONS, our production floor begins each season by auditing yarn twist, shrinkage tolerance, and stitch density so your team steps forward with quiet confidence.\n\nIf you are preparing uniform refreshes or multi-site onboarding for the coming quarter, our tailoring desk is ready to assist.',
    offerDetails: '',
    discountCode: '',
    ctaLabel: 'Connect With Our Team',
    ctaUrl: 'https://choudharyandsons.co.in/contact',
    blocks: [],
    isBuiltIn: true,
  },
];

export interface AttractionPreset {
  id: string;
  label: string;
  description: string;
  recommendedSegment: EmailSegmentId;
  templateId: string;
}

export const CUSTOMER_ATTRACTION_PRESETS: AttractionPreset[] = [
  {
    id: 'preset-welcome',
    label: 'Welcome Email Flow',
    description: 'Onboard new subscribers & customers with brand heritage and studio guide.',
    recommendedSegment: 'new-subscribers',
    templateId: 'tpl-new-customer-welcome',
  },
  {
    id: 'preset-new-collection',
    label: 'New Collection Launch',
    description: 'Showcase freshly released uniform lines to collection-opted contacts.',
    recommendedSegment: 'opted-in-new-collections',
    templateId: 'tpl-new-collection-launch',
  },
  {
    id: 'preset-product-launch',
    label: 'Product Launch Alert',
    description: 'Highlight flagship SKUs with real catalog specs & pricing.',
    recommendedSegment: 'opted-in-product-updates',
    templateId: 'tpl-product-announcement',
  },
  {
    id: 'preset-seasonal',
    label: 'Seasonal Procurement Offer',
    description: 'Promote volume-tiered seasonal pricing to offer-opted recipients.',
    recommendedSegment: 'opted-in-offers',
    templateId: 'tpl-seasonal-offer',
  },
  {
    id: 'preset-corporate-brochure',
    label: 'Corporate Uniform Brochure',
    description: 'Target corporate enquiry leads and enterprise accounts.',
    recommendedSegment: 'corporate-enquiries',
    templateId: 'tpl-corporate-uniform-campaign',
  },
  {
    id: 'preset-bulk-followup',
    label: 'Bulk Enquiry Studio Follow-Up',
    description: 'Invite recent prospective buyers into the Custom Uniform Studio.',
    recommendedSegment: 'all-eligible',
    templateId: 'tpl-custom-uniform-enquiry',
  },
  {
    id: 'preset-reengagement',
    label: 'Re-engagement (Valid Consent Only)',
    description: 'Thoughtful editorial check-in strictly for existing opted-in customers.',
    recommendedSegment: 'existing-customers',
    templateId: 'tpl-minimal-editorial',
  },
];

export const EMAIL_SEGMENTS: Array<{ id: EmailSegmentId; label: string; description: string }> = [
  {
    id: 'all-eligible',
    label: 'All Eligible Opted-In Contacts',
    description: 'Every customer and subscriber with verified active opt-in consent.',
  },
  {
    id: 'new-subscribers',
    label: 'New Subscribers (Last 30 Days)',
    description: 'Opted-in newsletter & storefront signups recorded in the last 30 days.',
  },
  {
    id: 'existing-customers',
    label: 'Existing Registered Customers',
    description: 'Registered account holders with active marketing opt-in consent.',
  },
  {
    id: 'corporate-enquiries',
    label: 'Corporate Uniform Contacts',
    description: 'Opted-in contacts tagged Corporate or matching corporate uniform enquiries.',
  },
  {
    id: 'healthcare-enquiries',
    label: 'Healthcare & Clinical Contacts',
    description: 'Opted-in contacts from healthcare / medical sectors or enquiries.',
  },
  {
    id: 'industrial-enquiries',
    label: 'Industrial & Factory Contacts',
    description: 'Opted-in contacts from industrial, engineering, or manufacturing sectors.',
  },
  {
    id: 'formal-wear-interest',
    label: 'Formal & Executive Wear Interest',
    description: 'Opted-in contacts interested in corporate formal shirting, suiting, or hospitality.',
  },
  {
    id: 'opted-in-offers',
    label: 'Opted-In: Exclusive Offers',
    description: 'Contacts who specifically consented to seasonal & bulk offer communications.',
  },
  {
    id: 'opted-in-product-updates',
    label: 'Opted-In: Product Launches',
    description: 'Contacts subscribed to new SKU releases and technical fabric updates.',
  },
  {
    id: 'opted-in-new-collections',
    label: 'Opted-In: New Collections',
    description: 'Contacts subscribed to seasonal lookbooks and collection launches.',
  },
];

export interface UnifiedMarketingContact {
  key: string; // normalized lowercase email
  id: string;
  collectionType: 'customers' | 'newsletter_subscribers';
  email: string;
  name: string;
  companyName?: string;
  phone?: string;
  customerType: 'Retail' | 'Corporate' | 'Institutional' | 'Newsletter';
  industry: string;
  signupSource: string;
  interestedCategories: string[];
  hasConsent: boolean;
  consentTimestamp: string | null;
  unsubscribeStatus: boolean;
  bounced: boolean;
  blocklisted: boolean;
  confirmationStatus: 'confirmed' | 'pending' | 'not-required';
  preferences: MarketingPreferences;
  unsubscribeToken: string;
  orderCount: number;
  enquiryIndustries: string[];
  enquiryRequirements: string[];
  createdAt: string;
  eligible: boolean;
  exclusionReason?:
    | 'invalid-email'
    | 'unsubscribed'
    | 'revoked-unsubscribe-event'
    | 'no-consent'
    | 'bounced'
    | 'blocklisted'
    | 'pending-confirmation';
}

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function evaluateMarketingContacts(params: {
  customers: CustomerProfile[];
  newsletterSubscribers: NewsletterSubscriber[];
  enquiries: Enquiry[];
  unsubscribeEvents: UnsubscribeEvent[];
}): {
  allContacts: UnifiedMarketingContact[];
  eligibleContacts: UnifiedMarketingContact[];
  excludedContacts: UnifiedMarketingContact[];
  exclusionCounts: Record<string, number>;
} {
  const { customers, newsletterSubscribers, enquiries, unsubscribeEvents } = params;

  // Track latest unsubscribe event timestamp per uid and per lowercase email
  const latestUnsubByUid = new Map<string, number>();
  const latestUnsubByEmail = new Map<string, number>();
  for (const ev of unsubscribeEvents) {
    const ts = ev.createdAt ? Date.parse(ev.createdAt) : 0;
    const val = Number.isNaN(ts) ? Date.now() : ts;
    if (ev.uid) {
      const prev = latestUnsubByUid.get(ev.uid) || 0;
      if (val >= prev) latestUnsubByUid.set(ev.uid, val);
    }
    if (ev.email) {
      const eKey = ev.email.trim().toLowerCase();
      const prev = latestUnsubByEmail.get(eKey) || 0;
      if (val >= prev) latestUnsubByEmail.set(eKey, val);
    }
  }

  // Enrich with enquiry context by email
  const enquiryContextByEmail = new Map<
    string,
    { industries: string[]; requirements: string[] }
  >();
  for (const enq of enquiries) {
    const eKey = (enq.email || '').trim().toLowerCase();
    if (!eKey) continue;
    const entry = enquiryContextByEmail.get(eKey) || { industries: [], requirements: [] };
    if (enq.industry) entry.industries.push(enq.industry);
    if (enq.productRequirement) entry.requirements.push(enq.productRequirement);
    if (enq.category) entry.requirements.push(enq.category);
    enquiryContextByEmail.set(eKey, entry);
  }

  const mergedByEmail = new Map<string, UnifiedMarketingContact>();

  const computeRecord = (base: Omit<UnifiedMarketingContact, 'eligible' | 'exclusionReason'>): UnifiedMarketingContact => {
    const cleanEmail = base.email.trim().toLowerCase();
    let exclusionReason: UnifiedMarketingContact['exclusionReason'];

    if (!cleanEmail || !VALID_EMAIL_RE.test(cleanEmail)) {
      exclusionReason = 'invalid-email';
    } else if (base.blocklisted) {
      exclusionReason = 'blocklisted';
    } else if (base.bounced) {
      exclusionReason = 'bounced';
    } else if (base.unsubscribeStatus) {
      exclusionReason = 'unsubscribed';
    } else if (base.confirmationStatus === 'pending') {
      exclusionReason = 'pending-confirmation';
    } else if (!base.hasConsent) {
      exclusionReason = 'no-consent';
    } else {
      const consentMs = base.consentTimestamp ? Date.parse(base.consentTimestamp) : 0;
      const unsubMs = Math.max(
        latestUnsubByUid.get(base.id) || 0,
        latestUnsubByEmail.get(cleanEmail) || 0
      );
      if (unsubMs > 0 && (!consentMs || unsubMs >= consentMs)) {
        exclusionReason = 'revoked-unsubscribe-event';
      }
    }

    return {
      ...base,
      eligible: !exclusionReason,
      exclusionReason,
    };
  };

  // Add newsletter subscribers first
  for (const sub of newsletterSubscribers) {
    const cleanEmail = (sub.email || '').trim().toLowerCase();
    const ctx = enquiryContextByEmail.get(cleanEmail);
    const rec = computeRecord({
      key: cleanEmail || sub.id,
      id: sub.subscriberId || sub.id,
      collectionType: 'newsletter_subscribers',
      email: sub.email || '',
      name: sub.name || sub.email || 'Subscriber',
      companyName: sub.companyName,
      phone: sub.phone,
      customerType: sub.customerType || 'Newsletter',
      industry: sub.industry || ctx?.industries[0] || '',
      signupSource: sub.consentSource || 'newsletter',
      interestedCategories: sub.interestedCategories || [],
      hasConsent: sub.consentStatus === true && sub.subscriptionStatus === 'subscribed',
      consentTimestamp: sub.consentTimestamp || null,
      unsubscribeStatus: sub.unsubscribeStatus === true || sub.subscriptionStatus === 'unsubscribed',
      bounced: sub.bounced === true || sub.subscriptionStatus === 'bounced',
      blocklisted: sub.blocklisted === true || sub.subscriptionStatus === 'blocklisted',
      confirmationStatus: sub.confirmationStatus || 'not-required',
      preferences: sub.preferences || { ...DEFAULT_MARKETING_PREFERENCES },
      unsubscribeToken: sub.unsubscribeToken || '',
      orderCount: 0,
      enquiryIndustries: ctx?.industries || [],
      enquiryRequirements: ctx?.requirements || [],
      createdAt: sub.createdAt,
    });
    if (cleanEmail) mergedByEmail.set(cleanEmail, rec);
  }

  // Merge registered customers (prefer customer UID/unsubscribe token if present, preserve any stronger opt-out/blocklist!)
  for (const cust of customers) {
    const cleanEmail = (cust.email || '').trim().toLowerCase();
    const ctx = cleanEmail ? enquiryContextByEmail.get(cleanEmail) : undefined;
    const custRec = computeRecord({
      key: cleanEmail || cust.uid,
      id: cust.uid,
      collectionType: 'customers',
      email: cust.email || '',
      name: cust.name || cust.fullName || cust.email || 'Customer',
      phone: cust.phone,
      customerType: cust.customerType || 'Retail',
      industry: cust.industry || ctx?.industries[0] || '',
      signupSource: cust.signupSource || 'account-registration',
      interestedCategories: [],
      hasConsent: cust.marketingConsent === true,
      consentTimestamp: cust.consentTimestamp || null,
      unsubscribeStatus: cust.unsubscribeStatus === true,
      bounced: cust.bounced === true,
      blocklisted: cust.blocklisted === true,
      confirmationStatus: cust.confirmationStatus || 'not-required',
      preferences: cust.marketingPreferences || { ...DEFAULT_MARKETING_PREFERENCES },
      unsubscribeToken: cust.unsubscribeToken || '',
      orderCount: cust.orderCount || 0,
      enquiryIndustries: ctx?.industries || [],
      enquiryRequirements: ctx?.requirements || [],
      createdAt: cust.createdAt,
    });

    if (!cleanEmail) {
      mergedByEmail.set(cust.uid, custRec);
      continue;
    }

    const existing = mergedByEmail.get(cleanEmail);
    if (!existing) {
      mergedByEmail.set(cleanEmail, custRec);
    } else {
      // Safety-first merge: if EITHER record is unsubscribed/bounced/blocklisted, exclude.
      const anyUnsub = existing.unsubscribeStatus || custRec.unsubscribeStatus;
      const anyBounced = existing.bounced || custRec.bounced;
      const anyBlocked = existing.blocklisted || custRec.blocklisted;
      const mergedConsent = !anyUnsub && (custRec.hasConsent || existing.hasConsent);
      const latestConsentTs =
        [custRec.consentTimestamp, existing.consentTimestamp]
          .filter((x): x is string => Boolean(x))
          .sort()
          .pop() || null;

      mergedByEmail.set(
        cleanEmail,
        computeRecord({
          ...custRec,
          name: custRec.name || existing.name,
          industry: custRec.industry || existing.industry,
          interestedCategories: Array.from(
            new Set([...existing.interestedCategories, ...custRec.interestedCategories])
          ),
          hasConsent: mergedConsent,
          consentTimestamp: latestConsentTs,
          unsubscribeStatus: anyUnsub,
          bounced: anyBounced,
          blocklisted: anyBlocked,
          confirmationStatus:
            custRec.confirmationStatus === 'pending' || existing.confirmationStatus === 'pending'
              ? 'pending'
              : 'confirmed',
          unsubscribeToken: custRec.unsubscribeToken || existing.unsubscribeToken,
          collectionType: custRec.unsubscribeToken ? 'customers' : existing.collectionType,
          id: custRec.unsubscribeToken ? custRec.id : existing.id,
        })
      );
    }
  }

  const allContacts = Array.from(mergedByEmail.values());
  const eligibleContacts = allContacts.filter((c) => c.eligible);
  const excludedContacts = allContacts.filter((c) => !c.eligible);

  const exclusionCounts: Record<string, number> = {};
  for (const c of excludedContacts) {
    const r = c.exclusionReason || 'no-consent';
    exclusionCounts[r] = (exclusionCounts[r] || 0) + 1;
  }

  return { allContacts, eligibleContacts, excludedContacts, exclusionCounts };
}

export function filterContactsBySegment(
  eligibleContacts: UnifiedMarketingContact[],
  segmentId: EmailSegmentId
): UnifiedMarketingContact[] {
  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  return eligibleContacts.filter((c) => {
    const haystack = [
      c.customerType,
      c.industry,
      c.signupSource,
      ...c.interestedCategories,
      ...c.enquiryIndustries,
      ...c.enquiryRequirements,
    ]
      .join(' ')
      .toLowerCase();

    switch (segmentId) {
      case 'all-eligible':
        return true;
      case 'new-subscribers': {
        const ts = Date.parse(c.consentTimestamp || c.createdAt || '');
        return !Number.isNaN(ts) && now - ts <= thirtyDaysMs;
      }
      case 'existing-customers':
        return c.collectionType === 'customers' || c.orderCount > 0;
      case 'corporate-enquiries':
        return (
          c.customerType === 'Corporate' ||
          c.preferences.corporateUpdates ||
          /corporate|office|enterprise|executive|b2b|hospitality|hotel/.test(haystack)
        );
      case 'healthcare-enquiries':
        return /\b(health|healthcare|hospital|hospitals|clinic|clinics|medical|pharma|scrubs?|lab)\b/.test(
          haystack
        );
      case 'industrial-enquiries':
        return /industrial|factory|manufactur|engineering|safety|coverall|workshop|logistics/.test(
          haystack
        );
      case 'formal-wear-interest':
        return /formal|blazer|suit|shirt|corporate|showroom|retail|hospitality/.test(haystack);
      case 'opted-in-offers':
        return c.preferences.exclusiveOffers !== false;
      case 'opted-in-product-updates':
        return c.preferences.productLaunches !== false;
      case 'opted-in-new-collections':
        return c.preferences.newCollections !== false;
      default:
        return true;
    }
  });
}

function escapePreviewHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safePreviewUrl(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

export function generateCampaignPreviewHtml(params: {
  campaign: Partial<EmailCampaign>;
  products: Product[];
  currencySymbol: string;
  officeAddress?: string;
  contactEmail?: string;
  contactPhone?: string;
}): string {
  const { campaign, products, currencySymbol, officeAddress, contactEmail, contactPhone } = params;
  const safeBanner = safePreviewUrl(campaign.bannerImageUrl);
  const safeCta = safePreviewUrl(campaign.ctaUrl) || '#';

  const selectedProducts = (campaign.featuredProductIds || [])
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 8);

  const productCards = selectedProducts.map((p) => {
    const img = safePreviewUrl(p.images?.[0]);
    const effectivePrice =
      typeof p.salePrice === 'number' && p.salePrice > 0 && p.salePrice < p.price
        ? p.salePrice
        : p.price;
    const priceLabel = `${currencySymbol}${effectivePrice.toLocaleString('en-IN')}`;
    return `<td style="width:50%;padding:8px;vertical-align:top;">
      <div style="border:1px solid #E5E5E5;background:#FFFFFF;">
        ${img ? `<img src="${escapePreviewHtml(img)}" alt="${escapePreviewHtml(p.name)}" style="width:100%;height:170px;object-fit:cover;display:block;" />` : ''}
        <div style="padding:10px 12px;">
          <p style="margin:0 0 3px;font-size:10px;letter-spacing:0.12em;text-transform:uppercase;color:#737373;">${escapePreviewHtml(p.categoryName)}</p>
          <p style="margin:0;font-size:13px;font-weight:600;color:#000000;">${escapePreviewHtml(p.name)}</p>
          <p style="margin:4px 0 0;font-size:12px;font-family:monospace;color:#525252;">${escapePreviewHtml(priceLabel)}</p>
        </div>
      </div>
    </td>`;
  });

  const productRows: string[] = [];
  for (let i = 0; i < productCards.length; i += 2) {
    productRows.push(
      `<tr>${productCards[i]}${productCards[i + 1] || '<td style="width:50%;padding:8px;"></td>'}</tr>`
    );
  }

  const blocksHtml = (campaign.blocks || [])
    .map((b: EmailContentBlock) => {
      const align = b.alignment === 'center' ? 'center' : 'left';
      const bImg = safePreviewUrl(b.imageUrl);
      const bCta = safePreviewUrl(b.ctaUrl) || safeCta;
      if (b.type === 'heading' && b.title) {
        return `<div style="margin:20px 0 8px;text-align:${align};">
          ${b.badgeText ? `<p style="margin:0 0 4px;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#737373;">${escapePreviewHtml(b.badgeText)}</p>` : ''}
          <h2 style="margin:0;font-size:19px;color:#000000;">${escapePreviewHtml(b.title)}</h2>
        </div>`;
      }
      if (b.type === 'paragraph' && b.text) {
        return `<p style="margin:0 0 14px;font-size:14px;line-height:1.65;color:#404040;white-space:pre-line;text-align:${align};">${escapePreviewHtml(b.text)}</p>`;
      }
      if (b.type === 'image' && bImg) {
        return `<div style="margin:16px 0;text-align:${align};">
          <img src="${escapePreviewHtml(bImg)}" alt="${escapePreviewHtml(b.title || 'Image')}" style="width:100%;max-height:300px;object-fit:cover;display:block;border:1px solid #E5E5E5;" />
          ${b.text ? `<p style="margin:6px 0 0;font-size:12px;color:#525252;">${escapePreviewHtml(b.text)}</p>` : ''}
        </div>`;
      }
      if (b.type === 'image-text') {
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;border:1px solid #E5E5E5;background:#FAFAFA;">
          <tr>
            ${bImg ? `<td style="width:44%;vertical-align:top;"><img src="${escapePreviewHtml(bImg)}" style="width:100%;height:160px;object-fit:cover;display:block;" /></td>` : ''}
            <td style="padding:14px 16px;vertical-align:middle;">
              ${b.badgeText ? `<p style="margin:0 0 4px;font-size:10px;letter-spacing:0.14em;text-transform:uppercase;color:#737373;">${escapePreviewHtml(b.badgeText)}</p>` : ''}
              ${b.title ? `<h3 style="margin:0 0 6px;font-size:15px;color:#000000;">${escapePreviewHtml(b.title)}</h3>` : ''}
              ${b.text ? `<p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#404040;">${escapePreviewHtml(b.text)}</p>` : ''}
              ${b.ctaLabel ? `<span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;text-decoration:underline;">${escapePreviewHtml(b.ctaLabel)}</span>` : ''}
            </td>
          </tr>
        </table>`;
      }
      if (b.type === 'multi-image' && Array.isArray(b.images) && b.images.length > 0) {
        const imgs = b.images.filter((i) => safePreviewUrl(i.url)).slice(0, 4);
        if (!imgs.length) return '';
        const cells = imgs.map(
          (i) => `<td style="width:${imgs.length === 1 ? '100%' : '50%'};padding:5px;vertical-align:top;">
            <img src="${escapePreviewHtml(safePreviewUrl(i.url))}" style="width:100%;height:150px;object-fit:cover;display:block;border:1px solid #E5E5E5;" />
            ${i.caption ? `<p style="margin:4px 0 0;font-size:11px;color:#262626;">${escapePreviewHtml(i.caption)}</p>` : ''}
          </td>`
        );
        const rows: string[] = [];
        for (let idx = 0; idx < cells.length; idx += 2) {
          rows.push(`<tr>${cells[idx]}${cells[idx + 1] || (imgs.length > 1 ? '<td style="width:50%;padding:5px;"></td>' : '')}</tr>`);
        }
        return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:14px 0;">${rows.join('')}</table>`;
      }
      if (b.type === 'promo-banner' && (b.title || b.text)) {
        return `<div style="margin:18px 0;padding:20px;background:#111111;color:#FFFFFF;text-align:${align};">
          ${b.badgeText ? `<p style="margin:0 0 5px;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#A3A3A3;">${escapePreviewHtml(b.badgeText)}</p>` : ''}
          ${b.title ? `<h3 style="margin:0 0 6px;font-size:17px;color:#FFFFFF;">${escapePreviewHtml(b.title)}</h3>` : ''}
          ${b.text ? `<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#D4D4D4;">${escapePreviewHtml(b.text)}</p>` : ''}
          ${b.ctaLabel ? `<a href="${escapePreviewHtml(bCta)}" style="display:inline-block;padding:9px 18px;background:#FFFFFF;color:#000000;text-decoration:none;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;">${escapePreviewHtml(b.ctaLabel)}</a>` : ''}
        </div>`;
      }
      if (b.type === 'coupon' && (b.couponCode || b.title)) {
        return `<div style="margin:18px 0;padding:16px;background:#FAFAFA;border:1px dashed #171717;text-align:center;">
          ${b.title ? `<p style="margin:0 0 5px;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#525252;">${escapePreviewHtml(b.title)}</p>` : ''}
          ${b.couponCode ? `<p style="margin:4px 0;font-size:18px;font-family:monospace;font-weight:700;letter-spacing:0.16em;color:#000000;">${escapePreviewHtml(b.couponCode)}</p>` : ''}
          ${b.text ? `<p style="margin:5px 0 0;font-size:12px;color:#525252;">${escapePreviewHtml(b.text)}</p>` : ''}
        </div>`;
      }
      if (b.type === 'cta' && b.ctaLabel) {
        return `<p style="margin:18px 0;text-align:${align};"><a href="${escapePreviewHtml(bCta)}" style="display:inline-block;padding:12px 24px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;">${escapePreviewHtml(b.ctaLabel)}</a></p>`;
      }
      return '';
    })
    .filter(Boolean)
    .join('');

  const validContactEmail =
    typeof contactEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactEmail.trim())
      ? contactEmail.trim()
      : 'choudharyandsons.co@gmail.com';
  const contactBits = [validContactEmail, contactPhone].filter(Boolean).join(' · ');

  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:16px 8px;background:#F5F5F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #E5E5E5;">
        <tr>
          <td style="background:#000000;color:#FFFFFF;padding:22px 28px;text-align:center;">
            <p style="margin:0;font-size:17px;letter-spacing:0.26em;font-weight:700;text-transform:uppercase;">CHOUDHARY &amp; SONS</p>
            <p style="margin:6px 0 0;font-size:10px;letter-spacing:0.14em;color:#A3A3A3;text-transform:uppercase;">${escapePreviewHtml(campaign.type || 'Campaign')}</p>
          </td>
        </tr>
        ${safeBanner ? `<tr><td style="padding:0;"><img src="${escapePreviewHtml(safeBanner)}" style="width:100%;max-height:280px;object-fit:cover;display:block;" /></td></tr>` : ''}
        <tr>
          <td style="padding:28px;">
            <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#000000;">${escapePreviewHtml(campaign.heading || 'Campaign Heading')}</h1>
            <p style="margin:0 0 16px;font-size:14px;line-height:1.65;color:#404040;white-space:pre-line;">${escapePreviewHtml(campaign.bodyText || 'Your campaign message will render here.')}</p>
            ${campaign.offerDetails ? `<div style="margin:0 0 16px;padding:12px 14px;background:#F8F8F8;border-left:3px solid #000000;font-size:13px;color:#111111;">${escapePreviewHtml(campaign.offerDetails)}</div>` : ''}
            ${campaign.discountCode ? `<div style="margin:0 0 18px;padding:12px 16px;background:#FAFAFA;border:1px dashed #171717;text-align:center;"><p style="margin:0 0 4px;font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#737373;">Privileged Offer Code</p><p style="margin:0;font-size:17px;font-family:monospace;font-weight:700;letter-spacing:0.16em;">${escapePreviewHtml(campaign.discountCode)}</p></div>` : ''}
            ${blocksHtml}
            ${productRows.length > 0 ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:12px 0 18px;">${productRows.join('')}</table>` : ''}
            ${campaign.ctaLabel ? `<p style="margin:22px 0 6px;"><a href="${escapePreviewHtml(safeCta)}" style="display:inline-block;padding:12px 24px;background:#000000;color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;">${escapePreviewHtml(campaign.ctaLabel)}</a></p>` : ''}
          </td>
        </tr>
        <tr>
          <td style="background:#FAFAFA;border-top:1px solid #E5E5E5;padding:18px 28px;font-size:11px;line-height:1.6;color:#737373;">
            <p style="margin:0 0 4px;color:#171717;font-weight:600;">CHOUDHARY &amp; SONS · Elite Apparel &amp; Uniform Manufacturing</p>
            ${officeAddress ? `<p style="margin:0 0 3px;">${escapePreviewHtml(officeAddress)}</p>` : ''}
            ${contactBits ? `<p style="margin:0 0 5px;">${escapePreviewHtml(contactBits)}</p>` : ''}
            <p style="margin:0;">You are receiving this email because you explicitly opted in to CHOUDHARY &amp; SONS updates.</p>
            <p style="margin:6px 0 0;"><span style="color:#000000;text-decoration:underline;">Unsubscribe immediately</span> · <span style="color:#000000;text-decoration:underline;">Manage email preferences</span></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
