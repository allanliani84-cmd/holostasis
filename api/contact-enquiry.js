const { isEmail, limiter, send } = require('./_email.js');

// Each entry: label in the email and longest accepted text.
const optional = {
  budget: ['Budget', 80],
  timeline: ['Timeline', 150],
  contactPreference: ['Best contact', 40],
  references: ['Links or references', 1500],
};
const tooMany = limiter(8);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const fail = (code, error, field) => res.status(code).json({ error, field });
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
  const oneLine = name => text(name).replace(/\s+/g,' ');
  const name = oneLine('name');
  if (!name || name.length > 100) return fail(400, 'Enter your name.', 'name');
  const email = text('email');
  if (!isEmail(email)) return fail(400, 'Enter a valid email address.', 'email');
  const project = oneLine('projectType');
  if (!project || project.length > 60) return fail(400, 'Choose a project type.', 'projectType');
  const details = text('details');
  if (!details) return fail(400, 'Tell me what you need.', 'details');
  if (details.length > 3000) return fail(400, 'Please shorten your project details.', 'details');
  const lines = [];
  for (const [field, [label, longest]] of Object.entries(optional)) {
    const value = field === 'references' ? text(field) : oneLine(field);
    if (value.length > longest) return fail(400, 'Please shorten this answer: '+label.toLowerCase()+'.', field);
    if (value) lines.push(label+': '+value);
  }

  if (req.sendEmail && tooMany(req.headers['x-vercel-forwarded-for'] || '')) {
    return fail(429, 'You have sent several enquiries in the last hour.');
  }
  const problem = await send(req.sendEmail, {
    subject: project+' enquiry from '+name,
    replyTo: email,
    text: [
      'New enquiry from the Contact page. Reply to this email to answer '+name+'.',
      ['Project type: '+project, 'Name: '+name, 'Email: '+email, ...lines].join('\n'),
      'Project details:\n'+details,
    ].join('\n\n'),
  });
  if (problem) {
    // Log why sending failed, never who was writing or what they wrote.
    console.error('Contact enquiry not sent', JSON.stringify(problem));
    return res.status(503).json({ error:'Your enquiry could not be sent.', code:problem.code });
  }
  return res.status(200).json({ ok:true });
};
