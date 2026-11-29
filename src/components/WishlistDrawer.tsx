import {useEffect,useRef} from 'react';
import {Heart,X} from 'lucide-react';
import type {RibbonBouquet} from '../types';
import OptimizedProductImage from './OptimizedProductImage';
export default function WishlistDrawer({ids,products,busy,error,onClose,onSelect,onRemove,onShop}:{ids:string[];products:RibbonBouquet[];busy:boolean;error:string;onClose:()=>void;onSelect:(p:RibbonBouquet)=>void;onRemove:(id:string)=>void;onShop:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const node=dialog.current;if(node&&!node.open)node.showModal();return()=>{if(node?.open)node.close();};},[]);
 return <dialog ref={dialog} aria-label="Your wishlist" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}} className="jb-wishlist-dialog fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full max-w-md border-0 bg-white p-0 text-stone-900 shadow-xl">
 <div className="flex min-h-full flex-col p-5"><header className="flex items-center justify-between border-b pb-4"><h2 className="flex items-center gap-2 font-serif text-xl"><Heart size={20}/> Your wishlist ({ids.length})</h2><button autoFocus type="button" onClick={onClose} aria-label="Close wishlist" className="p-2"><X size={22}/></button></header>
 {error&&<p role="alert" className="py-3 text-sm text-rose-700">{error}</p>}
 {busy&&!ids.length?<p role="status" className="py-8 text-sm">Loading saved items…</p>:!ids.length?<div className="py-14 text-center"><Heart className="mx-auto mb-4 text-rose-300" size={42}/><p className="text-sm">Save something you love for later.</p><button type="button" onClick={onShop} className="mt-5 bg-stone-900 px-5 py-3 text-sm text-white">Explore products</button></div>:<div className="divide-y">{ids.map(id=>{const p=products.find(x=>x.id===id);return <div key={id} className="flex items-center gap-3 py-4">
 {p?<button type="button" onClick={()=>onSelect(p)} className="flex min-w-0 flex-1 items-center gap-3 text-left"><OptimizedProductImage src={p.imageUrl} widthHint={160} loading="lazy" alt="" className="h-20 w-20 shrink-0 object-cover"/><span className="min-w-0"><span className="block truncate font-medium">{p.title}</span><span className="text-xs text-stone-500">{p.inStock===false||p.stockLeft===0?'Currently unavailable':'View product'}</span></span></button>:<span className="flex-1 text-sm text-stone-500">Saved product — details unavailable</span>}
 <button type="button" disabled={busy} aria-label={'Remove '+(p?.title||'saved product')} onClick={()=>onRemove(id)} className="p-2 text-rose-700 disabled:opacity-40"><Heart size={20} fill="currentColor"/></button></div>;})}</div>}
 </div></dialog>;
}
