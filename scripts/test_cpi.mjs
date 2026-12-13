import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calendar } from "../architecture/cpi-series.js";

const read = (name) =>
  JSON.parse(readFileSync(new URL("../public/" + name, import.meta.url)));
const data = read("exhibits/cpi-wall.json");
const frozen = read("history.json").CPIAUCNS;
const overlap = frozen.values.slice((1965 - frozen.start) * 12);
const installed = calendar(data);
assert.equal(frozen.step, 1);
assert.deepEqual(
  data.rates.slice(0, overlap.length),
  overlap.slice(0, data.rates.length),
);
assert.equal(data.rates[(2025 - 1965) * 12 + 9], null);
assert.equal(data.rates[(2026 - 1965) * 12 + 9], null);
assert.ok(
  installed.visible.every(
    (v) => v === null || (v >= installed.floor && v <= installed.ceiling),
  ),
);
assert.throws(() => calendar({ ...data, rates: data.rates.slice(1) }));

// Synthetic months exercise the window without touching the installation.
function at(year, month) {
  const length = (year - 1965) * 12 + month;
  return calendar({
    ...data,
    reference_month: year + "-" + String(month).padStart(2, "0"),
    rates: Array.from({ length }, (_, i) => i / 100),
  });
}
const nov = at(2034, 11),
  dec = at(2034, 12),
  jan = at(2035, 1);
assert.equal(nov.first, 1965);
assert.equal(dec.first, 1965);
assert.deepEqual(nov.visible, dec.visible.slice(0, -1));
assert.equal(dec.visible.length, 840);
assert.equal(jan.first, 1966);
assert.equal(jan.years.length, 70);
assert.deepEqual(jan.visible.slice(0, -1), dec.visible.slice(12));
assert.equal(jan.years.at(-1).values.length, 1);
assert.equal(at(2035, 12).first, 1966);
assert.equal(at(2036, 1).first, 1967);
console.log(
  "CPI history, missing comparisons, monthly advance and annual rollover passed.",
);
