import { BlogBlock, BlogCategory, BlogPost } from '../types';

export const DEFAULT_BLOG_CATEGORIES: BlogCategory[] = [
  {
    id: 'blog-cat-corporate',
    slug: 'corporate-uniforms',
    name: 'Corporate Uniforms',
    description: 'Executive suiting, office shirting, and front-desk wardrobe standards.',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'blog-cat-industrial',
    slug: 'industrial-workwear',
    name: 'Industrial Workwear',
    description: 'High-GSM cotton drill coveralls, technical utility gear, and plant durability.',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'blog-cat-hospitality',
    slug: 'hospitality-attire',
    name: 'Hospitality Attire',
    description: 'Culinary chef coats, concierge suiting, and service team tailoring.',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'blog-cat-healthcare',
    slug: 'healthcare-uniforms',
    name: 'Healthcare Uniforms',
    description: 'Clinical stretch scrubs, lab coats, and hygienic medical apparel.',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'blog-cat-fabric',
    slug: 'fabric-textile-guides',
    name: 'Fabric & Textile Guides',
    description: 'GSM weight, twill weaves, breathability, and launderability benchmarks.',
    sortOrder: 5,
    active: true,
  },
  {
    id: 'blog-cat-custom',
    slug: 'custom-branding-embroidery',
    name: 'Custom Branding & Embroidery',
    description: 'Computerised stitch density, woven neck labels, and pantone colour matching.',
    sortOrder: 6,
    active: true,
  },
  {
    id: 'blog-cat-sizing',
    slug: 'sizing-fit-standards',
    name: 'Sizing & Fit Standards',
    description: 'Graded sizing blocks XS–4XL and institutional reorder consistency.',
    sortOrder: 7,
    active: true,
  },
  {
    id: 'blog-cat-procurement',
    slug: 'procurement-buying-guides',
    name: 'Procurement & Buying Guides',
    description: 'MOQ planning, sampling checklists, and bulk rollout timelines.',
    sortOrder: 8,
    active: true,
  },
  {
    id: 'blog-cat-case-studies',
    slug: 'client-uniform-stories',
    name: 'Industry Program Blueprints',
    description: 'Uniform system architectures designed for multi-department teams.',
    sortOrder: 9,
    active: true,
  },
  {
    id: 'blog-cat-announcements',
    slug: 'company-news-releases',
    name: 'Company News & Releases',
    description: 'New manufacturing lines, seasonal textile arrivals, and studio updates.',
    sortOrder: 10,
    active: true,
  },
];

export function estimateReadingTimeMinutes(introduction: string, blocks: BlogBlock[]): number {
  const chunks: string[] = [introduction || ''];
  blocks.forEach((b) => {
    if (b.text) chunks.push(b.text);
    if (Array.isArray(b.items)) chunks.push(b.items.join(' '));
    if (b.attribution) chunks.push(b.attribution);
  });
  const words = chunks
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 190));
}

export function slugifyBlogSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 140);
}

