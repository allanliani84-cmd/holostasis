// Run with: node --test tests/*.test.js
// The email service is mocked, so nothing is sent.
const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/editing-enquiry.js');

const enquiry = { work:'photo', name:'Test Person', email:'test@example.com', brief:'Please brighten these photos.' };
const accepted = () => ({ messageId:'abc' });
let client = 0;

async function call({ body = enquiry, hosted = true, upstream = accepted, method = 'POST', origin = 'https://site.test', ip = 'client-'+client++ } = {}) {
  const realError = console.error;
  const logs = [];
  const calls = [];
  const sendEmail = async message => { calls.push(message); return upstream(); };
  console.error = (...args) => logs.push(args.join(' '));
  const res = {
    setHeader() {},
    status(code) { this.code = code; return this; },
    json(value) { this.body = value; return this; },
  };
  try {
    await handler({ method, body, sendEmail:hosted ? sendEmail : undefined, headers:{ host:'site.test', origin, 'x-vercel-forwarded-for':ip } }, res);
  } finally {
    console.error = realError;
  }
  return { code:res.code, body:res.body, logs:logs.join('\n'), calls };
}

test('a minimal enquiry is sent to Holostasis with the customer as the reply address', async () => {
  const { code, body, calls } = await call();
  assert.equal(code, 200);
  assert.deepEqual(body, { ok:true });
  assert.deepEqual(calls[0].to, 'hello@holostasis.co.uk');
  assert.equal(calls[0].replyTo, 'test@example.com');
  assert.equal(calls[0].subject, 'Photo editing enquiry from Test Person');
  assert.match(calls[0].text, /Please brighten these photos\./);
});

test('only answers that belong to the chosen work are included', async () => {
  const { calls } = await call({ body:{ ...enquiry, work:'video', photos:'5', footage:'12.5', budget:'£50', extra:'ignored' } });
  const { text } = calls[0];
  assert.match(text, /Raw footage \(minutes\): 12\.5/);
  assert.match(text, /Budget: £50/);
  assert.doesNotMatch(text, /Number of photos|ignored/);
});

test('missing or invalid answers are refused and name the field', async () => {
  for (const [change, field] of [
    [{ work:'' },'work'],[{ work:'constructor' },'work'],[{ name:' ' },'name'],[{ email:'nope' },'email'],
    [{ email:'a@b.com, c@d.com' },'email'],[{ brief:'short' },'brief'],[{ brief:'x'.repeat(2501) },'brief'],
    [{ photos:'-1' },'photos'],[{ deadline:'soon' },'deadline'],[{ files:'https://example.com' },'rights'],[{ name:{} },'name'],
  ]) {
    const result = await call({ body:{ ...enquiry, ...change } });
    assert.equal(result.code, 400, field);
    assert.equal(result.body.field, field);
    assert.equal(result.calls.length, 0);
  }
  for (const body of ['{', null, 'null']) assert.equal((await call({ body })).code, 400);
});

test('line breaks in a name cannot add lines to the subject', async () => {
  const { calls } = await call({ body:{ ...enquiry, name:'A\nBcc: b@example.com' } });
  assert.doesNotMatch(calls[0].subject, /\n/);
});

test('spam and other websites are not sent', async () => {
  assert.equal((await call({ body:{ ...enquiry, website:'x' } })).calls.length, 0);
  assert.equal((await call({ origin:'https://other.test' })).code, 403);
  assert.equal((await call({ method:'GET' })).code, 405);
});

test('repeated sending from one place is limited', async () => {
  const codes = [];
  for (let i = 0; i < 9; i++) codes.push((await call({ ip:'busy' })).code);
  assert.deepEqual(codes, [...Array(8).fill(200), 429]);
});

test('success is never reported unless the email service accepted it, and logs hold no personal details', async () => {
  const cases = [
    [{ hosted:false },'NOT-CONFIGURED'],
    [{ upstream:() => { throw Object.assign(new Error('test@example.com'), { code:'E_RECIPIENT_PLAN_RESTRICTED' }); } },'E_RECIPIENT_PLAN_RESTRICTED'],
    [{ upstream:() => { throw Object.assign(new Error('late'), { code:'Test Person' }); } },'SERVICE-ERROR'],
    [{ upstream:() => ({}) },'UNEXPECTED-REPLY'],
    [{ upstream:() => undefined },'UNEXPECTED-REPLY'],
  ];
  for (const [options, code] of cases) {
    const result = await call(options);
    assert.equal(result.code, 503);
    assert.equal(result.body.code, code);
    assert.ok(result.logs.includes(code));
    assert.doesNotMatch(result.logs, /test@example|Test Person/);
  }
});
