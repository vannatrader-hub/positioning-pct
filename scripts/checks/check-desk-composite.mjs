/**
 * public/data/desk-composite.json stays on the whitelist and carries no banned
 * names. The sanitizer builds a new object; this check re-reads the committed
 * file and fails on foreign keys or a banned-name hit.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { publicBannedName } from "../banned-names.mjs";
import {
  COMPOSITE_OVERALL_KEYS,
  COMPOSITE_ROOT_KEYS,
  COMPOSITE_SECTOR_KEYS,
  compositeBannedHit,
  foreignKey,
  sanitizeDeskComposite,
} from "../sanitize-desk-composite.mjs";

export function run({ assert, root }) {
  const path = join(root, "public/data/desk-composite.json");
  assert(existsSync(path), "public/data/desk-composite.json is committed");
  const doc = JSON.parse(readFileSync(path, "utf8"));
  assert(COMPOSITE_ROOT_KEYS.every((key) => Object.prototype.hasOwnProperty.call(doc, key)), "composite root keeps the whitelist fields");
  assert(COMPOSITE_OVERALL_KEYS.every((key) => Object.prototype.hasOwnProperty.call(doc.overall ?? {}, key)), "composite overall keeps score and bucket");
  const first = Object.values(doc.sectors ?? {})[0];
  assert(first && COMPOSITE_SECTOR_KEYS.every((key) => Object.prototype.hasOwnProperty.call(first, key)), "composite sectors keep the whitelist fields");
  const foreign = foreignKey(doc);
  assert(!foreign, `desk-composite.json has non-whitelist key ${foreign}`);
  const banned = compositeBannedHit(doc) || publicBannedName(JSON.stringify(doc));
  assert(!banned, `desk-composite.json names "${banned}"`);

  /* Sanitizer is whitelist-build, never delete-from-raw. */
  const probe = sanitizeDeskComposite({
    schema: "desk-composite-soft-crowded v1",
    date: "2026-01-01",
    generated_at: "2026-01-01T12:00:00-06:00",
    status: "probe",
    no_new_input: true,
    held_from: "2025-12-01",
    bucket_labels: { Soft: "s", Neutral: "n", Crowded: "c" },
    overall: { score: 0.5, bucket: "Neutral", n_banks: 9, banks: ["J.P. Morgan", "Nomura"] },
    sectors: {
      XLRE: { score: null, bucket: null, unprinted: true, banks: [], confidence: "none", single_bank: false, contributing_inputs: [] },
      XLK: {
        score: 0.2,
        bucket: "Soft",
        confidence: "low",
        single_bank: true,
        banks: ["J.P. Morgan", "Nomura", "Citadel Securities"],
        contributing_inputs: [{ bank: "J.P. Morgan", as_of: "2026-01-01" }],
      },
    },
    inputs: [{ id: "secret" }],
    family: { source_map: { x: { source_name_family: "x" } } },
    nudges: [1],
    change_log: ["x"],
    surface: { public_attribution: "x" },
  });
  assert(!("inputs" in probe) && !("family" in probe) && !("nudges" in probe) && !("change_log" in probe) && !("surface" in probe), "sanitizer never copies raw-only blocks");
  assert(probe.sectors.XLK.banks.join(",") === "JPM", "sanitizer keeps allowlisted bank shorts only");
  assert(probe.sectors.XLRE.no_verified_read === true && probe.sectors.XLRE.score === null, "XLRE stays a no-verified-read row");
  assert(probe.no_new_input === true && probe.held_from === "2025-12-01", "held state passes through");
  assert(!foreignKey(probe) && !compositeBannedHit(probe), "sanitizer output stays clean");

  const src = readFileSync(join(root, "scripts/sanitize-desk-composite.mjs"), "utf8");
  assert(/whitelist|COMPOSITE_ROOT_KEYS/.test(src) && !/delete\s+raw|delete raw/.test(src), "sanitizer is documented as whitelist-build");
}
