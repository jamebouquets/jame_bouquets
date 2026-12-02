import BouquetTurntable from './BouquetTurntable';
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ThemeId, SeasonalOffer } from '../../shared/siteEditor';
import './bouquet-poster.css';

const descriptions: Record<ThemeId, string> = {
  default: 'Blush pink satin roses tied with a burgundy bow',
  winter: 'Purple ribbon roses in gold-edged ivory wrapping',
  valentines: 'Crimson red roses tied with a burgundy ribbon',
  eid: 'White lilies with an emerald bow',
  puja: 'Golden marigolds in festive red wrapping',
};

const additionalProducts = [
  { image: 'sunflower-keychain', description: 'Sunflower keychain with turquoise satin bow' },
  { image: 'red-satin', description: 'Red satin rose bouquet with white lace and black wrapping' },
  { image: 'collection', description: 'Handmade ribbon bouquets and floral keychains' },
];
const links = [
  ['All Products', '/all-products'],
  ['About Us', '/about'],
  ['Custom Order', '/custom-orders'],
];

export default function BouquetPoster({theme, offer}: { theme: ThemeId; offer?: SeasonalOffer }) {
  const track = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const products = [{image: theme, description: descriptions[theme]}, ...additionalProducts];

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const panel = element.firstElementChild as HTMLElement;
    let slide = 0;
    let wheelLocked = false;
    let wheelIdle = 0;
    let touchStart: Touch | undefined;
    let touchLocked = false;
    const step = (direction: number) => {
      const top = element.getBoundingClientRect().top;
      const inset = parseFloat(getComputedStyle(panel).top) || 0;
      if (top > inset + 100 || top < inset - 12) return false;
      const next = slide + direction;
      if (next < 0 || next > additionalProducts.length) return false;
      slide = next;
      element.style.setProperty('--slide', String(slide));
      return true;
    };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || !event.cancelable || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (!wheelLocked && !step(Math.sign(event.deltaY))) return;
      event.preventDefault();
      wheelLocked = true;
      window.clearTimeout(wheelIdle);
      wheelIdle = window.setTimeout(() => { wheelLocked = false; }, 160);
    };
    const start = (event: TouchEvent) => {
      touchStart = event.touches.length === 1 ? event.touches[0] : undefined;
      touchLocked = false;
    };
    const move = (event: TouchEvent) => {
      if (!touchStart || event.touches.length !== 1 || !event.cancelable) return;
      if (!touchLocked) {
        const delta = touchStart.clientY - event.touches[0].clientY;
        if (Math.abs(delta) < 3 || Math.abs(delta) < Math.abs(touchStart.clientX - event.touches[0].clientX)) return;
        if (!step(Math.sign(delta))) return;
        touchLocked = true;
      }
      event.preventDefault();
    };
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('touchstart', start, { passive: true });
    element.addEventListener('touchmove', move, { passive: false });
    // Restore the appropriate end of the sequence when returning to the hero.
    const sync = () => {
      const inset = parseFloat(getComputedStyle(panel).top) || 0;
      const top = element.getBoundingClientRect().top;
      if (top < inset - 12) {
        slide = additionalProducts.length;
        element.style.setProperty('--slide', String(slide));
      } else if (top > inset + 12) {
        slide = 0;
        element.style.setProperty('--slide', '0');
      }
    };
    window.addEventListener('scroll',sync,{passive:true});
    return () => {
      clearTimeout(wheelIdle);
      element.removeEventListener('wheel',wheel);
      element.removeEventListener('touchstart',start);
      element.removeEventListener('touchmove',move);
      window.removeEventListener('scroll',sync);
    };
  }, []);
  return <div className="product-scroll" data-theme={theme} ref={track}>
    <section className="bouquet-poster" data-theme={theme} aria-labelledby="poster-title">
      <div className="poster-stage">
        {theme === 'winter' && <div className="winter-flurries" aria-hidden="true"/>}
        <h1 id="poster-title"><span>JAME</span><small>Bouquets</small></h1>
        {products.map(({image,description}, index) => <div key={image} className="poster-flowers" data-product={image} style={{'--order':index} as CSSProperties}
           >{index === 0 ? <BouquetTurntable key={theme} src={'/poster/'+image+'.webp'} alt={description}/> : <img src={'/poster/'+image+'.webp'} alt={description} fetchPriority="low"/>}</div>)}
      </div>
      <nav aria-label="Explore Jame Bouquets" className="product-dock" data-active={highlight !== null}
        style={{'--item':highlight ?? 0} as CSSProperties}
        onPointerLeave={e=>{if (!e.currentTarget.contains(document.activeElement)) setHighlight(null);}}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHighlight(null);}}>
        {links.map(([label,href],i)=><a key={href} href={href} onPointerEnter={()=>setHighlight(i)} onFocus={()=>setHighlight(i)}>{label}</a>)}
      </nav>
      {offer?.enabled && offer.code && <p className="poster-offer">{offer.headline} · {offer.percent}% off · Use {offer.code} at checkout</p>}
    </section>
  </div>;
}
