import {useEffect,useRef,useState} from 'react';
import {Phone,Video,X,Send,ChevronUp,ChevronLeft,MoreVertical,Check,MessageCircle} from 'lucide-react';
import type {ChatConfig,Topic} from '../../shared/chatbot';
import {chatRequest} from '../services/chatbot';
import './jame-chatbot.css';
const mascotUrls = {
 happy:'https://res.cloudinary.com/jamebouquets/image/upload/c_pad,w_256,h_256,b_transparent,f_webp,q_auto:best/v1797147044/ChatGPT_Image_Dec_13_2026_01_00_29_PM-1.png',
 sad:'https://res.cloudinary.com/jamebouquets/image/upload/c_pad,w_256,h_256,b_transparent,f_webp,q_auto:best/v1797147044/ChatGPT_Image_Dec_13_2026_01_00_30_PM-3.png',
 thinking:'https://res.cloudinary.com/jamebouquets/image/upload/c_pad,w_256,h_256,b_transparent,f_webp,q_auto:best/v1797147043/ChatGPT_Image_Dec_13_2026_01_00_29_PM-2.png',
} as const;
function MascotImage({expression='happy',profile=false}:{expression?:keyof typeof mascotUrls;profile?:boolean}){
 return <img key={expression} className={profile?'jb-chat-face':'jb-chat-launch-face'} src={mascotUrls[expression]} alt={'Jame — '+expression} width={256} height={256} onError={e=>{if(!e.currentTarget.src.endsWith('/jame-chatbot.webp'))e.currentTarget.src='/jame-chatbot.webp'}}/>;
}

