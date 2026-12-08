import {useEffect,useState} from 'react';

export type AppAppearance='light'|'dark';
const KEY='jb.app.appearance.v1';
export const isAndroidStorefront=()=>typeof navigator!=='undefined'&&/\bJameBouquetsAndroid\/\d+\.\d+(?:\.\d+)?\b/.test(navigator.userAgent);
function read():AppAppearance {
  try{return localStorage.getItem(KEY)==='dark'?'dark':'light';}catch{return 'light';}
}
function apply(mode:AppAppearance){
  document.documentElement.dataset.jbAppTheme=mode;
  const meta=document.querySelector('meta[name="theme-color"]');
  if(meta)meta.setAttribute('content',mode==='dark'?'#1b1016':'#fff7ef');
}
export function useAppAppearance(enabled:boolean){
  const [mode,setMode]=useState<AppAppearance>(read);
  useEffect(()=>{
    if(!enabled)return;
    apply(mode);
    try{localStorage.setItem(KEY,mode);}catch{}
  },[enabled,mode]);
  const toggle=()=>{
    const next=mode==='dark'?'light':'dark';
    setMode(next);
    apply(next);
    try{localStorage.setItem(KEY,next);}catch{}
    // Native shell handles only this fixed, non-sensitive appearance command.
    if(isAndroidStorefront())window.location.href='jbtheme://'+next;
  };
  return {mode,toggle};
}
