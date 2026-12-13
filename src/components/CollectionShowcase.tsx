import {categoryLabel} from '../../shared/storefrontCategories';
import OptimizedProductImage from './OptimizedProductImage';
import { ArrowUpRight } from 'lucide-react';
import type { RibbonBouquet } from '../types';
import type { SiteContent, TextPresentation, TextSlot } from '../../shared/siteEditor';
import RichText from './RichText';
import './category-showcase.css';

interface Props {
  key?: string;
  content: SiteContent['collections'];
  products: RibbonBouquet[];
  categories?: string[];
  catalogStatus: "loading" | "ready" | "offline";
  onCategoryClick: (category: string) => void;
  compact?: boolean;
  headingScale?: number;
  editorPreview?: boolean;
  textPresentations?: Record<TextSlot, TextPresentation>;
}
export default function CollectionShowcase({ content, categories, products, catalogStatus, onCategoryClick, compact = false, headingScale = 1, editorPreview = false, textPresentations }: Props) {
  // Store Settings owns category membership, names and ordering. Keep
  // matching editor artwork and captions, never add retired categories.
  const cards = categories === undefined
    ? content.cards.filter(card => card.visible)
    : categories.map(categoryKey => {
        const existing = content.cards.find(card => card.categoryKey.toLowerCase() === categoryKey.toLowerCase());
        const photo = products.find(product => product.category.toLowerCase() === categoryKey.toLowerCase() && product.imageUrl)?.imageUrl || '';
        return {
          categoryKey, title: categoryKey, visible: true,
          imageUrl: existing?.imageUrl || photo, imagePosition: existing?.imagePosition || 'center',
          countMode: existing?.countMode || 'auto', countLabel: existing?.countLabel || '',
        };
      });
  if (!cards.length) return null;
  return (
    <section data-flow-box="collections.section" id="home-collections" className="category-showcase">
      <div className={compact ? 'category-inner category-inner-compact' : 'category-inner'}>
        <header className="category-intro">
          <p><RichText value={content.eyebrow} presentation={textPresentations?.['collections.eyebrow']} editorSlot="collections.eyebrow"/></p>
          <h2 style={{ fontSize: `clamp(${1.9 * headingScale}rem, ${3.5 * headingScale}vw, ${3.1 * headingScale}rem)` }}><RichText value={content.heading} presentation={textPresentations?.['collections.heading']} editorSlot="collections.heading"/></h2>
          <div><RichText value={content.sideLabel} presentation={textPresentations?.['collections.sideLabel']} editorSlot="collections.sideLabel"/></div>
        </header>
        <div data-flow-box="collections.grid" className="category-grid">
          {cards.map((card) => {
            const count = products.filter(product => product.category.toLowerCase() === card.categoryKey.toLowerCase()).length;
            const imageUrl = card.imageUrl;
            const title = categoryLabel(categories === undefined ? card.title : card.categoryKey);
            const countLabel = catalogStatus !== "ready" ? null : count === 0 ? "Coming soon" : `${count} ${count === 1 ? "piece" : "pieces"}`;
            return (
              <button key={card.categoryKey} type="button" data-flow-box="collections.card" data-studio-action="catalog" data-editor-category={editorPreview ? card.categoryKey : undefined} onClick={() => onCategoryClick(card.categoryKey)}
                className="category-tile" aria-label={`View ${title} collection`}>
                <span className="category-caption">
                  <strong>{title}</strong>
                  <span>{card.countMode === 'custom' ? card.countLabel : countLabel}</span>
                </span>
                {imageUrl && <OptimizedProductImage src={imageUrl} widthHint={640} widths={[320,480,640]} sizes="(max-width: 640px) 45vw, 45vw"
                  alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="category-art" style={{objectPosition:card.imagePosition}}/>}
                <ArrowUpRight className="category-open" aria-hidden="true"/>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
