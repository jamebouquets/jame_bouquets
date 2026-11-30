import WishlistButton from './WishlistButton';
import OptimizedProductImage from './OptimizedProductImage';
import { productImageAlt } from '../../shared/productSeo';
import { validParcel, chargeableGrams } from '../../shared/parcelShipping';
import { useEffect, useState } from 'react';
import { Star, ShoppingCart } from 'lucide-react';
import { apiShippingQuote, apiShippingServiceability, type ReviewSummary } from '../services/api';
import { RibbonBouquet } from '../types';
import { hasProductSizes, discountPercent, normalizeProductSizes, PRODUCT_SIZE_LABELS, type ProductSizeKey } from '../../shared/productSizes';

interface BouquetCardProps {
  key?: string;
  bouquet: RibbonBouquet;
  size?: ProductSizeKey;
  isOwner?: boolean;
  onSelect: (bouquet: RibbonBouquet) => void;
  onAddToCart: (bouquet: RibbonBouquet, source?:HTMLElement) => void;
  onQuickBuy: (bouquet: RibbonBouquet) => void;
  onUpdatePhoto?: (bouquetId: string, newImageUrl: string) => void;
  reviewSummary?: ReviewSummary;
  saved?:boolean;wishlistBusy?:boolean;onToggleWishlist?:()=>void;
}

