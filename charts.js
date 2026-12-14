import { setEmployment } from "./architecture/employment-layout";
import * as T from "three";
import { canvas, ink, basic, mats as m } from "./materials";
export async function manifest() {
  const result = await fetch("./manifest.json", { cache: "no-cache" });
  if (!result.ok) throw Error("Museum manifest unavailable");
  const layout = await result.json();
  // Keep original mount IDs stable while retiring the two demo prints.
  const cpi = layout.rooms.find((r) => r.id === "cpi");
  cpi.mounts = cpi.charts;
  cpi.charts = cpi.mounts.filter((a) => a.id !== "cpi-5" && a.id !== "cpi-6");
  const jobs = layout.rooms.find((r) => r.id === "jobs");
  // External adapter fixtures supply their own complete prototype layout.
  if (!jobs.charts.some((c) => c.imageUrl)) {
    const published = await fetch("./exhibits/jobs.json", {
      cache: "no-cache",
    });
    if (!published.ok) throw Error("Employment catalog unavailable");
    setEmployment(jobs, await published.json());
  }
  const gdp = layout.rooms.find((r) => r.id === "gdp");
  const response = await fetch("./exhibits/gdp.json", { cache: "no-cache" });
  if (!response.ok) throw Error("GDP catalog unavailable");
  const catalog = await response.json();
  hang(gdp, catalog);
  // Condense PCE exhibits into GDP's right-wall ground-floor gallery bays.
  const pceRes = await fetch("./exhibits/pce.json", { cache: "no-cache" });
  if (pceRes.ok && pceRes.headers.get("content-type")?.includes("json")) {
    const pceCat = await pceRes.json();
    const pceItems = Object.entries(pceCat.mounts)
      .filter(([, item]) => item && item.imageUrl)
      .map(([id, item]) => ({ id, ...item }));
    gdp.mounts = [...gdp.mounts, ...pceItems];
    gdp.charts = [...gdp.charts, ...pceItems];
  }
  // Rooms hung by scripts/hang.py. Without a catalog they keep placeholders.
  await Promise.all(
    ["cpi", "jolts", "eci", "study"].map(async (id) => {
      const res = await fetch(`./exhibits/${id}.json`, { cache: "no-cache" });
      if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
      const room = layout.rooms.find((r) => r.id === id);
      hang(room, await res.json());
    }),
  );
  return layout;
}
// Map catalog records onto the manifest's physical mounts. Mounts the catalog
// leaves out or sets to null stay as empty frames, which View skips.
function hang(room, { mounts, edition }) {
  room.vintage = edition.reference_month;
  room.mounts = (room.mounts ?? room.charts).map(({ id }) => {
    const item = mounts[id];
    if (item?.kind === "identity") return { id, ...item };
    if (item == null) return { id, vacant: true };
    if (!item.imageUrl || !item.csvUrl)
      throw Error("Incomplete mount " + id);
    return { id, ...item };
  });
  const byId = new Map(room.mounts.map((a) => [a.id, a]));
  room.charts = Object.keys(mounts)
    .map((id) => byId.get(id))
    .filter((a) => a && !a.vacant);
}
function identity() {
  const g = canvas(3072, 2160);
  g.scale(3, 3);
  g.fillStyle = "#123c3e";
  g.fillRect(0, 0, 1024, 720);
  function line(text, x, y, font, color = "#fff8e8") {
    g.fillStyle = color;
    g.font = font;
    g.fillText(text, x, y, 900);
  }
  const gold = "#f7cd8f";
  line("Gross domestic product", 62, 89, "48px Georgia", gold);
  line("GDP = C + I + G + (X − M)", 58, 205, "74px Georgia");
  g.fillStyle = gold;
  g.fillRect(64, 256, 896, 2);
  const rows = [
    ["C", "Personal consumption"],
    ["I", "Gross private domestic investment"],
    ["G", "Government consumption and investment"],
    ["X − M", "Net exports (exports minus imports)"],
  ];
  rows.forEach(([symbol, label], i) => {
    line(symbol, 66, 328 + i * 65, "36px Georgia", gold);
    line(label, 216, 328 + i * 65, "34px Helvetica");
  });
  line(
    "Imports are already included in spending. We subtract",
    64,
    621,
    "34px Georgia",
  );
  line("them to count only what we produce here.", 64, 666, "34px Georgia");
  return g.canvas;
}
function placeholder(chart, i, dark) {
  const g = canvas(1024, 720),
    ink = dark ? "#fff4d6" : "#182125",
    muted = dark ? "#e3d6bb" : "#546060";
  const teal = dark ? "#75d0d7" : "#0f5c6e",
    amber = dark ? "#f0ad63" : "#d95f02";
  g.fillStyle = dark ? "#202e3a" : "#fffdf6";
  g.fillRect(0, 0, 1024, 720);
  function text(str, x, y, size, color = ink, bold = false) {
    g.fillStyle = color;
    g.font = (bold ? "bold " : "") + size + "px Helvetica";
    g.fillText(str, x, y, 930);
  }
  const bars = i % 3 === 0,
    pair = i % 3 === 2;
  text(chart.title, 45, 78, 50, ink, true);
  text(chart.unit, 46, 124, 29, muted);
  let seed = Array.from(chart.id).reduce((n, c) => n + c.charCodeAt(0), 37);
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = Array.from({ length: 60 }, (_, j) => {
    let a = bars
      ? rand() * 7 - 2 + 2 * Math.sin(j * 0.25)
      : 4 + 2 * Math.sin(j * 0.14 + i) + Math.sin(j * 0.33) + rand();
    return [
      j + 1,
      +a.toFixed(2),
      ...(pair ? [+(a * 0.65 + 1.6 + rand() * 0.5).toFixed(2)] : []),
    ];
  });
  chart.csv =
    "period,illustrative_A" +
    (pair ? ",illustrative_B" : "") +
    "\n" +
    data.join("\n");
  chart.commentary ??= bars
    ? "Each bar represents one period. Bars below zero mark declines in this illustrative series."
    : pair
      ? "Compare the timing of the peaks in the two example series. The distance between the lines measures their gap in each period."
      : "Trace the turning points from left to right. Each observation represents one period in this illustrative series.";
  const y = (a) => 600 - (a + (bars ? 4 : 0)) * (bars ? 35 : 52.5);
  for (let a = bars ? -4 : 0; a <= 8; a += 2) {
    g.fillStyle = a === 0 ? muted : dark ? "#43505b" : "#d6d9d6";
    g.fillRect(100, y(a), 874, a === 0 ? 3 : 2);
    text(a, 42, y(a) + 9, 26, muted);
  }
  for (let j = 0; j < 60; j += 10) text(j + 1, 94 + j * 14.6, 638, 25, muted);
  for (let k = 1; k <= (pair ? 2 : 1); k++) {
    g.fillStyle = g.strokeStyle = k === 1 ? teal : amber;
    g.lineWidth = 6;
    g.beginPath();
    if (pair)
      text(k === 1 ? "A" : "B", 820 + 65 * k, 132, 30, g.fillStyle, true);
    data.forEach((row, j) => {
      let x = 104 + j * 14.6;
      if (bars) {
        g.fillStyle = row[k] < 0 ? amber : teal;
        g.fillRect(x, y(0), 11, y(row[k]) - y(0));
      } else g.lineTo(x, y(row[k]));
    });
    g.stroke();
  }
  text("Illustrative data   /   Period", 44, 691, 24, muted);
  return g.canvas;
}
export async function exhibit(
  chart,
  i,
  r,
  k,
  renderer,
  x,
  z,
  yaw,
  w = 2.45,
  y = 1.75,
  tilt = 0,
) {
  const dark = false,
    h = (w * 720) / 1024;
  let source;
  if (chart.vacant) {
    k.box(m.bronze, x, y, z, w + 0.145, h + 0.145, 0.09, yaw, tilt);
    k.box(
      m.oak,
      x + 0.054 * Math.sin(yaw),
      y - 0.054 * Math.sin(tilt),
      z + 0.054 * Math.cos(yaw) * Math.cos(tilt),
      w + 0.085,
      h + 0.085,
      0.025,
      yaw,
      tilt,
    );
    return;
  }
  if (chart.kind === "identity") source = identity();
  else if (chart.imageUrl) {
    source = await new T.ImageLoader().loadAsync(chart.imageUrl);
    source.alt = chart.title;
  } else source = placeholder(chart, i, dark);
  chart.source = source;
  const hero =
    tilt === 0 &&
    chart.kind !== "identity" &&
    (i === 0 || (r.id === "jobs" && i === 1));
  const scale = chart.imageUrl ? 2 : 1;
  const c = canvas(1024 * scale, 720 * scale);
  c.scale(scale, scale);
  if (hero) {
    // Wide warm rag-paper archival mat with a subtle inner bevel rule
    c.fillStyle = "#f4efe3";
    c.fillRect(0, 0, 1024, 720);
    const padX = 74,
      padY = 56;
    const innerW = 1024 - 2 * padX,
      innerH = 720 - 2 * padY;
    c.fillStyle = "#ffffff";
    c.fillRect(padX, padY, innerW, innerH);
    const s = Math.min(innerW / source.width, innerH / source.height);
    c.drawImage(
      source,
      padX + (innerW - source.width * s) / 2,
      padY + (innerH - source.height * s) / 2,
      source.width * s,
      source.height * s,
    );
    c.strokeStyle = "#cfc5b3";
    c.lineWidth = 2;
    c.strokeRect(padX - 1, padY - 1, innerW + 2, innerH + 2);
  } else {
    const s = Math.min(1024 / source.width, 720 / source.height);
    c.fillStyle = dark ? "#202e3a" : "white";
    c.fillRect(0, 0, 1024, 720);
    c.drawImage(
      source,
      (1024 - source.width * s) / 2,
      (720 - source.height * s) / 2,
      source.width * s,
      source.height * s,
    );
  }
  const n = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(tilt, yaw, 0, "YXZ"));
  const rightVec = new T.Vector3(1, 0, 0).applyEuler(new T.Euler(tilt, yaw, 0, "YXZ"));
  const pos = new T.Vector3(x, y, z);
  function frame(mat, depth, pad, thick) {
    const p = pos.clone().addScaledVector(n, depth);
    k.box(mat, p.x, p.y, p.z, w + pad, h + pad, thick, yaw, tilt);
  }
  if (hero) {
    // Deep patinated-bronze shadow-box frame + warm brass inner fillet
    frame(m.bronze, 0.01, 0.22, 0.125);
    frame(m.brass, 0.068, 0.06, 0.02);
    // Slender overhead brushed-bronze museum picture lamp
    const lampW = Math.min(w * 0.54, 1.85);
    const topY = y + h / 2 + 0.18;
    for (const side of [-1, 1]) {
      const armPos = pos
        .clone()
        .addScaledVector(rightVec, side * lampW * 0.34)
        .addScaledVector(n, 0.14);
      k.box(m.bronze, armPos.x, topY, armPos.z, 0.028, 0.028, 0.24, yaw, 0);
    }
    const barPos = pos.clone().addScaledVector(n, 0.25);
    k.box(m.brass, barPos.x, topY, barPos.z, lampW, 0.048, 0.065, yaw, 0);
    k.box(m.glow, barPos.x, topY - 0.026, barPos.z, lampW - 0.08, 0.014, 0.036, yaw, 0);
    // Crisp museum wall label plaque mounted to the lower-right of the frame
    const pCtx = canvas(512, 280);
    pCtx.fillStyle = "#f7f3e8";
    pCtx.fillRect(0, 0, 512, 280);
    pCtx.strokeStyle = "#cfc5b2";
    pCtx.lineWidth = 4;
    pCtx.strokeRect(2, 2, 508, 276);
    pCtx.fillStyle = "#26211c";
    pCtx.font = '600 28px Georgia, "Times New Roman", serif';
    const titleWords = (chart.title || "").split(" ");
    let line1 = "",
      line2 = "";
    for (const wd of titleWords) {
      if ((line1 + " " + wd).trim().length <= 28) line1 = (line1 + " " + wd).trim();
      else line2 = (line2 + " " + wd).trim();
    }
    pCtx.fillText(line1, 28, 66);
    if (line2) pCtx.fillText(line2.slice(0, 32), 28, 102);
    pCtx.fillStyle = "#6b5d4e";
    pCtx.font = '400 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    if (chart.unit) pCtx.fillText(chart.unit.slice(0, 38), 28, 154);
    pCtx.fillStyle = "#8a7a68";
    pCtx.font = '500 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    pCtx.fillText(
      (r.title || "") + (r.vintage ? "  ·  " + r.vintage : ""),
      28,
      236,
    );
    const plaquePos = pos
      .clone()
      .addScaledVector(rightVec, w / 2 + 0.38)
      .addScaledVector(n, 0.022);
    k.plane(
      basic(0xffffff, { map: ink(pCtx, renderer), toneMapped: false }),
      plaquePos.x,
      y - h / 2 + 0.24,
      plaquePos.z,
      0.42,
      0.23,
      yaw,
      0,
    );
  } else {
    frame(dark ? m.walnut : m.bronze, 0, 0.145, 0.09);
    frame(dark ? m.brass : m.oak, 0.05, 0.085, 0.025);
  }
  const face = pos.clone().addScaledVector(n, hero ? 0.082 : 0.069);
  const obj = k.plane(
    basic(0xffffff, {
      map: ink(hero || chart.imageUrl ? c : source.getContext("2d"), renderer),
      toneMapped: false,
      color: dark ? 0xffffff : 0xfaf7ef,
    }),
    ...face.toArray(),
    w,
    h,
    yaw,
    tilt,
  );
  obj.userData.chart = chart;
  Object.assign(chart, { obj, w, yaw, tilt, room: r });
}
export async function exportChart(chart, action) {
  const download = (url, ext) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = (chart.chartId || chart.id) + "." + ext;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  if (action === "CSV") {
    let blob;
    if (chart.csvUrl) {
      const res = await fetch(chart.csvUrl);
      if (!res.ok) throw Error("CSV unavailable");
      blob = await res.blob();
    } else blob = new Blob([chart.csv], { type: "text/csv" });
    download(URL.createObjectURL(blob), "csv");
    return;
  }
  if (chart.imageUrl) {
    const res = await fetch(chart.imageUrl);
    if (!res.ok) throw Error("PNG unavailable");
    const blob = await res.blob();
    if (action === "COPY")
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
    else download(URL.createObjectURL(blob), "png");
    return;
  }
  const img = chart.source,
    g = canvas(img.naturalWidth ?? img.width, img.naturalHeight ?? img.height);
  g.drawImage(img, 0, 0);
  const png = new Promise((resolve) => g.canvas.toBlob(resolve));
  if (action === "COPY")
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  else download(URL.createObjectURL(await png), "png");
}
