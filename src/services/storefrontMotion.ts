import {productImageUrl} from '../../shared/productImages';
export function flyBouquet(source?:HTMLElement,imageUrl?:string){
 if(!source||window.matchMedia('(prefers-reduced-motion: reduce)').matches||!source.animate)return;
 const cart=document.getElementById('cart-btn');if(!cart)return;
 const from=source.getBoundingClientRect(),to=cart.getBoundingClientRect();if(!to.width||to.bottom<0||to.top>innerHeight)return;
 const x=from.left+from.width/2,y=from.top+from.height/2,dx=to.left+to.width/2-x,dy=to.top+to.height/2-y;
 const icon=document.createElement('span');icon.setAttribute('aria-hidden','true');icon.className='jb-cart-flight';icon.style.left=x+'px';icon.style.top=y+'px';
 const fallback=()=>{icon.replaceChildren(document.createTextNode('💐'));};
 const cardImage=source.closest('.jb-product-card')?.querySelector<HTMLImageElement>('.jb-card-photo');
 const galleryImage=document.querySelector<HTMLImageElement>('#product-page .jb-swipe-photo');
 const rendered=cardImage||galleryImage;
 const thumb=rendered?.complete&&rendered.naturalWidth?rendered.currentSrc:'';
 const url=thumb||(imageUrl?productImageUrl(imageUrl,160):'');
 fallback();
 if(url){const img=document.createElement('img');img.alt='';img.decoding='async';img.onload=()=>{if(icon.isConnected)icon.replaceChildren(img);};img.src=url;if(img.complete&&img.naturalWidth)icon.replaceChildren(img);}
 document.body.append(icon);
 // Quadratic arc bows sideways for nearly vertical flights and upward for horizontal ones.
 const bend=Math.min(170,Math.max(85,Math.hypot(dx,dy)*.32));
 const length=Math.hypot(dx,dy)||1;
 const direction=x>innerWidth*.55?-1:1;
 const cx=dx*.5+direction*Math.abs(dy)/length*bend,cy=dy*.5-Math.abs(dx)/length*bend;
 const frames=Array.from({length:31},(_,i)=>{const t=i/30,k=1-t,px=2*k*t*cx+t*t*dx,py=2*k*t*cy+t*t*dy;
 const scale=t<.18?.82+t*1.6:1.108-(t-.18)*.96;
 return {transform:'translate(-50%,-50%) translate('+px+'px,'+py+'px) scale('+scale+')',opacity:t>.94?(1-t)/.06:1,offset:t};});
 const anim=icon.animate(frames,{duration:1400,easing:'cubic-bezier(.36,.02,.28,1)',fill:'forwards'});
 anim.onfinish=()=>{
  icon.remove();
  if(!cart.isConnected||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const previous of cart.getAnimations())if(previous.id==='jb-bag-follow-through')previous.cancel();
  const reaction=cart.animate([
   {transform:'translateY(0) rotate(0deg) scale(1)',offset:0},
   {transform:'translateY(3px) rotate(-9deg) scale(1.24,.78)',offset:.14,easing:'ease-out'},
   {transform:'translateY(-5px) rotate(7deg) scale(.91,1.16)',offset:.36,easing:'ease-in-out'},
   {transform:'translateY(1px) rotate(-4deg) scale(1.06,.95)',offset:.58,easing:'ease-in-out'},
   {transform:'translateY(-1px) rotate(2deg) scale(.99,1.02)',offset:.78,easing:'ease-out'},
   {transform:'translateY(0) rotate(0deg) scale(1)',offset:1}
  ],{duration:680,easing:'linear'});
  reaction.id='jb-bag-follow-through';
 };
 anim.oncancel=()=>icon.remove();window.setTimeout(()=>icon.remove(),1900);
}

/** A short, visible transition for deliberate storefront navigation.
 * Never used for sending an order or payment; those retain real request states.
 */
let activeNavigation: HTMLElement | null = null;
export function storefrontTransition(label: string, action: () => void) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !document.body || !Element.prototype.animate) { action(); return; }
  if (activeNavigation) return;
  const originalLocation = window.location.href;
  const cover = document.createElement('div');
  cover.setAttribute('role', 'status');
  cover.setAttribute('aria-live', 'polite');
  Object.assign(cover.style, {
    position:'fixed', inset:'0', zIndex:'2147483001', display:'grid', placeItems:'center',
    background:'#faf8f5', color:'#650c2c', fontFamily:'inherit', pointerEvents:'auto'
  });
  const inner = document.createElement('div');
  Object.assign(inner.style,{textAlign:'center',padding:'24px',maxWidth:'90vw'});
  const text = document.createElement('div');
  text.textContent = label;
  Object.assign(text.style,{fontSize:'15px',fontWeight:'600',letterSpacing:'.01em'});
  const track = document.createElement('div');
  Object.assign(track.style,{height:'3px',width:'112px',margin:'14px auto 0',background:'#650c2c20',borderRadius:'6px',overflow:'hidden'});
  const bar = document.createElement('div');
  Object.assign(bar.style,{height:'100%',width:'100%',background:'currentColor',transformOrigin:'left',borderRadius:'6px'});
  track.append(bar); inner.append(text,track); cover.append(inner); document.body.append(cover);
  activeNavigation = cover;
  const clear = () => { cover.remove(); if(activeNavigation===cover) activeNavigation=null; };
  const cancel = () => { window.clearTimeout(timer); clear(); };
  window.addEventListener('popstate',cancel,{once:true});
  cover.animate([{opacity:0},{opacity:1}],{duration:230,fill:'both',easing:'ease-out'});
  bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:520,fill:'both',easing:'cubic-bezier(.25,.7,.2,1)'});
  const timer = window.setTimeout(() => {
    window.removeEventListener('popstate',cancel);
    if (window.location.href !== originalLocation) { clear(); return; }
    try { action(); } finally {
      cover.animate([{opacity:1},{opacity:0}],{duration:380,fill:'forwards',easing:'ease-in'}).onfinish=clear;
      window.setTimeout(clear,450);
    }
  },520);
}
