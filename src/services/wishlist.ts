import {useEffect,useRef,useState} from 'react';
import {normalizeWishlist,WISHLIST_LIMIT} from '../../shared/wishlist';
import {apiGetWishlist,apiSetWishlistItem} from './api';
const key='jb_guest_wishlist_v1';
function read(){try{return normalizeWishlist(JSON.parse(localStorage.getItem(key)||'[]'));}catch{return [];}}
function write(ids:string[]){try{localStorage.setItem(key,JSON.stringify(ids));}catch{}}
export function useWishlist(email:string|undefined,disabled:boolean){
 const [ids,setIds]=useState<string[]>(read),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const locked=useRef(false),generation=useRef(0);
 useEffect(()=>{
  const token=++generation.current;let active=true;locked.current=false;setBusy(false);setError('');
  if(disabled){setIds([]);return;}
  if(!email){setIds(read());return;}
  setIds([]);setBusy(true);locked.current=true;
  apiGetWishlist().then(async remote=>{
   const guest=read();let next=normalizeWishlist(remote);
   for(const id of guest){if(!active||generation.current!==token)return;if(!next.includes(id)&&next.length<WISHLIST_LIMIT)next=normalizeWishlist(await apiSetWishlistItem(id,true));}
   if(active){setIds(next);write(guest.filter(id=>!next.includes(id)));}
  }).catch(()=>{if(active)setError('Could not load saved items. Refresh to retry.');}).finally(()=>{if(active){locked.current=false;setBusy(false);}});
  return()=>{active=false;generation.current++;};
 },[email,disabled]);
 useEffect(()=>{const sync=(e:StorageEvent)=>{if(!email&&!disabled&&e.key===key)setIds(read());};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[email,disabled]);
 async function toggle(id:string){
  if(disabled||locked.current)return;
  const saved=!ids.includes(id);if(saved&&ids.length>=WISHLIST_LIMIT){setError('Wishlist is full. Remove an item first.');return;}
  const next=saved?[...ids,id]:ids.filter(x=>x!==id);setError('');
  if(!email){setIds(next);write(next);return;}
  const token=generation.current;locked.current=true;setBusy(true);setIds(next);
  try{const remote=await apiSetWishlistItem(id,saved);if(token===generation.current)setIds(normalizeWishlist(remote));}
  catch{if(token===generation.current){setIds(ids);setError('Could not save wishlist. Please try again.');}}
  finally{if(token===generation.current){locked.current=false;setBusy(false);}}
 }
 return {ids,busy,error,toggle};
}
