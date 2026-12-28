// Copy a built ride into public/wealth/ and write the bar heights the museum's
// roller coaster deck reads, so both always show the same data.
//   node scripts/port_ride.mjs PATH_TO/prototypes/scf
import {
  cpSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";

const [source] = process.argv.slice(2);
if (!source) throw Error("Give the path of the ride's source folder");
const target = "public/wealth",
  keep = ["card.jpg", "bars.json"];
for (const name of readdirSync(target))
  if (!keep.includes(name)) rmSync(join(target, name), { recursive: true });
cpSync(join(source, "share"), target, { recursive: true });
const { bins, summary, scale, tail_modes } = JSON.parse(
  readFileSync(join(source, "data/scf2025_wealth.json")),
);
// The city, which the museum loads for its own ride
const files = readdirSync(target, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name.startsWith("nyc_"))
  .map((f) => relative(target, join(f.parentPath, f.name)));
writeFileSync(
  join(target, "bars.json"),
  JSON.stringify({
    negatives: bins.filter((b) => b.networth < 0).length,
    files,
    heights: bins.map((b) => b.height_m),
    worth: bins.map((b) => b.networth),
    median: summary.median_networth,
    p90: summary.p90,
    top10Share: summary.top10_share_pct,
    bottom50Share: summary.bottom50_share_pct,
    dollarsPerMetre: scale.dollars_per_meter,
    meanHeight: scale.mean_height_m,
    top1From: tail_modes.summits.top1.cutoff_lo,
    // The top 1% in tenths; the last is the top 0.1%
    slices: tail_modes.p01_bins.map((b) => ({
      height: b.height_m,
      worth: b.networth,
    })),
  }),
);
console.log(
  bins.length +
    " bars, " +
    readdirSync(join(target, "assets")).length +
    " assets",
);
