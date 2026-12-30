const { createHmac } = require('node:crypto');
const { isIP } = require('node:net');
const { estimatePackage, money } = require('../quote-model.js');
const backend = 'https://holostasis-automotive-draft.a1n2rf.chatgpt.site';
const cookieName = '__Host-holostasis_account=';
const tokenPattern = /^[0-9a-f]{64}$/;

// Describe the chosen package from the shared price list, never from prices or text sent by the browser.
function describe(quote, data) {
  const vehicle = quote.pack.clean === 'bike' ? 'motorbike'
    : quote.pack.clean ? (['medium','large'].includes(data.size) ? data.size : 'small')
    : ['car','motorbike'].includes(data.vehicle) ? data.vehicle : '';
  return [
    ...(vehicle ? ['Vehicle: '+vehicle] : []),
    ...quote.lines.slice(1).map(line => line.label),
    'Website estimate: '+money(quote.min)+(quote.max===quote.min ? '' : '–'+money(quote.max))+', travel not included',
  ].join('\n');
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (code, error) => res.status(code).json({ error });
  // Log why the calendar failed, never who was booking. The same short code is shown to the customer.
  let action = 'load';
  const unavailable = (code, upstreamStatus) => {
    console.error('Booking calendar unavailable', JSON.stringify({ code, action, upstreamStatus }));
    return res.status(503).json({ error:'The booking calendar is temporarily unavailable.', code });
  };
  if (!['GET', 'POST'].includes(req.method)) return fail(405, 'Method not allowed.');
  const accessToken = process.env.HOLOSTASIS_REVIEWS_TOKEN;
  if (!accessToken) return unavailable('NOT-CONFIGURED');

  const ip = req.headers['x-vercel-forwarded-for'];
  const holdClient = typeof ip === 'string' && isIP(ip) ? createHmac('sha256', accessToken).update(ip).digest('hex') : '';
  const cookie = (req.headers.cookie || '').split(';').map(item => item.trim())
    .find(item => item.startsWith(cookieName));
  const session = cookie?.slice(cookieName.length) || '';
  let body;
  if (req.method === 'POST') {
    if (req.headers.origin !== 'https://' + req.headers.host) return fail(403, 'Use the website to book.');
    try {
      const data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!['availability','hold','release','book'].includes(data?.action)) return fail(400, 'Invalid booking action.');
      action = data.action;
      const quote = data.package ? estimatePackage(data.package, data) : null;
      if (data.package && !quote) return fail(400, 'Choose your service and extras again.');
      const booking = action==='book';
      const notes = booking && quote ? [describe(quote, data), data.notes].filter(Boolean).join('\n') : data.notes;
      if (booking && notes?.length>1000) return fail(400, 'Please shorten your notes.');
      body = JSON.stringify({
        action:data.action,id:data.id,key:data.key,name:data.name,email:data.email,phone:data.phone,
        location:data.location,notes,website:data.website,asGuest:data.asGuest,termsVersion:data.termsVersion,
        day:data.day,time:data.time,postcode:data.postcode,
        ...(booking ? {} : {
          package:data.package,size:data.size,petHair:data.petHair,photos:data.photos,
          filming:data.filming,shortReels:data.shortReels,longVideos:data.longVideos,
        }),
      });
      if (body.length>5000) return fail(413, 'The request is too large.');
    } catch {
      return fail(400, 'Invalid booking request.');
    }
  }

  try {
    const response = await fetch(backend + '/api/booking-calendar', {
      method: req.method,
      headers: {
        'OAI-Sites-Authorization': 'Bearer ' + accessToken,
        ...(tokenPattern.test(session) ? { 'X-Holostasis-Session': session } : {}),
        ...(body && holdClient ? { 'X-Holostasis-Hold-Client': holdClient } : {}),
        ...(body ? { 'Content-Type': 'application/json', Origin: backend } : {}),
      },
      body,
      signal: AbortSignal.timeout(12000),
      // Never follow a redirect: it means the private service refused this website's access token.
      redirect: 'manual',
    });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      const refused = [401,403].includes(response.status) || (response.status>=300 && response.status<400);
      return unavailable(refused ? 'ACCESS-REFUSED' : 'UNEXPECTED-REPLY', response.status);
    }
    const result = await response.json();
    if (response.status>=500) return unavailable('SERVICE-ERROR', response.status);
    return res.status(response.status).json(result);
  } catch (error) {
    return unavailable(error?.name==='TimeoutError' ? 'TIMEOUT' : error instanceof SyntaxError ? 'UNEXPECTED-REPLY' : 'UNREACHABLE');
  }
};
