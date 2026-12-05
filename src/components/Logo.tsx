import OptimizedProductImage from './OptimizedProductImage';
import { useState } from 'react';
import CustomerCopy from './CustomerCopy';
interface LogoProps {
  editableBrand?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  logoUrl?: string;
  fallbackLogoUrl?: string;
  brandName?: string;
}

export default function Logo({ size = 'md', showSubtitle = true, logoUrl, fallbackLogoUrl, brandName = 'Jame Bouquets', editableBrand = false }: LogoProps) {
  const [loadedUrls, setLoadedUrls] = useState<string[]>([]);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const imageUrl = [logoUrl?.trim(), fallbackLogoUrl].find((url): url is string => !!url && !failedUrls.includes(url));
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  };

  const titleSizes = {
    sm: 'text-lg',
    md: 'text-xl md:text-2xl',
    lg: 'text-2xl md:text-3xl',
  };

  return (
    <div className="flex items-center gap-2.5 group cursor-pointer select-none">
      {imageUrl ? (
        <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-white/20 bg-rose-50 text-xs text-rose-800 ${size === "lg" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-10 w-10"}`}>
          {!loadedUrls.includes(imageUrl) && <span className="col-start-1 row-start-1" aria-hidden="true">JM</span>}
          <OptimizedProductImage key={imageUrl} src={imageUrl} widthHint={160} alt="" decoding="async" onError={() => setFailedUrls(prev => prev.includes(imageUrl) ? prev : [...prev, imageUrl])} onLoad={() => setLoadedUrls(previous => previous.includes(imageUrl) ? previous : [...previous, imageUrl])} className={`col-start-1 row-start-1 h-full w-full object-contain ${loadedUrls.includes(imageUrl) ? "" : "opacity-0"}`} />
        </span>
      ) : (
      // Default handcrafted emblem when no custom image is configured.

      <div className={`relative flex items-center justify-center rounded-full bg-rose-50 border border-rose-200/80 text-rose-600 shadow-sm transition-transform duration-300 group-hover:scale-105 ${iconSizes[size]}`}>
        <svg
          viewBox="0 0 40 40"
          className="w-full h-full p-1.5"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Stylized Ribbon loops forming a rosette flower */}
          <path
            d="M20 12C20 8 16 6 13 8C10 10 11 15 20 20C29 15 30 10 27 8C24 6 20 8 20 12Z"
            fill="currentColor"
            fillOpacity="0.85"
          />
          <path
            d="M12 20C8 20 6 24 8 27C10 30 15 29 20 20C15 11 10 10 8 13C6 16 8 20 12 20Z"
            fill="currentColor"
            fillOpacity="0.75"
          />
          <path
            d="M28 20C32 20 34 24 32 27C30 30 25 29 20 20C25 11 30 10 32 13C34 16 32 20 28 20Z"
            fill="currentColor"
            fillOpacity="0.75"
          />
          <path
            d="M20 28C20 32 16 34 13 32C10 30 11 25 20 20C29 25 30 30 27 32C24 34 20 32 20 28Z"
            fill="currentColor"
            fillOpacity="0.85"
          />
          {/* Pearlescent center pin */}
          <circle cx="20" cy="20" r="3.2" fill="#FDFBF7" stroke="#E11D48" strokeWidth="1.5" />
          {/* Flowing Ribbon tails */}
          <path
            d="M18 25C17 29 14 34 11 36M22 25C23 29 26 34 29 36"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      )}

      <div>
        <div className="flex items-center gap-1.5">
          <span className={`font-serif font-medium tracking-tight text-stone-900 leading-none ${titleSizes[size]}`}>
            {editableBrand?<CustomerCopy id="nav.brandName" fallback={brandName}/>:brandName}
          </span>
          <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-rose-400" />
        </div>
        {showSubtitle && (
          <p className="text-[10px] tracking-wider uppercase font-medium text-stone-500 mt-0.5">
            {editableBrand?<CustomerCopy id="nav.slogan" fallback="Handmade Gifts"/>:'Handmade Gifts'}
          </p>
        )}
      </div>
    </div>
  );
}
