import React from 'react';

interface CsMonogramProps {
  /** Visual size in pixels (defaults to 84) */
  size?: number;
  /** Dark surface variant */
  dark?: boolean;
  /** Disable animation (for static brand mark usage) */
  animated?: boolean;
  className?: string;
}

/**
 * Custom CHOUDHARY & SONS architectural CS monogram SVG.
 * Animates only the interlocking C and S monogram paths via GPU-friendly
 * stroke-dashoffset & opacity transitions, honoring prefers-reduced-motion.
 */
export const CsMonogram: React.FC<CsMonogramProps> = ({
  size = 84,
  dark = false,
  animated = true,
  className = '',
}) => {
  const primaryStroke = dark ? '#FFFFFF' : '#0B1B33';
  const secondaryStroke = dark ? '#E5E5E5' : '#0A0A0A';
  const accentStroke = dark ? '#D8B467' : '#B58D3D';
  const frameStroke = dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(11, 27, 51, 0.12)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`select-none ${animated ? 'cs-monogram-root' : ''} ${className}`}
    >
      {/* Subtle architectural atelier hairline frame (remains static) */}
      <rect
        x="8"
        y="8"
        width="104"
        height="104"
        stroke={frameStroke}
        strokeWidth="1"
      />
      <rect
        x="13"
        y="13"
        width="94"
        height="94"
        stroke={frameStroke}
        strokeWidth="0.6"
        strokeDasharray="2 3"
      />

      {/* Animated CS Monogram Group */}
      <g className={animated ? 'cs-monogram-group' : undefined}>
        {/* Architectural C — outer sweeping serif-inspired arc */}
        <path
          d="M 74 34 C 66 26, 51 25, 40 31 C 28 38, 24 49, 24 60 C 24 72, 29 83, 41 89 C 52 95, 67 94, 75 85"
          stroke={primaryStroke}
          strokeWidth="3.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
          pathLength={100}
          className={animated ? 'cs-monogram-c' : undefined}
        />

        {/* Tailored inner serif terminal accents on C */}
        <path
          d="M 74 30 L 74 38 M 75 81 L 75 89"
          stroke={primaryStroke}
          strokeWidth="1.8"
          strokeLinecap="square"
          pathLength={100}
          className={animated ? 'cs-monogram-serif' : undefined}
        />

        {/* Interlocking S — balanced couture S-curve weaving through the C */}
        <path
          d="M 88 42 C 88 34, 78 30, 67 32 C 56 34, 52 43, 59 50 C 65 56, 78 58, 86 64 C 94 70, 92 82, 80 87 C 68 92, 54 88, 50 79"
          stroke={secondaryStroke}
          strokeWidth="3"
          strokeLinecap="square"
          strokeLinejoin="round"
          pathLength={100}
          className={animated ? 'cs-monogram-s' : undefined}
        />

        {/* Subtle champagne-gold bespoke tailor stitch crossing at monogram core */}
        <path
          d="M 55 60 L 82 60"
          stroke={accentStroke}
          strokeWidth="1.4"
          strokeLinecap="square"
          pathLength={100}
          className={animated ? 'cs-monogram-stitch' : undefined}
        />
      </g>
    </svg>
  );
};
