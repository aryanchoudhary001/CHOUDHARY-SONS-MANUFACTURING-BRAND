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

  const showMonogram =
    monogramOnly ||
    (placement === 'header'
      ? cfg.showHeaderMonogram
      : placement === 'drawer'
        ? cfg.showDrawerMonogram
        : cfg.showFooterMonogram);

  const imgHeight =
    size === 'sm' ? 'h-6 sm:h-7' : size === 'lg' ? 'h-8 sm:h-10' : 'h-6 sm:h-8';
  const monogramDim =
    size === 'sm'
      ? 'w-5 h-5 sm:w-6 sm:h-6'
      : size === 'lg'
        ? 'w-8 h-8 sm:w-10 sm:h-10'
        : 'w-6 h-6 sm:w-7 sm:h-7';
  const textSize =
    size === 'sm'
      ? 'text-[10px] tracking-[0.12em] min-[375px]:text-[11px] min-[375px]:tracking-[0.14em] sm:text-[13.5px] sm:tracking-[0.24em]'
      : size === 'lg'
        ? 'text-[16px] tracking-[0.2em] sm:text-[21px] sm:tracking-[0.32em]'
        : 'text-[10.5px] tracking-[0.12em] min-[375px]:text-[12px] min-[375px]:tracking-[0.16em] sm:text-[16px] sm:tracking-[0.28em]';

  if (monogramOnly) {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        <img
          src={monogramUrl}
          alt="CHOUDHARY & SONS CS Monogram"
          referrerPolicy="no-referrer"
          className={`${monogramDim} object-contain shrink-0`}
        />
      </span>
    );
  }

  if (logoDataUrl) {
    return (
      <span className={`inline-flex items-center min-w-0 max-w-full ${className}`}>
        <img
          src={logoDataUrl}
          alt="CHOUDHARY & SONS"
          referrerPolicy="no-referrer"
          className={`${imgHeight} w-auto max-w-[125px] min-[375px]:max-w-[155px] sm:max-w-[190px] object-contain ${
            variant === 'light' ? 'brightness-0 invert' : ''
          }`}
        />
      </span>
    );
  }

  return (
    <span
      aria-label="CHOUDHARY & SONS"
      className={`inline-flex items-center gap-2 sm:gap-2.5 font-display font-semibold uppercase whitespace-nowrap select-none leading-none ${textSize} ${
        variant === 'light' ? 'text-white' : 'text-black'
      } ${className}`}
    >
      {showMonogram && (
        <img
          src={monogramUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`${monogramDim} object-contain shrink-0`}
        />
      )}
      <span>CHOUDHARY &amp; SONS</span>
    </span>
  );
};
