import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { CsMonogram } from './CsMonogram';
import { BrandIdentityConfig } from '../types';
import {
  DEFAULT_BRAND_IDENTITY_CONFIG,
  normalizeBrandIdentityConfig,
  pickNextLoadingQuote,
} from '../config/brandIdentity';

export const BRAND_LOADING_QUOTES = DEFAULT_BRAND_IDENTITY_CONFIG.quotes
  .filter((q) => q.enabled)
  .map((q) => q.text);

function isHexDark(hex: string): boolean {
  const clean = hex.trim().replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.48;
}

function resolveLoaderSurface(cfg: BrandIdentityConfig): {
  bgHex: string;
  isDark: boolean;
  textColor: string;
  mutedColor: string;
  trackBg: string;
  fillBg: string;
} {
  let bgHex = '#FCFBF9';
  if (cfg.loadingBgMode === 'white') bgHex = '#FFFFFF';
  else if (cfg.loadingBgMode === 'dark') bgHex = '#0A0A0A';
  else if (cfg.loadingBgMode === 'custom' && cfg.loadingCustomBg) bgHex = cfg.loadingCustomBg;

  const isDark = cfg.loadingBgMode === 'dark' || (cfg.loadingBgMode === 'custom' && isHexDark(bgHex));
  return {
    bgHex,
    isDark,
    textColor: isDark ? '#FFFFFF' : '#0A0A0A',
    mutedColor: isDark ? 'rgba(255,255,255,0.68)' : '#525252',
    trackBg: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(10,10,10,0.1)',
    fillBg: cfg.accentColor || (isDark ? '#FFFFFF' : '#0A0A0A'),
  };
}

interface StorefrontSplashLoaderProps {
  /** 0..100 progress reflected smoothly on the hairline indicator */
  progress: number;
  /** Triggers smooth fade/curtain exit transition */
  exiting: boolean;
  /** Live brand identity configuration from Firestore / Brand Studio */
  brandIdentity?: BrandIdentityConfig;
}

/**
 * Full-screen luxury fashion entrance loader shown on initial storefront open/refresh.
 * Displays ONLY the official animated CS monogram symbol, one curated fashion/uniform quote,
 * and a subtle progress indicator — never showing full "CHOUDHARY & SONS" text.
 */
