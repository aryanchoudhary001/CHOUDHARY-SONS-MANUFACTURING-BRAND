import { AnimationPresetId, ThemePresetId } from '../types';

export const DEFAULT_THEME_PRESET: ThemePresetId = 'elite-black';
export const DEFAULT_ANIMATION_PRESET: AnimationPresetId = 'minimal-motion';

export const THEME_PRESET_IDS: readonly ThemePresetId[] = [
  'elite-black',
  'pure-white',
  'luxury-sand',
  'midnight-navy',
  'editorial-grey',
  'luxury-gold',
  'corporate-blue',
  'custom',
] as const;

export const ANIMATION_PRESET_IDS: readonly AnimationPresetId[] = [
  'elegant-fade',
  'staggered-reveal',
  'luxury-motion',
  'smooth-slide',
  'minimal-motion',
] as const;

export interface ThemeTokens {
  pageBg: string;
  surfaceBg: string;
  surfaceSubtle: string;
  primaryText: string;
  secondaryText: string;
  accent: string;
  accentHover: string;
  accentText: string;
  border: string;
  buttonBg: string;
  buttonText: string;
  navBg: string;
  navText: string;
  navBorder: string;
  heroBg: string;
  heroText: string;
  heroMuted: string;
  cardBg: string;
  cardBorder: string;
  inputBg: string;
  inputBorder: string;
}

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  swatches: [string, string, string, string];
  tokens: ThemeTokens;
}

