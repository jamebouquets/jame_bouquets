import {useEffect,useRef,useState} from 'react';
import {uploadImageToCloudinary} from '../services/cloudinary';

type Props={label:string;value:string;banner?:boolean;onChange:(url:string)=>void};
const button='rounded border bg-white px-2 py-1 text-xs disabled:opacity-50';

export default function RewardImage({label,value,banner,onChange}:Props){
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const [file,setFile]=useState<File>(),[image,setImage]=useState<HTMLImageElement>();
 const [shape,setShape]=useState('Square'),[zoom,setZoom]=useState(1),[x,setX]=useState(50),[y,setY]=useState(50);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  if(!file)return;
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>setImage(img);
  img.onerror=()=>setError('Could not open this image.');
  img.src=url;
  return ()=>{img.onload=img.onerror=null;URL.revokeObjectURL(url)};
 },[file]);
 useEffect(()=>{
  const c=canvas.current,ctx=c?.getContext('2d');
  if(!image||!c||!ctx)return;
  c.width=shape==='Wide'?1200:640;
  c.height=shape==='Wide'?675:640;
  const w=Math.min(image.naturalWidth,image.naturalHeight*c.width/c.height)/zoom,h=w*c.height/c.width;
  ctx.save();
  if(shape==='Circle'){
   ctx.beginPath();
   ctx.arc(c.width/2,c.height/2,c.width/2,0,2*Math.PI);
   ctx.clip();
  }
  ctx.drawImage(image,(image.naturalWidth-w)*x/100,(image.naturalHeight-h)*y/100,w,h,0,0,c.width,c.height);
  ctx.restore();
 },[image,shape,x,y,zoom]);
 async function apply(){
  if(!image||!canvas.current||busy)return;
  setBusy(true);setError('');
  try{
   const data=canvas.current.toDataURL('image/webp',.92);
   const result=await uploadImageToCloudinary(data,'jame_bouquets_branding');
   onChange(result.url);
   dialog.current?.close();
  }catch(e){setError(e instanceof Error?e.message:'Upload failed')}
  finally{setBusy(false)}
 }
 return <div className="flex items-center flex-wrap gap-2 text-xs">
  {value&&<img alt="" className="h-8 w-8 object-contain" src={value}/>}
  <label className={button+' cursor-pointer focus-within:ring-2'}>{label}
   <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
    const f=e.target.files?.[0];e.target.value='';if(!f)return;
    setError('');setShape(banner?'Wide':'Square');setX(50);setY(50);setZoom(1);
    if(f.size>8*1024*1024)setError('Choose an image under 8 MB.');
    else setFile(f);
    dialog.current?.showModal();
   }}/>
  </label>
  {value&&<button type="button" aria-label={'Remove '+label} className="p-1 text-red-700" onClick={()=>onChange('')}>×</button>}
  <dialog ref={dialog} aria-label={'Crop '+label} onCancel={e=>{if(busy)e.preventDefault()}}
   onClose={()=>{setFile(undefined);setImage(undefined)}} className="m-auto w-80 max-w-[94vw] rounded-xl p-4 backdrop:bg-black/50">
   <fieldset disabled={busy} className="space-y-3">
    <legend className="mb-3 text-sm font-medium">Crop {label}</legend>
    <div className="flex gap-2">{(banner?['Wide','Square','Circle']:['Square','Circle']).map(s=>
     <button key={s} type="button" className={button+' aria-pressed:border-[#650c2c] aria-pressed:font-bold'} aria-pressed={shape===s} onClick={()=>setShape(s)}>{s}</button>)}</div>
    <canvas ref={canvas} hidden={!image} className="mx-auto max-h-[34vh] max-w-full bg-stone-200"/>
    {[{name:'Zoom',value:zoom,set:setZoom,min:1,max:4,step:.05},{name:'Horizontal',value:x,set:setX,min:0,max:100,step:1},{name:'Vertical',value:y,set:setY,min:0,max:100,step:1}].map(r=>
     <label key={r.name} className="block">{r.name}<input type="range" className="block w-full" min={r.min} max={r.max} step={r.step} value={r.value} onChange={e=>r.set(Number(e.target.value))}/></label>)}
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    <div className="flex gap-2"><button type="button" className={button} onClick={()=>dialog.current?.close()}>Cancel</button>
     <button type="button" className="rounded bg-[#650c2c] px-3 py-2 text-white disabled:opacity-50" disabled={!image||busy} onClick={apply}>{busy?'Uploading…':'Apply crop'}</button></div>
   </fieldset>
  </dialog>
 </div>
}
