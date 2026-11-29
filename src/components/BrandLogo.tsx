import React from 'react';
import { BrandIdentityConfig } from '../types';
import { normalizeBrandIdentityConfig } from '../config/brandIdentity';

interface BrandLogoProps {
  logoDataUrl?: string | null;
  brandIdentity?: BrandIdentityConfig;
  placement?: 'header' | 'drawer' | 'footer';
  monogramOnly?: boolean;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoDataUrl,
  brandIdentity,
  placement = 'header',
  monogramOnly = false,
  variant = 'dark',
  size = 'md',
  className = '',
}) => {
  const cfg = normalizeBrandIdentityConfig(brandIdentity);
  const monogramUrl = variant === 'light' ? cfg.monogramLightUrl : cfg.monogramDarkUrl;

  const placementWantsMonogram =
    monogramOnly ||
    (placement === 'header'
      ? cfg.showHeaderMonogram
      : placement === 'drawer'
        ? cfg.showDrawerMonogram
        : cfg.showFooterMonogram);

  const showMonogramWithCustom = Boolean(
    placementWantsMonogram && (!logoDataUrl || cfg.showMonogramWithCustomLogo)
  );

  // Header placement honors exact pixel controls from Brand Identity / Navigation Studio;
  // Footer & Drawer scale proportionally cleanly without clipping.
  const baseDesktopLogoH = cfg.desktopLogoHeightPx ?? 32;
  const baseMobileLogoH = cfg.mobileLogoHeightPx ?? 24;
  const baseDesktopMonoS = cfg.desktopMonogramSizePx ?? 28;
  const baseMobileMonoS = cfg.mobileMonogramSizePx ?? 22;
  const baseLogoGap = cfg.logoGapPx ?? 10;

  const desktopLogoH =
    placement === 'header'
      ? baseDesktopLogoH
      : size === 'lg'
        ? Math.min(44, baseDesktopLogoH + 8)
        : Math.max(24, baseDesktopLogoH);
  const mobileLogoH =
    placement === 'header' ? baseMobileLogoH : Math.max(20, baseMobileLogoH);

  const desktopMonoS =
    placement === 'header'
      ? baseDesktopMonoS
      : size === 'lg'
        ? Math.min(40, baseDesktopMonoS + 8)
        : Math.max(22, baseDesktopMonoS);
  const mobileMonoS =
    placement === 'header' ? baseMobileMonoS : Math.max(18, baseMobileMonoS);

  const cssVars = {
    '--cs-logo-h-desktop': `${desktopLogoH}px`,
    '--cs-logo-h-mobile': `${mobileLogoH}px`,
    '--cs-mono-s-desktop': `${desktopMonoS}px`,
    '--cs-mono-s-mobile': `${mobileMonoS}px`,
    gap: `${baseLogoGap}px`,
  } as React.CSSProperties;

  const textSize =
    size === 'sm'
      ? 'text-[10px] tracking-[0.11em] min-[375px]:text-[11px] min-[375px]:tracking-[0.13em] sm:text-[13px] sm:tracking-[0.22em]'
      : size === 'lg'
        ? 'text-[15px] tracking-[0.18em] sm:text-[20px] sm:tracking-[0.3em]'
        : 'text-[10.5px] tracking-[0.12em] min-[375px]:text-[12px] min-[375px]:tracking-[0.15em] sm:text-[15.5px] sm:tracking-[0.26em]';

  if (monogramOnly) {
    return (
      <span style={cssVars} className={`inline-flex items-center shrink-0 ${className}`}>
        <img
          src={monogramUrl}
          alt="CHOUDHARY & SONS CS Monogram"
          referrerPolicy="no-referrer"
          className="cs-brand-monogram-img shrink-0"
        />
      </span>
    );
  }

  const showWordmarkText = placement !== 'header' || cfg.showHeaderBrandName;

  if (logoDataUrl) {
    return (
      <span
        aria-label="CHOUDHARY & SONS"
        style={cssVars}
        className={`inline-flex items-center min-w-0 max-w-full shrink-0 ${className}`}
      >
        {showMonogramWithCustom && (
          <img
            src={monogramUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="cs-brand-monogram-img shrink-0"
          />
        )}
        <img
          src={logoDataUrl}
          alt="CHOUDHARY & SONS"
          referrerPolicy="no-referrer"
          className={`cs-brand-logo-img shrink-0 ${
            variant === 'light' ? 'brightness-0 invert' : ''
          }`}
        />
      </span>
    );
  }

  return (
    <span
      aria-label="CHOUDHARY & SONS"
      style={cssVars}
      className={`inline-flex items-center font-display font-semibold uppercase whitespace-nowrap select-none leading-none min-w-0 ${textSize} ${
        variant === 'light' ? 'text-white' : 'text-black'
      } ${className}`}
    >
      {placementWantsMonogram && (
        <img
          src={monogramUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="cs-brand-monogram-img shrink-0"
        />
      )}
      {showWordmarkText && <span className="truncate">CHOUDHARY &amp; SONS</span>}
    </span>
  );
};
