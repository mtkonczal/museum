import * as T from "three";
import { canvas, ink, basic, standard, mats } from "../materials";
import { series } from "./employment-series";
import { kit } from "./tools";

const month = (date, format = "short") =>
  new Date(date).toLocaleString("en-US", { month: format, timeZone: "UTC" });
const signed = (n) =>
  (n < 0 ? "−" : n > 0 ? "+" : "") + Math.abs(n).toLocaleString("en-US");

// The open stone bay carries the typography. Only the type and ticks are
// printed. Each data mark has a front, cut edges and a physical depth.
export async function relief(chart, room, renderer, side) {
  const people = chart.chartId === "jobs-prime-age";
  if (!people && chart.chartId !== "jobs-payroll-revisions")
    throw Error("Check entrance relief assignment");
  const [res, source] = await Promise.all([
    fetch(chart.csvUrl),
    new T.ImageLoader().loadAsync(chart.imageUrl),
  ]);
  if (!res.ok) throw Error("Missing relief data " + chart.id);
  const data = series(
    await res.text(),
    people ? "epop_pct" : "sa_1st",
    chart.vintage,
  );
  const last = data.at(-1),
    values = data.flatMap((p) => (p.value === null ? [] : [p.value]));
  if (!values.length) throw Error("No observations for " + chart.id);
  const w = 5.34,
    h = 3.16,
    yaw = (-side * Math.PI) / 2;
  const wall = new T.Group();
  wall.position.set(side * 7.985, 1.75, 3);
  wall.rotation.y = yaw;
  room.group.add(wall);
  const k = kit(wall, renderer, room);
  // Reface the complete bay to cover the former frame's baked shadow.
  const stone = mats.stone.clone();
  stone.emissive.setHex(0x9a876e);
  stone.emissiveIntensity = 0.64;
  k.box(stone, 0, 0.035, -0.055, 5.515, 3.57, 0.11);
  k.box(mats.bronze, 0, 1.785, 0.072, 5.14, 0.052, 0.16);
  k.box(mats.glow, 0, 1.75, 0.09, 5.04, 0.016, 0.085);
  const g = canvas(3204, 1896);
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
    people ? "Each rib marks one month." : "First estimate for each month",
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
  obj.scale.set(w, h, 1);
  obj.rotation.y = yaw;
  obj.position.set(side * 7.8, 1.75, 3);
  room.group.add(obj);
  obj.userData.chart = chart;
  source.alt = chart.title;
  Object.assign(chart, { obj, source, w, yaw, tilt: 0, room, relief: true });
}
