import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { latestPayroll, series } from "../architecture/employment-series.js";

const read = (url) =>
  readFileSync(new URL("../public/" + url, import.meta.url), "utf8");
const { mounts, edition } = JSON.parse(read("exhibits/jobs.json"));
const cases = [
  ["jobs-1", "jobs-payroll-revisions", "latest"],
  ["jobs-4", "jobs-prime-age", "epop_pct"],
];
for (const [id, chart, field] of cases) {
  assert.equal(mounts[id]?.chartId, chart, "Review relief slot " + id);
  const csv = read(mounts[id].csvUrl);
  const data =
    field === "latest"
      ? latestPayroll(csv, edition.reference_month)
      : series(csv, field, edition.reference_month);
  if (edition.build_id === "build-20261211T004734Z-ca93") {
    if (field === "epop_pct") {
      assert.equal(data.length, 47);
      assert.equal(data.at(-1).value, 80.7);
      assert.equal(data.find((p) => p.date === "2025-10-01").value, null);
    } else {
      assert.equal(data.length, 11);
      assert.equal(data.at(-1).value, -6);
      assert.equal(data.at(-2).value, 144);
      assert.equal(data.at(-3).value, 3);
      const totals = read(mounts["jobs-13"].csvUrl);
      // Verify the full vintage independently against the three industry groups.
      const groups = [
        "health_care_change_thousands",
        "blue_collar_change_thousands",
        "other_jobs_change_thousands",
      ].map(
        (field) =>
          new Map(
            series(totals, field, edition.reference_month).map((p) => [
              p.date,
              p.value,
            ]),
          ),
      );
      for (const p of data)
        assert.equal(
          p.value,
          Math.round(groups.reduce((sum, g) => sum + g.get(p.date), 0)),
          p.date,
        );
    }
  }
}
for (const rows of [
  "2026-01-01,3\n2026-03-01,4",
  "2026-03-01,bad",
  "2026-02-01,6",
])
  assert.throws(() => series("date,sa_1st\n" + rows, "sa_1st", "2026-03"));
assert.deepEqual(
  latestPayroll(
    "date,sa_1st,sa_2nd,sa_3rd\n2026-01-01,2,3,0\n2026-02-01,8,0,NA\n2026-03-01,NA,NA,NA",
    "2026-03",
  ).map((p) => p.value),
  [0, 0, null],
);

for (const [room, slot, chart, fields] of [
  ["jobs", 2, "jobs-unemployment-rate", ["unrate_pct"]],
  [
    "jobs",
    3,
    "jobs-wage-momentum",
    ["one_month_ann_pct", "three_month_ann_pct", "six_month_ann_pct"],
  ],
  [
    "cpi",
    1,
    "cpi-onion-headline",
    ["Food", "Energy", "Core goods", "Shelter", "Rest of core services"],
  ],
  ["cpi", 2, "cpi-core-momentum", ["m1", "m3", "m6"]],
  [
    "jolts",
    1,
    "jolts-three-measures-2017-18",
    ["Hires", "Quits", "Job openings"],
  ],
]) {
  const catalog = JSON.parse(read("exhibits/" + room + ".json"));
  const item = catalog.mounts[room + "-" + slot];
  assert.equal(item.chartId, chart);
  for (const field of fields) {
    const data = series(
      read(item.csvUrl),
      field,
      catalog.edition.reference_month,
    );
    assert.ok(
      data.some((p) => p.value !== null),
      field,
    );
    if (room === "cpi" && slot === 1)
      for (const p of data.filter((p) => /^2025-1[01]/.test(p.date)))
        assert.equal(p.value, null);
  }
}
console.log("Wall data, vintages, gaps and payroll revisions passed.");
