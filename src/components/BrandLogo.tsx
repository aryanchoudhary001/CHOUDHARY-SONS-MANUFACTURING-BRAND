import React from 'react';

interface BrandLogoProps {
  logoDataUrl?: string | null;
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoDataUrl,
  variant = 'dark',
  size = 'md',
  className = '',
}) => {
  const imgHeight =
    size === 'sm' ? 'h-6 sm:h-7' : size === 'lg' ? 'h-8 sm:h-10' : 'h-6 sm:h-8';
  const textSize =
    size === 'sm'
      ? 'text-[11px] tracking-[0.14em] sm:text-[14px] sm:tracking-[0.26em]'
      : size === 'lg'
        ? 'text-[16px] tracking-[0.2em] sm:text-[21px] sm:tracking-[0.32em]'
        : 'text-[10.5px] tracking-[0.12em] min-[375px]:text-[12px] min-[375px]:tracking-[0.16em] sm:text-[16px] sm:tracking-[0.28em]';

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
      className={`inline-flex items-center font-display font-semibold uppercase whitespace-nowrap select-none leading-none ${textSize} ${
        variant === 'light' ? 'text-white' : 'text-black'
      } ${className}`}
    >
      CHOUDHARY &amp; SONS
    </span>
  );
};
