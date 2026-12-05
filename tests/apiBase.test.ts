import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserApiBase } from '../src/services/apiBase';

test('production storefront uses first-party API even with a legacy build-time URL', () => {
  for (const host of ['jamebouquets.in', 'www.jamebouquets.in']) {
    assert.equal(browserApiBase(host, 'https://jame-bouquets.onrender.com'), '/backend');
  }
});
test('local development and non-storefront hosts retain existing API behavior', () => {
  assert.equal(browserApiBase('localhost'), 'http://localhost:3000');
  assert.equal(browserApiBase('127.0.0.1'), 'http://localhost:3000');
  assert.equal(browserApiBase('preview.vercel.app'), 'https://jame-bouquets.onrender.com');
  assert.equal(browserApiBase('preview.vercel.app', 'https://example.com/'), 'https://example.com');
});
test('Vercel forwards the first-party API path to Render and disables CDN caching', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.deepEqual(config.rewrites[0], {
    source: '/backend/api/:path*',
    destination: 'https://jame-bouquets.onrender.com/api/:path*',
  });
  assert.ok(config.headers.some((rule: any) => rule.source === '/backend/api/:path*' && rule.headers.some((header: any) => header.key === 'Vercel-CDN-Cache-Control' && header.value === 'no-store')));
});
