// Runs the functions in api/ on Cloudflare. They are written for Vercel, so this gives them the same request and response.
// Pages, images, styles and scripts never reach this file: Cloudflare serves them directly.
const largestBody = 4.5 * 1024 * 1024; // The same limit as Vercel.
const reply = (status, error) => Response.json({ error }, { status, headers:{ 'Cache-Control':'no-store' } });

function load(name) {
  // Files starting with an underscore are shared code, not addresses on the website.
  if (!/^[a-z][a-z-]*$/.test(name)) return null;
  try { return require(`../api/${name}.js`); }
  catch (error) {
    if (/not found in bundle/i.test(error?.message)) return null;
    throw error;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const handler = url.pathname.startsWith('/api/') ? load(url.pathname.slice(5)) : null;
    if (!handler) return new Response('Page not found', { status:404 });
    if (Number(request.headers.get('content-length')) > largestBody) return reply(413, 'That is too large to send.');

    const headers = Object.fromEntries(request.headers);
    headers.host = url.host;
    // Cloudflare sets this address itself. Never trust one sent by the visitor.
    delete headers['x-vercel-forwarded-for'];
    const address = request.headers.get('cf-connecting-ip');
    if (address) headers['x-vercel-forwarded-for'] = address;

    const answer = { status:200, headers:new Headers(), body:null };
    const res = {
      setHeader(name, value) { answer.headers.set(name, value); return res; },
      status(code) { answer.status = code; return res; },
      send(body) { answer.body = body; return res; },
      json(value) {
        answer.headers.set('Content-Type', 'application/json; charset=utf-8');
        return res.send(JSON.stringify(value));
      },
    };
    try {
      await handler({
        method: request.method,
        headers,
        query: Object.fromEntries(url.searchParams),
        body: ['GET','HEAD'].includes(request.method) ? undefined : await request.text(),
        sendEmail: env.EMAIL && (message => env.EMAIL.send(message)),
      }, res);
    } catch (error) {
      // Log the kind of failure only: the message could hold a customer's details.
      console.error('Function failed', url.pathname, error?.name);
      return reply(500, 'Something went wrong. Please try again.');
    }
    return new Response(answer.body, answer);
  },
};
