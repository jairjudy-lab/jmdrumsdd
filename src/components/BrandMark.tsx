import React from 'react';

interface BrandMarkProps {
  logoDataUrl?: string;
  storeName: string;
  onClick?: () => void;
  size?: 'sm' | 'md';
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  logoDataUrl,
  storeName,
  onClick,
  size = 'md',
}) => {
  const heightClass = size === 'sm' ? 'h-8' : 'h-10';

  if (logoDataUrl) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A45C] rounded cursor-pointer"
        aria-label={storeName}
      >
        <img
          src={logoDataUrl}
          alt={storeName}
          referrerPolicy="no-referrer"
          className={`${heightClass} w-auto max-w-[180px] object-contain`}
        />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#F2F3F5] hover:text-[#C9A45C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      {storeName || 'JM DRUMS ABC'}
    </button>
  );
};
