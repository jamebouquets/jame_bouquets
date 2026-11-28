import { notifyIndexNow } from './indexNow';
import type { Express, RequestHandler } from 'express';
import { blogSlug, readBlogBanner, readBlogFields, validBlogSlug, type BlogBanner, type BlogPost } from '../shared/blog';
import { getMongoDb } from './mongodb';

const origin = 'https://jamebouquets.in';
const intro = 'Handmade gift ideas, bouquet care tips and notes from the Jame Bouquets studio in Berhampore.';
const launchDate = '2026-11-28T00:00:00.000Z';
const starterPosts: BlogPost[] = [
  {"slug":"choosing-an-anniversary-gift-for-your-partner","title":"How to choose an anniversary gift your partner will keep","description":"A practical guide to choosing a handmade anniversary gift, from favourite colours and meaningful details to bouquet size and delivery planning.","body":"An anniversary is a good reason to give something that reminds your partner of the time you have spent together. The gift does not need to be expensive. A little attention to what they actually like often makes more difference than the size of the box.\n\n## Start with something you remember\nThink about a colour they wear often, the flowers they like or a detail from your first date. If they usually prefer neutral colours, a subtle bouquet may suit them better than a dramatic arrangement. If they love bright colours, consider a cheerful combination instead.\n\n## Think about where the gift will go\nA small bouquet is easy to keep on a desk. A larger arrangement may suit a shelf or a special display at home. Check actual photographs and measurements rather than relying on size labels alone. If your partner does not have much space, a floral keychain can be an everyday reminder.\n\n## Include a note that sounds like you\nWrite a memory from the past year and one thing you are looking forward to together. A few personal lines are often more meaningful than a generic romantic message. You do not need to write a poem.\n\n## Plan for the occasion\nIf you are ordering a handmade gift, check available stock, preparation time and delivery estimates for your address. Ordering ahead gives you more room to choose a colour or arrangement without rushing.\n\n## Explore the collection\nAt Jame Bouquets, we make ribbon bouquets and small floral keepsakes for different preferences. Browse our collection to compare the options and choose something that feels like your partner.","coverUrl":"","coverAlt":"","productPath":"","publishedAt":"2026-11-29T00:00:00+05:30","updatedAt":"2026-11-29T00:00:00+05:30"},
  {"slug":"ribbon-flowers-or-fresh-flowers-for-a-gift","title":"Ribbon flowers or fresh flowers? Choosing the right gift","description":"Compare fresh flowers and handmade ribbon bouquets, including display, care and the occasions where each makes a thoughtful gift.","body":"Both fresh flowers and handmade flowers can make someone smile. The right choice depends on what you want the gift to mean and how the recipient will use it.\n\n## When fresh flowers make sense\nFresh flowers offer natural fragrance, changing petals and the beauty of a living arrangement. They are a lovely choice for someone who enjoys tending flowers or wants a centrepiece for a celebration. Their appearance changes over time, and they usually need water and care.\n\n## When ribbon flowers make sense\nRibbon flowers are made by shaping fabric into petals. They need no watering, and with suitable care they can remain on display well after the occasion. They are particularly useful if the recipient likes keeping reminders of important dates.\n\n## Look at the details\nWhen choosing a handmade bouquet, compare petal shape, colour, the wrapping and the flower count. Product photos should help you understand what you will receive. Check whether the item comes with a card, bag or box rather than assuming that all accessories shown are included.\n\n## Where to display a handmade bouquet\nChoose a dry indoor spot away from strong sunlight and heat. A bookshelf or bedside table can be a good place. Gently remove dust with a soft dry brush and avoid pressing the petals when storing the bouquet.\n\n## Choose for the recipient\nIf they enjoy the fragrance and changing beauty of real flowers, fresh flowers may be right. If they prefer a lasting keepsake, a handmade ribbon bouquet from Jame Bouquets may suit them. Both are meaningful when chosen with the person in mind.","coverUrl":"","coverAlt":"","productPath":"","publishedAt":"2026-11-29T00:00:00+05:30","updatedAt":"2026-11-29T00:00:00+05:30"},
  {"slug":"buying-handmade-flower-bouquets-online-in-india","title":"What to check before buying handmade flower bouquets online in India","description":"Learn how to compare handmade flower bouquets online, check photos and sizes, understand delivery estimates and choose a thoughtful gift.","body":"Buying a handmade bouquet online is convenient, but photographs alone do not always tell you what to expect. Here are a few things to check before placing an order.\n\n## Read the product description\nLook for the material used, the number of flowers, the size and the wrapping. Ribbon flowers and pipe cleaner flowers have different textures and shapes. Choose the material that suits your recipient and the occasion.\n\n## Compare the available sizes\nSize names can mean different things in different shops. Compare the flower count and available photographs for the size you select. A smaller bouquet may be easier to carry, while a larger one can make a stronger display.\n\n## Check what is included\nA photograph might show decorative props that are not part of the order. Read the list of items included in the package. If you need a message card or specific wrapping, ask the seller before placing the order.\n\n## Confirm delivery and support\nHandmade products can require preparation before shipping. Check whether your PIN code is serviceable and look at the available delivery estimate. Read the return policy and make sure there is a way to contact the shop if you receive an incorrect or damaged item.\n\n## Browse Jame Bouquets\nJame Bouquets is a handmade gifting brand from Berhampore, West Bengal. Our online collection lets you explore product photos, sizes and prices. Visit the shop to check current availability and delivery details for your address.","coverUrl":"","coverAlt":"","productPath":"","publishedAt":"2026-11-29T00:00:00+05:30","updatedAt":"2026-11-29T00:00:00+05:30"},
  {
    slug: 'how-to-care-for-a-ribbon-bouquet',
    title: 'How to care for a handmade ribbon bouquet',
    description: 'Learn where to display a ribbon bouquet, how to dust it gently, and how to keep the wrapping in good shape.',
    body: `A ribbon bouquet makes a lovely keepsake after the occasion is over. A little care helps the petals and wrapping hold their shape.

## Pick a dry spot away from direct sun
A shelf, desk or bedside table works well if it stays dry. Keep your bouquet away from steamy windows, bathrooms and strong sunlight. Ribbon flowers do not need water, so use a dry vase if you want to display them upright.

## Dust the petals gently
Use a clean, soft brush and lightly sweep from the centre of each flower towards the edge. Skip water and cleaning sprays, especially near the wrapping and any glued details.

## Keep the wrapping in shape
Lift the bouquet by the stems or base instead of the petals. If you need to store it, choose a clean box with enough room around the top so the flowers and paper are not pressed flat.

## Save the details that made it a gift
If the bouquet came with a note, tuck the card beside it or keep it in the box for when you take the bouquet out again.`,
    coverUrl: '', coverAlt: '', productPath: '', publishedAt: launchDate, updatedAt: launchDate,
  },
  {
    slug: 'what-to-write-on-a-bouquet-card',
    title: 'What to write on a bouquet card',
    description: 'Short, personal bouquet card message ideas for birthdays, anniversaries, thank-yous and just-because gifts.',
    body: `A short note can make a bouquet feel like it was picked just for the person opening it. Start with how you usually speak to them and add one detail only the two of you would recognise.

## For a birthday
Try: “Happy birthday! I hope this makes you smile as much as our late-night calls make me laugh.” Swap in a memory or a running joke that feels like yours.

## For an anniversary
Try: “I still think about our first coffee together. I’d choose that day, and you, all over again.” A specific moment often says more than a long message.

## To say thank you
Try: “Thank you for checking in on me this week. It meant more than I managed to say at the time.” Tell them what they did and what it meant to you.

## Just because
Try: “I saw this colour and thought of you. Hope it brightens your desk.” Sign the note the way you normally would, especially if the gift is going straight to their door.`,
    coverUrl: '', coverAlt: '', productPath: '', publishedAt: launchDate, updatedAt: launchDate,
  },
];

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]!);
export function renderBlogBody(body: string) {
  return body.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line =>
    line.startsWith('## ') ? `<h2>${escapeHtml(line.slice(3))}</h2>` : `<p>${escapeHtml(line)}</p>`).join('');
}
const dateLabel = (value: string) => new Date(value).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
});
const postPath = (slug: string) => '/blog/' + slug;

