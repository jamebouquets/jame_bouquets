
export type Topic={action?:ChatAction;extraActions?:ChatAction[];id:string;label:string;answer:string;enabled:boolean;children:Topic[]};
export type ChatConfig={multiButtons?:true;actionVersion?:1;enabled:boolean;name:string;welcome:string;typingMs:number;topics:Topic[]};
export const statuses=['Pending','In review','Resolved','Closed'] as const;
const topic=(id:string,label:string,answer='',children:Topic[]=[]):Topic=>({id,label,answer,enabled:true,children});
export const defaultChat:ChatConfig={multiButtons:true,actionVersion:1,enabled:true,name:'Jame',welcome:"Hi! I'm Jame, your little floral assistant. What would you like to talk about?",typingMs:950,topics:[
{...topic('order','How to order','Choose your bouquet and size, add it to your bag, then proceed to checkout.'),action:{label:'Shop Now',url:'/all-products'}},
topic('issues','Order issues','What kind of issue are you facing?',[topic('delivery','Delivery issues','Select your delivery issue.',[topic('delay','Delivery delay','Check Track Order for the latest update. If you still need help, submit a complaint.'),topic('return','Delivery return','Tell us what happened so our support team can check.'),topic('damage','Damaged product','Report damaged or incorrect items within 48 hours of delivery. Keep your uninterrupted unboxing video for verification.')]),topic('cancel','Order cancellation','Cancellation eligibility depends on your order status. Check your order details for available actions.')]),
topic('payment','Payment & refunds','Choose a topic.',[topic('methods','Payment methods','Available payment methods are shown at checkout.'),topic('refund','Refund status','Check your order details or submit a complaint for assistance.')]),
topic('products','Product enquiries','How can we help?',[topic('custom','Custom bouquets','Visit the custom bouquet section to explore available options.'),topic('stock','Product availability','Current availability is shown in our shop.')])]};
function bounded(v:unknown,max:number,min=0){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw Error('Invalid text');return v.trim();}
export function validateChat(input:any):ChatConfig{
 if(!input||typeof input.enabled!=='boolean'||!Number.isInteger(input.typingMs)||input.typingMs<300||input.typingMs>3000)throw Error('Invalid settings');
 const ids=new Set<string>();let count=0;
 function walk(nodes:any,depth:number):Topic[]{if(!Array.isArray(nodes)||depth>20||nodes.length>100)throw Error('Invalid topic tree');return nodes.map(n=>{if(!n||typeof n.enabled!=='boolean'||++count>500)throw Error('Invalid topic');const id=bounded(n.id,80,1);if(!/^[a-zA-Z0-9_-]+$/.test(id)||ids.has(id))throw Error('Duplicate or invalid topic ID');ids.add(id);
 const extra=n.extraActions??[];
 if(!Array.isArray(extra)||extra.length>=MAX_BUTTONS)throw Error('Invalid button count');
 const actions=(n.action==null?extra:[n.action,...extra]).map((raw:unknown,index:number)=>{
   const action=validAction(raw);
   if(!action)throw Error('Enter button text and a valid shop path or HTTPS link for '+String(n.label).slice(0,100)+' (button '+(index+1)+')');
   return action;
 });
 return {id,...(actions.length?{action:actions[0]}:{}),...(actions.length>1?{extraActions:actions.slice(1)}:{}),label:bounded(n.label,100,1),answer:bounded(n.answer,3000),enabled:n.enabled,children:walk(n.children,depth+1)};});}
 return {multiButtons:true,actionVersion:1,enabled:input.enabled,name:bounded(input.name,40,1),welcome:bounded(input.welcome,1000,1),typingMs:input.typingMs,topics:walk(input.topics,0)};
}
export function publicChat(c:ChatConfig):ChatConfig{const filter=(nodes:Topic[]):Topic[]=>nodes.filter(n=>n.enabled).map(n=>({...n,children:filter(n.children)}));return {...c,topics:filter(c.topics)};}
export function resolvePath(topics:Topic[],ids:string[]):Topic[]{const path:Topic[]=[];let nodes=topics;for(const id of ids){const n=nodes.find(x=>x.id===id&&x.enabled);if(!n)throw Error('Topic no longer available');path.push(n);nodes=n.children;}return path;}

export type ChatAction={label:string;url:string};
const shopOrigin='https://jamebouquets.in';
export function actionDestination(value:string):string|null {
  if(typeof value!=='string')return null;
  const raw=value.trim();
  if(!raw||raw.length>1000||/[\\\x00-\x1f\x7f]/.test(raw)||raw.startsWith('//'))return null;
  if(!raw.startsWith('/')&&!/^https:\/\/[^/]/i.test(raw))return null;
  try{
    const url=new URL(raw,shopOrigin);
    if(url.protocol!=='https:'||url.username||url.password)return null;
    if(url.origin!==shopOrigin)return url.href;
    if(url.pathname.startsWith('//'))return null;
    return url.pathname+url.search+url.hash;
  }catch{return null;}
}

export function validAction(action:unknown):ChatAction|null {
  if(!action||typeof action!=='object')return null;
  const {label,url}=action as ChatAction;
  const destination=actionDestination(url);
  if(typeof label!=='string'||!label.trim()||label.trim().length>40||!destination||destination.length>1000)return null;
  return {label:label.trim(),url:destination};
}

// Seed the shop shortcut only for pre-button configurations. Publishing persists
// the version even when the owner removes the shortcut or the entire topic.
export function savedChat(input:unknown):ChatConfig {
  const c=validateChat(input);
  if((input as ChatConfig).actionVersion===1)return c;
  const nodes:Topic[]=[];
  function visit(list:Topic[]){for(const n of list){nodes.push(n);visit(n.children);}}
  visit(c.topics);
  const existing=nodes.find(n=>/^how (?:to|do i|can i) (?:place an )?order\??$/i.test(n.label));
  if(existing)existing.action??={label:'Shop Now',url:'/all-products'};
  else if(nodes.length<500&&c.topics.length<100&&!nodes.some(n=>n.id==='order')){
    c.topics.unshift(structuredClone(defaultChat.topics[0]));
  }
  return c;
}

// Keep the first action in its original field for existing storefronts.
export const MAX_BUTTONS=10;
export function replyActions(topic:Topic):ChatAction[]{
  return [...(topic.action?[topic.action]:[]),...(topic.extraActions??[])];
}
export function withReplyActions(topic:Topic,actions:ChatAction[]):Topic{
  const [action,...extra]=actions;
  return {...topic,action,extraActions:extra.length?extra:undefined};
}
