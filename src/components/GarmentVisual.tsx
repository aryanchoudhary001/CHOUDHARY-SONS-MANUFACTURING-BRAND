import React, { useEffect, useState } from 'react';
import { useSilhouetteLibrary } from '../context/SilhouetteLibraryContext';
import { inferFallbackVectorSilhouette } from '../lib/catalogLibraries';
import { GarmentSilhouette } from '../types';

interface GarmentVisualProps {
  silhouette: GarmentSilhouette;
  colorHex?: string;
  accentHex?: string;
  imageUrl?: string;
  silhouettePreviewUrl?: string;
  alt: string;
  viewMode?: 'front' | 'detail' | 'spec';
  className?: string;
  darkBackdrop?: boolean;
  priority?: boolean;
  objectFit?: 'cover' | 'contain';
  objectPosition?: string;
  mobileObjectPosition?: string;
  backgroundColor?: string;
  imageScale?: number;
  transformOrigin?: string;
  imageFilterCss?: string;
  imageTransformCss?: string;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.68;
}

export const GarmentVisual: React.FC<GarmentVisualProps> = ({
  silhouette,
  colorHex = '#141414',
  accentHex,
  imageUrl,
  silhouettePreviewUrl,
  alt,
  viewMode = 'front',
  className = '',
  darkBackdrop = false,
  priority = false,
  objectFit = 'cover',
  objectPosition,
  mobileObjectPosition,
  backgroundColor,
  imageScale = 1,
  transformOrigin,
  imageFilterCss,
  imageTransformCss,
}) => {
  const { getBySlug } = useSilhouetteLibrary();
  const librarySilhouette = getBySlug(silhouette);
  const resolvedPreviewUrl = silhouettePreviewUrl || librarySilhouette?.previewImageUrl;
  const effectiveImageUrl = imageUrl || (viewMode === 'front' ? resolvedPreviewUrl : undefined);
  const [imgError, setImgError] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  useEffect(() => {
    setImgError(false);
    setImgLoaded(false);
  }, [effectiveImageUrl]);

  if (effectiveImageUrl && !imgError) {
    const combinedTransform = [
      imageScale && imageScale !== 1 ? `scale(${imageScale})` : '',
      imageTransformCss || '',
    ]
      .filter(Boolean)
      .join(' ');

    const imgStyle: React.CSSProperties = {
      ...(objectPosition ? { '--cs-obj-pos-desktop': objectPosition } : {}),
      ...(mobileObjectPosition ? { '--cs-obj-pos-mobile': mobileObjectPosition } : {}),
      ...(imageFilterCss ? { filter: imageFilterCss } : {}),
      ...(combinedTransform ? { transform: combinedTransform } : {}),
      ...(transformOrigin || objectPosition
        ? { transformOrigin: transformOrigin || objectPosition }
        : {}),
    } as React.CSSProperties;

    return (
      <div
        className={`relative w-full h-full overflow-hidden bg-[#F4F4F4] ${className}`}
        style={backgroundColor ? { backgroundColor } : undefined}
      >
        {!imgLoaded && (
          <div
            aria-hidden="true"
            className="cs-skeleton-shimmer absolute inset-0"
          />
        )}
        <img
          src={effectiveImageUrl}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          referrerPolicy="no-referrer"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          style={imgStyle}
          className={`w-full h-full cs-responsive-object-pos transition-[transform,opacity] duration-500 ease-out ${
            objectFit === 'contain' ? 'object-contain' : 'object-cover'
          } ${imgLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
    );
  }

  const vectorSilhouette = inferFallbackVectorSilhouette(silhouette);
  const uid = `${vectorSilhouette}-${colorHex.replace('#', '')}-${darkBackdrop ? 'd' : 'l'}`;
  const lightFabric = isLightColor(colorHex);
  const strokeColor = lightFabric ? '#1E1E1E' : 'rgba(255,255,255,0.24)';
  const strongLine = lightFabric ? '#111111' : 'rgba(255,255,255,0.44)';
  const shadeFill = accentHex || (lightFabric ? '#E2E2DE' : '#2A2A2D');
  const buttonFill = lightFabric ? '#1F1F1F' : '#EAEAEA';
  const innerShirtFill = lightFabric ? '#EAEAE6' : '#F4F4F2';

  const bgClass = darkBackdrop
    ? 'bg-gradient-to-b from-[#171717] via-[#111111] to-[#0A0A0A]'
    : 'bg-gradient-to-b from-[#F5F5F4] via-[#F2F2F0] to-[#E9E9E6]';

  // Fabric close-up macro weave view for PDP secondary gallery
  if (viewMode === 'detail') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden flex items-center justify-center ${bgClass} ${className}`}
        role="img"
        aria-label={`${alt} — fabric weave detail`}
      >
        <svg viewBox="0 0 360 480" className="w-full h-full" preserveAspectRatio="xMidYMid slice">
          <defs>
            <pattern id={`twill-${uid}`} width="14" height="14" patternUnits="userSpaceOnUse">
              <rect width="14" height="14" fill={colorHex} />
              <path d="M-3,3 l7,-7 M0,14 l14,-14 M11,17 l7,-7" stroke={strokeColor} strokeWidth="1.15" />
              <path d="M0,7 l7,7 M7,0 l7,7" stroke={shadeFill} strokeWidth="0.6" opacity="0.55" />
            </pattern>
            <radialGradient id={`macro-vig-${uid}`} cx="48%" cy="42%" r="65%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.18)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.48)" />
            </radialGradient>
          </defs>
          <rect width="360" height="480" fill={`url(#twill-${uid})`} />
          <rect width="360" height="480" fill={`url(#macro-vig-${uid})`} />
          <line x1="176" y1="0" x2="176" y2="480" stroke={strongLine} strokeWidth="1" strokeDasharray="5 4" />
          <line x1="184" y1="0" x2="184" y2="480" stroke={strongLine} strokeWidth="1" strokeDasharray="5 4" />
          <rect x="36" y="370" width="288" height="72" fill={lightFabric ? 'rgba(255,255,255,0.92)' : 'rgba(0,0,0,0.78)'} />
          <text
            x="54"
            y="398"
            fill={lightFabric ? '#000000' : '#FFFFFF'}
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            letterSpacing="2"
          >
            TEXTILE INSPECTION · SEAM FINISH
          </text>
          <text
            x="54"
            y="422"
            fill={lightFabric ? '#404040' : '#BDBDBD'}
            fontSize="11"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Twin-needle reinforced lockstitch · Colorfast dyed weave
          </text>
        </svg>
      </div>
    );
  }

  // Technical silhouette specification view for PDP third gallery
  if (viewMode === 'spec') {
    return (
      <div
        className={`relative w-full h-full overflow-hidden flex items-center justify-center bg-[#F8F8F8] bg-atelier-grid ${className}`}
        role="img"
        aria-label={`${alt} — technical tailoring blueprint`}
      >
        <svg viewBox="0 0 360 480" className="w-full h-full">
          <g stroke="#000000" strokeWidth="0.75" opacity="0.35">
            <line x1="62" y1="92" x2="298" y2="92" />
            <line x1="62" y1="86" x2="62" y2="98" />
            <line x1="298" y1="86" x2="298" y2="98" />
            <line x1="318" y1="110" x2="318" y2="395" />
            <line x1="312" y1="110" x2="324" y2="110" />
            <line x1="312" y1="395" x2="324" y2="395" />
          </g>
          <text x="180" y="82" textAnchor="middle" fill="#111111" fontSize="9" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.6">
            GRADED SHOULDER SLOPE · XS–3XL
          </text>
          <text
            x="332"
            y="255"
            textAnchor="middle"
            fill="#111111"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            letterSpacing="1.6"
            transform="rotate(90 332 255)"
          >
            BALANCED DRAPE LENGTH
          </text>
          <g transform="translate(0, 12)">
            <path
              d="M142 104 L180 124 L218 104 L274 128 L292 270 L254 276 L246 184 L242 374 L118 374 L114 184 L106 276 L68 270 L86 128 Z"
              fill="none"
              stroke="#000000"
              strokeWidth="1.5"
            />
            <line x1="180" y1="124" x2="180" y2="374" stroke="#000000" strokeWidth="1" strokeDasharray="4 4" />
            <rect x="198" y="168" width="28" height="30" fill="none" stroke="#000000" strokeWidth="1" />
            <circle cx="180" cy="168" r="2.5" fill="#000000" />
            <circle cx="180" cy="212" r="2.5" fill="#000000" />
            <circle cx="180" cy="256" r="2.5" fill="#000000" />
            <circle cx="180" cy="300" r="2.5" fill="#000000" />
          </g>
          <text x="28" y="450" fill="#525252" fontSize="9" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.4">
            CHOUDHARY &amp; SONS · PATTERN BLOCK SPEC
          </text>
        </svg>
      </div>
    );
  }

  // Primary Editorial Studio Garment Plate with Directional Softbox Drape Shading
  const garmentFill = `url(#drape-${uid})`;

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex items-center justify-center select-none ${bgClass} ${className}`}
      role="img"
      aria-label={alt}
    >
      <svg viewBox="0 0 360 480" className="w-full h-full">
        <defs>
          {/* Studio cyclorama softbox backdrop */}
          <radialGradient id={`spot-${uid}`} cx="44%" cy="28%" r="68%">
            <stop offset="0%" stopColor={darkBackdrop ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.96)'} />
            <stop offset="65%" stopColor={darkBackdrop ? 'rgba(255,255,255,0.03)' : 'rgba(244,244,242,0.5)'} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>

          {/* Dimensional directional studio lighting across fabric */}
          <linearGradient id={`drape-${uid}`} x1="12%" y1="8%" x2="88%" y2="92%">
            <stop offset="0%" stopColor={shadeFill} />
            <stop offset="42%" stopColor={colorHex} />
            <stop offset="100%" stopColor={lightFabric ? '#DCDCD7' : '#080809'} />
          </linearGradient>

          {/* Subtle garment drop shadow */}
          <filter id={`shadow-${uid}`} x="-12%" y="-8%" width="124%" height="122%">
            <feDropShadow
              dx="0"
              dy="12"
              stdDeviation="10"
              floodColor="#000000"
              floodOpacity={darkBackdrop ? '0.55' : '0.13'}
            />
          </filter>
        </defs>

        <rect width="360" height="480" fill={`url(#spot-${uid})`} />
        {/* Architectural studio cyclorama floor line */}
        <line
          x1="0"
          y1="432"
          x2="360"
          y2="432"
          stroke={darkBackdrop ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'}
          strokeWidth="1"
        />
        <ellipse
          cx="180"
          cy="436"
          rx="92"
          ry="11"
          fill={darkBackdrop ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.09)'}
        />

        <g filter={`url(#shadow-${uid})`}>
          {(vectorSilhouette === 'formal-blazer' || vectorSilhouette === 'executive-suit') && (
            <g transform="translate(0, 10)">
              {vectorSilhouette === 'executive-suit' && (
                <g>
                  <path
                    d="M126 300 L234 300 L238 418 L188 418 L180 342 L172 418 L122 418 Z"
                    fill={garmentFill}
                    stroke={strokeColor}
                    strokeWidth="1.2"
                  />
                  <line x1="150" y1="304" x2="148" y2="414" stroke={strokeColor} strokeWidth="0.9" opacity="0.6" />
                  <line x1="210" y1="304" x2="212" y2="414" stroke={strokeColor} strokeWidth="0.9" opacity="0.6" />
                </g>
              )}
              <polygon points="150,74 210,74 180,205" fill={innerShirtFill} />
              <polygon points="175,86 185,86 187,178 180,196 173,178" fill="#181818" opacity="0.9" />
              <path
                d="M144 74 L180 198 L216 74 L276 102 L298 292 L262 296 L248 168 L244 334 C216 340 192 338 182 326 L180 318 L178 326 C168 338 144 340 116 334 L112 168 L98 296 L62 292 L84 102 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              {/* Subtle tailoring princess darts */}
              <path d="M138 164 Q142 228 134 304" fill="none" stroke={strokeColor} strokeWidth="0.9" opacity="0.55" />
              <path d="M222 164 Q218 228 226 304" fill="none" stroke={strokeColor} strokeWidth="0.9" opacity="0.55" />
              {/* Tailored Notch Lapels */}
              <path
                d="M144 74 L124 128 L142 138 L134 150 L180 212"
                fill={shadeFill}
                stroke={strongLine}
                strokeWidth="1.2"
              />
              <path
                d="M216 74 L236 128 L218 138 L226 150 L180 212"
                fill={shadeFill}
                stroke={strongLine}
                strokeWidth="1.2"
              />
              <line x1="180" y1="212" x2="180" y2="322" stroke={strongLine} strokeWidth="1.1" />
              <circle cx="180" cy="236" r="4" fill={buttonFill} />
              <circle cx="180" cy="272" r="4" fill={buttonFill} />
              <line x1="200" y1="168" x2="230" y2="164" stroke={strongLine} strokeWidth="1.7" />
              <rect x="128" y="258" width="38" height="10" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              <rect x="194" y="258" width="38" height="10" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
            </g>
          )}

          {(vectorSilhouette === 'poplin-shirt' || vectorSilhouette === 'corporate-overshirt') && (
            <g transform="translate(0, 12)">
              <path
                d="M146 76 L180 94 L214 76 L274 106 L296 294 L262 298 L248 166 L244 362 C210 374 150 374 116 362 L112 166 L98 298 L64 294 L86 106 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              {/* Interior neckband & woven label */}
              <path d="M146 76 Q180 68 214 76 L180 94 Z" fill={shadeFill} opacity="0.7" />
              <rect x="172" y="79" width="16" height="5" fill="#111111" opacity="0.65" />
              {vectorSilhouette === 'poplin-shirt' ? (
                <g>
                  <path d="M146 76 L180 108 L150 116 L134 90 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
                  <path d="M214 76 L180 108 L210 116 L226 90 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
                </g>
              ) : (
                <path
                  d="M144 76 Q180 96 216 76 L216 94 Q180 112 144 94 Z"
                  fill={shadeFill}
                  stroke={strongLine}
                  strokeWidth="1.3"
                />
              )}
              <rect x="174" y="106" width="12" height="258" fill={shadeFill} opacity="0.45" />
              <line x1="174" y1="106" x2="174" y2="364" stroke={strokeColor} strokeWidth="0.9" />
              <line x1="186" y1="106" x2="186" y2="364" stroke={strokeColor} strokeWidth="0.9" />
              {[132, 174, 216, 258, 300, 340].map((cy) => (
                <circle key={cy} cx="180" cy={cy} r="2.8" fill={buttonFill} />
              ))}
              <path d="M198 156 L232 156 L232 194 L215 202 L198 194 Z" fill={shadeFill} opacity="0.6" stroke={strokeColor} strokeWidth="1.1" />
              <line x1="66" y1="274" x2="100" y2="278" stroke={strongLine} strokeWidth="1.2" />
              <line x1="260" y1="278" x2="294" y2="274" stroke={strongLine} strokeWidth="1.2" />
            </g>
          )}

          {(vectorSilhouette === 'industrial-coverall' || vectorSilhouette === 'technician-set') && (
            <g transform="translate(0, 6)">
              <path
                d="M146 60 L180 78 L214 60 L272 86 L292 222 L256 226 L244 146 L238 242 L248 416 L194 416 L180 302 L166 416 L112 416 L122 242 L116 146 L104 226 L68 222 L88 86 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <path d="M146 60 L180 92 L148 98 L136 74 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
              <path d="M214 60 L180 92 L212 98 L224 74 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
              <line x1="180" y1="92" x2="180" y2="286" stroke={strongLine} strokeWidth="1.5" />
              <rect x="120" y="232" width="120" height="16" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <rect x="130" y="132" width="36" height="40" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <line x1="130" y1="144" x2="166" y2="144" stroke={strongLine} strokeWidth="1.1" />
              <rect x="194" y="132" width="36" height="40" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <line x1="194" y1="144" x2="230" y2="144" stroke={strongLine} strokeWidth="1.1" />
              <rect x="118" y="306" width="36" height="44" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              <rect x="206" y="306" width="36" height="44" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              {vectorSilhouette === 'industrial-coverall' && (
                <g opacity="0.75">
                  <rect x="74" y="182" width="33" height="6" fill="#E5E5E5" />
                  <rect x="253" y="182" width="33" height="6" fill="#E5E5E5" />
                  <rect x="115" y="378" width="52" height="6" fill="#E5E5E5" />
                  <rect x="193" y="378" width="52" height="6" fill="#E5E5E5" />
                </g>
              )}
            </g>
          )}

          {(vectorSilhouette === 'chore-jacket' || vectorSilhouette === 'custom-softshell') && (
            <g transform="translate(0, 14)">
              <path
                d="M142 74 L180 92 L218 74 L278 104 L298 296 L260 300 L248 166 L246 350 L114 350 L112 166 L100 300 L62 296 L82 104 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {vectorSilhouette === 'custom-softshell' ? (
                <path d="M142 66 L218 66 L216 98 L144 98 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.4" />
              ) : (
                <g>
                  <path d="M142 74 L180 104 L144 114 L132 88 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
                  <path d="M218 74 L180 104 L216 114 L228 88 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
                </g>
              )}
              <line x1="180" y1="98" x2="180" y2="350" stroke={strongLine} strokeWidth="1.5" />
              {vectorSilhouette === 'chore-jacket' &&
                [130, 182, 234, 286, 330].map((cy) => <circle key={cy} cx="180" cy={cy} r="3.4" fill={buttonFill} />)}
              <rect x="128" y="150" width="38" height="44" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <rect x="194" y="150" width="38" height="44" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <rect x="124" y="264" width="44" height="58" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
              <rect x="192" y="264" width="44" height="58" fill={shadeFill} stroke={strokeColor} strokeWidth="1.1" />
            </g>
          )}

          {vectorSilhouette === 'chef-coat' && (
            <g transform="translate(0, 12)">
              <path
                d="M146 72 L214 72 L274 102 L292 276 L256 280 L246 164 L244 358 L116 358 L114 164 L104 280 L68 276 L86 102 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <rect x="146" y="64" width="68" height="22" rx="2" fill={shadeFill} stroke={strongLine} strokeWidth="1.3" />
              <path d="M150 86 L208 112 L208 358" fill="none" stroke={strongLine} strokeWidth="1.4" />
              {[134, 178, 222, 266].map((cy) => (
                <g key={cy}>
                  <circle cx="158" cy={cy} r="3.2" fill={buttonFill} />
                  <circle cx="196" cy={cy} r="3.2" fill={buttonFill} />
                </g>
              ))}
              <rect x="82" y="170" width="18" height="36" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
            </g>
          )}

          {vectorSilhouette === 'hospitality-vest' && (
            <g transform="translate(0, 16)">
              <path
                d="M148 70 L212 70 L264 100 L282 280 L248 282 L238 158 L234 328 L126 328 L122 158 L112 282 L78 280 L96 100 Z"
                fill="#F2F2EF"
                stroke="#C9C9C4"
                strokeWidth="1.2"
              />
              <path
                d="M140 80 L156 80 L180 176 L204 80 L220 80 L236 168 L232 332 L180 356 L128 332 L124 168 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.45"
                strokeLinejoin="round"
              />
              <line x1="180" y1="176" x2="180" y2="354" stroke={strongLine} strokeWidth="1.2" />
              {[196, 228, 260, 292, 322].map((cy) => (
                <circle key={cy} cx="180" cy={cy} r="3.2" fill={buttonFill} />
              ))}
              <line x1="138" y1="274" x2="168" y2="274" stroke={strongLine} strokeWidth="1.5" />
              <line x1="192" y1="274" x2="222" y2="274" stroke={strongLine} strokeWidth="1.5" />
            </g>
          )}

          {vectorSilhouette === 'medical-scrubs' && (
            <g transform="translate(0, 8)">
              <path
                d="M124 276 L236 276 L240 416 L192 416 L180 330 L168 416 L120 416 Z"
                fill={garmentFill}
                stroke={strokeColor}
                strokeWidth="1.2"
              />
              <path
                d="M144 74 L180 128 L216 74 L274 106 L288 188 L250 198 L242 152 L240 288 L120 288 L118 152 L110 198 L72 188 L86 106 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <path d="M144 74 L180 128 L216 74" fill="none" stroke={strongLine} strokeWidth="5" strokeLinejoin="miter" />
              <path d="M144 74 L180 128 L216 74" fill="none" stroke={shadeFill} strokeWidth="2.5" />
              <rect x="196" y="148" width="32" height="36" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              <rect x="130" y="222" width="40" height="46" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              <rect x="190" y="222" width="40" height="46" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
            </g>
          )}

          {vectorSilhouette === 'lab-coat' && (
            <g transform="translate(0, 8)">
              <path
                d="M144 68 L180 174 L216 68 L274 96 L294 282 L258 286 L246 164 L250 404 L110 404 L114 164 L102 286 L66 282 L86 96 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <path d="M144 68 L128 124 L144 134 L180 182" fill={shadeFill} stroke={strongLine} strokeWidth="1.1" />
              <path d="M216 68 L232 124 L216 134 L180 182" fill={shadeFill} stroke={strongLine} strokeWidth="1.1" />
              <line x1="180" y1="182" x2="180" y2="404" stroke={strongLine} strokeWidth="1.1" />
              {[204, 248, 292, 336].map((cy) => (
                <circle key={cy} cx="180" cy={cy} r="3" fill={buttonFill} />
              ))}
              <rect x="196" y="150" width="34" height="38" fill={shadeFill} opacity="0.65" stroke={strokeColor} strokeWidth="1" />
              <rect x="124" y="274" width="44" height="58" fill={shadeFill} opacity="0.65" stroke={strokeColor} strokeWidth="1" />
              <rect x="192" y="274" width="44" height="58" fill={shadeFill} opacity="0.65" stroke={strokeColor} strokeWidth="1" />
            </g>
          )}

          {(vectorSilhouette === 'custom-polo' || vectorSilhouette === 'utility-polo') && (
            <g transform="translate(0, 14)">
              <path
                d="M146 74 L180 96 L214 74 L274 106 L288 196 L250 206 L242 156 L240 358 L120 358 L118 156 L110 206 L72 196 L86 106 Z"
                fill={garmentFill}
                stroke={strongLine}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
              <path d="M146 74 L180 108 L148 118 L134 90 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
              <path d="M214 74 L180 108 L212 118 L226 90 Z" fill={shadeFill} stroke={strongLine} strokeWidth="1.2" />
              <rect x="174" y="106" width="12" height="62" fill={shadeFill} stroke={strokeColor} strokeWidth="1" />
              <circle cx="180" cy="126" r="2.8" fill={buttonFill} />
              <circle cx="180" cy="152" r="2.8" fill={buttonFill} />
              <rect x="200" y="148" width="24" height="12" fill="none" stroke={strongLine} strokeWidth="1.1" opacity="0.7" />
              <line x1="204" y1="154" x2="220" y2="154" stroke={strongLine} strokeWidth="1.1" opacity="0.7" />
              <line x1="74" y1="186" x2="112" y2="196" stroke={strongLine} strokeWidth="1.4" />
              <line x1="248" y1="196" x2="286" y2="186" stroke={strongLine} strokeWidth="1.4" />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