function page(title: string, description: string, pathname: string, content: string, post?: BlogPost, query = '') {
  const canonical = origin + pathname;
  const fullTitle = title + ' | Jame Bouquets';
  const metadata = post?.publishedAt ? {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
    description: post.description, datePublished: post.publishedAt, dateModified: post.updatedAt,
    mainEntityOfPage: canonical, ...(post.coverUrl ? { image: post.coverUrl } : {}),
    author: { '@type': 'Organization', '@id': origin + '/#organization', name: 'Jame Bouquets', url: origin },
    publisher: { '@id': origin + '/#organization', '@type': 'Organization', name: 'Jame Bouquets', url: origin },
  } : null;
  return `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}"><link rel="icon" href="/favicon.png">
<meta property="og:type" content="${post ? 'article' : 'website'}"><meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${escapeHtml(post?.coverUrl || origin + '/social-preview.svg')}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet">
${query ? '<meta name="robots" content="noindex,follow">' : ''}
<meta name="twitter:card" content="${post?.coverUrl ? 'summary_large_image' : 'summary'}">
${metadata ? `<script type="application/ld+json">${JSON.stringify(metadata).replace(/</g, '\\u003c')}</script>` : ''}
<style>
*{box-sizing:border-box}body{margin:0;background:#fff;color:#282126;font:400 .9375rem/1.65 "Plus Jakarta Sans",Arial,sans-serif}
.wrap{width:min(80rem,100% - 2rem);margin-inline:auto}
header{border-bottom:1px solid #eee8eb;background:white}
header nav{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:clamp(.75rem,3vw,2.5rem);padding-block:.8rem}
a{color:inherit;text-decoration:none}a:hover{color:#84314b}a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid #84314b;outline-offset:3px}
.brand,.store{display:inline-flex;align-items:center;gap:.45rem;font-weight:500;white-space:nowrap}.brand img{width:32px;height:32px;object-fit:contain}
.store svg,.search svg{width:18px;height:18px;flex:none}
.search{display:flex;min-width:0;border:1px solid #e4dce0;background:#faf8f9}
.search input{min-width:0;width:100%;border:0;background:transparent;padding:.55rem .75rem;color:inherit;font:inherit}
.search button{display:grid;place-items:center;border:0;background:transparent;color:#64273b;padding:0 .75rem;cursor:pointer}
main{padding-block:1.15rem 2rem}
h1,h2,h3{font:500 1rem/1.3 "Plus Jakarta Sans",Arial,sans-serif;margin:0;overflow-wrap:anywhere}
h1{font-size:clamp(1.75rem,4vw,2.8rem);letter-spacing:-.035em}
h2{font-size:1.25rem}p{margin:.65rem 0}.intro{color:#63575e}time{font-size:.75rem;color:#695d65}
.banner{background:#f5edf0;min-height:clamp(8rem,18vw,14rem);display:grid;align-content:center;padding:1rem clamp(1rem,4vw,3.2rem);margin-bottom:1.1rem}
.banner-photo{padding:0;min-height:0}.banner img{display:block;width:100%;height:auto;aspect-ratio:4/1;object-fit:contain;background:#f5edf0}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.85rem;margin:.75rem 0 0;padding:0;list-style:none}
.card{border:1px solid #eee8eb;background:#fdfbfc;min-width:0}.card>a{display:block;height:100%}
.card img,.card-placeholder,.cover,.related img{display:block;width:100%;object-fit:cover}
.card img,.card-placeholder{aspect-ratio:16/9}.card-placeholder{background:#f1e6eb}
.card-copy{padding:.7rem .8rem}.card-copy h2{font-size:1rem;margin:.2rem 0}.card-copy p{font-size:.82rem;line-height:1.5;margin:.35rem 0 0;color:#63575e;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.article-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(13rem,17rem);gap:clamp(1.25rem,4vw,3.5rem);align-items:start}
article{max-width:52rem;min-width:0}.back{font-size:.82rem;color:#752e47}.cover{max-height:34rem;margin-block:1.1rem}
.article-body{margin-block-start:1.25rem}.article-body h2{margin-block-start:1.5em}.article-body p{overflow-wrap:anywhere}
.related{border-left:1px solid #eee8eb;padding-left:1rem}.related ul{list-style:none;padding:0;margin:.6rem 0}
.related a{display:flex;align-items:center;gap:.6rem;padding:.65rem 0;border-bottom:1px solid #eee8eb;line-height:1.4}
.related img{width:68px;aspect-ratio:16/10;flex:none}.shop{display:inline-block;background:#64273b;color:white;padding:.6rem .85rem;margin-block-start:.6rem}.shop:hover{color:white;background:#84314b}
@media(max-width:720px){
  header nav{grid-template-columns:1fr auto;gap:.55rem}
  .search{grid-column:1/-1;grid-row:2}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem}
  .card-copy{padding:.55rem}.card-copy h2{font-size:.88rem}
  .article-layout{grid-template-columns:1fr}.related{border:0;border-top:1px solid #eee8eb;padding:1rem 0 0}
}
</style></head><body>
<header><nav class="wrap" aria-label="Main navigation">
<a class="brand" href="/blog" aria-label="Jame Bouquets blog"><img src="/favicon.png" alt="">Jame Bouquets</a>
<form class="search" role="search" action="/blog" method="get">
<input name="q" type="search" maxlength="100" placeholder="Search articles" aria-label="Search articles" value="${escapeHtml(query)}">
<button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4.5 4.5"/></svg></button>
</form>
<a class="store" href="/all-products"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0M10 20v-5h4v5"/></svg>Shop Bouquets</a>
</nav></header>
<main class="wrap">${content}</main>
</body></html>`;
}

