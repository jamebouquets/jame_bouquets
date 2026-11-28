import { notifyIndexNow } from './indexNow';
import type { Express, RequestHandler } from 'express';
import { DEFAULT_ABOUT, readAboutContent, type AboutContent } from '../shared/about';
import { getMongoDb } from './mongodb';

const template = "<!doctype html>\n<html lang=\"en-IN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>@@TITLE@@</title>\n<meta name=\"description\" content=\"@@DESCRIPTION@@\">\n<link rel=\"canonical\" href=\"https://jamebouquets.in/about\"><link rel=\"icon\" href=\"/favicon.png\">\n<meta property=\"og:title\" content=\"@@TITLE@@\"><meta property=\"og:description\" content=\"@@DESCRIPTION@@\"><meta property=\"og:url\" content=\"https://jamebouquets.in/about\"><meta property=\"og:site_name\" content=\"Jame Bouquets\"><meta property=\"og:type\" content=\"website\"><meta property=\"og:image\" content=\"https://jamebouquets.in/social-preview.svg\">\n<script type=\"application/ld+json\">@@SCHEMA@@</script>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin><link href=\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600&display=swap\" rel=\"stylesheet\">\n<style> *{box-sizing:border-box}body{margin:0;background:#faf8f5;color:#35272c;font:400 15px/1.8 \"Plus Jakarta Sans\",Arial,sans-serif}header{border-bottom:1px solid #e8dfdf;background:#fff}nav{display:flex;align-items:center;flex-wrap:wrap;gap:1.5rem;padding:1rem clamp(1rem,5vw,4rem)}nav img{width:34px;height:34px;object-fit:contain;vertical-align:middle;margin-right:.5rem}nav a:first-child{margin-right:auto}a{color:#64273b;text-decoration:none}a:hover{text-decoration:underline}main{max-width:62rem;padding:clamp(2rem,6vw,5rem) clamp(1rem,4vw,3rem);margin:auto}h1{font:500 clamp(2rem,5vw,3.2rem)/1.2 \"Plus Jakarta Sans\",Arial,sans-serif;margin:0 0 1rem}h2{font-size:1.25rem;font-weight:500;margin-top:2.5rem;color:#64273b}p{max-width:70ch} .shop{display:inline-block;background:#64273b;color:#fff;padding:.7rem 1.2rem;margin:1rem 0}footer{border-top:1px solid #e8dfdf;padding:1.25rem clamp(1rem,5vw,4rem);font-size:.85rem}footer a{margin-right:1rem}</style>\n</head><body><header><nav aria-label=\"Main navigation\"><a href=\"/\"><img src=\"/favicon.png\" alt=\"\">Jame Bouquets</a><a href=\"/all-products\">Shop Bouquets</a><a href=\"/blog\">Blog</a></nav></header>\n<main><h1>@@HEADING@@</h1>@@INTRO@@@@SECTIONS@@<a class=\"shop\" href=\"/all-products\">@@SHOP@@</a><p><a href=\"/blog\">Read our blog</a> · <a href=\"https://www.instagram.com/jamebouquets\" rel=\"noopener\">Instagram</a></p></main><footer><a href=\"/\">Jame Bouquets</a><a href=\"/returnpolicy\">Return policy</a><a href=\"/blog\">Blog</a></footer></body></html>\n";
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const paragraphs = (value: string) => value.split(/\r?\n\s*\r?\n/).map(part => '<p>' + escapeHtml(part).replace(/\r?\n/g, '<br>') + '</p>').join('');

export function renderAboutPage(content: AboutContent) {
  const schema = JSON.stringify({ '@context': 'https://schema.org', '@type': 'AboutPage', name: content.heading, description: content.seoDescription, url: 'https://jamebouquets.in/about', about: { '@id': 'https://jamebouquets.in/#organization' }, isPartOf: { '@id': 'https://jamebouquets.in/#website' } }).replace(/</g, '\\u003c');
  const values: Record<string, string> = {
    TITLE: escapeHtml(content.seoTitle), DESCRIPTION: escapeHtml(content.seoDescription), SCHEMA: schema,
    HEADING: escapeHtml(content.heading), INTRO: paragraphs(content.intro),
    SECTIONS: content.sections.map(section => '<section><h2>' + escapeHtml(section.heading) + '</h2>' + paragraphs(section.body) + '</section>').join(''),
    SHOP: escapeHtml(content.shopLabel),
  };
  return template.replace(/@@([A-Z]+)@@/g, (_, key: string) => values[key]);
}

async function collection() {
  const db = await getMongoDb();
  if (!db) throw new Error('Database unavailable.');
  return db.collection<{ _id: string; content: AboutContent; updatedAt: string }>('about_settings');
}
async function loadAbout() {
  const entry = await (await collection()).findOne({ _id: 'about' });
  return entry ? readAboutContent(entry.content) : DEFAULT_ABOUT;
}

export function registerAboutRoutes(app: Express, requireOwner: RequestHandler, requireClientHeader: RequestHandler) {
  app.get('/about', async (_req, res) => {
    try {
      const content = await loadAbout();
      res.set('Cache-Control', 'no-cache, max-age=0, must-revalidate');
      res.type('html').send(renderAboutPage(content));
    } catch {
      res.set('Cache-Control', 'no-store');
      res.status(503).type('html').send('<!doctype html><title>About Jame Bouquets</title><h1>About Jame Bouquets</h1><p>This page is temporarily unavailable. Please try again.</p><a href="/">Visit the shop</a>');
    }
  });
  app.get('/about.html', (_req, res) => res.redirect(308, '/about'));
  app.get('/api/admin/about', requireOwner, async (_req, res) => {
    try { res.json({ content: await loadAbout() }); }
    catch { res.status(503).json({ error: 'Could not load the About Us page. Please retry.' }); }
  });
  app.put('/api/admin/about', requireOwner, requireClientHeader, async (req, res) => {
    let content: AboutContent;
    try { content = readAboutContent(req.body); }
    catch (error) { return res.status(400).json({ error: (error as Error).message }); }
    try {
      await (await collection()).updateOne({ _id: 'about' }, { $set: { content, updatedAt: new Date().toISOString() } }, { upsert: true });
      void notifyIndexNow(['/about']);
      return res.json({ content });
    } catch { return res.status(503).json({ error: 'Could not save the About Us page. Please retry.' }); }
  });
}
