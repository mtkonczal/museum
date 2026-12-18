import { original, printSource, onApproach } from "./detail";
import { profile } from "./profile";
import guide from "./curation/guide.json";
import { dusk } from "./architecture/sky";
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
    const catalog = await published.json();
    jobs.published = catalog.edition.published_at;
    setEmployment(jobs, catalog);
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
    for (const item of pceItems)
      Object.assign(item, {
        collectionTitle: "Personal Consumption Expenditures",
        vintage: pceCat.edition.reference_month,
        published: pceCat.edition.published_at,
      });
    gdp.mounts = [...gdp.mounts, ...pceItems];
    gdp.charts = [...gdp.charts, ...pceItems];
  } else throw Error("PCE catalog unavailable");
  await Promise.all(
    ["cpi", "jolts", "eci", "study"].map(async (id) => {
      const res = await fetch(`./exhibits/${id}.json`, { cache: "no-cache" });
      if (!res.ok || !res.headers.get("content-type")?.includes("json"))
        throw Error(id + " catalog unavailable");
      const room = layout.rooms.find((r) => r.id === id);
      hang(room, await res.json());
    }),
  );
  for (const room of layout.rooms)
    for (const item of room.charts) {
      item.vintage ??= room.vintage;
      const label = guide[item.id.split("-")[0]];
      if (label && label.lead === item.chartId) {
        item.featured = true;
        item.interpretation = label.note;
      }
      item.published ??= room.published;
      if (item.kind !== "identity" && (!item.imageUrl || !item.csvUrl))
        throw Error("Missing published chart " + item.id);
    }
  return layout;
}
// Map catalog records onto the manifest's physical mounts. Mounts the catalog
// leaves out or sets to null stay as empty frames, which View skips.
function hang(room, { mounts, edition }) {
  room.published = edition.published_at;
  room.vintage = edition.reference_month;
  room.mounts = (room.mounts ?? room.charts).map(({ id }) => {
    const item = mounts[id];
    if (item?.kind === "identity") return { id, ...item };
    if (item == null) return { id, vacant: true };
    if (!item.imageUrl || !item.csvUrl) throw Error("Incomplete mount " + id);
    return { id, ...item };
  });
  const byId = new Map(room.mounts.map((a) => [a.id, a]));
  room.charts = Object.keys(mounts)
    .map((id) => byId.get(id))
    .filter((a) => a && !a.vacant);
}
function identity() {
  const s = profile.identityScale;
  const g = canvas(1024 * s, 720 * s);
  g.scale(s, s);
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
  const h = (w * 720) / 1024;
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
    source = await printSource(chart);
    source.alt = chart.title;
  } else throw Error("Unpublished exhibit " + chart.id);
  chart.source = source;
  const hero = tilt === 0 && chart.kind !== "identity" && chart.featured;
  function drawPrint(source, scale) {
    const c = canvas(1024 * scale, 720 * scale);
    c.scale(scale, scale);
    if (hero) {
      // Wide warm rag-paper archival mat with a subtle inner bevel rule
      c.fillStyle = "#f4efe3";
      c.fillRect(0, 0, 1024, 720);
      const padX = 46,
        padY = 34;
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
      c.fillStyle = "white";
      c.fillRect(0, 0, 1024, 720);
      c.drawImage(
        source,
        (1024 - source.width * s) / 2,
        (720 - source.height * s) / 2,
        source.width * s,
        source.height * s,
      );
    }
    return c;
  }
  const previewSource = source;
  const preview = chart.imageUrl && !chart.full;
  const c = drawPrint(
    source,
    preview ? 0.25 : chart.imageUrl ? profile.chartScale : 1,
  );
  const n = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(tilt, yaw, 0, "YXZ"));
  const rightVec = new T.Vector3(1, 0, 0).applyEuler(
    new T.Euler(tilt, yaw, 0, "YXZ"),
  );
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
    k.box(
      m.glow,
      barPos.x,
      topY - 0.026,
      barPos.z,
      lampW - 0.08,
      0.014,
      0.036,
      yaw,
      0,
    );
    // Crisp museum wall label plaque mounted to the lower-right of the frame
    const pCtx = canvas(512, 280);
    pCtx.fillStyle = "#f7f3e8";
    pCtx.fillRect(0, 0, 512, 280);
    pCtx.strokeStyle = "#cfc5b2";
    pCtx.lineWidth = 4;
    pCtx.strokeRect(2, 2, 508, 276);
    pCtx.fillStyle = "#26211c";
    pCtx.font = '600 28px Georgia, "Times New Roman", serif';
    const lines = [];
    for (const word of chart.title.split(" ")) {
      if (
        !lines.length ||
        pCtx.measureText(lines.at(-1) + " " + word).width > 462
      )
        lines.push(word);
      else lines[lines.length - 1] += " " + word;
    }
    lines.forEach((line, i) => pCtx.fillText(line, 24, 48 + 34 * i, 464));
    pCtx.fillStyle = "#675b48";
    pCtx.font = "500 23px Helvetica";
    pCtx.fillText(
      (chart.collectionTitle || r.title) + " · " + chart.vintage,
      24,
      254,
      464,
    );
    // Narrow bays have no space between neighbouring frames.
    const below = ["eci", "study", "jolts", "gdp"].includes(
      chart.id.split("-")[0],
    );
    const compact = chart.id.startsWith("pce-");
    const plaquePos = pos
      .clone()
      .addScaledVector(
        rightVec,
        below ? 0 : compact ? -w / 2 - 0.39 : w / 2 + 0.52,
      )
      .addScaledVector(n, 0.084);
    k.plane(
      basic(0xffffff, { map: ink(pCtx, renderer), toneMapped: false }),
      plaquePos.x,
      y - h / 2 + (below ? -0.29 : 0.24),
      plaquePos.z,
      compact ? 0.46 : 0.59,
      compact ? 0.25 : 0.32,
      yaw,
      0,
    );
  } else {
    frame(m.bronze, 0, 0.145, 0.09);
    frame(m.oak, 0.05, 0.085, 0.025);
  }
  const face = pos.clone().addScaledVector(n, hero ? 0.082 : 0.069);
  const obj = k.plane(
    basic(0xffffff, {
      map: ink(hero || chart.imageUrl ? c : source.getContext("2d"), renderer),
      toneMapped: false,
      color: 0xeee9de,
    }),
    ...face.toArray(),
    w,
    h,
    yaw,
    tilt,
  );
  obj.material.onBeforeCompile = (shader) => {
    shader.uniforms.museumDusk = dusk;
    shader.fragmentShader =
      "uniform float museumDusk;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n diffuseColor.rgb *= mix(vec3(1.),vec3(.73,.67,.60),museumDusk);",
      );
  };
  if (preview)
    onApproach(
      r.id,
      async () => {
        const source = await original(chart);
        const old = obj.material.map;
        obj.material.map = ink(
          drawPrint(source, profile.chartScale),
          renderer,
        );
        old.dispose();
      },
      () => {
        const old = obj.material.map;
        obj.material.map = ink(drawPrint(previewSource, 0.25), renderer);
        old.dispose();
        chart.full = null;
        chart.source = previewSource;
      },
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
    if (action === "COPY") {
      const blobPromise = fetch(chart.imageUrl).then((res) => {
        if (!res.ok) throw Error("PNG unavailable");
        return res.blob();
      });
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blobPromise }),
      ]);
    } else {
      const res = await fetch(chart.imageUrl);
      if (!res.ok) throw Error("PNG unavailable");
      download(URL.createObjectURL(await res.blob()), "png");
    }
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
