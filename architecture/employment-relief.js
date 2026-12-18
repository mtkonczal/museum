import * as T from "three";
import { profile } from "../profile";
import { canvas, ink, basic, standard, mats } from "../materials";
import { latestPayroll, series } from "./employment-series";
import { kit } from "./tools";

const month = (date, format = "short") =>
  new Date(date).toLocaleString("en-US", { month: format, timeZone: "UTC" });
const signed = (n) =>
  (n < 0 ? "−" : n > 0 ? "+" : "") + Math.abs(n).toLocaleString("en-US");

// The open stone bay carries the typography. Only the type and ticks are
// printed. Each data mark has a front, cut edges and a physical depth.
export async function relief(
  chart,
  room,
  renderer,
  side,
  z = 3,
  width = 5.515,
  inset = 0.015,
) {
  const res = await fetch(chart.csvUrl);
  if (!res.ok) throw Error("Missing relief data " + chart.id);
  const csv = await res.text();
  const w = 5.34,
    h = 3.16,
    yaw = (-side * Math.PI) / 2;
  const wall = new T.Group();
  const scale = width / 5.515;
  const xWall = side * (room.w / 2 - inset);
  const rise = room.id === "jolts" ? 1.18 : 1;
  wall.position.set(xWall, 1.75 * rise, z);
  wall.scale.y = rise;
  wall.scale.x = scale;
  wall.rotation.y = yaw;
  room.group.add(wall);
  const k = kit(wall, renderer, room);
  // Reface the complete bay to cover the former frame's baked shadow.
  const stone = mats.stone.clone();
  stone.emissive.setHex(0x9a876e);
  stone.emissiveIntensity = 0.64;
  k.box(stone, 0, 0.035, -0.055, 5.515, 3.57, 0.11);
  const density =
    (room.id === "jobs" && z === 3 ? 600 : 400) * profile.reliefDensityScale;
  const g = canvas(w * density, h * density);
  g.scale(density / 600, density / 600);
  const dark = "#261d16",
    teal = "#0f5c66";
  // Local wall coordinates in metres, with a common lower left origin.
  const X = (x) => x - w / 2,
    Y = (y) => y - h / 2;
  function type(
    text,
    x,
    y,
    size,
    align = "left",
    color = dark,
    face = "Georgia",
    weight = 400,
    max = w,
  ) {
    g.font = weight + " " + Math.round(size * 600) + "px " + face;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(text, x * 600, (h - y) * 600, max * 600);
  }
  function block(mat, x, y, width, height, depth, z = 0) {
    k.box(mat, X(x), Y(y), z + depth / 2, width, height, depth);
  }
  const panel = { k, g, X, Y, type, block, chart, csv, dark, teal };
  if (
    chart.chartId === "jobs-prime-age" ||
    chart.chartId === "jobs-payroll-revisions"
  )
    entrance(panel);
  else rates(panel);
  const text = k.plane(
    basic(0xffffff, {
      map: ink(g, renderer),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    0,
    0,
    0.008,
    w,
    h,
  );
  text.renderOrder = 2;
  k.finish();
  // Single ray target slightly ahead of the deepest carving. Navigation
  // needs the pose directly in room coordinates, as for framed exhibits.
  const obj = new T.Mesh(
    new T.PlaneGeometry(),
    basic(0xffffff, { colorWrite: false, depthWrite: false }),
  );
  obj.scale.set(w * scale, h * rise, 1);
  obj.rotation.y = yaw;
  obj.position.set(xWall - side * 0.185, wall.position.y, z);
  room.group.add(obj);
  obj.userData.chart = chart;
  Object.assign(chart, { obj, w: w * scale, yaw, tilt: 0, room, relief: true });
}

function entrance({ k, g, X, Y, type, block, chart, csv, dark, teal }) {
  const h = 3.16;
  const people = chart.chartId === "jobs-prime-age";
  const data = people
    ? series(csv, "epop_pct", chart.vintage)
    : latestPayroll(csv, chart.vintage);
  const last = data.at(-1),
    values = data.flatMap((p) => (p.value === null ? [] : [p.value]));
  if (!values.length) throw Error("No observations for " + chart.id);
  const copyX = people ? 3.41 : 0.11,
    plotX = people ? 0.39 : 2.45,
    span = 2.69;
  const bottom = 0.74,
    top = 2.39;
  const year = last.date.slice(0, 4);
  const date = month(last.date, "long") + " " + year;
  const latest =
    last.value === null
      ? "Unavailable"
      : people
        ? last.value.toFixed(1) + "%"
        : signed(last.value * 1000);
  type(
    people ? "Household survey" : "Payroll survey",
    copyX,
    2.81,
    0.09,
    "left",
    teal,
    "Helvetica",
    600,
  );
  type(people ? "Prime-age" : "Monthly", copyX, 2.51, 0.209);
  type(people ? "employment" : "job growth", copyX, 2.28, 0.209);
  type(latest, copyX, 1.86, 0.305, "left", teal, "Georgia", 500, 1.77);
  type(date, copyX, 1.69, 0.094, "left", dark, "Helvetica");
  const lines = people
    ? [
        "Of every 100 civilians ages 25 to 54",
        "living outside institutions, how",
        "many have a job? Someone who",
        "stops looking for work still counts",
        "among the 100.",
      ]
    : [
        "How many jobs did nonfarm",
        "employers add or lose on net?",
        "A 35-year-old on two payrolls",
        "holds two jobs here. Across the",
        "hall, that worker counts as one",
        "employed person.",
      ];
  lines.forEach((line, i) =>
    type(
      line,
      copyX,
      1.4 - i * 0.121,
      0.105,
      "left",
      dark,
      "Georgia",
      400,
      1.82,
    ),
  );
  const gap = data.filter((p) => p.value === null);
  type(
    people
      ? "BLS · Current Population Survey"
      : "BLS · Current Employment Statistics",
    copyX,
    0.49,
    0.075,
    "left",
    dark,
    "Helvetica",
    500,
    1.85,
  );
  type(
    "Monthly, seasonally adjusted",
    copyX,
    0.375,
    0.075,
    "left",
    dark,
    "Helvetica",
  );
  type(
    people ? "Employed share of ages 25–54" : "Change in jobs, thousands",
    plotX,
    2.81,
    0.103,
    "left",
    dark,
    "Georgia",
    600,
  );
  type(
    people ? "Each rib marks one month." : "Latest estimate for each month",
    plotX,
    2.62,
    0.081,
    "left",
    dark,
    "Helvetica",
  );
  const tick = people ? 0.25 : 50;
  const min = people
    ? Math.floor((Math.min(...values) - 0.035) / tick) * tick
    : Math.min(-tick, Math.floor(Math.min(...values) / tick) * tick);
  const max = Math.max(
    min + tick,
    Math.ceil((Math.max(...values) + (people ? 0.035 : 0)) / tick) * tick,
    people ? 0 : tick,
  );
  const y = (v) => bottom + ((v - min) / (max - min)) * (top - bottom);
  const base = people ? bottom : y(0);
  const pitch = span / data.length;
  const cap = standard(0xe1ae58, { metalness: 0.58, roughness: 0.34 });
  const stain = standard(0x0f5c66, {
    roughness: 0.44,
    emissive: 0x0f5c66,
    emissiveIntensity: 0.45,
  });
  const wood = mats.walnut.clone();
  wood.emissive.setHex(0x381804);
  const cut = standard(0x693414, { roughness: 0.48 });
  for (let v = min; v <= max; v += tick) {
    const label = people ? v.toFixed(2) + "%" : signed(v);
    type(
      label,
      plotX - 0.044,
      y(v) - 0.025,
      0.072,
      "right",
      dark,
      "Helvetica",
      500,
      0.31,
    );
    block(mats.bronze, plotX - 0.014, y(v), 0.039, 0.009, 0.02);
  }
  block(mats.bronze, plotX + span / 2, base, span + 0.04, 0.016, 0.04);
  for (const [i, p] of data.entries()) {
    const x = plotX + (i + 0.5) * pitch;
    const tag = month(p.date);
    if (people && (i === 0 || tag === "Jan"))
      type(
        p.date.slice(0, 4),
        x,
        bottom - 0.19,
        0.079,
        "center",
        dark,
        "Helvetica",
      );
    if (!people)
      type(
        tag,
        x,
        bottom - 0.19,
        0.069,
        "center",
        dark,
        "Helvetica",
        500,
        pitch * 0.94,
      );
    if (p.value === null) continue;
    const edge = y(p.value),
      height = Math.abs(edge - base),
      mid = (edge + base) / 2;
    const width = pitch * (people ? 0.86 : 0.74);
    const depth = people ? 0.11 : 0.148;
    if (height > 0) {
      // Cast a small contact shadow onto the stone even under the indirect fill.
      g.save();
      g.fillStyle = "rgba(39,18,4,.42)";
      g.shadowColor = "rgba(39,18,4,.63)";
      g.shadowBlur = 12;
      g.shadowOffsetY = 17;
      g.shadowOffsetX = 5;
      g.fillRect(
        (x - width / 2) * 600,
        (h - mid - height / 2) * 600,
        width * 600,
        height * 600,
      );
      g.restore();
      block(wood, x, mid, width, height, depth);
      // Recessed teal inlay and cut walnut flanks. Keep negative bars
      // below zero and leave small changes at their true height.
      if (!people) {
        block(stain, x, mid, width * 0.78, height, 0.006, depth);
        for (const s of [-1, 1])
          block(cut, x + s * width * 0.408, mid, 0.006, height, 0.01, depth);
      }
    }
    block(cap, x, edge, width, 0.014, depth + 0.013);
    if (people) {
      const prev = data[i - 1];
      if (prev && prev.value !== null)
        k.rod(
          cap,
          [X(x - pitch), Y(y(prev.value)), depth + 0.012],
          [X(x), Y(edge), depth + 0.012],
          0.014,
        );
    } else
      type(
        signed(p.value),
        x,
        edge + (p.value < 0 ? -0.107 : 0.048),
        0.072,
        "center",
        dark,
        "Helvetica",
        600,
        pitch * 0.94,
      );
  }
  if (people && last.value !== null)
    k.disc(stain, X(plotX + span - pitch / 2), Y(y(last.value)), 0.145, 0.046);
  const foot = people
    ? "Scale begins at " + min.toFixed(2) + "%."
    : data[0].date.slice(0, 4) === year
      ? year
      : "From " +
        month(data[0].date) +
        " " +
        data[0].date.slice(0, 4) +
        " to " +
        date;
  const missing =
    gap.length === 1
      ? " No data for " +
        month(gap[0].date) +
        " " +
        gap[0].date.slice(0, 4) +
        "."
      : gap.length
        ? " Gaps mark missing months."
        : "";
  type(
    foot + missing,
    plotX,
    0.375,
    0.073,
    "left",
    dark,
    "Helvetica",
    400,
    span,
  );
}

// Monthly series share the same stone, bronze datum and inlaid lettering.
// Keep the release's different measurement windows separate.
function rates({ k, X, Y, type, block, chart, csv, dark, teal }) {
  const id = chart.chartId;
  const unemployment = id === "jobs-unemployment-rate";
  const wages = id === "jobs-wage-momentum";
  const jolts = id === "jolts-three-measures-2017-18";
  const onion = id === "cpi-onion-headline";
  const fields = {
    "jobs-unemployment-rate": ["unrate_pct"],
    "jobs-wage-momentum": [
      "one_month_ann_pct",
      "three_month_ann_pct",
      "six_month_ann_pct",
    ],
    "cpi-core-momentum": ["m1", "m3", "m6"],
    "cpi-onion-headline": [
      "Food",
      "Energy",
      "Core goods",
      "Shelter",
      "Rest of core services",
    ],
    "jolts-three-measures-2017-18": ["Hires", "Quits", "Job openings"],
  }[id];
  const rows = fields.map((field) => series(csv, field, chart.vintage));
  const dates = rows[0],
    last = dates.at(-1).date;
  const date = month(last, "long") + " " + last.slice(0, 4);
  const sans = (s, x, y, size = 0.08, color = dark, align = "left", max = 2) =>
    type(s, x, y, size, align, color, "Helvetica", 500, max);
  const heading = (s, x, y, max) =>
    type(s, x, y, 0.112, "left", dark, "Georgia", 600, max);
  const number = (v, d = 1) =>
    v === null ? "N/A" : v.toFixed(d).replace("-", "−");
  const metal = (color) =>
    standard(color, {
      emissive: color,
      emissiveIntensity: 0.48,
      roughness: 0.45,
    });
  const enamel = metal(0x006370),
    rust = metal(0xac4219),
    gold = metal(0xd1983e);
  const wood = mats.walnut.clone();
  wood.emissive.setHex(0x381804);
  const bronze = mats.bronze;
  const range = (data) =>
    data.flatMap((row) =>
      row.filter((p) => p.value !== null).map((p) => p.value),
    );
  function bars(row, x, span, y, base, material, depth, cap) {
    const pitch = span / row.length;
    row.forEach(({ value }, i) => {
      if (value === null) return;
      const cx = x + (i + 0.5) * pitch,
        edge = y(value),
        height = Math.abs(edge - base);
      if (height)
        block(material, cx, (edge + base) / 2, pitch * 0.82, height, depth);
      if (cap) block(gold, cx, edge, pitch * 0.84, 0.012, depth + 0.006);
    });
    block(bronze, x + span / 2, base, span + 0.02, 0.009, 0.018);
  }
  function trace(row, x, span, y, mat, z) {
    const pitch = span / row.length;
    let prev;
    row.forEach(({ value }, i) => {
      if (value === null) {
        prev = null;
        return;
      }
      const cx = X(x + (i + 0.5) * pitch),
        cy = Y(y(value));
      const next = [cx, cy, z];
      if (prev) k.rod(mat, prev, next, 0.014);
      k.disc(mat, cx, cy, z + 0.014, i === row.length - 1 ? 0.038 : 0.015);
      prev = next;
    });
  }
  function calendar(x, span, y) {
    const first = dates[0].date;
    for (const [i, p] of dates.entries()) {
      const jan = p.date.slice(5, 7) === "01";
      if (unemployment ? i % 3 !== 0 && i !== dates.length - 1 : !jan) continue;
      sans(
        unemployment ? month(p.date) : p.date.slice(0, 4),
        x + (span * (i + 0.5)) / dates.length,
        y,
        0.076,
        dark,
        "center",
      );
    }
    return (
      month(first) +
      " " +
      first.slice(0, 4) +
      " to " +
      month(last) +
      " " +
      last.slice(0, 4)
    );
  }
  const copy = unemployment ? 3.4 : 0.105;
  const title = unemployment
    ? ["Unemployment", "rate"]
    : wages
      ? ["Average hourly", "earnings growth"]
      : onion
        ? ["Headline", "inflation"]
        : jolts
          ? ["Labor", "turnover"]
          : ["Core", "inflation"];
  sans(
    unemployment
      ? "Household survey"
      : wages
        ? "Payroll survey"
        : jolts
          ? "Job Openings and Labor Turnover Survey"
          : "Consumer Price Index",
    copy,
    2.81,
    0.089,
    teal,
    "left",
    1.85,
  );
  title.forEach((s, i) =>
    type(s, copy, 2.51 - i * 0.23, 0.203, "left", dark, "Georgia", 400, 1.84),
  );
  const multi = onion || jolts;
  const main = rows[unemployment ? 0 : 1].at(-1).value;
  if (!multi)
    type(
      main === null ? "Unavailable" : number(main, unemployment ? 2 : 1) + "%",
      copy,
      1.86,
      0.305,
      "left",
      teal,
      "Georgia",
      500,
      1.77,
    );
  sans(
    multi || unemployment ? date : date + " · 3 months, annualized",
    copy,
    multi ? 1.98 : 1.69,
    0.094,
    dark,
    "left",
    1.84,
  );
  const lines = unemployment
    ? [
        "Of every 100 people in the labor",
        "force, how many are unemployed?",
        "Someone who stops looking for",
        "work usually drops out of both",
        "the count and the labor force.",
      ]
    : wages
      ? [
          "At the past three months’ pace,",
          "how fast would hourly pay grow",
          "over a full year? These figures",
          "measure pay in dollars, before",
          "adjusting for inflation.",
        ]
      : jolts
        ? [
            "Openings count jobs still vacant",
            "on the last business day. Hires",
            "and quits count people moving",
            "into and out of jobs over the",
            "whole month.",
          ]
        : onion
          ? [
              "How much did each category",
              "add to inflation this month?",
              "Bars below the line show where",
              "falling prices held inflation down.",
            ]
          : [
              "How fast did prices rise over",
              "the past three months, at an",
              "annual rate? Core CPI leaves",
              "out food and energy to make",
              "the underlying pace easier to see.",
            ];
  lines.forEach((s, i) =>
    type(
      s,
      copy,
      (multi ? 1.64 : 1.4) - i * 0.122,
      0.104,
      "left",
      dark,
      "Georgia",
      400,
      1.82,
    ),
  );
  sans(
    "BLS · " +
      (jolts
        ? "JOLTS"
        : unemployment
          ? "Current Population Survey"
          : wages
            ? "Current Employment Statistics"
            : "CPI-U"),
    copy,
    0.49,
    0.075,
    dark,
    "left",
    1.84,
  );
  sans("Monthly, seasonally adjusted", copy, 0.375, 0.075);
  if (multi) {
    const x = 2.29,
      span = 2.46;
    heading(
      jolts ? "Rates, percent" : "Contributions, annualized percentage points",
      x,
      2.81,
      2.92,
    );
    const colors = [enamel, rust, gold, metal(0x624077), metal(0x275580)];
    rows.forEach((row, i) => {
      const values = range([row]);
      const low = onion ? Math.min(0, Math.floor(Math.min(...values))) : 0;
      const high = Math.ceil(Math.max(...(jolts ? range(rows) : values), 1));
      const top = 2.46 - i * (jolts ? 0.68 : 0.415),
        bottom = top - (jolts ? 0.48 : 0.25);
      const y = (v) => bottom + ((v - low) / (high - low)) * (top - bottom);
      sans(fields[i], x, top + 0.048, 0.087, dark, "left", 1.68);
      sans(high, x - 0.05, top - 0.02, 0.068, dark, "right");
      sans(low, x - 0.05, bottom, 0.068, dark, "right");
      bars(row, x, span, y, y(0), jolts ? wood : colors[i], 0.073, false);
      if (jolts) trace(row, x, span, y, colors[i], 0.095);
      const v = row.at(-1).value;
      sans(
        number(v, onion ? 2 : 1) + (v === null || onion ? "" : "%"),
        4.86,
        (top + bottom) / 2 - 0.025,
        0.1,
        teal,
        "left",
        0.43,
      );
    });
    calendar(x, span, 0.395);
    sans(
      jolts
        ? "Latest month preliminary · See original for 2017–18 averages"
        : "Separate scales · Gaps mark unavailable contributions",
      x,
      0.23,
      0.072,
      dark,
      "left",
      2.95,
    );
    return;
  }
  const x = unemployment ? 0.39 : 2.43,
    span = 2.68;
  heading(
    unemployment
      ? "Unemployed share of the labor force"
      : "Annualized change, percent",
    x,
    2.81,
    span,
  );
  const values = range(rows);
  const tick = unemployment ? 0.1 : 1;
  const low = unemployment
    ? Math.floor(Math.min(...values) / tick) * tick
    : Math.min(0, Math.floor(Math.min(...values)));
  const high = Math.ceil(Math.max(...values) / tick) * tick;
  const y = (v) => 0.74 + (1.65 * (v - low)) / (high - low);
  for (let v = low; v <= high + 0.0001; v += tick) {
    sans(
      number(v, unemployment ? 1 : 0) + "%",
      x - 0.05,
      y(v) - 0.025,
      0.072,
      dark,
      "right",
    );
    block(bronze, x - 0.015, y(v), 0.038, 0.009, 0.02);
  }
  const window = calendar(x, span, 0.56);
  if (unemployment) {
    sans(window, x, 2.62, 0.08);
    bars(dates, x, span, y, y(low), wood, 0.1, true);
    trace(dates, x, span, y, gold, 0.116);
    k.disc(
      enamel,
      X(x + span - span / dates.length / 2),
      Y(y(main)),
      0.15,
      0.045,
    );
    sans(
      "Scale begins at " + number(low) + "% · Calculated from CPS counts",
      x,
      0.375,
      0.073,
      dark,
      "left",
      span,
    );
  } else {
    ["1 month", "3 months", "6 months"].forEach((s, i) => {
      const cx = x + i * 0.88;
      block(
        [wood, enamel, rust][i],
        cx + 0.07,
        2.65,
        0.14,
        i ? 0.029 : 0.065,
        0.024,
      );
      sans(s, cx + 0.185, 2.62, 0.082);
    });
    bars(dates, x, span, y, y(0), wood, 0.065, false);
    trace(rows[2], x, span, y, rust, 0.094);
    trace(rows[1], x, span, y, enamel, 0.132);
    sans(
      window + (wages ? "" : " · Missing values interpolated"),
      x,
      0.375,
      0.073,
      dark,
      "left",
      span,
    );
  }
}
