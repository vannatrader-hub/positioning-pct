/**
 * Writes the public desk cross-asset file from the Vault prints.
 *
 *   npm run data:desk-cross
 *
 * public/data/vault/soft-crowded/prints.json is the one source. The public
 * file, public/data/desk/cross-asset-prints.json, carries the cross-asset
 * lines of every print and no sector values. Append a print to prints.json,
 * then rerun this; `npm run check` fails while the two disagree.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { publicCrossAssetDoc } from "../src/basis-prints.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "public/data/vault/soft-crowded/prints.json");
const target = join(root, "public/data/desk/cross-asset-prints.json");

const doc = publicCrossAssetDoc(JSON.parse(readFileSync(source, "utf8")));
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, `${JSON.stringify(doc, null, 2)}\n`);
console.log(`wrote ${target.slice(root.length + 1)} (${doc.prints.map((print) => print.asOf).join(", ")})`);
