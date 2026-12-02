import type { ThemeId, SeasonalOffer } from '../../shared/siteEditor';
import './bouquet-poster.css';

const descriptions: Record<ThemeId, string> = {
  default: 'Blush pink satin roses tied with a burgundy bow',
  winter: 'Purple ribbon roses in gold-edged ivory wrapping',
  valentines: 'Crimson red roses tied with a burgundy ribbon',
  eid: 'White lilies with an emerald bow',
  puja: 'Golden marigolds in festive red wrapping',
};

export default function BouquetPoster({theme, onTrack, offer}: {
  theme: ThemeId;
  onTrack: () => void;
  offer?: SeasonalOffer;
}) {
  return <section className="bouquet-poster" data-theme={theme} aria-labelledby="poster-title">
    <div className="poster-stage">
      {theme === 'winter' && <div className="winter-flurries" aria-hidden="true"/>}
      <h1 id="poster-title"><span>JAME</span><small>Bouquets</small></h1>
      <img className="poster-flowers" src={'/poster/'+theme+'.webp'} alt={descriptions[theme]} fetchPriority="high"/>
    </div>
    <nav aria-label="Explore Jame Bouquets" className="poster-links">
      <a href="/all-products">All Products</a><a href="/custom-orders">Custom Orders</a>
      <button type="button" onClick={onTrack}>Track Order</button><a href="/about">About Us</a>
    </nav>
    {offer?.enabled && offer.code && <p className="poster-offer">{offer.headline} · {offer.percent}% off · Use {offer.code} at checkout</p>}
  </section>;
}
