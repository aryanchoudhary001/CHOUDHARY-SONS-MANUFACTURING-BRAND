import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';

export const BRAND_LOADING_QUOTES = [
  'Style is the first impression.',
  'Dress with purpose.',
  'Elegance is in the details.',
  'Great uniforms. Greater identities.',
  'Designed for confidence. Made for movement.',
  'Quality is always in fashion.',
  'A better look begins here.',
];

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
        dark ? 'bg-black text-white' : 'bg-white text-black'
      }`
    : `w-full py-16 sm:py-24 flex items-center justify-center px-6 ${
        dark ? 'bg-black text-white' : 'bg-white text-black'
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
        {/* Minimal Brand Monogram & Hairline Progress Indicator */}
        <div
          className={`w-12 h-12 border flex items-center justify-center select-none ${
            dark ? 'border-white/25' : 'border-black/15'
          }`}
          aria-hidden="true"
        >
          <span className="font-display text-sm font-semibold tracking-[0.22em] pl-[0.22em]">
            C&amp;S
          </span>
        </div>

        {/* Hairline animated bar (GPU transform only) */}
        <div
          className={`mt-6 w-28 h-[1.5px] overflow-hidden relative ${
            dark ? 'bg-white/15' : 'bg-black/10'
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
        <p
          className={`mt-6 font-display text-sm sm:text-base font-medium tracking-[-0.01em] transition-opacity duration-300 ${
            visible ? 'opacity-100' : 'opacity-0'
          } ${dark ? 'text-white' : 'text-black'}`}
        >
          {BRAND_LOADING_QUOTES[quoteIdx]}
        </p>

        {label && (
          <p
            className={`mt-2 text-[11px] font-mono uppercase tracking-[0.18em] ${
              dark ? 'text-neutral-500' : 'text-neutral-400'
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
