import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ABOUT, readAboutContent } from '../shared/about';
import { renderAboutPage } from '../server/about';
test('default About page remains readable and indexable', () => {
 const content = readAboutContent(DEFAULT_ABOUT);
 const html = renderAboutPage(content);
 assert.match(html, /<h1>About Jame Bouquets<\/h1>/);
 assert.match(html, /rel="canonical" href="https:\/\/jamebouquets\.in\/about"/);
 assert.match(html, /What we make/);
 assert.doesNotMatch(html, /@@[A-Z]+@@/);
});
test('About edits update HTML and metadata without injecting HTML or scripts', () => {
 const content = readAboutContent({ ...DEFAULT_ABOUT, heading: 'Our <script>story</script>', seoTitle: 'New & updated', sections: [{heading:'Our craft',body:'First paragraph.\n\nSecond <img> paragraph.'}] });
 const html = renderAboutPage(content);
 assert.match(html, /<title>New &amp; updated<\/title>/);
 assert.match(html, /Our &lt;script&gt;story&lt;\/script&gt;/);
 assert.match(html, /<p>First paragraph\.<\/p><p>Second &lt;img&gt; paragraph\.<\/p>/);
 assert.throws(()=>readAboutContent({...DEFAULT_ABOUT,heading:' '}));
 assert.throws(()=>readAboutContent({...DEFAULT_ABOUT,sections:Array(13).fill({heading:'x',body:'y'})}));
});
