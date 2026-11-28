import test from 'node:test';
import assert from 'node:assert/strict';
import { blogSlug, emptyBlogFields, readBlogFields, validBlogSlug } from '../shared/blog';
import { renderBlogBody } from '../server/blog';

test('published articles need body and description while drafts can be incomplete', () => {
  const draft = { ...emptyBlogFields, title: 'Ribbon care' };
  assert.deepEqual(readBlogFields(draft, false), draft);
  assert.throws(() => readBlogFields(draft, true), /Published posts/);
});

test('blog slugs and product links stay on the store', () => {
  assert.equal(blogSlug('Café & Roses'), 'cafe-roses');
  assert.equal(validBlogSlug('../admin'), false);
  const draft = { ...emptyBlogFields, title: 'Ribbon care' };
  assert.throws(() => readBlogFields({ ...draft, productPath: '//example.com/products/bouq-1' }, false), /product page/);
  assert.equal(readBlogFields({ ...draft, productPath: '/products/bouq-1?size=XL' }, false).productPath, '/products/bouq-1?size=XL');
});

test('article headings render in HTML and raw markup is escaped', () => {
  assert.equal(renderBlogBody('## Care tips\r\n\r\nKeep it dry & clean.\n<script>alert(1)</script>'),
    '<h2>Care tips</h2><p>Keep it dry &amp; clean.</p><p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
});
