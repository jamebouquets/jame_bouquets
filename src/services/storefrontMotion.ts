export function flyBouquet(source?:HTMLElement){
 if(!source||window.matchMedia('(prefers-reduced-motion: reduce)').matches||!source.animate)return;
 const cart=document.getElementById('cart-btn');if(!cart)return;
 const from=source.getBoundingClientRect(),to=cart.getBoundingClientRect();if(!to.width||to.bottom<0||to.top>innerHeight)return;
 const x=from.left+from.width/2,y=from.top+from.height/2,dx=to.left+to.width/2-x,dy=to.top+to.height/2-y;
 const icon=document.createElement('span');icon.textContent='💐';icon.setAttribute('aria-hidden','true');icon.className='jb-cart-flight';icon.style.left=x+'px';icon.style.top=y+'px';document.body.append(icon);
 const anim=icon.animate(Array.from({length:13},(_,i)=>{const t=i/12;return {transform:'translate(-50%,-50%) translate('+dx*t+'px,'+(dy*t-Math.min(130,Math.abs(dx)*.25+70)*4*t*(1-t))+'px) rotate('+t*30+'deg) scale('+(1-t*.65)+')',opacity:t>.85?1-(t-.85)/.15:1,offset:t};}),{duration:520,easing:'cubic-bezier(.3,.05,.2,1)',fill:'forwards'});
 anim.onfinish=()=>{icon.remove();cart.animate([{transform:'scale(1)'},{transform:'scale(1.22,.85)'},{transform:'scale(.93,1.08)'},{transform:'scale(1)'}],{duration:260});};anim.oncancel=()=>icon.remove();window.setTimeout(()=>icon.remove(),850);
}