export const INITIAL_BLOG_POSTS: BlogPost[] = [
  {
    id: 'post-corporate-fabric-guide',
    postId: 'post-corporate-fabric-guide',
    title: 'Choosing Corporate Uniform Fabrics for Multi-Shift Indian Climates',
    slug: 'choosing-corporate-uniform-fabrics-indian-climates',
    excerpt:
      'A practical mill-level comparison of 2-ply combed cotton poplin, poly-cotton blends, and suiting weaves for year-round office presentation.',
    introduction:
      'Corporate uniform programs succeed or fail on daily wearer comfort. When front-desk executives, branch managers, and field coordinators spend ten or more hours in the same shirt or blazer, fabric composition and weave density matter just as much as tailored silhouette.',
    categoryId: 'blog-cat-fabric',
    categoryName: 'Fabric & Textile Guides',
    categorySlug: 'fabric-textile-guides',
    tags: ['Corporate Shirting', '2-Ply Poplin', 'Suiting Twill', 'Breathability'],
    coverImageUrl: '',
    coverImageAlt: 'Corporate suiting and shirting textiles tailored by CHOUDHARY & SONS',
    authorName: 'CHOUDHARY & SONS Textile Desk',
    status: 'published',
    publishedAt: '2026-02-10T09:00:00.000Z',
    featured: true,
    homepageOrder: 1,
    readingTimeMinutes: 5,
    relatedProductIds: [],
    relatedCategorySlugs: ['formal-uniforms', 'corporate-wear'],
    ctaLabel: 'Explore Corporate Wear',
    ctaRoute: 'products',
    seoTitle: 'Corporate Uniform Fabric Guide for Indian Climates | CHOUDHARY & SONS',
    seoDescription:
      'Learn how GSM weight, 2-ply cotton poplin, and poly-wool blends affect breathability, crease recovery, and repeat-wash durability in corporate uniforms.',
    blocks: [
      {
        id: 'b-corp-1',
        type: 'heading',
        headingLevel: 'h2',
        text: 'Why GSM Weight Alone Does Not Tell the Full Story',
      },
      {
        id: 'b-corp-2',
        type: 'paragraph',
        text: 'Procurement teams often compare shirtings strictly by grams per square metre (GSM), assuming heavier cloth always lasts longer. In humid regions and air-conditioned corporate towers alike, yarn ply and weave structure determine breathability far more reliably than raw weight.',
      },
      {
        id: 'b-corp-3',
        type: 'list',
        items: [
          '125–140 GSM 2-Ply Combed Cotton Poplin: Crisp collar stand, high airflow, and clean monogram embroidery support.',
          '145–160 GSM Cotton-Rich CVC (65/35): Strong crease recovery across travel days and long branch shifts.',
          '240–270 GSM Super 120s Poly-Wool or Stretch Suiting Twill: Balanced blazer drape without unnecessary shoulder bulk.',
        ],
      },
      {
        id: 'b-corp-4',
        type: 'quote',
        text: 'A uniform program feels effortless when every team member reaches for their garment knowing the collar, cuff, and drape hold steady from morning briefing to evening commute.',
        attribution: 'CHOUDHARY & SONS Pattern & Textile Studio',
      },
      {
        id: 'b-corp-5',
        type: 'heading',
        headingLevel: 'h2',
        text: 'Standardising Dye Lots for Future Team Onboarding',
      },
      {
        id: 'b-corp-6',
        type: 'paragraph',
        text: 'One of the most overlooked procurement checkpoints is archived dye-lot control. Selecting mill-dyed reactive shades prevents mismatch between initial batches and six-month onboarding reorders—keeping new hires visually unified with veteran staff.',
      },
      {
        id: 'b-corp-7',
        type: 'cta',
        text: 'Need pre-production fabric swatches before finalising your corporate uniform specification?',
        ctaLabel: 'Request Swatches & Bulk Quote',
        ctaRoute: 'bulk-orders',
      },
    ],
  },
  {
    id: 'post-industrial-workwear-gsm',
    postId: 'post-industrial-workwear-gsm',
    title: 'How High-GSM Cotton Drill & Twin-Needle Seams Protect Industrial Teams',
    slug: 'high-gsm-cotton-drill-industrial-workwear-durability',
    excerpt:
      'Engineering workwear specifications that withstand abrasion, industrial laundering, and demanding plant floor movement.',
    introduction:
      'Industrial coveralls, technician utility sets, and chore jackets operate in environments where premature seam tearing or fabric thinning creates both safety distractions and avoidable replacement spend.',
    categoryId: 'blog-cat-industrial',
    categoryName: 'Industrial Workwear',
    categorySlug: 'industrial-workwear',
    tags: ['280 GSM Drill', 'Twin-Needle Stitching', 'Industrial Coveralls', 'Workwear'],
    coverImageUrl: '',
    coverImageAlt: 'High-GSM cotton drill industrial coverall tailoring',
    authorName: 'CHOUDHARY & SONS Production Engineering',
    status: 'published',
    publishedAt: '2026-02-02T09:00:00.000Z',
    featured: false,
    homepageOrder: 2,
    readingTimeMinutes: 4,
    relatedProductIds: [],
    relatedCategorySlugs: ['industrial-uniforms', 'technician-uniforms'],
    ctaLabel: 'Browse Industrial & Technician Apparel',
    ctaRoute: 'products',
    seoTitle: 'Industrial Workwear GSM & Seam Standards | CHOUDHARY & SONS',
    seoDescription:
      'Understand 260–310 GSM cotton drill fabrics, bar-tack stress reinforcement, and sizing allowances for reliable industrial coveralls and utility sets.',
    blocks: [
      {
        id: 'b-ind-1',
        type: 'heading',
        headingLevel: 'h2',
        text: 'Critical Construction Points on Plant-Floor Garments',
      },
      {
        id: 'b-ind-2',
        type: 'paragraph',
        text: 'Visual uniformity in manufacturing plants starts with structural longevity. Standardising stress-point bar-tacks, bi-swing back pleats, and recessed metal hardware ensures technicians maintain full reach without fabric strain.',
      },
      {
        id: 'b-ind-3',
        type: 'list',
        items: [
          'Double-needle felled inseams and shoulder yokes to resist repetitive kneeling and overhead lifting.',
          '260–310 GSM 3/1 twill weave for dense abrasion resistance with breathable 100% cotton comfort.',
          'Pre-shrunk mercerised finishing to maintain trouser length tolerances after hot industrial wash cycles.',
        ],
      },
      {
        id: 'b-ind-4',
        type: 'cta',
        text: 'Design your facility colour coding, reflective trim placement, and emblem embroidery directly in our studio.',
        ctaLabel: 'Launch Custom Uniform Studio',
        ctaRoute: 'custom-uniforms',
      },
    ],
  },
  {
    id: 'post-healthcare-hospitality-sizing',
    postId: 'post-healthcare-hospitality-sizing',
    title: 'Designing Department-Wide Sizing Matrices Without Alteration Bottlenecks',
    slug: 'department-sizing-matrices-uniform-procurement',
    excerpt:
      'How graded XS–4XL size runs, fit-sample kits, and archived pattern blocks eliminate rollout delays for growing organisations.',
    introduction:
      'Rolling out uniforms across hospitals, hotels, or multi-city corporate offices often stalls at a single point: sizing mismatches after bulk delivery. A structured pre-production fit protocol solves this before cutting begins.',
    categoryId: 'blog-cat-sizing',
    categoryName: 'Sizing & Fit Standards',
    categorySlug: 'sizing-fit-standards',
    tags: ['Sizing Matrix', 'XS-4XL Grading', 'Hospitality', 'Healthcare'],
    coverImageUrl: '',
    coverImageAlt: 'Graded XS to 4XL pattern blocks and uniform sizing sets',
    authorName: 'CHOUDHARY & SONS Pattern Lab',
    status: 'published',
    publishedAt: '2026-01-24T09:00:00.000Z',
    featured: false,
    homepageOrder: 3,
    readingTimeMinutes: 4,
    relatedProductIds: [],
    relatedCategorySlugs: ['healthcare-uniforms', 'hospitality-uniforms'],
    ctaLabel: 'Request Pre-Production Size Kit',
    ctaRoute: 'bulk-orders',
    seoTitle: 'Uniform Sizing Matrix & Procurement Guide | CHOUDHARY & SONS',
    seoDescription:
      'Learn how to plan graded XS–4XL uniform sizing, run departmental try-on kits, and archive pattern blocks for frictionless repeat orders.',
    blocks: [
      {
        id: 'b-size-1',
        type: 'heading',
        headingLevel: 'h2',
        text: 'Four Steps to Zero-Guesswork Institutional Sizing',
      },
      {
        id: 'b-size-2',
        type: 'list',
        items: [
          'Audit garment mobility needs by department—clinical stretch scrubs require different ease than concierge waistcoats.',
          'Distribute a physical try-on size set across core XS–3XL blocks prior to roster collection.',
          'Record staff measurements by SKU silhouette rather than generic retail shirt sizes.',
          'Archive approved garment pattern specs so annual top-up orders match batch #1 verbatim.',
        ],
      },
      {
        id: 'b-size-3',
        type: 'cta',
        text: 'Need a formal quotation with a graded sizing schedule for 25 to 2,500+ staff members?',
        ctaLabel: 'Prepare Bulk Quotation',
        ctaRoute: 'bulk-orders',
      },
    ],
  },
];
