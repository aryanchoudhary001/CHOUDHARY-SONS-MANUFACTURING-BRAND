import { BuiltInGarmentSilhouette, Category, SilhouetteItem } from '../types';

export const DEFAULT_SILHOUETTE_LIBRARY: SilhouetteItem[] = [
  {
    id: 'sil-formal-blazer',
    slug: 'formal-blazer',
    name: 'Formal Blazer',
    description: 'Single-breasted notch lapel tailored executive blazer.',
    active: true,
    isDefault: true,
    sortOrder: 1,
  },
  {
    id: 'sil-poplin-shirt',
    slug: 'poplin-shirt',
    name: 'Poplin Formal Shirt',
    description: 'Structured spread-collar corporate dress shirt.',
    active: true,
    isDefault: false,
    sortOrder: 2,
  },
  {
    id: 'sil-corporate-overshirt',
    slug: 'corporate-overshirt',
    name: 'Corporate Band Collar Overshirt',
    description: 'Minimalist band-collar overshirt for modern offices.',
    active: true,
    isDefault: false,
    sortOrder: 3,
  },
  {
    id: 'sil-executive-suit',
    slug: 'executive-suit',
    name: 'Executive Suit',
    description: 'Full formal boardroom suiting silhouette.',
    active: true,
    isDefault: false,
    sortOrder: 4,
  },
  {
    id: 'sil-industrial-coverall',
    slug: 'industrial-coverall',
    name: 'Industrial Coverall',
    description: 'Full-body reinforced industrial coverall with safety trim.',
    active: true,
    isDefault: false,
    sortOrder: 5,
  },
  {
    id: 'sil-chore-jacket',
    slug: 'chore-jacket',
    name: 'Heavy Chore Work Jacket',
    description: 'Multi-pocket heavy twill utility chore coat.',
    active: true,
    isDefault: false,
    sortOrder: 6,
  },
  {
    id: 'sil-technician-set',
    slug: 'technician-set',
    name: 'Technician Service Set',
    description: 'Two-piece maintenance and field service uniform silhouette.',
    active: true,
    isDefault: false,
    sortOrder: 7,
  },
  {
    id: 'sil-utility-polo',
    slug: 'utility-polo',
    name: 'Utility Field Polo',
    description: 'Structured pique polo engineered for active teams.',
    active: true,
    isDefault: false,
    sortOrder: 8,
  },
  {
    id: 'sil-chef-coat',
    slug: 'chef-coat',
    name: 'Double-Breasted Chef Coat',
    description: 'Mandarin collar double-breasted culinary coat.',
    active: true,
    isDefault: false,
    sortOrder: 9,
  },
  {
    id: 'sil-hospitality-vest',
    slug: 'hospitality-vest',
    name: 'Hospitality Concierge Vest',
    description: 'Tailored front-of-house waistcoat over dress shirt.',
    active: true,
    isDefault: false,
    sortOrder: 10,
  },
  {
    id: 'sil-medical-scrubs',
    slug: 'medical-scrubs',
    name: 'Clinical Medical Scrubs',
    description: 'V-neck clinical scrub top and matching trouser set.',
    active: true,
    isDefault: false,
    sortOrder: 11,
  },
  {
    id: 'sil-lab-coat',
    slug: 'lab-coat',
    name: 'Consultation Lab Coat',
    description: 'Full-length clinical consultation coat with patch pockets.',
    active: true,
    isDefault: false,
    sortOrder: 12,
  },
  {
    id: 'sil-custom-polo',
    slug: 'custom-polo',
    name: 'Monogram Corporate Polo',
    description: 'Custom-branded corporate polo with chest embroidery zone.',
    active: true,
    isDefault: false,
    sortOrder: 13,
  },
  {
    id: 'sil-custom-softshell',
    slug: 'custom-softshell',
    name: 'Technical Softshell Jacket',
    description: 'Stand-collar technical outerwear jacket.',
    active: true,
    isDefault: false,
    sortOrder: 14,
  },
];

export const BUILT_IN_SILHOUETTE_SLUGS = new Set<BuiltInGarmentSilhouette>(
  DEFAULT_SILHOUETTE_LIBRARY.map((item) => item.slug as BuiltInGarmentSilhouette)
);

/**
 * Returns live Firestore silhouettes sorted by sortOrder when available,
 * falling back cleanly to the built-in 14 studio silhouettes on unseeded databases.
 */
