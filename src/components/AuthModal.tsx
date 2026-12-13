import {validIndianMobile,validSignupEmail,validEmail} from '../../shared/customerInputValidation';
import {useState,useEffect,useRef,type FormEvent} from 'react';
import {X,Eye,EyeOff,CheckCircle2,XCircle} from 'lucide-react';
import {signupPasswordRules,validSignupPassword} from '../../shared/signupPassword';
import PasswordRecovery from './PasswordRecovery';
import AnimatedOtp,{otpWasRejected,verifiedTransition} from './AnimatedOtp';
import {SIGNUP_CONSENT_VERSION} from '../../shared/signupConsent';
import type {UserAccount} from '../types';
import './auth-glass.css';
import { API_URL } from '../services/apiBase';
import {isAndroidStorefront} from '../services/appAppearance';

interface AuthModalProps {
  isOpen: boolean;
  standalone?: boolean;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onLoginSuccess: (user: UserAccount) => void;
  onAdminLoginSuccess: () => void;
  onRegisterSuccess: (user: UserAccount) => void;
  onOpenPolicy?: (policy: 'terms'|'privacy') => void;
}

type Step='login'|'register'|'otp'|'password'|'details'|'recover';
type Reply={user?:UserAccount & {needsBasicDetails?:boolean};role?:string;email?:string;verificationToken?:string;created?:boolean};
class OwnerMfaRequired extends Error { constructor(message:string,readonly requiresPin:boolean){super(message);} }
class AccountExists extends Error {
  constructor(message:string,readonly email?:string){super(message);}
}
async function post(path:string,body:object):Promise<Reply>{
  const res=await fetch(API_URL+'/api/'+path,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json','X-JG-Client':'1'},body:JSON.stringify(body)});
  const data=await res.json().catch(()=>({}));
  if(res.status===401 && data.code==="OWNER_MFA_REQUIRED")throw new OwnerMfaRequired(data.error,Boolean(data.requiresPin));
  if(res.status===409 && data.code==="ACCOUNT_EXISTS")throw new AccountExists(data.error,data.email);
  if(!res.ok||data.success===false)throw Error(data.error||'Request failed. Please try again.');
  return data;
}
type GoogleId={initialize:(opts:{client_id:string;callback:(value:{credential:string})=>void})=>void;renderButton:(el:HTMLElement,opts:object)=>void};
type NativeGoogleBridge={postMessage:(message:string)=>void;onmessage:((event:{data:string})=>void)|null};
let googleScript:Promise<void>|undefined;
function loadGoogleScript(){
  if((window as any).google?.accounts?.id)return Promise.resolve();
  if(!googleScript)googleScript=new Promise<void>((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
    script.onload=()=>resolve();script.onerror=()=>{script.remove();googleScript=undefined;reject(Error('Google sign-in could not load.'));};
    document.head.append(script);
  });
  return googleScript;
}
function GoogleButton({onCredential,onError,busy}:{onCredential:(value:string)=>void;onError:(message:string)=>void;busy:boolean}){
  const host=useRef<HTMLDivElement>(null),callback=useRef(onCredential),error=useRef(onError);
  callback.current=onCredential;error.current=onError;
  const [ready,setReady]=useState(false),[clientId,setClientId]=useState(''),[pending,setPending]=useState(false);
  const bridge=(window as Window & {JameGoogle?:NativeGoogleBridge}).JameGoogle;
  const android=isAndroidStorefront();
  useEffect(()=>{
    let active=true;
    async function load(){
      if(android&&!bridge)return;
      const response=await fetch(API_URL+'/api/customers/google-config');
      if(!response.ok)throw Error('Google sign-in is temporarily unavailable.');
      const {clientId}=await response.json();
      if(!active)return;
      if(!clientId)throw Error('Google sign-in is temporarily unavailable. Please use email sign-in.');
      setClientId(clientId);
      if(android){setReady(true);return;}
      await loadGoogleScript();
      const sdk=(window as Window & {google?:{accounts:{id:GoogleId}}}).google?.accounts.id;
      if(!active||!host.current||!sdk)return;
      sdk.initialize({client_id:clientId,callback:({credential})=>{if(active)callback.current(credential);}});
      host.current.replaceChildren();
      sdk.renderButton(host.current,{type:'standard',theme:'outline',size:'large',shape:'pill',logo_alignment:'left',text:'continue_with',width:Math.min(400,Math.floor(host.current.clientWidth)||280)});
      setReady(true);
    }
    void load().catch(e=>{if(active)error.current(e.message);});return()=>{active=false;};
  },[android,bridge]);
  useEffect(()=>{
    if(!bridge)return;
    bridge.onmessage=event=>{
      setPending(false);
      try{const result=JSON.parse(event.data);if(typeof result.credential==='string'&&result.credential)callback.current(result.credential);else if(result.error)error.current(result.error);}
      catch{error.current('Google sign-in could not be completed.');}
    };
    return()=>{bridge.onmessage=null;};
  },[bridge]);
  useEffect(()=>{if(!pending)return;const timer=window.setTimeout(()=>{setPending(false);error.current('Google sign-in did not respond. Try again or use email sign-in.');},60000);return()=>window.clearTimeout(timer);},[pending]);
  if(android)return <><button type="button" className="ag-secondary ag-google" disabled={!ready||busy||pending} onClick={()=>{if(!bridge||!clientId)return;setPending(true);try{bridge.postMessage(JSON.stringify({clientId}));}catch{setPending(false);error.current('Could not open Google sign-in.');}}}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.9z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.6-5l-6.7-5a12.4 12.4 0 0 1-18.5-6.6H5.5v5.2A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.4 27.4a12 12 0 0 1 0-6.8v-5.2H5.5a20 20 0 0 0 0 18l6.9-5.2z"/><path fill="#EA4335" d="M24 12a10.8 10.8 0 0 1 7.7 3l5.8-5.7A19.6 19.6 0 0 0 24 4 20 20 0 0 0 5.5 15.4l6.9 5.2A12.3 12.3 0 0 1 24 12z"/></svg><span>{pending?'Opening Google…':'Continue with Google'}</span></button>{!bridge&&<small>Update the Jame Bouquets app to use Google sign-in. Email login is still available.</small>}</>;
  return <><div ref={host} inert={busy} style={{display:'flex',justifyContent:'center',width:'100%',minWidth:0}}/>{!ready&&<button type="button" disabled className="ag-secondary">Continue with Google · unavailable</button>}</>;
}
export default function AuthModal({isOpen,standalone=false,initialMode='login',onClose,onLoginSuccess,onAdminLoginSuccess,onRegisterSuccess}:AuthModalProps){
  const [step,setStep]=useState<Step>(initialMode),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[otp,setOtp]=useState(''),[proof,setProof]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const passwordRules=signupPasswordRules(password);
  useEffect(()=>{setShowPassword(false)},[step,isOpen]);
  const [name,setName]=useState(''),[phone,setPhone]=useState(''),[remember,setRemember]=useState(false);
  const [owner,setOwner]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[cooldown,setCooldown]=useState(0);
  const [pin,setPin]=useState(''),[requiresPin,setRequiresPin]=useState(false),[trustDevice,setTrustDevice]=useState(false);
  const [existingEmail,setExistingEmail]=useState('');
  const [marketingConsent,setMarketingConsent]=useState(false);
  const [otpVerified,setOtpVerified]=useState(false),[otpRejection,setOtpRejection]=useState(0);
  const normalizedEmail=email.trim().toLowerCase();
  const emailValid=step==='register'?validSignupEmail(normalizedEmail):validEmail(normalizedEmail);
  const phoneValid=validIndianMobile(phone);
  const duplicate=step==='register'&&Boolean(existingEmail)&&existingEmail===normalizedEmail;
  useEffect(()=>{
    setExistingEmail('');
    if(step!=='register'||!isOpen||!validSignupEmail(normalizedEmail))return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const response=await fetch(API_URL+'/api/customers/signup-email',{method:'POST',headers:{'Content-Type':'application/json','X-JG-Client':'1'},body:JSON.stringify({email:normalizedEmail}),signal:controller.signal});
        if(response.ok&&(await response.json()).exists&&!controller.signal.aborted)setExistingEmail(normalizedEmail);
      }catch{/* The signup endpoint also checks before issuing a verification code. */}
    },400);
    return()=>{clearTimeout(timer);controller.abort();};
  },[normalizedEmail,step,isOpen]);
  const lock=useRef(false),dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(standalone)return;const d=dialog.current;if(isOpen&&!d?.open)d?.showModal();return()=>d?.close();},[isOpen,standalone]);
  useEffect(()=>{if(cooldown){const id=setTimeout(()=>setCooldown(cooldown-1),1000);return()=>clearTimeout(id);}},[cooldown]);
  function change(next:Step){setOtpVerified(false);setOtpRejection(0);setStep(next);setError('');setNotice('');setPassword('');setOtp('');setProof('');setMarketingConsent(false);setOwner(false);setPin('');setRequiresPin(false);setTrustDevice(false);}
  // Required declarations are accepted by the explicit signup/submit action; marketing remains independent.
  const consent={adult:true,privacyAccepted:true,termsAccepted:true,version:SIGNUP_CONSENT_VERSION};
  async function run(task:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await task();}catch(e){
    if(e instanceof OwnerMfaRequired){setOwner(true);setRequiresPin(e.requiresPin);setOtp('');setPin('');setError(e.message);}
    else if(e instanceof AccountExists){
      change('login');
      if(e.email)setEmail(e.email);
      if(location.pathname==='/signup')history.replaceState(history.state,'','/login');
      setNotice(e.message);
    }else setError(e instanceof Error?e.message:'Please try again.');
  }finally{lock.current=false;setBusy(false);}}
  function signedIn(data:Reply){
    if(data.role==='admin'){onAdminLoginSuccess();onClose();return;}
    if(!data.user)throw Error('Could not sign in.');
    if(data.user.needsBasicDetails){change('details');return;}
    onLoginSuccess(data.user);onClose();
  }
  async function sendCode(){if(!validSignupEmail(normalizedEmail))throw Error('Please enter a valid email from Gmail, Outlook, Yahoo or Hotmail.');await post('send-otp',{email,consent});setOtpVerified(false);setOtpRejection(0);setOtp('');setCooldown(60);setStep('otp');}
  async function verifyCode(code:string){
    if(!/^\d{6}$/.test(code)||otpVerified)return;
    try{const data=await post('verify-otp',{email,otp:code});if(!data.verificationToken)throw Error('Please verify your email again.');setProof(data.verificationToken);setOtpRejection(0);setOtpVerified(true);await verifiedTransition();setStep('password');setOtp('');setOtpVerified(false);}catch(e){if(e instanceof Error&&otpWasRejected(e.message))setOtpRejection(n=>n+1);throw e;}
  }
  function updateOtp(value:string){
    if(lock.current||otpVerified||value===otp)return;
    setOtp(value);setOtpRejection(0);setError('');
    // Pass the completed code directly, rather than waiting for React state to commit.
    if(/^\d{6}$/.test(value))void run(()=>verifyCode(value));
  }
  function submit(e:FormEvent){e.preventDefault();void run(async()=>{
    if(step==='login')signedIn(await post('customers/login',{email,password,otp,pin,trustDevice,rememberMe:remember}));
    if(step==='register'){if(!validSignupEmail(normalizedEmail))throw Error('Please enter a valid email.');if(proof)setStep('password');else await sendCode();}
    if(step==='otp')await verifyCode(otp);
    if(step==='password'){
      if(!validSignupPassword(password))throw Error('Please meet all password requirements.');
      const data=await post('customers/register',{email,password,verificationToken:proof,consent,marketingConsent,staged:true});
      if(!data.user)throw Error('Account creation failed.');
      change('details');setNotice('Account created successfully.');
    }
    if(step==='details'){if(!phoneValid)throw Error('Please enter a valid number.');const data=await post('customers/basic-details',{name,phone,consent});if(!data.user)throw Error('Could not save your details.');onRegisterSuccess(data.user);signedIn(data);}
  });}
  const policy=<p id="ag-signup-terms" className="ag-signup-terms">By {step==='details'?'submitting your details':'creating an account'}, you confirm that you are 18 or older and agree to the <a href="/?policy=terms" target="_blank" rel="noreferrer">Terms and Conditions</a> and <a href="/?policy=privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</p>;
  const headings={login:'Welcome back',register:'Create an account',otp:'Check your email',password:'Set a password',details:'Your basic details',recover:'Reset your password'};
  const buttons={login:'Sign in',register:'Create account',otp:'Verify code',password:'Set password',details:'Submit',recover:''};
  const scene = <main className="ag-scene"><div className="ag-brand">Jame Bouquets</div><button className="ag-close" aria-label={standalone?'Back to shop':'Close'} disabled={busy} onClick={onClose}><X size={20}/></button>
    {!standalone&&<section className="ag-art" aria-hidden="true" onPointerMove={e=>{if(e.pointerType!=='mouse')return;const el=e.currentTarget,r=el.getBoundingClientRect();el.style.setProperty('--ag-ry',((e.clientX-r.left)/r.width-.5)*12+'deg');el.style.setProperty('--ag-rx',(.5-(e.clientY-r.top)/r.height)*8+'deg');}} onPointerLeave={e=>{e.currentTarget.style.setProperty('--ag-ry','0deg');e.currentTarget.style.setProperty('--ag-rx','0deg');}}><div className="ag-floor-shadow"/><div className="ag-bouquet-perspective"><div className="ag-flower"><img src="https://res.cloudinary.com/ajq29txd/image/upload/v1796336753/red.webp" alt="" draggable={false} decoding="async"/></div></div></section>}
    <section className="ag-panel" data-rejected={error?'true':undefined} data-flow-box="auth.panel">{step==='recover'?<PasswordRecovery initialEmail={email} onBack={()=>change('login')} onDone={address=>{change('login');setEmail(address);setNotice('Password updated. Sign in to continue.');}}/>:<>
    <h1>{headings[step]}</h1>{notice&&<p role="status">{notice}</p>}
    <form onSubmit={submit}><fieldset disabled={busy}>
    {(step==='login'||step==='register')&&<label>Email<span className="jb-field-wrap"><input placeholder="Enter your email" type="email" aria-describedby={duplicate?"signup-email-alert":undefined} aria-invalid={duplicate|| (!!email&&!emailValid)} required autoComplete="email" readOnly={!!proof} value={email} onChange={e=>{setEmail(e.target.value);setOwner(false);setOtp('');setPin('');setRequiresPin(false);}}/>{email&&<span className={'jb-field-icon '+(emailValid&&!duplicate?'is-valid':'is-invalid')} aria-hidden="true">{emailValid&&!duplicate?'✓':'×'}</span>}</span>{email&&!emailValid&&<small className="jb-field-error">Please enter a valid email{step==='register'?' (Gmail, Outlook, Yahoo or Hotmail)':''}.</small>}</label>}
    {duplicate&&<small id="signup-email-alert" className="ag-error" role="alert">An account with this email already exists. <button type="button" className="underline" onClick={()=>{change('login');if(location.pathname==='/signup')history.replaceState(history.state,'','/login');}}>Sign in</button></small>}
    {(step==='login'||step==='password')&&<div className="ag-password-group"><label htmlFor="ag-account-password">Password</label><div className="ag-password-wrap"><input id="ag-account-password" type={showPassword?'text':'password'} required autoComplete={step==='login'?'current-password':'new-password'} minLength={step==='password'?8:1} maxLength={128} aria-describedby={step==='password'?'ag-password-rules':undefined} value={password} onChange={e=>{setPassword(e.target.value);setOwner(false);setOtp('');setPin('');setRequiresPin(false);}}/><button type="button" className="ag-password-toggle" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></div>}
    {step==='password'&&<ul id="ag-password-rules" className="ag-password-rules" aria-label="Password requirements">{passwordRules.map(rule=><li key={rule.id} data-met={rule.met}>{rule.met?<CheckCircle2 size={17} aria-hidden="true"/>:<XCircle size={17} aria-hidden="true"/>}<span className="ag-password-sr">{rule.met?'Met: ':'Not met: '}</span>{rule.label}</li>)}</ul>}
    {step==='login'&&<><div className="ag-row"><label className="ag-check"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Remember me</label><button type="button" onClick={()=>change('recover')}>Forgot password?</button></div>{owner&&<><label>Google Authenticator code<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,''))}/></label>{requiresPin&&<label>Admin security PIN<input required type="password" autoComplete="off" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/></label>}{requiresPin&&<label className="ag-check"><input type="checkbox" checked={trustDevice} onChange={e=>setTrustDevice(e.target.checked)}/>Trust this private device for 30 days</label>}</>}</>}
    {step==='otp'&&<><p>Enter the six-digit code sent to {email}.</p><AnimatedOtp value={otp} busy={busy} verified={otpVerified} rejected={otpRejection} onChange={updateOtp}/><div className="ag-row"><button type="button" disabled={cooldown>0} onClick={()=>void run(sendCode)}>{cooldown?'Resend in '+cooldown+'s':'Resend code'}</button><button type="button" onClick={()=>change('register')}>Change email</button></div></>}
    {step==='details'&&<><label>Your full name<input required minLength={2} maxLength={120} autoComplete="name" value={name} onChange={e=>setName(e.target.value)}/></label><label>Phone number<span className="jb-field-wrap"><input type="tel" placeholder="Enter mobile number" aria-invalid={!!phone&&!phoneValid} required autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)}/>{phone&&<span className={'jb-field-icon '+(phoneValid?'is-valid':'is-invalid')} aria-hidden="true">{phoneValid?'✓':'×'}</span>}</span>{phone&&!phoneValid&&<small className="jb-field-error">Please enter a valid number.</small>}</label></>}
    {step==='register'&&<label className="ag-check"><input type="checkbox" checked={marketingConsent} onChange={e=>setMarketingConsent(e.target.checked)}/><span>I agree to receive exclusive offers, discounts and new arrival updates from Jame Bouquets. (Optional)</span></label>}
    {(step==='register'||step==='details')&&policy}
    {error&&<p className="ag-error" role="alert">{error}</p>}{(step!=='otp'||(!!error&&!busy&&!otpVerified&&otp.length===6))&&<button className="ag-primary" disabled={(step==='otp'&&otp.length!==6)||duplicate||(step==='register'&&!!email&&!emailValid)||(step==='details'&&!!phone&&!phoneValid)||(step==='password'&&!validSignupPassword(password))} type="submit" aria-describedby={step==='register'||step==='details'?'ag-signup-terms':undefined}>{step==='otp'?'Retry verification':busy?'Please wait…':buttons[step]}</button>}
    {(step==='login'||step==='register')&&<><p className="ag-signup-terms">If you are new, continuing with Google creates your account and confirms you are 18 or older and accept the <a href="/?policy=terms" target="_blank" rel="noreferrer">Terms and Conditions</a> and <a href="/?policy=privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</p><GoogleButton busy={busy} onError={setError} onCredential={credential=>void run(async()=>{const data=await post('customers/google',{credential,oneClick:true,consent,marketingConsent:step==='register'&&marketingConsent,rememberMe:remember,intent:step==='register'?'signup':'login'});if(!data.user)throw Error('Google account service is updating. Please try again.');if(data.created)onRegisterSuccess(data.user);signedIn(data);})}/></>}
    </fieldset></form>
    {(step==='login'||step==='register')&&<footer><div className="ag-switch-caption">{step==='login'?'Don’t have an account?':'Already have an account?'}</div><div className="ag-mode-switch" data-mode={step} role="group" aria-label="Account mode"><span className="ag-mode-thumb" aria-hidden="true"/><button type="button" aria-pressed={step==='login'} disabled={busy} onClick={()=>{if(step!=='login'){change('login');if(location.pathname==='/signup')history.replaceState(history.state,'','/login');}}}>Log In</button><button type="button" aria-pressed={step==='register'} disabled={busy} onClick={()=>{if(step!=='register'){change('register');if(location.pathname==='/login')history.replaceState(history.state,'','/signup');}}}>Sign Up</button></div></footer>}
    {step==='password'&&<button disabled={busy} onClick={()=>change('register')}>Start again</button>}</>}</section></main>;
  if(standalone)return <div className="ag-standalone" aria-label="Jame Bouquets account">{scene}</div>;
  return <dialog ref={dialog} className="ag-dialog" aria-label="Jame Bouquets account" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>{scene}</dialog>;
}
