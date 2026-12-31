// Lets a signed-in customer ask to move or cancel an appointment. It emails Holostasis and never changes the booking.
const { limiter, send } = require('./_email.js');
const backend = 'https://holostasis-automotive-draft.a1n2rf.chatgpt.site';
const cookieName = '__Host-holostasis_account=';
const tokenPattern = /^[0-9a-f]{64}$/;
const ukClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/London', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});
const tooMany = limiter(8);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (code, error) => res.status(code).json({ error });
  // Log why it failed, never who was asking or what they wrote.
  const unavailable = (code, upstreamStatus) => {
    console.error('Booking request not sent', JSON.stringify({ code, upstreamStatus }));
    return res.status(503).json({ error:'Your request could not be sent.', code });
  };
  if (req.method !== 'POST') return fail(405, 'Method not allowed.');
  if (req.headers.origin !== 'https://' + req.headers.host) return fail(403, 'Submit this request from the website.');
  let data;
  try {
    data = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch { /* Refused below. */ }
  if (!['move','cancel'].includes(data?.change)) return fail(400, 'Choose whether to move or cancel.');
  const message = typeof data.message === 'string' ? data.message.replace(/\r\n?/g,'\n').trim() : '';
  if (message.length > 1000) return fail(400, 'Please shorten your message.');
  if (data.change === 'move' && !message) return fail(400, 'Say which days or times would suit you.');

  const session = (req.headers.cookie || '').split(';').map(item => item.trim())
    .find(item => item.startsWith(cookieName))?.slice(cookieName.length) || '';
  if (!tokenPattern.test(session)) return fail(401, 'Log in again to send this request.');
  const accessToken = process.env.HOLOSTASIS_REVIEWS_TOKEN;
  if (!accessToken) return unavailable('NOT-CONFIGURED');

  // Look the appointment up with the customer's own session, so nobody can ask about someone else's.
  let account;
  try {
    const response = await fetch(backend + '/api/customer-account', {
      headers: { 'OAI-Sites-Authorization':'Bearer ' + accessToken, 'X-Holostasis-Session':session },
      signal: AbortSignal.timeout(15000),
      redirect: 'manual',
    });
    if (!response.headers.get('content-type')?.includes('application/json')) return unavailable('UNEXPECTED-REPLY', response.status);
    if (response.status === 401) return fail(401, 'Log in again to send this request.');
    if (!response.ok) return unavailable('SERVICE-ERROR', response.status);
    account = await response.json();
  } catch {
    return unavailable('UNREACHABLE');
  }
  if (account.customer?.isAdmin) return fail(403, 'Use Manage Calendar to change bookings.');
  const now = ukClock.format(new Date());
  const booking = account.bookings?.find(item => item.day === data.day && item.time === data.time && item.service === data.service &&
    item.status === 'confirmed' && item.day + ' ' + item.time >= now);
  if (!booking) return fail(409, 'This appointment may have changed. Refresh the page and try again.');
  if (tooMany(session)) return fail(400, 'You have sent several requests in the last hour. Please email hello@holostasis.co.uk.');

  const { name, email } = account.customer;
  const verb = data.change === 'move' ? 'Move' : 'Cancel';
  const problem = await send(req.sendEmail, {
    replyTo: email,
    subject: verb + ' request: ' + booking.service + ', ' + booking.day + ' ' + booking.time,
    text: [
      (name || 'A customer') + ' has asked to ' + data.change + ' this appointment. Nothing has changed yet: update it in Manage Calendar and let them know.',
      ['Service: '+booking.service, 'Date: '+booking.day, 'Time: '+booking.time+(booking.end_time ? '–'+booking.end_time : ''),
        'Email: '+(email || 'see Manage Bookings'), ...(booking.phone ? ['Phone: '+booking.phone] : [])].join('\n'),
      ...(message ? ['Their message:\n'+message] : []),
    ].join('\n\n'),
  });
  return problem ? unavailable(problem.code, problem.status) : res.status(200).json({ ok:true });
};
