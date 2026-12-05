/**
 * Bank prints: every public/data/bank-prints/<name>.json against its signed-off
 * lock (scripts/checks/signoff-<name>.mjs), and every bank card read
 * (src/bank-reads-*.js) against the display rules.
 *
 *   - every value and status matches the sign-off; withheld keys stay out
 *   - a null is never filled, and only UNREADABLE / NOT_IN_IMAGE carry null
 *   - an AXIS_ESTIMATE renders with "~" and the approx. tag; VERIFIED never does
 *   - a change is between two filed prints (both dates) or bank-stated
 *   - no source path, provenance field, or banned name ships
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { bannedName } from "../banned-names.mjs";
import { AS_OF_PRECISION, NULL_STATUS, VALUE_STATUS, asOfShort, asOfStamp } from "../../src/bank-prints.js";

const BANKS = ["Goldman Sachs", "BofA", "J.P. Morgan", "Citadel Securities", "Deutsche Bank"];
const PRINT_KEYS = ["id", "bank", "sourceLabel", "series", "asOf", "asOfPrecision", "status", "values", "rows"];
const AS_OF_FORMAT = {
  day: /^\d{4}-\d{2}-\d{2}$/,
  published: /^\d{4}-\d{2}-\d{2}$/,
  month: /^\d{4}-\d{2}$/,
  printed: /^(?!.*\d{4})[\w/ -]+$/,
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function checkValues(assert, where, entries, lock, withheld = []) {
  const keys = entries.map((entry) => entry.key);
  assert(new Set(keys).size === keys.length, `${where} repeats a key`);
  for (const entry of entries) {
    assert(VALUE_STATUS.includes(entry.status), `${where} ${entry.key} has status ${entry.status}`);
    const isNull = entry.value === null;
    assert(isNull === NULL_STATUS.includes(entry.status), `${where} ${entry.key}: a null is ${NULL_STATUS.join(" / ")} and nothing else (${entry.status}, ${entry.value})`);
    assert(!withheld.includes(entry.key), `${where} ships ${entry.key}, which the sign-off marks do-not-publish`);
    const want = lock[entry.key];
    assert(want !== undefined, `${where} ${entry.key} is not in the sign-off`);
    if (want) assert(same([entry.value, entry.status], want), `${where} ${entry.key} ${JSON.stringify([entry.value, entry.status])} !== sign-off ${JSON.stringify(want)}`);
    if (entry.printed !== undefined) assert(entry.status === "VERIFIED" && Number(entry.printed) === entry.value, `${where} ${entry.key} printed "${entry.printed}" agrees with ${entry.value}`);
  }
  for (const key of Object.keys(lock)) {
    if (withheld.includes(key)) continue;
    assert(keys.includes(key), `${where} drops signed key ${key}`);
  }
}

export async function run({ assert, root }) {
  const dataDir = join(root, "public/data/bank-prints");
  const files = existsSync(dataDir) ? readdirSync(dataDir).filter((name) => name.endsWith(".json")) : [];
  const docs = {};
  for (const file of files) {
    const name = file.replace(/\.json$/, "");
    const text = readFileSync(join(dataDir, file), "utf8");
    const doc = JSON.parse(text);
    docs[name] = doc;
    const where = `bank-prints/${file}`;
    assert(!bannedName(text), `${where} names "${bannedName(text)}"`);
    assert(!/source_file|provenance|\/home\/|\/workspace\/|\.jpe?g|\.png|agent-data/i.test(text), `${where} carries a source path or provenance field`);
    assert(doc.surface === "public", `${where} is public`);
    const { SIGNOFF } = await import(pathToFileURL(join(root, `scripts/checks/signoff-${name}.mjs`)).href);
    assert(same(doc.prints.map((print) => print.id).sort(), Object.keys(SIGNOFF).sort()), `${where} holds exactly the signed items`);
    for (const print of doc.prints) {
      const at = `${where} ${print.id}`;
      const lock = SIGNOFF[print.id];
      if (!lock) continue;
      assert(Object.keys(print).every((key) => PRINT_KEYS.includes(key)), `${at} has only bank-print fields (${Object.keys(print).join(", ")})`);
      assert(BANKS.includes(print.bank), `${at} bank ${print.bank}`);
      assert(print.sourceLabel.startsWith(print.bank === "BofA" ? "BofA" : print.bank), `${at} source label "${print.sourceLabel}" is the bank's own`);
      assert(AS_OF_PRECISION.includes(print.asOfPrecision) && AS_OF_FORMAT[print.asOfPrecision]?.test(print.asOf), `${at} asOf ${print.asOf} fits ${print.asOfPrecision}`);
      assert(print.asOf === lock.asOf && print.asOfPrecision === lock.asOfPrecision, `${at} as-of ${print.asOf} (${print.asOfPrecision}) is the signed ${lock.asOf} (${lock.asOfPrecision})`);
      checkValues(assert, at, print.values, lock.values, lock.withheld);
      assert(Boolean(print.rows) === Boolean(lock.rows), `${at} rows match the sign-off`);
      if (print.rows && lock.rows) {
        assert(same(print.rows.map((row) => row.id), Object.keys(lock.rows)), `${at} rows are the signed rows, in order`);
        for (const row of print.rows) checkValues(assert, `${at} row ${row.id}`, row.values, lock.rows[row.id] ?? {});
      }
    }
  }

  const printsById = Object.fromEntries(Object.values(docs).flatMap((doc) => doc.prints.map((print) => [print.id, print])));
  const readFiles = readdirSync(join(root, "src")).filter((name) => /^bank-reads-.+\.js$/.test(name));
  const reads = [];
  for (const file of readFiles) {
    const mod = await import(pathToFileURL(join(root, "src", file)).href);
    assert(Array.isArray(mod.BANK_READS) && mod.BANK_READS.length > 0, `src/${file} exports BANK_READS`);
    reads.push(...(mod.BANK_READS ?? []));
  }
  for (const read of reads) {
    const at = `bank card ${read.id}`;
    const text = JSON.stringify(read);
    assert(!bannedName(text), `${at} names "${bannedName(text)}"`);
    assert(!/wks ago|\bWoW\b|week-over-week|w\/w/i.test(text), `${at} shows a week-window change`);
    assert(Array.isArray(read.cells) && read.cells.length > 0, `${at} lists the cells it shows`);
    assert(read.print?.stamp && read.basis, `${at} carries its own stamp and source label`);
    const own = (read.printIds ?? []).map((id) => printsById[id]);
    assert(own.length > 0 && own.every(Boolean), `${at} names the prints it reads`);
    const latest = own.at(-1);
    if (latest) assert(read.print.stamp === (read.stampText ?? asOfStamp(latest)), `${at} stamp "${read.print.stamp}"`);
    for (const shown of read.cells) {
      const print = printsById[shown.printId];
      assert(Boolean(print), `${at} shows a value from an unknown print ${shown.printId}`);
      if (!print) continue;
      const values = shown.row ? print.rows?.find((row) => row.id === shown.row)?.values : print.values;
      const entry = values?.find((item) => item.key === shown.key);
      assert(entry && entry.status === shown.status, `${at} ${shown.key} status follows the print`);
      if (!entry) continue;
      if (entry.value === null) assert(shown.text === "" && shown.blank && !shown.approx, `${at} ${shown.key} is null and must stay blank, got "${shown.text}"`);
      else if (entry.status === "AXIS_ESTIMATE") assert(shown.text.startsWith("~") && shown.approx, `${at} ${shown.key} is an axis estimate and must render "~… approx.", got "${shown.text}"`);
      else assert(!shown.text.startsWith("~") && !shown.approx && shown.text !== "", `${at} ${shown.key} is printed and renders plain, got "${shown.text}"`);
    }
    if (read.approx) assert(read.value.startsWith("~"), `${at} headline carries approx. without "~"`);
    if (read.value.startsWith("~")) assert(read.approx, `${at} headline "~" without the approx. tag`);
    assert(Boolean(read.change) === (read.changes ?? []).length > 0, `${at} change text "${read.change}" without a filed change`);
    for (const change of read.changes ?? []) {
      const from = printsById[change.from];
      const to = printsById[change.to];
      assert(from && to, `${at} change reads unknown prints`);
      if (!from || !to) continue;
      if (change.kind === "between") {
        assert(from.id !== to.id && from.series === to.series, `${at} change is between two filed prints of one series`);
        assert(change.label.includes(asOfShort(from)) && change.label.includes(asOfShort(to)), `${at} change "${change.label}" names both dates`);
        for (const print of [from, to]) {
          const values = change.row ? print.rows?.find((row) => row.id === change.row)?.values : print.values;
          assert(values?.find((item) => item.key === change.key)?.status === "VERIFIED", `${at} change on ${print.id} ${change.key} uses printed values only`);
        }
      } else {
        assert(change.kind === "bank-stated" && /bank-stated/.test(change.label), `${at} change "${change.label}" is labeled bank-stated`);
      }
    }
  }
  return { docs, reads };
}
