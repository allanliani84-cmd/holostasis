// Shared by the website's forms. Vercel does not publish files in api/ whose names start with an underscore.
const { createHash } = require('node:crypto');

// Resend's shared test sender needs no domain setup, but it only delivers to the address that owns the Resend account.
const from = 'Holostasis website <onboarding@resend.dev>';
const to = 'hello@holostasis.co.uk';
const emailPattern = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;
const isEmail = value => typeof value === 'string' && value.length <= 200 && emailPattern.test(value);

// Slows down repeated sending. Each server instance keeps its own count, so this is a speed bump, not a guarantee.
const hour = 3600000;
function limiter(most) {
  const recent = new Map();
  return function tooMany(who) {
    const now = Date.now();
    for (const [key, times] of recent) if (now - times.at(-1) > hour) recent.delete(key);
    const times = (recent.get(who) || []).filter(time => now - time < hour);
    if (times.length >= most) return true;
    recent.set(who, [...times, now]);
    return false;
  };
}

// Emails Holostasis. Returns null once Resend has accepted the message, or { code, status } saying why it did not.
async function send({ subject, text, replyTo }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { code:'NOT-CONFIGURED' };
  const body = JSON.stringify({ from, to:[to], ...(isEmail(replyTo) ? { reply_to:replyTo } : {}), subject, text });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'User-Agent': 'website-enquiry/1.0',
        // The same message always has the same key, so sending it again within 24 hours cannot deliver it twice.
        'Idempotency-Key': 'enquiry-' + createHash('sha256').update(body).digest('hex'),
      },
      body,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      return { status:response.status, code:[401,403].includes(response.status) ? 'ACCESS-REFUSED' : response.status===429 ? 'LIMIT-REACHED' : 'SERVICE-ERROR' };
    }
    // Only confirm once the email service has accepted the message and given it a reference.
    const result = await response.json();
    return result?.id ? null : { code:'UNEXPECTED-REPLY', status:response.status };
  } catch (error) {
    return { code:error?.name==='TimeoutError' ? 'TIMEOUT' : error instanceof SyntaxError ? 'UNEXPECTED-REPLY' : 'UNREACHABLE' };
  }
}

module.exports = { isEmail, limiter, send };
