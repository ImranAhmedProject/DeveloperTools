# Deployment guide — Vercel + `developer.imrantech.cyou`

This project deploys as **its own Vercel project**, separate from the portfolio. Nothing in the portfolio's deployment changes except one
redeploy so that its new "Developer Resources" links go live.

> The steps below were written from Vercel's documented workflow. They have **not** been executed against your Vercel or DNS accounts —
> only you can do that. Where a value depends on your dashboard (the DNS record), this guide tells you to copy it from the dashboard
> instead of guessing it.

## 1 · Prepare

1. Install Node.js 22 and run, in this folder: `npm ci && npm run check && npm run build`. All three must succeed before you deploy.
2. Create a **new private GitHub repository** (for example `imrantech-developer-resources`) and push this folder to it. The `.gitignore`
   already excludes `node_modules`, `.next`, `.env*` (except `.env.example`) and key files — do not remove those lines.
3. No environment variable is required. The defaults already point to `https://developer.imrantech.cyou` (this site) and
   `https://www.imrantech.cyou` (portfolio). Set `NEXT_PUBLIC_SITE_URL` only if you deploy under a different address.

## 2 · Create the Vercel project

1. Vercel dashboard → **Add New… → Project** → import the GitHub repository.
2. Framework preset: **Next.js** (detected automatically; `vercel.json` also states it). Root directory: `./`.
   Install command `npm ci` and build command `npm run build` come from `vercel.json`. Output directory: leave the default.
3. *Settings → General → Node.js Version*: **22.x**.
4. Click **Deploy**. When it finishes, open the generated `*.vercel.app` address and check the home page, a tool page, `/bn`,
   `/robots.txt` and `/sitemap.xml`. Every later push to the production branch deploys automatically.

## 3 · Connect the domain `developer.imrantech.cyou`

1. In the Vercel project: **Settings → Domains → Add** → enter `developer.imrantech.cyou` → *Add*.
2. Vercel now shows the DNS record this domain needs. **Use exactly what the dashboard shows** — for a subdomain this is normally a
   `CNAME` record, but the target value can be generic or specific to your project, so copy it from the dashboard rather than from any
   guide (including this one).
3. Open the DNS settings of the service that currently hosts the DNS for `imrantech.cyou` (your registrar, hosting panel or Cloudflare —
   whoever the domain's nameservers point to). Create the record:
   * **Type**: as shown in Vercel (usually `CNAME`)
   * **Name / Host**: `developer` (some panels want the full `developer.imrantech.cyou`)
   * **Value / Target**: the value from Vercel
   * **TTL**: automatic or 3600
   Delete any older `A`, `AAAA` or `CNAME` record that already exists for `developer`; a name can only have one of them.
4. **If DNS is on Cloudflare:** set the record's proxy status to **DNS only** (grey cloud) unless you deliberately follow Vercel's
   documented Cloudflare proxy setup. An orange-cloud proxy in front of Vercel can break certificate issuance or cause redirect loops.
5. Back in Vercel the domain shows *Invalid Configuration* until DNS propagates (minutes, occasionally a few hours). Use the **Refresh**
   button, or check from a terminal: `nslookup developer.imrantech.cyou` (Windows) / `dig developer.imrantech.cyou CNAME +short` (macOS, Linux).
6. Leave the portfolio's own domain settings alone: `www.imrantech.cyou` keeps pointing at the portfolio project.

## 4 · SSL certificate

Vercel issues and renews a free certificate automatically as soon as it can verify the DNS record; there is nothing to upload.

Verify it:

```bash
curl -sI https://developer.imrantech.cyou | head -n 12
```

Expect `HTTP/2 200`, a `strict-transport-security` header and no certificate warnings. In a browser the padlock must be closed and
`http://developer.imrantech.cyou` must redirect to `https://`. If the certificate stays *pending* for more than an hour, re-check the
record (wrong value, proxy enabled, a conflicting `CAA` record that does not allow `letsencrypt.org`).

## 5 · After the first production deploy

* `https://developer.imrantech.cyou/sitemap.xml` lists the pages; `robots.txt` points to it.
* View the source of the home page: the canonical URL must be `https://developer.imrantech.cyou/`, and the Open Graph image
  `https://developer.imrantech.cyou/og-default.png` must open.
* Run `npm run check:links -- --base=https://developer.imrantech.cyou --external` from your computer: it crawls the live site and
  requests every outbound URL once. Fix or remove anything it reports as broken.
* Run `npm run e2e -- --base=https://developer.imrantech.cyou` (needs Playwright, see `docs/TESTING.md`).
* **Google Search Console**: add `https://developer.imrantech.cyou` (URL-prefix property, or a Domain property via DNS TXT) and submit
  the sitemap. Optionally do the same in Bing Webmaster Tools.
* Redeploy the **portfolio** (`UpdatedPortfolioSite.zip` / its repository) so the "Developer Resources" header, footer and home-page links
  appear on `www.imrantech.cyou`.

## 6 · Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Vercel says *Invalid Configuration* for hours | The record is missing, has the wrong value, or a second record exists for the same name. Compare it with the dashboard value, character by character. |
| `ERR_TOO_MANY_REDIRECTS` | Cloudflare proxy with SSL mode *Flexible* in front of Vercel. Use *DNS only*, or set SSL to *Full (strict)* with the proxy on. |
| Certificate error right after adding the domain | Wait for propagation; certificates are issued only after DNS validates. |
| The site shows the portfolio instead of this project | The domain was added to the wrong Vercel project. Remove it there and add it to this one. |
| Build fails on Vercel but works locally | Compare Node versions (22.x) and run `npm ci` (not `npm install`) locally so the lockfile is honoured. |
| Social previews show an old image | Platforms cache previews; re-scrape with the Facebook Sharing Debugger / LinkedIn Post Inspector. |

## Rolling back

Vercel keeps every deployment: *Deployments → ⋯ → Promote to Production* on an older one restores it instantly, without a rebuild.
