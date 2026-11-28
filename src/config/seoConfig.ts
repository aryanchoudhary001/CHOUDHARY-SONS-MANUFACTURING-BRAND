import type { SeoPageKey, SeoSettingsConfig, SeoSettingsSnapshot } from '../types';

export const CANONICAL_SITE_ORIGIN = 'https://choudharyandsons.co.in';
export const DEFAULT_BRAND_ORG_NAME = 'CHOUDHARY & SONS';
export const DEFAULT_FAVICON_URL = '/favicon-48x48.png';
export const DEFAULT_APPLE_TOUCH_ICON_URL = '/apple-touch-icon.png';
export const DEFAULT_SOCIAL_IMAGE_URL = `${CANONICAL_SITE_ORIGIN}/brand/cs-monogram-badge.png`;

export const DEFAULT_SEO_KEYWORDS: string[] = [
  'Uniform Manufacturer in India',
  'Corporate Uniform Manufacturer',
  'Industrial Uniform Supplier',
  'Formal Uniforms',
  'Technician Uniforms',
  'Hospital and Healthcare Uniforms',
  'Hospitality Uniforms',
  'School Uniforms',
  'Security Uniforms',
  'Customised Uniforms',
  'Bulk Uniform Orders',
];

export const DEFAULT_PAGE_SEO: Record<
  SeoPageKey,
  { label: string; path: string; title: string; description: string }
> = {
  home: {
    label: 'Homepage',
    path: '/',
    title: 'CHOUDHARY & SONS | Trusted Uniform Manufacturer in India',
    description:
      'CHOUDHARY & SONS is a trusted uniform manufacturer and supplier in India, offering formal uniforms, corporate wear, industrial uniforms, technician uniforms, hospitality uniforms, healthcare uniforms and customised uniforms for businesses, institutions and industries.',
  },
  products: {
    label: 'Shop All Uniforms',
    path: '/products',
    title: 'Shop Uniform Collections | Formal, Corporate & Workwear | CHOUDHARY & SONS',
    description:
      'Browse tailored formal uniforms, corporate shirts and trousers, industrial coveralls, technician uniforms, hospitality attire, and healthcare scrubs manufactured by CHOUDHARY & SONS in India.',
  },
  categories: {
    label: 'Uniform Categories',
    path: '/categories',
    title: 'Uniform Categories | Corporate, Industrial & Healthcare | CHOUDHARY & SONS',
    description:
      'Explore uniform categories by industry and role: formal suiting, corporate wear, industrial safety workwear, technician kits, hospitality, school, security, and healthcare uniforms.',
  },
  'custom-uniforms': {
    label: 'Customise Uniforms',
    path: '/custom-uniforms',
    title: 'Customise Uniforms | Bespoke Logo & Fabric Studio | CHOUDHARY & SONS',
    description:
      'Design customised uniforms with your company logo, fabric GSM, Pantone colourways, embroidery placement, and department sizing for corporate, hospitality, and industrial teams.',
  },
  industries: {
    label: 'Industries Served',
    path: '/industries',
    title: 'Industries We Serve | Uniform Supplier Across India | CHOUDHARY & SONS',
    description:
      'Dedicated uniform manufacturing programs for corporate offices, manufacturing plants, engineering technicians, hotels, hospitals, schools, security agencies, and retail teams in India.',
  },
  'bulk-orders': {
    label: 'Bulk Orders & Quotation',
    path: '/bulk-orders',
    title: 'Bulk Uniform Orders & Request a Quotation | CHOUDHARY & SONS',
    description:
      'Request factory-direct B2B quotations and sample swatches for bulk uniform orders across India with graded XS–4XL sizing, custom branding, and reliable repeat-batch supply.',
  },
  about: {
    label: 'About CHOUDHARY & SONS',
    path: '/about',
    title: 'About CHOUDHARY & SONS | Uniform Manufacturer in India',
    description:
      'Learn about CHOUDHARY & SONS — an in-house uniform manufacturer and institutional supplier delivering precision tailoring, tested fabrics, and repeatable quality across India.',
  },
  contact: {
    label: 'Contact Us',
    path: '/contact',
    title: 'Contact CHOUDHARY & SONS | Factory Desk & Enquiries',
    description:
      'Connect with the CHOUDHARY & SONS manufacturing and B2B uniform desk for sampling requests, bulk uniform enquiries, technical fabric specifications, and institutional orders.',
  },
  journal: {
    label: 'Journal & Insights',
    path: '/journal',
    title: 'Uniform Journal | Textile & Industry Guides | CHOUDHARY & SONS',
    description:
      'Read technical insights on corporate uniform fabrics, GSM performance, industrial workwear durability, healthcare hygiene textiles, and custom branding standards in India.',
  },
};

