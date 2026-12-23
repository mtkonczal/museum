import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fitTrend } from "../architecture/trends.js";
const history = JSON.parse(readFileSync("public/history.json"));
const { start, values } = history.GDPC1;
for (const [year, expected] of [
  [2002, 3.0893238336],
  [2014, 2.5225919165],
]) {
  const fit = fitTrend(values, start, year, year + 5);
  assert.equal(fit.through - fit.from + 1, 24);
  if (history.GDPC1.vintage === "2026-12-23")
    assert.ok(Math.abs(fit.annual - expected) < 1e-8);
  const trimmed = fitTrend(
    values.slice((1980 - start) * 4),
    1980,
    year,
    year + 5,
  );
  assert.equal(
    fit.level(values.length - 1),
    trimmed.level(values.length - 1 - (1980 - start) * 4),
  );
  const gap = values.slice();
  gap[fit.from] = null;
  assert.throws(() => fitTrend(gap, start, year, year + 5), /Missing GDP/);
}
console.log("Quarterly trend windows, display independence and gaps passed");
