import {
  CustomBrandingMethodOption,
  CustomColorOption,
  CustomDesignSnapshot,
  CustomFabricOption,
  CustomGarmentOption,
  CustomIndustryItem,
  CustomMeasurementGuide,
  CustomPlacementZone,
  CustomStudioFaqItem,
  CustomUniformStudioConfig,
  CustomVerticalBannerConfig,
} from '../types';

export const CUSTOM_UNIFORM_DRAFT_STORAGE_KEY = 'cs_custom_uniform_draft';
export const CUSTOM_AUTH_RETURN_KEY = 'cs_auth_return_route';

export const DEFAULT_CUSTOM_INDUSTRIES: CustomIndustryItem[] = [
  {
    id: 'ind-corporate',
    slug: 'corporate-offices',
    name: 'Corporate & Offices',
    subtitle: 'Executive suiting, tailored shirts & office wear',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-formal-shirt', 'gar-corporate-blazer', 'gar-executive-suit', 'gar-polo'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'ind-automobiles',
    slug: 'automobiles-showrooms',
    name: 'Automobiles & Showrooms',
    subtitle: 'Showroom executive attire & service bay sets',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-polo', 'gar-technician-set', 'gar-formal-shirt', 'gar-softshell'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'ind-formal',
    slug: 'formal-wear',
    name: 'Formal Wear',
    subtitle: 'Structured blazers, two-piece suits & poplin shirts',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-executive-suit', 'gar-corporate-blazer', 'gar-formal-shirt'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'ind-polo',
    slug: 'polo-casual-uniforms',
    name: 'Polo T-Shirts & Casual Uniforms',
    subtitle: 'Breathable pique polos & team apparel',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-polo', 'gar-softshell'],
    active: true,
    sortOrder: 4,
  },
  {
    id: 'ind-security',
    slug: 'security-safety',
    name: 'Security & Safety',
    subtitle: 'Epaulette patrol shirts, utility jackets & sets',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-chore-jacket', 'gar-formal-shirt', 'gar-technician-set'],
    active: true,
    sortOrder: 5,
  },
  {
    id: 'ind-hospitals',
    slug: 'hospitals-healthcare',
    name: 'Hospitals & Healthcare',
    subtitle: 'Clinical scrubs, nursing & staff uniforms',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-medical-scrubs', 'gar-lab-coat', 'gar-polo'],
    active: true,
    sortOrder: 6,
  },
  {
    id: 'ind-lab-coats',
    slug: 'medical-lab-coats',
    name: 'Medical Coats & Lab Coats',
    subtitle: 'Consultation & diagnostic laboratory coats',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-lab-coat', 'gar-medical-scrubs'],
    active: true,
    sortOrder: 7,
  },
  {
    id: 'ind-hospitality',
    slug: 'hospitality-hotels',
    name: 'Hospitality & Hotels',
    subtitle: 'Front-desk tailoring, chef coats & banquet vests',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-chef-coat', 'gar-hospitality-vest', 'gar-formal-shirt', 'gar-corporate-blazer'],
    active: true,
    sortOrder: 8,
  },
  {
    id: 'ind-industrial',
    slug: 'industrial-factory',
    name: 'Industrial & Factory Workwear',
    subtitle: 'Heavy-duty coveralls, shop jackets & safety gear',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-coverall', 'gar-chore-jacket', 'gar-technician-set'],
    active: true,
    sortOrder: 9,
  },
  {
    id: 'ind-housekeeping',
    slug: 'housekeeping',
    name: 'Housekeeping',
    subtitle: 'Easy-care facility tunics, polos & utility trousers',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-polo', 'gar-medical-scrubs', 'gar-technician-set'],
    active: true,
    sortOrder: 10,
  },
  {
    id: 'ind-schools',
    slug: 'schools-institutions',
    name: 'Schools & Institutions',
    subtitle: 'Blazers, shirts & activity polos for institutions',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-corporate-blazer', 'gar-formal-shirt', 'gar-polo'],
    active: true,
    sortOrder: 11,
  },
  {
    id: 'ind-construction',
    slug: 'construction-workwear',
    name: 'Construction & Workwear',
    subtitle: 'High-visibility & reinforced site garments',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-coverall', 'gar-chore-jacket', 'gar-technician-set'],
    active: true,
    sortOrder: 12,
  },
  {
    id: 'ind-warehousing',
    slug: 'warehousing-logistics',
    name: 'Warehousing & Logistics',
    subtitle: 'Fleet crew polos, utility jackets & softshells',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-polo', 'gar-softshell', 'gar-chore-jacket'],
    active: true,
    sortOrder: 13,
  },
  {
    id: 'ind-retail',
    slug: 'retail-stores',
    name: 'Retail & Stores',
    subtitle: 'Showroom floor shirts, aprons, vests & team polos',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: ['gar-polo', 'gar-formal-shirt', 'gar-hospitality-vest'],
    active: true,
    sortOrder: 14,
  },
  {
    id: 'ind-custom',
    slug: 'custom-industry',
    name: 'Custom Industry',
    subtitle: 'Tailored uniform program for specialised teams',
    imageUrl: '',
    imagePublicId: '',
    recommendedGarmentIds: [
      'gar-formal-shirt',
      'gar-polo',
      'gar-corporate-blazer',
      'gar-coverall',
      'gar-medical-scrubs',
    ],
    active: true,
    sortOrder: 15,
  },
];

