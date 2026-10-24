# Marketplace — Frontend

Static HTML/CSS/SCSS/vanilla-JS frontend for a generic marketplace demo. No framework, no
client-side build beyond SASS → CSS. Site content lives in `site/`. Backend is a separate repo
(`marketplace-backend`, Node/Express + Supabase, deployed on Railway).

## Build

```
npm run build:css     # compiles sass/main.scss -> site/Styles/main.compiled.css
npm run watch:css      # same, in watch mode
```

There is no other build step. Compiled CSS is committed to the repo (not generated at request
time by the host), so `build:css` must be run and the result committed before pushing any SCSS
change.

## Page conventions

- **Every page** has one `<main id="main-content">` (the masthead's "Skip to content" link
  targets it), a unique `<title>` ending "— Marketplace", and a `<!-- SEO -->` block under the
  title: meta description, plus canonical + Open Graph/Twitter tags on public pages, or
  `<meta name="robots" content="noindex">` on account/admin/seller/checkout/auth pages. A new
  public page also goes in `sitemap.xml` (clean URLs, no `.html`: the Worker redirects those).
  `listing.html` sets its title, description, canonical and share tags per listing in
  `js/listing.js`. The share image is `Images/og-image.jpg` (1200x630).
- **User content is text, not HTML**: set it with `textContent`, or `escapeHtml()` it inside an
  `innerHTML` template. URLs from the database (e.g. ad links) go through an http(s) check before
  they become an `href`.
- **Keyboard focus**: `Styles/masthead.css` (loaded by every page) has the site-wide
  `:focus-visible` ring; don't add `outline: none` without a visible replacement.
- **supabase-js is pinned** (`@2.118.0`) with an SRI `integrity` hash on every page. To upgrade,
  change the version on every page and recompute the hash:
  `curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`.
- The footer (`js/site-footer.js`) carries the "Portfolio demo: not a real shop" notice and the
  Privacy link; keep both.

## Git history (reset 2026-10-11)

On 2026-10-11 this repo's entire history was replaced with a single commit, "Initial commit:
Marketplace demo", whose files are byte-for-byte identical to the old `main`. The old history
contained the original client project's name and its old niche, and the repo had been public;
the reset removes them from the history this repo serves. The repo is private.

The old history survives only as a git bundle in `marketplace/git-backups/` on Harrison's machine,
outside this repo. Rules:

- **Never restore from that bundle into this repo** -- no fetch, pull, merge, cherry-pick or
  `git bundle unbundle` into this working copy, and never as a branch or tag here.
- **Never push the bundle, or any commit from it, anywhere** -- not to GitHub (this repo or any
  other), not to a gist, artifact or upload.
- Don't commit `git-backups/` or any `.bundle` file.

## Push and deploy approval

When Harrison pastes a prompt that includes push and/or deploy steps, the paste itself is his
approval for them, for this frontend and the backend alike. Carry those steps out without
stopping to ask for confirmation. The prompt's own conditions still apply (for example, "if a
check fails, do not deploy" means do not push to `main`, since a push is the deploy).

For both repos a push to `main` is the deploy (see Deployment below, and Railway for the
backend). "Deploy" means: push, wait for the build to finish, then verify the live site. Do not
run `wrangler deploy` after a push -- it's only a fallback for when the git build is broken.

## Deployment

**Active host: Cloudflare Workers (static assets).**

- Worker name: `portfolio-marketplace-frontend`
- Live URL: **https://portfolio-marketplace-frontend.kingharrison1999.workers.dev** — this is the
  real, deployed host, and the only one the backend accepts: Railway's `FRONTEND_URL` is set to
  it, which drives both the backend's CORS allow-list and Stripe's `success_url`/`cancel_url`.
- Cloudflare account ID: `b2d08bce33c8d391a114f7297ee2575e`
- Build command: `npm run build:css` (compiled CSS is committed anyway, see Build above)
- Published directory: `site` (same as `netlify.toml`, which still holds the canonical build
  config even though Netlify is no longer the active host — see below)

**A push to `main` is the deploy.** The Worker has Cloudflare's own git integration (Workers
Builds, connected to this GitHub repo): every push to `main` builds and deploys the Worker within
about a minute, and shows on the commit as the GitHub check run "Workers Builds:
portfolio-marketplace-frontend". So: run `npm run build:css` and commit if any SCSS changed, push,
wait for that check run to succeed, then verify the change on the live URL. Check the build and
what's live with:

```
gh api repos/KingHarrison1999/portfolio-marketplace-frontend/commits/<sha>/check-runs --jq '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
wrangler deployments list --name portfolio-marketplace-frontend
```

Builds deploy from the GitHub checkout, so the live files have LF line endings even though a
Windows working copy has CRLF -- compare ignoring line endings.

**Fallback only** -- if the git build is broken -- deploy by hand (from the repo root, after
`npm run build:css` if any SCSS changed). Don't run this after a normal push: the git build
replaces the manual version within seconds, so its Version ID isn't the one that ends up live.

```
wrangler deploy
```

The Worker is assets-only — no script, no bindings. Its settings (name, compatibility date,
`./site` assets directory) live in `wrangler.jsonc`, which Workers Builds also reads: without it
a bare `npx wrangler versions upload` (the branch-build command) fails with "Missing
entry-point to Worker script or to assets directory". The compatibility date matches the live
version (check with `wrangler versions view <version-id> --name
portfolio-marketplace-frontend`). Add `--dry-run` to validate without uploading. This deploys the
Worker only; it never touches the old Cloudflare Pages project (that would be
`wrangler pages deploy`, which must never be run for this site).

If `wrangler` isn't already authenticated in whatever environment is doing the deploy, that's a
one-time `wrangler login` (or a supplied `CLOUDFLARE_API_TOKEN`) first — same pattern as the
`gh`/`railway`/`supabase` CLI logins this project already depends on.

**Do not deploy to, link to, or reference any Cloudflare Pages project for this site.** An older
Pages deployment exists from before the move to Workers; it's stale (pre-Stripe), blocked by the
backend's CORS, and named after the original client project — that client's name must never
appear anywhere in this portfolio demo, including docs and test URLs.

### Legacy: Netlify (retired, not deleted)

Netlify was the original host and is being retired in favor of Cloudflare Workers (Netlify's
free-tier deploy credits ran out mid-cycle). **It has been left untouched** — not deleted, not
reconfigured — it's just no longer the active deploy target; don't assume it reflects the current
`main` branch.

Known Netlify site: the original production Netlify deployment (hostname omitted here — it
carries old client-era branding) — confirmed by logging into app.netlify.com directly: deploy
history matches this repo's actual work. It sits behind Netlify's Edge Access (account-login
gate, HTTP 401 to anonymous requests, real `site_id` `772012cd-2c04-47a8-9652-d901d522401d`), so
it won't load for a logged-out visitor or a plain HTTP request — that's expected, not a sign
anything is broken.

**Resolved discrepancy:** during the move off Netlify, a second, unrelated Netlify site
was also found live too, serving a stale, leftover pre-rebrand "Design Chooser" placeholder page
(it happened to share this repo's folder name at the time, before that folder was renamed away
from old client-era branding) with no connection to this project's real content or deploy
history. **The Cloudflare Worker above
(portfolio-marketplace-frontend.kingharrison1999.workers.dev) is the only host serving current,
real content going forward.**
