/** Bounded, serializable no-code page model. No arbitrary markup, CSS, or API bindings. */
export type StudioSectionKind='hero'|'text'|'image'|'products'|'button'|'columns';
export type StudioSection={id:string;kind:StudioSectionKind;title:string;body:string;image:string;alt:string;button:string;link:string;category:string;limit:number;featured:boolean;visibility:'all'|'desktop'|'tablet'|'phone';starts:string;ends:string};
export type StudioPage={id:string;slug:string;title:string;description:string;socialImage:string;index:boolean;enabled:boolean;showInNav:boolean;sections:StudioSection[]};
export type StudioPro={pages:StudioPage[];templates:{id:string;name:string;section:StudioSection}[];layers:Record<string,{name?:string;locked?:boolean;group?:string}>;tokens:{radius:number;gap:number;shadow:'none'|'soft'|'strong'}};
const obj=(v:unknown):Record<string,any>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,any>:{};
const str=(v:unknown,n:number)=>typeof v==='string'?v.slice(0,n):'';
const id=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(v)?v:'';
export const pageSlug=(v:unknown)=>str(v,80).toLowerCase().trim().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
const image=(v:unknown)=>typeof v==='string'&&v.length<=900&&/^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\//.test(v)?v:'';
const link=(v:unknown)=>typeof v==='string'&&v.length<=400&&/^\/(?!\/)[a-zA-Z0-9_/%#?-]*(?:[=&][a-zA-Z0-9_/%#?=&-]*)?$/.test(v)?v:'/all-products';
const date=(v:unknown)=>typeof v==='string'&&v.length<=40&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():'';
const num=(v:unknown,def:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.round(Math.max(min,Math.min(max,v))):def;
export const SECTION_KINDS:StudioSectionKind[]=['hero','text','image','products','button','columns'];
export function makeSection(key:string,kind:StudioSectionKind):StudioSection{return {id:key,kind,title:kind==='products'?'Explore our collection':'New '+kind+' section',body:'',image:'',alt:'',button:kind==='hero'||kind==='button'?'Shop now':'',link:'/all-products',category:'',limit:4,featured:false,visibility:'all',starts:'',ends:''};}
export function cleanSection(value:unknown):StudioSection|null{
 const v=obj(value),key=id(v.id);if(!key||!SECTION_KINDS.includes(v.kind))return null;
 return {...makeSection(key,v.kind),title:str(v.title,160),body:str(v.body,3000),image:image(v.image),alt:str(v.alt,180),button:str(v.button,70),link:link(v.link),category:str(v.category,100),limit:num(v.limit,4,1,24),featured:v.featured===true,visibility:['all','desktop','tablet','phone'].includes(v.visibility)?v.visibility:'all',starts:date(v.starts),ends:date(v.ends)};
}
export function sanitizeStudioPro(value:unknown):StudioPro{
 const v=obj(value),pages:StudioPage[]=[],slugs=new Set<string>(),ids=new Set<string>();
 for(const raw of (Array.isArray(v.pages)?v.pages:[]).slice(0,30)){
  const p=obj(raw),key=id(p.id),slug=pageSlug(p.slug);if(!key||!slug||slugs.has(slug)||ids.has(key))continue;
  ids.add(key);slugs.add(slug);const seen=new Set<string>();const sections:StudioSection[]=[];
  for(const r of (Array.isArray(p.sections)?p.sections:[]).slice(0,24)){const s=cleanSection(r);if(s&&!seen.has(s.id)){seen.add(s.id);sections.push(s);}}
  pages.push({id:key,slug,title:str(p.title,100)||slug,description:str(p.description,200),socialImage:image(p.socialImage),index:p.index!==false,enabled:p.enabled===true,showInNav:p.showInNav===true,sections});
 }
 const templates:StudioPro['templates']=[];for(const r of (Array.isArray(v.templates)?v.templates:[]).slice(0,30)){const t=obj(r),key=id(t.id),section=cleanSection(t.section);if(key&&section&&!templates.some(x=>x.id===key))templates.push({id:key,name:str(t.name,80)||section.title,section});}
 const layers:StudioPro['layers']={};for(const [k,r] of Object.entries(obj(v.layers)).slice(0,600)){if(!/^[a-zA-Z0-9-]{1,80}:(box|slot|copy|banner):[a-zA-Z0-9_.-]{1,100}$/.test(k))continue;const l=obj(r);layers[k]={name:str(l.name,100),locked:l.locked===true,group:str(l.group,80)};}
 const t=obj(v.tokens);return {pages,templates,layers,tokens:{radius:num(t.radius,8,0,100),gap:num(t.gap,16,0,64),shadow:['none','soft','strong'].includes(t.shadow)?t.shadow:'none'}};
}
export function sectionActive(s:StudioSection,now=Date.now()){return (!s.starts||Date.parse(s.starts)<=now)&&(!s.ends||Date.parse(s.ends)>now);}
export function studioWarnings(pro:StudioPro):string[]{
 const warnings:string[]=[];for(const p of pro.pages.filter(x=>x.enabled)){if(!p.description)warnings.push(p.slug+': add a meta description.');if(!p.sections.length)warnings.push(p.slug+': page has no sections.');for(const s of p.sections){if(s.image&&!s.alt)warnings.push(p.slug+': image missing alternative text.');if(s.starts&&s.ends&&s.starts>=s.ends)warnings.push(p.slug+': section end must follow start.');if(s.link.startsWith('/pages/')&&!pro.pages.some(x=>x.enabled&&'/pages/'+x.slug===s.link))warnings.push(p.slug+': link points to an unavailable custom page.');}}return warnings;
}
