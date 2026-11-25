import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  DEFAULT_ANIMATION_PRESET,
  DEFAULT_THEME_PRESET,
  isValidAnimationPreset,
  isValidThemePreset,
} from '../config/themeAndAnimation';
import { saveThemeAnimationSettingsToFirestore } from '../lib/firestoreService';
import { AnimationPresetId, ThemePresetId } from '../types';

const BOOT_CACHE_KEY = 'cs_storefront_appearance_v1';

interface CachedAppearance {
  theme: ThemePresetId;
  animation: AnimationPresetId;
}

function readBootCache(): CachedAppearance {
  try {
    const raw = window.localStorage.getItem(BOOT_CACHE_KEY);
    if (!raw) {
      return { theme: DEFAULT_THEME_PRESET, animation: DEFAULT_ANIMATION_PRESET };
    }
    const parsed = JSON.parse(raw) as Partial<CachedAppearance>;
    return {
      theme: isValidThemePreset(parsed.theme) ? parsed.theme : DEFAULT_THEME_PRESET,
      animation: isValidAnimationPreset(parsed.animation)
        ? parsed.animation
        : DEFAULT_ANIMATION_PRESET,
    };
  } catch {
    return { theme: DEFAULT_THEME_PRESET, animation: DEFAULT_ANIMATION_PRESET };
  }
}