export const DEFAULT_CUSTOM_VERTICAL_BANNERS: CustomVerticalBannerConfig[] = [
  {
    id: 'vban-1',
    kicker: 'Precision Embroidery & Insignia',
    title: 'Multi-Head Stitch Calibration & Colorfast Dyeing',
    description:
      'Every company crest and department label undergoes stitch-density sampling and shade matching prior to bulk cutting.',
    buttonLabel: 'Start Branding Step',
    linkType: 'section',
    linkTarget: 'studio-builder',
    imageUrl: '',
    imagePublicId: '',
    backgroundColor: '#0A0A0A',
    textColor: '#FFFFFF',
    fontFamily: 'outfit',
    fontSize: 'md',
    visible: true,
    sortOrder: 1,
  },
  {
    id: 'vban-2',
    kicker: 'Institutional Sizing & Archiving',
    title: 'Graded Patterns From XS to 4XL Plus Custom Fit',
    description:
      'Standardised team size matrices or individual pattern specs are archived under your account for seamless repeat batches.',
    buttonLabel: 'Configure Measurements',
    linkType: 'section',
    linkTarget: 'studio-measurements',
    imageUrl: '',
    imagePublicId: '',
    backgroundColor: '#F5F5F4',
    textColor: '#0A0A0A',
    fontFamily: 'outfit',
    fontSize: 'md',
    visible: true,
    sortOrder: 2,
  },
];