async function blogCollection() {
  const db = await getMongoDb();
  if (!db) throw new Error('Blog database is temporarily unavailable.');
  return db.collection<BlogPost & { _id: string }>('blog_posts');
}

async function bannerCollection() {
  const db = await getMongoDb();
  if (!db) throw new Error('Blog database is temporarily unavailable.');
  return db.collection<BlogBanner & { _id: string }>('blog_settings');
}

async function getBanner(): Promise<BlogBanner> {
  return await (await bannerCollection()).findOne({ _id: 'banner' }, { projection: { _id: 0 } })
    ?? { imageUrl: '', alt: '' };
}

async function listPosts(publishedOnly: boolean) {
  const records = await (await blogCollection()).find({}, { projection: { _id: 0 } }).toArray();
  const posts = new Map(starterPosts.map(post => [post.slug, post]));
  for (const post of records) posts.set(post.slug, post);
  return [...posts.values()].filter(post => !publishedOnly || post.publishedAt)
    .sort((a, b) => (b.publishedAt || b.updatedAt).localeCompare(a.publishedAt || a.updatedAt));
}

const image = (post: BlogPost, className = '') => post.coverUrl
  ? `<img class="${className}" src="${escapeHtml(post.coverUrl)}" alt="${escapeHtml(post.coverAlt)}">` : '';