function writeBootCache(theme: ThemePresetId, animation: AnimationPresetId): void {
  try {
    window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify({ theme, animation }));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface ThemeAnimationContextValue {
  /** Authoritative saved settings persisted in Firestore */
  savedTheme: ThemePresetId;
  savedAnimation: AnimationPresetId;
  /** Currently displayed settings on the storefront (preview overrides saved until exited/applied) */
  activeTheme: ThemePresetId;
  activeAnimation: AnimationPresetId;
  /** Temporary non-persistent preview state (admin only) */
  isPreviewing: boolean;
  previewTheme: ThemePresetId | null;
  previewAnimation: AnimationPresetId | null;
  savingAppearance: boolean;
  startPreview: (theme: ThemePresetId, animation: AnimationPresetId) => void;
  clearPreview: () => void;
  applyAndSave: (theme: ThemePresetId, animation: AnimationPresetId) => Promise<void>;
  resetToDefault: () => Promise<void>;
}

const ThemeAnimationContext = createContext<ThemeAnimationContextValue | null>(null);

interface ThemeAnimationProviderProps {
  firestoreTheme?: ThemePresetId;
  firestoreAnimation?: AnimationPresetId;
  hasFirestoreSnapshot: boolean;
  routeKey: string;
  children: React.ReactNode;
}

export const ThemeAnimationProvider: React.FC<ThemeAnimationProviderProps> = ({
  firestoreTheme,
  firestoreAnimation,
  hasFirestoreSnapshot,
  routeKey,
  children,
}) => {
  const initialCache = useMemo(() => readBootCache(), []);
  const [savedTheme, setSavedTheme] = useState<ThemePresetId>(initialCache.theme);
  const [savedAnimation, setSavedAnimation] = useState<AnimationPresetId>(initialCache.animation);

  const [previewTheme, setPreviewTheme] = useState<ThemePresetId | null>(null);
  const [previewAnimation, setPreviewAnimation] = useState<AnimationPresetId | null>(null);
  const [savingAppearance, setSavingAppearance] = useState(false);

  // Sync authoritative Firestore site_content/branding values when loaded or updated live
  useEffect(() => {
    if (!hasFirestoreSnapshot) return;
    const nextTheme = isValidThemePreset(firestoreTheme)
      ? firestoreTheme
      : DEFAULT_THEME_PRESET;
    const nextAnimation = isValidAnimationPreset(firestoreAnimation)
      ? firestoreAnimation
      : DEFAULT_ANIMATION_PRESET;
    setSavedTheme(nextTheme);
    setSavedAnimation(nextAnimation);
    writeBootCache(nextTheme, nextAnimation);
  }, [firestoreTheme, firestoreAnimation, hasFirestoreSnapshot]);

  const isPreviewing = previewTheme !== null || previewAnimation !== null;
  const activeTheme = previewTheme ?? savedTheme;
  const activeAnimation = previewAnimation ?? savedAnimation;

  const startPreview = useCallback((theme: ThemePresetId, animation: AnimationPresetId) => {
    setPreviewTheme(theme);
    setPreviewAnimation(animation);
  }, []);

  const clearPreview = useCallback(() => {
    setPreviewTheme(null);
    setPreviewAnimation(null);
  }, []);

  const applyAndSave = useCallback(
    async (theme: ThemePresetId, animation: AnimationPresetId) => {
      setSavingAppearance(true);
      try {
        await saveThemeAnimationSettingsToFirestore(theme, animation);
        setSavedTheme(theme);
        setSavedAnimation(animation);
        writeBootCache(theme, animation);
        setPreviewTheme(null);
        setPreviewAnimation(null);
      } finally {
        setSavingAppearance(false);
      }
    },
    []
  );

  const resetToDefault = useCallback(async () => {
    await applyAndSave(DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET);
  }, [applyAndSave]);

  // Lightweight, accessible IntersectionObserver scroll-reveal for storefront sections & cards
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const storefrontRoot = document.querySelector<HTMLElement>('[data-cs-storefront="true"][data-cs-main-shell="true"]');
    if (!storefrontRoot) return;

    const targets = Array.from(
      storefrontRoot.querySelectorAll<HTMLElement>('main section, main article.cs-product-card')
    );

    if (targets.length === 0) return;

    // Minimal Motion or Reduced Motion: ensure everything is instantly visible without scroll animations
    if (activeAnimation === 'minimal-motion' || prefersReduced) {
      targets.forEach((el) => {
        el.removeAttribute('data-cs-reveal');
        el.removeAttribute('data-cs-visible');
        el.style.removeProperty('--cs-stagger-index');
      });
      return;
    }

    const viewportHeight = window.innerHeight || 800;

    // Assign capped stagger indices for product cards in grids
    let cardIndex = 0;
    targets.forEach((el) => {
      const isCard = el.matches('article.cs-product-card');
      if (isCard) {
        el.style.setProperty('--cs-stagger-index', String(cardIndex % 6));
        cardIndex += 1;
      } else {
        el.style.setProperty('--cs-stagger-index', '0');
      }

      const rect = el.getBoundingClientRect();
      el.setAttribute('data-cs-reveal', 'true');

      // Elements already in viewport reveal immediately on next animation frame
      if (rect.top < viewportHeight * 0.96) {
        el.setAttribute('data-cs-visible', 'true');
      } else {
        el.setAttribute('data-cs-visible', 'false');
      }
    });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              (entry.target as HTMLElement).setAttribute('data-cs-visible', 'true');
              observer?.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.04 }
      );

      targets.forEach((el) => {
        if (el.getAttribute('data-cs-visible') !== 'true') {
          observer?.observe(el);
        }
      });
    } else {
      targets.forEach((el) => el.setAttribute('data-cs-visible', 'true'));
    }

    // Failsafe guarantee: never leave any element hidden if observer skips during rapid scroll
    const failsafeTimer = window.setTimeout(() => {
      targets.forEach((el) => {
        if (el.getAttribute('data-cs-visible') === 'false') {
          const rect = el.getBoundingClientRect();
          if (rect.top < (window.innerHeight || 800) * 1.15) {
            el.setAttribute('data-cs-visible', 'true');
          }
        }
      });
    }, 850);

    return () => {
      window.clearTimeout(failsafeTimer);
      observer?.disconnect();
    };
  }, [activeAnimation, routeKey]);

  const value = useMemo<ThemeAnimationContextValue>(
    () => ({
      savedTheme,
      savedAnimation,
      activeTheme,
      activeAnimation,
      isPreviewing,
      previewTheme,
      previewAnimation,
      savingAppearance,
      startPreview,
      clearPreview,
      applyAndSave,
      resetToDefault,
    }),
    [
      savedTheme,
      savedAnimation,
      activeTheme,
      activeAnimation,
      isPreviewing,
      previewTheme,
      previewAnimation,
      savingAppearance,
      startPreview,
      clearPreview,
      applyAndSave,
      resetToDefault,
    ]
  );

  return (
    <ThemeAnimationContext.Provider value={value}>
      {children}
    </ThemeAnimationContext.Provider>
  );
};

export function useThemeAnimation(): ThemeAnimationContextValue {
  const ctx = useContext(ThemeAnimationContext);
  if (!ctx) {
    throw new Error('useThemeAnimation must be used within a ThemeAnimationProvider');
  }
  return ctx;
}
