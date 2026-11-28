import React from 'react';
import { MonogramAnimationStyle } from '../types';
import {
  OFFICIAL_MONOGRAM_DARK_URL,
  OFFICIAL_MONOGRAM_LIGHT_URL,
} from '../config/brandIdentity';

interface CsMonogramProps {
  /** Visual size in pixels (defaults to 88) */
  size?: number;
  /** Light monogram for dark surfaces */
  dark?: boolean;
  /** Disable animation (for static brand mark usage) */
  animated?: boolean;
  /** Selectable GPU animation preset */
  animationStyle?: MonogramAnimationStyle;
  /** Animation timing speed */
  speed?: 'slow' | 'normal' | 'fast';
  /** Optional custom monogram PNG/SVG URL override */
  srcOverride?: string;
  /** Subtle outer ring tint when rotating-ring is active */
  accentColor?: string;
  className?: string;
}

const SPEED_MS: Record<'slow' | 'normal' | 'fast', string> = {
  slow: '1450ms',
  normal: '900ms',
  fast: '560ms',
};

/**
 * Official CHOUDHARY & SONS interlocking CS monogram renderer.
 * Preserves exact brand proportions via object-contain raster image rendering
 * and animates via pure GPU CSS presets.
 */
export const CsMonogram: React.FC<CsMonogramProps> = ({
  size = 88,
  dark = false,
  animated = true,
  animationStyle = 'elegant-reveal',
  speed = 'normal',
  srcOverride,
  accentColor,
  className = '',
}) => {
  const defaultSrc = dark ? OFFICIAL_MONOGRAM_LIGHT_URL : OFFICIAL_MONOGRAM_DARK_URL;
  const resolvedSrc = (srcOverride || '').trim() || defaultSrc;
  const animClass = animated ? `cs-mono-anim-${animationStyle}` : '';
  const ringBorderColor =
    accentColor || (dark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(10, 10, 10, 0.16)');
  const ringAccentDot = accentColor || (dark ? '#FFFFFF' : '#0A0A0A');

  return (
    <div
      style={
        {
          width: `${size}px`,
          height: `${size}px`,
          '--cs-mono-duration': SPEED_MS[speed] || '900ms',
        } as React.CSSProperties
      }
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {animated && animationStyle === 'rotating-ring' && (
        <div
          style={{
            borderColor: ringBorderColor,
          }}
          className="cs-mono-orbit-ring pointer-events-none absolute -inset-3 rounded-full border border-dashed"
        >
          <span
            style={{ backgroundColor: ringAccentDot }}
            className="absolute -top-[3px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
          />
        </div>
      )}

      <img
        src={resolvedSrc}
        alt="CS Monogram"
        width={size}
        height={size}
        loading="eager"
        decoding="sync"
        referrerPolicy="no-referrer"
        className={`w-full h-full object-contain pointer-events-none ${animClass}`}
      />
    </div>
  );
};
