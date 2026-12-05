/**
 * J.P. Morgan, Citadel Securities, and Deutsche Bank desk cards, the Dashboard
 * line, and the Round 2 holds.
 *
 *   - CTA positioning by market: the current percentile only, no Nov 2
 *     comparison and no 4-week change
 *   - Tactical Positioning Monitor: NEUTRAL, all 13 printed z rows
 *   - fund flows: a change only from the printed $bn, with both dates
 *   - Deutsche Bank systematic equity is 37% (the sign-off corrects 27)
 *   - Citadel Securities Pulse is a Fear ↔ Confidence gauge: a neutral pill in
 *     its own words, never Soft / Crowded wording or classes
 *   - every card, whole: each displayed figure traces to a signed value, and
 *     no label, note, or caption carries a held print or a week-window change
 *   - held prints (no as-of printed) appear nowhere on the desk or in New Today
 *   - the Dashboard line links through the page's own desk link
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BANK_READS, pulseThird } from "../../src/bank-reads-jpm.js";
import { DESK_BROAD_ROUTE, deskLineHref, jpmHeadline } from "../../src/jpm-headline.js";
import { publicDeskItems, deskDay } from "../../src/new-today-window.js";
import { levelOf } from "../../src/readings.js";
import { HELD, cardProblems, heldInSentence } from "./card-guards.mjs";
import { withBuiltSite } from "./dom-harness.mjs";
import { SIGNOFF as JPM_SIGNOFF } from "./signoff-jpm.mjs";
import { SIGNOFF as EXTRA_SIGNOFF } from "./signoff-desk-extra.mjs";

const card = (id) => BANK_READS.find((read) => read.id === id);
const clone = (read) => structuredClone(read);
const SOFT_CROWDED = /soft|crowd/i;
const DASHBOARDS = ["index.html", "desk/index.html"];

/** Every string on a card, for wording asserts. */
function strings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (value && typeof value === "object") Object.values(value).forEach((inner) => strings(inner, out));
  return out;
}

/** The New Today fields a row can render: every string in an item. */
const newTodayText = (items) => items.map((item) => strings(item).join("\n")).join("\n");

