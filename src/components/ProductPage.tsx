import { canOrderForPin } from '../../shared/checkoutFields';
import { deliveryPinFor, rememberDeliveryPin } from '../deliveryPin';
import { isProductAvailable, stockStatus } from '../../shared/stockRules';
import WishlistButton from './WishlistButton';
import OptimizedProductImage from './OptimizedProductImage';
import { productImageAlt } from '../../shared/productSeo';
import type { DeliveryMode } from '../../shared/deliveryModes';
import CustomerCopy from './CustomerCopy';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronRight, Flower2, Minus, Plus, Share2, ShoppingBag, Star } from 'lucide-react';
import type { RibbonBouquet } from '../types';
import type { ProductSizeKey } from '../../shared/productSizes';
import { PRODUCT_SIZE_KEYS, PRODUCT_SIZE_LABELS, hasProductSizes, discountPercent, normalizeProductSizes, productSizeFor, productPhotosFor } from '../../shared/productSizes';
import ProductReviews from './ProductReviews';
import { apiCartShippingQuote, apiShippingLocation, type CartCourierQuote } from '../services/api';
import type { ReviewSummary } from '../services/api';

interface Props {
  key?: string;
  product: RibbonBouquet;
  initialSize?: ProductSizeKey;
  products: RibbonBouquet[];
  reviewSummaries: Record<string, ReviewSummary>;
  recentlyViewed: string[];
  activeUserEmail?: string;
  accountId?: string;
  savedPin?: string;
  accountReady?: boolean;
  checkoutOpen?: boolean;
  onSelectProduct: (productId: string) => void;
  onBackToShop: (category?: string) => void;
  onAddToCart: (product: RibbonBouquet, quantity: number, size?: ProductSizeKey, source?:HTMLElement) => void;
  onBuyNow: (product: RibbonBouquet, quantity: number, size?: ProductSizeKey, deliveryMode?: DeliveryMode) => void;
  onSignIn: () => void;
  onReviewSubmitted: () => void;
  showRecommendations?: boolean;
  freeDeliveryThreshold?: number;
  saved?:boolean;wishlistBusy?:boolean;onToggleWishlist?:()=>void;
}
export default function ProductPage({
  product, initialSize, products, reviewSummaries, recentlyViewed, activeUserEmail, accountId, savedPin, accountReady=true, checkoutOpen=false,
  onSelectProduct, onBackToShop, onAddToCart, onBuyNow, onSignIn, onReviewSubmitted, showRecommendations = true, freeDeliveryThreshold = 0, saved=false,wishlistBusy=false,onToggleWishlist,
}: Props) {
  const options = useMemo(() => normalizeProductSizes(product), [product]);
  const isBouquet = hasProductSizes(product);
  const defaultSize = options.find(x => x.size === initialSize && x.available)?.size
    ?? options.find(x => x.size === 'M' && x.available)?.size
    ?? options.find(x => x.available)?.size ?? 'M';
  const [selectedSize, setSelectedSize] = useState<ProductSizeKey>(defaultSize);
  const chosen = productSizeFor(product, selectedSize);
  const parcel = chosen?.parcel ?? product;
  const [quantity, setQuantity] = useState(1);
  const [notice, setNotice] = useState('');
  const [showFullImage, setShowFullImage] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [swipeDirection,setSwipeDirection]=useState(0);
  const [dragX,setDragX]=useState(0);
  const touchStart = useRef<{x:number;y:number}|null>(null);
  const suppressClick = useRef(false);
  const [deliveryPin, setDeliveryPin] = useState('');
  useEffect(()=>{
    if (accountReady && !checkoutOpen) setDeliveryPin(deliveryPinFor(accountId,savedPin));
  },[accountReady,accountId,savedPin,checkoutOpen]);
  const [destination,setDestination]=useState<{pin:string;name:string}|null>(null);
  useEffect(()=>{
    let cancelled=false;
    setDestination(null);
    if(!/^[1-9][0-9]{5}$/.test(deliveryPin))return;
    const timer=window.setTimeout(async()=>{
      try{const r=await apiShippingLocation(deliveryPin);if(!cancelled&&r.pincode===deliveryPin&&r.location)setDestination({pin:deliveryPin,name:r.location});}catch{}
    },300);
    return()=>{cancelled=true;window.clearTimeout(timer);};
  },[deliveryPin]);
  const [quoteRevision,retryQuote]=useState(0);
  const [checkedQuote,setCheckedQuote]=useState('');
  const quoteKey=JSON.stringify([deliveryPin,product.id,selectedSize,quantity,parcel.parcelWeightGrams,parcel.parcelLengthCm,parcel.parcelWidthCm,parcel.parcelHeightCm,quoteRevision]);
  const [courierMessage, setCourierMessage] = useState('');
  const [courierBusy, setCourierBusy] = useState(false);
  const [deliveryOptions,setDeliveryOptions]=useState<CartCourierQuote[]>([]);
  const [deliveryMode,setDeliveryMode]=useState<DeliveryMode>('standard');
  useEffect(() => {
    let cancelled = false;
    setCheckedQuote('');
    setCourierMessage('');
    setDeliveryOptions([]);
    setCourierBusy(false);
    if (!/^[1-9][0-9]{5}$/.test(deliveryPin)) {
      if(deliveryPin) setCourierMessage('Enter a valid six-digit PIN code.');
      return;
    }
    setCourierBusy(true);
    const timer=window.setTimeout(async () => {
      try {
        const quote=await apiCartShippingQuote(deliveryPin,[{productId:product.id,quantity,selectedSize:isBouquet?selectedSize:undefined}]);
        if (!Array.isArray(quote.options)||!quote.options.length) throw new Error('Delivery methods are temporarily unavailable. Please try again.');
        if(!cancelled){setCheckedQuote(quoteKey);setDeliveryOptions(quote.options);setDeliveryMode(current=>quote.options.some(o=>o.deliveryMode===current)?current:quote.options[0].deliveryMode);}
      } catch(error:any){if(!cancelled)setCourierMessage(error?.message||'Courier estimate unavailable.');}
      finally{if(!cancelled)setCourierBusy(false);}
    },300);
    return ()=>{cancelled=true;window.clearTimeout(timer);};
  },[deliveryPin,product.id,parcel.parcelWeightGrams,parcel.parcelLengthCm,parcel.parcelWidthCm,parcel.parcelHeightCm,quantity,isBouquet,selectedSize,quoteKey]);


  useEffect(() => {
    setSelectedSize(defaultSize);
    setQuantity(1);
    setNotice('');
    setShowFullImage(false);
    setPhotoIndex(0);
  }, [product.id, defaultSize, initialSize]);
  const chosenPrice = isBouquet ? chosen?.price : product.price;
  const originalPrice = isBouquet
    ? chosen?.originalPrice ?? (chosen?.price === product.price && !chosen?.name ? product.originalPrice : undefined)
    : product.originalPrice;
  const discount = discountPercent(chosenPrice ?? 0, originalPrice);
  const photos = productPhotosFor(product,chosen?.size);
  const photo = photos[photoIndex] ?? photos[0];
  const maxQuantity = isProductAvailable(product) ? Math.min(20, product.stockLeft ?? 0) : 0;
  const inStock = isProductAvailable(product);
  const canBuy = inStock && (!isBouquet || Boolean(chosen));
  const rating = reviewSummaries[product.id];
  const recommendations = useMemo(() => {
    const viewed = recentlyViewed.filter(id => id !== product.id);
    const preferredCategories = viewed
      .map(id => products.find(item => item.id === id)?.category)
      .filter(Boolean);
    const scores = (item: RibbonBouquet) =>
      (item.category === product.category ? 12 : 0)
      + preferredCategories.filter(category => category === item.category).length * 5
      + (viewed.includes(item.id) ? 3 : 0)
      + (item.featured ? 1 : 0);
    return products
      .filter(item => item.id !== product.id && isProductAvailable(item))
      .sort((a, b) => scores(b) - scores(a) || a.title.localeCompare(b.title))
      .slice(0, 4);
  }, [product, products, recentlyViewed]);

  const canOrder = canBuy && canOrderForPin(deliveryPin,checkedQuote,quoteKey);
  const add = (immediate: boolean, source?:HTMLElement) => {
    if (!canBuy || (immediate && !canOrder)) return;
    const size = isBouquet ? selectedSize : undefined;
    const requestedQuantity = Math.min(quantity, maxQuantity);
    if (immediate) onBuyNow(product, requestedQuantity, size, deliveryOptions.some(o=>o.deliveryMode===deliveryMode)?deliveryMode:undefined);
    else {
      onAddToCart(product, requestedQuantity, size,source);
      setNotice(`${requestedQuantity} ${requestedQuantity === 1 ? 'piece' : 'pieces'} added to your bag.`);
    }
  };

  const shareProduct = async () => {
    const url = window.location.origin + `/products/${encodeURIComponent(product.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.title, text: `Take a look at ${product.title} from Jame Bouquets.`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNotice('Product link copied.');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(url);
        setNotice('Product link copied.');
      } catch {
        setNotice('Could not share this link. Copy it from your browser address bar.');
      }
    }
  };

  return (
    <main data-flow-box="product.page" id="product-page" className="jb-product-enter flex-1 bg-[#FAF8F5] text-stone-900">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-8 lg:px-12">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
          <a href="/" className="hover:text-stone-900"><CustomerCopy id={"product.0"} fallback={"Home"}/></a>
          <ChevronRight className="h-3.5 w-3.5"/>
          <a href="/all-products" onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); onBackToShop(); }} className="hover:text-stone-900">All products</a>
          <ChevronRight className="h-3.5 w-3.5"/>
          <span className="max-w-48 truncate text-stone-800 sm:max-w-none">{product.title}</span>
        </nav>
        <div data-flow-box="product.detail-grid" className="mt-8 grid items-start gap-6 pb-14 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-8">
          <div className="lg:sticky lg:top-24">
            <div className="grid gap-3 lg:grid-cols-[68px_minmax(0,1fr)]">
              {photos.length > 1 && <div className="order-2 flex gap-2 overflow-x-auto lg:order-1 lg:max-h-[650px] lg:flex-col lg:overflow-y-auto" aria-label="Product photos">
                {photos.map((url, index) => <button key={index} type="button" aria-label={`View photo ${index + 1}`}
                  aria-pressed={photoIndex === index} onClick={() => { setSwipeDirection(index>=photoIndex?1:-1);setPhotoIndex(index); setShowFullImage(false); }}
                  className={`shrink-0 border-2 ${photoIndex === index ? 'border-stone-900' : 'border-transparent'}`}>
                  <OptimizedProductImage src={url} widthHint={160} loading="lazy" decoding="async" alt="" className="h-14 w-14 object-cover lg:h-[76px] lg:w-[60px]"/>
                </button>)}
              </div>}
              <div className="relative order-1 min-w-0 lg:order-2">
                <button type="button" style={{touchAction:"pan-y pinch-zoom"}} onTouchStart={e => { suppressClick.current=false; const t=e.touches[0]; touchStart.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null; }} onTouchMove={e=>{const start=touchStart.current;if(!start||photos.length<2||e.touches.length!==1)return;const t=e.touches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>Math.abs(dy)*1.4)setDragX(Math.max(-65,Math.min(65,dx*.35)));}} onTouchCancel={()=>{touchStart.current=null;setDragX(0);}} onTouchEnd={e=>{const start=touchStart.current; touchStart.current=null;setDragX(0); if(!start||photos.length<2||!e.changedTouches.length)return; const t=e.changedTouches[0]; const dx=t.clientX-start.x; const dy=t.clientY-start.y; if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){suppressClick.current=true;setSwipeDirection(dx<0?1:-1);setPhotoIndex(i=>(i+(dx<0?1:photos.length-1))%photos.length);}}} onClick={() => { if(suppressClick.current){suppressClick.current=false;return;} setShowFullImage(v => !v); }}
                  data-flow-box="product.gallery" className="jb-product-gallery relative flex w-full items-center justify-center overflow-hidden border border-stone-200 bg-[#EEEAE5]"
                  aria-label={showFullImage ? 'Fit product photo' : 'Enlarge product photo'}>
                  {photo ? <OptimizedProductImage key={photo} data-swipe={swipeDirection||undefined} style={{'--jb-drag-x':dragX+'px'} as import('react').CSSProperties} src={photo} widthHint={showFullImage ? 1600 : 960} widths={showFullImage ? [800,1200,1600] : [480,800,1200]} sizes={showFullImage ? '100vw' : '(max-width: 1023px) 94vw, 46vw'} fetchPriority="high" decoding="async" alt={productImageAlt(product, isBouquet ? chosen?.name : undefined, photoIndex)}
                    className={`jb-swipe-photo w-full object-contain ${showFullImage ? 'max-h-[80vh]' : 'jb-product-photo aspect-[4/5] max-h-[650px]'}`}/>
                    : <div className="flex aspect-[4/5] w-full items-center justify-center font-serif text-xl text-stone-400"><CustomerCopy id={"productExtra.0"} fallback={"Photograph unavailable"}/></div>}
                  <span className="absolute bottom-4 right-4 border border-stone-200 bg-white/90 px-3 py-2 text-[11px] text-stone-800">
                    {showFullImage ? 'Fit image' : 'View larger'}
                  </span>
                </button>
                {onToggleWishlist && <div className="absolute right-3 top-3 z-10">
                  <WishlistButton saved={saved} disabled={wishlistBusy} label={product.title} onToggle={onToggleWishlist} compact/>
                </div>}
                <button type="button" onClick={shareProduct} aria-label="Share product" title="Share product or copy link"
                  className="absolute right-14 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-800 shadow-sm transition hover:bg-stone-50">
                  <Share2 className="h-4 w-4" aria-hidden="true"/>
                </button>
                <span className={`absolute bottom-3 left-3 z-10 rounded-full px-3 py-1.5 text-[11px] font-medium shadow-sm ${inStock ? 'bg-white/95 text-emerald-800' : 'bg-white/95 text-rose-800'}`}>
                  {stockStatus(product)}
                </span>
              </div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="hidden sm:flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.15em] text-stone-500">
              <span>{product.category.replace(/pipecleaner/gi, "Pipe Cleaner")}</span>
              {product.featured && <span className="border-l border-stone-300 pl-2"><CustomerCopy id={"productExtra.1"} fallback={"Featured"}/></span>}
            </div>
            <h1 className="mt-0 sm:mt-4 font-serif text-[clamp(1.65rem,4vw,3.2rem)] font-normal leading-tight tracking-tight">{product.title}</h1>
            {rating?.count > 0 && <div className="mt-2 flex items-center gap-1.5 text-[11px] text-stone-600">
              <span className="font-medium text-stone-900">{rating.average.toFixed(1)}</span>
              <span className="inline-flex items-center gap-0.5 text-[#AC7D55]" aria-label={`${rating.average.toFixed(1)} out of 5`}>
                {Array.from({length:5},(_,i)=><Flower2 key={i} className="h-3.5 w-3.5" fill={i < Math.round(rating.average) ? 'currentColor' : 'none'} strokeWidth={1.5}/>)}
              </span>
              <span aria-hidden="true" className="mx-1 text-stone-300">|</span>
              <a href="#product-reviews" className="hover:underline underline-offset-2">{rating.count} {rating.count===1?'review':'reviews'}</a>
            </div>}
            <div className="relative mt-3 border-b border-stone-200 pb-3 pr-12 sm:pr-0"><button type="button" aria-label="Add to cart" disabled={!canBuy} onClick={e=>add(false,e.currentTarget)} className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-lg border border-stone-300 sm:hidden disabled:opacity-40"><ShoppingBag size={18}/></button>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                {discount > 0 && <span className="text-2xl font-normal text-rose-700">-{discount}%</span>}
                <span className="text-3xl font-medium tracking-tight text-stone-900">
                  {chosenPrice ? `₹${chosenPrice.toLocaleString('en-IN')}` : 'Select a size'}
                </span>
              </div>
              {originalPrice && originalPrice > (chosenPrice ?? 0) && chosenPrice && (
                <p className="mt-1 text-xs text-stone-500">M.R.P.: <span className="line-through">₹{originalPrice.toLocaleString('en-IN')}</span></p>
              )}
              <p className="mt-1 text-sm text-stone-700">Inclusive of all taxes</p>
            </div>
            <section className="mt-4 border border-stone-200 p-3" aria-label="Check courier delivery">
              <div className="grid items-start gap-3 sm:grid-cols-[minmax(128px,0.58fr)_minmax(0,1fr)]">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-800" htmlFor="product-delivery-pin"><CustomerCopy id={"product.1"} fallback={"Check delivery PIN code"}/></label>
                  <input id="product-delivery-pin" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" value={deliveryPin}
                    onChange={event => {
                      const pin=event.target.value.replace(/[^0-9]/g, '').slice(0,6);
                      setDeliveryPin(pin);
                      rememberDeliveryPin(accountId,pin);
                    }}
                    placeholder="Enter six-digit PIN" className="mt-1.5 h-10 w-full border border-stone-300 px-2.5 text-sm" />
                </div>
                <div className="min-w-0">
                  {courierBusy ? <p role="status" className="pt-1 text-xs text-stone-500">Checking delivery options…</p> : deliveryOptions.length ? <>
                    <fieldset className="space-y-1.5">
                      <legend className="mb-1 text-[11px] font-semibold">Choose delivery method</legend>
                      {deliveryOptions.map(o=><label key={o.deliveryMode} className={`grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border px-2.5 py-2 ${deliveryMode===o.deliveryMode?'border-current':'border-stone-300'}`}>
                        <input type="radio" name="product-delivery-mode" className="m-0" checked={deliveryMode===o.deliveryMode} onChange={()=>setDeliveryMode(o.deliveryMode)}/>
                        <span className="min-w-0">
                          <span className="block text-[11px] font-medium">{o.deliveryMode==='local'?'Local delivery':o.deliveryMode==='express'?'Express':'Delivery'}</span>
                          <span className="block text-xs font-semibold">{o.estimatedDeliveryDate?'Within '+new Date(o.estimatedDeliveryDate+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}):'Delivery date pending'}</span>
                          <span className="block truncate text-[10px] text-stone-500">{destination?.pin===deliveryPin&&destination.name?`Delivering to ${destination.name}, ${deliveryPin}`:`Delivering to ${deliveryPin}`}</span>
                        </span>
                        <span className="whitespace-nowrap text-xs font-normal text-stone-800">{o.customerDeliveryFee===0?'Free':`₹${o.customerDeliveryFee}`}</span>
                      </label>)}
                    </fieldset>
                  </> : <p role="status" className="pt-1 text-[11px] text-stone-600">{courierMessage||'Enter PIN to check delivery methods and charges.'} {courierMessage && /^[1-9]\d{5}$/.test(deliveryPin) && <button type="button" className="underline" onClick={()=>retryQuote(n=>n+1)}>Retry</button>}</p>}
                </div>
              </div>
              {freeDeliveryThreshold > 0 && <p className="mt-1.5 text-[10px] text-stone-500">Free delivery on ₹{freeDeliveryThreshold.toLocaleString('en-IN')} or more</p>}
              <p className="mt-1.5 text-[10px] text-stone-500">Packed size: {parcel.parcelLengthCm || '—'} × {parcel.parcelWidthCm || '—'} × {parcel.parcelHeightCm || '—'} cm · {parcel.parcelWeightGrams || '—'} g</p>
            </section>
            <p className="mt-6 text-sm leading-7 text-stone-700">{product.description}</p>

            {isBouquet && (
              <section className="mt-4 sm:mt-8" aria-label="Bouquet size selection">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-stone-900"><CustomerCopy id={"product.2"} fallback={"Choose your size"}/></h2>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {PRODUCT_SIZE_KEYS.map(key => {
                    const option = options.find(x => x.size === key && x.available);
                    const chosenKey = selectedSize === key && Boolean(option);
                    return <button key={key} type="button" disabled={!option || !inStock}
                      onClick={() => { setSelectedSize(key); setPhotoIndex(0); setShowFullImage(false); }}
                      aria-pressed={chosenKey}
                      className={`min-h-[54px] rounded-md border p-1.5 sm:min-h-[74px] sm:p-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-stone-800 ${chosenKey ? 'border-stone-900 bg-stone-900 text-white' : option ? 'border-stone-300 bg-white text-stone-900 hover:border-stone-900' : 'border-stone-200 bg-stone-100 text-stone-400 cursor-not-allowed'}`}>
                      <span className="block text-xs font-semibold">{option?.name || PRODUCT_SIZE_LABELS[key]}</span>
                      <span className="mt-1 block text-[10px] sm:text-[11px]">{option ? `${option.flowerCount} ${option.flowerCount === 1 ? 'flower' : 'flowers'}` : 'Not available'}</span>
                      {option && <span className="mt-1 block text-xs font-medium">₹{option.price.toLocaleString('en-IN')}</span>}
                    </button>;
                  })}
                </div>
              </section>
            )}
            {!isBouquet && <p className="mt-6 text-xs text-stone-600">Includes {product.flowerCount} handmade {product.flowerCount === 1 ? 'piece' : 'pieces'}.</p>}

            <div className="mt-5 flex items-center justify-between gap-4 border-y border-stone-200 py-3">
              <span className="text-sm font-medium"><CustomerCopy id={"product.3"} fallback={"Quantity"}/></span>
              <div className="flex items-center border border-stone-300 bg-white">
                <button type="button" disabled={quantity <= 1} onClick={() => setQuantity(v => Math.max(1, v - 1))}
                  aria-label="Decrease quantity" className="p-2 disabled:opacity-30"><Minus className="h-4 w-4"/></button>
                <span className="w-9 text-center text-sm font-semibold" aria-live="polite">{Math.min(quantity, Math.max(1, maxQuantity))}</span>
                <button type="button" disabled={quantity >= maxQuantity} onClick={() => setQuantity(v => Math.min(maxQuantity, v + 1))}
                  aria-label="Increase quantity" className="p-2 disabled:opacity-30"><Plus className="h-4 w-4"/></button>
              </div>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => add(true)} disabled={!canOrder}
                className="flex min-h-13 items-center justify-center gap-2 bg-stone-900 px-6 py-4 text-xs font-semibold uppercase tracking-[0.13em] text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:bg-stone-300">
                {!canBuy ? 'Unavailable' : !canOrder ? (courierBusy?'Checking delivery…':'Check delivery PIN') : 'Order this piece'} <ArrowRight className="h-4 w-4"/>
              </button>
              <button type="button" onClick={e => add(false,e.currentTarget)} disabled={!canBuy}
                className="flex min-h-13 items-center justify-center gap-2 border border-stone-900 px-6 py-4 text-xs font-semibold uppercase tracking-[0.13em] hover:bg-stone-100 disabled:opacity-40">
                <ShoppingBag className="h-4 w-4"/> Add to bag
              </button>
            </div>
            {notice && <p role="status" className="mt-3 text-sm text-stone-700">{notice}</p>}

            <div className="mt-9 space-y-4 border-t border-stone-200 pt-6">
              <h2 className="font-serif text-xl"><CustomerCopy id={"product.5"} fallback={"About this piece"}/></h2>
              {product.ribbonColors?.length > 0 && (
                <p className="text-sm leading-6 text-stone-600"><strong className="font-medium text-stone-900"><CustomerCopy id={"productExtra.6"} fallback={"Colour options:"}/></strong> {product.ribbonColors.join(', ')}</p>
              )}
              {product.whatsInside?.length ? (
                <div>
                  <p className="text-sm font-medium text-stone-900"><CustomerCopy id={"product.6"} fallback={"What's included"}/></p>
                  <ul className="mt-3 space-y-2 text-sm text-stone-600">
                    {product.whatsInside.map((line, i) => (
                      <li key={i} className="flex items-start gap-2"><Check className="mt-1 h-3.5 w-3.5 shrink-0"/>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            <div id="product-reviews" className="scroll-mt-24">
              <ProductReviews productId={product.id} activeUserEmail={activeUserEmail}
                onSignIn={onSignIn} onReviewSubmitted={onReviewSubmitted}/>
            </div>
          </div>
        </div>

        {showRecommendations && recommendations.length > 0 && (
          <section className="border-t border-stone-200 py-12 sm:py-16" aria-label="Suggested products">
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-500"><CustomerCopy id={"product.7"} fallback={"Discover more"}/></p>
            <h2 className="mt-2 font-serif text-3xl font-normal sm:text-4xl"><CustomerCopy id={"product.8"} fallback={"You may also like"}/></h2>
            <p className="mt-2 text-sm text-stone-600">
              {recentlyViewed.some(id => id !== product.id)
                ? 'Selected from similar designs and categories you have explored on this device.'
                : 'More pieces from our handmade collection.'}
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-5">
              {recommendations.map(item => {
                const variants = hasProductSizes(item) ? normalizeProductSizes(item).filter(v => v.available) : [];
                const minimum = variants.length ? Math.min(...variants.map(v => v.price)) : item.price;
                const summary = reviewSummaries[item.id];
                return <a key={item.id} href={`/products/${encodeURIComponent(item.id)}`} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return; event.preventDefault(); onSelectProduct(item.id); }}
                  className="group overflow-hidden border border-stone-200 bg-white text-left transition hover:border-stone-400">
                  <div className="aspect-[4/5] overflow-hidden bg-stone-100">
                    {item.imageUrl && <OptimizedProductImage src={item.imageUrl} widthHint={480} widths={[320,480,640]} sizes="(max-width: 639px) 48vw, 25vw" decoding="async" alt={productImageAlt(item)} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"/>}
                  </div>
                  <div className="p-3 sm:p-4">
                    <p className="text-[10px] text-stone-500">{item.category.replace(/pipecleaner/gi, "Pipe Cleaner")}</p>
                    <h3 className="mt-1 line-clamp-2 min-h-10 font-serif text-sm sm:text-lg">{item.title}</h3>
                    <p className="mt-2 text-sm font-semibold">From ₹{minimum.toLocaleString('en-IN')}</p>
                    {summary?.count > 0 && <p className="mt-1 flex items-center gap-1 text-xs text-stone-600"><Star className="h-3.5 w-3.5 text-[#AC7D55]" fill="currentColor"/> {summary.average.toFixed(1)} ({summary.count})</p>}
                  </div>
                </a>;
              })}
            </div>
          </section>
        )}
        <div className="border-t border-stone-200 pb-14 pt-7">
          <button type="button" onClick={() => onBackToShop(product.category)} className="inline-flex items-center gap-2 text-xs font-medium text-stone-700 underline underline-offset-4">
            <ArrowLeft className="h-4 w-4"/> Back to the collection
          </button>
          <a href="/blog" className="ml-5 inline-block text-xs text-stone-700 underline underline-offset-4">Gift ideas and bouquet care</a>
        </div>
      </div>
    </main>
  );
}
