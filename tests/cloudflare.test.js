// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('Cloudflare has the same redirects as Vercel', () => {
  const lines = fs.readFileSync(path.join(root, '_redirects'), 'utf8').split('\n').filter(line => line && !line.startsWith('#'));
  const expected = require('../vercel.json').redirects.map(item => `${item.source} ${item.destination} ${item.permanent ? 308 : 307}`);
  assert.deepEqual(lines, ['/ /index.html 200', ...expected]);
});

test('replies that redirect are refused, on either host', async () => {
  const real = globalThis.fetch;
  process.env.HOLOSTASIS_REVIEWS_TOKEN = 'test-token';
  const cookie = '__Host-holostasis_account=' + 'a'.repeat(64);
  try {
    for (const [name, query] of [['reviews', {}], ['customer-account', {}], ['owner-bookings', { section:'customers' }]]) {
      let options;
      globalThis.fetch = async (url, sent) => {
        options = sent;
        return Response.json({ customer:{}, bookings:[], reviews:[] }, { status:302, headers:{ location:'https://other.test/' } });
      };
      const res = { setHeader() {}, status(code) { this.code = code; return this; }, json() { return this; } };
      await require('../api/' + name + '.js')({ method:'GET', query, headers:{ host:'site.test', cookie } }, res);
      assert.equal(options.redirect, 'manual', name);
      assert.ok(res.code >= 500, name);
    }
  } finally { globalThis.fetch = real; }
});
