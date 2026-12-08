import {useEffect, useState} from 'react';
import {createPrivacyPreference, readPrivacyPreference, PRIVACY_OPEN_EVENT, PRIVACY_STORAGE_KEY, type PrivacyChoice} from '../../shared/privacyPreferences';

function savedPreference() {
  try {return readPrivacyPreference(window.localStorage.getItem(PRIVACY_STORAGE_KEY));} catch {return null;}
}
function privacySignal() {
  return (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl === true;
}
export default function PrivacyPreferences() {
  const [preference,setPreference]=useState(savedPreference);
  const [open,setOpen]=useState(()=>new URLSearchParams(location.search).get('privacy-settings')==='1');
  const [storageError,setStorageError]=useState(false);
  const excluded=window.parent!==window || /^\/(admin(?:\/|$)|owner-login(?:\/|$))/.test(location.pathname);
  const gpc=privacySignal();
  useEffect(()=>{
    const show=()=>setOpen(true);
    const sync=(event:StorageEvent)=>{if(event.key===PRIVACY_STORAGE_KEY || event.key===null)setPreference(savedPreference());};
    window.addEventListener(PRIVACY_OPEN_EVENT,show);
    window.addEventListener('storage',sync);
    return ()=>{window.removeEventListener(PRIVACY_OPEN_EVENT,show);window.removeEventListener('storage',sync);};
  },[]);
  function save(choice:PrivacyChoice) {
    const next=createPrivacyPreference(gpc?'essential':choice);
    try {window.localStorage.setItem(PRIVACY_STORAGE_KEY,JSON.stringify(next));setStorageError(false);}
    catch {setStorageError(true);}
    setPreference(next);setOpen(false);
    if(new URLSearchParams(location.search).has('privacy-settings')){
      const url=new URL(location.href);url.searchParams.delete('privacy-settings');history.replaceState(history.state,'',url.pathname+url.search+url.hash);
    }
  }
  if(excluded)return null;
  return <>
    {(open||!preference)&&<section aria-label="Cookie and privacy preferences" className="fixed inset-x-3 bottom-4 sm:left-5 sm:right-auto sm:max-w-md z-[95] rounded-2xl border border-[#e6d9dc] bg-[#fffaf7] p-5 text-[#442330] shadow-xl" style={{fontFamily:'Arial, sans-serif'}}>
      <h2 className="text-lg font-semibold">Your privacy, your choice</h2>
      <p className="mt-2 text-sm leading-relaxed">Essential cookies and browser storage keep sign-in, shopping and security working. Optional session recording is currently disabled. You can set your preference below; we will ask again before introducing a recording provider.</p>
      {gpc&&<p className="mt-2 text-xs">Your browser's privacy signal is enabled. Optional tracking stays off.</p>}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={()=>save('essential')} className="rounded-lg bg-[#6e2943] px-3 py-3 text-sm font-semibold text-white">Reject optional</button>
        <button type="button" disabled={gpc} onClick={()=>save('optional')} className="rounded-lg bg-[#6e2943] px-3 py-3 text-sm font-semibold text-white disabled:opacity-40">Allow optional</button>
      </div>
      {preference&&<p className="mt-2 text-xs">Saved preference: {gpc||preference.choice==='essential'?'Essential only':'Optional allowed (no recording active)'}.</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs"><a className="underline" href="/?policy=privacy">Privacy notice</a>{preference&&<button type="button" className="underline" onClick={()=>setOpen(false)}>Close</button>}</div>
    </section>}
    {storageError&&<p role="status" className="fixed bottom-3 right-3 z-[94] max-w-xs rounded-lg bg-stone-900 p-3 text-xs text-white">Your browser blocked saving privacy preferences. Optional recording stays off.</p>}
  </>;
}
