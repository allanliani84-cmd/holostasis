# Holostasis deployment

The holostasis Cloudflare Worker has served www.holostasis.co.uk since 31 December 2026; see Cloudflare below. The holostasis-kjng Vercel project still deploys from `main` and is kept as a fallback. Review reading/submission is connected server-side to the existing private Cloudflare D1-backed service, using the approved HOLOSTASIS_REVIEWS_TOKEN secret stored in Cloudflare, and in Vercel production and preview. Never put its value in source or browser files.

Owner review moderation redirects to the private ChatGPT-authenticated dashboard. Publishing feedback still requires owner approval. The separate holostasis Vercel project has never served the custom domain and has not been configured with the private reviews connection.

Staged production checks: homepage and all four service pages return HTTP 200 with the expected forms; review reading returns JSON; invalid submissions return HTTP 400; public moderation is denied with HTTP 403. Contact and editing enquiries, and requests to move or cancel a booking are emailed to hello@holostasis.co.uk by Cloudflare Email Sending, which needs no key. The domain must be set up under Compute, Email Service, Email Sending, and hello@holostasis.co.uk must be a verified destination address. Vercel cannot send these emails, so customers there are offered an email draft instead. Uber travel remains separately quoted.

## Cloudflare

The live website runs on Cloudflare Workers, and Cloudflare deploys `main` automatically. `wrangler.jsonc` holds the settings, `cloudflare/worker.js` runs the functions in `api/`, `.assetsignore` lists the public files, and `_redirects` copies the redirects in `vercel.json`. Vercel ignores these files.

The Worker needs the same secret as Vercel, added under Settings, Runtime variables and secrets (not the Builds section): HOLOSTASIS_REVIEWS_TOKEN. Generating a new HOLOSTASIS_REVIEWS_TOKEN cancels the old one, so update every host straight away. Use the Cloudflare account connected to the allanliani84-cmd GitHub account.

The domain is registered with GoDaddy and uses Cloudflare nameservers. A Worker route sends `www.holostasis.co.uk/*` to the Worker, and a redirect rule sends holostasis.co.uk to www. Only the `holostasis.co.uk` A record and `www` are proxied (orange). Keep every other DNS record as DNS only, because they run the Microsoft 365 email.

Cloudflare adds its Web Analytics script to the pages on this domain. It is not in this repository, and the privacy page describes it. If it is turned off, remove that wording.

To go back to Vercel, set those two records to DNS only.
