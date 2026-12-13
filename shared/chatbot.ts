
export type Topic={id:string;label:string;answer:string;enabled:boolean;children:Topic[]};
export type ChatConfig={enabled:boolean;name:string;welcome:string;typingMs:number;topics:Topic[]};
export const statuses=['Pending','In review','Resolved','Closed'] as const;
const topic=(id:string,label:string,answer='',children:Topic[]=[]):Topic=>({id,label,answer,enabled:true,children});
export const defaultChat:ChatConfig={enabled:true,name:'Jame',welcome:"Hi! I'm Jame, your little floral assistant. What would you like to talk about?",typingMs:950,topics:[
topic('order','How to order','Visit our shop, choose your bouquet and size, then proceed to checkout.'),
topic('issues','Order issues','What kind of issue are you facing?',[topic('delivery','Delivery issues','Select your delivery issue.',[topic('delay','Delivery delay','Check Track Order for the latest update. If you still need help, submit a complaint.'),topic('return','Delivery return','Tell us what happened so our support team can check.'),topic('damage','Damaged product','Report damaged or incorrect items within 48 hours of delivery. Keep your uninterrupted unboxing video for verification.')]),topic('cancel','Order cancellation','Cancellation eligibility depends on your order status. Check your order details for available actions.')]),
topic('payment','Payment & refunds','Choose a topic.',[topic('methods','Payment methods','Available payment methods are shown at checkout.'),topic('refund','Refund status','Check your order details or submit a complaint for assistance.')]),
topic('products','Product enquiries','How can we help?',[topic('custom','Custom bouquets','Visit the custom bouquet section to explore available options.'),topic('stock','Product availability','Current availability is shown in our shop.')])]};
function bounded(v:unknown,max:number,min=0){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw Error('Invalid text');return v.trim();}
export function validateChat(input:any):ChatConfig{
 if(!input||typeof input.enabled!=='boolean'||!Number.isInteger(input.typingMs)||input.typingMs<300||input.typingMs>3000)throw Error('Invalid settings');
 const ids=new Set<string>();let count=0;
 function walk(nodes:any,depth:number):Topic[]{if(!Array.isArray(nodes)||depth>20||nodes.length>100)throw Error('Invalid topic tree');return nodes.map(n=>{if(!n||typeof n.enabled!=='boolean'||++count>500)throw Error('Invalid topic');const id=bounded(n.id,80,1);if(!/^[a-zA-Z0-9_-]+$/.test(id)||ids.has(id))throw Error('Duplicate or invalid topic ID');ids.add(id);return {id,label:bounded(n.label,100,1),answer:bounded(n.answer,3000),enabled:n.enabled,children:walk(n.children,depth+1)};});}
 return {enabled:input.enabled,name:bounded(input.name,40,1),welcome:bounded(input.welcome,1000,1),typingMs:input.typingMs,topics:walk(input.topics,0)};
}
export function publicChat(c:ChatConfig):ChatConfig{const filter=(nodes:Topic[]):Topic[]=>nodes.filter(n=>n.enabled).map(n=>({...n,children:filter(n.children)}));return {...c,topics:filter(c.topics)};}
export function resolvePath(topics:Topic[],ids:string[]):Topic[]{const path:Topic[]=[];let nodes=topics;for(const id of ids){const n=nodes.find(x=>x.id===id&&x.enabled);if(!n)throw Error('Topic no longer available');path.push(n);nodes=n.children;}return path;}

// Reconcile an open conversation against the latest published tree, never stale child objects.
export function refreshTopicPath(topics:Topic[],ids:string[]):Topic[]{const result:Topic[]=[];let nodes=topics;for(const id of ids){const next=nodes.find(t=>t.id===id&&t.enabled);if(!next)break;result.push(next);nodes=next.children;}return result;}
