import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { CsMonogram } from './CsMonogram';

export const BRAND_LOADING_QUOTES = [
  'Style is the first impression.',
  'Dress with purpose.',
  'Elegance is in the details.',
  'Great uniforms. Greater identities.',
  'Designed for confidence. Made for movement.',
  'Quality is always in fashion.',
  'Precision tailoring for modern institutions.',
];

interface StorefrontSplashLoaderProps {
  /** 0..100 progress reflected smoothly on the hairline bar */
  progress: number;
  /** Triggers smooth fade/curtain exit transition */
  exiting: boolean;
}

/**
 * Full-screen luxury fashion entrance loader shown on initial storefront open/refresh.
 * Displays the animated CS monogram symbol centered on a warm alabaster-white canvas,
 * one curated fashion quote beneath it, and a minimal hairline progress indicator.
 */
export const StorefrontSplashLoader: React.FC<StorefrontSplashLoaderProps> = ({
  progress,
  exiting,
}) => {
  const [quote] = useState(
    () => BRAND_LOADING_QUOTES[Math.floor(Math.random() * BRAND_LOADING_QUOTES.length)]
  );

  const clampedProgress = Math.max(8, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!exiting}
      aria-label="Loading CHOUDHARY & SONS storefront"
      className={`fixed inset-0 z-[100] flex items-center justify-center px-6 select-none bg-[#FCFBF9] text-[#0B1B33] transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle architectural background vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(181, 141, 61, 0.06) 0%, rgba(11, 27, 51, 0.025) 42%, rgba(252, 251, 249, 0) 75%)',
        }}
      />

      <div className="relative z-10 max-w-md w-full flex flex-col items-center text-center">
        {/* Animated CS Monogram Symbol Only */}
        <CsMonogram size={92} animated />

        {/* Static Brand Wordmark */}
        <p className="mt-6 font-display text-[11px] font-semibold uppercase tracking-[0.34em] pl-[0.34em] text-[#0B1B33]">
          CHOUDHARY &amp; SONS
        </p>

        {/* Single Editorial Fashion Quote */}
        <p className="mt-3 font-display text-sm sm:text-[15px] font-normal tracking-[-0.01em] text-neutral-600 cs-splash-quote">
          &ldquo;{quote}&rdquo;
        </p>

        {/* Minimal Hairline Progress Indicator */}
        <div className="mt-7 w-40 sm:w-48 flex flex-col items-center gap-2.5" aria-hidden="true">
          <div className="w-full h-[1.5px] bg-[#0B1B33]/10 overflow-hidden relative">
            <div
              className="h-full w-full bg-[#0B1B33] origin-left transition-transform duration-300 ease-out"
              style={{
                transform: `scaleX(${clampedProgress / 100})`,
              }}
            />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-neutral-400 tabular-nums">
            {clampedProgress}%
          </span>
        </div>
      </div>
    </div>
  );
};

interface BrandLoaderProps {
  /** Optional subtitle shown beneath the quote (e.g. "Syncing catalog") */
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
}

/**
 * Reusable minimalist loading component inspired by luxury fashion storefronts.
 * Smoothly rotates curated brand quotes without artificial delays, respects
 * prefers-reduced-motion, and transitions cleanly into error+retry if needed.
 */
export const BrandLoader: React.FC<BrandLoaderProps> = ({
  label,
  fullScreen = false,
  dark = false,
  error = null,
  onRetry,
  intervalMs = 2400,
}) => {
  const [quoteIdx, setQuoteIdx] = useState(() =>
    Math.floor(Math.random() * BRAND_LOADING_QUOTES.length)
  );
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (error) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setVisible(false);
      window.setTimeout(() => {
        setQuoteIdx((prev) => (prev + 1) % BRAND_LOADING_QUOTES.length);
        setVisible(true);
      }, 240);
    }, Math.max(1600, intervalMs));

    return () => window.clearInterval(timer);
  }, [error, intervalMs]);

  const wrapperClass = fullScreen
    ? `min-h-screen w-full flex items-center justify-center px-6 ${
        dark ? 'bg-[#09090B] text-white' : 'bg-[#FCFBF9] text-[#0B1B33]'
      }`
    : `w-full py-16 sm:py-24 flex items-center justify-center px-6 ${
        dark ? 'bg-[#09090B] text-white' : 'bg-[#FCFBF9] text-[#0B1B33]'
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
        <CsMonogram size={76} dark={dark} animated />

        {/* Hairline animated bar (GPU transform only) */}
        <div
          className={`mt-6 w-32 h-[1.5px] overflow-hidden relative ${
            dark ? 'bg-white/15' : 'bg-[#0B1B33]/12'
          }`}
          aria-hidden="true"
        >
          <div
            className={`h-full w-1/2 ${
              dark ? 'bg-white' : 'bg-[#0B1B33]'
            } cs-loader-bar`}
          />
        </div>

        {/* Rotating Editorial Fashion Quote */}
        <p
          className={`mt-5 font-display text-sm sm:text-base font-medium tracking-[-0.01em] transition-opacity duration-300 ${
            visible ? 'opacity-100' : 'opacity-0'
          } ${dark ? 'text-white' : 'text-[#0B1B33]'}`}
        >
          {BRAND_LOADING_QUOTES[quoteIdx]}
        </p>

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
