// Shared by the website's forms. Vercel does not publish files in api/ whose names start with an underscore.

// The sending address belongs to the website's own domain, set up in Cloudflare under Email Sending. Replies go to the customer.
const from = { email:'website@holostasis.co.uk', name:'Holostasis website' };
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

// Emails Holostasis through Cloudflare. cloudflare/worker.js supplies `deliver`; other hosts have none, so nothing is sent there.
// Returns null once Cloudflare has accepted the message, or { code } saying why it did not.
async function send(deliver, { subject, text, replyTo }) {
  if (!deliver) return { code:'NOT-CONFIGURED' };
  let timer;
  try {
    const result = await Promise.race([
      deliver({ from, to, ...(isEmail(replyTo) ? { replyTo } : {}), subject, text }),
      new Promise((resolve, reject) => { timer = setTimeout(reject, 10000, { code:'TIMEOUT' }); }),
    ]);
    return result?.messageId ? null : { code:'UNEXPECTED-REPLY' };
  } catch (error) {
    // Pass on the kind of failure only: the message could hold a customer's details.
    return { code:/^[A-Z_]{1,60}$/.test(error?.code) ? error.code : 'SERVICE-ERROR' };
  } finally { clearTimeout(timer); }
}

module.exports = { isEmail, limiter, send };
