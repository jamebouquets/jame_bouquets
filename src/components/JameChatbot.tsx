
import {useEffect,useRef,useState} from 'react';
import type {ChatConfig,Topic} from '../../shared/chatbot';
import {chatRequest} from '../services/chatbot';
import './jame-chatbot.css';
import JameMascot from './JameMascot';
type Message={who:'bot'|'user';text:string};
type Complaint={reference:string;message:string;status:string;reply?:string};
export default function JameChatbot({android,customerKey,onSignIn,hidden=false}:{android:boolean;customerKey?:string;onSignIn:()=>void;hidden?:boolean}){
 const [config,setConfig]=useState<ChatConfig|null>(null),[open,setOpen]=useState(false),[path,setPath]=useState<Topic[]>([]),[messages,setMessages]=useState<Message[]>([]),[typing,setTyping]=useState(false),[form,setForm]=useState(false),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[history,setHistory]=useState<Complaint[]|null>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null),scroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{let live=true;chatRequest<ChatConfig>('/chatbot').then(c=>{if(live)setConfig(c)}).catch(()=>{});return()=>{live=false;if(timer.current)clearTimeout(timer.current)}},[]);
 useEffect(()=>{scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'})},[messages,typing,form,history]);
 useEffect(()=>{setHistory(null);setDraft('');setError('');setForm(false);setPath([]);setMessages([]);setTyping(false);if(timer.current)clearTimeout(timer.current)},[customerKey]);
 if(!config?.enabled)return null;
 const expression=typing||busy?'thinking':form?'sad':'happy';
 const options=path.length?path[path.length-1].children:config.topics;
 function choose(t:Topic){if(typing||!config)return;setForm(false);setHistory(null);setPath(p=>[...p,t]);setMessages(m=>[...m,{who:'user',text:t.label}]);setTyping(true);timer.current=setTimeout(()=>{setMessages(m=>[...m,{who:'bot',text:t.answer|| (t.children.length?'Please select a topic.':'Need more help? Submit a complaint below.')}]);setTyping(false)},config.typingMs);}
 function reset(){if(timer.current)clearTimeout(timer.current);setTyping(false);setPath([]);setMessages([]);setForm(false);setHistory(null);setError('');}
 async function send(){if(busy||draft.trim().length<5)return;setBusy(true);setError('');try{const r=await chatRequest<{reference:string}>('/chatbot/complaints','POST',{message:draft,path:path.map(t=>t.id)});setMessages(m=>[...m,{who:'user',text:draft},{who:'bot',text:'Your complaint has been submitted. Reference: '+r.reference+'. Our support team will review it.'}]);setDraft('');setForm(false);}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function showHistory(){setError('');try{setHistory(await chatRequest<Complaint[]>('/chatbot/complaints'));setForm(false)}catch(e){setError((e as Error).message)}}
 return <div className="jb-chat-root" hidden={hidden} style={{bottom:android?'calc(88px + env(safe-area-inset-bottom, 0px))':'calc(22px + env(safe-area-inset-bottom, 0px))'}}>
 {open?<section className="jb-chat-window" aria-label="Jame Bouquets chatbot"><header>{expression==='happy'?<img className="jb-chat-face" src="/jame-chatbot.webp" alt="Jame smiling"/>:<JameMascot expression={expression}/>} <div><strong>{config.name}</strong><small><i/> Online · Automated assistant</small></div><button aria-label="Close chat" onClick={()=>setOpen(false)}>×</button></header>
 <div className="jb-chat-scroll" ref={scroll} aria-live="polite"><p className="jb-chat-bot">{config.welcome}</p>{messages.map((m,i)=><p key={i} className={'jb-chat-'+m.who}>{m.text}</p>)}{typing&&<div className="jb-chat-bot jb-chat-typing" aria-label="Jame is typing"><i/><i/><i/></div>}
 {!typing&&!form&&!history&&<div className="jb-chat-options">{options.map(t=><button key={t.id} onClick={()=>choose(t)}>{t.label}<span>›</span></button>)}<button onClick={()=>{setForm(true);setError('');setMessages(m=>[...m,{who:'user',text:'My issue is not listed'},{who:'bot',text:'I’m sorry I couldn’t find your issue. Tell me what happened and our team will help.'}])}}>My issue is not listed</button></div>}
 {form&&<div className="jb-chat-form">{customerKey?<><label htmlFor="jb-complaint">Describe your issue</label><textarea id="jb-complaint" maxLength={2000} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Please do not include passwords or payment details."/><button disabled={busy||draft.trim().length<5} onClick={send}>{busy?'Submitting…':'Submit complaint'}</button></>:<><p>Please sign in to submit a complaint.</p><button onClick={onSignIn}>Sign in</button></>}</div>}
 {history&&<div>{history.length===0?<p>No complaints yet.</p>:history.map(c=><article key={c.reference} className="jb-chat-bot"><strong>{c.reference} · {c.status}</strong><p>{c.message}</p>{c.reply&&<p>Support: {c.reply}</p>}</article>)}</div>}
 {error&&<p role="alert" className="jb-chat-error">{error}</p>}</div>
 <footer>{path.length>0&&<button disabled={typing||busy} onClick={()=>{setPath(p=>p.slice(0,-1));setForm(false);setHistory(null);setError('')}}>← Back</button>}<button disabled={busy} onClick={reset}>Main menu</button>{customerKey&&<button disabled={typing||busy} onClick={showHistory}>My complaints</button>}</footer></section>:<button className="jb-chat-launch" aria-label="Open Jame chatbot" onClick={()=>{setOpen(true);chatRequest<ChatConfig>('/chatbot').then(setConfig).catch(()=>{})}}><span className="jb-chat-thought" aria-hidden="true">Need a little help?</span><img src="/jame-chatbot.webp" alt="Jame"/></button>}</div>
}
