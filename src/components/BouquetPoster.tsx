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
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const inset = parseFloat(getComputedStyle(panel).top) || 0;
      const distance = Math.max(1, element.offsetHeight - panel.offsetHeight);
      const progress = Math.max(0, Math.min(1, (inset - element.getBoundingClientRect().top) / distance));
      const phase = progress * additionalProducts.length;
      // Pause briefly at each product before the next one enters.
      const fraction = Math.max(0, Math.min(1, (phase % 1 - .18) / .64));
      const slide = reduced.matches ? Math.round(phase) : Math.floor(phase) + fraction;
      element.style.setProperty('--slide', String(slide));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    window.addEventListener('scroll',schedule,{passive:true});
    reduced.addEventListener('change',schedule);
    update();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll',schedule);
      reduced.removeEventListener('change',schedule);
    };
  }, []);
  return <div className="product-scroll" data-theme={theme} ref={track}>
    <section className="bouquet-poster" data-theme={theme} aria-labelledby="poster-title">
      <div className="poster-stage">
        {theme === 'winter' && <div className="winter-flurries" aria-hidden="true"/>}
        <h1 id="poster-title"><span>JAME</span><small>Bouquets</small></h1>
        {products.map(({image,description}, index) => <img key={image} className="poster-flowers" style={{'--order':index} as CSSProperties}
          src={'/poster/'+image+'.webp'} alt={description} fetchPriority={index === 0 ? 'high' : 'low'}/>)}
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
