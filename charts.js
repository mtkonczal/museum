import * as T from "three";
import { canvas, ink, basic, mats as m } from "./materials";
export async function manifest() {
  const result = await fetch("./manifest.json", { cache: "no-cache" });
  if (!result.ok) throw Error("Museum manifest unavailable");
  return result.json();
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
  const dark = r.id === "study",
    h = (w * 720) / 1024;
  let source;
  if (chart.imageUrl) {
    source = await new T.ImageLoader().loadAsync(chart.imageUrl);
  } else source = placeholder(chart, i, dark);
  chart.source = source;
  const c = canvas(1024, 720),
    s = Math.min(1024 / source.width, 720 / source.height);
  c.fillStyle = dark ? "#202e3a" : "white";
  c.fillRect(0, 0, 1024, 720);
  c.drawImage(
    source,
    (1024 - source.width * s) / 2,
    (720 - source.height * s) / 2,
    source.width * s,
    source.height * s,
  );
  const n = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(tilt, yaw, 0, "YXZ"));
  const pos = new T.Vector3(x, y, z);
  function frame(mat, depth, pad, thick) {
    const p = pos.clone().addScaledVector(n, depth);
    k.box(mat, p.x, p.y, p.z, w + pad, h + pad, thick, yaw, tilt);
  }
  frame(dark ? m.walnut : m.bronze, 0, 0.145, 0.09);
  frame(dark ? m.brass : m.oak, 0.05, 0.085, 0.025);
  const face = pos.clone().addScaledVector(n, 0.069);
  const obj = k.plane(
    basic(0xffffff, {
      map: ink(chart.imageUrl ? c : source.getContext("2d"), renderer),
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
    a.download = chart.id + "." + ext;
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
  const img = chart.source,
    g = canvas(img.naturalWidth ?? img.width, img.naturalHeight ?? img.height);
  g.drawImage(img, 0, 0);
  const png = new Promise((resolve) => g.canvas.toBlob(resolve));
  if (action === "COPY")
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
  else download(URL.createObjectURL(await png), "png");
}
