// Run with: node --test tests/*.test.js
// The private booking service and the email service are mocked.
const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/booking-request.js');

const booking = { service:'Mini Valet', day:'2099-01-05', time:'10:00', end_time:'12:00', status:'confirmed', location:'1 Test St' };
const ask = { change:'move', message:'Any Friday', day:booking.day, time:booking.time, service:booking.service };
let visitor = 0;

async function call({ body = ask, bookings = [booking], customer = { name:'Sam', email:'sam@example.com' }, account, email, origin = 'https://site.test', session = String(visitor++).padStart(64,'a') } = {}) {
  const real = [globalThis.fetch, console.error];
  const calls = [];
  const logs = [];
  process.env.HOLOSTASIS_REVIEWS_TOKEN = 'site-token';
  process.env.RESEND_API_KEY = 'email-key';
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    if (url.includes('resend')) return email ? email() : Response.json({ id:'1' });
    return account ? account() : Response.json({ customer, bookings });
  };
  console.error = (...args) => logs.push(args.join(' '));
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(value) { this.body = value; return this; } };
  try { await handler({ method:'POST', body, headers:{ host:'site.test', origin, cookie:'x=1; __Host-holostasis_account='+session } }, res); }
  finally { [globalThis.fetch, console.error] = real; }
  return { code:res.code, body:res.body, logs:logs.join('\n'), sent:calls.filter(item => item.url.includes('resend')), calls };
}

test('a request is checked with the customer\'s own session, then emailed', async () => {
  const result = await call();
  assert.equal(result.code, 200);
  assert.match(result.calls[0].headers['X-Holostasis-Session'], /^[0-9a-f]{64}$/);
  const mail = JSON.parse(result.sent[0].body);
  assert.equal(mail.subject, 'Move request: Mini Valet, 2099-01-05 10:00');
  assert.equal(mail.reply_to, 'sam@example.com');
  assert.match(mail.text, /Any Friday/);
  assert.equal(result.calls.length, 2);
  assert.ok(!JSON.stringify(result.sent).includes('site-token'));
});

test('only the customer\'s own upcoming, confirmed appointments can be asked about', async () => {
  for (const options of [
    { bookings:[] }, { bookings:[{ ...booking, status:'cancelled' }] }, { bookings:[{ ...booking, time:'11:00' }] },
    { bookings:[{ ...booking, day:'2020-01-01' }], body:{ ...ask, day:'2020-01-01' } },
  ]) {
    const result = await call(options);
    assert.equal(result.code, 409);
    assert.equal(result.sent.length, 0);
  }
});

test('signed-out, cross-site, owner and invalid requests are refused', async () => {
  for (const [options, code] of [
    [{ session:'bad' },401],[{ account:() => Response.json({}, { status:401 }) },401],[{ origin:'https://other.test' },403],
    [{ customer:{ isAdmin:true } },403],[{ body:{ ...ask, change:'delete' } },400],[{ body:{ ...ask, message:' ' } },400],
    [{ body:{ ...ask, message:'x'.repeat(1001) } },400],[{ body:'{' },400],
  ]) {
    const result = await call(options);
    assert.equal(result.code, code);
    assert.equal(result.sent.length, 0);
  }
  assert.equal((await call({ body:{ ...ask, change:'cancel', message:'' } })).code, 200);
});

test('failures never look like success and logs hold no personal details', async () => {
  for (const options of [
    { account:() => Response.json({}, { status:503 }) }, { account:() => new Response('<html>') }, { account:() => { throw Error(); } },
    { email:() => Response.json({}, { status:500 }) }, { email:() => Response.json({}) },
  ]) {
    const result = await call(options);
    assert.equal(result.code, 503);
    assert.ok(result.logs.includes('Booking request not sent'));
    assert.doesNotMatch(result.logs, /Sam|sam@|Friday|token|key/);
  }
});
