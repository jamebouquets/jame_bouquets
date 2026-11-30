import type {ThemeId} from './siteEditor';
export interface ProfileDesign {
 background:string;surface:string;sidebar:string;primary:string;primaryText:string;muted:string;accent:string;line:string;metricOne:string;metricTwo:string;liquid:string;
 margin:number;gap:number;sidebarPadding:number;contentPadding:number;leftWidth:number;rightWidth:number;fullHeight:boolean;recommendationSize:number;cardWidth?:number;
}
const base:ProfileDesign={background:'#FFF7EF',surface:'#FFFFFF',sidebar:'#F4EAE3',primary:'#400719',primaryText:'#FFF7EF',muted:'#72514D',accent:'#A57C52',line:'#E9DCD6',metricOne:'#F2E4E6',metricTwo:'#F3EADD',liquid:'#248BDB',margin:4,gap:4,sidebarPadding:10,contentPadding:16,leftWidth:180,rightWidth:235,fullHeight:true,recommendationSize:42,cardWidth:168};
export function defaultProfileDesign(theme:ThemeId='default'):ProfileDesign {
 const palettes:Partial<Record<ThemeId,Partial<ProfileDesign>>>={
 winter:{background:'#EAF1F5',surface:'#FCFEFF',sidebar:'#DDE9EF',primary:'#18384A',primaryText:'#FFF8F0',muted:'#496576',accent:'#A37B48',line:'#CBDDE6',metricOne:'#DFEBF3',metricTwo:'#E8E8DC',liquid:'#258DDB'},
 valentines:{background:'#FFF1F5',surface:'#FFFAFC',sidebar:'#F8DEE5',primary:'#8C183A',primaryText:'#FFFFFF',muted:'#865263',accent:'#B86D7F',line:'#EBD0DA',metricOne:'#F8DDE6',metricTwo:'#F8E8E1'},
 puja:{background:'#FFF6E0',surface:'#FFFCF4',sidebar:'#F4E5BE',primary:'#773A20',primaryText:'#FFF8E7',muted:'#785E40',accent:'#AB772A',line:'#E6D3A7',metricOne:'#F5E5CE',metricTwo:'#F6EAC6'},
 eid:{background:'#F5F9F0',surface:'#FCFFF9',sidebar:'#E4EDDA',primary:'#275745',primaryText:'#FFF9E9',muted:'#4E6B5B',accent:'#9B7D3E',line:'#D4E0CE',metricOne:'#E3EDDF',metricTwo:'#F4ECD7'}
 };return {...base,...palettes[theme]};
}
export function sanitizeProfileDesign(value:unknown,theme:ThemeId):ProfileDesign{
 const d=defaultProfileDesign(theme),v=value&&typeof value==='object'?value as Record<string,unknown>:{};
 const color=(k:keyof ProfileDesign)=>typeof v[k]==='string'&&/^#[0-9a-f]{6}$/i.test(v[k] as string)?v[k] as string:d[k] as string;
 const n=(k:keyof ProfileDesign,min:number,max:number)=>typeof v[k]==='number'&&Number.isFinite(v[k])?Math.round(Math.min(max,Math.max(min,v[k] as number))):d[k] as number;
 return {background:color('background'),surface:color('surface'),sidebar:color('sidebar'),primary:color('primary'),primaryText:color('primaryText'),muted:color('muted'),accent:color('accent'),line:color('line'),metricOne:color('metricOne'),metricTwo:color('metricTwo'),liquid:color('liquid'),margin:n('margin',0,32),gap:n('gap',0,24),sidebarPadding:n('sidebarPadding',0,32),contentPadding:n('contentPadding',4,40),leftWidth:n('leftWidth',145,260),rightWidth:n('rightWidth',180,340),fullHeight:v.fullHeight===undefined?d.fullHeight:v.fullHeight===true,recommendationSize:n('recommendationSize',28,64),cardWidth:typeof v.cardWidth==='number'&&Number.isFinite(v.cardWidth)?Math.round(Math.min(240,Math.max(130,v.cardWidth))):168};
}
export function getProfileDesign(config:Record<string,ProfileDesign>|undefined,theme:ThemeId,customId=''):ProfileDesign{return config?.[customId||theme]||config?.[theme]||defaultProfileDesign(theme);}
export function profileCss(d:ProfileDesign):Record<string,string>{
 return {'--jp-bg':d.background,'--jp-surface':d.surface,'--jp-side':d.sidebar,'--jp-primary':d.primary,'--jp-on-primary':d.primaryText,'--jp-muted':d.muted,'--jp-accent':d.accent,'--jp-line':d.line,'--jp-metric-a':d.metricOne,'--jp-metric-b':d.metricTwo,'--jp-liquid':d.liquid,'--jp-margin':d.margin+'px','--jp-gap':d.gap+'px','--jp-side-pad':d.sidebarPadding+'px','--jp-content-pad':d.contentPadding+'px','--jp-left':d.leftWidth+'px','--jp-right':d.rightWidth+'px','--jp-thumb':d.recommendationSize+'px','--jp-card-width':(d.cardWidth??168)+'px'};
}
