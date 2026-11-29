import {Heart} from 'lucide-react';
import {useState,type CSSProperties} from 'react';
export default function WishlistButton({saved,onToggle,disabled=false,label,compact=false}:{saved:boolean;onToggle:()=>void;disabled?:boolean;label:string;compact?:boolean}){
 const [burst,setBurst]=useState(0);
 return <button type="button" disabled={disabled} aria-pressed={saved} aria-label={(saved?'Remove from wishlist: ':'Add to wishlist: ')+label} onClick={e=>{e.preventDefault();e.stopPropagation();if(!saved)setBurst(v=>v+1);onToggle();}} className={'jb-wish-button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-stone-200 bg-white text-rose-700 disabled:opacity-50 '+(compact?'h-8 w-8':'min-h-12 px-5 text-sm')}>
 <Heart className="jb-wish-heart h-5 w-5" fill={saved?'currentColor':'none'} aria-hidden="true"/>
 {burst>0&&saved&&<span key={burst} className="jb-heart-burst" aria-hidden="true">{Array.from({length:6},(_,i)=><i key={i} style={{'--angle':i*60+'deg'} as CSSProperties}>♥</i>)}</span>}
 {!compact&&(saved?'Saved to wishlist':'Add to wishlist')}</button>;
}
