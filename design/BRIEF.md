# Design brief — Live site redesign

## Goal

The owner likes the **dashboard look** and wants a **more modern retool** of the whole Live site: the widgets, the charts, the layout and the overall feel. Make it cleaner, more modern and easier to scan, while keeping it a clear public trading dashboard.

This is a **presentation redesign only**. The data feeds, data files, routine scripts and checks stay as they are, so the site keeps updating while you work.

Read `AGENTS.md` first. Its rules are binding.

## Constraints

- Presentation only. Never delete or rename data JSON files, data loaders, routine scripts or checks. Never weaken a check.
- Keep every page and section listed below, with the same data behind it.
- No footers. No filler headers, banners or taglines.
- Full page width, no wide side margins.
- Figtree font only.
- Scores to 2 decimals.
- Abbreviations spelled out in plain English.
- Labels say "Live", never "Family".
- Short trader tip-sheet copy.
- Desk and bank labels only. No source, service or person names anywhere on the public pages.
- No paid trade-flow, Portfolio or member-only content.
- Keep the light/dark toggle and the New Today link/pill.
- Works on desktop and phone, in light and dark mode.
- Plain HTML/CSS/JS on Vite. No React or new framework. No paid UI kits.
- Never invent data. Leave gaps for weeks with no real print.
- Open a pull request only. Never merge or deploy.

## Current Live pages and sections (keep all of them)

Live is served under `/positioning-pct/` (Vite `base`).

| Page | Path in repo | Main data sources |
| --- | --- | --- |
| Home / landing: hero, this week's Desk read, what's landed on the Desk (New Today), Desk links, how to read, Market Health board | `index.html`, `src/landing.js`, `src/landing-week.js`, `src/market-health.js` | `public/data/desk-composite.json`, `public/data/desk/brief.json`, `public/data/new-today.json`, `public/data/vault/*` |
| The Desk: Soft ↔ Crowded weekly board, Positioning, Trade ideas, Soft ↔ Crowded desk, Charts, Vol · Credit · Momentum wall, Desk Vol Gauge, Credit Spread Regime, MAG7 Oscillator, breadth charts (NY Summation, Nasdaq Summation, Nasdaq 5-day, Nasdaq-100 20-day, Nasdaq 50-day, Nasdaq 200-day, NY Highs − Lows, NY Advance − Decline) | `desk/index.html`, `src/market-health.js`, `src/vault-wall.js`, `src/vault-breadth.js`, `src/desk-narrative.js` | `public/data/desk-composite.json`, `public/data/desk/*.json`, `public/data/bank-prints/*.json`, `public/data/vault/soft-crowded/`, `vol-stress/`, `credit-spread-regime/`, `spot-vol-beta/`, `mag7/`, `breadth/`, `soft-vol/` |
| Positioning: Soft ↔ Crowded, Credit, Options & Soft Vol, Full desk, Charts | `positioning/index.html`, `positioning/desk/`, `positioning/charts/`, `positioning/ideas/` | `public/data/vault/soft-crowded/`, `public/data/desk/positioning-history.json`, `public/data/desk/sector-prints.json` |
| Vol · Credit · Momentum | `vol/index.html` | `public/data/vault/vol-stress/`, `credit-spread-regime/`, `soft-vol/` |
| SPX Levels | `spx-levels/index.html` | page data in the repo |
| New Today | `new-today/index.html`, `src/new-today*.js` | `public/data/new-today.json`, `public/data/new-today/` |
| Search | `search/index.html`, `src/search-page.js` | `public/data/reference/tickers.json` |
| How to read | `how-to-read/index.html`, `src/how-to-read.js` | static copy |
| Member area pages (Vault, Options Flow, sign-in walls) | `vault/`, `options-flow/`, `m4c8q/` | keep them working and gated exactly as they are; do not expose paid content publicly |
| Not found | `404.html`, `insight/` | static |

Theme code: `src/theme.js`. Shared styles: `src/styles.css`, `src/public.css`, `src/tokens.css`.

## Note on the published Live

The Live site published on Cloudflare is built from this repo's `main`, with the owner's footer removal applied at publish time. Do not add footers back.

## Done means

- Every page above still loads and shows the same data.
- `npm run check`, `npm run build` and the paid-data check pass.
- A pull request is open, with the preview link comment, ready for the owner to review.