export const DEFAULT_CUSTOM_COLORS: CustomColorOption[] = [
  { id: 'col-obsidian', name: 'Obsidian Black', hex: '#141414', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 1 },
  { id: 'col-ivory', name: 'Crisp White', hex: '#F5F5F3', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim'], active: true, sortOrder: 2 },
  { id: 'col-navy', name: 'Midnight Navy', hex: '#1B2838', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 3 },
  { id: 'col-charcoal', name: 'Slate Charcoal', hex: '#383A3E', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 4 },
  { id: 'col-khaki', name: 'Industrial Khaki', hex: '#A5977F', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 5 },
  { id: 'col-royal', name: 'Corporate Royal Blue', hex: '#1F4B8F', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim'], active: true, sortOrder: 6 },
  { id: 'col-scrub-teal', name: 'Clinical Teal', hex: '#155E63', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 7 },
  { id: 'col-burgundy', name: 'Executive Maroon', hex: '#5D1E28', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim'], active: true, sortOrder: 8 },
  { id: 'col-forest', name: 'Forest Olive', hex: '#2D4234', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 9 },
  { id: 'col-safety-orange', name: 'Safety Orange', hex: '#D95B26', zones: ['secondary', 'collar', 'sleeves', 'pocket', 'trim'], active: true, sortOrder: 10 },
  { id: 'col-silver', name: 'Steel Grey', hex: '#8E9299', zones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'], active: true, sortOrder: 11 },
  { id: 'col-gold-trim', name: 'Metallic Gold Accent', hex: '#C6A15B', zones: ['trim', 'collar', 'pocket'], active: true, sortOrder: 12 },
];

export const DEFAULT_CUSTOM_FABRICS: CustomFabricOption[] = [
  {
    id: 'fab-poplin',
    name: 'Combed Cotton Poplin',
    description: 'Smooth matte weave suited for daily corporate shirts and structured hospitality service wear.',
    composition: '100% Combed Cotton / Cotton-Rich',
    gsm: '130–145 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#EAEAE6',
    compatibleGarmentIds: ['gar-formal-shirt', 'gar-lab-coat', 'gar-chef-coat'],
    availableColorIds: ['col-ivory', 'col-navy', 'col-obsidian', 'col-royal', 'col-silver'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'fab-pique',
    name: 'Honeycomb Cotton Pique',
    description: 'Breathable textured knit engineered for showroom staff, logistics teams, and active floor wear.',
    composition: 'Cotton / Poly-Cotton Pique',
    gsm: '210–240 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#23272F',
    compatibleGarmentIds: ['gar-polo'],
    availableColorIds: ['col-obsidian', 'col-navy', 'col-ivory', 'col-royal', 'col-charcoal', 'col-burgundy', 'col-forest'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'fab-poly-viscose',
    name: 'Tailored Poly-Viscose Suiting',
    description: 'Crease-resistant structured suiting with clean drape for executive blazers, vests, and two-piece sets.',
    composition: 'Polyester Viscose Stretch',
    gsm: '250–290 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#1F2024',
    compatibleGarmentIds: ['gar-corporate-blazer', 'gar-executive-suit', 'gar-hospitality-vest'],
    availableColorIds: ['col-obsidian', 'col-navy', 'col-charcoal', 'col-burgundy', 'col-silver'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'fab-heavy-twill',
    name: 'Heavy-Duty Industrial Twill',
    description: 'High-abrasion drill weave built for workshop coveralls, factory jackets, and multi-pocket workwear.',
    composition: 'Cotton / Poly-Cotton Drill',
    gsm: '240–280 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#333B47',
    compatibleGarmentIds: ['gar-coverall', 'gar-chore-jacket', 'gar-technician-set', 'gar-chef-coat', 'gar-lab-coat'],
    availableColorIds: ['col-navy', 'col-obsidian', 'col-charcoal', 'col-khaki', 'col-royal', 'col-forest', 'col-ivory'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 4,
  },
  {
    id: 'fab-scrub-blend',
    name: 'Easy-Care Clinical Stretch',
    description: 'Lightweight fluid-friendly blend crafted for frequent institutional laundering in healthcare units.',
    composition: 'Poly-Cotton-Spandex',
    gsm: '165–185 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#155E63',
    compatibleGarmentIds: ['gar-medical-scrubs', 'gar-lab-coat'],
    availableColorIds: ['col-scrub-teal', 'col-navy', 'col-ivory', 'col-royal', 'col-charcoal', 'col-obsidian'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 5,
  },
  {
    id: 'fab-softshell',
    name: 'Weather-Shield Softshell Fleece',
    description: 'Wind-resistant outer layer with brushed interior backing for outdoor crews and supervisory staff.',
    composition: 'Bonded Ripstop Softshell',
    gsm: '300–320 GSM',
    swatchImageUrl: '',
    swatchImagePublicId: '',
    swatchColorHex: '#18181B',
    compatibleGarmentIds: ['gar-softshell', 'gar-chore-jacket'],
    availableColorIds: ['col-obsidian', 'col-navy', 'col-charcoal', 'col-forest'],
    indicativeDeltaNote: '',
    active: true,
    sortOrder: 6,
  },
];

export const DEFAULT_CUSTOM_BRANDING_METHODS: CustomBrandingMethodOption[] = [
  {
    id: 'method-embroidery',
    name: 'Direct Multi-Head Embroidery',
    description: 'High-density raised thread stitching for crisp company emblems, names, and chest insignias.',
    bestFor: 'Shirts, Blazers, Polos, Jackets & Lab Coats',
    minQuantityNote: 'Standard setup for institutional orders',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'method-dtf',
    name: 'DTF Precision Transfer',
    description: 'Full-colour detailed print with sharp gradients and fine typography cured for wash durability.',
    bestFor: 'Complex multi-colour crests & back graphics',
    minQuantityNote: 'Supports full-colour logos',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'method-screen',
    name: 'Industrial Screen Printing',
    description: 'Clean high-opacity ink curing ideal for bold back lettering, safety identifiers, and high-volume runs.',
    bestFor: 'Back branding, factory teams & logistics',
    minQuantityNote: 'Recommended for repeat bulk batches',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'method-heat-transfer',
    name: 'Vinyl / Reflective Heat Transfer',
    description: 'Crisp single-tone lettering and high-visibility safety strips sealed under calibrated thermal press.',
    bestFor: 'Safety workwear, sleeves & reflective crests',
    minQuantityNote: 'Works across twill & knit surfaces',
    active: true,
    sortOrder: 4,
  },
];

export const DEFAULT_CUSTOM_PLACEMENT_ZONES: CustomPlacementZone[] = [
  { id: 'left-chest', label: 'Left Chest', view: 'front', xPercent: 59, yPercent: 34, defaultWidthPercent: 14, enabled: true },
  { id: 'right-chest', label: 'Right Chest', view: 'front', xPercent: 41, yPercent: 34, defaultWidthPercent: 14, enabled: true },
  { id: 'center-front', label: 'Centre Front', view: 'front', xPercent: 50, yPercent: 44, defaultWidthPercent: 26, enabled: true },
  { id: 'pocket', label: 'Pocket Area', view: 'front', xPercent: 60, yPercent: 39, defaultWidthPercent: 12, enabled: true },
  { id: 'collar', label: 'Collar / Neckband', view: 'front', xPercent: 45, yPercent: 19, defaultWidthPercent: 10, enabled: true },
  { id: 'left-sleeve', label: 'Left Sleeve', view: 'front', xPercent: 74, yPercent: 34, defaultWidthPercent: 10, enabled: true },
  { id: 'right-sleeve', label: 'Right Sleeve', view: 'front', xPercent: 26, yPercent: 34, defaultWidthPercent: 10, enabled: true },
  { id: 'upper-back', label: 'Upper Back Yoke', view: 'back', xPercent: 50, yPercent: 27, defaultWidthPercent: 24, enabled: true },
  { id: 'back-center', label: 'Full Back Centre', view: 'back', xPercent: 50, yPercent: 43, defaultWidthPercent: 34, enabled: true },
];

export const DEFAULT_CUSTOM_GARMENTS: CustomGarmentOption[] = [
  {
    id: 'gar-formal-shirt',
    name: 'Executive Formal Shirt',
    subtitle: 'Structured collar, reinforced placket & optional pocket',
    silhouette: 'poplin-shirt',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-corporate', 'ind-formal', 'ind-automobiles', 'ind-hospitality', 'ind-security', 'ind-schools', 'ind-retail', 'ind-custom'],
    compatibleFabricIds: ['fab-poplin'],
    compatibleColorIds: ['col-ivory', 'col-navy', 'col-obsidian', 'col-royal', 'col-silver', 'col-charcoal'],
    supportedColorZones: ['primary', 'collar', 'sleeves', 'pocket', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'pocket', 'collar', 'left-sleeve', 'right-sleeve', 'upper-back'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-dtf', 'method-heat-transfer'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength', 'collarNeck'],
    moqNote: 'Institutional runs tailored to specification',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'gar-polo',
    name: 'Signature Team Polo',
    subtitle: 'Knitted collar, double-tipping option & breathable cut',
    silhouette: 'custom-polo',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-polo', 'ind-automobiles', 'ind-corporate', 'ind-warehousing', 'ind-retail', 'ind-housekeeping', 'ind-schools', 'ind-hospitals', 'ind-custom'],
    compatibleFabricIds: ['fab-pique'],
    compatibleColorIds: ['col-obsidian', 'col-navy', 'col-ivory', 'col-royal', 'col-charcoal', 'col-burgundy', 'col-forest', 'col-safety-orange', 'col-gold-trim'],
    supportedColorZones: ['primary', 'secondary', 'collar', 'sleeves', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'center-front', 'left-sleeve', 'right-sleeve', 'upper-back', 'back-center'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-dtf', 'method-screen', 'method-heat-transfer'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Available with contrast collar & cuff tipping',
    active: true,
    sortOrder: 2,
  },
  {
    id: 'gar-corporate-blazer',
    name: 'Tailored Corporate Blazer',
    subtitle: 'Notch lapel construction with structured shoulder line',
    silhouette: 'formal-blazer',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-corporate', 'ind-formal', 'ind-hospitality', 'ind-schools', 'ind-custom'],
    compatibleFabricIds: ['fab-poly-viscose'],
    compatibleColorIds: ['col-obsidian', 'col-navy', 'col-charcoal', 'col-burgundy', 'col-gold-trim'],
    supportedColorZones: ['primary', 'collar', 'pocket', 'trim'],
    supportedPlacements: ['left-chest', 'pocket', 'left-sleeve', 'right-sleeve'],
    supportedBrandingMethodIds: ['method-embroidery'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'hip', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Custom crest & lining specification',
    active: true,
    sortOrder: 3,
  },
  {
    id: 'gar-executive-suit',
    name: 'Two-Piece Executive Suit',
    subtitle: 'Matched jacket and trouser set for leadership teams',
    silhouette: 'executive-suit',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-formal', 'ind-corporate', 'ind-hospitality', 'ind-custom'],
    compatibleFabricIds: ['fab-poly-viscose'],
    compatibleColorIds: ['col-obsidian', 'col-navy', 'col-charcoal', 'col-silver'],
    supportedColorZones: ['primary', 'collar', 'trim', 'trouser'],
    supportedPlacements: ['left-chest', 'pocket', 'left-sleeve'],
    supportedBrandingMethodIds: ['method-embroidery'],
    hasTrouserZone: true,
    measurementFieldIds: ['chest', 'waist', 'hip', 'shoulder', 'sleeveLength', 'garmentLength', 'inseam'],
    moqNote: 'Matched dye-lot jacket & trouser blocks',
    active: true,
    sortOrder: 4,
  },
  {
    id: 'gar-coverall',
    name: 'Industrial Safety Coverall',
    subtitle: 'Full-body boiler suit with utility pockets & optional reflective trim',
    silhouette: 'industrial-coverall',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-industrial', 'ind-construction', 'ind-warehousing', 'ind-automobiles', 'ind-custom'],
    compatibleFabricIds: ['fab-heavy-twill'],
    compatibleColorIds: ['col-navy', 'col-royal', 'col-charcoal', 'col-khaki', 'col-obsidian', 'col-safety-orange'],
    supportedColorZones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'left-sleeve', 'right-sleeve', 'upper-back', 'back-center'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-screen', 'method-heat-transfer', 'method-dtf'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'hip', 'shoulder', 'sleeveLength', 'garmentLength', 'inseam'],
    moqNote: 'Optional FR & hi-vis tape configuration',
    active: true,
    sortOrder: 5,
  },
  {
    id: 'gar-technician-set',
    name: 'Workshop & Technician Set',
    subtitle: 'Coordinated utility work shirt and reinforced work trousers',
    silhouette: 'technician-set',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-automobiles', 'ind-industrial', 'ind-security', 'ind-housekeeping', 'ind-construction', 'ind-custom'],
    compatibleFabricIds: ['fab-heavy-twill'],
    compatibleColorIds: ['col-charcoal', 'col-navy', 'col-obsidian', 'col-royal', 'col-khaki', 'col-safety-orange'],
    supportedColorZones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim', 'trouser'],
    supportedPlacements: ['left-chest', 'right-chest', 'pocket', 'left-sleeve', 'right-sleeve', 'upper-back', 'back-center'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-dtf', 'method-screen', 'method-heat-transfer'],
    hasTrouserZone: true,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength', 'inseam'],
    moqNote: 'Built for service bays & field engineers',
    active: true,
    sortOrder: 6,
  },
  {
    id: 'gar-medical-scrubs',
    name: 'Clinical Scrub Set',
    subtitle: 'V-neck top & drawstring trouser with utility pockets',
    silhouette: 'medical-scrubs',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-hospitals', 'ind-lab-coats', 'ind-housekeeping', 'ind-custom'],
    compatibleFabricIds: ['fab-scrub-blend'],
    compatibleColorIds: ['col-scrub-teal', 'col-navy', 'col-royal', 'col-charcoal', 'col-obsidian', 'col-ivory'],
    supportedColorZones: ['primary', 'collar', 'pocket', 'trim', 'trouser'],
    supportedPlacements: ['left-chest', 'right-chest', 'pocket', 'left-sleeve', 'upper-back'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-dtf'],
    hasTrouserZone: true,
    measurementFieldIds: ['chest', 'waist', 'hip', 'shoulder', 'garmentLength', 'inseam'],
    moqNote: 'Department colour coding supported',
    active: true,
    sortOrder: 7,
  },
  {
    id: 'gar-lab-coat',
    name: 'Doctor & Laboratory Coat',
    subtitle: 'Longline consultation & lab coat with deep instrument pockets',
    silhouette: 'lab-coat',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-lab-coats', 'ind-hospitals', 'ind-custom'],
    compatibleFabricIds: ['fab-poplin', 'fab-scrub-blend', 'fab-heavy-twill'],
    compatibleColorIds: ['col-ivory', 'col-navy', 'col-scrub-teal', 'col-silver'],
    supportedColorZones: ['primary', 'collar', 'pocket', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'pocket', 'left-sleeve', 'upper-back'],
    supportedBrandingMethodIds: ['method-embroidery'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Custom clinician name & emblem placement',
    active: true,
    sortOrder: 8,
  },
  {
    id: 'gar-chef-coat',
    name: 'Double-Breasted Chef Coat',
    subtitle: 'Mandarin collar culinary jacket with thermometer sleeve pocket',
    silhouette: 'chef-coat',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-hospitality', 'ind-custom'],
    compatibleFabricIds: ['fab-poplin', 'fab-heavy-twill'],
    compatibleColorIds: ['col-ivory', 'col-obsidian', 'col-charcoal', 'col-burgundy'],
    supportedColorZones: ['primary', 'collar', 'sleeves', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'left-sleeve', 'collar', 'upper-back'],
    supportedBrandingMethodIds: ['method-embroidery'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Contrast piping & custom cuff options',
    active: true,
    sortOrder: 9,
  },
  {
    id: 'gar-hospitality-vest',
    name: 'Hospitality & Retail Waistcoat',
    subtitle: 'Tailored front-of-house vest worn over crisp shirting',
    silhouette: 'hospitality-vest',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-hospitality', 'ind-retail', 'ind-formal', 'ind-custom'],
    compatibleFabricIds: ['fab-poly-viscose'],
    compatibleColorIds: ['col-obsidian', 'col-charcoal', 'col-navy', 'col-burgundy', 'col-gold-trim'],
    supportedColorZones: ['primary', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'upper-back'],
    supportedBrandingMethodIds: ['method-embroidery'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'garmentLength'],
    moqNote: 'Matched shirting sets available on request',
    active: true,
    sortOrder: 10,
  },
  {
    id: 'gar-chore-jacket',
    name: 'Utility & Security Work Jacket',
    subtitle: 'Structured work coat with chest pockets and reinforced seams',
    silhouette: 'chore-jacket',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-security', 'ind-industrial', 'ind-construction', 'ind-warehousing', 'ind-custom'],
    compatibleFabricIds: ['fab-heavy-twill', 'fab-softshell'],
    compatibleColorIds: ['col-navy', 'col-obsidian', 'col-charcoal', 'col-khaki', 'col-forest', 'col-safety-orange'],
    supportedColorZones: ['primary', 'secondary', 'collar', 'sleeves', 'pocket', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'pocket', 'left-sleeve', 'right-sleeve', 'upper-back', 'back-center'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-screen', 'method-heat-transfer', 'method-dtf'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Supports shoulder epaulettes & reflective strips',
    active: true,
    sortOrder: 11,
  },
  {
    id: 'gar-softshell',
    name: 'All-Weather Softshell Jacket',
    subtitle: 'High stand collar zip jacket for outdoor fleet & supervisors',
    silhouette: 'custom-softshell',
    frontMockupUrl: '',
    frontMockupPublicId: '',
    backMockupUrl: '',
    backMockupPublicId: '',
    industryIds: ['ind-warehousing', 'ind-automobiles', 'ind-polo', 'ind-industrial', 'ind-custom'],
    compatibleFabricIds: ['fab-softshell'],
    compatibleColorIds: ['col-obsidian', 'col-navy', 'col-charcoal', 'col-forest', 'col-safety-orange'],
    supportedColorZones: ['primary', 'secondary', 'collar', 'sleeves', 'trim'],
    supportedPlacements: ['left-chest', 'right-chest', 'left-sleeve', 'right-sleeve', 'upper-back', 'back-center'],
    supportedBrandingMethodIds: ['method-embroidery', 'method-dtf', 'method-heat-transfer'],
    hasTrouserZone: false,
    measurementFieldIds: ['chest', 'waist', 'shoulder', 'sleeveLength', 'garmentLength'],
    moqNote: 'Zip pull & storm-flap customisation',
    active: true,
    sortOrder: 12,
  },
];

export const DEFAULT_CUSTOM_MEASUREMENT_GUIDE: CustomMeasurementGuide = {
  title: 'How to Measure for Institutional & Custom Uniforms',
  instructions:
    'Measure over light clothing with a flexible tailoring tape held flat without pulling tight.\n\n• Chest / Bust: Measure horizontally around the fullest part of the chest under the arms.\n• Waist: Measure naturally at the narrowest part of the torso or waistband line.\n• Shoulder Width: Measure across the upper back from one shoulder seam bone to the other.\n• Sleeve Length: Measure from the outer shoulder point down to the wrist bone.\n• Garment Length: Measure straight down from the base of the back collar to the desired hem.',
  guideImageUrl: '',
  guideImagePublicId: '',
  fields: [
    { id: 'chest', label: 'Chest', hint: 'Fullest circumference' },
    { id: 'waist', label: 'Waist', hint: 'Natural waist / trouser band' },
    { id: 'hip', label: 'Hip / Seat', hint: 'Widest hip circumference' },
    { id: 'shoulder', label: 'Shoulder Width', hint: 'Seam to seam across back' },
    { id: 'sleeveLength', label: 'Sleeve Length', hint: 'Shoulder point to cuff' },
    { id: 'garmentLength', label: 'Garment Length', hint: 'Neck base to hem' },
    { id: 'collarNeck', label: 'Collar / Neck', hint: 'Around base of neck' },
    { id: 'inseam', label: 'Trouser Inseam', hint: 'Crotch seam to ankle' },
  ],
};

export const DEFAULT_CUSTOM_STUDIO_FAQS: CustomStudioFaqItem[] = [
  {
    id: 'faq-1',
    question: 'Do I see final pricing here before submitting a custom uniform design?',
    answer:
      'Final bulk pricing depends on fabric selection, stitch count or print coverage, total batch quantity, and delivery schedule. Submitting your design sends your exact specification directly to our production desk for a formal itemised quotation.',
  },
  {
    id: 'faq-2',
    question: 'What logo file formats work best for embroidery and printing?',
    answer:
      'High-resolution PNG (transparent background), vector SVG, or crisp JPG files up to 5 MB upload cleanly for preview. If you require format conversion for stitch digitising, our production team assists after quotation review.',
  },
  {
    id: 'faq-3',
    question: 'Are screen colours identical to dyed fabric and thread shades?',
    answer:
      'Display previews are indicative references across different monitors. Before bulk cutting begins, we confirm physical fabric swatches, Pantone/thread shade cards, and logo placement proofs with your team.',
  },
  {
    id: 'faq-4',
    question: 'Can we reorder an identical batch months later for new employees?',
    answer:
      'Yes. Saving a design under your account preserves your garment, fabric, colour, branding placement, and size preferences so repeat quotations can be raised directly from your account.',
  },
];

export const DEFAULT_CUSTOM_UNIFORM_STUDIO_CONFIG: CustomUniformStudioConfig = {
  version: 1,
  heroKicker: 'CHOUDHARY & SONS · Custom Uniform Studio',
  heroTitle: 'Customise Uniforms for Your Brand',
  heroSubtitle:
    'Select your industry, configure fabrics and multi-zone colourways, upload company branding, and submit precise sizing for a formal bulk quotation.',
  industrySectionTitle: 'DESIGNED FOR YOUR INDUSTRY',
  industrySectionSubtitle: 'Choose your industry. Build your uniform. Represent your brand.',
  builderSectionTitle: 'BUILD YOUR CUSTOM UNIFORM',
  builderSectionSubtitle:
    'Interactive garment preview — configure fabric, colours, logo placements, and team sizing at your own pace.',
  industries: DEFAULT_CUSTOM_INDUSTRIES,
  verticalBanners: DEFAULT_CUSTOM_VERTICAL_BANNERS,
  garments: DEFAULT_CUSTOM_GARMENTS,
  fabrics: DEFAULT_CUSTOM_FABRICS,
  colors: DEFAULT_CUSTOM_COLORS,
  brandingMethods: DEFAULT_CUSTOM_BRANDING_METHODS,
  placementZones: DEFAULT_CUSTOM_PLACEMENT_ZONES,
  standardSizes: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
  approvedFonts: [
    { id: 'sans-modern', label: 'Modern Clean Sans', cssFamily: "'Outfit', sans-serif" },
    { id: 'corporate-grotesk', label: 'Corporate Grotesk', cssFamily: "'Plus Jakarta Sans', sans-serif" },
    { id: 'editorial-serif', label: 'Editorial Serif', cssFamily: "'Playfair Display', Georgia, serif" },
    { id: 'technical-mono', label: 'Industrial Mono', cssFamily: "'IBM Plex Mono', monospace" },
  ],
  logoSizePresets: ['Compact (2.5 in)', 'Standard Chest (3.5 in)', 'Statement (4.5 in)', 'Full Back (10 in)'],
  measurementGuide: DEFAULT_CUSTOM_MEASUREMENT_GUIDE,
  faqs: DEFAULT_CUSTOM_STUDIO_FAQS,
};

export function normalizeCustomUniformStudioConfig(
  raw?: Partial<CustomUniformStudioConfig> | null
): CustomUniformStudioConfig {
  const base = DEFAULT_CUSTOM_UNIFORM_STUDIO_CONFIG;
  if (!raw || typeof raw !== 'object') {
    return JSON.parse(JSON.stringify(base)) as CustomUniformStudioConfig;
  }

  return {
    version: 1,
    heroKicker: typeof raw.heroKicker === 'string' && raw.heroKicker.trim() ? raw.heroKicker : base.heroKicker,
    heroTitle: typeof raw.heroTitle === 'string' && raw.heroTitle.trim() ? raw.heroTitle : base.heroTitle,
    heroSubtitle:
      typeof raw.heroSubtitle === 'string' && raw.heroSubtitle.trim() ? raw.heroSubtitle : base.heroSubtitle,
    industrySectionTitle:
      typeof raw.industrySectionTitle === 'string' && raw.industrySectionTitle.trim()
        ? raw.industrySectionTitle
        : base.industrySectionTitle,
    industrySectionSubtitle:
      typeof raw.industrySectionSubtitle === 'string' && raw.industrySectionSubtitle.trim()
        ? raw.industrySectionSubtitle
        : base.industrySectionSubtitle,
    builderSectionTitle:
      typeof raw.builderSectionTitle === 'string' && raw.builderSectionTitle.trim()
        ? raw.builderSectionTitle
        : base.builderSectionTitle,
    builderSectionSubtitle:
      typeof raw.builderSectionSubtitle === 'string' && raw.builderSectionSubtitle.trim()
        ? raw.builderSectionSubtitle
        : base.builderSectionSubtitle,
    industries:
      Array.isArray(raw.industries) && raw.industries.length > 0
        ? raw.industries.map((item, idx) => ({
            ...item,
            sortOrder: typeof item.sortOrder === 'number' ? item.sortOrder : idx + 1,
            active: item.active !== undefined ? Boolean(item.active) : true,
            recommendedGarmentIds: Array.isArray(item.recommendedGarmentIds)
              ? item.recommendedGarmentIds
              : [],
          }))
        : base.industries,
    verticalBanners:
      Array.isArray(raw.verticalBanners) && raw.verticalBanners.length > 0
        ? raw.verticalBanners.map((b, idx) => ({
            ...b,
            sortOrder: typeof b.sortOrder === 'number' ? b.sortOrder : idx + 1,
            visible: b.visible !== undefined ? Boolean(b.visible) : true,
            fontFamily: b.fontFamily || 'outfit',
            fontSize: b.fontSize || 'md',
          }))
        : base.verticalBanners,
    garments:
      Array.isArray(raw.garments) && raw.garments.length > 0
        ? raw.garments.map((g, idx) => ({
            ...g,
            sortOrder: typeof g.sortOrder === 'number' ? g.sortOrder : idx + 1,
            active: g.active !== undefined ? Boolean(g.active) : true,
            industryIds: Array.isArray(g.industryIds) ? g.industryIds : [],
            compatibleFabricIds: Array.isArray(g.compatibleFabricIds) ? g.compatibleFabricIds : [],
            compatibleColorIds: Array.isArray(g.compatibleColorIds) ? g.compatibleColorIds : [],
            supportedColorZones: Array.isArray(g.supportedColorZones) ? g.supportedColorZones : ['primary', 'secondary', 'collar', 'trim'],
            supportedPlacements: Array.isArray(g.supportedPlacements) ? g.supportedPlacements : ['left-chest', 'upper-back'],
            supportedBrandingMethodIds: Array.isArray(g.supportedBrandingMethodIds)
              ? g.supportedBrandingMethodIds
              : ['method-embroidery'],
            measurementFieldIds: Array.isArray(g.measurementFieldIds)
              ? g.measurementFieldIds
              : ['chest', 'waist', 'shoulder', 'garmentLength'],
          }))
        : base.garments,
    fabrics:
      Array.isArray(raw.fabrics) && raw.fabrics.length > 0
        ? raw.fabrics.map((f, idx) => ({
            ...f,
            sortOrder: typeof f.sortOrder === 'number' ? f.sortOrder : idx + 1,
            active: f.active !== undefined ? Boolean(f.active) : true,
            compatibleGarmentIds: Array.isArray(f.compatibleGarmentIds) ? f.compatibleGarmentIds : [],
            availableColorIds: Array.isArray(f.availableColorIds) ? f.availableColorIds : [],
          }))
        : base.fabrics,
    colors:
      Array.isArray(raw.colors) && raw.colors.length > 0
        ? raw.colors.map((c, idx) => ({
            ...c,
            sortOrder: typeof c.sortOrder === 'number' ? c.sortOrder : idx + 1,
            active: c.active !== undefined ? Boolean(c.active) : true,
            zones: Array.isArray(c.zones) ? c.zones : ['primary'],
          }))
        : base.colors,
    brandingMethods:
      Array.isArray(raw.brandingMethods) && raw.brandingMethods.length > 0
        ? raw.brandingMethods.map((m, idx) => ({
            ...m,
            sortOrder: typeof m.sortOrder === 'number' ? m.sortOrder : idx + 1,
            active: m.active !== undefined ? Boolean(m.active) : true,
          }))
        : base.brandingMethods,
    placementZones:
      Array.isArray(raw.placementZones) && raw.placementZones.length > 0
        ? raw.placementZones
        : base.placementZones,
    standardSizes:
      Array.isArray(raw.standardSizes) && raw.standardSizes.length > 0
        ? raw.standardSizes
        : base.standardSizes,
    approvedFonts:
      Array.isArray(raw.approvedFonts) && raw.approvedFonts.length > 0
        ? raw.approvedFonts
        : base.approvedFonts,
    logoSizePresets:
      Array.isArray(raw.logoSizePresets) && raw.logoSizePresets.length > 0
        ? raw.logoSizePresets
        : base.logoSizePresets,
    measurementGuide:
      raw.measurementGuide && typeof raw.measurementGuide === 'object'
        ? {
            title: raw.measurementGuide.title || base.measurementGuide.title,
            instructions: raw.measurementGuide.instructions || base.measurementGuide.instructions,
            guideImageUrl: raw.measurementGuide.guideImageUrl || '',
            guideImagePublicId: raw.measurementGuide.guideImagePublicId || '',
            fields:
              Array.isArray(raw.measurementGuide.fields) && raw.measurementGuide.fields.length > 0
                ? raw.measurementGuide.fields
                : base.measurementGuide.fields,
          }
        : base.measurementGuide,
    faqs: Array.isArray(raw.faqs) && raw.faqs.length > 0 ? raw.faqs : base.faqs,
    updatedAt: raw.updatedAt,
  };
}

export function createInitialCustomUniformDraft(
  studio: CustomUniformStudioConfig
): CustomDesignSnapshot {
  const firstIndustry =
    studio.industries.find((i) => i.active) || DEFAULT_CUSTOM_INDUSTRIES[0];
  const recommendedGarment =
    studio.garments.find(
      (g) => g.active && firstIndustry.recommendedGarmentIds.includes(g.id)
    ) ||
    studio.garments.find((g) => g.active) ||
    DEFAULT_CUSTOM_GARMENTS[0];
  const compatibleFabric =
    studio.fabrics.find(
      (f) => f.active && recommendedGarment.compatibleFabricIds.includes(f.id)
    ) ||
    studio.fabrics.find((f) => f.active) ||
    DEFAULT_CUSTOM_FABRICS[0];
  const primaryColor =
    studio.colors.find((c) => c.active && c.id === 'col-navy') ||
    studio.colors.find((c) => c.active) ||
    { id: 'col-navy', name: 'Midnight Navy', hex: '#1B2838' };
  const trimColor =
    studio.colors.find((c) => c.active && c.id === 'col-ivory') ||
    { id: 'col-ivory', name: 'Crisp White', hex: '#F5F5F3' };
  const firstMethod =
    studio.brandingMethods.find((m) => m.active) || DEFAULT_CUSTOM_BRANDING_METHODS[0];

  const standardSizes: Record<string, number> = {};
  studio.standardSizes.forEach((sz) => {
    standardSizes[sz] = sz === 'M' || sz === 'L' ? 15 : 0;
  });

  return {
    industryId: firstIndustry.id,
    industryName: firstIndustry.name,
    otherIndustry: '',
    garmentId: recommendedGarment.id,
    garmentName: recommendedGarment.name,
    silhouette: recommendedGarment.silhouette,
    fabricId: compatibleFabric.id,
    fabricName: compatibleFabric.name,
    fabricComposition: compatibleFabric.composition,
    fabricGsm: compatibleFabric.gsm,
    colors: {
      primary: { name: primaryColor.name, hex: primaryColor.hex },
      secondary: { name: primaryColor.name, hex: primaryColor.hex },
      collar: { name: primaryColor.name, hex: primaryColor.hex },
      sleeves: { name: primaryColor.name, hex: primaryColor.hex },
      pocket: { name: primaryColor.name, hex: primaryColor.hex },
      trim: { name: trimColor.name, hex: trimColor.hex },
      trouser: { name: 'Obsidian Black', hex: '#141414' },
    },
    logoUrl: '',
    logoPublicId: '',
    brandingMethod: firstMethod.name,
    placements: [],
    measurementMode: 'standard',
    unit: 'in',
    standardSizes,
    customMeasurements: {},
    fitNotes: '',
    totalUnits: 30,
    notes: '',
    deliveryTimeline: '3–4 weeks',
    repeatOrder: false,
  };
}
