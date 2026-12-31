const { createHash } = require('node:crypto');

// Resend's shared test sender needs no domain setup, but it only delivers to the address that owns the Resend account.
const from = 'Holostasis website <onboarding@resend.dev>';
const to = 'hello@holostasis.co.uk';

// Each entry: label in the email, longest accepted text, and an optional format to check.
const wholeNumber = /^[1-9]\d{0,4}$/;
const optional = {
  photos: ['Number of photos', 5, wholeNumber],
  footage: ['Raw footage (minutes)', 7, /^\d{1,5}(\.\d)?$/],
  finalLength: ['Finished video length', 80],
  pieces: ['What they need', 150],
  format: ['Platform or format', 150],
  files: ['Files link', 1000],
  deadline: ['Preferred deadline', 10, /^\d{4}-\d\d-\d\d$/],
  budget: ['Budget', 80],
  references: ['References', 1200],
};
const everyType = ['files','deadline','budget','references'];
const types = {
  photo: ['Photo editing', ['photos','format']],
  video: ['Video editing', ['footage','finalLength','format']],
  social: ['Social media content', ['pieces','format']],
  custom: ['Custom project', []],
};

// Slows down repeated sending. Each server instance keeps its own count, so this is a speed bump, not a guarantee.
const hour = 3600000;
const recent = new Map();
function tooMany(ip) {
  const now = Date.now();
  for (const [key, times] of recent) if (now - times.at(-1) > hour) recent.delete(key);
  const times = (recent.get(ip) || []).filter(time => now - time < hour);
  if (times.length >= 8) return true;
  recent.set(ip, [...times, now]);
  return false;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (code, error, field) => res.status(code).json({ error, field });
  // Log why sending failed, never who was writing or what they wrote.
  const unavailable = (code, upstreamStatus) => {
    console.error('Editing enquiry not sent', JSON.stringify({ code, upstreamStatus }));
    return res.status(503).json({ error:'Your enquiry could not be sent.', code });
  };
  if (req.method !== 'POST') return fail(405, 'Method not allowed.');
  if (req.headers.origin !== 'https://' + req.headers.host) return fail(403, 'Use the website to send an enquiry.');

  let data;
  try {
    data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch { /* Refused below. */ }
  if (!data || typeof data !== 'object') return fail(400, 'Invalid enquiry.');
  // Hidden from people, so only automated spam fills it in. Answer normally so it learns nothing.
  if (data.website) return res.status(200).json({ ok:true });

  const text = name => typeof data[name] === 'string' ? data[name].replace(/\r\n?/g,'\n').trim() : '';
  const type = Object.hasOwn(types, text('work')) ? types[text('work')] : null;
  if (!type) return fail(400, 'Choose the type of work.', 'work');
  const name = text('name').replace(/\s+/g,' ');
  if (!name || name.length > 100) return fail(400, 'Enter your name.', 'name');
  const email = text('email');
  if (email.length > 200 || !/^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(email)) {
    return fail(400, 'Enter a valid email address.', 'email');
  }
  const brief = text('brief');
  if (brief.length < 10) return fail(400, 'Tell me a little more about what you need.', 'brief');
  if (brief.length > 2500) return fail(400, 'Please shorten your description.', 'brief');
  const lines = [];
  for (const field of [...type[1], ...everyType]) {
    const value = text(field);
    if (!value) continue;
    const [label, longest, format] = optional[field];
    if (value.length > longest || (format && !format.test(value))) return fail(400, 'Check this answer: '+label.toLowerCase()+'.', field);
    lines.push(label+': '+value);
  }
  if (text('files')) {
    if (data.rights !== 'yes') return fail(400, 'Confirm that you own the files or have permission for them to be edited.', 'rights');
    lines.push('Owns the files or has permission: yes');
  }

  const key = process.env.RESEND_API_KEY;
  if (!key) return unavailable('NOT-CONFIGURED');
  if (tooMany(req.headers['x-vercel-forwarded-for'] || '')) {
    return fail(429, 'You have sent several enquiries in the last hour.');
  }

  const body = JSON.stringify({
    from,
    to: [to],
    reply_to: email,
    subject: type[0]+' enquiry from '+name,
    text: [
      'New enquiry from the Visual Layouts page. Reply to this email to answer '+name+'.',
      ['Type of work: '+type[0], 'Name: '+name, 'Email: '+email, ...lines].join('\n'),
      'What they need:\n'+brief,
    ].join('\n\n'),
  });
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'User-Agent': 'website-enquiry/1.0',
        // The same enquiry always has the same key, so sending it again within 24 hours cannot deliver it twice.
        'Idempotency-Key': 'enquiry-' + createHash('sha256').update(body).digest('hex'),
      },
      body,
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const code = [401,403].includes(response.status) ? 'ACCESS-REFUSED' : response.status===429 ? 'LIMIT-REACHED' : 'SERVICE-ERROR';
      return unavailable(code, response.status);
    }
    // Only confirm once the email service has accepted the message and given it a reference.
    const result = await response.json();
    if (!result?.id) return unavailable('UNEXPECTED-REPLY', response.status);
    return res.status(200).json({ ok:true });
  } catch (error) {
    return unavailable(error?.name==='TimeoutError' ? 'TIMEOUT' : error instanceof SyntaxError ? 'UNEXPECTED-REPLY' : 'UNREACHABLE');
  }
};
