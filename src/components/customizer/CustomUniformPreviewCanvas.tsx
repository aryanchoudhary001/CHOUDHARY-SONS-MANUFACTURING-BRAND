import React from 'react';
import { Eye, Layers, RotateCcw } from 'lucide-react';
import {
  CustomBrandingPlacementItem,
  CustomDesignColorSelection,
  CustomGarmentOption,
  CustomPlacementZone,
  CustomPlacementZoneId,
  GarmentSilhouette,
} from '../../types';

interface CustomUniformPreviewCanvasProps {
  garment: CustomGarmentOption;
  colors: CustomDesignColorSelection;
  logoUrl?: string;
  placements: CustomBrandingPlacementItem[];
  placementZones: CustomPlacementZone[];
  approvedFonts: { id: string; label: string; cssFamily: string }[];
  view: 'front' | 'back';
  onViewChange: (view: 'front' | 'back') => void;
  activePlacementId?: string | null;
  onSelectPlacement?: (id: string) => void;
  fabricName?: string;
  fabricGsm?: string;
}

function getStrokeTone(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return '#1A1A1A';
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.25 ? '#6B7280' : '#18181B';
}

function getSecondaryStroke(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return 'rgba(0,0,0,0.22)';
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.25 ? 'rgba(255,255,255,0.24)' : 'rgba(0,0,0,0.22)';
}

function resolveSilhouetteFamily(s: GarmentSilhouette):
  | 'polo'
  | 'shirt'
  | 'blazer'
  | 'suit'
  | 'coverall'
  | 'technician'
  | 'scrubs'
  | 'lab-coat'
  | 'chef-coat'
  | 'vest'
  | 'jacket' {
  switch (s) {
    case 'polo-tshirt':
    case 'hospitality-polo':
    case 'tshirt':
      return 'polo';
    case 'formal-shirt':
    case 'corporate-shirt':
    case 'security-uniform':
    case 'school-uniform':
      return 'shirt';
    case 'corporate-blazer':
    case 'suit':
      return 'blazer';
    case 'executive-suit':
      return 'suit';
    case 'industrial-coverall':
    case 'work-coverall':
    case 'coverall':
      return 'coverall';
    case 'technician-set':
    case 'workwear-trousers':
    case 'utility-cargo':
    case 'high-vis-workwear':
      return 'technician';
    case 'medical-scrubs':
    case 'hospital-scrubs':
    case 'scrubs':
      return 'scrubs';
    case 'lab-coat':
      return 'lab-coat';
    case 'chef-coat':
      return 'chef-coat';
    case 'hospitality-vest':
    case 'safety-vest':
      return 'vest';
    case 'chore-jacket':
    case 'custom-softshell':
    case 'security-jacket':
    default:
      return 'jacket';
  }
}

