import {useId,useRef,useState} from 'react';
import {Check,Clipboard,LoaderCircle} from 'lucide-react';
import './animated-otp.css';

export function otpWasRejected(message:string){return /invalid (?:or expired )?(?:verification )?code|incorrect (?:verification )?code|too many incorrect attempts|(?:verification |otp )?code (?:has )?expired/i.test(message);}
export function verifiedTransition(){return new Promise<void>(resolve=>window.setTimeout(resolve,window.matchMedia('(prefers-reduced-motion: reduce)').matches?180:1150));}
export default function AnimatedOtp({value,onChange,busy=false,verified=false,rejected=0,label='Verification code'}:{value:string;onChange:(value:string)=>void;busy?:boolean;verified?:boolean;rejected?:number;label?:string}){
 const id=useId(),input=useRef<HTMLInputElement>(null),[focus,setFocus]=useState(false),[pasteError,setPasteError]=useState('');
 const digits=value.replace(/\D/g,'').slice(0,6);
 const update=(raw:string)=>{setPasteError('');onChange(raw.replace(/\D/g,'').slice(0,6));};
 async function paste(){try{const raw=await navigator.clipboard.readText();if(busy||verified||input.current?.disabled)return;const code=raw.trim().match(/^\d{6}$/)?.[0];if(!code){setPasteError('Copy the six-digit code, then paste again.');return;}update(code);input.current?.focus();}catch{setPasteError('Press and hold the code field to paste.');input.current?.focus();}}
 return <div className="jb-otp" data-verified={verified} data-busy={busy} data-invalid={rejected>0&&!verified}>
 <label htmlFor={id} className="jb-otp-label">{label}</label>
 <div className="jb-otp-stage">
 <div className="jb-otp-motion" key={rejected} data-rejected={rejected>0} aria-hidden="true">
 <div className="jb-otp-cells">{Array.from({length:6},(_,i)=><span key={i} className="jb-otp-cell" data-active={focus&&!busy&&i===Math.min(digits.length,5)} data-filled={Boolean(digits[i])}>{digits[i]&&<span key={digits[i]} className="jb-otp-digit">{digits[i]}</span>}</span>)}</div>
 </div>
 <input ref={input} id={id} className="jb-otp-input" aria-label={label} aria-invalid={rejected>0&&!verified} autoComplete="one-time-code" inputMode="numeric" type="text" pattern="[0-9]{6}" required maxLength={6} value={digits} disabled={busy||verified} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} onChange={e=>update(e.target.value)} onPaste={e=>{const raw=e.clipboardData.getData('text');const code=raw.replace(/\D/g,'');if(code.length===6){e.preventDefault();update(code);}}}/>
 {verified&&<div className="jb-otp-success" role="status"><span className="jb-otp-liquid" aria-hidden="true"/><span className="jb-otp-success-content"><Check size={23} strokeWidth={2.8}/>Verified</span></div>}
 </div>
 {!verified&&<div className="jb-otp-actions"><button type="button" className="jb-otp-paste" disabled={busy} onClick={()=>void paste()}><Clipboard size={15}/>Paste code</button>{busy&&<span role="status" className="jb-otp-checking"><LoaderCircle size={15}/>Checking…</span>}</div>}
 {pasteError&&!verified&&<span className="jb-otp-help" role="status">{pasteError}</span>}
 </div>;
}