export interface AnimationPresetDefinition {
  id: AnimationPresetId;
  name: string;
  tagline: string;
  description: string;
  highlights: string[];
  durationLabel: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'elite-black',
    name: 'Elite Black',
    badge: 'Default',
    tagline: 'Signature Architectural Monochrome',
    description:
      'Preserves the original CHOUDHARY & SONS black-and-white editorial contrast with crisp gallery surfaces, obsidian hero bands, and stark hairline precision.',
    swatches: ['#000000', '#FFFFFF', '#F8F8F8', '#525252'],
    tokens: {
      pageBg: '#FFFFFF',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F8F8F8',
      primaryText: '#000000',
      secondaryText: '#525252',
      accent: '#000000',
      accentHover: '#262626',
      accentText: '#FFFFFF',
      border: '#E5E5E5',
      buttonBg: '#000000',
      buttonText: '#FFFFFF',
      navBg: '#FFFFFF',
      navText: '#000000',
      navBorder: '#E5E5E5',
      heroBg: '#000000',
      heroText: '#FFFFFF',
      heroMuted: '#D4D4D4',
      cardBg: '#FFFFFF',
      cardBorder: '#EFEFEF',
      inputBg: '#FFFFFF',
      inputBorder: '#D4D4D4',
    },
  },
  {
    id: 'pure-white',
    name: 'Pure White',
    badge: 'Minimalist',
    tagline: 'Clean Daylight Gallery',
    description:
      'Ultra-clean pure white canvas across hero, navigation, cards, and footer with deep charcoal typography and whisper-light minimal borders.',
    swatches: ['#FFFFFF', '#F7F7F7', '#18181B', '#E5E7EB'],
    tokens: {
      pageBg: '#FFFFFF',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#FAFAFA',
      primaryText: '#111111',
      secondaryText: '#5A5A5F',
      accent: '#18181B',
      accentHover: '#27272A',
      accentText: '#FFFFFF',
      border: '#ECECEC',
      buttonBg: '#18181B',
      buttonText: '#FFFFFF',
      navBg: '#FFFFFF',
      navText: '#111111',
      navBorder: '#EFEFEF',
      heroBg: '#FFFFFF',
      heroText: '#111111',
      heroMuted: '#5A5A5F',
      cardBg: '#FFFFFF',
      cardBorder: '#EFEFEF',
      inputBg: '#FFFFFF',
      inputBorder: '#E2E2E6',
    },
  },
  {
    id: 'luxury-sand',
    name: 'Luxury Sand',
    badge: 'Warm Neutral',
    tagline: 'Alabaster, Sandstone & Espresso',
    description:
      'Warm boutique neutral combining linen alabaster surfaces, deep espresso ink, and muted antique bronze accents for elevated hospitality & suiting.',
    swatches: ['#231D18', '#9A7B56', '#F9F6F1', '#E4DACB'],
    tokens: {
      pageBg: '#F9F6F1',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F2ECE2',
      primaryText: '#1C1713',
      secondaryText: '#6E6254',
      accent: '#9A7B56',
      accentHover: '#7F6444',
      accentText: '#FAF7F2',
      border: '#E4DACB',
      buttonBg: '#231D18',
      buttonText: '#FAF7F2',
      navBg: '#F9F6F1',
      navText: '#1C1713',
      navBorder: '#E4DACB',
      heroBg: '#231D18',
      heroText: '#FAF7F2',
      heroMuted: '#D6CBB9',
      cardBg: '#FFFFFF',
      cardBorder: '#E8DFD1',
      inputBg: '#FFFFFF',
      inputBorder: '#D9CEBD',
    },
  },
  {
    id: 'midnight-navy',
    name: 'Midnight Navy',
    badge: 'Corporate Luxury',
    tagline: 'Boardroom Navy & Crisp Ice',
    description:
      'Corporate luxury palette pairing a deep midnight navy header, hero, and footer with crisp slate-white surfaces and cobalt interactive focus.',
    swatches: ['#0B1B33', '#1E40AF', '#F8FAFC', '#CBD5E1'],
    tokens: {
      pageBg: '#F8FAFC',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F1F5F9',
      primaryText: '#0B1B33',
      secondaryText: '#475569',
      accent: '#1E40AF',
      accentHover: '#1D4ED8',
      accentText: '#FFFFFF',
      border: '#DCE4EE',
      buttonBg: '#0B1B33',
      buttonText: '#FFFFFF',
      navBg: '#0B1B33',
      navText: '#FFFFFF',
      navBorder: '#1E3457',
      heroBg: '#0B1B33',
      heroText: '#FFFFFF',
      heroMuted: '#CBD5E1',
      cardBg: '#FFFFFF',
      cardBorder: '#E2E8F0',
      inputBg: '#FFFFFF',
      inputBorder: '#CBD5E1',
    },
  },
  {
    id: 'editorial-grey',
    name: 'Editorial Grey',
    badge: 'Fashion Editorial',
    tagline: 'Architectural Stone & Graphite',
    description:
      'Modern fashion editorial look grounded in architectural stone-grey canvases, matte graphite typography, and crisp gallery card framing.',
    swatches: ['#1F2024', '#6B7280', '#F2F2F0', '#D8D8D4'],
    tokens: {
      pageBg: '#F2F2F0',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#EAEAE6',
      primaryText: '#18181B',
      secondaryText: '#5C5F66',
      accent: '#3F3F46',
      accentHover: '#18181B',
      accentText: '#FFFFFF',
      border: '#D8D8D4',
      buttonBg: '#1F2024',
      buttonText: '#FAFAFA',
      navBg: '#F2F2F0',
      navText: '#18181B',
      navBorder: '#D8D8D4',
      heroBg: '#1F2024',
      heroText: '#FAFAFA',
      heroMuted: '#D4D4D8',
      cardBg: '#FFFFFF',
      cardBorder: '#DFDFDB',
      inputBg: '#FFFFFF',
      inputBorder: '#D1D1CC',
    },
  },
  {
    id: 'luxury-gold',
    name: 'Luxury Gold',
    badge: 'Executive',
    tagline: 'Obsidian & Brushed Warm Gold',
    description:
      'Bespoke executive palette pairing deep obsidian header, hero, and footer bands with warm champagne-gold accents and alabaster editorial surfaces.',
    swatches: ['#0D0C0A', '#C8A252', '#FAF8F4', '#E6DEC8'],
    tokens: {
      pageBg: '#FAF8F4',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F3EEE4',
      primaryText: '#16130F',
      secondaryText: '#665D4F',
      accent: '#C8A252',
      accentHover: '#B08A3A',
      accentText: '#0D0C0A',
      border: '#E6DEC8',
      buttonBg: '#16130F',
      buttonText: '#FAF7F0',
      navBg: '#0D0C0A',
      navText: '#FAF7F0',
      navBorder: '#2C2518',
      heroBg: '#0D0C0A',
      heroText: '#FAF7F0',
      heroMuted: '#D6CCBA',
      cardBg: '#FFFFFF',
      cardBorder: '#E8E0CC',
      inputBg: '#FFFFFF',
      inputBorder: '#D9CEB5',
    },
  },
  {
    id: 'corporate-blue',
    name: 'Corporate Blue',
    badge: 'Institutional',
    tagline: 'Executive Navy & Crisp White',
    description:
      'Authoritative institutional palette pairing deep corporate navy hero and footer bands with crisp cool-white product surfaces and royal blue interactive accents.',
    swatches: ['#0B1F3A', '#1D4ED8', '#F8FAFC', '#DCE5F0'],
    tokens: {
      pageBg: '#F8FAFC',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F1F5F9',
      primaryText: '#0F172A',
      secondaryText: '#475569',
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentText: '#FFFFFF',
      border: '#DCE5F0',
      buttonBg: '#0F2D52',
      buttonText: '#FFFFFF',
      navBg: '#FFFFFF',
      navText: '#0B1F3A',
      navBorder: '#DCE5F0',
      heroBg: '#0B1F3A',
      heroText: '#FFFFFF',
      heroMuted: '#CBD5E1',
      cardBg: '#FFFFFF',
      cardBorder: '#E2E8F0',
      inputBg: '#FFFFFF',
      inputBorder: '#CBD5E1',
    },
  },
  {
    id: 'custom',
    name: 'Custom Theme',
    badge: 'Bespoke',
    tagline: 'Your Custom Brand System',
    description:
      'Fully custom design tokens defined in Theme Studio for bespoke colors, typography, layout rhythm, header styling, and product card presentation.',
    swatches: ['#111111', '#525252', '#F5F5F5', '#FFFFFF'],
    tokens: {
      pageBg: '#FFFFFF',
      surfaceBg: '#FFFFFF',
      surfaceSubtle: '#F8F8F8',
      primaryText: '#000000',
      secondaryText: '#525252',
      accent: '#000000',
      accentHover: '#262626',
      accentText: '#FFFFFF',
      border: '#E5E5E5',
      buttonBg: '#000000',
      buttonText: '#FFFFFF',
      navBg: '#FFFFFF',
      navText: '#000000',
      navBorder: '#E5E5E5',
      heroBg: '#000000',
      heroText: '#FFFFFF',
      heroMuted: '#D4D4D4',
      cardBg: '#FFFFFF',
      cardBorder: '#EFEFEF',
      inputBg: '#FFFFFF',
      inputBorder: '#D4D4D4',
    },
  },
];

