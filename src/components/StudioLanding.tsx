import {useEffect,useState,type CSSProperties} from 'react';
import type {StudioPage,StudioPro} from '../../shared/studioPro';
import {sectionActive} from '../../shared/studioPro';
import type {RibbonBouquet} from '../types';
import OptimizedProductImage from './OptimizedProductImage';
import RichText from './RichText';
export default function StudioLanding({page,pro,products,preview,onProduct}:{page:StudioPage;pro:StudioPro;products:RibbonBouquet[];preview:boolean;onProduct:(p:RibbonBouquet)=>void}){
 const [now,setNow]=useState(Date.now);useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t)},[]);
 useEffect(()=>{if(preview)return;const title=document.title;document.title=page.title+' | Jame Bouquets';const values: [string,string][]=[['description',page.description],['robots',page.index?'index,follow':'noindex,follow']];const undo:(()=>void)[]=[];for(const [name,value] of values){let m=document.querySelector<HTMLMetaElement>('meta[name="'+name+'"]');const existed=!!m;if(!m){m=document.createElement('meta');m.name=name;document.head.append(m)}const old=m.content;m.content=value;const node=m;undo.push(()=>{if(existed)node.content=old;else node.remove()});}for(const [property,value] of [['og:title',page.title],['og:description',page.description],['og:image',page.socialImage]]){if(!value)continue;let m=document.querySelector<HTMLMetaElement>('meta[property="'+property+'"]');const existed=!!m;if(!m){m=document.createElement('meta');m.setAttribute('property',property);document.head.append(m)}const old=m.content;m.content=value;const node=m;undo.push(()=>{if(existed)node.content=old;else node.remove()});}return()=>{document.title=title;undo.forEach(fn=>fn())}},[page,preview]);
 const css={'--studio-radius':pro.tokens.radius+'px','--studio-gap':pro.tokens.gap+'px','--studio-shadow':{none:'none',soft:'0 4px 18px #00000018',strong:'0 12px 32px #00000033'}[pro.tokens.shadow]} as CSSProperties;
 return <main data-flow-box={'page-'+page.id} className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8" style={css}>
 {preview&&!page.enabled&&<p className="mb-4 rounded border p-2 text-xs">Unpublished page (preview only)</p>}
 {page.sections.filter(s=>preview||sectionActive(s,now)).map(s=>{
 const box='landing-'+s.id;const visible=preview?'':s.visibility==='desktop'?'hidden lg:block':s.visibility==='tablet'?'hidden sm:block lg:hidden':s.visibility==='phone'?'sm:hidden':'';
 const items=products.filter(p=>(!s.category||p.category===s.category)&&(!s.featured||p.featured)).slice(0,s.limit);
 return <section key={s.id} data-flow-box={box} className={'mb-5 border border-current/10 p-5 sm:p-8 '+visible} style={{borderRadius:'var(--studio-radius)',boxShadow:'var(--studio-shadow)'}}>
 {preview&&(!sectionActive(s,now)||s.visibility!=='all')&&<div className="mb-2 text-xs opacity-60">Preview: {s.visibility} · {sectionActive(s,now)?'active':'outside campaign dates'}</div>}
 <div data-flow-box={box+'-content'} className={s.kind==='columns'||s.kind==='hero'?'grid items-center gap-5 md:grid-cols-2':'space-y-4'}>
 <div>{s.title&&<h2 data-flow-box={box+'-heading'} className="site-editable-heading font-serif text-3xl sm:text-4xl"><RichText value={s.title}/></h2>}{s.body&&<div data-flow-box={box+'-body'} className="site-body-copy mt-3 leading-relaxed"><RichText value={s.body}/></div>}{s.button&&<a data-flow-box={box+'-cta'} className="site-primary-button mt-5 inline-block px-5 py-3 text-sm" style={{borderRadius:'var(--studio-radius)'}} href={s.link}>{s.button}</a>}</div>
 {s.image&&<OptimizedProductImage data-flow-box={box+'-image'} src={s.image} widthHint={960} widths={[400,800,1200]} sizes="(max-width:767px) 100vw, 50vw" alt={s.alt} className="w-full object-contain" loading="lazy" style={{borderRadius:'var(--studio-radius)'}}/>}
 </div>
 {s.kind==='products'&&<div data-flow-box={box+'-grid'} className="mt-6 grid grid-cols-2 lg:grid-cols-4" style={{gap:'var(--studio-gap)'}}>{items.map(p=><a key={p.id} data-flow-box={box+'-card'} data-preview-product={p.id} href={'/products/'+encodeURIComponent(p.id)} onClick={e=>{e.preventDefault();onProduct(p)}} className="block overflow-hidden border border-current/10 p-2" style={{borderRadius:'var(--studio-radius)'}}><OptimizedProductImage src={p.imageUrl} widthHint={480} widths={[240,480,720]} alt={p.imageAlt||p.title} className="aspect-square w-full object-cover" loading="lazy"/><h3 className="mt-2 font-serif text-base">{p.title}</h3><p className="text-sm">₹{p.price}</p></a>)}{!items.length&&<p className="col-span-full text-sm">No matching products.</p>}</div>}
 </section>})}
 </main>
}