export async function run({ assert, root }) {
  const cta = card("jpm-cta-positioning");
  const ctaLock = JPM_SIGNOFF["jpm-cta-positioning-2026-11-30"];
  assert(cta.basis === "J.P. Morgan Positioning Intelligence" && cta.print.stamp === "As of 30-Nov", `CTA by market ${cta.basis} ${cta.print.stamp}`);
  assert(cta.assets.length === 17 && cta.assets.length === Object.keys(ctaLock.rows).length, `CTA by market has ${cta.assets.length} markets`);
  Object.entries(ctaLock.rows).forEach(([id, values], index) => {
    const asset = cta.assets[index];
    assert(asset.id === id && asset.pct === values.current_percentile[0] && asset.display === String(values.current_percentile[0]), `CTA ${id} ${asset.display}`);
    assert(asset.level === levelOf(asset.pct) && asset.delta === null, `CTA ${id} is on the pack bands with no change`);
    assert(values.position_2_nov[0] === null && values.four_week_change_bps[0] === null, `CTA ${id} Nov 2 position and 4-week change stay null`);
  });
  assert(cta.hideChange && cta.changes.length === 0 && cta.change === "", "CTA by market shows no change column");
  assert(!/Nov 2\b|2-Nov|4-week change|4wk chg|bps/i.test(JSON.stringify({ ...cta, notes: [] })), "CTA by market publishes no Nov 2 comparison and no 4-week change");

  const tpm = card("jpm-tpm");
  const tpmLock = JPM_SIGNOFF["jpm-tpm-2026-11-30"];
  const table = tpm.moreRows[0];
  assert(tpm.value === "NEUTRAL" && tpm.print.stamp === "As of Nov 30, 2026" && tpm.basis === "J.P. Morgan Positioning Intelligence", `TPM ${tpm.value} ${tpm.print.stamp}`);
  assert(table.items.length === 13 && table.items.filter((item) => item.section === "Average").length === 2, `TPM shows ${table.items.length} z rows, 11 metrics plus 2 averages`);
  Object.entries(tpmLock.rows).forEach(([id, values], index) => {
    const item = table.items[index];
    const want = [values.z_1wk_chg[0], values.z_4wk_chg[0]].map((value) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}`);
    assert(JSON.stringify(item.cells.map((c) => c.text)) === JSON.stringify(want), `TPM ${id} ${item.cells.map((c) => c.text)} !== ${want}`);
  });
  assert(!/13th/.test(JSON.stringify(tpm)), "the unsigned US TPM percentile is not shipped");

  const flows = card("jpm-fund-flows");
  const older = JPM_SIGNOFF["jpm-fund-flows-2026-10-28"].rows;
  const newer = JPM_SIGNOFF["jpm-fund-flows-2026-11-25"].rows;
  assert(flows.print.stamp === "As of Nov 25, 2026" && flows.basis === "J.P. Morgan Flows & Liquidity", `fund flows ${flows.print.stamp}`);
  assert(JSON.stringify(flows.rows.columns) === '["Asset","Oct 28","Nov 25","Change"]', `fund flow columns ${flows.rows.columns}`);
  assert(flows.changes.length === flows.rows.items.length && flows.changes.every((change) => change.label === "Nov 25 vs Oct 28 print"), "every fund flow change is between the two filed prints, with both dates");
  const printedRows = (id) => Object.fromEntries(JSON.parse(readFileSync(join(root, "public/data/bank-prints/jpm.json"), "utf8")).prints.find((p) => p.id === id).rows.map((row) => [row.id, row.values.find((v) => v.key === "four_wk_avg_bn").printed]));
  const printedOld = printedRows("jpm-fund-flows-2026-10-28");
  const printedNew = printedRows("jpm-fund-flows-2026-11-25");
  const asPrinted = (text) => (text.startsWith("-") ? `−$${text.slice(1)}bn` : `$${text}bn`);
  Object.keys(newer).forEach((id, index) => {
    const [oldCell, newCell, changeCell] = flows.rows.items[index].cells;
    assert(oldCell.text === asPrinted(printedOld[id]) && newCell.text === asPrinted(printedNew[id]), `fund flow ${id} shows the printed digits ${printedOld[id]} / ${printedNew[id]}, got ${oldCell.text} / ${newCell.text}`);
    const digits = Math.max(...[printedOld[id], printedNew[id]].map((text) => (text.split(".")[1] ?? "").length));
    const delta = newer[id].four_wk_avg_bn[0] - older[id].four_wk_avg_bn[0];
    const abs = Math.abs(delta).toFixed(digits);
    const text = `${Number(abs) === 0 ? "" : delta > 0 ? "+" : "−"}$${abs}bn`;
    assert(changeCell.text === text, `fund flow ${id} change ${changeCell.text} !== ${text}`);
  });
  assert(flows.rows.items.find((item) => item.label === "EM Bonds").cells.map((c) => c.text).join(" ") === "−$0.04bn −$0.60bn −$0.56bn", "EM Bonds keeps the printed two decimals");

  const citadel = card("citadel-pulse");
  assert(citadel.houseLabel === "Citadel Securities" && citadel.basis === "Citadel Securities" && citadel.print.stamp === "As of Dec 1, 2026", `Citadel ${citadel.basis} ${citadel.print.stamp}`);
  assert(JSON.stringify(citadel.cells.map((c) => c.text)) === '["3.5","16th","1.6","7.6"]' && citadel.value === "3.5" && citadel.unit === "of 10", `Citadel cells ${citadel.cells.map((c) => c.text)}`);
  assert(EXTRA_SIGNOFF["citadel-pulse-2026-12-01"].values.latest[0] === 3.5 && EXTRA_SIGNOFF["citadel-pulse-2026-12-01"].values.one_year_percentile[0] === 16, "Citadel latest 3.5, 1-year percentile 16");
  assert(citadel.pill === "Low · 16th %ile (1-yr)" && citadel.tone === "neutral", `Citadel pill "${citadel.pill}" (${citadel.tone}) is a neutral Fear ↔ Confidence pill`);
  assert(pulseThird(0) === "Low" && pulseThird(33) === "Low" && pulseThird(34) === "Middle" && pulseThird(66) === "Middle" && pulseThird(67) === "High" && pulseThird(100) === "High", "the Pulse pill words are thirds of its own 1-year range");
  const citadelWords = strings(citadel).filter((text) => SOFT_CROWDED.test(text));
  assert(citadelWords.length === 0, `Citadel Pulse uses Soft / Crowded wording or tones: ${citadelWords.join(" | ")}`);
  assert(!("pct" in citadel) && !citadel.ends && citadel.rows.zones.every((zone) => zone.tone === "range"), "Citadel Pulse draws no Soft ↔ Crowded bar or band zone");
  assert(/Extreme Fear ↔ Extreme Confidence gauge in its own words/.test(citadel.notes.join(" ")), `Citadel note: ${citadel.notes.join(" ")}`);

  const db = card("db-systematic-equity");
  assert(EXTRA_SIGNOFF["db-systematic-equity-2026-11-12"].values.systematic_equity_percentile[0] === 37, "the sign-off lock pins Deutsche Bank systematic equity at 37");
  assert(db.value === "37%" && db.pct === 37 && db.pill === "soft" && !/\b27\b/.test(JSON.stringify(db)), `Deutsche Bank systematic equity reads 37%, not 27: ${db.value}`);
  assert(db.houseLabel === "Deutsche Bank" && db.print.stamp === "As of Nov 12, 2026" && db.cells[1].text === "42%", `Deutsche Bank ${db.print.stamp} CTA ${db.cells[1].text}`);
  assert(db.cells[2].blank && db.cells[3].blank, "Deutsche Bank unlabelled latest markers stay blank");

  const line = jpmHeadline();
  assert(
    line.label === "J.P. Morgan Positioning Intelligence" &&
      line.text === "Tactical Positioning Monitor NEUTRAL as of Nov 30, 2026. CTA positioning as of 30-Nov: 9 of 17 markets are extreme soft; the highest is WTI Crude and Europe Crossover at the 66th, the lowest EUR at the 3rd.",
    `Dashboard JPM line: ${line.text}`,
  );
  assert(!("href" in line), "the Dashboard line carries no route of its own");
  assert(DESK_BROAD_ROUTE === "positioning/desk/#broad" && deskLineHref("/positioning-pct/") === "/positioning-pct/positioning/desk/#broad", `Dashboard line route ${deskLineHref("/positioning-pct/")}`);
  for (const page of ["https://x.test/positioning-pct/", "https://x.test/positioning-pct/desk/", "https://x.test/positioning-pct/positioning/desk/", "https://x.test/positioning-pct/positioning/"]) {
    const href = new URL(deskLineHref("/positioning-pct/"), page).href;
    assert(href === "https://x.test/positioning-pct/positioning/desk/#broad", `Dashboard line at ${page} opens ${href}`);
  }

  const mounts = DASHBOARDS.flatMap((file) => {
    let html = "";
    try {
      html = readFileSync(join(root, file), "utf8");
    } catch {
      return [];
    }
    return [...html.matchAll(/<section\b[^>]*data-desk-line="jpm"[^>]*>/g)].map((match) => ({ file, tag: match[0] }));
  });
  assert(mounts.length === 1 && mounts[0].file === "desk/index.html", `exactly one Dashboard page, desk/index.html, mounts the JPM desk line: ${mounts.map((mount) => mount.file).join(", ")}`);
  for (const mount of mounts) assert(/data-pulse="pack"/.test(mount.tag) && /data-desk-href="[^"#]*positioning\/desk\/#themes"/.test(mount.tag), `${mount.file} mounts the line on the pack with its own desk link: ${mount.tag}`);
  assert(!readFileSync(join(root, "positioning/desk/index.html"), "utf8").includes("data-desk-line"), "the desk page keeps its own pack without the Dashboard line");
  const renderSource = readFileSync(join(root, "src/pulse-render.js"), "utf8");
  assert(renderSource.includes("deskLineHref(import.meta.env.BASE_URL)") && !/#broad/.test(renderSource), "the Dashboard line link comes from the route constant on the site base");

  const desk = [
    ...readdirSync(join(root, "public/data/bank-prints")).map((name) => readFileSync(join(root, "public/data/bank-prints", name), "utf8")),
    ...readdirSync(join(root, "src")).filter((name) => /^bank-reads-.+\.js$|^jpm-headline\.js$/.test(name)).map((name) => readFileSync(join(root, "src", name), "utf8")),
    JSON.stringify(BANK_READS),
    line.text,
  ].join("\n");
  const signedIds = [...Object.keys(JPM_SIGNOFF), ...Object.keys(EXTRA_SIGNOFF)];
  for (const held of HELD) {
    assert(!signedIds.some((id) => id.startsWith(held.id)) && !desk.includes(held.id), `held ${held.id} has no as-of and does not ship`);
    for (const name of held.names) assert(!name.test(desk), `held ${held.id} is named on the desk (${name})`);
  }

  /* Whole cards: every bank card on the desk, not only this module's. */
  const allReads = [];
  for (const file of readdirSync(join(root, "src")).filter((name) => /^bank-reads-.+\.js$/.test(name))) {
    allReads.push(...(await import(pathToFileURL(join(root, "src", file)).href)).BANK_READS);
  }
  assert(allReads.length >= BANK_READS.length, "the whole-card guards see every bank card");
  for (const read of allReads) for (const problem of cardProblems(read)) assert(false, problem);

  /* Planted rows and notes must each fail the guards. */
  const planted = [
    ["a DB 13% text row", (read) => read.rows.items.push({ label: "DB consolidated", text: "13%", approx: false, blank: false })],
    ["a DB 13% note", (read) => read.notes.push("DB 13% on the consolidated read.")],
    ["a 68% text row", (read) => read.rows.items.push({ label: "Risk sentiment", text: "68%", approx: false, blank: false })],
    ["a 68% caption", (read) => (read.caption = "68% of the range")],
    ["a Week over week +5 pts row", (read) => read.rows.items.push({ label: "Week over week", text: "+5 pts", approx: false, blank: false })],
    ["a Week over week note", (read) => read.notes.push("Week over week the read is up.")],
    ["a relabelled signed cell carrying 7.2", (read) => read.rows.items.push({ ...read.cells[1], label: "Bull & Bear", text: "7.2" })],
    ["a Bull & Bear sub", (read) => (read.sub = `${read.sub} BofA Bull & Bear sits at 6.5.`)],
    ["a headline that is no signed cell", (read) => (read.value = "13%")],
    ["a table cell with no change behind it", (read) => read.moreRows.push({ kind: "table", columns: ["Row", "Change"], items: [{ label: "Planted", cells: [{ derived: "change", row: "nope", text: "+5" }] }] })],
  ];
  for (const [what, plant] of planted) {
    const read = clone(db);
    read.moreRows ??= [];
    plant(read);
    assert(cardProblems(read).length > 0, `the whole-card guards miss ${what}`);
  }
  assert(cardProblems(clone(db)).length === 0, "an untouched card passes the whole-card guards");
  const flowsPlant = clone(flows);
  flowsPlant.rows.items[0].cells[2] = { ...flowsPlant.rows.items[0].cells[2], row: "not-a-row" };
  assert(cardProblems(flowsPlant).length > 0, "a change cell must trace to a filed change on its own row");

  /* New Today: the feed, its inbox, and the rows it renders. */
  const feed = JSON.parse(readFileSync(join(root, "public/data/new-today.json"), "utf8"));
  const inboxDir = join(root, "public/data/new-today/inbox");
  const inbox = readdirSync(inboxDir).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(readFileSync(join(inboxDir, name), "utf8")));
  for (const [where, text] of [["new-today.json", newTodayText(feed.items)], ["New Today inbox", strings(inbox).join("\n")]]) {
    const hits = heldInSentence(text);
    assert(hits.length === 0, `${where} carries a held print: ${hits.join(" | ")}`);
  }
  assert(heldInSentence("The BoA Bull & Bear Indicator is at 7.4, up from 7.2.").length === 1 && heldInSentence("US stocks are up 13% this year.").length === 0, "the New Today scan reads a held value with its name, sentence by sentence");

  const days = [...new Set(publicDeskItems(feed.items).map((item) => deskDay(item.publishedAt)).filter(Boolean))].sort();
  await withBuiltSite(root, async (page) => {
    const rendered = [];
    for (const day of [null, ...days]) {
      const nt = await page(`/positioning-pct/new-today/${day ? `?day=${day}` : ""}`);
      assert(await nt.waitFor(`document.querySelector('#nt-body') && document.querySelector('#nt-body').childElementCount > 0`), `New Today ${day ?? "today"} renders`);
      rendered.push(await nt.evaluate(`[...document.querySelectorAll('#nt-body .nt-row')].map((row) => [row.innerText, ...[...row.querySelectorAll('[alt], [aria-label], [title]')].map((node) => node.getAttribute('alt') ?? node.getAttribute('aria-label') ?? node.getAttribute('title'))].join('\\n')).join('\\n')`));
      await nt.close();
    }
    const rows = rendered.join("\n");
    assert(rows.length > 0, "New Today renders rows to scan");
    const hits = heldInSentence(rows);
    assert(hits.length === 0, `New Today renders a held print: ${hits.join(" | ")}`);

    const desk = await page("/positioning-pct/positioning/desk/");
    assert(await desk.waitFor(`document.querySelector('[data-id="citadel-pulse"] .status')`), "desk renders the Citadel Pulse card");
    const pulse = await desk.evaluate(`(() => {
      const node = document.querySelector('[data-id="citadel-pulse"]');
      return {
        classes: [node, ...node.querySelectorAll('*')].flatMap((el) => [...el.classList]),
        text: node.innerText,
        pill: node.querySelector('.status').textContent.trim(),
        pillBg: getComputedStyle(node.querySelector('.status')).backgroundColor,
        pillInk: getComputedStyle(node.querySelector('.status')).color,
        houses: node.textContent.split('Citadel Securities').length - 1,
        extreme: node.dataset.extreme ?? null,
      };
    })()`);
    const bandClasses = pulse.classes.filter((name) => SOFT_CROWDED.test(name) || /^(lv|t|is)-(mid|xsoft)$/.test(name));
    assert(bandClasses.length === 0 && pulse.extreme === null, `Citadel Pulse card carries band classes: ${bandClasses.join(" ")}`);
    assert(pulse.classes.includes("lv-neutral") && pulse.pill === "Low · 16th %ile (1-yr)", `Citadel pill "${pulse.pill}" renders neutral`);
    const [r, g, b] = (pulse.pillInk.match(/\d+/g) ?? []).map(Number);
    assert(Math.max(r, g, b) - Math.min(r, g, b) <= 24, `Citadel pill ink ${pulse.pillInk} is a neutral grey`);
    assert(!SOFT_CROWDED.test(pulse.text), "Citadel Pulse renders no Soft / Crowded wording");
    assert(pulse.houses === 1, `Citadel Securities shows ${pulse.houses} times on its card`);
    const values = await desk.evaluate(`[...document.querySelectorAll('[data-id] .ivalue')].map((node) => node.closest('[data-id]').dataset.id + '=' + node.innerText.replace(/\\s+/g, ' ').trim())`);
    const doubled = values.filter((text) => /%\s*%/.test(text));
    assert(values.length > 0 && !doubled.length, `no card headline doubles its percent sign: ${doubled.join(" | ")}`);
    const dbValue = values.find((text) => text.startsWith("db-systematic-equity="));
    assert(/^db-systematic-equity=37%\s?percentile since 2010$/.test(dbValue ?? ""), `Deutsche Bank headline reads ${dbValue}`);
    const counts = await desk.evaluate(`[...document.querySelectorAll('.desk-section .section-count')].map((node) => node.closest('section').id + '=' + node.textContent)`);
    assert(counts.length && counts.every((text) => !/undefined|null|NaN/.test(text)), `Desk section counts name every house: ${counts.join(" | ")}`);
    const broadCount = counts.find((text) => text.startsWith("broad=")) ?? "";
    assert(/ · Citadel Securities 1$/.test(broadCount), `Broad section count names Citadel Securities: ${broadCount}`);
    const dbSection = await desk.evaluate(`document.querySelector('[data-id="db-systematic-equity"]')?.closest('.desk-section')?.querySelector('.section-count')?.textContent ?? ''`);
    assert(/ · Deutsche Bank 1\b/.test(dbSection), `Deutsche Bank's section count names it: ${dbSection}`);
    const flowsBasis = await desk.evaluate(`document.querySelector('[data-id="jpm-fund-flows"] .basis')?.textContent`);
    assert(flowsBasis === "J.P. Morgan Flows & Liquidity", `fund flows source label "${flowsBasis}"`);
    await desk.close();

    const home = await page("/positioning-pct/desk/");
    assert(await home.waitFor(`document.querySelector('[data-desk-line="jpm"] .pulse-desk-link')`), "the Dashboard at /desk/ renders the JPM desk line");
    const target = await home.evaluate(`(async () => {
      const a = document.querySelector('[data-desk-line="jpm"] .pulse-desk-link');
      const res = await fetch(a.href);
      return { raw: a.getAttribute('href'), href: a.href, status: res.status };
    })()`);
    assert(target.raw === "/positioning-pct/positioning/desk/#broad", `Dashboard line href is root-relative: ${target.raw}`);
    assert(new URL(target.href).pathname === "/positioning-pct/positioning/desk/" && !target.href.includes("/desk/positioning/"), `Dashboard line opens ${target.href}`);
    assert(target.status === 200, `Dashboard line target is a real page: ${JSON.stringify(target)}`);
    const landed = await page(new URL(target.href).pathname + new URL(target.href).hash);
    assert(await landed.waitFor(`document.getElementById('broad')?.querySelector('[data-id]')`), "the Dashboard line lands on the Desk's broad section");
    await landed.close();
    await home.close();
  });
}
