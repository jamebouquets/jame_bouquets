import {useEffect,useState} from 'react';

const API='https://api.github.com/repos/jamebouquets/jamebouquets_app/releases/latest';
// Older native shells cannot acquire a new installer API from a website update.
// Offer their official download through the existing external HTTPS navigation.
export default function LegacyAppUpdate(){
  const [release,setRelease]=useState<{version:string;url:string}|null>(null);
  const [dismissed,setDismissed]=useState(false);
  useEffect(()=>{
    if(!/\bJameBouquetsAndroid\/1\.(?:1|2)(?:\.\d+)?\b/.test(navigator.userAgent))return;
    const abort=new AbortController();
    const timer=window.setTimeout(()=>abort.abort(),8000);
    fetch(API,{signal:abort.signal,cache:'no-store',credentials:'omit'})
      .then(r=>{if(!r.ok)throw Error();return r.json();})
      .then(r=>{
        if(r.draft||r.prerelease)return;
        const version=String(r.tag_name||'').replace(/^v/i,'');
        const match=/^(\d{1,6})\.(\d{1,6})(?:\.\d{1,6})?$/.exec(version);
        if(!match||Number(match[1])<1||Number(match[1])===1&&Number(match[2])<3)return;
        const assets=Array.isArray(r.assets)?r.assets.filter((a:any)=>a.state==='uploaded'&&typeof a.name==='string'&&a.name.endsWith('.apk')):[];
        const apk=assets.find((a:any)=>a.name==='JameBouquets.apk')||(assets.length===1?assets[0]:null);
        if(!apk||!/^sha256:[a-f0-9]{64}$/i.test(apk.digest||''))return;
        const u=new URL(apk.browser_download_url);
        if(u.origin!=='https://github.com'||!u.pathname.startsWith('/jamebouquets/jamebouquets_app/releases/download/'+r.tag_name+'/')||!u.pathname.endsWith('.apk'))return;
        setRelease({version,url:u.href});
      }).catch(()=>{}).finally(()=>window.clearTimeout(timer));
    return ()=>{abort.abort();window.clearTimeout(timer);};
  },[]);
  if(!release||dismissed)return null;
  return <div role="alertdialog" aria-modal="true" aria-labelledby="jb-legacy-update-title" className="fixed inset-0 z-[2147483646] grid place-items-center bg-[#240912]/90 p-5">
    <section className="w-full max-w-sm rounded-2xl bg-[#fff7ef] p-6 text-[#400719] shadow-xl">
      <h2 id="jb-legacy-update-title" className="text-xl font-semibold">New app version available</h2>
      <p className="mt-3 text-sm leading-relaxed">Version {release.version} is available. The new version is available for fresh installations. Existing installations may not support an in-place update.</p>
      <a href={release.url} className="mt-5 block rounded-xl bg-[#762a46] px-4 py-3 text-center text-sm font-semibold text-white">Update now</a>
      <button type="button" onClick={()=>setDismissed(true)} className="mt-3 block w-full rounded-xl border border-[#762a46] px-4 py-3 text-sm font-semibold">Continue using this version</button><p className="mt-3 text-xs">If Android reports a signing conflict, you can continue using this version. Contact mail@jamebouquets.in for assistance.</p>
    </section>
  </div>;
}