export const ANIMATION_PRESETS: AnimationPresetDefinition[] = [
  {
    id: 'elegant-fade',
    name: 'Elegant Fade',
    tagline: 'Soft Upward Scroll Reveal',
    description:
      'Smooth fade-in transitions with subtle vertical elevation as visitors scroll across hero sections, uniform catalogues, and detail views.',
    highlights: ['Subtle 14px upward glide', 'Soft scroll reveal', 'Smooth route fade-in'],
    durationLabel: '520ms ease-out',
  },
  {
    id: 'staggered-reveal',
    name: 'Staggered Reveal',
    tagline: 'Sequential Card & Section Cadence',
    description:
      'Product cards, category tiles, and page sections enter sequentially with crisp, calibrated delays that feel structured without slowing browsing.',
    highlights: ['45ms card stagger cascade', 'Capped max delay (270ms)', 'Sequential gallery flow'],
    durationLabel: '460ms + stagger',
  },
  {
    id: 'luxury-motion',
    name: 'Luxury Motion',
    tagline: 'Editorial Zoom & Tactile Card Lift',
    description:
      'Gentle product image zoom on hover, elevated card lift with soft depth shadows, and fluid editorial transitions across galleries and sections.',
    highlights: ['Gentle 1.06x image zoom', 'Subtle card lift & shadow', 'Silk gallery cross-fade'],
    durationLabel: '640ms expo-out',
  },
  {
    id: 'smooth-slide',
    name: 'Smooth Slide',
    tagline: 'Directional Light Slide-In',
    description:
      'Controlled lateral slide-in entrance for sections, cards, and product gallery frames with clean architectural timing and zero aggressive jump.',
    highlights: ['Light 16px lateral glide', 'Directional gallery switch', 'Crisp button response'],
    durationLabel: '440ms cubic-out',
  },
  {
    id: 'minimal-motion',
    name: 'Minimal Motion',
    tagline: 'Subtle Hover & UI Micro-Transitions',
    description:
      'Instant static layout rendering with only subtle button, link underline, and navigation hover transitions—zero scroll-reveal motion.',
    highlights: ['No scroll-reveal delays', 'Crisp hover feedback', 'Maximum speed & restraint'],
    durationLabel: '160ms subtle',
  },
];

export function isValidThemePreset(val: unknown): val is ThemePresetId {
  return typeof val === 'string' && (THEME_PRESET_IDS as readonly string[]).includes(val);
}

export function isValidAnimationPreset(val: unknown): val is AnimationPresetId {
  return typeof val === 'string' && (ANIMATION_PRESET_IDS as readonly string[]).includes(val);
}

export function getThemePresetById(id: ThemePresetId): ThemePresetDefinition {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

export function getAnimationPresetById(id: AnimationPresetId): AnimationPresetDefinition {
  return ANIMATION_PRESETS.find((a) => a.id === id) || ANIMATION_PRESETS[4];
}