export function createDefaultSeoSnapshot(): SeoSettingsSnapshot {
  const pages = {} as Record<SeoPageKey, { title: string; description: string }>;
  (Object.keys(DEFAULT_PAGE_SEO) as SeoPageKey[]).forEach((key) => {
    pages[key] = {
      title: DEFAULT_PAGE_SEO[key].title,
      description: DEFAULT_PAGE_SEO[key].description,
    };
  });

  return {
    siteTitle: DEFAULT_PAGE_SEO.home.title,
    siteDescription: DEFAULT_PAGE_SEO.home.description,
    defaultKeywords: [...DEFAULT_SEO_KEYWORDS],
    faviconUrl: '',
    faviconPublicId: '',
    appleTouchIconUrl: '',
    socialImageUrl: DEFAULT_SOCIAL_IMAGE_URL,
    socialImagePublicId: '',
    pages,
  };
}

function normalizeSnapshot(
  raw?: Partial<SeoSettingsSnapshot> | null,
  fallback?: SeoSettingsSnapshot
): SeoSettingsSnapshot {
  const base = fallback || createDefaultSeoSnapshot();
  const rawPages = raw?.pages && typeof raw.pages === 'object' ? raw.pages : {};
  const pages = {} as Record<SeoPageKey, { title: string; description: string }>;

  (Object.keys(DEFAULT_PAGE_SEO) as SeoPageKey[]).forEach((key) => {
    const entry = (rawPages as Record<string, { title?: unknown; description?: unknown }>)[key];
    const fb = base.pages[key];
    pages[key] = {
      title:
        typeof entry?.title === 'string' && entry.title.trim()
          ? entry.title.trim().slice(0, 160)
          : fb.title,
      description:
        typeof entry?.description === 'string' && entry.description.trim()
          ? entry.description.trim().slice(0, 320)
          : fb.description,
    };
  });

  const siteTitle =
    typeof raw?.siteTitle === 'string' && raw.siteTitle.trim()
      ? raw.siteTitle.trim().slice(0, 160)
      : pages.home.title;

  const siteDescription =
    typeof raw?.siteDescription === 'string' && raw.siteDescription.trim()
      ? raw.siteDescription.trim().slice(0, 320)
      : pages.home.description;

  // Keep home entry synchronized with root website title/description if home page override matches base
  if (!rawPages || !(rawPages as Record<string, unknown>).home) {
    pages.home = { title: siteTitle, description: siteDescription };
  }

  const defaultKeywords = Array.isArray(raw?.defaultKeywords)
    ? raw.defaultKeywords
        .map((k) => (typeof k === 'string' ? k.trim() : ''))
        .filter(Boolean)
        .slice(0, 24)
    : base.defaultKeywords;

  return {
    siteTitle,
    siteDescription,
    defaultKeywords: defaultKeywords.length > 0 ? defaultKeywords : [...DEFAULT_SEO_KEYWORDS],
    faviconUrl:
      typeof raw?.faviconUrl === 'string' ? raw.faviconUrl.trim().slice(0, 2048) : base.faviconUrl,
    faviconPublicId:
      typeof raw?.faviconPublicId === 'string'
        ? raw.faviconPublicId.trim().slice(0, 255)
        : base.faviconPublicId,
    appleTouchIconUrl:
      typeof raw?.appleTouchIconUrl === 'string'
        ? raw.appleTouchIconUrl.trim().slice(0, 2048)
        : base.appleTouchIconUrl,
    socialImageUrl:
      typeof raw?.socialImageUrl === 'string' && raw.socialImageUrl.trim()
        ? raw.socialImageUrl.trim().slice(0, 2048)
        : base.socialImageUrl,
    socialImagePublicId:
      typeof raw?.socialImagePublicId === 'string'
        ? raw.socialImagePublicId.trim().slice(0, 255)
        : base.socialImagePublicId,
    pages,
  };
}

export function normalizeSeoSettingsConfig(
  raw?: Partial<SeoSettingsConfig> | null
): SeoSettingsConfig {
  const liveSnapshot = normalizeSnapshot(raw);
  const draftState =
    raw?.draftState && typeof raw.draftState === 'object'
      ? normalizeSnapshot(raw.draftState, liveSnapshot)
      : null;

  return {
    version: 1,
    ...liveSnapshot,
    publishStatus: raw?.publishStatus === 'draft' && draftState ? 'draft' : 'published',
    draftState,
    publishedAt: typeof raw?.publishedAt === 'string' ? raw.publishedAt : null,
    draftUpdatedAt: typeof raw?.draftUpdatedAt === 'string' ? raw.draftUpdatedAt : null,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}