export default function BouquetCard({
  bouquet,
  size,
  onSelect,
  onAddToCart,
  onQuickBuy,
  reviewSummary,saved=false,wishlistBusy=false,onToggleWishlist,
}: BouquetCardProps) {
  const sizedOptions = hasProductSizes(bouquet)
    ? normalizeProductSizes(bouquet).filter(option => option.available && (!size || option.size === size)) : [];
  const startingOption = sizedOptions.reduce<(typeof sizedOptions)[number] | undefined>(
    (lowest, option) => !lowest || option.price < lowest.price ? option : lowest, undefined);
  const startingPrice = startingOption?.price ?? bouquet.price;
  const originalPrice = startingOption?.originalPrice ?? (!startingOption?.name && startingPrice === bouquet.price ? bouquet.originalPrice : undefined);
  const discount = discountPercent(startingPrice, originalPrice);
  const [shipping, setShipping] = useState<{ shippingCharge: number; estimatedDeliveryDate: string | null; estimateStatus?: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    setShipping(null);
    let pin = '';
    try { pin = localStorage.getItem('jb_delivery_pin') || ''; } catch {}
    if (!/^[0-9]{6}$/.test(pin) || !validParcel(bouquet)) return;
    (async () => {
      try {
        const service = await apiShippingServiceability(pin);
        if (!service.serviceable || !service.prepaid) return;
        const quote = await apiShippingQuote(pin, chargeableGrams(bouquet as import('../../shared/parcelShipping').Parcel));
        if (!cancelled) setShipping(quote);
      } catch { /* No date or charge displayed without carrier confirmation. */ }
    })();
    return () => { cancelled = true; };
  }, [bouquet.id, bouquet.parcelWeightGrams,bouquet.parcelLengthCm,bouquet.parcelWidthCm,bouquet.parcelHeightCm]);
  return (
    <div data-flow-box="product.card" data-preview-product={bouquet.id} onClick={event => { if ((event.target as HTMLElement).closest("button, a")) return; onSelect(bouquet); }} className="jb-product-card jb-motion-card group bg-white border border-stone-200/60 hover:border-stone-300 transition-all duration-300 flex flex-col overflow-hidden relative cursor-pointer no-underline">
      {/* Labels sit above the image, never over the product photo. */}
      <div className="relative flex min-h-9 items-center justify-between gap-1 border-b border-stone-100 bg-white px-2 py-1 sm:px-3">
        {bouquet.featured && (
          <span className="jb-featured-badge rounded-full bg-rose-600 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-white sm:text-[10px]">Featured</span>
        )}
        {onToggleWishlist&&<WishlistButton compact saved={saved} disabled={wishlistBusy} label={bouquet.title} onToggle={onToggleWishlist}/>}
        {discount > 0 && (
          <span className="ml-auto flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-full bg-red-700 text-center text-[9px] font-extrabold leading-[1.05] text-white sm:h-9 sm:w-9 sm:text-[10px]">{discount}%<span className="text-[7px] uppercase sm:text-[8px]">off</span></span>
        )}
      </div>
      {/* Image container */}
      <div
        data-flow-box="product.card.image" className="jb-card-image relative aspect-square sm:aspect-[4/5] overflow-hidden bg-stone-100 cursor-pointer"
      >
        <OptimizedProductImage
          src={bouquet.imageUrl} widthHint={640} widths={[320,480,640,960]} sizes="(max-width: 639px) 48vw, (max-width: 1023px) 45vw, 25vw" decoding="async"
          alt={productImageAlt(bouquet, size ? startingOption?.name : undefined)}
          referrerPolicy="no-referrer"
          className="jb-card-photo w-full h-full object-cover transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-black/10 opacity-0 transition-opacity" />

        {(bouquet.inStock === false || bouquet.stockLeft === 0) && (
          <div className="absolute inset-0 flex items-center justify-center bg-stone-950/30 z-10 pointer-events-none">
            <span className="bg-white/95 px-3 py-2 text-xs font-medium text-stone-900">Currently unavailable</span>
          </div>
        )}

        {/* Ribbon Material pill */}
        <div className="hidden">
          <span className="px-2 py-0.5 text-[10px] font-medium bg-stone-900/75 backdrop-blur-xs text-stone-100 rounded-md">
            🎀 {bouquet.ribbonMaterial}
          </span>
        </div>

      </div>

      {typeof bouquet.stockLeft === 'number' && (
        <div role="status" className={`border-b px-2 py-1 text-[10px] font-bold sm:px-3 sm:text-xs ${bouquet.stockLeft < 3 ? 'border-red-700 bg-red-700 text-white' : 'border-stone-100 bg-stone-50 text-stone-700'}`}>
          {bouquet.stockLeft < 3 ? 'Limited stock · ' : 'Stock left: '}{bouquet.stockLeft}{bouquet.stockLeft < 3 ? ' left' : ''}
        </div>
      )}
      {/* Details container */}
      <div data-flow-box="product.card.body" className="p-2 sm:p-3 flex-1 flex flex-col justify-between gap-2">
        <div>
          {/* Ribbon Color tags */}
          <div className="hidden">
            {bouquet.ribbonColors.slice(0, 3).map((color, idx) => (
              <span
                key={idx}
                className="text-[10px] text-stone-600 bg-stone-100 px-2 py-0.5 rounded-full font-medium"
              >
                {color}
              </span>
            ))}
          </div>

          <h3 className="jb-card-title font-serif font-normal text-stone-900 text-sm leading-snug sm:text-xl hover:text-stone-600 transition-colors line-clamp-2 min-h-9 sm:min-h-0">
            <a href={`/products/${encodeURIComponent(bouquet.id)}${size ? `?size=${encodeURIComponent(size)}` : ''}`} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); onSelect(bouquet); }} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-700">{bouquet.title}</a>
          </h3>

          {size && <p className="mt-1 text-xs text-stone-600">{startingOption?.name || PRODUCT_SIZE_LABELS[size]}</p>}

          {reviewSummary && reviewSummary.count > 0 && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-stone-700"
              aria-label={`${reviewSummary.average} out of 5 stars from ${reviewSummary.count} verified reviews`}>
              <Star aria-hidden="true" className="h-3.5 w-3.5 text-[#AC7D55]" fill="currentColor" strokeWidth={1.5}/>
              <span className="font-medium">{reviewSummary.average.toFixed(1)}</span>
              <span className="text-stone-500">({reviewSummary.count})</span>
            </div>
          )}
          <p className="hidden">
            {bouquet.description}
          </p>
        </div>

        {/* Price & Action button */}
        <div data-flow-box="product.card.price-actions" className="pt-1.5 border-t border-stone-100 flex flex-col gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              {originalPrice && originalPrice > startingPrice && (
                <span className="text-[11px] sm:text-sm text-stone-500 line-through">
                  ₹{originalPrice.toLocaleString('en-IN')}
                </span>
              )}
              <span className="text-sm sm:text-lg font-medium text-stone-900">
                {sizedOptions.length > 1 ? 'From ' : ''}₹{startingPrice.toLocaleString('en-IN')}
              </span>
            </div>
            {shipping && <div className="mt-1.5">
              <p className="text-[11px] font-semibold text-stone-800">{shipping.estimatedDeliveryDate ? (shipping.estimateStatus==='store_estimate'?'Estimated delivery by ':'Delivery within ') + new Date(shipping.estimatedDeliveryDate + 'T12:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'long', timeZone: 'UTC' }) : 'Delivery date pending'}</p>
              <p className="mt-0.5 text-[10px] text-stone-600">Delivery Charge: <span className="line-through text-stone-400">₹{shipping.shippingCharge + 15}</span> <span className="font-semibold text-stone-900">₹{shipping.shippingCharge}</span></p>
            </div>}
          </div>
          <div className="flex w-full gap-1.5">
            <button type="button" disabled={bouquet.inStock === false || bouquet.stockLeft === 0}
              onClick={event => { event.preventDefault(); event.stopPropagation(); onQuickBuy(bouquet); }}
              className="jb-card-buy min-w-0 flex-1 rounded bg-stone-900 px-2 py-2 text-[11px] font-semibold text-white disabled:opacity-40 sm:text-xs">Buy Now</button>
            <button type="button" disabled={bouquet.inStock === false || bouquet.stockLeft === 0}
              aria-label={`Add ${bouquet.title} to cart`}
              onClick={event => { event.preventDefault(); event.stopPropagation(); onAddToCart(bouquet,event.currentTarget); }}
              className="flex h-9 w-10 shrink-0 items-center justify-center rounded border border-stone-900 text-stone-900 disabled:opacity-40">
              <ShoppingCart className="h-4 w-4"/>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
