# Data gaps — Live Site chart history

Checked 2026-11-01 against files committed in this repo. No series was lengthened, and no week-over-week print was filled in.

Mag 7, Credit Spread Regime, and the breadth files (NYSI, NASI, NYAD, NYHL, SPX) were left as they are. Those histories are already multi-year.

## Nasdaq % stocks above MA (NCFD, NDTW, NCFI, NCTH)

The four Nasdaq participation series on the Vol · Credit · Momentum wall are desk-computed from Yahoo Finance daily closes, not a vendor INDEX live feed.

- **NDTW** (Nasdaq-100 stocks above the 20-day average) uses the Nasdaq-100 list (99 names with enough history on the seed).
- **NCFD / NCFI / NCTH** (Nasdaq Composite stocks above the 5-, 50-, and 200-day averages) use Nasdaq-listed common stocks from the official `nasdaqlisted.txt` directory, excluding ETFs, tests, warrants, preferreds, and SPACs. The Nov 2, 2026 seed kept 2,596 names.

That count is a participation share: names closing above their own N-session average, equal-weighted. It will not match vendor INDEX prints of `$NCFD`, `$NDTW`, `$NCFI`, or `$NCTH` session-for-session. A public EOD INDEX quote page was used only as a cross-check of recent levels (NDTW on Nov 2 printed 49.50 there vs 50.51 here). Do not treat the committed JSON as a live vendor close.

History starts once enough names have an N-session average (5d from Nov 2014, 200d from Aug 2015) and runs through **2026-11-02**. NYSI / NASI remain through 2026-10-29.

To replace the computed files with the desk EOD INDEX feed:

```bash
BREADTH_FEED="<desk EOD text feed>" npm run breadth:nightly
```

The weeknight script pulls core breadth (including NYHL / NYAD daily appends), then rebuilds participation from Yahoo when the feed has no `$NCFD` / `$NDTW` / `$NCFI` / `$NCTH` prints. A successful feed hit for those symbols marks `provenance.kind` `"feed"`. Neither path should be described on the product surface as a live quote.

## Soft ↔ Crowded — not extended

`src/series.js` holds eight Fridays, 2026-09-04 through 2026-10-23. The JPM arrays end on the Cross Asset Positioning Monitor print dated 06-Oct-26 (`JPM_MONITOR_REF`). The comment on those arrays says the earlier weeks are not that monitor’s week-over-week record. MS, GS, and BoA are fixed offsets in `SHIFTS`, not separate prints. XLRE is not on the JPM monitor.

Vault packs on disk:

| Week | Friday | What it is | Basis |
|---|---|---|---|
| 2026-W42 | 2026-10-16 | Filed pack | Ref chart 06-Oct-26 (JPM) |
| 2026-W43 | 2026-10-23 | Filed pack | Ref chart 06-Oct-26 (JPM) |
| 2026-W44 | 2026-10-30 | Carry-forward of 2026-10-23 | Carry-forward · ref chart 06-Oct-26 (JPM) · last Desk freeze Oct 23 |

W42, W43, and W44 share one JPM basis, 06-Oct-26. W44 copies the Oct 23 Desk freeze. It is not a new sector print. There is no pack for any Friday before 2026-10-16.

The Vault basis is now the J.P. Morgan print as of 2026-11-03 (`public/data/vault/soft-crowded/prints.json`), which ends the carry-forward on the live Vault page. The 06-Oct-26 print stays in that file as the prior row. Real Estate is not on the Nov 3 print and is left out. Changes on the page are Nov 3 vs Oct 6 only. No print between those dates is on file; a backfilled print (for example 10/22) is appended as its own row. The filed W42–W44 packs and `src/series.js` were not edited.

The public desk's Cross Asset Positioning Monitor card reads `public/data/desk/cross-asset-prints.json`, which holds the cross-asset lines only. `npm run data:desk-cross` writes it from `prints.json`, and `npm run check` fails while the two disagree. No sector value from `prints.json` is in the desk bundle; check builds the site and scans every public page, its scripts, and public data for one. The card colors rows on the pack bands. It shows the current print with its own as-of date (Nov 3, 2026) and does not move with the desk week slider, which still ends on the week of Oct 23. Its change column is Nov 3 vs Oct 6 print. The desk's Broad equity positioning card reads the Equities line of the same print (0.66, mid on the pack bands, as of Nov 3). The eight-week paths in `src/desk.js` stay as they are for the Positioning charts overlay and the pulse layer cards.

On the Vault Soft ↔ Crowded page, the Bull case's Financials line follows the view: the current print on the latest view, and the filed week's own XLF figure and date on a filed week (W42 0.22 on Oct 16; W43 and W44 0.18 on Oct 23 and Oct 30).

