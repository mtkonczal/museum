import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { series } from "../architecture/employment-series.js";

const read = (url) =>
  readFileSync(new URL("../public/" + url, import.meta.url), "utf8");
const { mounts, edition } = JSON.parse(read("exhibits/jobs.json"));
const cases = [
  ["jobs-1", "jobs-payroll-revisions", "sa_1st"],
  ["jobs-4", "jobs-prime-age", "epop_pct"],
];
for (const [id, chart, field] of cases) {
  assert.equal(mounts[id]?.chartId, chart, "Review relief slot " + id);
  const data = series(read(mounts[id].csvUrl), field, edition.reference_month);
  if (edition.build_id === "build-20261211T004734Z-ca93") {
    if (field === "epop_pct") {
      assert.equal(data.length, 47);
      assert.equal(data.at(-1).value, 80.7);
      assert.equal(data.find((p) => p.date === "2025-10-01").value, null);
    } else {
      assert.equal(data.length, 11);
      assert.equal(data.at(-1).value, -6);
      assert.equal(data.at(-2).value, 165); // First estimate, not second (144).
    }
  }
}
for (const rows of [
  "2026-01-01,3\n2026-03-01,4",
  "2026-03-01,bad",
  "2026-02-01,6",
])
  assert.throws(() => series("date,sa_1st\n" + rows, "sa_1st", "2026-03"));
console.log("Employment relief fields, dates, gaps and release checks passed.");