// Use current public catalogue records rather than hard-coded or stale product IDs.
async function relatedProducts(post: BlogPost): Promise<string> {
  try {
    const db = await getMongoDb();
    if (!db) return '';
    const records = await db.collection('products').find({ inStock: { $ne: false }, stockLeft: { $ne: 0 } },
      { projection: { _id: 0, id: 1, title: 1, category: 1 } }).limit(100).toArray();
    const text = (post.title + ' ' + post.description).toLowerCase();
    const score = (product: typeof records[number]) => {
      const category = String(product.category || '').toLowerCase();
      return (category.includes('bouquet') ? 2 : 0) + (text.includes('ribbon') && category.includes('ribbon') ? 3 : 0)
        + (text.includes('keychain') && category.includes('keychain') ? 3 : 0);
    };
    const links = records.filter(product => typeof product.id === 'string' && product.id && typeof product.title === 'string' && product.title)
      .sort((a, b) => score(b) - score(a)).slice(0, 3)
      .map(product => '<li><a class="back" href="/products/' + escapeHtml(encodeURIComponent(product.id)) + '">' + escapeHtml(product.title) + '</a></li>');
    return links.length ? '<section aria-label="Gifts from our collection"><h2>Explore our handmade gifts</h2><ul>' + links.join('') + '</ul></section>' : '';
  } catch { return ''; }
}
const message = (title: string) => `<h1>${title}</h1><p><a href="/blog">Back to the blog</a></p>`;

