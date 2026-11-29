import type {SiteContent} from './siteEditor';
import {optimizedCloudinaryUrl} from '../src/services/visualCrop';
export const MOBILE_HERO_WIDTHS=[400,640,800,960,1200];
export const DESKTOP_HERO_WIDTHS=[640,960,1280,1600,1920,2400,3200];
export const HERO_MOBILE_MEDIA='(max-width: 700px)';
export const HERO_DESKTOP_MEDIA='(min-width: 701px)';
export function heroCdn(url:string,width:number,theme:SiteContent['theme']){return optimizedCloudinaryUrl(url,width,theme==='valentines');}
export function heroSrcSet(url:string,widths:number[],theme:SiteContent['theme']){return widths.map(w=>heroCdn(url,w,theme)+' '+w+'w').join(', ');}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);
const safe=(s:string)=>{try{return new URL(s).protocol==='https:'?s:'';}catch{return '';}};
export function heroPreloadMarkup(content:SiteContent){
 if(!content.sections.visible.hero||!content.sections.order.includes('hero'))return '';
 const theme=content.theme;
 const mobile=safe(theme==='valentines'?content.valentines.heroMobileImageUrl:content.themeMobileMedia[theme]);
 const desktop=safe(content.themeMedia[theme])||mobile;
 if(!desktop)return '';
 const link=(url:string,widths:number[],media?:string)=>'<link rel="preload" as="image" fetchpriority="high" imagesrcset="'+esc(heroSrcSet(url,widths,theme))+'" imagesizes="100vw"'+(media?' media="'+media+'"':'')+'>';
 return mobile?link(mobile,MOBILE_HERO_WIDTHS,HERO_MOBILE_MEDIA)+link(desktop,DESKTOP_HERO_WIDTHS,HERO_DESKTOP_MEDIA):link(desktop,DESKTOP_HERO_WIDTHS);
}
export function injectPublishedHome(html:string,content:SiteContent){
 const snapshot=JSON.stringify(content).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 return html.replace('<!-- JB_DYNAMIC_HOME -->',()=>heroPreloadMarkup(content)+'<script type="application/json" id="jb-published-home">'+snapshot+'</script>');
}