export function resolveEffectiveSilhouettes(
  firestoreSilhouettes: SilhouetteItem[],
  hasLiveDocs: boolean
): SilhouetteItem[] {
  const source = hasLiveDocs ? firestoreSilhouettes : DEFAULT_SILHOUETTE_LIBRARY;
  return [...source].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export function getDefaultCategory(categories: Category[]): Category | undefined {
  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const activeOnly = sorted.filter((c) => c.active !== false);
  return (
    activeOnly.find((c) => c.isDefault) ||
    activeOnly[0] ||
    sorted.find((c) => c.isDefault) ||
    sorted[0]
  );
}

export function getDefaultSilhouette(
  silhouettes: SilhouetteItem[],
  preferredSlug?: string
): SilhouetteItem | undefined {
  const sorted = [...silhouettes].sort((a, b) => a.sortOrder - b.sortOrder);
  const activeOnly = sorted.filter((s) => s.active);
  if (preferredSlug) {
    const preferred = activeOnly.find((s) => s.slug === preferredSlug);
    if (preferred) return preferred;
  }
  return (
    activeOnly.find((s) => s.isDefault) ||
    activeOnly[0] ||
    sorted.find((s) => s.isDefault) ||
    sorted[0]
  );
}

export function normalizeSlug(raw: string, maxLen = 60): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen);
}

export function findDuplicateCategory(
  categories: Category[],
  candidate: { id?: string; name: string; slug: string }
): string | null {
  const cleanName = candidate.name.trim().toLowerCase();
  const cleanSlug = normalizeSlug(candidate.slug || candidate.name, 128);
  if (!cleanName || cleanName.length < 2) {
    return 'Category name must be at least 2 characters.';
  }
  if (!cleanSlug || cleanSlug.length < 2) {
    return 'Category slug must contain at least 2 alphanumeric characters.';
  }
  for (const existing of categories) {
    if (candidate.id && existing.id === candidate.id) continue;
    if (existing.name.trim().toLowerCase() === cleanName) {
      return `A category named "${existing.name}" already exists.`;
    }
    if (existing.slug.trim().toLowerCase() === cleanSlug) {
      return `Category slug "/${cleanSlug}" is already used by "${existing.name}".`;
    }
  }
  return null;
}

export function findDuplicateSilhouette(
  silhouettes: SilhouetteItem[],
  candidate: { id?: string; name: string; slug: string }
): string | null {
  const cleanName = candidate.name.trim().toLowerCase();
  const cleanSlug = normalizeSlug(candidate.slug || candidate.name, 60);
  if (!cleanName || cleanName.length < 2) {
    return 'Silhouette name must be at least 2 characters.';
  }
  if (!cleanSlug || cleanSlug.length < 2) {
    return 'Silhouette slug must contain at least 2 alphanumeric characters.';
  }
  for (const existing of silhouettes) {
    if (candidate.id && existing.id === candidate.id) continue;
    if (existing.name.trim().toLowerCase() === cleanName) {
      return `A silhouette named "${existing.name}" already exists.`;
    }
    if (existing.slug.trim().toLowerCase() === cleanSlug) {
      return `Silhouette ID/slug "${cleanSlug}" is already used by "${existing.name}".`;
    }
  }
  return null;
}

export function formatSilhouetteLabel(
  slug: string,
  silhouettes: SilhouetteItem[]
): string {
  const match = silhouettes.find((s) => s.slug === slug);
  if (match) return match.name;
  const builtIn = DEFAULT_SILHOUETTE_LIBRARY.find((s) => s.slug === slug);
  if (builtIn) return builtIn.name;
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Formal Blazer';
}

/**
 * Maps any built-in or custom silhouette slug to the closest built-in studio SVG
 * fallback shape when no custom previewImageUrl is uploaded for that silhouette.
 */
export function inferFallbackVectorSilhouette(slug: string): BuiltInGarmentSilhouette {
  const normalized = (slug || '').trim().toLowerCase();
  if (BUILT_IN_SILHOUETTE_SLUGS.has(normalized as BuiltInGarmentSilhouette)) {
    return normalized as BuiltInGarmentSilhouette;
  }
  if (normalized.includes('polo') || normalized.includes('t-shirt') || normalized.includes('tee')) {
    return 'custom-polo';
  }
  if (normalized.includes('shirt') || normalized.includes('kurti') || normalized.includes('tunic')) {
    return 'poplin-shirt';
  }
  if (normalized.includes('chef') || normalized.includes('kitchen')) {
    return 'chef-coat';
  }
  if (normalized.includes('vest') || normalized.includes('waistcoat') || normalized.includes('concierge')) {
    return 'hospitality-vest';
  }
  if (normalized.includes('scrub') || normalized.includes('health') || normalized.includes('medical') || normalized.includes('nurse')) {
    return 'medical-scrubs';
  }
  if (normalized.includes('lab') || normalized.includes('doctor') || normalized.includes('coat')) {
    return 'lab-coat';
  }
  if (normalized.includes('coverall') || normalized.includes('industrial') || normalized.includes('factory') || normalized.includes('boiler')) {
    return 'industrial-coverall';
  }
  if (normalized.includes('tech') || normalized.includes('housekeeping') || normalized.includes('trouser') || normalized.includes('pant')) {
    return 'technician-set';
  }
  if (normalized.includes('softshell') || normalized.includes('security') || normalized.includes('jacket')) {
    return 'custom-softshell';
  }
  if (normalized.includes('suit')) {
    return 'executive-suit';
  }
  return 'formal-blazer';
}
