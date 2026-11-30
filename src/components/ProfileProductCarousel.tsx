import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,ShoppingCart} from 'lucide-react';
import {hasProductSizes,normalizeProductSizes,PRODUCT_SIZE_LABELS,discountPercent,type ProductSizeKey} from '../../shared/productSizes';
import type {RibbonBouquet} from '../types';
import OptimizedProductImage from './OptimizedProductImage';
import WishlistButton from './WishlistButton';
import {apiProductOffers,type ProductOffer} from '../services/api';
export type ProfileCartAction=(product:RibbonBouquet,quantity:number,size?:ProductSizeKey,source?:HTMLElement)=>void;
function CompactCard({product,saved,onToggle,onAdd,offers}:{product:RibbonBouquet;saved:boolean;onToggle:()=>void;onAdd:ProfileCartAction;offers:ProductOffer[]}){
 const options=hasProductSizes(product)?normalizeProductSizes(product).filter(o=>o.available):[];
 const [selected,setSelected]=useState<ProductSizeKey|undefined>(undefined);
 const variant=options.find(o=>o.size===selected)||options[0];
 const price=variant?.price??product.price,old=variant?.originalPrice??(!variant?product.originalPrice:undefined);
 const discount=discountPercent(price,old),available=product.inStock&&product.stockLeft!==0&&(!hasProductSizes(product)||!!variant);
 const url='/products/'+encodeURIComponent(product.id)+(variant?'?size='+variant.size:'');
 return <article className="relative flex w-[var(--jp-card-width,168px)] shrink-0 snap-start flex-col rounded-lg border border-[var(--jp-line)] bg-[var(--jp-surface)] p-2">
 <a href={url} className="relative block overflow-hidden rounded-md bg-[var(--jp-metric-a)] aspect-[5/4]"><OptimizedProductImage src={variant?.images?.[0]||product.imageUrl} alt={product.title} widthHint={320} loading="lazy" className="h-full w-full object-cover"/>{discount>0&&<span className="absolute left-1 top-1 rounded bg-[var(--jp-primary)] px-1.5 py-1 text-[10px] text-[var(--jp-on-primary)]">{discount}% off</span>}</a>
 <div className="absolute right-3 top-3"><WishlistButton compact saved={saved} label={product.title} onToggle={onToggle}/></div>
 <a href={url} className="mt-2 line-clamp-2 min-h-8 text-xs font-medium">{product.title}</a>
 {!!product.ribbonColors?.length&&<p className="mt-1 truncate text-[10px] text-[var(--jp-muted)]" title={product.ribbonColors.join(', ')}>{product.ribbonColors.join(' · ')}</p>}
 {!!options.length&&<label className="mt-1 text-[10px]">Size<select aria-label={'Size for '+product.title} className="block w-full rounded border border-[var(--jp-line)] bg-transparent p-1 text-[11px]" value={variant?.size||''} onChange={e=>setSelected(e.target.value as ProductSizeKey)}>{options.map(o=><option key={o.size} value={o.size}>{o.name||PRODUCT_SIZE_LABELS[o.size]}</option>)}</select></label>}
 {offers.filter(o=>!o.applicableProductIds.length||o.applicableProductIds.includes(product.id)).slice(0,1).map(o=><p key={o.code} className="mt-1 truncate text-[10px] text-[var(--jp-muted)]" title={'Use '+o.code}>Offer: {o.code} · {o.discountType==='PERCENT'?o.discountValue+'%':'₹'+o.discountValue} off</p>)}
 <div className="mt-auto pt-2"><div className="flex flex-wrap items-baseline gap-1">{old!==undefined&&old>price&&<s className="text-[10px] text-[var(--jp-muted)]">₹{old}</s>}<span className="text-sm font-medium">₹{price}</span></div><button type="button" disabled={!available} className="mt-2 flex w-full items-center justify-center gap-1 rounded bg-[var(--jp-primary)] px-1 py-2 text-[11px] text-[var(--jp-on-primary)] disabled:opacity-50" onClick={e=>onAdd(product,1,variant?.size,e.currentTarget)}><ShoppingCart size={13}/>{available?'Add to cart':'Unavailable'}</button></div></article>;
}
export default function ProfileProductCarousel({title,products,wishlist,onToggle,onAdd}:{title:string;products:RibbonBouquet[];wishlist:string[];onToggle:(id:string)=>void;onAdd:ProfileCartAction}){
 const ref=useRef<HTMLDivElement>(null);
 const [offers,setOffers]=useState<ProductOffer[]>([]);
 useEffect(()=>{let live=true;apiProductOffers().then(r=>{if(live)setOffers(r.offers)}).catch(()=>{});return()=>{live=false}},[]);
 const move=(dir:number)=>ref.current?.scrollBy({left:dir*Math.max(170,Math.round((ref.current?.clientWidth||300)*.8)),behavior:'smooth'});
 return <section className="min-w-0"><div className="mb-2 flex items-center justify-between"><h2 className="text-base font-medium">{title}</h2>{products.length>0&&<div className="flex gap-1"><button aria-label={'Previous '+title} type="button" className="rounded border p-1" onClick={()=>move(-1)}><ChevronLeft size={15}/></button><button aria-label={'Next '+title} type="button" className="rounded border p-1" onClick={()=>move(1)}><ChevronRight size={15}/></button></div>}</div>{products.length?<div ref={ref} tabIndex={0} aria-label={title} className="flex min-w-0 snap-x gap-2 overflow-x-auto pb-2" onWheel={e=>{if(e.shiftKey&&ref.current&&Math.abs(e.deltaY)>Math.abs(e.deltaX))ref.current.scrollLeft+=e.deltaY}}>{products.map(p=><CompactCard key={p.id} product={p} saved={wishlist.includes(p.id)} onToggle={()=>onToggle(p.id)} onAdd={onAdd} offers={offers}/>)}</div>:<p className="text-xs text-[var(--jp-muted)]">No products to show yet.</p>}</section>
}
