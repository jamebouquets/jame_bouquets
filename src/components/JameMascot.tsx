import {useId} from 'react';
export default function JameMascot({expression}:{expression:'thinking'|'sad'}){
 const id=useId();
 return <svg className="jb-chat-face" viewBox="0 0 120 120" role="img" aria-label={'Jame — '+expression}>
 <defs><radialGradient id={id+'r'} cx="32%" cy="22%" r="85%"><stop stopColor="#ff9b83"/><stop offset=".45" stopColor="#ff5147"/><stop offset="1" stopColor="#c72b22"/></radialGradient><radialGradient id={id+'o'} cx="32%" cy="22%" r="85%"><stop stopColor="#ffd36a"/><stop offset=".5" stopColor="#ff9b06"/><stop offset="1" stopColor="#df6900"/></radialGradient><radialGradient id={id+'f'} cx="34%" cy="22%" r="85%"><stop stopColor="#fff2cf"/><stop offset=".65" stopColor="#ffdc9c"/><stop offset="1" stopColor="#eeb46a"/></radialGradient></defs>
 {[0,60,120,180,240,300].map((angle,i)=><g key={angle} transform={'rotate('+angle+' 60 60)'}><ellipse cx="60" cy="28" rx="23" ry="26" fill={'url(#'+id+(i%2?'o':'r')+')'}/><path d="M43 23 Q46 9 60 8 Q51 12 48 26Z" fill="white" opacity=".44"/></g>)}
 <circle cx="60" cy="60" r="29" fill={'url(#'+id+'f)'} stroke="#b75d2a" strokeOpacity=".24"/><path d="M39 48 Q42 37 54 35" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" opacity=".65"/>
 <ellipse cx="43" cy="70" rx="6.5" ry="3.8" fill="#f58b88"/><ellipse cx="77" cy="70" rx="6.5" ry="3.8" fill="#f58b88"/>
 {[49,71].map(x=><g key={x}><ellipse cx={x} cy="57" rx="5.2" ry={expression==='sad'?5.8:7} fill="#251711"/><circle cx={x+(expression==='thinking'?1.6:-1.6)} cy={expression==='thinking'?53:54} r="1.9" fill="white"/><circle cx={x+1.5} cy="60" r=".8" fill="white" opacity=".8"/></g>)}
 {expression==='thinking'?<><path d="M43 47 Q49 44 54 47 M66 46 Q71 42 76 44" stroke="#80502b" strokeWidth="1.8" fill="none" strokeLinecap="round"/><path d="M59 72 Q64 69 67 72" stroke="#573323" strokeWidth="2.5" fill="none" strokeLinecap="round"/></>:<><path d="M43 49 Q49 48 54 44 M66 44 Q71 48 77 49" stroke="#80502b" strokeWidth="2" fill="none" strokeLinecap="round"/><path d="M53 76 Q60 67 67 76" stroke="#573323" strokeWidth="2.6" fill="none" strokeLinecap="round"/></>}
 </svg>
}