type Message={who:'bot'|'user';text:string;time:string};
type Complaint={reference:string;message:string;status:string;reply?:string};
const stamp=()=>new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
const msg=(who:Message['who'],text:string):Message=>({who,text,time:stamp()});
export default function JameChatbot({android,customerKey,onSignIn,hidden=false}:{android:boolean;customerKey?:string;onSignIn:()=>void;hidden?:boolean}){
 const [config,setConfig]=useState<ChatConfig|null>(null),[open,setOpen]=useState(false),[path,setPath]=useState<Topic[]>([]),[messages,setMessages]=useState<Message[]>([]),[typing,setTyping]=useState(false),[form,setForm]=useState(false),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[history,setHistory]=useState<Complaint[]|null>(null),[picker,setPicker]=useState(false),[menu,setMenu]=useState(false),[notice,setNotice]=useState('');
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),scroll=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),generation=useRef(0),started=useRef(false);
 useEffect(()=>{Object.values(mascotUrls).forEach(src=>{const image=new Image();image.src=src;})},[]);
 useEffect(()=>{let live=true;chatRequest<ChatConfig>('/chatbot').then(c=>{if(live)setConfig(c)}).catch(()=>{});return()=>{live=false;if(timer.current)clearTimeout(timer.current);generation.current++}},[]);
 useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})},[messages,typing,form,history,busy,open]);
 useEffect(()=>{generation.current++;started.current=false;setHistory(null);setDraft('');setError('');setForm(false);setPath([]);setMessages([]);setTyping(false);setBusy(false);setPicker(false);setMenu(false);setNotice('');if(timer.current)clearTimeout(timer.current)},[customerKey]);
 useEffect(()=>{if(!open||!config?.enabled||started.current)return;started.current=true;setTyping(true);timer.current=setTimeout(()=>{setMessages([msg('bot',config.welcome)]);setTyping(false)},Math.max(1000,Math.min(1500,config.typingMs)));},[open,config,customerKey]);
 useEffect(()=>{if(form&&!typing&&open&&customerKey)input.current?.focus()},[form,typing,open,customerKey]);
 if(!config?.enabled)return null;
 const expression=typing||busy?'thinking':form?'sad':'happy';
 const options=path.length?path[path.length-1].children:config.topics;
 function reply(text:string,after?:()=>void){if(!config)return;setTyping(true);timer.current=setTimeout(()=>{setMessages(m=>[...m,msg('bot',text)]);setTyping(false);after?.()},config.typingMs);}
 function choose(t:Topic){if(typing||busy)return;setPicker(false);setForm(false);setHistory(null);setNotice('');setPath(p=>[...p,t]);setMessages(m=>[...m,msg('user',t.label)]);reply(t.answer||(t.children.length?'Please select a topic.':'Is there anything else I can help with?'));}
 function other(){if(typing||busy)return;setPicker(false);setHistory(null);setError('');setNotice('');setMessages(m=>[...m,msg('user','Other Issue')]);reply('I’m sorry I couldn’t find your issue. Tell me what happened and our team will help.',()=>setForm(true));}
 function reset(){if(busy)return;if(timer.current)clearTimeout(timer.current);started.current=true;setTyping(false);setPath([]);setMessages([]);setForm(false);setHistory(null);setError('');setDraft('');setPicker(false);setMenu(false);setNotice('');if(config){setTyping(true);timer.current=setTimeout(()=>{setMessages([msg('bot',config.welcome)]);setTyping(false)},Math.max(1000,Math.min(1500,config.typingMs)));}}
 async function send(){if(busy||typing||!customerKey||draft.trim().length<5)return;const epoch=generation.current,text=draft.trim();setBusy(true);setError('');setDraft('');setMessages(m=>[...m,msg('user',text)]);try{const r=await chatRequest<{reference:string}>('/chatbot/complaints','POST',{message:text,path:path.map(t=>t.id)});if(epoch!==generation.current)return;setForm(false);reply('Your complaint has been submitted. Reference: '+r.reference+'. Our support team will review it.');}catch(e){if(epoch!==generation.current)return;setMessages(m=>m.slice(0,-1));setDraft(text);setError((e as Error).message)}finally{if(epoch===generation.current)setBusy(false)}}
 async function showHistory(){setMenu(false);setPicker(false);setError('');const epoch=generation.current;try{const h=await chatRequest<Complaint[]>('/chatbot/complaints');if(epoch!==generation.current)return;setHistory(h);setForm(false)}catch(e){if(epoch===generation.current)setError((e as Error).message)}}
 function back(){setPicker(false);setHistory(null);setForm(false);setError('');setPath(p=>p.slice(0,-1));}
 return <div className="jb-chat-root" hidden={hidden} style={{bottom:android?'calc(88px + env(safe-area-inset-bottom, 0px))':'calc(22px + env(safe-area-inset-bottom, 0px))'}}>
 {open?<section className="jb-chat-window jb-chat-messenger" aria-label="Jame Bouquets chatbot"><header>
 <MascotImage expression={expression} profile/>
 <div className="jb-chat-profile"><strong>{config.name}</strong><small>{typing||busy?'typing…':<><i/> Online · Automated assistant</>}</small></div>
 <button type="button" className="jb-chat-header-action" aria-label="Voice call (unavailable)" title="Voice calls are not available" onClick={()=>setNotice('Voice calls are not available. You can chat with Jame here.')}><Phone size={18}/></button>
 <button type="button" className="jb-chat-header-action" aria-label="Video call (unavailable)" title="Video calls are not available" onClick={()=>setNotice('Video calls are not available. You can chat with Jame here.')}><Video size={20}/></button>
 <button type="button" className="jb-chat-header-action" aria-label="Chat menu" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}><MoreVertical size={19}/></button>
 <button type="button" className="jb-chat-header-action" aria-label="Close chat" onClick={()=>{setOpen(false);setPicker(false);setMenu(false)}}><X size={19}/></button></header>
 {menu&&<div className="jb-chat-menu"><button disabled={busy} onClick={reset}>Main menu</button>{customerKey&&<button disabled={busy||typing} onClick={showHistory}>My complaints</button>}</div>}
 <div className="jb-chat-scroll" ref={scroll} aria-live="polite"><div className="jb-chat-day">Today</div><div className="jb-chat-disclosure">You are chatting with an automated assistant.</div>
 {messages.map((m,i)=><div key={i} className={'jb-chat-'+m.who}><span>{m.text}</span><small className="jb-chat-time">{m.time}{m.who==='user'&&<Check size={12} aria-hidden="true"/>}</small></div>)}
 {(typing||busy)&&<div className="jb-chat-bot jb-chat-typing" aria-label="Jame is typing"><i/><i/><i/></div>}
 {form&&!customerKey&&<div className="jb-chat-bot">Please sign in to submit a complaint. <button className="jb-chat-signin" onClick={onSignIn}>Sign in</button></div>}
 {history&&<div>{history.length===0?<p>No complaints yet.</p>:history.map(c=><article key={c.reference} className="jb-chat-bot"><strong>{c.reference} · {c.status}</strong><p>{c.message}</p>{c.reply&&<p>Support: {c.reply}</p>}</article>)}</div>}
 {notice&&<p role="status" className="jb-chat-disclosure">{notice}</p>}{error&&<p role="alert" className="jb-chat-error">{error}</p>}</div>
 {picker&&!form&&!typing&&!busy&&<div className="jb-chat-picker"><div className="jb-chat-picker-title">{path.length>0&&<button aria-label="Previous topics" onClick={()=>setPath(p=>p.slice(0,-1))}><ChevronLeft size={18}/></button>}<strong>{path.at(-1)?.label||'Choose a topic'}</strong><button aria-label="Close topics" onClick={()=>setPicker(false)}><X size={17}/></button></div><div className="jb-chat-options">{options.map(t=><button key={t.id} onClick={()=>choose(t)}>{t.label}<span>›</span></button>)}<button onClick={other}>Other Issue<span>›</span></button>{path.length>0&&<button onClick={reset}>Main menu</button>}</div></div>}
 <footer className="jb-chat-composer">{(form||history||path.length>0)&&<button type="button" className="jb-chat-back" aria-label="Go back" disabled={typing||busy} onClick={back}><ChevronLeft size={20}/></button>}
 {form&&customerKey?<form onSubmit={e=>{e.preventDefault();void send()}}><textarea ref={input} rows={1} maxLength={2000} aria-label="Type your complaint" placeholder="Type your message..." value={draft} disabled={busy||typing} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/><button className="jb-chat-send" type="submit" aria-label="Send complaint" disabled={busy||typing||draft.trim().length<5}><Send size={19}/></button></form>:<><button type="button" className="jb-chat-compose-placeholder" aria-label="Type your message, choose a topic" aria-expanded={picker} disabled={typing||busy} onClick={()=>{setHistory(null);setForm(false);setPicker(v=>!v)}}><MessageCircle size={17}/><span>Type your message...</span><ChevronUp size={17}/></button><button type="button" className="jb-chat-send" aria-label="Choose message" disabled={typing||busy} onClick={()=>{setHistory(null);setForm(false);setPicker(v=>!v)}}><Send size={19}/></button></>}</footer>
 </section>:<button className="jb-chat-launch" aria-label="Open Jame chatbot" onClick={()=>{setOpen(true);chatRequest<ChatConfig>('/chatbot').then(setConfig).catch(()=>{})}}><span className="jb-chat-thought" aria-hidden="true">Need a little help?</span><MascotImage/></button>}</div>
}
