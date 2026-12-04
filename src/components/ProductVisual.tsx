import React, { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#181B20] via-[#121418] to-[#0B0C0E] flex flex-col items-center justify-center p-4 text-center select-none">
        <Disc3 className="w-9 h-9 text-[#C9A45C]/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs text-[#8D95A5] font-medium line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
