# AGENTS.md — Live site (vannatrader-hub/positioning-pct, public)

Instructions for coding agents (for example ChatGPT Codex) working in this repo.
Read `design/BRIEF.md` before any design work.

This repo is **public**. Never add private notes, source lists, credentials or Admin-only content here.

## What this repo is

- This is the **Live** site: the public Positioning % site, served at `/positioning-pct/`. Always call it **Live**. Never write "Family" in anything visible.
- Static multi-page site built with **Vite**. Plain HTML, CSS and JavaScript. **No React**, no new frameworks.
- Pages are the `index.html` files in the repo root and subfolders. Code and styles live in `src/`. Data lives in `public/data/`. Scripts and checks live in `scripts/`.
- The private Admin site is a different repo. Nothing from Admin flows into Live.

## Commands

```bash
npm ci
npm run check     # site data and copy checks (scripts/check-site.mjs)
npm run build     # vite build + built-output check, output in dist/
npm run dev       # local Vite dev server
node scripts/checks/check-paid-data.mjs dist   # built data carries no paid files or rows
```

The GitHub **PR check** runs `npm run check`, `npm run build` and the paid-data check. Make all of them pass before opening a pull request, and report every command you ran and whether it passed.

## A redesign changes presentation only

- You may change layout, HTML structure, CSS, chart styling, widgets and visual components.
- **Never delete, rename or move** data JSON files, data loaders, routine/refresh scripts, build plugins, or checks.
- **Never weaken, skip, disable or loosen a check** to make a change pass. This includes the banned-name, paid-data, abbreviation, font, theme, New Today pill and data checks. If a check fails, fix your change, not the check.
- Keep every data fetch path and every element ID or data attribute that scripts use to load and render data.
- Keep every page and section listed in `design/BRIEF.md`. Do not drop a section because it is empty; show its empty or "no print" state.
- Never invent numbers, dates or week-over-week changes. Use only data already in the repo. Leave gaps where a week has no real print.

## Public content rules

- Never show source names, service names or person names on Live. The banned-name check (`scripts/banned-names.mjs`, `scripts/checks/check-banned-names.mjs`) is the authority; run it and fix anything it flags.
- Use **Desk** and **bank** labels only (for example "Desk composite", "Desk flow", bank names where the data already uses them).
- Keep paid content off Live: paid trade-flow items, Portfolio and member-only research stay off the public site. The paid-data check must pass.
- Do not copy the banned-name list into page text, comments in shipped files, or anything that ends up in the built site.

## Design rules (both themes, every page)

- **No footers**, and no filler headers, banners or taglines. The owner finds them AI-looking.
- **Full page width.** No wide left or right margins.
- **Figtree** is the only font.
- Scores and composite values show **2 decimals** (for example `0.43`, `-2.63`).
- **Spell out abbreviations** in plain English (for example "Composite · Flow · Technical", "Week of Nov 30" instead of "W3").
- Visible labels say **Live** (or Admin for the private site). Never "Family".
- Copy reads like a short **trader tip sheet**: plain English, short, fine for newcomers to credit and volatility. No data-engineering formulas or jargon.
- Keep the **light/dark toggle** working, with the saved preference.
- Keep the **New Today** link/pill and its count.
- Show the as-of date on titles and cards, and keep them current with the latest data in the repo.
- If you fix a rule violation in one place, fix the same violation everywhere on the site.

## How to deliver work

1. Work on a new branch.
2. Run the checks above.
3. Open a **pull request** against `main`. Each pull request gets an automatic Cloudflare preview link, posted as a comment on the pull request.
4. **Never merge. Never deploy. Never push to `main`.** The desk merges and publishes to Cloudflare only after the owner approves the preview.
5. In the pull request description, list what changed, which checks passed, and anything you skipped and why.


## Handling site-request issues

Since Dec 16, 2026 (5:05 PM CT) the desk agents no longer publish to the websites. They research and file their findings as issues in the private Admin repo `vannatrader-hub/positioning-fwm`, labeled `site-request`.

1. Read the open issues labeled `site-request` in `vannatrader-hub/positioning-fwm`, including their comments and any attached JSON data block. Only issues labeled `site:live` are for this repo; `site:admin` issues belong in the Admin repo.
2. For each `site:live` issue, update the matching Live data or content in this repo (mostly under `public/data/`). Keep each file's existing JSON shape. Never invent numbers, dates or week-over-week changes; leave gaps where there is no real print.
3. Strip every source, service and person name from anything that reaches Live, and follow the public-site rules above: Desk and bank labels only, and no paid or Admin-only content. Never copy private notes from an issue into this public repo.
4. Make **one pull request per issue, or one per batch of closely related issues**. Put `Closes vannatrader-hub/positioning-fwm#n` (one line per issue) in the pull request body and mention the pull request on the issue.
5. Run `npm run check`, `npm run build` and the paid-data check, and make them pass. Draft pull requests are fine.
6. **Never merge, never deploy, never push to `main`.** The desk merges: data and content pull requests once checks are green, design changes only after the owner approves the preview.
7. If an issue is unclear or has no real data behind it, comment on the issue asking what is missing instead of guessing.
