import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  buildPresetSnapshot,
  extractThemeSnapshot,
  normalizeThemeStudioConfig,
} from '../config/storefrontStudio';
import {
  DEFAULT_ANIMATION_PRESET,
  DEFAULT_THEME_PRESET,
  isValidAnimationPreset,
  isValidThemePreset,
} from '../config/themeAndAnimation';
import {
  saveThemeAnimationSettingsToFirestore,
  saveThemeStudioConfigToFirestore,
} from '../lib/firestoreService';
import {
  AnimationPresetId,
  SavedCustomTheme,
  ThemePresetId,
  ThemeStudioConfig,
} from '../types';

const BOOT_CACHE_KEY = 'cs_storefront_appearance_v2';
const LEGACY_CACHE_KEY = 'cs_storefront_appearance_v1';

function readBootCache(): ThemeStudioConfig {
  if (typeof window === 'undefined') {
    return normalizeThemeStudioConfig(null, DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET);
  }
  try {
    const rawV2 = window.localStorage.getItem(BOOT_CACHE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<ThemeStudioConfig>;
      return normalizeThemeStudioConfig(parsed, DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET);
    }
    const rawLegacy = window.localStorage.getItem(LEGACY_CACHE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy) as {
        theme?: ThemePresetId;
        animation?: AnimationPresetId;
      };
      return normalizeThemeStudioConfig(
        null,
        isValidThemePreset(parsed.theme) ? parsed.theme : DEFAULT_THEME_PRESET,
        isValidAnimationPreset(parsed.animation) ? parsed.animation : DEFAULT_ANIMATION_PRESET
      );
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
  return normalizeThemeStudioConfig(null, DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET);
}

function writeBootCache(config: ThemeStudioConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(config));
    window.localStorage.setItem(
      LEGACY_CACHE_KEY,
      JSON.stringify({
        theme: config.activePresetId,
        animation: config.motion.enabled ? config.motion.preset : 'minimal-motion',
      })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

interface ThemeAnimationContextValue {
  /** Authoritative saved settings persisted in Firestore */
  savedTheme: ThemePresetId;
  savedAnimation: AnimationPresetId;
  savedThemeStudio: ThemeStudioConfig;
  /** Currently displayed settings on the storefront (preview overrides saved until exited/applied) */
  activeTheme: ThemePresetId;
  activeAnimation: AnimationPresetId;
  activeThemeStudio: ThemeStudioConfig;
  /** Temporary non-persistent preview state (admin only) */
  isPreviewing: boolean;
  previewTheme: ThemePresetId | null;
  previewAnimation: AnimationPresetId | null;
  previewThemeStudio: ThemeStudioConfig | null;
  savingAppearance: boolean;
  startPreview: (theme: ThemePresetId, animation: AnimationPresetId) => void;
  startStudioPreview: (studio: ThemeStudioConfig) => void;
  clearPreview: () => void;
  applyAndSave: (theme: ThemePresetId, animation: AnimationPresetId) => Promise<void>;
  applyThemeStudio: (studio: ThemeStudioConfig) => Promise<void>;
  saveCustomThemesOnly: (customThemes: SavedCustomTheme[]) => Promise<void>;
  restorePreviousTheme: () => Promise<void>;
  resetToDefault: () => Promise<void>;
}

const ThemeAnimationContext = createContext<ThemeAnimationContextValue | null>(null);

interface ThemeAnimationProviderProps {
  firestoreTheme?: ThemePresetId;
  firestoreAnimation?: AnimationPresetId;
  firestoreThemeStudio?: ThemeStudioConfig;
  hasFirestoreSnapshot: boolean;
  routeKey: string;
  splashReady?: boolean;
  children: React.ReactNode;
}

export const ThemeAnimationProvider: React.FC<ThemeAnimationProviderProps> = ({
  firestoreTheme,
  firestoreAnimation,
  firestoreThemeStudio,
  hasFirestoreSnapshot,
  routeKey,
  splashReady = true,
  children,
}) => {
  const initialStudio = useMemo(() => readBootCache(), []);
  const [savedThemeStudio, setSavedThemeStudio] = useState<ThemeStudioConfig>(initialStudio);
  const [previewThemeStudio, setPreviewThemeStudio] = useState<ThemeStudioConfig | null>(null);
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
    // Automatically upgrade untouched legacy 'minimal-motion' Firestore default
    const upgradedAnimation: AnimationPresetId =
      nextAnimation === 'minimal-motion' &&
      firestoreThemeStudio?.motion?.userDisabled !== true &&
      firestoreThemeStudio?.motion?.enabled === false
        ? DEFAULT_ANIMATION_PRESET
        : nextAnimation;
    const normalized = normalizeThemeStudioConfig(
      firestoreThemeStudio,
      nextTheme,
      upgradedAnimation
    );
    setSavedThemeStudio(normalized);
    writeBootCache(normalized);
  }, [firestoreTheme, firestoreAnimation, firestoreThemeStudio, hasFirestoreSnapshot]);

  const isPreviewing = previewThemeStudio !== null;
  const activeThemeStudio = previewThemeStudio ?? savedThemeStudio;

  const savedTheme = savedThemeStudio.activePresetId;
  const savedAnimation: AnimationPresetId = savedThemeStudio.motion.enabled
    ? savedThemeStudio.motion.preset
    : 'minimal-motion';

  const activeTheme = activeThemeStudio.activePresetId;
  const activeAnimation: AnimationPresetId = activeThemeStudio.motion.enabled
    ? activeThemeStudio.motion.preset
    : 'minimal-motion';

  const previewTheme = previewThemeStudio ? previewThemeStudio.activePresetId : null;
  const previewAnimation = previewThemeStudio
    ? previewThemeStudio.motion.enabled
      ? previewThemeStudio.motion.preset
      : 'minimal-motion'
    : null;

  const startPreview = useCallback(
    (theme: ThemePresetId, animation: AnimationPresetId) => {
      const snap = buildPresetSnapshot(theme, animation);
      setPreviewThemeStudio({
        ...savedThemeStudio,
        ...snap,
      });
    },
    [savedThemeStudio]
  );

  const startStudioPreview = useCallback((studio: ThemeStudioConfig) => {
    setPreviewThemeStudio(
      normalizeThemeStudioConfig(studio, studio.activePresetId, studio.motion.preset)
    );
  }, []);

  const clearPreview = useCallback(() => {
    setPreviewThemeStudio(null);
  }, []);

  const applyThemeStudio = useCallback(
    async (nextStudio: ThemeStudioConfig) => {
      setSavingAppearance(true);
      try {
        const previousSnapshot = extractThemeSnapshot(savedThemeStudio);
        const normalized = normalizeThemeStudioConfig(
          {
            ...nextStudio,
            previousTheme: previousSnapshot,
            updatedAt: new Date().toISOString(),
          },
          nextStudio.activePresetId,
          nextStudio.motion.preset
        );
        await saveThemeStudioConfigToFirestore(normalized);
        setSavedThemeStudio(normalized);
        writeBootCache(normalized);
        setPreviewThemeStudio(null);
      } finally {
        setSavingAppearance(false);
      }
    },
    [savedThemeStudio]
  );

  const applyAndSave = useCallback(
    async (theme: ThemePresetId, animation: AnimationPresetId) => {
      setSavingAppearance(true);
      try {
        if (previewThemeStudio && previewThemeStudio.activePresetId === theme) {
          const previousSnapshot = extractThemeSnapshot(savedThemeStudio);
          const normalized = normalizeThemeStudioConfig(
            {
              ...previewThemeStudio,
              motion: {
                ...previewThemeStudio.motion,
                enabled: previewThemeStudio.motion.enabled,
                preset: animation,
              },
              previousTheme: previousSnapshot,
              updatedAt: new Date().toISOString(),
            },
            theme,
            animation
          );
          await saveThemeStudioConfigToFirestore(normalized);
          setSavedThemeStudio(normalized);
          writeBootCache(normalized);
          setPreviewThemeStudio(null);
          return;
        }
        await saveThemeAnimationSettingsToFirestore(theme, animation);
        const snap = buildPresetSnapshot(theme, animation);
        const nextStudio: ThemeStudioConfig = {
          ...savedThemeStudio,
          ...snap,
          previousTheme: extractThemeSnapshot(savedThemeStudio),
          updatedAt: new Date().toISOString(),
        };
        await saveThemeStudioConfigToFirestore(nextStudio);
        setSavedThemeStudio(nextStudio);
        writeBootCache(nextStudio);
        setPreviewThemeStudio(null);
      } finally {
        setSavingAppearance(false);
      }
    },
    [previewThemeStudio, savedThemeStudio]
  );

  const saveCustomThemesOnly = useCallback(
    async (customThemes: SavedCustomTheme[]) => {
      setSavingAppearance(true);
      try {
        const nextStudio: ThemeStudioConfig = {
          ...savedThemeStudio,
          customThemes: customThemes.slice(0, 12),
          updatedAt: new Date().toISOString(),
        };
        await saveThemeStudioConfigToFirestore(nextStudio);
        setSavedThemeStudio(nextStudio);
        writeBootCache(nextStudio);
      } finally {
        setSavingAppearance(false);
      }
    },
    [savedThemeStudio]
  );

  const restorePreviousTheme = useCallback(async () => {
    if (!savedThemeStudio.previousTheme) {
      throw new Error('No previous theme snapshot is available to restore.');
    }
    const prev = savedThemeStudio.previousTheme;
    const restored: ThemeStudioConfig = {
      ...savedThemeStudio,
      ...prev,
      previousTheme: extractThemeSnapshot(savedThemeStudio),
      updatedAt: new Date().toISOString(),
    };
    await applyThemeStudio(restored);
  }, [savedThemeStudio, applyThemeStudio]);

  const resetToDefault = useCallback(async () => {
    const defaultSnap = buildPresetSnapshot(DEFAULT_THEME_PRESET, DEFAULT_ANIMATION_PRESET);
    const nextStudio: ThemeStudioConfig = {
      version: 2,
      ...defaultSnap,
      customThemes: savedThemeStudio.customThemes,
      previousTheme: extractThemeSnapshot(savedThemeStudio),
      updatedAt: new Date().toISOString(),
    };
    await applyThemeStudio(nextStudio);
  }, [savedThemeStudio, applyThemeStudio]);

  // Lightweight, accessible IntersectionObserver scroll-reveal for storefront sections & cards
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const storefrontRoot = document.querySelector<HTMLElement>(
      '[data-cs-storefront="true"][data-cs-main-shell="true"]'
    );
    if (!storefrontRoot) return;

    const targets = Array.from(
      storefrontRoot.querySelectorAll<HTMLElement>(
        'main section, main article.cs-product-card, main [data-cs-reveal="true"]'
      )
    );

    if (targets.length === 0) return;

    const motionDisabled =
      !activeThemeStudio.motion.enabled ||
      activeAnimation === 'minimal-motion' ||
      activeThemeStudio.motion.sectionReveal === 'none' ||
      prefersReduced;

    if (motionDisabled) {
      targets.forEach((el) => {
        el.removeAttribute('data-cs-reveal');
        el.removeAttribute('data-cs-visible');
        el.style.removeProperty('--cs-stagger-index');
      });
      return;
    }

    const viewportHeight = window.innerHeight || 800;

    let cardIndex = 0;
    targets.forEach((el) => {
      const isCard = el.matches('article.cs-product-card') || el.hasAttribute('data-cs-stagger');
      if (isCard) {
        el.style.setProperty('--cs-stagger-index', String(cardIndex % 6));
        cardIndex += 1;
      } else {
        el.style.setProperty('--cs-stagger-index', '0');
      }

      const rect = el.getBoundingClientRect();
      el.setAttribute('data-cs-reveal', 'true');

      if (!splashReady) {
        el.setAttribute('data-cs-visible', 'false');
      } else if (rect.top < viewportHeight * 0.98) {
        el.setAttribute('data-cs-visible', 'true');
      } else {
        el.setAttribute('data-cs-visible', 'false');
      }
    });

    if (!splashReady) return;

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
        { rootMargin: '0px 0px -4% 0px', threshold: 0.03 }
      );

      targets.forEach((el) => {
        if (el.getAttribute('data-cs-visible') !== 'true') {
          observer?.observe(el);
        }
      });
    } else {
      targets.forEach((el) => el.setAttribute('data-cs-visible', 'true'));
    }

    const failsafeTimer = window.setTimeout(() => {
      targets.forEach((el) => {
        if (el.getAttribute('data-cs-visible') === 'false') {
          const rect = el.getBoundingClientRect();
          if (rect.top < (window.innerHeight || 800) * 1.25) {
            el.setAttribute('data-cs-visible', 'true');
          }
        }
      });
    }, 750);

    return () => {
      window.clearTimeout(failsafeTimer);
      observer?.disconnect();
    };
  }, [
    activeAnimation,
    activeThemeStudio.motion.enabled,
    activeThemeStudio.motion.sectionReveal,
    routeKey,
    splashReady,
  ]);

  const value = useMemo<ThemeAnimationContextValue>(
    () => ({
      savedTheme,
      savedAnimation,
      savedThemeStudio,
      activeTheme,
      activeAnimation,
      activeThemeStudio,
      isPreviewing,
      previewTheme,
      previewAnimation,
      previewThemeStudio,
      savingAppearance,
      startPreview,
      startStudioPreview,
      clearPreview,
      applyAndSave,
      applyThemeStudio,
      saveCustomThemesOnly,
      restorePreviousTheme,
      resetToDefault,
    }),
    [
      savedTheme,
      savedAnimation,
      savedThemeStudio,
      activeTheme,
      activeAnimation,
      activeThemeStudio,
      isPreviewing,
      previewTheme,
      previewAnimation,
      previewThemeStudio,
      savingAppearance,
      startPreview,
      startStudioPreview,
      clearPreview,
      applyAndSave,
      applyThemeStudio,
      saveCustomThemesOnly,
      restorePreviousTheme,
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

export function useOptionalThemeAnimation(): ThemeAnimationContextValue | null {
  return useContext(ThemeAnimationContext);
}
