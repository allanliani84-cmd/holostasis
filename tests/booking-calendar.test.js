// Run with: node --test tests/*.test.js
// The private booking service is mocked, so no real bookings are made.
const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/booking-calendar.js');

const availability = { action:'availability', package:'exterior', postcode:'B1 1AA' };

async function call({ token = 'test-token', upstream, method = 'POST', body = availability, origin = 'https://site.test' } = {}) {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  const logs = [];
  const calls = [];
  if (token) process.env.HOLOSTASIS_REVIEWS_TOKEN = token;
  else delete process.env.HOLOSTASIS_REVIEWS_TOKEN;
  globalThis.fetch = async (...args) => { calls.push(args); return upstream(); };
  console.error = (...args) => logs.push(args.join(' '));
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; },
  };
  try {
    await handler({ method, body, headers:{ host:'site.test', origin } }, res);
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }
  return { code:res.code, body:res.body, logs:logs.join('\n'), calls };
}
const json = (value, status = 200) => () => Response.json(value, { status });

test('availability is passed through unchanged', async () => {
  const result = await call({ upstream:json({ slots:[], customer:null }) });
  assert.equal(result.code, 200);
  assert.deepEqual(result.body, { slots:[], customer:null });
  assert.equal(result.logs, '');
});

test('conflicts and validation errors keep their status and message', async () => {
  for (const status of [400,401,409]) {
    const result = await call({ upstream:json({ error:'Reason' }, status) });
    assert.equal(result.code, status);
    assert.deepEqual(result.body, { error:'Reason' });
  }
});

for (const [name, code, options] of [
  ['missing token', 'NOT-CONFIGURED', { token:'' }],
  ['service error', 'SERVICE-ERROR', { upstream:json({ error:'The booking area is temporarily unavailable.' }, 503) }],
  ['sign-in redirect', 'ACCESS-REFUSED', { upstream:() => new Response(null, { status:302, headers:{ location:'https://login.test' } }) }],
  ['refused token', 'ACCESS-REFUSED', { upstream:() => new Response('<html>', { status:403, headers:{ 'content-type':'text/html' } }) }],
  ['web page instead of data', 'UNEXPECTED-REPLY', { upstream:() => new Response('<html>', { headers:{ 'content-type':'text/html' } }) }],
  ['broken data', 'UNEXPECTED-REPLY', { upstream:() => new Response('{', { headers:{ 'content-type':'application/json' } }) }],
  ['timeout', 'TIMEOUT', { upstream:() => { throw new DOMException('', 'TimeoutError'); } }],
  ['network failure', 'UNREACHABLE', { upstream:() => { throw new TypeError('fetch failed'); } }],
]) {
  test(name + ' returns 503 ' + code + ' and logs no customer details', async () => {
    const result = await call(options);
    assert.equal(result.code, 503);
    assert.equal(result.body.code, code);
    assert.match(result.logs, new RegExp(code));
    assert.doesNotMatch(result.logs, /B1 1AA|test-token/);
  });
}

test('redirects are never followed and other websites cannot book', async () => {
  const ok = await call({ upstream:json({}) });
  assert.equal(ok.calls[0][1].redirect, 'manual');
  const blocked = await call({ upstream:json({}), origin:'https://elsewhere.test' });
  assert.equal(blocked.code, 403);
  assert.equal(blocked.calls.length, 0);
});

test('a booking carries a description built from the price list, not from the browser', async () => {
  const booking = { action:'book', package:'full', size:'medium', photos:'5', price:1, estimate:'£1', notes:'Gate code needed', id:'slot', key:'key' };
  const result = await call({ upstream:json({ ok:true }), body:booking });
  const sent = JSON.parse(result.calls[0][1].body);
  assert.equal(sent.notes, 'Vehicle: medium\nSnapshot\nMedium vehicle allowance\nWebsite estimate: £130, travel not included\nGate code needed');
  assert.equal(sent.price, undefined);
  assert.equal(sent.package, undefined);
});

test('unknown packages and invalid extras are refused before the booking service', async () => {
  for (const change of [{ package:'free-valet' }, { shortReels:-1 }]) {
    const result = await call({ upstream:json({}), body:{ ...availability, ...change } });
    assert.equal(result.code, 400);
    assert.equal(result.calls.length, 0);
  }
});
