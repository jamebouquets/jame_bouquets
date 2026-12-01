/** Validated, theme-scoped responsive layout overrides. No arbitrary CSS or selectors. */
export type FlowDevice='desktop'|'tablet'|'phone';
export type FlowBox={hidden?:boolean;paddingTop?:number;paddingRight?:number;paddingBottom?:number;paddingLeft?:number;marginTop?:number;marginRight?:number;marginBottom?:number;marginLeft?:number;layout?:'row'|'column'|'grid';columns?:number;wrap?:boolean;opacity?:number;shadow?:'none'|'soft'|'strong';gradient?:string;hover?:'none'|'lift'|'fade';linked?:boolean;width?:number;minHeight?:number;padding?:number;margin?:number;radius?:number;gap?:number;span?:number;order?:number;background?:string;borderColor?:string;borderWidth?:number;align?:'start'|'center'|'end'|'stretch'};
export type FlowLayouts=Record<string,Record<string,Partial<Record<FlowDevice,FlowBox>>>>;
const ranges={columns:[1,6],opacity:[0,100],paddingTop:[0,96],paddingRight:[0,96],paddingBottom:[0,96],paddingLeft:[0,96],marginTop:[0,64],marginRight:[0,64],marginBottom:[0,64],marginLeft:[0,64],width:[10,100],minHeight:[0,1200],padding:[0,96],margin:[0,64],radius:[0,100],gap:[0,64],span:[1,6],order:[-20,20],borderWidth:[0,12]} as const;
export function sanitizeFlowBox(raw:unknown):FlowBox{
 const r=raw&&typeof raw==='object'?raw as Record<string,unknown>:{},out:FlowBox={};
 for(const [key,[min,max]] of Object.entries(ranges)){const v=r[key];if(typeof v==='number'&&Number.isFinite(v))(out as Record<string,unknown>)[key]=Math.round(Math.max(min,Math.min(max,v)));}
 for(const k of ['background','borderColor','gradient'] as const)if(typeof r[k]==='string'&&/^#[0-9a-f]{6}$/i.test(r[k] as string))out[k]=r[k] as string;
 if(['start','center','end','stretch'].includes(String(r.align)))out.align=r.align as FlowBox['align'];
 for(const k of ['hidden','wrap','linked'] as const)if(typeof r[k]==='boolean')out[k]=r[k];
 if(['row','column','grid'].includes(String(r.layout)))out.layout=r.layout as FlowBox['layout'];
 if(['none','soft','strong'].includes(String(r.shadow)))out.shadow=r.shadow as FlowBox['shadow'];
 if(['none','lift','fade'].includes(String(r.hover)))out.hover=r.hover as FlowBox['hover'];
 return out;
}
export function sanitizeFlowLayouts(raw:unknown):FlowLayouts{
 const out:FlowLayouts={};if(!raw||typeof raw!=='object')return out;
 for(const [theme,boxes] of Object.entries(raw).slice(0,20)){
  if(!/^[a-zA-Z0-9-]{1,80}$/.test(theme)||!boxes||typeof boxes!=='object')continue;
  const clean:FlowLayouts[string]={};
  for(const [key,devices] of Object.entries(boxes).slice(0,300)){
   if(!/^(box|slot|copy|banner):[a-zA-Z0-9_.-]{1,100}$/.test(key)||!devices||typeof devices!=='object')continue;
   const d:Partial<Record<FlowDevice,FlowBox>>={};
   for(const device of ['desktop','tablet','phone'] as const){const v=sanitizeFlowBox((devices as Record<string,unknown>)[device]);if(Object.keys(v).length)d[device]=v;}
   if(Object.keys(d).length)clean[key]=d;
  }
  out[theme]=clean;
 }
 return out;
}
export function flowSelector(key:string){const [kind,id]=key.split(':');const attrs:Record<string,string>={box:'data-flow-box',slot:'data-editor-slot',copy:'data-studio-copy',banner:'data-banner-field'};return attrs[kind]&&/^[a-zA-Z0-9_.-]{1,100}$/.test(id||'')?'[ '+attrs[kind]+'="'+id+'"]'.replace('[ ','['):'';}
export function responsiveFlowBox(devices:Partial<Record<FlowDevice,FlowBox>>|undefined,device:FlowDevice):FlowBox{
 const base=devices?.desktop||{},factor=device==='phone'?.65:device==='tablet'?.85:1;
 const scaled={...base};for(const k of ['minHeight','padding','margin','gap'] as const)if(base[k]!==undefined)scaled[k]=Math.round(base[k]!*factor);
 if(device==='phone'&&base.span!==undefined)scaled.span=1;
 if(device==='tablet'&&base.span!==undefined)scaled.span=Math.min(2,base.span);
 return {...scaled,...devices?.[device]};
}
export function flowDeclarations(b:FlowBox,key:string){
 const a:string[]=[];
 if(b.linked)a.push('border-radius:var(--studio-radius)!important','box-shadow:var(--studio-shadow)');
 if(b.layout&&key.startsWith('box:')){a.push('display:'+(b.layout==='grid'?'grid':'flex')+'!important');if(b.layout==='grid')a.push('grid-template-columns:repeat('+(b.columns||2)+',minmax(0,1fr))!important');else a.push('flex-direction:'+b.layout+'!important','flex-wrap:'+(b.wrap===false?'nowrap':'wrap'));}
 if(b.opacity!==undefined)a.push('opacity:'+b.opacity/100);
 if(b.gradient)a.push('background-image:linear-gradient(135deg,'+(b.background||'#ffffff')+','+b.gradient+')!important');
 if(b.shadow)a.push('box-shadow:'+({none:'none',soft:'0 4px 18px #00000018',strong:'0 12px 32px #00000033'}[b.shadow]));if(b.width!==undefined)a.push('box-sizing:border-box','width:'+b.width+'%!important','max-width:100%!important','min-width:0!important','flex-shrink:1','flex-basis:'+b.width+'%');
 if((b.width!==undefined||b.minHeight!==undefined||b.padding!==undefined||b.margin!==undefined)&&/^(slot|copy):/.test(key))a.push('display:inline-block!important','vertical-align:middle','overflow-wrap:anywhere');
 if(b.minHeight!==undefined)a.push('min-height:'+b.minHeight+'px!important');
 if(b.padding!==undefined)a.push('padding:'+b.padding+'px!important');
 if(b.margin!==undefined)a.push('margin:'+b.margin+'px!important','max-width:calc(100% - '+b.margin*2+'px)!important');
 if(b.radius!==undefined)a.push('border-radius:'+b.radius+'px!important');
 if(b.gap!==undefined)a.push('gap:'+b.gap+'px!important');
 if(b.span!==undefined)a.push('grid-column:span '+b.span+' / span '+b.span);
 if(b.order!==undefined)a.push('order:'+b.order);
 if(b.background)a.push('background-color:'+b.background+'!important');
 if(b.borderColor)a.push('border-color:'+b.borderColor+'!important');
 if(b.borderWidth!==undefined)a.push('border-width:'+b.borderWidth+'px!important','border-style:solid');
 for(const side of ['Top','Right','Bottom','Left'] as const){for(const prop of ['padding','margin'] as const){const v=b[(prop+side) as keyof FlowBox];if(typeof v==='number')a.push(prop+'-'+side.toLowerCase()+':'+v+'px!important');}}
 if(b.align)a.push('align-self:'+b.align);
 if(b.hidden)a.push('display:none!important');
 return a.join(';');
}
export function flowStyles(layouts:FlowLayouts|undefined,theme:string){
 const boxes=layouts?.[theme]||{};
 return (['desktop','tablet','phone'] as const).map(device=>{
 const rules=Object.entries(boxes).map(([key,devices])=>{
 const s=flowSelector(key),b=responsiveFlowBox(devices,device);if(!s)return '';
 const isCard=key==='box:product.card'||key==='box:collections.card';
 const maxCols=device==='phone'?2:device==='tablet'?3:6;
 if(b.span!==undefined)b.span=Math.min(b.span,maxCols);if(b.columns!==undefined)b.columns=Math.min(b.columns,maxCols);
 if(isCard&&b.width!==undefined){
  const cols=Math.max(1,Math.min(maxCols,Math.floor(100/b.width)));
  const grid=key==='box:product.card'?'shop.grid':'collections.grid';
  return '.site-shell [data-flow-box="'+grid+'"]{grid-template-columns:repeat('+cols+',minmax(0,1fr))!important}.site-shell '+s+'{'+flowDeclarations({...b,width:100,span:Math.min(b.span||1,cols)},key)+'}';
 }
 return '.site-shell '+s+'{'+flowDeclarations(b,key)+'}'+(b.hover&&b.hover!=='none'?'@media (hover:hover) and (prefers-reduced-motion:no-preference){.site-shell '+s+':hover{'+(b.hover==='lift'?'translate:0 -3px':'opacity:.75')+';transition:opacity .2s,translate .2s}}':'');
 }).join('\n');
 return '@media '+(device==='desktop'?'(min-width:1024px)':device==='tablet'?'(min-width:600px) and (max-width:1023px)':'(max-width:599px)')+'{'+rules+'}';
 }).join('\n');
}
