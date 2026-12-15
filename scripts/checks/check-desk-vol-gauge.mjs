/**
 * CEO name (Dec 8, 2026): the vol card on Live is "Desk Vol Gauge".
 * "Spot Vol Beta" is not shown, and "Vol Stress" is no longer the Live card
 * name. The Family wall (insight/vol) keeps its own heading and is not checked.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CARD_NAME, deskGaugeTip, deskGaugeView, fmtGauge, spotVolTip } from "../../src/vault-svb.js";
import { withBuiltSite } from "./dom-harness.mjs";

const LIVE_PAGES = ["desk/index.html", "vol/index.html", "vault/vol-credit-momentum/index.html", "vault/index.html"];

export async function run({ assert, root }) {
  assert(CARD_NAME === "Desk Vol Gauge", `card name ${CARD_NAME}`);
  for (const page of LIVE_PAGES) {
    const html = readFileSync(join(root, page), "utf8");
    assert(!html.includes("Spot Vol Beta"), `${page} does not show "Spot Vol Beta"`);
    assert(!html.includes("Vol Stress"), `${page} no longer names the card "Vol Stress"`);
    assert(html.includes("Desk Vol Gauge"), `${page} names the card "Desk Vol Gauge"`);
  }
  for (const page of ["desk/index.html", "vol/index.html", "vault/vol-credit-momentum/index.html"]) {
    const html = readFileSync(join(root, page), "utf8");
    assert(html.includes('<h2 id="svb-title">Desk Vol Gauge</h2>'), `${page} card heading is "Desk Vol Gauge"`);
  }
  const index = JSON.parse(readFileSync(join(root, "public/data/vault/spot-vol-beta/index.json"), "utf8"));
  assert(index.title === "Desk Vol Gauge", `series index title ${index.title}`);
  const tip = spotVolTip({ date: "2026-10-29", svb: 1.84, spx: 6874.4 });
  assert(tip[1] === "Desk Vol Gauge 1.84", `hover names the card: ${tip[1]}`);
  const svbJs = readFileSync(join(root, "src/vault-svb.js"), "utf8");
  assert(svbJs.includes("isFamilySurface(doc) ? FAMILY_CARD_NAME : CARD_NAME"), "the Family wall keeps its own card name");

  /* One red/green gauge from the Desk Vol Gauge series: green below 2, red at 2 and above, gaps stay gaps. */
  const series = JSON.parse(readFileSync(join(root, "public/data/vault/vol-stress/series.json"), "utf8"));
  const view = deskGaugeView(series);
  const lastClose = series.points.filter((point) => Number.isFinite(point.value)).at(-1);
  const wantRed = lastClose.value >= series.signal;
  const wantGaps = series.points.filter((point) => point.gap).map((point) => point.date);
  assert(view.last.date === lastClose.date && view.value === fmtGauge(lastClose.value) && view.tone === (wantRed ? "red" : "green") && view.on === wantRed && view.pill === (wantRed ? "2 and above" : "Below 2"), `latest read ${JSON.stringify(view)}`);
  assert(view.stamp === `${deskGaugeTip(lastClose)[0]} close` && JSON.stringify(view.gaps) === JSON.stringify(wantGaps) && wantGaps.length >= 2, `stamp and gaps ${view.stamp} ${view.gaps}`);
  const edge = (value) => deskGaugeView({ signal: 2, points: [{ date: "2026-12-04", value: 0 }, { date: "2026-12-07", value }] });
  assert(edge(2).tone === "red" && edge(2.01).tone === "red" && edge(1.99).tone === "green" && edge(-3).tone === "green", "red at 2 and above, green below 2");
  const gapLast = deskGaugeView({ signal: 2, points: [{ date: "2026-12-04", value: 0.5 }, { date: "2026-12-07", value: null, gap: true }] });
  assert(gapLast.last.date === "2026-12-04" && gapLast.value === "0.50", "a gap is never read as a value or filled");
  assert(fmtGauge(-0.7) === "−0.70" && fmtGauge(2) === "2.00", "gauge number format");
  assert(deskGaugeTip({ date: "2026-11-06", value: null, gap: true }).includes("No close filed"), "a gap names itself in the hover");
  assert(deskGaugeTip({ date: "2026-12-07", value: -0.7 }).join("|") === "Mon Dec 7, 2026|Desk Vol Gauge −0.70|Below 2", "hover on the latest close");
  assert(!deskGaugeTip({ date: "2026-12-07", value: -0.7 }).some((line) => /S&P|SPX/.test(line)), "hover carries no SPX");
  const svbSrc = readFileSync(join(root, "src/vault-svb.js"), "utf8");
  const gaugeSrc = svbSrc.slice(svbSrc.indexOf("function deskGaugeBody"), svbSrc.indexOf("function svbBody"));
  assert(!/SPX|spx|overlay|estimate|drawDualLine/.test(gaugeSrc), "the Live gauge card has no SPX overlay and no second number");
  assert(svbSrc.includes('data/vault/vol-stress/series.json') && svbSrc.includes("if (!isFamilySurface()) return loadDeskGauge(card);"), "Live pages read the Desk Vol Gauge series; the Family page keeps its own path");

  await withBuiltSite(root, async (page) => {
    for (const path of ["/positioning-pct/desk/", "/positioning-pct/vol/"]) {
      const tab = await page(path);
      assert(await tab.waitFor(`document.querySelector('#svb-body [data-svb-gauge]') && document.querySelector('#svb-plot svg line')`), `${path} renders the Desk Vol Gauge card`);
      const card = await tab.evaluate(`(() => {
        const card = document.getElementById('spot-vol-beta');
        const value = card.querySelector('[data-svb-gauge]');
        return {
          title: card.querySelector('#svb-title').textContent.trim(),
          asof: card.querySelector('#svb-asof').textContent.trim(),
          value: value.textContent.trim(),
          tone: value.dataset.tone,
          big: card.querySelectorAll('.svb-est, .svb-gauge, .svb-desk').length,
          pills: [...card.querySelectorAll('.status')].map((node) => node.textContent.trim()),
          text: card.innerText,
          html: card.innerHTML,
          legend: [...card.querySelectorAll('.legend span')].map((node) => node.textContent.trim()),
          hidden: [...card.querySelectorAll('.visually-hidden li')].map((node) => node.textContent),
          axis: [...card.querySelectorAll('#svb-plot text')].map((node) => node.textContent),
          colorValue: getComputedStyle(value).color,
          colorGreen: getComputedStyle(document.body).getPropertyValue('--mh-soft').trim(),
        };
      })()`);
      assert(card.title === "Desk Vol Gauge" && card.asof === view.stamp, `${path} title and stamp: ${card.title} / ${card.asof}`);
      assert(card.value === view.value && card.tone === view.tone && card.big === 1, `${path} shows one number, ${view.value}, ${view.tone}: ${card.value} ${card.tone} ${card.big}`);
      assert(JSON.stringify(card.pills) === JSON.stringify([view.pill]), `${path} one status: ${card.pills}`);
      assert(JSON.stringify(card.legend) === '["Below 2","2 and above"]', `${path} legend is green and red only: ${card.legend}`);
      /* 2.57 counts only as a standalone number: chart coordinates such as 235.7482 contain the same digits.
         The series itself prints 2.98 on Oct 16 and sessions on Oct 29 and Oct 30, so those are not old-gauge marks.
         The old gauge's stamp was Oct 30 with 2.98, and its desk estimate was 2.57. */
      const shown = card.text + card.html;
      assert(!/SPX|S&P|estimate|Spot Vol Beta|Vol Stress|(?<![\d.])2\.57(?!\d)|12:18|close not appended/i.test(shown), `${path} card carries no SPX, desk estimate, old stamp, or old name`);
      assert(!/Oct 30[^\n]{0,40}2\.98|2\.98[^\n]{0,40}Oct 30/i.test(shown), `${path} card does not show the old Oct 30 gauge print of 2.98`);
      assert(card.hidden.some((line) => line.includes("Fri Oct 30, 2026, Desk Vol Gauge 1.47")), `${path} Oct 30 is the Desk Vol Gauge close 1.47`);
      assert(card.axis.includes("Desk Vol Gauge") && !card.axis.includes("SPX"), `${path} chart axis names the gauge only`);
      assert(card.hidden.filter((line) => line.includes("No close filed")).length === 2 && card.hidden.some((line) => line.includes("Nov 6, 2026")) && card.hidden.some((line) => line.includes("Nov 20, 2026")), `${path} keeps Nov 6 and Nov 20 as gaps`);
      assert(card.text.includes("No close is filed for Nov 6, 2026 or Nov 20, 2026"), `${path} says the gaps stay blank`);
      await tab.close();
    }
  });
}
