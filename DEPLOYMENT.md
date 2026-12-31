# Holostasis deployment

The holostasis-kjng Vercel project serves holostasis.co.uk and www.holostasis.co.uk. Review reading/submission is connected server-side to the existing private Cloudflare D1-backed service, using the approved HOLOSTASIS_REVIEWS_TOKEN secret stored in Vercel production and preview. Never put its value in source or browser files.

Owner review moderation redirects to the private ChatGPT-authenticated dashboard. Publishing feedback still requires owner approval. The separate holostasis Vercel project does not serve the custom domain and has not been configured with the private reviews connection.

Staged production checks: homepage and all four service pages return HTTP 200 with the expected forms; review reading returns JSON; invalid submissions return HTTP 400; public moderation is denied with HTTP 403. Enquiries open email drafts that customers must send. Uber travel remains separately quoted.

## Cloudflare

The website can also run on Cloudflare Workers. `wrangler.jsonc` holds the settings, `cloudflare/worker.js` runs the functions in `api/`, `.assetsignore` lists the public files, and `_redirects` copies the redirects in `vercel.json`. Vercel ignores these files. Until the domain is moved, Vercel remains the live website.

The Worker needs the same secrets as Vercel, added under Settings, Variables and Secrets: HOLOSTASIS_REVIEWS_TOKEN and RESEND_API_KEY. Use the Cloudflare account connected to the allanliani84-cmd GitHub account.
