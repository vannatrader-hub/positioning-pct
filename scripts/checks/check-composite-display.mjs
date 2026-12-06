/** Desk composite scores display at 2 decimals with standard half-up rounding. */
export async function run({ assert, root }) {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const src = readFileSync(join(root, "src/desk-composite.js"), "utf8");
  const start = src.indexOf("export function roundHalfUp");
  const end = src.indexOf("export function bucketTone");
  assert(start >= 0 && end > start, "desk-composite.js defines roundHalfUp and scoreDisplay");
  const body = src.slice(start, end).replace(/export function/g, "function");
  const scoreDisplay = new Function(`${body}; return scoreDisplay;`)();
  const cases = [[0.3695, "0.37"], [0.3998, "0.40"], [0.615, "0.62"], [0.285, "0.29"], [0.005, "0.01"], [0.125, "0.13"], [0.004, "0.00"], [1, "1.00"], [0, "0.00"]];
  for (const [raw, want] of cases) {
    assert(scoreDisplay(raw) === want, `composite score ${raw} displays as ${want}`);
  }
  assert(scoreDisplay(null) === "" && scoreDisplay(Number.NaN) === "", "blank composite score displays empty");
}
