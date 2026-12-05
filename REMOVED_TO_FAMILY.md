# Removed to Family

Live (this repo, GitHub Pages) is free and public at Stage 1. The Family site is a separate, link-only site with no sign-in. Its URL never appears in this repo.

- **Stage 1** (this change): Desk research is public. No public page or the assets it loads carries a sign-in wall, Clerk, a publishable key, pricing, the Family entry path, or a link to a Family path. Family pages and held Options Flow / Portfolio routes still build here, gated and unlinked. Paid flow / portfolio / analyzer JSON was already removed by #114 / #116 and is not re-added.
- **Stage 2** (follow-up, after Family use is confirmed): delete every stage 2 row below, remove Clerk from Live, and set `LIVE_STAGE = "2"` in `scripts/live-stage.mjs`. `/m4c8q/` becomes a plain 404 with no redirect. The owner then deletes the `VITE_CLERK_PUBLISHABLE_KEY` Actions repository variable.

No script, npm script, or workflow writes the flow, Spotlights, scorecard, or Portfolio data. `pages.yml` only builds and deploys.

SHAs are the last commit touching the path on `main` before this change.

| path | kind | last commit SHA | stage | note |
|---|---|---|---|---|
| `coming-soon/index.html` | page | `99f0826` | stage 1 | Deleted. Coming soon upsell tiles; nothing moves to Family. |
| `vault/new-today/index.html` | page | `99f0826` | stage 1 | Replaced by a redirect to the public `/new-today/`. |
| `vault/index.html` | page | `99f0826` | stage 1 | Edited. Sign-in wall, template, Options Flow / Portfolio / preview tiles removed; now Desk research. |
| `vault/soft-crowded/index.html` | page | `99f0826` | stage 1 | Edited. Sign-in wall and gate removed; pack and basis now public. |
| `vault/vol-credit-momentum/index.html` | page | `99f0826` | stage 1 | Edited. Sign-in wall and gate removed; wall now public. |
| `vault/archive/index.html` | page | `99f0826` | stage 1 | Edited. Sign-in wall and gate removed; archive now public without Options Flow rows. |
| `vite.config.js` | script | `277a42d` | stage 1 | Edited. `comingSoon` input removed. |
| `src/hub-gate.js` | script | `32663b1` | stage 1 | Edited. Sign-out stays on the current page instead of naming the entry path. |
| `insight/vol/index.html` | page | `99f0826` | stage 1 | Edited. `data-family-entry` flag no longer names the entry path. Deleted at stage 2. |
| `src/vault-pack.js` | script | `20a65e3` | stage 1 | Edited. Public Trade ideas never fetches prints.json; Desk research titles. |
| `src/new-today-window.js` | script | `20a65e3` | stage 1 | Edited. `shownSource` shows unapproved labels as Desk. |
| `public/data/flow/**` | data | `677c404` | stage 1 | Already removed from Live by #114 / #116 (paid-data stopgap). Not re-added. |
| `public/data/vault/portfolio/**` | data | `4082c36` | stage 1 | Already removed from Live by #114 / #116. Not re-added. Route stays until stage 2. |
| `public/data/hub-analyzer-marks.json` | data | `677c404` | stage 1 | Already removed from Live by #114. Not re-added. |
| `m4c8q/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `m4c8q/new-today/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `m4c8q/options-flow/dollar/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `m4c8q/options-flow/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `m4c8q/options-flow/scorecard/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `m4c8q/options-flow/spotlights/index.html` | page | `99f0826` | stage 2 | Family page. Deleted at stage 2 so `/m4c8q/` is a plain 404. No redirect. |
| `insight/vol/index.html` | page | `99f0826` | stage 2 | Family vol page (Clerk gate). Deleted at stage 2. |
| `options-flow/dollar/index.html` | route | `99f0826` | stage 2 | Options Flow route, gated and unlinked until stage 2. |
| `options-flow/index.html` | route | `99f0826` | stage 2 | Options Flow route, gated and unlinked until stage 2. |
| `options-flow/scorecard/index.html` | route | `99f0826` | stage 2 | Options Flow route, gated and unlinked until stage 2. |
| `options-flow/spotlights/index.html` | route | `99f0826` | stage 2 | Options Flow route, gated and unlinked until stage 2. |
| `vault/portfolio/index.html` | route | `99f0826` | stage 2 | Mock Portfolio route, gated and unlinked until stage 2. Journal data already gone. |
| `src/vault-gate.js` | script | `9142d07` | stage 2 | Clerk gate for the held pages. |
| `src/vault-signin.js` | script | `9142d07` | stage 2 | Clerk sign-in card. |
| `src/vault-allowlist.js` | script | `9142d07` | stage 2 | Vault email allowlist. |
| `src/family-allowlist.js` | script | `32663b1` | stage 2 | Family allowlist and entry path. |
| `src/hub-gate.js` | script | `32663b1` | stage 2 | Family Clerk gate. |
| `src/vault-portfolio.js` | script | `677c404` | stage 2 | Portfolio renderer. |
| `src/options-flow.js` | script | `677c404` | stage 2 | Options Flow renderer. |
| `src/options-flow-hub.js` | script | `677c404` | stage 2 | Options Flow hub. |
| `src/spotlights.js` | script | `677c404` | stage 2 | Spotlights renderer. |
| `src/scorecard.js` | script | `677c404` | stage 2 | Scorecard renderer. |
| `src/scorecard.css` | script | `99f0826` | stage 2 | Scorecard styles. |
| `src/hub-analyzer.js` | script | `677c404` | stage 2 | Hub analyzer. |
| `src/analyzer-marks.js` | script | `677c404` | stage 2 | Hub analyzer marks loader. |
| `src/analyzer-math.js` | script | `e7d3b5b` | stage 2 | Hub analyzer math. |
| `src/analyzer.css` | script | `e7d3b5b` | stage 2 | Hub analyzer styles. |
| `src/desk-brief.js` | script | `f319189` | stage 2 | Family desk brief. |
| `src/vault-pulse.js` | script | `f319189` | stage 2 | Family pulse for the desk brief. |
| `package.json` | script | `99f0826` | stage 2 | Edited. Remove `@clerk/clerk-js`. |
| `package-lock.json` | script | `287a3c0` | stage 2 | Edited. Regenerated without `@clerk/*`. |
| `.env.example` | script | `287a3c0` | stage 2 | Edited. Remove `VITE_CLERK_PUBLISHABLE_KEY`. |
| `.github/workflows/pages.yml` | workflow | `677c404` | stage 2 | Edited. Remove the `VITE_CLERK_PUBLISHABLE_KEY` build env. |
| `vite.config.js` | script | `277a42d` | stage 2 | Edited. Remove the m4c8q, insight/vol, options-flow and vault/portfolio inputs. |
| `scripts/live-stage.mjs` | script | `—` | stage 2 | Edited. Set `LIVE_STAGE` to `"2"`. |
