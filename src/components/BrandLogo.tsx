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
  const imgHeight = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8';
  const textSize =
    size === 'sm'
      ? 'text-[15px] tracking-[0.22em]'
      : size === 'lg'
        ? 'text-[22px] tracking-[0.26em]'
        : 'text-[17px] tracking-[0.24em]';

  if (logoDataUrl) {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        <img
          src={logoDataUrl}
          alt="Choudhary & Sons"
          referrerPolicy="no-referrer"
          className={`${imgHeight} w-auto max-w-[190px] object-contain ${
            variant === 'light' ? 'brightness-0 invert' : ''
          }`}
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-display font-semibold uppercase whitespace-nowrap shrink-0 select-none ${textSize} ${
        variant === 'light' ? 'text-white' : 'text-black'
      } ${className}`}
    >
      CHOUDHARY &amp; SONS
    </span>
  );
};