A search of this repo, its git history, and the 2026-11-01 research note found no digitized JPM sector percentile table for Jul–Sep 2026 (W29–W41). The earliest authentic sector basis on file is that 06-Oct-26 monitor. Extending `WEEKS` or the JPM arrays would invent week-over-week prints. Those files were not edited.

To grow the window toward about three months, each new Friday needs its own recorded JPM sector percentile (one number per printed sector that week). A carry-forward applies only to a later Friday that has no fresh print, and only by copying a filed Desk freeze, the way W44 copies W43. It cannot be run backward to invent W29–W41. Soft vol needs the same kind of recorded residual if that chart lengthens with the weeks. MS, GS, and BoA lengthen only from their own prints, or from a desk lock that the current offsets still apply. Each new pack is a separate document: the pack schema caps a chart snapshot at eight weeks, and the read and the six chart articles are written by hand. `src/desk.js` is locked to the same eight weeks, so a longer `WEEKS` list also needs a real value for every indicator on every new week.

## Spot Vol Beta — CSR does not feed the formula

`public/data/vault/spot-vol-beta/series.json` already runs 2026-08-03 through 2026-10-29 (63 session closes), about three months. The chart’s first axis label is Aug 3. Earlier points were not rewritten.

The desk estimate in `src/vault-svb.js` is `UV_Δ − (−0.70 × SPX%)`. That number is the estimate close. It is not the gauge (`svb`), which the schema requires on every point. The Oct 30 gauge file keeps them apart: gauge 2.98, desk estimate 2.57. The schema says not to fill the estimate from the gauge. The gauge is not filled from the formula either.

`public/data/vault/credit-spread-regime/csr.json` does have SPX and VIX closes from 2023-10-31 through 2026-10-29. Those columns were compared with the 63 committed Spot Vol Beta closes. They are not the same history:

- SPX level matches on 0 of 63 dates. On 2026-10-29 the credit file’s SPX close is 7720.39 and the Spot Vol Beta close is 6874.40.
- Daily SPX percent over the 62 sessions after the first close: correlation −0.17, same sign on 26 of 62 days.
- On the 10 closes that store `uvDelta`, correlation with the credit file’s VIX close-to-close change is 0.14.
- The four stored VIX close moves do not match that VIX change. 2026-09-02 is +1.6 in this series and −1.14 in the credit file. 2026-09-03 is +2.6 and −0.88. 2026-09-04 is +2.1 and +0.21. 2026-10-12 is +1.4 and +0.37.
- Correlation of the gauge with the formula applied to the credit file’s VIX change and SPX percent is −0.03.

Prepending those closes would splice a different SPX path onto the line and would invent the gauge. No estimate was added on closes that do not already store `uvDelta`. The credit file itself was not edited. Its SPX and VIX history is already the long series behind the Credit Spread Regime card.

To start the Spot Vol Beta line before 2026-08-03, each weekday session needs a recorded gauge close and an SPX close on the same scale as the existing overlay. Store `uvDelta` only when that input was written down at the close. Do not substitute the credit file’s VIX change. Store a VIX close move only when that move was recorded for this series.

## Market Health color board

The W29–W44 demo alphabet is replaced by `src/market-health-engine.js`. Live rows read committed vault series. Soft Vol uses the credit file’s VIX week-over-week move, and a surge leans that row green. Vol Stress uses Spot Vol Beta closes plus the latest gauge, and stays empty before 2026-08-03. Mag 7 uses the oscillator. Credit uses the credit-spread regime. NYSI, NASI, NYAD, and NYHL use level versus their own average. Nasdaq 5-day, Nasdaq-100 20-day, Nasdaq 50-day, and Nasdaq 200-day use the expanding-window historical percentile of that series’ raw %‑above‑MA close: **soft ≤ 20th %ile, mid 20th–80th, crowded ≥ 80th %ile**. A raw print near 10 on the 5-day series is typically around the 20th %ile and reads Soft (green). SPX uses the weekly 8- and 21-week EMAs on `breadth/spx.json`.

Jul–Sep Soft↔Crowded percentiles are still absent. The engine does not read `src/series.js`. The only Soft Vol residuals on the board are the filed pack facts, −1.0 on W42 and −1.2 on W43. W44’s −1.2 is the Oct 23 carry and does not color that cell.

Global fund and Sharpies use the digitized BoA FMS and CFTC proxies as as-of Desk readings, not percentiles. Colored weeks are July cash 3.6% (W29) and August cash 3.5% with long global semis at 53% (W34). The W43 quote, cash 3.9% and semis 53%, stays uncolored as a verify-carry. Sharpies is the single July hedger print, −66.52, on W29. NAAIM is 74.5 as of Sat Oct 17, 2026, labeled on W42 and left uncolored. Put/Call stays Demo. Spot Vol Beta is still not backfilled from the credit file’s VIX.