export const CustomUniformPreviewCanvas: React.FC<CustomUniformPreviewCanvasProps> = ({
  garment,
  colors,
  logoUrl,
  placements,
  placementZones,
  approvedFonts,
  view,
  onViewChange,
  activePlacementId,
  onSelectPlacement,
  fabricName,
  fabricGsm,
}) => {
  const family = resolveSilhouetteFamily(garment.silhouette);
  const activeMockupUrl = view === 'front' ? garment.frontMockupUrl : garment.backMockupUrl;

  const primary = colors.primary.hex || '#1B2838';
  const secondary = colors.secondary.hex || primary;
  const collar = colors.collar.hex || primary;
  const sleeves = colors.sleeves.hex || primary;
  const pocket = colors.pocket.hex || secondary;
  const trim = colors.trim.hex || '#F5F5F3';
  const trouser = colors.trouser.hex || '#141414';

  const outline = getStrokeTone(primary);
  const seam = getSecondaryStroke(primary);
  const sleeveSeam = getSecondaryStroke(sleeves);
  const trouserSeam = getSecondaryStroke(trouser);

  const visiblePlacements = placements.filter((item) => {
    const zoneDef = placementZones.find((z) => z.id === item.zone);
    return (zoneDef?.view || 'front') === view;
  });

  const renderVectorGarment = () => {
    const isBack = view === 'back';

    if (family === 'polo') {
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {/* Sleeves */}
          <path d="M96 92 L36 148 L72 192 L110 152 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M264 92 L324 148 L288 192 L250 152 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M38 148 L72 190 L66 196 L32 154 Z" fill={trim} stroke={outline} strokeWidth="1.4" />
          <path d="M322 148 L288 190 L294 196 L328 154 Z" fill={trim} stroke={outline} strokeWidth="1.4" />
          {/* Main Torso */}
          <path
            d="M110 88 L250 88 L264 92 L250 162 L248 372 L112 372 L110 162 L96 92 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Side contrast panel */}
          <path d="M112 162 L126 162 L126 372 L112 372 Z" fill={secondary} stroke={seam} strokeWidth="1.2" />
          <path d="M234 162 L248 162 L248 372 L234 372 Z" fill={secondary} stroke={seam} strokeWidth="1.2" />
          {/* Collar */}
          {isBack ? (
            <path d="M140 88 C156 66 204 66 220 88 L210 104 L150 104 Z" fill={collar} stroke={outline} strokeWidth="2" />
          ) : (
            <>
              <path d="M142 88 L180 124 L218 88 L206 72 L154 72 Z" fill={collar} stroke={outline} strokeWidth="2" strokeLinejoin="round" />
              <rect x="172" y="114" width="16" height="58" fill={secondary} stroke={trim} strokeWidth="1.4" />
              <circle cx="180" cy="130" r="2.6" fill={trim} />
              <circle cx="180" cy="148" r="2.6" fill={trim} />
              {/* Chest pocket option */}
              <path d="M204 168 L236 168 L236 202 L220 212 L204 202 Z" fill={pocket} stroke={trim} strokeWidth="1.3" opacity="0.95" />
            </>
          )}
          {/* Shoulder yoke line on back */}
          {isBack && (
            <line x1="108" y1="126" x2="252" y2="126" stroke={seam} strokeWidth="1.4" strokeDasharray="4 3" />
          )}
          {/* Hem trim */}
          <line x1="112" y1="360" x2="248" y2="360" stroke={trim} strokeWidth="2" />
        </svg>
      );
    }

    if (family === 'shirt') {
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {/* Long sleeves */}
          <path d="M100 90 L38 258 L66 270 L114 156 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M260 90 L322 258 L294 270 L246 156 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Cuffs */}
          <path d="M38 256 L66 268 L58 290 L30 278 Z" fill={collar} stroke={trim} strokeWidth="1.6" />
          <path d="M322 256 L294 268 L302 290 L330 278 Z" fill={collar} stroke={trim} strokeWidth="1.6" />
          {/* Torso */}
          <path
            d="M112 84 L248 84 L260 90 L248 166 L252 374 Q180 392 108 374 L112 166 L100 90 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {isBack ? (
            <>
              <path d="M140 84 C156 64 204 64 220 84 L212 104 L148 104 Z" fill={collar} stroke={outline} strokeWidth="2" />
              <path d="M104 128 L256 128" stroke={trim} strokeWidth="1.6" />
              <line x1="180" y1="128" x2="180" y2="215" stroke={seam} strokeWidth="1.4" />
            </>
          ) : (
            <>
              <path d="M144 82 L180 120 L216 82 L206 68 L154 68 Z" fill={collar} stroke={outline} strokeWidth="2" />
              {/* Center Placket */}
              <rect x="173" y="114" width="14" height="258" fill={secondary} stroke={seam} strokeWidth="1.2" />
              {[136, 174, 212, 250, 288, 326].map((y) => (
                <circle key={y} cx="180" cy={y} r="2.6" fill={trim} />
              ))}
              {/* Pocket */}
              <path d="M204 166 L236 166 L236 202 L220 212 L204 202 Z" fill={pocket} stroke={trim} strokeWidth="1.4" />
              <line x1="204" y1="176" x2="236" y2="176" stroke={trim} strokeWidth="1.2" />
            </>
          )}
        </svg>
      );
    }

    if (family === 'blazer' || family === 'suit') {
      const showTrousers = family === 'suit';
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {showTrousers && (
            <g>
              <path
                d="M116 266 L244 266 L252 418 L200 418 L180 318 L160 418 L108 418 Z"
                fill={trouser}
                stroke={outline}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <line x1="138" y1="292" x2="134" y2="412" stroke={trouserSeam} strokeWidth="1.2" />
              <line x1="222" y1="292" x2="226" y2="412" stroke={trouserSeam} strokeWidth="1.2" />
            </g>
          )}
          {/* Sleeves */}
          <path d="M98 74 L38 240 L68 250 L114 142 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M262 74 L322 240 L292 250 L246 142 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Blazer Body */}
          <path
            d={`M112 70 L248 70 L262 74 L248 152 L254 ${showTrousers ? 286 : 362} L106 ${showTrousers ? 286 : 362} L112 152 L98 74 Z`}
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {isBack ? (
            <>
              <path d="M142 70 C158 54 202 54 218 70 L208 88 L152 88 Z" fill={collar} stroke={outline} strokeWidth="2" />
              <line x1="180" y1="88" x2="180" y2={showTrousers ? 284 : 360} stroke={seam} strokeWidth="1.5" />
              <line x1="180" y1={showTrousers ? 240 : 300} x2="180" y2={showTrousers ? 286 : 362} stroke={trim} strokeWidth="2" />
            </>
          ) : (
            <>
              {/* Inner Shirt V */}
              <polygon points="154,72 206,72 180,190" fill={secondary} stroke={seam} strokeWidth="1.4" />
              {/* Notched Lapels */}
              <polygon points="152,70 132,126 154,140 180,192 162,72" fill={collar} stroke={outline} strokeWidth="1.8" />
              <polygon points="208,70 228,126 206,140 180,192 198,72" fill={collar} stroke={outline} strokeWidth="1.8" />
              {/* Buttons */}
              <circle cx="180" cy="204" r="3.4" fill={trim} />
              <circle cx="180" cy="240" r="3.4" fill={trim} />
              {/* Welt Chest Pocket */}
              <rect x="206" y="144" width="32" height="7" fill={trim} stroke={outline} strokeWidth="1" />
              {/* Lower Flap Pockets */}
              <rect x="120" y={showTrousers ? 228 : 262} width="38" height="9" fill={pocket} stroke={trim} strokeWidth="1.2" />
              <rect x="202" y={showTrousers ? 228 : 262} width="38" height="9" fill={pocket} stroke={trim} strokeWidth="1.2" />
            </>
          )}
        </svg>
      );
    }

    if (family === 'coverall') {
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {/* Sleeves */}
          <path d="M100 66 L42 202 L68 212 L114 128 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M260 66 L318 202 L292 212 L246 128 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Reflective sleeve bands */}
          <path d="M52 178 L78 188 L74 198 L48 188 Z" fill={trim} />
          <path d="M308 178 L282 188 L286 198 L312 188 Z" fill={trim} />
          {/* One-piece Coverall */}
          <path
            d="M114 62 L246 62 L260 66 L246 136 L252 246 L256 418 L200 418 L180 296 L160 418 L104 418 L108 246 L114 136 L100 66 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Upper Yoke / Contrast */}
          <path d="M114 62 L246 62 L254 114 L106 114 Z" fill={secondary} stroke={seam} strokeWidth="1.4" />
          {/* Collar */}
          <path d="M144 62 L180 94 L216 62 L206 50 L154 50 Z" fill={collar} stroke={outline} strokeWidth="2" />
          {/* Waistband & reflective leg bands */}
          <rect x="108" y="218" width="144" height="16" fill={secondary} stroke={trim} strokeWidth="1.5" />
          <rect x="106" y="346" width="56" height="10" fill={trim} />
          <rect x="198" y="346" width="56" height="10" fill={trim} />
          {!isBack ? (
            <>
              <line x1="180" y1="94" x2="180" y2="278" stroke={trim} strokeWidth="2.2" />
              <rect x="122" y="132" width="38" height="42" fill={pocket} stroke={trim} strokeWidth="1.3" />
              <rect x="200" y="132" width="38" height="42" fill={pocket} stroke={trim} strokeWidth="1.3" />
            </>
          ) : (
            <line x1="108" y1="114" x2="252" y2="114" stroke={trim} strokeWidth="1.8" />
          )}
        </svg>
      );
    }

    if (family === 'technician' || family === 'scrubs') {
      const isScrubs = family === 'scrubs';
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {/* Trousers */}
          <path
            d="M116 242 L244 242 L252 418 L198 418 L180 306 L162 418 L108 418 Z"
            fill={trouser}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="116" y="242" width="128" height="14" fill={secondary} stroke={trouserSeam} strokeWidth="1.2" />
          {/* Sleeves */}
          <path d="M98 78 L42 138 L72 178 L112 136 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M262 78 L318 138 L288 178 L248 136 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Top Tunic / Utility Shirt */}
          <path
            d="M112 72 L248 72 L262 78 L248 144 L250 264 L110 264 L112 144 L98 78 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {isScrubs ? (
            <>
              <path
                d={isBack ? 'M146 72 Q180 92 214 72' : 'M146 72 L180 122 L214 72'}
                fill="none"
                stroke={trim}
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              {!isBack && (
                <>
                  <rect x="202" y="138" width="34" height="38" fill={pocket} stroke={trim} strokeWidth="1.2" />
                  <rect x="122" y="196" width="38" height="44" fill={pocket} stroke={trim} strokeWidth="1.2" />
                  <rect x="200" y="196" width="38" height="44" fill={pocket} stroke={trim} strokeWidth="1.2" />
                </>
              )}
            </>
          ) : (
            <>
              <path d="M144 72 L180 108 L216 72 L206 60 L154 60 Z" fill={collar} stroke={outline} strokeWidth="2" />
              <path d="M112 72 L248 72 L252 114 L108 114 Z" fill={secondary} stroke={seam} strokeWidth="1.2" />
              {!isBack && (
                <>
                  <line x1="180" y1="108" x2="180" y2="262" stroke={trim} strokeWidth="2" />
                  <rect x="124" y="134" width="36" height="40" fill={pocket} stroke={trim} strokeWidth="1.3" />
                  <rect x="200" y="134" width="36" height="40" fill={pocket} stroke={trim} strokeWidth="1.3" />
                </>
              )}
            </>
          )}
        </svg>
      );
    }

    if (family === 'lab-coat' || family === 'chef-coat') {
      const isChef = family === 'chef-coat';
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          {/* Long Sleeves */}
          <path d="M98 76 L38 242 L68 252 L114 146 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M262 76 L322 242 L292 252 L246 146 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M38 242 L68 252 L64 268 L34 258 Z" fill={trim} stroke={outline} strokeWidth="1.2" />
          <path d="M322 242 L292 252 L296 268 L326 258 Z" fill={trim} stroke={outline} strokeWidth="1.2" />
          {/* Coat Body */}
          <path
            d={`M112 70 L248 70 L262 76 L248 152 L256 ${isChef ? 344 : 408} L104 ${isChef ? 344 : 408} L112 152 L98 76 Z`}
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {isBack ? (
            <>
              <path d="M142 70 C158 54 202 54 218 70 L210 86 L150 86 Z" fill={collar} stroke={outline} strokeWidth="2" />
              <rect x="128" y="218" width="104" height="14" fill={secondary} stroke={trim} strokeWidth="1.2" />
              <line x1="180" y1="232" x2="180" y2={isChef ? 344 : 408} stroke={seam} strokeWidth="1.5" />
            </>
          ) : isChef ? (
            <>
              {/* Mandarin Collar */}
              <rect x="148" y="56" width="64" height="22" rx="3" fill={collar} stroke={outline} strokeWidth="2" />
              {/* Double-breasted front overlap */}
              <path d="M150 78 L210 78 L210 344 L150 344 Z" fill={secondary} stroke={trim} strokeWidth="1.6" />
              {[112, 152, 192, 232, 272].map((y) => (
                <React.Fragment key={y}>
                  <circle cx="164" cy={y} r="3.4" fill={trim} stroke={outline} strokeWidth="0.9" />
                  <circle cx="196" cy={y} r="3.4" fill={trim} stroke={outline} strokeWidth="0.9" />
                </React.Fragment>
              ))}
            </>
          ) : (
            <>
              {/* Lab Coat Lapels */}
              <polygon points="150,70 132,126 154,136 180,178 164,72" fill={collar} stroke={outline} strokeWidth="1.8" />
              <polygon points="210,70 228,126 206,136 180,178 196,72" fill={collar} stroke={outline} strokeWidth="1.8" />
              <line x1="180" y1="178" x2="180" y2="406" stroke={seam} strokeWidth="1.6" />
              {[196, 240, 284, 328].map((y) => (
                <circle key={y} cx="180" cy={y} r="3" fill={trim} stroke={outline} strokeWidth="0.8" />
              ))}
              <rect x="204" y="146" width="32" height="36" fill={pocket} stroke={trim} strokeWidth="1.2" />
              <rect x="120" y="254" width="44" height="52" fill={pocket} stroke={trim} strokeWidth="1.2" />
              <rect x="196" y="254" width="44" height="52" fill={pocket} stroke={trim} strokeWidth="1.2" />
            </>
          )}
        </svg>
      );
    }

    if (family === 'vest') {
      return (
        <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
          <path
            d="M128 74 L152 74 L180 144 L208 74 L232 74 L244 150 L244 352 L198 352 L180 326 L162 352 L116 352 L116 150 Z"
            fill={primary}
            stroke={outline}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {!isBack ? (
            <>
              <line x1="180" y1="144" x2="180" y2="326" stroke={trim} strokeWidth="1.8" />
              {[168, 206, 244, 282].map((y) => (
                <circle key={y} cx="180" cy={y} r="3.2" fill={trim} />
              ))}
              <rect x="130" y="246" width="30" height="7" fill={trim} />
              <rect x="200" y="246" width="30" height="7" fill={trim} />
            </>
          ) : (
            <rect x="138" y="240" width="84" height="12" fill={trim} opacity="0.8" />
          )}
        </svg>
      );
    }

    // Utility / Softshell Jacket default
    return (
      <svg viewBox="0 0 360 440" className="w-full h-full" aria-label={`${garment.name} ${view} preview`}>
        <path d="M98 78 L36 244 L68 254 L114 148 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M262 78 L324 244 L292 254 L246 148 Z" fill={sleeves} stroke={outline} strokeWidth="2.2" strokeLinejoin="round" />
        <path
          d="M112 72 L248 72 L262 78 L248 152 L252 362 L108 362 L112 152 L98 78 Z"
          fill={primary}
          stroke={outline}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M112 72 L248 72 L254 128 L106 128 Z" fill={secondary} stroke={sleeveSeam} strokeWidth="1.4" />
        <rect x="148" y="54" width="64" height="24" rx="2" fill={collar} stroke={outline} strokeWidth="2" />
        {!isBack ? (
          <>
            <line x1="180" y1="78" x2="180" y2="360" stroke={trim} strokeWidth="2.5" />
            <rect x="122" y="142" width="38" height="44" fill={pocket} stroke={trim} strokeWidth="1.3" />
            <rect x="200" y="142" width="38" height="44" fill={pocket} stroke={trim} strokeWidth="1.3" />
            <rect x="108" y="346" width="144" height="16" fill={secondary} stroke={trim} strokeWidth="1.3" />
          </>
        ) : (
          <line x1="108" y1="128" x2="252" y2="128" stroke={trim} strokeWidth="2" />
        )}
      </svg>
    );
  };

  return (
    <div className="border border-[#E5E5E5] bg-white">
      {/* Studio Top Bar */}
      <div className="px-4 py-3 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500">
            Interactive Spec Preview
          </p>
          <p className="text-sm font-medium text-black">
            {garment.name}
          </p>
        </div>

        <div className="inline-flex border border-[#DCDCDC] bg-white">
          <button
            type="button"
            onClick={() => onViewChange('front')}
            className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.14em] transition-colors cursor-pointer ${
              view === 'front' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
            }`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => onViewChange('back')}
            className={`px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.14em] transition-colors cursor-pointer border-l border-[#DCDCDC] ${
              view === 'back' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'
            }`}
          >
            Back
          </button>
        </div>
      </div>

      {/* Main Garment Viewport */}
      <div className="relative aspect-[4/4.4] w-full bg-gradient-to-b from-[#F7F7F6] to-[#ECECE9] overflow-hidden flex items-center justify-center p-4 sm:p-6">
        {/* Subtle Architectural Grid Lines */}
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(0,0,0,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.035) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Base Garment Layer */}
        <div className="relative w-full h-full max-w-[360px] max-h-[420px] flex items-center justify-center">
          {activeMockupUrl ? (
            <img
              src={activeMockupUrl}
              alt={`${garment.name} ${view} studio mockup`}
              className="w-full h-full object-contain drop-shadow-sm select-none"
            />
          ) : (
            renderVectorGarment()
          )}

          {/* Dynamic Proportional Branding Placements */}
          {visiblePlacements.map((placement) => {
            const zone = placementZones.find((z) => z.id === placement.zone);
            if (!zone) return null;
            const isActive = activePlacementId === placement.id;
            const widthScale = placement.sizePreset.toLowerCase().includes('full back')
              ? 36
              : placement.sizePreset.toLowerCase().includes('statement')
                ? 19
                : placement.sizePreset.toLowerCase().includes('compact')
                  ? 11
                  : zone.defaultWidthPercent || 14;

            const fontObj = approvedFonts.find((f) => f.id === placement.fontId);
            const fontFamily = fontObj?.cssFamily || "'Outfit', sans-serif";
            const alignClass =
              placement.alignment === 'left'
                ? 'text-left'
                : placement.alignment === 'right'
                  ? 'text-right'
                  : 'text-center';

            return (
              <button
                key={placement.id}
                type="button"
                onClick={() => onSelectPlacement?.(placement.id)}
                title={`${zone.label} — ${placement.methodName}`}
                style={{
                  left: `${zone.xPercent}%`,
                  top: `${zone.yPercent}%`,
                  width: `${widthScale}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute z-10 p-0.5 transition-all cursor-pointer group ${
                  isActive
                    ? 'ring-2 ring-black ring-offset-1 bg-white/30'
                    : 'hover:ring-1 hover:ring-black/60'
                }`}
              >
                {placement.type === 'logo' && logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${zone.label} brand logo`}
                    className="w-full h-auto max-h-14 object-contain mx-auto pointer-events-none drop-shadow-sm"
                  />
                ) : placement.type === 'text' && placement.textContent ? (
                  <span
                    className={`block w-full break-words leading-tight pointer-events-none ${alignClass}`}
                    style={{
                      fontFamily,
                      fontSize: `${Math.max(9, Math.min(18, Math.round((placement.fontSizePx || 14) * 0.72)))}px`,
                      color: placement.textColorHex || '#FFFFFF',
                      lineHeight:
                        placement.lineSpacing === 'tight'
                          ? 1.05
                          : placement.lineSpacing === 'relaxed'
                            ? 1.45
                            : 1.25,
                      textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                    }}
                  >
                    {placement.textContent}
                  </span>
                ) : (
                  <span className="block px-1.5 py-0.5 bg-black/75 text-white text-[9px] font-mono uppercase tracking-[0.08em]">
                    {placement.type === 'logo' ? 'Logo Slot' : 'Text'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Spec Badge Overlay Bottom Left */}
        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-[#E5E5E5] px-2.5 py-1.5 flex items-center gap-2.5 max-w-[88%]">
          <span
            className="w-3.5 h-3.5 border border-black/25 shrink-0"
            style={{ backgroundColor: primary }}
            title={`Primary: ${colors.primary.name}`}
          />
          <span className="text-[10px] font-mono text-black truncate">
            {colors.primary.name}
            {fabricName ? ` · ${fabricName}` : ''}
            {fabricGsm ? ` (${fabricGsm})` : ''}
          </span>
        </div>

        {/* Quick View Flip Trigger Bottom Right */}
        <button
          type="button"
          onClick={() => onViewChange(view === 'front' ? 'back' : 'front')}
          className="absolute bottom-3 right-3 px-2.5 py-1.5 bg-white/95 border border-[#DCDCDC] hover:border-black text-[10px] font-mono uppercase tracking-[0.12em] text-black inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{view === 'front' ? 'View Back' : 'View Front'}</span>
        </button>
      </div>

      {/* Swatch Strip & Disclaimer */}
      <div className="px-4 py-3 border-t border-[#E5E5E5] bg-white space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-neutral-500 font-mono uppercase text-[10px]">
              <Layers className="w-3 h-3" /> Zones:
            </span>
            {garment.supportedColorZones.slice(0, 5).map((zone) => (
              <span
                key={zone}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FAFAFA] border border-[#EAEAEA] text-[10px] font-mono text-neutral-700"
              >
                <span
                  className="w-2.5 h-2.5 border border-black/20"
                  style={{ backgroundColor: colors[zone]?.hex || primary }}
                />
                <span className="capitalize">{zone}</span>
              </span>
            ))}
          </div>
          <span className="text-[10px] font-mono text-neutral-500 inline-flex items-center gap-1">
            <Eye className="w-3 h-3" />
            {visiblePlacements.length} on {view}
          </span>
        </div>

        <p className="text-[11px] text-neutral-500 leading-snug">
          Indicative visual preview — physical fabric swatches, Pantone/thread cards, and stitch-proof placement are confirmed before production.
        </p>
      </div>
    </div>
  );
};
