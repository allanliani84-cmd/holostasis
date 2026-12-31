// Run with: node --test tests/*.test.js
// The email service is mocked, so nothing is sent.
const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/contact-enquiry.js');

const enquiry = { name:'Test Person', email:'test@example.com', projectType:'Photography', details:'A shoot for my car.' };
let client = 0;

async function call({ body = enquiry, key = 'test-key', upstream = () => Response.json({ id:'abc' }), method = 'POST', origin = 'https://site.test', ip = 'client-'+client++ } = {}) {
  const realFetch = globalThis.fetch;
  const realError = console.error;
  const logs = [];
  const calls = [];
  if (key) process.env.RESEND_API_KEY = key;
  else delete process.env.RESEND_API_KEY;
  globalThis.fetch = async (url, options) => { calls.push(JSON.parse(options.body)); return upstream(); };
  console.error = (...args) => logs.push(args.join(' '));
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; },
  };
  try {
    await handler({ method, body, headers:{ host:'site.test', origin, 'x-vercel-forwarded-for':ip } }, res);
  } finally {
    globalThis.fetch = realFetch;
    console.error = realError;
  }
  return { code:res.code, body:res.body, logs:logs.join('\n'), calls };
}

test('an enquiry is emailed to Holostasis with the customer as the reply address', async () => {
  const { code, calls } = await call({ body:{ ...enquiry, budget:'GBP 100-250', extra:'ignored' } });
  assert.equal(code, 200);
  assert.deepEqual(calls[0].to, ['hello@holostasis.co.uk']);
  assert.equal(calls[0].reply_to, 'test@example.com');
  assert.equal(calls[0].subject, 'Photography enquiry from Test Person');
  assert.match(calls[0].text, /Budget: GBP 100-250[\s\S]*A shoot for my car\./);
  assert.doesNotMatch(calls[0].text, /ignored|Timeline/);
});

test('missing or invalid answers are refused and name the field', async () => {
  for (const [change, field] of [
    [{ name:' ' },'name'],[{ name:{} },'name'],[{ email:'nope' },'email'],[{ email:'a@b.com, c@d.com' },'email'],[{ projectType:'' },'projectType'],
    [{ details:'' },'details'],[{ details:'x'.repeat(3001) },'details'],[{ timeline:'x'.repeat(151) },'timeline'],
  ]) {
    const result = await call({ body:{ ...enquiry, ...change } });
    assert.equal(result.code, 400, field);
    assert.equal(result.body.field, field);
    assert.equal(result.calls.length, 0);
  }
});

test('a name cannot add extra lines to the subject', async () => {
  const { calls } = await call({ body:{ ...enquiry, name:'A\r\nBcc: x@example.com' } });
  assert.equal(calls[0].subject, 'Photography enquiry from A Bcc: x@example.com');
});

test('other websites, other methods and spam are not sent', async () => {
  assert.equal((await call({ origin:'https://other.test' })).code, 403);
  assert.equal((await call({ method:'GET' })).code, 405);
  const spam = await call({ body:{ ...enquiry, website:'x' } });
  assert.equal(spam.code, 200);
  assert.equal(spam.calls.length, 0);
});

test('a failure is never reported as sent, and logs hold no personal details', async () => {
  for (const [options, code] of [[{ key:'' },'NOT-CONFIGURED'],[{ upstream:() => Response.json({}, { status:403 }) },'ACCESS-REFUSED'],[{ upstream:() => Response.json({}) },'UNEXPECTED-REPLY'],[{ upstream:() => { throw new Error('test@example.com'); } },'UNREACHABLE']]) {
    const result = await call(options);
    assert.equal(result.code, 503);
    assert.equal(result.body.code, code);
    assert.doesNotMatch(result.logs, /Test Person|test@example\.com|shoot/);
  }
});

test('repeated sending from one visitor is limited', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await call({ ip:'same' })).code, 200);
  assert.equal((await call({ ip:'same' })).code, 429);
});