export function registerBlogRoutes(app: Express, requireOwner: RequestHandler, requireClientHeader: RequestHandler) {
  app.get('/blog', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    try {
      const [posts, banner] = await Promise.all([listPosts(true), getBanner()]);
      const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
      const cards = posts.filter(post => {
        const text = [post.title, post.description, post.body].join(' ').toLowerCase();
        return terms.every(term => text.includes(term));
      }).map(post => `<li class="card"><a href="${postPath(post.slug)}">${image(post) || '<div class="card-placeholder" aria-hidden="true"></div>'}<div class="card-copy">
        <time datetime="${post.publishedAt}">${dateLabel(post.publishedAt!)}</time>
        <h2>${escapeHtml(post.title)}</h2>
        <p>${escapeHtml(post.description)}</p></div></a></li>`).join('');
      const hero = banner.imageUrl
        ? `<div class="banner banner-photo"><img src="${escapeHtml(banner.imageUrl)}" alt="${escapeHtml(banner.alt)}"></div><h1>Jame Bouquets Blog</h1>`
        : `<section class="banner"><h1>Jame Bouquets Blog</h1><p class="intro">${intro}</p></section>`;
      res.send(page('Blog', intro, '/blog', `${query ? `<h1>Search results</h1><p>Articles matching “${escapeHtml(query)}”</p>` : hero}
        ${cards ? `<ul class="grid">${cards}</ul>` : query ? '<p>No articles found. <a class="back" href="/blog">See all articles</a></p>' : '<p>New articles coming soon.</p>'}`, undefined, query));
    } catch {
      res.status(503).send(page('Blog', intro, '/blog', message('The blog is temporarily unavailable')));
    }
  });

  app.get('/blog/:slug', async (req, res) => {
    const slug = req.params.slug;
    if (!validBlogSlug(slug)) {
      res.status(404).send(page('Article unavailable', intro, '/blog', message('Article unavailable')));
      return;
    }
    try {
      const post = await (await blogCollection()).findOne({ _id: slug }, { projection: { _id: 0 } })
        ?? starterPosts.find(item => item.slug === slug);
      if (!post?.publishedAt) {
        res.status(404).send(page('Article unavailable', intro, '/blog', message('Article unavailable')));
        return;
      }
      const related = (await listPosts(true)).filter(item => item.slug !== slug).slice(0, 4);
      const productLinks = await relatedProducts(post);
      const sidebar = related.length ? `<aside class="related" aria-labelledby="related-title"><h2 id="related-title">More articles</h2>
        <ul>${related.map(item => `<li><a href="${postPath(item.slug)}">${image(item)}<span>${escapeHtml(item.title)}</span></a></li>`).join('')}</ul></aside>` : '';
      res.send(page(post.title, post.description, postPath(slug), `<div class="article-layout"><article>
        <p><a class="back" href="/blog">All articles</a></p><h1>${escapeHtml(post.title)}</h1>
        <p><time datetime="${post.publishedAt}">${dateLabel(post.publishedAt)}</time></p>
        ${image(post, 'cover')}<div class="article-body">${renderBlogBody(post.body)}</div>
        <a class="shop" href="${escapeHtml(post.productPath || '/all-products')}">${post.productPath ? 'View the featured product' : 'Browse handmade gifts'}</a>
        ${productLinks}<p><a class="back" href="/about">About Jame Bouquets</a></p>
        </article>${sidebar}</div>`, post));
    } catch {
      res.status(503).send(page('Blog', intro, '/blog', message('The blog is temporarily unavailable')));
    }
  });

  app.get('/blog-sitemap.xml', async (_req, res) => {
    try {
      const posts = await listPosts(true);
      res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${origin}/blog</loc></url>
${posts.map(post => `<url><loc>${origin}${postPath(post.slug)}</loc><lastmod>${post.updatedAt}</lastmod></url>`).join('\n')}
</urlset>`);
    } catch {
      res.sendStatus(503);
    }
  });

  app.get('/api/admin/blog/banner', requireOwner, async (_req, res) => {
    try { res.json({ banner: await getBanner() }); }
    catch { res.status(503).json({ error: 'Could not load the banner.' }); }
  });

  app.put('/api/admin/blog/banner', requireOwner, requireClientHeader, async (req, res) => {
    let banner;
    try { banner = readBlogBanner(req.body); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); return; }
    try {
      await (await bannerCollection()).updateOne({ _id: 'banner' }, { $set: banner }, { upsert: true });
      res.json({ banner });
    } catch { res.status(503).json({ error: 'Could not save the banner.' }); }
  });

  app.get('/api/admin/blog', requireOwner, async (_req, res) => {
    try { res.json({ posts: await listPosts(false) }); }
    catch { res.status(503).json({ error: 'Could not load posts. Try again in a moment.' }); }
  });

  app.put('/api/admin/blog', requireOwner, requireClientHeader, async (req, res) => {
    const input = req.body;
    if (!input || typeof input !== 'object' || typeof input.publish !== 'boolean') {
      res.status(400).json({ error: 'Invalid blog post.' });
      return;
    }
    let fields;
    try { fields = readBlogFields(input, input.publish); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); return; }
    const editing = typeof input.slug === 'string';
    const slug = editing ? input.slug : blogSlug(fields.title);
    if (!validBlogSlug(slug)) {
      res.status(400).json({ error: 'Use a title with letters or numbers to create the article link.' });
      return;
    }
    try {
      const collection = await blogCollection();
      const starter = starterPosts.find(post => post.slug === slug);
      const existing = await collection.findOne({ _id: slug }) ?? starter;
      if (editing && !existing) { res.status(404).json({ error: 'Post not found.' }); return; }
      if (!editing && existing) { res.status(409).json({ error: 'A post with this link already exists. Use a different title.' }); return; }
      const updatedAt = new Date().toISOString();
      const post: BlogPost = { ...fields, slug, updatedAt, publishedAt: input.publish ? existing?.publishedAt ?? updatedAt : null };
      if (editing) await collection.updateOne({ _id: slug }, { $set: post }, { upsert: Boolean(starter) });
      else await collection.insertOne({ _id: slug, ...post });
      if (post.publishedAt || existing?.publishedAt) void notifyIndexNow(['/blog', postPath(slug)]);
      res.json({ post });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        res.status(409).json({ error: 'A post with this link already exists. Reload posts and try again.' });
        return;
      }
      res.status(503).json({ error: 'Could not save the post. Try again in a moment.' });
    }
  });
}
