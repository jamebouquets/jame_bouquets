export type CollectionRule = 'all'|'bouquet'|'ribbon'|'pipe'|'manual';
export interface SeoCollection { slug:string; heading:string; intro:string; seoTitle:string; seoDescription:string; rule:CollectionRule; productIds:string[]; published:boolean }
export const DEFAULT_COLLECTIONS: SeoCollection[] = [
  {
    "slug": "handmade-flower-bouquets",
    "heading": "Handmade Flower Bouquets",
    "intro": "Discover handmade flower bouquets crafted from ribbon and pipe cleaners. Choose colours and sizes for a gift that can stay on display long after the occasion.",
    "seoTitle": "Handmade Flower Bouquets | Jame Bouquets",
    "seoDescription": "Discover handmade flower bouquets crafted from ribbon and pipe cleaners. Choose colours and sizes for a gift that can stay on display long after the occasion.",
    "rule": "bouquet",
    "productIds": [],
    "published": true
  },
  {
    "slug": "ribbon-flower-bouquets",
    "heading": "Ribbon Flower Bouquets",
    "intro": "Explore fabric ribbon flowers arranged by hand. Compare flower counts, colours and wrapping to find a bouquet for your recipient.",
    "seoTitle": "Ribbon Flower Bouquets | Jame Bouquets",
    "seoDescription": "Explore fabric ribbon flowers arranged by hand. Compare flower counts, colours and wrapping to find a bouquet for your recipient.",
    "rule": "ribbon",
    "productIds": [],
    "published": true
  },
  {
    "slug": "gifts-for-couples",
    "heading": "Handmade Gifts for Couples",
    "intro": "Celebrate shared memories with floral keepsakes and bouquets. Choose a favourite colour or a small accessory that your partner can carry every day.",
    "seoTitle": "Handmade Gifts for Couples | Jame Bouquets",
    "seoDescription": "Celebrate shared memories with floral keepsakes and bouquets. Choose a favourite colour or a small accessory that your partner can carry every day.",
    "rule": "all",
    "productIds": [],
    "published": true
  },
  {
    "slug": "anniversary-bouquets",
    "heading": "Flower Bouquets for Anniversaries",
    "intro": "Mark your anniversary with a handmade bouquet in a meaningful colour. Check the available sizes and delivery estimate before your special date.",
    "seoTitle": "Flower Bouquets for Anniversaries | Jame Bouquets",
    "seoDescription": "Mark your anniversary with a handmade bouquet in a meaningful colour. Check the available sizes and delivery estimate before your special date.",
    "rule": "bouquet",
    "productIds": [],
    "published": true
  },
  {
    "slug": "birthday-bouquets",
    "heading": "Handmade Birthday Bouquets",
    "intro": "Find a birthday bouquet to suit the recipient's favourite colours and display space. Add a personal message to make the occasion memorable.",
    "seoTitle": "Handmade Birthday Bouquets | Jame Bouquets",
    "seoDescription": "Find a birthday bouquet to suit the recipient's favourite colours and display space. Add a personal message to make the occasion memorable.",
    "rule": "bouquet",
    "productIds": [],
    "published": true
  },
  {
    "slug": "pipe-cleaner-flowers",
    "heading": "Handmade Pipe Cleaner Flowers",
    "intro": "Discover flowers shaped from colourful pipe cleaners, from small floral accessories to arrangements when available.",
    "seoTitle": "Handmade Pipe Cleaner Flowers | Jame Bouquets",
    "seoDescription": "Discover flowers shaped from colourful pipe cleaners, from small floral accessories to arrangements when available.",
    "rule": "pipe",
    "productIds": [],
    "published": true
  },
  {
    "slug": "flower-bouquets-berhampore",
    "heading": "Handmade Flower Bouquets in Berhampore",
    "intro": "Shop handmade flower bouquets from Jame Bouquets in Berhampore, West Bengal. Check your PIN code for current delivery availability and timing.",
    "seoTitle": "Handmade Flower Bouquets in Berhampore | Jame Bouquets",
    "seoDescription": "Shop handmade flower bouquets from Jame Bouquets in Berhampore, West Bengal. Check your PIN code for current delivery availability and timing.",
    "rule": "bouquet",
    "productIds": [],
    "published": true
  }
];
export function readCollection(input: unknown): SeoCollection {
 if (!input || typeof input !== 'object') throw Error('Invalid collection');
 const x=input as Record<string,unknown>;
 const field=(k:string,max:number)=>{const v=x[k];if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw Error('Invalid '+k);return v.trim();};
 const slug=field('slug',80);if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw Error('Use lowercase words separated by hyphens.');
 const rule=x.rule;if(rule!=='all'&&rule!=='bouquet'&&rule!=='ribbon'&&rule!=='pipe'&&rule!=='manual')throw Error('Invalid product rule');
 if(!Array.isArray(x.productIds)||x.productIds.length>300||!x.productIds.every(v=>typeof v==='string'&&v.length>0&&v.length<=200))throw Error('Invalid product selection');
 return {slug,heading:field('heading',100),intro:field('intro',4000),seoTitle:field('seoTitle',100),seoDescription:field('seoDescription',160),rule,productIds:[...new Set(x.productIds as string[])],published:x.published===true};
}
export interface CollectionProduct {id:string;title:string;category?:string;imageUrl?:string;price:number;inStock?:boolean;stockLeft?:number}
export function selectCollectionProducts<T extends CollectionProduct>(page:SeoCollection,products:T[]):T[]{
 return products.filter(p=>{if(!p.id||!p.title||!Number.isFinite(p.price)||p.price<0)return false;if(page.rule==='manual')return page.productIds.includes(p.id);const c=(p.category||'').toLowerCase().replace(/[-\s]/g,'');if(page.rule==='all')return true;if(page.rule==='pipe')return c.includes('pipecleaner');return c.includes('bouquet')&&!c.includes('keychain')&&(page.rule!=='ribbon'||c.includes('ribbon'));});
}