export const StorefrontSplashLoader: React.FC<StorefrontSplashLoaderProps> = ({
  progress,
  exiting,
  brandIdentity,
}) => {
  const cfg = normalizeBrandIdentityConfig(brandIdentity);
  const surface = resolveLoaderSurface(cfg);
  const useLightMonogram =
    cfg.loadingBgMode === 'dark' || cfg.loadingMonogramVariant === 'light';
  const monoSrc = useLightMonogram ? cfg.monogramLightUrl : cfg.monogramDarkUrl;
  const hasEnabledQuotes = cfg.quotes.some((q) => q.enabled && q.text.trim().length > 0);

  const [quoteItem, setQuoteItem] = useState(() => pickNextLoadingQuote(cfg));

  // Sync quote cleanly if Firestore config loads custom quotes before loader exits
  useEffect(() => {
    const enabled = cfg.quotes.filter((q) => q.enabled && q.text.trim());
    if (enabled.length > 0 && !enabled.some((q) => q.id === quoteItem.id)) {
      setQuoteItem(pickNextLoadingQuote(cfg, quoteItem.id));
    }
  }, [cfg, quoteItem.id]);

  const clampedProgress = Math.max(8, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
      aria-label="Loading storefront"
      style={{ backgroundColor: surface.bgHex, color: surface.textColor }}
      className={`fixed inset-0 z-[100] flex items-center justify-center px-6 select-none transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: surface.isDark
            ? 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.05) 0%, rgba(10,10,10,0) 70%)'
            : 'radial-gradient(circle at 50% 45%, rgba(0,0,0,0.03) 0%, rgba(255,255,255,0) 72%)',
        }}
      />

      <div className="relative z-10 max-w-md w-full flex flex-col items-center text-center">
        {/* Official CS Monogram Symbol Only (No Wordmark) */}
        <CsMonogram
          size={cfg.loadingMonogramSizePx}
          dark={useLightMonogram}
          animated
          animationStyle={cfg.loadingAnimationStyle}
          speed={cfg.loadingSpeed}
          srcOverride={monoSrc}
          accentColor={cfg.accentColor}
        />

        {/* Single Curated Fashion / Uniform Quote */}
        {hasEnabledQuotes && quoteItem.text && (
          <p
            style={{ color: surface.mutedColor }}
            className="mt-7 font-display text-sm sm:text-[15px] font-normal tracking-[-0.01em] max-w-sm leading-relaxed cs-splash-quote"
          >
            &ldquo;{quoteItem.text}&rdquo;
          </p>
        )}

        {/* Minimal Loading Indicator */}
        {cfg.loadingIndicatorStyle === 'minimal-bar' && (
          <div className="mt-6 w-40 sm:w-48 flex flex-col items-center gap-2" aria-hidden="true">
            <div
              style={{ backgroundColor: surface.trackBg }}
              className="w-full h-[1.5px] overflow-hidden relative"
            >
              <div
                className="h-full w-full origin-left transition-transform duration-300 ease-out"
                style={{
                  backgroundColor: surface.fillBg,
                  transform: `scaleX(${clampedProgress / 100})`,
                }}
              />
            </div>
            <span
              style={{ color: surface.mutedColor }}
              className="text-[10px] font-mono uppercase tracking-[0.22em] tabular-nums opacity-70"
            >
              {clampedProgress}%
            </span>
          </div>
        )}

        {cfg.loadingIndicatorStyle === 'ring-sweep' && (
          <div className="mt-6 flex items-center justify-center" aria-hidden="true">
            <span
              style={{
                borderColor: surface.trackBg,
                borderTopColor: surface.fillBg,
              }}
              className="w-5 h-5 rounded-full border-[1.5px] animate-spin"
            />
          </div>
        )}

        {cfg.loadingIndicatorStyle === 'pulse-dot' && (
          <div className="mt-6 flex items-center justify-center gap-2" aria-hidden="true">
            {[0, 1, 2].map((dotIdx) => (
              <span
                key={dotIdx}
                style={{
                  backgroundColor: surface.fillBg,
                  animationDelay: `${dotIdx * 160}ms`,
                }}
                className="w-1.5 h-1.5 rounded-full cs-pulse-dot"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface PageTransitionLoaderProps {
  visible: boolean;
  brandIdentity?: BrandIdentityConfig;
}

/**
 * Lightweight optional route-transition overlay controlled from Admin Brand Identity Studio.
 */
export const PageTransitionLoader: React.FC<PageTransitionLoaderProps> = ({
  visible,
  brandIdentity,
}) => {
  if (!visible) return null;
  const cfg = normalizeBrandIdentityConfig(brandIdentity);
  const surface = resolveLoaderSurface(cfg);
  const useLightMonogram =
    cfg.loadingBgMode === 'dark' || cfg.loadingMonogramVariant === 'light';
  const monoSrc = useLightMonogram ? cfg.monogramLightUrl : cfg.monogramDarkUrl;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ backgroundColor: surface.bgHex, color: surface.textColor }}
      className="fixed inset-0 z-[90] flex items-center justify-center px-6 opacity-95 backdrop-blur-xs pointer-events-none cs-backdrop-fade"
    >
      <div className="flex flex-col items-center">
        <CsMonogram
          size={Math.max(56, Math.min(84, cfg.loadingMonogramSizePx))}
          dark={useLightMonogram}
          animated
          animationStyle={cfg.loadingAnimationStyle}
          speed="fast"
          srcOverride={monoSrc}
          accentColor={cfg.accentColor}
        />
      </div>
    </div>
  );
};

interface BrandLoaderProps {
  /** Optional subtitle shown beneath the quote */
  label?: string;
  /** Full-viewport or container-centered presentation */
  fullScreen?: boolean;
  /** Optional dark surface variant */
  dark?: boolean;
  /** Optional error message — replaces loader with clean recovery state */
  error?: string | null;
  /** Retry handler shown when error is set */
  onRetry?: () => void;
  /** Quote rotation interval in ms (defaults to 2400ms) */
  intervalMs?: number;
  brandIdentity?: BrandIdentityConfig;
}

/**
 * Reusable minimalist loading component with official animated CS monogram and curated fashion quotes.
 */
export const BrandLoader: React.FC<BrandLoaderProps> = ({
  label,
  fullScreen = false,
  dark = false,
  error = null,
  onRetry,
  intervalMs = 2400,
  brandIdentity,
}) => {
  const cfg = normalizeBrandIdentityConfig(brandIdentity);
  const enabledQuotes = cfg.quotes.filter((q) => q.enabled && q.text.trim());
  const quoteList = enabledQuotes.length > 0 ? enabledQuotes.map((q) => q.text) : BRAND_LOADING_QUOTES;
  const showQuotes = enabledQuotes.length > 0;

  const [quoteIdx, setQuoteIdx] = useState(() =>
    Math.floor(Math.random() * Math.max(1, quoteList.length))
  );
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (error || !showQuotes || quoteList.length <= 1) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setVisible(false);
      window.setTimeout(() => {
        setQuoteIdx((prev) => (prev + 1) % quoteList.length);
        setVisible(true);
      }, 240);
    }, Math.max(1600, intervalMs));

    return () => window.clearInterval(timer);
  }, [error, intervalMs, showQuotes, quoteList.length]);

  const wrapperClass = fullScreen
    ? `min-h-screen w-full flex items-center justify-center px-6 ${
        dark ? 'bg-[#09090B] text-white' : 'bg-[#FCFBF9] text-[#0A0A0A]'
      }`
    : `w-full py-16 sm:py-24 flex items-center justify-center px-6 ${
        dark ? 'bg-[#09090B] text-white' : 'bg-[#FCFBF9] text-[#0A0A0A]'
      }`;

  if (error) {
    return (
      <div className={wrapperClass} role="alert">
        <div className="max-w-md text-center space-y-4">
          <AlertCircle
            className={`w-8 h-8 mx-auto stroke-[1.5] ${
              dark ? 'text-neutral-300' : 'text-neutral-800'
            }`}
          />
          <p className="font-display text-lg font-medium tracking-tight">
            Unable to load content
          </p>
          <p className={`text-xs leading-relaxed ${dark ? 'text-neutral-400' : 'text-neutral-600'}`}>
            {error}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={`mt-2 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                dark
                  ? 'bg-white text-black hover:bg-neutral-200'
                  : 'bg-black text-white hover:bg-neutral-800'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={wrapperClass} role="status" aria-live="polite" aria-busy="true">
      <div className="max-w-md w-full flex flex-col items-center text-center">
        <CsMonogram
          size={76}
          dark={dark}
          animated
          animationStyle={cfg.loadingAnimationStyle}
          speed={cfg.loadingSpeed}
          srcOverride={dark ? cfg.monogramLightUrl : cfg.monogramDarkUrl}
        />

        {/* Hairline animated bar (GPU transform only) */}
        <div
          className={`mt-6 w-32 h-[1.5px] overflow-hidden relative ${
            dark ? 'bg-white/15' : 'bg-black/12'
          }`}
          aria-hidden="true"
        >
          <div
            className={`h-full w-1/2 ${
              dark ? 'bg-white' : 'bg-black'
            } cs-loader-bar`}
          />
        </div>

        {/* Rotating Editorial Fashion Quote */}
        {showQuotes && (
          <p
            className={`mt-5 font-display text-sm sm:text-base font-medium tracking-[-0.01em] transition-opacity duration-300 ${
              visible ? 'opacity-100' : 'opacity-0'
            } ${dark ? 'text-white' : 'text-neutral-900'}`}
          >
            {quoteList[quoteIdx % quoteList.length]}
          </p>
        )}

        {label && (
          <p
            className={`mt-2 text-[11px] font-mono uppercase tracking-[0.18em] ${
              dark ? 'text-neutral-400' : 'text-neutral-500'
            }`}
          >
            {label}
          </p>
        )}
      </div>
    </div>
  );
};

interface InlineLoaderProps {
  label?: string;
  compact?: boolean;
}

/**
 * Compact inline loading indicator for drawers, tables, and form actions.
 */
export const InlineLoader: React.FC<InlineLoaderProps> = ({
  label = 'Loading…',
  compact = false,
}) => (
  <div
    className={`flex items-center justify-center gap-3 text-neutral-500 ${
      compact ? 'py-4' : 'py-10'
    }`}
    role="status"
    aria-live="polite"
  >
    <span
      className="w-3.5 h-3.5 border-[1.5px] border-black/20 border-t-black rounded-full animate-spin shrink-0"
      aria-hidden="true"
    />
    <span className="text-xs font-mono uppercase tracking-[0.14em]">{label}</span>
  </div>
);

interface ErrorRetryBannerProps {
  message: string;
  onRetry?: () => void;
}

export const ErrorRetryBanner: React.FC<ErrorRetryBannerProps> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="border border-black/15 bg-[#FAFAFA] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
  >
    <div className="flex items-start gap-2.5 text-xs text-neutral-800">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-black" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-3.5 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
      >
        Retry
      </button>
    )}
  </div>
);
