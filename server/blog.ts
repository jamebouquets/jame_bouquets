import type { Express, RequestHandler } from 'express';
import { blogSlug, readBlogFields, validBlogSlug, type BlogPost } from '../shared/blog';
import { getMongoDb } from './mongodb';

const origin = 'https://jamebouquets.in';
const intro = 'Handmade gift ideas, bouquet care tips and notes from the Jame Bouquets studio in Berhampore.';
const launchDate = '2026-11-28T00:00:00.000Z';
const starterPosts: BlogPost[] = [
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

function page(title: string, description: string, pathname: string, content: string, post?: BlogPost) {
  const canonical = origin + pathname;
  const fullTitle = title + ' | Jame Bouquets';
  const metadata = post?.publishedAt ? {
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title,
    description: post.description, datePublished: post.publishedAt, dateModified: post.updatedAt,
    mainEntityOfPage: canonical, ...(post.coverUrl ? { image: post.coverUrl } : {}),
    author: { '@type': 'Organization', name: 'Jame Bouquets', url: origin },
  } : null;
  return `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(fullTitle)}</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${canonical}"><link rel="icon" href="/favicon.png">
<meta property="og:type" content="${post ? 'article' : 'website'}"><meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${canonical}">
<meta property="og:image" content="${escapeHtml(post?.coverUrl || origin + '/social-preview.svg')}">
<meta name="twitter:card" content="${post?.coverUrl ? 'summary_large_image' : 'summary'}">
${metadata ? `<script type="application/ld+json">${JSON.stringify(metadata).replace(/</g, '\\u003c')}</script>` : ''}
<style>
*{box-sizing:border-box}body{margin:0;background:#fffaf6;color:#441124;font:1rem/1.7 system-ui,sans-serif}
.wrap{width:min(68rem,100% - 2.5rem);margin-inline:auto}header,footer{border-block-end:1px solid #ead6dd}
header nav,footer nav{display:flex;flex-wrap:wrap;align-items:center;gap:1rem 1.75rem;padding-block:1.1rem}
header nav a:first-child{font:700 1.2rem Georgia,serif;margin-inline-end:auto}a{color:inherit;text-underline-offset:4px}
a:hover{text-decoration-thickness:2px}main{min-height:62vh;padding-block:clamp(2rem,7vw,5rem)}
h1,h2{font-family:Georgia,serif;line-height:1.14;margin:0}h1{font-size:clamp(2.4rem,7vw,4.5rem);max-width:19ch}
h2{font-size:1.65rem}p{margin:.8rem 0}.intro{max-width:56ch;color:#674351}time{font-size:.8rem;color:#674351}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:1.2rem;margin-block-start:2rem;padding:0;list-style:none}
.card{border:1px solid #ead6dd;background:white}.card img,.cover{display:block;width:100%;object-fit:cover}.card img{aspect-ratio:16/9}
.card-copy{padding:1.4rem}article{max-width:44rem;margin-inline:auto}.cover{max-height:33rem;margin-block:1.7rem}
.article-body{margin-block-start:2rem}.article-body h2{margin-block-start:1.7em}.shop{display:inline-block;background:#59182f;color:white;padding:.7rem 1.15rem;margin-block-start:1rem}
footer{border-block-start:1px solid #ead6dd;background:#441124;color:#fffaf6}
</style></head><body>
<header><nav class="wrap" aria-label="Main navigation"><a href="/">Jame Bouquets</a><a href="/blog">Blog</a><a href="/all-products">Shop</a></nav></header>
<main class="wrap">${content}</main>
<footer><nav class="wrap" aria-label="Footer"><a href="/">Home</a><a href="/all-products">Shop handmade gifts</a><a href="/blog">Blog</a><a href="/returnpolicy">Return policy</a></nav></footer>
</body></html>`;
}

async function blogCollection() {
  const db = await getMongoDb();
  if (!db) throw new Error('Blog database is temporarily unavailable.');
  return db.collection<BlogPost & { _id: string }>('blog_posts');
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
const message = (title: string) => `<h1>${title}</h1><p><a href="/blog">Back to the blog</a></p>`;

export function registerBlogRoutes(app: Express, requireOwner: RequestHandler, requireClientHeader: RequestHandler) {
  app.get('/blog', async (_req, res) => {
    try {
      const posts = await listPosts(true);
      const cards = posts.map(post => `<li class="card">${image(post)}<div class="card-copy">
        <time datetime="${post.publishedAt}">${dateLabel(post.publishedAt!)}</time>
        <h2><a href="${postPath(post.slug)}">${escapeHtml(post.title)}</a></h2>
        <p>${escapeHtml(post.description)}</p></div></li>`).join('');
      res.send(page('Blog', intro, '/blog', `<h1>Jame Bouquets Blog</h1><p class="intro">${intro}</p>
        ${cards ? `<ul class="grid">${cards}</ul>` : '<p>New articles coming soon.</p>'}`));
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
      res.send(page(post.title, post.description, postPath(slug), `<article>
        <p><a href="/blog">All articles</a></p><h1>${escapeHtml(post.title)}</h1>
        <p><time datetime="${post.publishedAt}">${dateLabel(post.publishedAt)}</time></p>
        ${image(post, 'cover')}<div class="article-body">${renderBlogBody(post.body)}</div>
        <a class="shop" href="${escapeHtml(post.productPath || '/all-products')}">${post.productPath ? 'View the featured product' : 'Browse handmade gifts'}</a>
        </article>`, post));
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
