import * as T from "three";
import { mats as m, standard, basic, canvas, ink } from "../../materials";

// Helper: crisp canvas plaque mesh (bronze/travertine/dark backing with sharp typography)
export function plaque(renderer, text, sub, w, h, bg = "#261e17", fg = "#f3e6cf", subFg = "#c9b38c") {
  const ctx = canvas(1024, Math.round((1024 * h) / w));
  const H = ctx.canvas.height;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, H);
  ctx.strokeStyle = "#b59257";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1016, H - 8);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(H * (sub ? 0.34 : 0.48))}px Georgia, serif`;
  ctx.fillText(text, 512, sub ? H * 0.38 : H * 0.52, 960);
  if (sub) {
    ctx.fillStyle = subFg;
    ctx.font = `500 ${Math.round(H * 0.22)}px Helvetica, Arial, sans-serif`;
    ctx.fillText(sub, 512, H * 0.74, 960);
  }
  const mat = basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false });
  return new T.Mesh(new T.PlaneGeometry(w, h), mat);
}

// Helper: extruded polygon rib along Z (or X)
function ribGeometry(pts2d, thickness) {
  const shape = new T.Shape();
  shape.moveTo(pts2d[0][0], pts2d[0][1]);
  for (let i = 1; i < pts2d.length; i++) shape.lineTo(pts2d[i][0], pts2d[i][1]);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

// ============================================================================
// 1. US TREASURY YIELD CURVE — MASSIVE OUTDOOR HARD-METAL SCULPTURE (1962–2026)
// ============================================================================
export function buildYieldCurve(ycData, renderer) {
  const group = new T.Group();
  const slices = ycData.slices;
  // 130 monumental heavy steel plates (semi-annual, 1962–2026)
  const sampled = slices.filter((_, i) => i % 2 === 0 || i === slices.length - 1);
  const n = sampled.length;
  const nMat = ycData.maturities.length;

  // Outdoor monumental Serra-scale proportions: 8.2m long x 3.2m deep x 2.75m tall peak!
  const padW = 9.0;
  const padD = 3.8;
  const padH = 0.24;
  const plotW = 8.0;
  const plotD = 2.65;
  const maxH = 2.75;
  const maxYield = 17.5;

  // Low outdoor weathered-granite terrace pad
  const granite = standard(0x7c7974, { roughness: 0.85, metalness: 0.08 });
  const pad = new T.Mesh(new T.BoxGeometry(padW, padH, padD), granite);
  pad.position.y = padH / 2;
  pad.castShadow = pad.receiveShadow = true;
  group.add(pad);

  // Heavy dark steel anchor rails running the full 8m length
  const gunmetal = standard(0x31363b, { metalness: 0.84, roughness: 0.34 });
  const brushedSteel = standard(0x525a61, { metalness: 0.86, roughness: 0.28 });
  const cortenInverted = standard(0xb84a14, { metalness: 0.58, roughness: 0.46 }); // Unmistakable oxidized Corten/copper-amber when inverted!

  for (const rz of [-plotD / 2 + 0.18, plotD / 2 - 0.18]) {
    const rail = new T.Mesh(new T.BoxGeometry(plotW + 0.2, 0.09, 0.14), gunmetal);
    rail.position.set(0, padH + 0.045, rz);
    group.add(rail);
  }

  const ribStep = plotW / n;
  const ribThick = ribStep * 0.68;

  for (let i = 0; i < n; i++) {
    const s = sampled[i];
    const x = -plotW / 2 + (i + 0.5) * ribStep;
    const pts = [[-plotD / 2, 0]];
    for (let j = 0; j < nMat; j++) {
      const zLocal = -plotD / 2 + (j / (nMat - 1)) * plotD;
      const yVal = Math.max(0.06, (s.yields[j] / maxYield) * maxH);
      pts.push([zLocal, yVal]);
    }
    pts.push([plotD / 2, 0]);

    const geo = ribGeometry(pts, ribThick);
    geo.rotateY(-Math.PI / 2);
    const mat = s.inverted ? cortenInverted : i % 2 === 0 ? gunmetal : brushedSteel;
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, padH + 0.04, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Subtle 1.75m architectural human-scale reference silhouette standing near the front-left corner
  const scaleMat = standard(0x8b95a0, { roughness: 0.8 });
  const person = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(0.14, 0.17, 1.38, 12), scaleMat);
  body.position.y = 0.69;
  const head = new T.Mesh(new T.SphereGeometry(0.12, 12, 12), scaleMat);
  head.position.y = 1.56;
  person.add(body, head);
  person.position.set(-plotW / 2 - 0.55, padH, plotD / 2 - 0.1);
  group.add(person);

  // Monumental outdoor bronze plaques mounted low on the granite curb
  const frontPlaque = plaque(
    renderer,
    "US TREASURY YIELD CURVE  ·  1962 – 2026  (OUTDOOR MONUMENTAL SCALE)",
    "Dark Steel: Normal Curve  ·  Burnished Corten Amber: Inverted (3M > 10Y)  ·  8.0m × 2.8m · 1.75m visitor shown at left",
    4.6,
    0.3,
    "#1e2124",
    "#f2ece1",
    "#d89b66",
  );
  frontPlaque.rotation.x = -Math.PI / 5;
  frontPlaque.position.set(0, padH + 0.08, padD / 2 - 0.05);
  group.add(frontPlaque);

  return group;
}

// ============================================================================
// 2. 3D EXPECTATIONS-AUGMENTED PHILLIPS CURVE (1978–2026, FRED UNRATE/CPILFESL/MICH)
// ============================================================================
export function buildPhillipsCurve(pData, renderer) {
  const group = new T.Group();
  const pts = pData.points; // {date, u, pi, exp}

  const plinthW = 2.45;
  const plinthD = 2.45;
  const plinthH = 0.52;
  const boxSize = 1.85;

  // Honed travertine monolith plinth
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), m.stone);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const trim = new T.Mesh(new T.BoxGeometry(plinthW + 0.03, 0.04, plinthD + 0.03), m.bronze);
  trim.position.y = 0.02;
  group.add(trim);

  // Brushed brass orthogonal coordinate frame (cube edges)
  const rRod = 0.016;
  const y0 = plinthH + 0.02;
  const y1 = y0 + boxSize;
  const h = boxSize / 2;
  const edges = [
    [[-h, y0, -h], [h, y0, -h]], [[h, y0, -h], [h, y0, h]], [[h, y0, h], [-h, y0, h]], [[-h, y0, h], [-h, y0, -h]],
    [[-h, y1, -h], [h, y1, -h]], [[h, y1, -h], [h, y1, h]], [[h, y1, h], [-h, y1, h]], [[-h, y1, h], [-h, y1, -h]],
    [[-h, y0, -h], [-h, y1, -h]], [[h, y0, -h], [h, y1, -h]], [[h, y0, h], [h, y1, h]], [[-h, y0, h], [-h, y1, h]],
  ];
  for (const [a, b] of edges) {
    const va = new T.Vector3(...a), vb = new T.Vector3(...b);
    const len = va.distanceTo(vb);
    const cyl = new T.Mesh(new T.CylinderGeometry(rRod, rRod, len, 10), m.brass);
    cyl.position.copy(va).add(vb).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    cyl.castShadow = true;
    group.add(cyl);
  }

  // Map (u, pi, exp) -> 3D coordinates inside cube
  // X: Unemployment Rate [3% .. 14.8%]
  // Y: Core CPI YoY [0.5% .. 13.8%]
  // Z: MICH 1-yr Expectations [1.5% .. 10.5%] (front = low exp, back = high exp)
  const mapPt = (p) => {
    const x = -h + 0.1 + ((Math.min(14.5, Math.max(3, p.u)) - 3) / 11.5) * (boxSize - 0.2);
    const y = y0 + 0.08 + ((Math.min(13.8, Math.max(0.5, p.pi)) - 0.5) / 13.3) * (boxSize - 0.16);
    const z = h - 0.1 - ((Math.min(10.5, Math.max(1.5, p.exp)) - 1.5) / 9.0) * (boxSize - 0.2);
    return new T.Vector3(x, y, z);
  };

  // Smooth with 3-month rolling average for sculptural elegance while preserving exact peaks
  const smooth = pts.map((p, i) => {
    const slice = pts.slice(Math.max(0, i - 1), Math.min(pts.length, i + 2));
    const avg = (k) => slice.reduce((s, v) => s + v[k], 0) / slice.length;
    return { date: p.date, u: avg("u"), pi: avg("pi"), exp: avg("exp") };
  });

  // Build 3 era ribbons so colors encode economic regimes cleanly
  const eras = [
    { name: "1978–1989", filter: (d) => d < "1990-01-01", color: 0x6b442a, metal: 0.72, rough: 0.34 }, // Patinated bronze (Volcker/stagflation)
    { name: "1990–2019", filter: (d) => d >= "1989-10-01" && d < "2020-01-01", color: 0xc49a53, metal: 0.78, rough: 0.28 }, // Anchored brass
    { name: "2020–2026", filter: (d) => d >= "2019-10-01", color: 0x0f5c66, metal: 0.45, rough: 0.38 }, // Oxidized teal copper (post-COVID)
  ];

  for (const era of eras) {
    const ep = smooth.filter((p) => era.filter(p.date)).map(mapPt);
    if (ep.length < 3) continue;
    const curve = new T.CatmullRomCurve3(ep);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, ep.length * 2, 0.022, 10, false),
      standard(era.color, { metalness: era.metal, roughness: era.rough }),
    );
    tube.castShadow = true;
    group.add(tube);
  }

  // Vertical brass drop-wires for milestone dates down to travertine deck
  const milestones = ["1980-06-01", "1990-06-01", "2009-10-01", "2019-10-01", "2022-09-01"];
  for (const mDate of milestones) {
    const found = smooth.find((p) => p.date === mDate);
    if (!found) continue;
    const v = mapPt(found);
    const wireLen = v.y - y0;
    const wire = new T.Mesh(new T.CylinderGeometry(0.004, 0.004, wireLen, 6), m.brass);
    wire.position.set(v.x, y0 + wireLen / 2, v.z);
    group.add(wire);

    const dot = new T.Mesh(new T.SphereGeometry(0.032, 12, 12), m.brass);
    dot.position.copy(v);
    group.add(dot);

    const yrPlaque = plaque(renderer, mDate.slice(0, 4), null, 0.22, 0.09, "#2a221b", "#f3e6cf");
    yrPlaque.rotation.x = -Math.PI / 2;
    yrPlaque.position.set(v.x, y0 + 0.006, v.z + 0.06);
    group.add(yrPlaque);
  }

  // Axis plaques
  const xPlaque = plaque(renderer, "UNEMPLOYMENT RATE (UNRATE)", "3% → 14.5%", 1.1, 0.16);
  xPlaque.position.set(0, plinthH - 0.18, plinthD / 2 + 0.005);
  group.add(xPlaque);

  const zPlaque = plaque(renderer, "INFLATION EXPECTATIONS (MICH)", "1-Yr Ahead: 1.5% → 10.5%", 1.15, 0.16);
  zPlaque.rotation.y = Math.PI / 2;
  zPlaque.position.set(plinthW / 2 + 0.005, plinthH - 0.18, 0);
  group.add(zPlaque);

  const titlePlaque = plaque(
    renderer,
    "3D PHILLIPS CURVE  ·  1978 – 2026",
    "Bronze: 1978–89  ·  Brass: 1990–2019  ·  Teal: 2020–26",
    1.8,
    0.2,
  );
  titlePlaque.position.set(0, plinthH - 0.38, plinthD / 2 + 0.005);
  group.add(titlePlaque);

  return group;
}

// ============================================================================
// 3. 3D BEVERIDGE–WAGE SURFACE (2002–2026, UPGRADED SKYLINE + RIBBON FORMAT)
// ============================================================================
export function buildBeveridgeWage(bevData, eciRows, renderer) {
  const group = new T.Group();
  const plinthW = 2.6;
  const plinthD = 2.6;
  const plinthH = 0.46;
  const gridS = 2.05;

  // Matte charcoal-basalt plinth with warm brass bevel
  const basalt = standard(0x202428, { roughness: 0.8, metalness: 0.08 });
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), basalt);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const collar = new T.Mesh(new T.BoxGeometry(plinthW + 0.03, 0.028, plinthD + 0.03), m.brass);
  collar.position.y = 0.014;
  group.add(collar);

  // Inlaid brass coordinate grid on basalt surface
  const y0 = plinthH + 0.008;
  for (let i = 0; i <= 8; i++) {
    const t = -gridS / 2 + (i / 8) * gridS;
    const gx = new T.Mesh(new T.BoxGeometry(gridS, 0.004, 0.006), m.brass);
    gx.position.set(0, y0, t);
    group.add(gx);
    const gz = new T.Mesh(new T.BoxGeometry(0.006, 0.004, gridS), m.brass);
    gz.position.set(t, y0, 0);
    group.add(gz);
  }

  // Delicate back-corner vertical scale posts (2%, 3%, 4%, 5% wage growth)
  const scaleH = 1.4;
  const post = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, scaleH, 8), m.brass);
  post.position.set(-gridS / 2, plinthH + scaleH / 2, -gridS / 2);
  group.add(post);

  const wageByQ = new Map();
  for (const r of eciRows) {
    if (r.date && Number.isFinite(r.wages)) wageByQ.set(r.date.slice(0, 7), r.wages);
  }
  const nearestWage = (date) => {
    const ym = date.slice(0, 7);
    if (wageByQ.has(ym)) return wageByQ.get(ym);
    const y = Number(date.slice(0, 4)), mo = Number(date.slice(5, 7));
    const qMo = mo <= 3 ? "03" : mo <= 6 ? "06" : mo <= 9 ? "09" : "12";
    return wageByQ.get(`${y}-${qMo}`) ?? wageByQ.get(`${y - 1}-12`) ?? null;
  };

  // Sample quarterly so machined square columns feel crisp and architectural rather than crowded needles
  const pts = bevData.points
    .filter((p) => p.u != null && p.o != null && p.date >= "2002-01-01" && ["03", "06", "09", "12"].includes(p.date.slice(5, 7)))
    .map((p) => ({ ...p, w: nearestWage(p.date) }))
    .filter((p) => p.w != null);

  const colGeo = new T.BoxGeometry(0.042, 1, 0.042);
  const brassCols = [];
  const tealCols = [];
  const topLinePts = [];

  for (const p of pts) {
    const x = -gridS / 2 + ((Math.min(14.5, Math.max(3, p.u)) - 3) / 11.5) * gridS;
    const z = gridS / 2 - ((Math.min(7.5, Math.max(1.5, p.o)) - 1.5) / 6.0) * gridS;
    const h = 0.08 + Math.max(0, (p.w - 1.0) / 4.5) * 1.25;
    topLinePts.push(new T.Vector3(x, plinthH + h, z));
    if (p.date >= "2021-01-01") tealCols.push({ x, z, h });
    else brassCols.push({ x, z, h });
  }

  const addInstanced = (items, mat) => {
    if (!items.length) return;
    const inst = new T.InstancedMesh(colGeo, mat, items.length);
    const dummy = new T.Object3D();
    items.forEach((it, idx) => {
      dummy.position.set(it.x, plinthH + it.h / 2, it.z);
      dummy.scale.set(1, it.h, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = inst.receiveShadow = true;
    group.add(inst);
  };

  addInstanced(brassCols, standard(0xb59150, { metalness: 0.72, roughness: 0.32 }));
  addInstanced(tealCols, standard(0x0f5c66, { metalness: 0.46, roughness: 0.32 }));

  // Continuous brushed-brass trajectory ribbon linking the column tops so chronological path reads clearly
  if (topLinePts.length > 3) {
    const curve = new T.CatmullRomCurve3(topLinePts);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, topLinePts.length * 3, 0.013, 8, false),
      standard(0xe5c37b, { metalness: 0.82, roughness: 0.22 }),
    );
    tube.castShadow = true;
    group.add(tube);
  }

  const frontPlaque = plaque(
    renderer,
    "BEVERIDGE – WAGE SKYLINE  ·  2002 – 2026",
    "Floor: Unemployment (X) × Openings (Z)  ·  Square Columns + Ribbon: ECI Wage Growth (Teal = 2021–26)",
    2.35,
    0.22,
  );
  frontPlaque.position.set(0, plinthH / 2, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}

// ============================================================================
// 3B. PHILLIPS CURVE AS BASALT SKYLINE (UNRATE × MICH FLOOR, CORE CPI HEIGHT)
// ============================================================================
export function buildPhillipsSkyline(pData, renderer) {
  const group = new T.Group();
  const plinthW = 2.6;
  const plinthD = 2.6;
  const plinthH = 0.46;
  const gridS = 2.05;

  const basalt = standard(0x202428, { roughness: 0.8, metalness: 0.08 });
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), basalt);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const collar = new T.Mesh(new T.BoxGeometry(plinthW + 0.03, 0.028, plinthD + 0.03), m.brass);
  collar.position.y = 0.014;
  group.add(collar);

  const y0 = plinthH + 0.008;
  for (let i = 0; i <= 8; i++) {
    const t = -gridS / 2 + (i / 8) * gridS;
    const gx = new T.Mesh(new T.BoxGeometry(gridS, 0.004, 0.006), m.brass);
    gx.position.set(0, y0, t);
    group.add(gx);
    const gz = new T.Mesh(new T.BoxGeometry(0.006, 0.004, gridS), m.brass);
    gz.position.set(t, y0, 0);
    group.add(gz);
  }

  // Sample quarterly (1978–2026, ~195 columns) for clean architectural skyline density
  const pts = pData.points.filter((p) => ["01", "04", "07", "10"].includes(p.date.slice(5, 7)));
  const colGeo = new T.BoxGeometry(0.038, 1, 0.038);
  const buckets = {
    early: { items: [], mat: standard(0x9e4b1c, { metalness: 0.52, roughness: 0.36 }) }, // 1978–89 burnt bronze
    mid: { items: [], mat: standard(0xc49a53, { metalness: 0.72, roughness: 0.3 }) },    // 1990–2019 brass
    late: { items: [], mat: standard(0x0f5c66, { metalness: 0.46, roughness: 0.32 }) },  // 2020–26 deep teal
  };
  const topPts = [];

  for (const p of pts) {
    const x = -gridS / 2 + ((Math.min(14.5, Math.max(3, p.u)) - 3) / 11.5) * gridS;
    // Z: MICH 1-yr Expectations [1.5% .. 10.5%] (low at front +Z, high at back -Z)
    const z = gridS / 2 - ((Math.min(10.5, Math.max(1.5, p.exp)) - 1.5) / 9.0) * gridS;
    // Height: Realized Core CPI YoY [0.5% .. 13.8%]
    const h = 0.08 + ((Math.min(13.8, Math.max(0.5, p.pi)) - 0.5) / 13.3) * 1.45;
    topPts.push(new T.Vector3(x, plinthH + h, z));
    if (p.date < "1990-01-01") buckets.early.items.push({ x, z, h });
    else if (p.date < "2020-01-01") buckets.mid.items.push({ x, z, h });
    else buckets.late.items.push({ x, z, h });
  }

  for (const b of Object.values(buckets)) {
    if (!b.items.length) continue;
    const inst = new T.InstancedMesh(colGeo, b.mat, b.items.length);
    const dummy = new T.Object3D();
    b.items.forEach((it, idx) => {
      dummy.position.set(it.x, plinthH + it.h / 2, it.z);
      dummy.scale.set(1, it.h, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = inst.receiveShadow = true;
    group.add(inst);
  }

  if (topPts.length > 3) {
    const curve = new T.CatmullRomCurve3(topPts);
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, topPts.length * 2, 0.012, 8, false),
      standard(0xead094, { metalness: 0.8, roughness: 0.24 }),
    );
    group.add(tube);
  }

  const frontPlaque = plaque(
    renderer,
    "PHILLIPS CURVE SKYLINE  ·  UNRATE × MICH → CORE CPI",
    "Floor: Unemployment (X) × MICH Expectations (Z)  ·  Height: Core CPI  ·  Amber 78–89 · Brass 90–19 · Teal 20–26",
    2.45,
    0.22,
  );
  frontPlaque.position.set(0, plinthH / 2, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}

// ============================================================================
// 3C. PHILLIPS CURVE 4-PANE GLASS REGIME STACK (ITERATING ON GLASS SLICES!)
// ============================================================================
export function buildPhillipsGlassStack(pData, renderer) {
  const group = new T.Group();
  const plinthW = 2.55;
  const plinthD = 1.25;
  const plinthH = 0.62;
  const paneW = 2.2;
  const paneH = 1.35;

  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), m.stone);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const regimes = [
    { label: "1978–89", filter: (d) => d < "1990-01-01", color: "#9e4400", z: -0.39, align: "left", tx: 90, ty: 48 },
    { label: "1990–07", filter: (d) => d >= "1990-01-01" && d < "2008-01-01", color: "#8a6d28", z: -0.13, align: "center", tx: 590, ty: 88 },
    { label: "2008–19", filter: (d) => d >= "2008-01-01" && d < "2020-01-01", color: "#2f7eb2", z: 0.13, align: "center", tx: 1050, ty: 48 },
    { label: "2020–26", filter: (d) => d >= "2020-01-01", color: "#0f5c66", z: 0.39, align: "right", tx: 1545, ty: 88 },
  ];

  const uMin = 3, uMax = 14.5, piMin = 0, piMax = 14;

  for (const reg of regimes) {
    const channel = new T.Mesh(new T.BoxGeometry(paneW + 0.06, 0.055, 0.048), m.bronze);
    channel.position.set(0, plinthH + 0.027, reg.z);
    group.add(channel);

    const pts = pData.points.filter((p) => reg.filter(p.date));
    const avgMich = pts.reduce((s, p) => s + p.exp, 0) / Math.max(1, pts.length);

    const ctx = canvas(1600, 980);
    ctx.clearRect(0, 0, 1600, 980);
    ctx.fillStyle = "rgba(232, 242, 244, 0.15)";
    ctx.fillRect(0, 0, 1600, 980);
    ctx.strokeStyle = "rgba(90, 110, 115, 0.55)";
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 1592, 972);

    const padL = 110, padR = 60, padT = 110, padB = 90;
    const pw = 1600 - padL - padR, ph = 980 - padT - padB;
    const toX = (u) => padL + ((Math.min(uMax, Math.max(uMin, u)) - uMin) / (uMax - uMin)) * pw;
    const toY = (pi) => padT + ph - ((Math.min(piMax, Math.max(piMin, pi)) - piMin) / (piMax - piMin)) * ph;

    // Subtle shared gridlines
    for (const tick of [2, 6, 10]) {
      const yy = toY(tick);
      ctx.strokeStyle = tick === 2 ? "rgba(15,92,102,0.4)" : "rgba(78,92,94,0.18)";
      ctx.lineWidth = tick === 2 ? 3 : 2;
      ctx.setLineDash(tick === 2 ? [10, 8] : []);
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(1600 - padR, yy);
      ctx.stroke();
      if (reg.label === "2020–2026") {
        ctx.fillStyle = "#2b3336";
        ctx.font = "500 28px Helvetica, Arial, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(tick + "%", padL - 18, yy + 9);
      }
    }
    ctx.setLineDash([]);

    // Draw connected trajectory + monthly dots on this glass pane
    ctx.strokeStyle = reg.color;
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = toX(p.u), y = toY(p.pi);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = reg.color;
    for (const p of pts) {
      ctx.beginPath();
      ctx.arc(toX(p.u), toY(p.pi), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Staggered top label showing regime + average MICH expectation
    ctx.fillStyle = reg.color;
    ctx.font = "600 29px Georgia, serif";
    ctx.textAlign = reg.align;
    ctx.fillText(`${reg.label} · MICH ${avgMich.toFixed(1)}%`, reg.tx, reg.ty);

    const paneMat = new T.MeshBasicMaterial({
      map: ink(ctx, renderer),
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    const pane = new T.Mesh(new T.PlaneGeometry(paneW, paneH), paneMat);
    pane.position.set(0, plinthH + 0.04 + paneH / 2, reg.z);
    group.add(pane);
  }

  const frontPlaque = plaque(
    renderer,
    "PHILLIPS CURVE  ·  4-PANE GLASS REGIME STACK",
    "Dead-on: 50-yr cloud  ·  Step sideways: separates into 4 MICH expectation regimes",
    2.3,
    0.2,
  );
  frontPlaque.position.set(0, plinthH / 2, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}

// ============================================================================
// 4. 3D INFLATION DISTRIBUTION SURFACE (Illustrative Prototype, 2018–2025)
// ============================================================================
export function buildInflationDist(renderer) {
  const group = new T.Group();
  const plinthW = 3.2;
  const plinthD = 1.45;
  const plinthH = 0.54;
  const plotW = 2.85;
  const plotD = 1.1;

  // White-oak plinth with dark-iron top collar
  const oakBase = new T.Mesh(new T.BoxGeometry(plinthW, plinthH - 0.08, plinthD), m.ash);
  oakBase.position.y = (plinthH - 0.08) / 2;
  oakBase.castShadow = oakBase.receiveShadow = true;
  group.add(oakBase);

  const ironTop = new T.Mesh(new T.BoxGeometry(plinthW + 0.02, 0.08, plinthD + 0.02), m.iron);
  ironTop.position.y = plinthH - 0.04;
  ironTop.castShadow = ironTop.receiveShadow = true;
  group.add(ironTop);

  // 64 parallel glazed ceramic cross-sections (2018–2025)
  const nSlices = 64;
  const nBins = 28;
  const stepX = plotW / nSlices;
  const ivory = standard(0xf3eee4, { roughness: 0.32 });
  const tealGlaze = standard(0x0f5c66, { roughness: 0.25, metalness: 0.08 });
  const amberGlaze = standard(0xd55e00, { roughness: 0.28, metalness: 0.08 });

  for (let i = 0; i < nSlices; i++) {
    const t = i / (nSlices - 1); // 0 = 2018, 1 = 2025
    const x = -plotW / 2 + (i + 0.5) * stepX;

    // Stylized realistic evolution of CPI item-level inflation distribution:
    // 2018-19 (t<0.3): tight peak at +2%; 2021-22 (t~0.45..0.7): wide, right-shifted; 2023-25: narrows with right tail
    const shock = Math.exp(-Math.pow((t - 0.54) / 0.16, 2));
    const tail = Math.exp(-Math.pow((t - 0.78) / 0.22, 2)) * 0.42;
    const meanBin = -0.15 + shock * 0.48; // shifts toward +Z (higher inflation)
    const sigma = 0.13 + shock * 0.24;
    const amp = 0.92 - shock * 0.42;

    const pts = [[-plotD / 2, 0]];
    for (let j = 0; j < nBins; j++) {
      const u = -0.5 + j / (nBins - 1); // -0.5 (-5%) to +0.5 (+15%)
      const mainBell = amp * Math.exp(-0.5 * Math.pow((u - meanBin) / sigma, 2));
      const shelterTail = tail * 0.35 * Math.exp(-0.5 * Math.pow((u - 0.26) / 0.12, 2));
      const h = 0.04 + mainBell + shelterTail;
      pts.push([u * plotD, h]);
    }
    pts.push([plotD / 2, 0]);

    const geo = ribGeometry(pts, stepX * 0.65);
    geo.rotateY(-Math.PI / 2);
    const mat = shock > 0.55 ? amberGlaze : shock > 0.25 ? tealGlaze : ivory;
    const mesh = new T.Mesh(geo, mat);
    mesh.position.set(x, plinthH, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }

  const frontPlaque = plaque(
    renderer,
    "INFLATION DISTRIBUTION SURFACE  (PROTOTYPE)",
    "2018 – 2025  ·  Depth: Item Price Change (−5% to +15%)  ·  Illustrative until item-level CPI pull",
    2.5,
    0.2,
    "#232b29",
  );
  frontPlaque.position.set(0, plinthH / 2 - 0.04, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}

// ============================================================================
// 5. 3D DEMOGRAPHIC PARTICIPATION LEXIS SURFACE (1948–2026, REAL BLS CPS)
// ============================================================================
export function buildLexisSurface(lexisData, renderer) {
  const group = new T.Group();
  const years = lexisData.years;
  const overall = lexisData.overall; // [yearIdx][ageIdx (4 brackets)]
  const nY = years.length;
  const nA = lexisData.ages.length; // 4: 16-19, 20-24, 25-54, 55+

  const plinthW = 3.4;
  const plinthD = 1.45;
  const plinthH = 0.72;

  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH - 0.08, plinthD), m.stone);
  base.position.y = (plinthH - 0.08) / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const collar = new T.Mesh(new T.BoxGeometry(plinthW + 0.03, 0.08, plinthD + 0.03), m.bronze);
  collar.position.y = plinthH - 0.04;
  group.add(collar);

  // LEFT BLOCK (1.85m wide): Carved smoked-walnut topographic surface of LFPR by Age × Year (1948–2026)
  const surfW = 1.85, surfD = 1.05, maxH = 0.56;
  const segX = nY - 1;
  const segZ = 24; // smooth interpolation across the 4 age brackets
  const geo = new T.PlaneGeometry(surfW, surfD, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ; // 0 = 16-19 (front), 1 = 55+ (back)
    const aPos = v * (nA - 1);
    const a0 = Math.floor(aPos), a1 = Math.min(nA - 1, a0 + 1);
    const af = aPos - a0;
    for (let ix = 0; ix <= segX; ix++) {
      const idx = iz * (segX + 1) + ix;
      const val = overall[ix][a0] * (1 - af) + overall[ix][a1] * af;
      const h = 0.06 + ((val - 25) / 65) * maxH;
      pos.setY(idx, Math.max(0.05, h));
    }
  }
  geo.computeVertexNormals();

  // Solid walnut base block under surface
  const walnutBlock = new T.Mesh(new T.BoxGeometry(surfW, 0.08, surfD), m.walnut);
  walnutBlock.position.set(-0.62, plinthH + 0.04, 0);
  group.add(walnutBlock);

  const walnutSurf = new T.Mesh(geo, standard(0x633c24, { roughness: 0.48, metalness: 0.05 }));
  walnutSurf.position.set(-0.62, plinthH, 0);
  walnutSurf.castShadow = walnutSurf.receiveShadow = true;
  group.add(walnutSurf);

  // RIGHT BLOCK (1.15m wide): Side-by-side Women 20+ vs Men 20+ LFPR ribbons (1948–2026)
  const compW = 1.05;
  const buildRibbon = (series, zOffset, mat) => {
    const pts = [[-compW / 2, 0]];
    for (let i = 0; i < nY; i++) {
      const x = -compW / 2 + (i / (nY - 1)) * compW;
      const h = 0.06 + ((series[i] - 25) / 65) * maxH;
      pts.push([x, Math.max(0.05, h)]);
    }
    pts.push([compW / 2, 0]);
    const rGeo = ribGeometry(pts, 0.34);
    const mesh = new T.Mesh(rGeo, mat);
    mesh.position.set(0.98, plinthH, zOffset);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  buildRibbon(lexisData.women20, 0.24, standard(0x0f5c66, { roughness: 0.4, metalness: 0.25 }));
  buildRibbon(lexisData.men20, -0.24, standard(0x8a6d48, { roughness: 0.38, metalness: 0.55 }));

  const frontPlaque = plaque(
    renderer,
    "DEMOGRAPHIC PARTICIPATION LEXIS SURFACE  ·  1948 – 2026",
    "Left: Walnut Age × Year Surface (16–19 to 55+)  ·  Right: Women 20+ (Teal) vs. Men 20+ (Bronze)",
    2.9,
    0.2,
  );
  frontPlaque.position.set(0, plinthH - 0.22, plinthD / 2 + 0.005);
  group.add(frontPlaque);

  return group;
}
