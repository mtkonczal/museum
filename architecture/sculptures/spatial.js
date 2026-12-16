import * as T from "three";
import { mats as m, standard, basic, canvas, ink } from "../../materials";
import { plaque } from "./three-d";

export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((s) => s.replace(/^"|"$/g, "").trim());
  return lines.slice(1).map((line) => {
    const cols = [];
    let cur = "", inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { cols.push(cur); cur = ""; }
      else cur += ch;
    }
    cols.push(cur);
    const obj = {};
    headers.forEach((h, i) => {
      const v = (cols[i] ?? "").replace(/^"|"$/g, "").trim();
      const num = Number(v);
      obj[h] = v !== "" && !Number.isNaN(num) && h !== "date" && h !== "name" && h !== "from" && h !== "to" ? num : v;
    });
    return obj;
  });
}

// ============================================================================
// 6. LAYERED GLASS DEPTH-SLICE SCULPTURE (1-, 3-, and 6-month annualized)
// ============================================================================
export function buildGlassSlices(rowsInput, renderer, opts = {}) {
  const group = new T.Group();
  const keys = opts.keys ?? ["m1", "m3", "m6"];
  const startYear = opts.startYear ?? "2020-01-01";
  const rows = rowsInput.filter(
    (r) =>
      r.date >= startYear &&
      Number.isFinite(r[keys[0]]) &&
      Number.isFinite(r[keys[1]]) &&
      Number.isFinite(r[keys[2]]),
  );
  if (rows.length < 2) return group;

  const scale = opts.scale ?? 1;
  const plinthW = 2.4 * scale;
  const plinthD = 1.08 * scale;
  const plinthH = 0.62;
  const paneW = 2.1 * scale;
  const paneH = 1.26 * scale;
  const paneSpacing = 0.28 * scale;

  // Travertine monolith plinth
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), m.stone);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const layers = [
    { key: keys[2], slot: "m6", label: "6-Month Annualized", color: "#0f5c66", z: -paneSpacing, width: 7 },
    { key: keys[1], slot: "m3", label: "3-Month Annualized", color: "#d55e00", z: 0.0, width: 6 },
    { key: keys[0], slot: "m1", label: "1-Month Annualized", color: "#16191d", z: paneSpacing, width: 4.5 },
  ];

  // Auto-scale Y axis cleanly to data range
  const allVals = rows.flatMap((r) => keys.map((k) => r[k])).filter(Number.isFinite);
  const rawMin = Math.min(0, ...allVals);
  const rawMax = Math.max(4, ...allVals);
  const yMin = Math.floor(rawMin);
  const yMax = Math.ceil(rawMax * 1.08);
  const targetLine = opts.targetLine === undefined ? 2 : opts.targetLine;
  const tickStep = yMax - yMin > 10 ? 3 : 2;
  const ticks = [];
  for (let v = Math.ceil(yMin / tickStep) * tickStep; v <= yMax; v += tickStep) ticks.push(v);

  for (const layer of layers) {
    // Bronze floor channel holding the glass sheet
    const channel = new T.Mesh(new T.BoxGeometry(paneW + 0.06, 0.055, 0.05), m.bronze);
    channel.position.set(0, plinthH + 0.027, layer.z);
    group.add(channel);

    // Draw transparent etched glass texture (pure curves, no monthly columns)
    const ctx = canvas(1600, 960);
    ctx.clearRect(0, 0, 1600, 960);
    ctx.fillStyle = "rgba(232, 242, 244, 0.16)";
    ctx.fillRect(0, 0, 1600, 960);
    ctx.strokeStyle = "rgba(90, 110, 115, 0.55)";
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 1592, 952);

    const padL = 110, padR = 60, padT = 95, padB = 85;
    const pw = 1600 - padL - padR, ph = 960 - padT - padB;
    const toX = (i) => padL + (i / (rows.length - 1)) * pw;
    const toY = (v) => padT + ph - ((Math.min(yMax, Math.max(yMin, v)) - yMin) / (yMax - yMin)) * ph;

    // Horizontal reference grid + optional target line
    for (const tick of ticks) {
      const yy = toY(tick);
      const isTarget = targetLine !== null && tick === targetLine;
      ctx.strokeStyle = isTarget ? "rgba(15,92,102,0.48)" : "rgba(78,92,94,0.2)";
      ctx.lineWidth = isTarget ? 3 : 2;
      ctx.setLineDash(isTarget ? [10, 8] : []);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(1600 - padR, yy);
      ctx.stroke();
      if (layer.slot === "m1") {
        ctx.fillStyle = "#2b3336";
        ctx.font = "500 28px Helvetica, Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(tick + "%", padL - 18, yy + 9);
      }
    }
    ctx.setLineDash([]);

    // Series curve
    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.width;
    ctx.lineJoin = "round";
    ctx.beginPath();
    rows.forEach((r, i) => {
      const x = toX(i), y = toY(r[layer.key]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Stagger direct layer labels along top edge so they never overlap in oblique views
    ctx.fillStyle = layer.color;
    ctx.font = "600 34px Georgia, serif";
    if (layer.slot === "m1") {
      ctx.textAlign = "left";
      ctx.fillText(layer.label, padL, 56);
    } else if (layer.slot === "m3") {
      ctx.textAlign = "center";
      ctx.fillText(layer.label, 800, 56);
    } else {
      ctx.textAlign = "right";
      ctx.fillText(layer.label, 1600 - padR, 56);
    }

    const tex = ink(ctx, renderer);
    const paneMat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const pane = new T.Mesh(new T.PlaneGeometry(paneW, paneH), paneMat);
    pane.position.set(0, plinthH + 0.04 + paneH / 2, layer.z);
    group.add(pane);
  }

  const frontTitle = opts.title ?? "CORE PCE MOMENTUM  ·  LAYERED GLASS";
  const frontSub =
    opts.subtitle ?? "Stand dead-on to align axes  ·  Step sideways to separate 1m, 3m & 6m horizons";
  const frontPlaque = plaque(renderer, frontTitle, frontSub, plinthW - 0.25, 0.2);
  frontPlaque.position.set(0, plinthH / 2, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}

// Freestanding thick-edged Layered Glass Depth-Slice sculpture on a honed-travertine
// monolith plinth with bronze floor channels and real physical glass slab edges.
export async function mountFreestandingGlass(
  chart,
  room,
  k,
  renderer,
  x,
  z,
  yaw,
  opts = {},
) {
  if (!chart?.csvUrl) return;
  const text = await fetch(chart.csvUrl).then((res) => res.text());
  const keys = opts.keys ?? ["m1", "m3", "m6"];
  const startYear = opts.startYear ?? "2020-01-01";
  const rows = parseCsv(text).filter(
    (r) =>
      r.date >= startYear &&
      Number.isFinite(r[keys[0]]) &&
      Number.isFinite(r[keys[1]]) &&
      Number.isFinite(r[keys[2]]),
  );
  if (rows.length < 2) return;

  const scale = opts.scale ?? 1.05;
  const plinthW = 2.48 * scale;
  const plinthD = 1.18 * scale;
  const plinthH = 0.64;
  const paneW = 2.18 * scale;
  const paneH = 1.32 * scale;
  const paneThick = 0.016; // 1.6 cm physical low-iron glass slab thickness
  const paneSpacing = 0.32 * scale;

  const group = new T.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  room.group.add(group);

  // Honed travertine monolith plinth + bronze floor shadow trim
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), m.stone);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const shadowTrim = new T.Mesh(new T.BoxGeometry(plinthW + 0.03, 0.04, plinthD + 0.03), m.bronze);
  shadowTrim.position.y = 0.02;
  group.add(shadowTrim);

  // Polished low-iron glass edge material (catches museum skylight along the 1.6 cm thickness)
  const glassEdgeMat = standard(0x7fb5bd, {
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.18,
    depthWrite: false,
  });

  // Auto-scale Y axis cleanly to data range
  const allVals = rows.flatMap((r) => keys.map((key) => r[key])).filter(Number.isFinite);
  const yMin = Math.floor(Math.min(0, ...allVals));
  const yMax = Math.ceil(Math.max(4, ...allVals) * 1.08);
  const targetLine = opts.targetLine === undefined ? 2 : opts.targetLine;
  const tickStep = yMax - yMin > 10 ? 3 : 2;
  const ticks = [];
  for (let v = Math.ceil(yMin / tickStep) * tickStep; v <= yMax; v += tickStep) ticks.push(v);

  const layers = [
    { key: keys[2], slot: "m6", label: "6-Month Annualized", color: "#0f5c66", zOff: -paneSpacing, width: 7.5 },
    { key: keys[1], slot: "m3", label: "3-Month Annualized", color: "#d55e00", zOff: 0, width: 6.2 },
    { key: keys[0], slot: "m1", label: "1-Month Annualized", color: "#16191d", zOff: paneSpacing, width: 4.5 },
  ];

  for (const layer of layers) {
    // Deep patinated-bronze floor channel gripping each glass slab
    const channel = new T.Mesh(new T.BoxGeometry(paneW + 0.08, 0.065, 0.056), m.bronze);
    channel.position.set(0, plinthH + 0.032, layer.zOff);
    channel.castShadow = true;
    group.add(channel);

    // Physical 1.6 cm thick glass slab (gives unmistakable specular teal-glass edges from oblique views)
    const slab = new T.Mesh(new T.BoxGeometry(paneW, paneH, paneThick), glassEdgeMat);
    slab.position.set(0, plinthH + 0.05 + paneH / 2, layer.zOff);
    group.add(slab);

    // Crisp etched data curves on the glass face (pure lines, no monthly columns)
    const ctx = canvas(1600, 960);
    ctx.clearRect(0, 0, 1600, 960);
    ctx.fillStyle = "rgba(232, 244, 246, 0.14)";
    ctx.fillRect(0, 0, 1600, 960);
    ctx.strokeStyle = "rgba(74, 114, 120, 0.62)";
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 1592, 952);

    const padL = 112, padR = 60, padT = 95, padB = 80;
    const pw = 1600 - padL - padR, ph = 960 - padT - padB;
    const toX = (i) => padL + (i / (rows.length - 1)) * pw;
    const toY = (v) => padT + ph - ((Math.min(yMax, Math.max(yMin, v)) - yMin) / (yMax - yMin)) * ph;

    for (const tick of ticks) {
      const yy = toY(tick);
      const isTarget = targetLine !== null && tick === targetLine;
      ctx.strokeStyle = isTarget ? "rgba(15,92,102,0.52)" : "rgba(78,92,94,0.2)";
      ctx.lineWidth = isTarget ? 3.5 : 2;
      ctx.setLineDash(isTarget ? [12, 8] : []);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(1600 - padR, yy);
      ctx.stroke();
      if (layer.slot === "m1") {
        ctx.fillStyle = "#16191d";
        ctx.font = "600 30px Helvetica, Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(tick + "%", padL - 18, yy + 10);
      }
    }
    ctx.setLineDash([]);

    ctx.strokeStyle = layer.color;
    ctx.lineWidth = layer.width;
    ctx.lineJoin = "round";
    ctx.beginPath();
    rows.forEach((r, i) => {
      const px = toX(i), py = toY(r[layer.key]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Staggered top layer labels so they never overlap from any angle
    ctx.fillStyle = layer.color;
    ctx.font = "600 34px Georgia, serif";
    if (layer.slot === "m1") {
      ctx.textAlign = "left";
      ctx.fillText(layer.label, padL, 56);
    } else if (layer.slot === "m3") {
      ctx.textAlign = "center";
      ctx.fillText(layer.label, 800, 56);
    } else {
      ctx.textAlign = "right";
      ctx.fillText(layer.label, 1600 - padR, 56);
    }

    const faceMat = new T.MeshBasicMaterial({
      map: ink(ctx, renderer),
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const face = new T.Mesh(new T.PlaneGeometry(paneW, paneH), faceMat);
    face.position.set(0, plinthH + 0.05 + paneH / 2, layer.zOff + paneThick / 2 + 0.002);
    group.add(face);
  }

  // Clean front bronze museum plaque on the travertine plinth
  const frontPlaque = plaque(
    renderer,
    opts.title ?? "CORE CPI  ·  1-, 3- AND 6-MONTH ANNUALIZED",
    null,
    plinthW - 0.35,
    0.18,
  );
  frontPlaque.position.set(0, plinthH / 2, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  // Collision box & floor shadow
  const cos = Math.abs(Math.cos(yaw)), sin = Math.abs(Math.sin(yaw));
  k.block(x, z, plinthW * cos + plinthD * sin + 0.16, plinthW * sin + plinthD * cos + 0.16);
  k.shadow(x, z, plinthW * cos + plinthD * sin + 0.1, plinthW * sin + plinthD * cos + 0.1);

  // Invisible raycast target so clicking opens the 2D chart reader and CSV download
  const hit = new T.Mesh(
    new T.PlaneGeometry(paneW, paneH),
    basic(0xffffff, { colorWrite: false, depthWrite: false, side: T.DoubleSide }),
  );
  hit.position.set(x, plinthH + 0.05 + paneH / 2, z);
  hit.rotation.y = yaw;
  hit.userData.chart = chart;
  room.group.add(hit);
  Object.assign(chart, { obj: hit, w: paneW, yaw, tilt: 0, room });
}

// ============================================================================
// 7. MACHINED ERA COLUMNS (REAL study-3: Productivity Growth by Era)
// ============================================================================
export function buildEraColumns(eraRows, renderer) {
  const group = new T.Group();
  const n = eraRows.length;
  const spacing = 0.72;
  const totalW = (n - 1) * spacing + 0.96;
  const colW = 0.48;
  const colD = 0.22; // Slim profile so the columns sit flush inside the alcove

  // Low continuous bronze floor datum (slim depth)
  const datum = new T.Mesh(new T.BoxGeometry(totalW, 0.12, 0.46), m.bronze);
  datum.position.y = 0.06;
  datum.castShadow = datum.receiveShadow = true;
  group.add(datum);

  const maxRate = Math.max(...eraRows.map((r) => r.annual_growth_pct), 3.2);

  // Distinct full-shaft architectural materials & matching face palettes for each era
  const palettes = [
    { color: 0x0f5c66, metal: 0.42, rough: 0.36, bg: "#0f5c66", fg: "#ffffff", sub: "#cbe6e9", matLabel: "Oxidized Teal Copper" },
    { color: 0x6f6860, metal: 0.35, rough: 0.58, bg: "#635c54", fg: "#ffffff", sub: "#dfd9d0", matLabel: "Brushed Pewter Slate" },
    { color: 0x1e4d6b, metal: 0.48, rough: 0.34, bg: "#1e4d6b", fg: "#ffffff", sub: "#cde2f0", matLabel: "Blued Steel" },
    { color: 0x8e7c64, metal: 0.15, rough: 0.72, bg: "#8a7860", fg: "#ffffff", sub: "#efe6d8", matLabel: "Honed Sandstone" },
    { color: 0x4b5c4e, metal: 0.28, rough: 0.52, bg: "#465749", fg: "#ffffff", sub: "#d7e4d9", matLabel: "Verdigris Slate" },
    { color: 0xd55e00, metal: 0.44, rough: 0.34, bg: "#c95800", fg: "#ffffff", sub: "#ffe2c7", matLabel: "Burnished Corten Bronze" },
  ];

  eraRows.forEach((era, i) => {
    const x = -((n - 1) * spacing) / 2 + i * spacing;
    const h = 0.65 + (era.annual_growth_pct / maxRate) * 1.75;
    const isLast = i === n - 1;
    const pal = isLast ? palettes[palettes.length - 1] : palettes[i % (palettes.length - 1)];

    // Full-height distinct-material shaft (slim depth)
    const shaftMat = standard(pal.color, { metalness: pal.metal, roughness: pal.rough });
    const shaft = new T.Mesh(new T.BoxGeometry(colW, h, colD), shaftMat);
    shaft.position.set(x, 0.12 + h / 2, 0);
    shaft.castShadow = shaft.receiveShadow = true;
    group.add(shaft);

    // Subtle brass cap plate on top of each column
    const cap = new T.Mesh(new T.BoxGeometry(colW + 0.02, 0.03, colD + 0.02), m.brass);
    cap.position.set(x, 0.12 + h + 0.015, 0);
    group.add(cap);

    // Large, distance-legible typography printed directly onto the front face of the column
    const shortName = era.name
      .replace(/ Q[1-4]/g, "")
      .replace(" to now", "–Now")
      .replace(" to ", "–");
    const faceW = colW - 0.02;
    const faceH = Math.min(h - 0.08, 1.35);
    const ctx = canvas(512, Math.round((512 * faceH) / faceW));
    const Hc = ctx.canvas.height;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, 512, Hc);

    // Subtle hairline top rule
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(42, 34, 428, 4);

    // Giant rate number for reading from across the room
    ctx.fillStyle = pal.fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 148px Helvetica, Arial, sans-serif";
    ctx.fillText(era.annual_growth_pct.toFixed(1) + "%", 256, Math.min(185, Hc * 0.28), 460);

    // Clear bold era years right below the number
    ctx.fillStyle = pal.sub;
    ctx.font = "600 68px Georgia, serif";
    ctx.fillText(shortName, 256, Math.min(315, Hc * 0.52), 456);

    // Annualized unit sub-label
    if (Hc > 420) {
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.font = "500 32px Helvetica, Arial, sans-serif";
      ctx.fillText("annualized", 256, Math.min(390, Hc * 0.66), 440);
    }

    const faceMesh = new T.Mesh(
      new T.PlaneGeometry(faceW, faceH),
      basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
    );
    faceMesh.position.set(x, 0.12 + h - faceH / 2 - 0.04, colD / 2 + 0.004);
    group.add(faceMesh);
  });

  const titleP = plaque(
    renderer,
    "PRODUCTIVITY GROWTH BY ERA",
    null,
    2.2,
    0.13,
  );
  titleP.rotation.x = -Math.PI / 5;
  titleP.position.set(0, 0.12, 0.28);
  group.add(titleP);

  return group;
}

// ============================================================================
// 8. ECI LIBRARY WALNUT READING TABLE WITH FLUSH VITRINES (REAL eci-4, 5, 6)
// ============================================================================
export function buildLibraryVitrines(eci4, eci5, eci6, renderer) {
  const group = new T.Group();
  const tW = 3.6, tD = 1.45, tH = 0.78;

  // Smoked-walnut tabletop + brass skirt + slab legs
  const top = new T.Mesh(new T.BoxGeometry(tW, 0.075, tD), m.walnut);
  top.position.y = tH - 0.0375;
  top.castShadow = top.receiveShadow = true;
  group.add(top);

  const skirt = new T.Mesh(new T.BoxGeometry(tW - 0.04, 0.02, tD - 0.04), m.brass);
  skirt.position.y = tH - 0.085;
  group.add(skirt);

  for (const lx of [-1.25, 1.25]) {
    const leg = new T.Mesh(new T.BoxGeometry(0.18, tH - 0.08, tD - 0.32), m.walnut);
    leg.position.set(lx, (tH - 0.08) / 2, 0);
    leg.castShadow = leg.receiveShadow = true;
    group.add(leg);
  }

  // Helper to render crisp tabletop chart graphic
  function drawMiniChart(rows, s1Key, s2Key, s1Color, s2Color, title, sub, bg, fg) {
    const ctx = canvas(1024, 620);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 620);
    ctx.strokeStyle = "#c49a53";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 1016, 612);

    ctx.fillStyle = fg;
    ctx.font = "600 34px Georgia, serif";
    ctx.fillText(title, 44, 62);
    ctx.fillStyle = bg === "#faf6ee" ? "#5a5248" : "#c8b392";
    ctx.font = "500 24px Helvetica, Arial, sans-serif";
    ctx.fillText(sub, 44, 98);

    const padL = 70, padR = 44, padT = 135, padB = 64;
    const pw = 1024 - padL - padR, ph = 620 - padT - padB;
    const allVals = rows.flatMap((r) => [r[s1Key], r[s2Key]]).filter(Number.isFinite);
    const yMin = Math.min(0, ...allVals), yMax = Math.max(...allVals) * 1.08;
    const toX = (i) => padL + (i / (rows.length - 1)) * pw;
    const toY = (v) => padT + ph - ((v - yMin) / (yMax - yMin)) * ph;

    ctx.strokeStyle = bg === "#faf6ee" ? "#d5cec2" : "rgba(200,179,146,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, toY(0));
    ctx.lineTo(1024 - padR, toY(0));
    ctx.stroke();

    for (const [key, col] of [[s1Key, s1Color], [s2Key, s2Color]]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      let started = false;
      rows.forEach((r, i) => {
        if (!Number.isFinite(r[key])) return;
        const x = toX(i), y = toY(r[key]);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    return ink(ctx, renderer);
  }

  // Left Vitrine: Open archival ledger (Wages vs CPI YoY, eci-5)
  const leftTex = drawMiniChart(
    eci5,
    "wages",
    "cpi",
    "#0f5c66",
    "#d55e00",
    "Private Wages vs. Headline CPI (12-Month)",
    "Teal: ECI Private Wages  ·  Amber: CPI  (eci-5)",
    "#faf6ee",
    "#1c1916",
  );
  const leftMesh = new T.Mesh(
    new T.PlaneGeometry(1.42, 0.88),
    basic(0xffffff, { map: leftTex, toneMapped: false }),
  );
  leftMesh.rotation.x = -Math.PI / 2;
  leftMesh.position.set(-0.88, tH + 0.004, 0);
  group.add(leftMesh);

  // Right Vitrine: Gilt-inlay dark walnut under glass (Union vs Nonunion, eci-6)
  const rightTex = drawMiniChart(
    eci6,
    "Union",
    "Nonunion",
    "#e0a81e",
    "#6cc2cc",
    "Union vs. Nonunion Wage Growth (12-Month)",
    "Gilt Brass: Union  ·  Oxidized Teal: Nonunion  (eci-6)",
    "#362115",
    "#f5ead7",
  );
  const rightMesh = new T.Mesh(
    new T.PlaneGeometry(1.42, 0.88),
    basic(0xffffff, { map: rightTex, toneMapped: false }),
  );
  rightMesh.rotation.x = -Math.PI / 2;
  rightMesh.position.set(0.88, tH + 0.004, 0);
  group.add(rightMesh);

  // Center warm brass library reading lamp
  const lampBase = new T.Mesh(new T.CylinderGeometry(0.08, 0.1, 0.04, 16), m.brass);
  lampBase.position.set(0, tH + 0.02, 0);
  group.add(lampBase);
  const stem = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.42, 10), m.brass);
  stem.position.set(0, tH + 0.23, 0);
  group.add(stem);
  const shade = new T.Mesh(new T.ConeGeometry(0.16, 0.14, 20), m.bronze);
  shade.position.set(0, tH + 0.44, 0);
  group.add(shade);

  return group;
}

// ============================================================================
// 9. FLOOR-INLAID BRASS & STONE FLOW DIAGRAM (Gross Labor Force Flows)
// ============================================================================
export function buildFloorFlows(renderer, diameter = 4.4) {
  const group = new T.Group();
  const ctx = canvas(1600, 1600);
  ctx.clearRect(0, 0, 1600, 1600);

  // Outer subtle brass ring
  ctx.strokeStyle = "#b8904a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(800, 800, 740, 0, Math.PI * 2);
  ctx.stroke();

  // Three nodes: Employed (top), Unemployed (bottom-left), Not in Labor Force (bottom-right)
  const nodes = [
    { x: 800, y: 390, r: 215, title: "EMPLOYED", sub: "~162M workers" },
    { x: 430, y: 1120, r: 165, title: "UNEMPLOYED", sub: "~7M seeking" },
    { x: 1170, y: 1120, r: 205, title: "NOT IN", sub: "LABOR FORCE (~100M)" },
  ];

  // Sweeping proportional brass & dark-slate flow arcs between nodes
  const drawArc = (a, b, bend, width, color) => {
    const mx = (a.x + b.x) / 2 + bend.x;
    const my = (a.y + b.y) / 2 + bend.y;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx, my, b.x, b.y);
    ctx.stroke();
  };

  // E <-> NLF (largest monthly churn: ~4–5M each way)
  drawArc(nodes[0], nodes[2], { x: 145, y: -55 }, 44, "#b8904a");
  drawArc(nodes[2], nodes[0], { x: -45, y: 55 }, 38, "#3a434a");
  // E <-> U (~1.5–2M each way)
  drawArc(nodes[0], nodes[1], { x: -135, y: -55 }, 28, "#b8904a");
  drawArc(nodes[1], nodes[0], { x: 45, y: 55 }, 26, "#0f5c66");
  // U <-> NLF (~1.5–2M each way)
  drawArc(nodes[1], nodes[2], { x: 0, y: 130 }, 24, "#b8904a");
  drawArc(nodes[2], nodes[1], { x: 0, y: -55 }, 22, "#3a434a");

  // Draw medallions on top of arcs
  for (const nd of nodes) {
    ctx.fillStyle = "#2b3136";
    ctx.beginPath();
    ctx.arc(nd.x, nd.y, nd.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c49a53";
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.fillStyle = "#f4e8d1";
    ctx.textAlign = "center";
    ctx.font = "600 44px Georgia, serif";
    ctx.fillText(nd.title, nd.x, nd.y - 12);
    ctx.fillStyle = "#c9b38c";
    ctx.font = "500 28px Helvetica, Arial, sans-serif";
    ctx.fillText(nd.sub, nd.x, nd.y + 38);
  }

  ctx.fillStyle = "#3a2e22";
  ctx.textAlign = "center";
  ctx.font = "600 44px Georgia, serif";
  ctx.fillText("GROSS LABOR FORCE FLOWS", 800, 128);

  const mesh = new T.Mesh(
    new T.PlaneGeometry(diameter, diameter),
    new T.MeshBasicMaterial({
      map: ink(ctx, renderer),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.008;
  group.add(mesh);

  return group;
}

// ============================================================================
// 10. SUSPENDED FOUR-MATERIAL GDP BALANCE (REAL gdp-2: 4-Quarter YoY Contribution)
// ============================================================================
export function buildGdpBalance(gdpRows, renderer, ceilingY = 7.4, opts = {}) {
  const group = new T.Group();
  // Compute 4-quarter (year-over-year) contribution as the 4-quarter average of
  // annualized quarterly contributions (reconciles within ~0.02 pp to published YoY GDP).
  const last4 = gdpRows.slice(-4);
  const startDate = last4[0].date.slice(0, 7);
  const endDate = last4.at(-1).date.slice(0, 7);
  const yoy = {};
  for (const k of ["Consumption", "Investment", "Government", "Net exports"]) {
    yoy[k] = last4.reduce((s, r) => s + (Number(r[k]) || 0), 0) / last4.length;
  }
  const totalYoy = yoy.Consumption + yoy.Investment + yoy.Government + yoy["Net exports"];

  const datumY = opts.datumY ?? 2.55;
  const beamW = opts.beamW ?? 3.2;
  const scaleY = opts.scaleY ?? 0.68;
  const slabW = opts.slabW ?? 0.54;
  const slabD = opts.slabD ?? 0.22;
  const showCurb = opts.showCurb ?? true;

  // Horizontal brushed-bronze zero-datum beam + brass hairline
  const beam = new T.Mesh(new T.BoxGeometry(beamW, 0.095, slabD * 0.9), m.bronze);
  beam.position.y = datumY;
  beam.castShadow = true;
  group.add(beam);

  const zeroLine = new T.Mesh(new T.BoxGeometry(beamW + 0.08, 0.018, slabD * 0.96), m.brass);
  zeroLine.position.y = datumY;
  group.add(zeroLine);

  // Subtle horizontal +1 pp, +2 pp, -1 pp brass hairline scale wires behind the slabs
  for (const pp of [-1, 1, 2]) {
    const wire = new T.Mesh(new T.BoxGeometry(beamW - 0.1, 0.008, 0.008), m.brass);
    wire.position.set(0, datumY + pp * scaleY, -slabD * 0.65);
    group.add(wire);
  }

  const spread = beamW * 0.35;
  const items = [
    // Consumption in deep sky-steel marble (#2f7eb2) for strong contrast against concrete & travertine
    { key: "Consumption", label: "C · Consumption", x: -spread, mat: standard(0x2f7eb2, { roughness: 0.34, metalness: 0.22 }), bg: "#1c5478" },
    { key: "Investment", label: "I · Investment", x: -spread / 3, mat: standard(0x0f5c66, { roughness: 0.3, metalness: 0.18 }), bg: "#0a4148" },
    { key: "Government", label: "G · Government", x: spread / 3, mat: standard(0xb5662b, { roughness: 0.34, metalness: 0.58 }), bg: "#7a4118" },
    { key: "Net exports", label: "X − M · Net Exports", x: spread, mat: standard(0x323940, { roughness: 0.52, metalness: 0.22 }), bg: "#21262b" },
  ];

  for (const it of items) {
    const val = yoy[it.key] ?? 0;
    const h = Math.max(0.18, Math.abs(val) * scaleY);
    const dir = val >= 0 ? 1 : -1;

    // Suspension cable up to ceiling coffer
    const cableLen = ceilingY - datumY;
    const cable = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, cableLen, 6), m.bronze);
    cable.position.set(it.x, datumY + cableLen / 2, 0);
    group.add(cable);

    // Suspended natural-material slab (above datum if positive, hanging below if negative)
    const slab = new T.Mesh(new T.BoxGeometry(slabW, h, slabD), it.mat);
    slab.position.set(it.x, datumY + dir * (0.05 + h / 2), 0);
    slab.castShadow = slab.receiveShadow = true;
    group.add(slab);

    // Distance-legible value & component tags mounted on BOTH front and back faces for 360° atrium viewing
    const sign = val > 0 ? "+" : val < 0 ? "−" : "";
    const tagH = Math.min(h - 0.02, slabW * 0.42);
    for (const faceDir of [1, -1]) {
      const tag = plaque(renderer, `${sign}${Math.abs(val).toFixed(2)} pp`, it.label, slabW - 0.02, tagH, it.bg);
      tag.position.set(it.x, datumY + dir * (0.05 + h / 2), faceDir * (slabD / 2 + 0.006));
      if (faceDir < 0) tag.rotation.y = Math.PI;
      group.add(tag);
    }
  }

  if (showCurb) {
    // Studio ground-level travertine & bronze title curb
    const curb = new T.Mesh(new T.BoxGeometry(2.9, 0.14, 0.6), m.stone);
    curb.position.set(0, 0.07, 0.35);
    curb.castShadow = curb.receiveShadow = true;
    group.add(curb);

    const floorP = plaque(
      renderer,
      `4-QUARTER REAL GDP CONTRIBUTIONS  ·  +${totalYoy.toFixed(2)} pp`,
      `Year-over-year (${startDate} – ${endDate}) · Steel Marble (C) · Green Marble (I) · Bronze (G) · Slate (X−M)`,
      2.75,
      0.24,
    );
    floorP.rotation.x = -Math.PI / 5;
    floorP.position.set(0, 0.18, 0.45);
    group.add(floorP);
  } else {
    // Atrium beam-mounted title plate (leaves ground floor 100% open to walk under!)
    for (const faceDir of [1, -1]) {
      const beamP = plaque(
        renderer,
        `4-QUARTER REAL GDP CONTRIBUTIONS  ·  +${totalYoy.toFixed(2)} pp  (${startDate} – ${endDate})`,
        null,
        beamW * 0.78,
        0.16,
        "#211b15",
      );
      beamP.position.set(0, datumY - 0.14, faceDir * (slabD * 0.48 + 0.008));
      if (faceDir < 0) beamP.rotation.y = Math.PI;
      group.add(beamP);
    }
  }

  return group;
}
