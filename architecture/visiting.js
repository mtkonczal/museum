import * as T from "three";
import { mats as m, standard, basic, canvas, ink, random } from "../materials";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

let dataCache;
function loadStudioData() {
  return (dataCache ??= fetch("./exhibits/studio-data.json").then((r) => r.json()));
}

// Procedural hot-rolled steel / weathered Corten surface textures so the monumental
// metal plates catch raking museum light instead of reading as flat plastic.
function createMetalMaps(renderer, oxidized = false) {
  const n = 512;
  const col = canvas(n, n);
  const rough = canvas(n, n);
  const bump = canvas(n, n);

  const baseRGB = oxidized ? [126, 56, 26] : [48, 52, 57];
  const cImg = col.createImageData(n, n);
  const rImg = rough.createImageData(n, n);
  const bImg = bump.createImageData(n, n);

  for (let y = 0; y < n; y++) {
    // Subtle vertical rolling mill streaks + horizontal heat banding
    const rollBand = Math.sin(y * 0.045) * 7 + Math.sin(y * 0.19) * 3.5;
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const millStreak = Math.sin(x * 0.11 + y * 0.012) * 5;
      const grit = (random() - 0.5) * (oxidized ? 26 : 14);
      const pit = random() < (oxidized ? 0.04 : 0.015) ? -random() * 28 : 0;
      const delta = rollBand + millStreak + grit + pit;

      cImg.data[i] = Math.max(0, Math.min(255, baseRGB[0] + delta * (oxidized ? 1.15 : 0.85)));
      cImg.data[i + 1] = Math.max(0, Math.min(255, baseRGB[1] + delta * (oxidized ? 0.72 : 0.85)));
      cImg.data[i + 2] = Math.max(0, Math.min(255, baseRGB[2] + delta * (oxidized ? 0.48 : 0.9)));
      cImg.data[i + 3] = 255;

      const rVal = Math.max(
        155,
        Math.min(240, (oxidized ? 205 : 185) - delta * 0.8 + (random() - 0.5) * 14),
      );
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      const bVal = Math.max(0, Math.min(255, 128 + delta * 1.6));
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;
    }
  }

  col.putImageData(cImg, 0, 0);
  rough.putImageData(rImg, 0, 0);
  bump.putImageData(bImg, 0, 0);

  const makeTex = (ctx, srgb = false) => {
    const t = new T.CanvasTexture(ctx.canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(0.35, 0.35);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    return t;
  };

  return {
    map: makeTex(col, true),
    roughnessMap: makeTex(rough, false),
    bumpMap: makeTex(bump, false),
  };
}

function ribGeometry(pts2d, thickness) {
  const shape = new T.Shape();
  shape.moveTo(pts2d[0][0], pts2d[0][1]);
  for (let i = 1; i < pts2d.length; i++) shape.lineTo(pts2d[i][0], pts2d[i][1]);
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0035,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

// Wrap text cleanly onto a 2D canvas context
function wrapLines(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

// Minimal architectural engraved bronze inlay plate (flush with floor plinth)
function floorInlay(renderer, text, w, h, align = "center", fontSize = 54) {
  const pxW = 1024;
  const pxH = Math.max(64, Math.round((pxW * h) / w));
  const ctx = canvas(pxW, pxH);
  ctx.clearRect(0, 0, pxW, pxH);
  ctx.fillStyle = "rgba(214, 186, 134, 0.88)";
  ctx.font = `600 ${fontSize}px Helvetica, Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const tx = align === "left" ? 16 : align === "right" ? pxW - 16 : pxW / 2;
  ctx.fillText(text, tx, pxH / 2, pxW - 24);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    basic(0xffffff, {
      map: ink(ctx, renderer),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

// ============================================================================
// VISITING EXHIBIT 1: US TREASURY YIELD CURVE — MONUMENTAL SERRA-SCALE STEEL
// Time runs West → East (1962 → 2026) across 130 heavy hot-rolled steel plates;
// Maturity runs North → South (3M on the north side → 30Y on the south side).
// ============================================================================
function buildCenterYieldCurve(ycData, renderer) {
  const group = new T.Group();
  const slices = ycData.slices;
  const sampled = slices.filter((_, i) => i % 2 === 0 || i === slices.length - 1);
  const n = sampled.length;
  const maturities = ycData.maturities;
  const nMat = maturities.length;

  const padW = 16.4; // West → East (Time: 1962 → 2026)
  const padD = 6.2;  // North → South (Maturity: 3M → 30Y)
  const padH = 0.16;
  const plotW = 14.6;
  const plotD = 4.6;
  const maxH = 3.1;
  const maxYield = 17.5;

  // Low honed dark basalt floor slab with recessed bronze reveal
  const basalt = standard(0x282b2e, { roughness: 0.78, metalness: 0.12 });
  const pad = new T.Mesh(new T.BoxGeometry(padW, padH, padD), basalt);
  pad.position.y = padH / 2;
  pad.castShadow = pad.receiveShadow = true;
  group.add(pad);

  const rim = new T.Mesh(new T.BoxGeometry(padW + 0.06, 0.024, padD + 0.06), m.bronze);
  rim.position.y = padH - 0.028; // Strictly below pad top face to prevent z-fighting
  group.add(rim);

  // Heavy structural steel materials with procedural mill-scale grain
  const steelMaps = createMetalMaps(renderer, false);
  const cortenMaps = createMetalMaps(renderer, true);

  const hotRolledSteel = new T.MeshStandardMaterial({
    map: steelMaps.map,
    roughnessMap: steelMaps.roughnessMap,
    bumpMap: steelMaps.bumpMap,
    bumpScale: 0.012,
    metalness: 0.56,
    roughness: 0.84,
  });

  const weatheredCorten = new T.MeshStandardMaterial({
    map: cortenMaps.map,
    roughnessMap: cortenMaps.roughnessMap,
    bumpMap: cortenMaps.bumpMap,
    bumpScale: 0.018,
    metalness: 0.42,
    roughness: 0.78,
  });

  const crestCopper = standard(0xb56b3a, { metalness: 0.88, roughness: 0.22 });
  const sleeperMat = standard(0x1f2226, { metalness: 0.82, roughness: 0.36 });

  // Four heavy West–East steel sleeper beams anchored to the basalt slab
  for (const rz of [-plotD * 0.44, -plotD * 0.15, plotD * 0.15, plotD * 0.44]) {
    const rail = new T.Mesh(new T.BoxGeometry(plotW + 0.36, 0.075, 0.14), sleeperMat);
    rail.position.set(0, padH + 0.0375, rz);
    rail.castShadow = rail.receiveShadow = true;
    group.add(rail);
  }

  // Two continuous bronze horizontal structural tie-rods piercing the lower base (W–E)
  for (const rz of [-plotD * 0.32, plotD * 0.32]) {
    const tie = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, plotW + 0.42, 12), m.bronze);
    tie.rotation.z = Math.PI / 2;
    tie.position.set(0, padH + 0.11, rz);
    group.add(tie);
  }

  // Each steel plate is a single date's yield curve running North (3M) → South (30Y),
  // stacked West (1962) → East (2026) along X.
  const ribStep = plotW / n;
  const ribThick = ribStep * 0.33;

  for (let i = 0; i < n; i++) {
    const s = sampled[i];
    const x = -plotW / 2 + (i + 0.5) * ribStep;
    const pts = [[-plotD / 2, 0]];
    const topPts3d = [];
    for (let j = 0; j < nMat; j++) {
      const zLocal = -plotD / 2 + (j / (nMat - 1)) * plotD;
      const yVal = Math.max(0.14, (s.yields[j] / maxYield) * maxH);
      pts.push([zLocal, yVal]);
      if (s.inverted) {
        topPts3d.push(new T.Vector3(x, padH + 0.04 + yVal + 0.012, zLocal));
      }
    }
    pts.push([plotD / 2, 0]);

    const geo = ribGeometry(pts, ribThick);
    geo.rotateY(-Math.PI / 2); // Maps shape +X (zLocal) to world +Z (North → South)
    const mesh = new T.Mesh(geo, s.inverted ? weatheredCorten : hotRolledSteel);
    mesh.position.set(x, padH + 0.04, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Razor-thin burnished copper crest along inverted curves so they catch overhead light
    if (s.inverted && topPts3d.length > 1) {
      const crestCurve = new T.CatmullRomCurve3(topPts3d);
      const crest = new T.Mesh(
        new T.TubeGeometry(crestCurve, 14, 0.011, 6, false),
        crestCopper,
      );
      group.add(crest);
    }
  }

  // High-contrast engraved brass-on-basalt marker helper (years & maturities only; no legend text)
  function plinthTag(text, w, h, fontSize = 96) {
    const pxW = 512;
    const pxH = Math.max(128, Math.round((pxW * h) / w));
    const ctx = canvas(pxW, pxH);
    ctx.clearRect(0, 0, pxW, pxH);
    ctx.fillStyle = "#f2e4c4";
    ctx.font = `700 ${fontSize}px Helvetica, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, pxW / 2, pxH / 2, pxW - 16);
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      basic(0xffffff, {
        map: ink(ctx, renderer),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  // Clear Year markers (1965 → 2025, West → East) along both North & South edges
  const startYr = 1962;
  const endYr = 2026;
  for (const yr of [1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]) {
    const frac = (yr - startYr) / (endYr - startYr);
    const x = -plotW / 2 + frac * plotW;
    for (const sz of [-1, 1]) {
      const tick = new T.Mesh(new T.BoxGeometry(0.024, 0.008, 0.22), m.brass);
      tick.position.set(x, padH + 0.004, sz * (plotD / 2 + 0.18));
      group.add(tick);

      const tag = plinthTag(String(yr), 0.78, 0.22, 112);
      tag.position.set(x, padH + 0.006, sz * (plotD / 2 + 0.44));
      if (sz < 0) tag.rotation.z = Math.PI;
      group.add(tag);
    }
  }

  // Restrained, subtle engraved bronze era captions along the outer North plinth margin
  const eraCallouts = [
    { yr: 1981.5, text: "VOLCKER PEAK  ·  15.7%", w: 2.1 },
    { yr: 2012.0, text: "ZIRP  ·  2008–15", w: 1.55 },
    { yr: 2023.4, text: "2022–24 INVERSION", w: 1.75 },
  ];
  for (const c of eraCallouts) {
    const frac = (c.yr - startYr) / (endYr - startYr);
    const x = -plotW / 2 + frac * plotW;
    const pxW = 1024;
    const pxH = 96;
    const ctx = canvas(pxW, pxH);
    ctx.clearRect(0, 0, pxW, pxH);
    ctx.fillStyle = "rgba(214, 186, 134, 0.62)";
    ctx.font = "500 40px Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.text, pxW / 2, pxH / 2, pxW - 24);
    const caption = new T.Mesh(
      new T.PlaneGeometry(c.w, 0.14),
      basic(0xffffff, {
        map: ink(ctx, renderer),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    caption.rotation.x = -Math.PI / 2;
    caption.rotation.z = Math.PI;
    caption.position.set(x, padH + 0.006, -(plotD / 2 + 0.68));
    group.add(caption);
  }

  // Clear Maturity markers (3M → 30Y, North → South) along both West & East edges
  for (let j = 0; j < nMat; j++) {
    const z = -plotD / 2 + (j / (nMat - 1)) * plotD;
    const labelText = maturities[j];
    for (const sx of [-1, 1]) {
      const tick = new T.Mesh(new T.BoxGeometry(0.22, 0.008, 0.024), m.brass);
      tick.position.set(sx * (plotW / 2 + 0.18), padH + 0.004, z);
      group.add(tick);

      const tag = plinthTag(labelText, 0.56, 0.22, 124);
      tag.position.set(sx * (plotW / 2 + 0.56), padH + 0.006, z);
      tag.rotation.z = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(tag);
    }
  }

  // Realistic Architectural Bronze Height Gauge Stanchion at the North-West corner
  // (directly on the visitor's West → East North-aisle approach)
  const postX = -plotW / 2 - 0.56;
  const postZ = -plotD / 2 - 0.36;
  const postH = (16.2 / maxYield) * maxH;

  // Bolted cast-bronze base flange
  const flange = new T.Mesh(new T.BoxGeometry(0.22, 0.036, 0.22), m.bronze);
  flange.position.set(postX, padH + 0.018, postZ);
  flange.castShadow = flange.receiveShadow = true;
  group.add(flange);
  for (const bx of [-0.075, 0.075]) {
    for (const bz of [-0.075, 0.075]) {
      const bolt = new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.018, 6), m.brass);
      bolt.position.set(postX + bx, padH + 0.042, postZ + bz);
      group.add(bolt);
    }
  }

  // Solid square-section dark-bronze gauge column + top cap finial
  const darkBronze = standard(0x3a2f27, { metalness: 0.78, roughness: 0.32 });
  const column = new T.Mesh(new T.BoxGeometry(0.056, postH, 0.056), darkBronze);
  column.position.set(postX, padH + postH / 2, postZ);
  column.castShadow = column.receiveShadow = true;
  group.add(column);

  const cap = new T.Mesh(new T.BoxGeometry(0.076, 0.028, 0.076), m.brass);
  cap.position.set(postX, padH + postH + 0.014, postZ);
  group.add(cap);

  // Fine 1% graduated brass notches along the column
  for (let pct = 1; pct <= 16; pct++) {
    const py = padH + 0.04 + (pct / maxYield) * maxH;
    const isMajor = pct === 2 || pct === 5 || pct === 10 || pct === 15;
    const notch = new T.Mesh(
      new T.BoxGeometry(0.068, isMajor ? 0.012 : 0.006, 0.068),
      m.brass,
    );
    notch.position.set(postX, py, postZ);
    group.add(notch);

    // Solid bolted bronze flag-plates with engraved brass numerals at major marks
    if (isMajor) {
      const flagW = 0.28;
      const flagH = 0.14;
      const flagD = 0.018;
      const flagX = postX - 0.028 - flagW / 2;

      const flag = new T.Mesh(new T.BoxGeometry(flagW, flagH, flagD), darkBronze);
      flag.position.set(flagX, py, postZ);
      flag.castShadow = true;
      group.add(flag);

      // Engraved face texture mounted flush on both sides of the physical bronze plate
      const ctx = canvas(256, 128);
      ctx.fillStyle = "#2b231d";
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = "#c49a53";
      ctx.lineWidth = 8;
      ctx.strokeRect(5, 5, 246, 118);
      ctx.fillStyle = "#f2e1bc";
      ctx.font = "700 66px Helvetica, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pct + "%", 128, 66);

      const faceMat = basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false });
      for (const sz of [-1, 1]) {
        const plateFace = new T.Mesh(new T.PlaneGeometry(flagW - 0.01, flagH - 0.01), faceMat);
        plateFace.position.set(flagX, py, postZ + sz * (flagD / 2 + 0.001));
        if (sz < 0) plateFace.rotation.y = Math.PI;
        group.add(plateFace);
      }
    }
  }

  return { group, w: padW, d: padD };
}

// ============================================================================
// VISITING EXHIBIT 2: PHILLIPS CURVE: THE ERAS TOUR — 4 MONUMENTAL GLASS WALLS
// Four 7.2m × 4.65m × 10cm laminated architectural glass monoliths anchored
// in cast-bronze floor shoes with ceiling tension rods. The monthly trajectories
// are sculpted in physical 3D metal suspended inside the glass, unified by a
// continuous taut 2% inflation brass horizon wire cutting through all four eras.
// ============================================================================
const ERAS = [
  {
    id: "1958–1969",
    name: "The Classic Tradeoff Era",
    filter: (d) => d >= "1958-01-01" && d < "1970-01-01",
    color: "#3f657d",
    metalColor: 0x4b7088,
    metalness: 0.86,
    roughness: 0.24,
    copy: "Lower unemployment reliably coincided with higher core inflation along a clean downward-sloping curve—the original textbook Phillips relationship.",
  },
  {
    id: "1970–1991",
    name: "The Stagflation & Volcker Era",
    filter: (d) => d >= "1970-01-01" && d < "1992-01-01",
    color: "#8f3d1c",
    metalColor: 0x9c421d,
    metalness: 0.68,
    roughness: 0.34,
    copy: "Oil shocks and unanchored expectations broke the simple tradeoff, spiraling upward through the 1970s before the Volcker recession pushed inflation down at 10% unemployment.",
  },
  {
    id: "1992–2019",
    name: "The Flat, Anchored Era",
    filter: (d) => d >= "1992-01-01" && d < "2020-01-01",
    color: "#9e7c36",
    metalColor: 0xb89347,
    metalness: 0.88,
    roughness: 0.22,
    copy: "Across nearly three decades and two recessions, core inflation stayed anchored near 2% even as unemployment swung between 10% and 3.5%.",
  },
  {
    id: "2020–2026",
    name: "The Post-Pandemic Surge Era",
    filter: (d) => d >= "2020-01-01",
    color: "#1b6a72",
    metalColor: 0x1d7078,
    metalness: 0.78,
    roughness: 0.25,
    copy: "Supply bottlenecks and tight labor markets drove a near-vertical inflation surge at low unemployment—followed by rapid disinflation without a recession.",
  },
];

// Shared monumental glass geometry constants so all 4 panes and the continuous
// 2% brass horizon wire align to the exact millimeter.
const GLASS = {
  plinthW: 7.6,
  plinthD: 0.78,
  plinthH: 0.20,
  shoeH: 0.14,
  paneW: 7.2,
  paneH: 4.65,
  paneThick: 0.10, // 10 cm structural laminated glass wall
  ceilingH: 6.78,
  uMin: 2.5,
  uMax: 14.5,
  piMin: 0,
  piMax: 14,
  padL: 0.62,
  padR: 0.36,
  padT: 0.38,
  padB: 0.56,
};

function glassDataToLocal(u, pi) {
  const pw = GLASS.paneW - GLASS.padL - GLASS.padR;
  const ph = GLASS.paneH - GLASS.padT - GLASS.padB;
  const baseY = GLASS.plinthH + GLASS.shoeH * 0.6;
  const uc = Math.min(GLASS.uMax, Math.max(GLASS.uMin, u));
  const pic = Math.min(GLASS.piMax, Math.max(GLASS.piMin, pi));
  const x = -GLASS.paneW / 2 + GLASS.padL + ((uc - GLASS.uMin) / (GLASS.uMax - GLASS.uMin)) * pw;
  const y = baseY + GLASS.padB + ((pic - GLASS.piMin) / (GLASS.piMax - GLASS.piMin)) * ph;
  return { x, y };
}

function buildPhillipsEraGlass(pts, era, renderer, isLatest = false) {
  const group = new T.Group();
  const { plinthW, plinthD, plinthH, shoeH, paneW, paneH, paneThick, ceilingH } = GLASS;
  const glassBottomY = plinthH + shoeH * 0.6;
  const glassCenterY = glassBottomY + paneH / 2;
  const glassTopY = glassBottomY + paneH;

  // Low honed dark basalt floor plinth + heavy cast-bronze clamping shoe
  const basalt = standard(0x282b2e, { roughness: 0.78, metalness: 0.12 });
  const base = new T.Mesh(new T.BoxGeometry(plinthW, plinthH, plinthD), basalt);
  base.position.y = plinthH / 2;
  base.castShadow = base.receiveShadow = true;
  group.add(base);

  const shoe = new T.Mesh(new T.BoxGeometry(paneW + 0.18, shoeH, 0.22), m.bronze);
  shoe.position.y = plinthH + shoeH / 2;
  shoe.castShadow = shoe.receiveShadow = true;
  group.add(shoe);

  // Subtle recessed warm uplight grazing up through the laminated glass edge
  const uplight = new T.Mesh(
    new T.BoxGeometry(paneW - 0.16, 0.018, 0.06),
    basic(0xfff0d4, { toneMapped: false }),
  );
  uplight.position.y = plinthH + shoeH + 0.004;
  group.add(uplight);

  // Double-glazed architectural low-iron glass faces (10 cm structural wall)
  const glassFaceMat = new T.MeshPhysicalMaterial({
    color: 0xd8ecee,
    transparent: true,
    opacity: 0.13,
    roughness: 0.06,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: T.DoubleSide,
    depthWrite: false,
  });

  for (const sz of [-1, 1]) {
    const facePlane = new T.Mesh(new T.PlaneGeometry(paneW, paneH), glassFaceMat);
    facePlane.position.set(0, glassCenterY, sz * (paneThick / 2));
    group.add(facePlane);
  }

  // Cut-glass laminated emerald-quartz edges (left, right, top) catching river daylight
  const glassEdgeMat = new T.MeshPhysicalMaterial({
    color: 0x5d9ea6,
    transparent: true,
    opacity: 0.44,
    roughness: 0.1,
    metalness: 0.12,
    clearcoat: 1.0,
    depthWrite: false,
  });

  for (const sx of [-1, 1]) {
    const sideEdge = new T.Mesh(new T.BoxGeometry(0.022, paneH, paneThick), glassEdgeMat);
    sideEdge.position.set(sx * (paneW / 2 - 0.011), glassCenterY, 0);
    group.add(sideEdge);
  }
  const topEdge = new T.Mesh(new T.BoxGeometry(paneW, 0.022, paneThick), glassEdgeMat);
  topEdge.position.set(0, glassTopY - 0.011, 0);
  group.add(topEdge);

  // Architectural bronze spider-clamps & vertical tension rods up to the 6.8m ceiling
  const rodH = ceilingH - glassTopY;
  for (const sx of [-1, 1]) {
    const rx = sx * (paneW / 2 - 0.55);
    const clamp = new T.Mesh(new T.BoxGeometry(0.16, 0.22, paneThick + 0.06), m.bronze);
    clamp.position.set(rx, glassTopY - 0.04, 0);
    group.add(clamp);

    const rod = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, rodH, 10), m.bronze);
    rod.position.set(rx, glassTopY + rodH / 2, 0);
    group.add(rod);
  }

  // Whisper-thin sandblasted architectural etching on the glass (NO painted curves or dots)
  const cw = 2048;
  const ch = Math.round((cw * paneH) / paneW);
  const ctx = canvas(cw, ch);
  ctx.clearRect(0, 0, cw, ch);

  const pxPadL = (GLASS.padL / paneW) * cw;
  const pxPadR = (GLASS.padR / paneW) * cw;
  const pxPadT = (GLASS.padT / paneH) * ch;
  const pxPadB = (GLASS.padB / paneH) * ch;
  const pw = cw - pxPadL - pxPadR;
  const ph = ch - pxPadT - pxPadB;
  const toX = (u) => pxPadL + ((u - GLASS.uMin) / (GLASS.uMax - GLASS.uMin)) * pw;
  const toY = (pi) => pxPadT + ph - ((pi - GLASS.piMin) / (GLASS.piMax - GLASS.piMin)) * ph;

  // Delicate architectural frosted border
  ctx.strokeStyle = "rgba(42, 62, 68, 0.28)";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, cw - 20, ch - 20);

  // Hairline horizontal gridlines (Core CPI %)
  for (const tick of [0, 2, 4, 6, 8, 10, 12, 14]) {
    const yy = toY(tick);
    ctx.strokeStyle = tick === 2 ? "rgba(184, 147, 71, 0.45)" : "rgba(38, 48, 54, 0.14)";
    ctx.lineWidth = tick === 2 ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(pxPadL, yy);
    ctx.lineTo(cw - pxPadR, yy);
    ctx.stroke();

    ctx.fillStyle = tick === 2 ? "rgba(138, 104, 34, 0.78)" : "rgba(32, 38, 42, 0.56)";
    ctx.font = "500 28px Helvetica, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(tick + "%", pxPadL - 20, yy + 9);
  }

  // Hairline vertical gridlines (Unemployment %)
  for (const tick of [4, 6, 8, 10, 12, 14]) {
    const xx = toX(tick);
    ctx.strokeStyle = "rgba(38, 48, 54, 0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(xx, pxPadT);
    ctx.lineTo(xx, pxPadT + ph);
    ctx.stroke();

    ctx.fillStyle = "rgba(32, 38, 42, 0.56)";
    ctx.font = "500 28px Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tick + "%", xx, pxPadT + ph + 42);
  }

  // Quiet architectural sandblasted era stamp in upper-right corner
  ctx.fillStyle = "rgba(32, 40, 46, 0.40)";
  ctx.font = "500 108px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText(era.id, cw - pxPadR - 14, pxPadT + 102);

  // Understated axis captions
  ctx.fillStyle = "rgba(32, 38, 42, 0.54)";
  ctx.font = "600 26px Helvetica, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("UNEMPLOYMENT RATE (%)", pxPadL + pw / 2, ch - 34);

  ctx.save();
  ctx.translate(48, pxPadT + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("CORE CPI INFLATION, 12-MONTH (%)", 0, 0);
  ctx.restore();

  const etchMat = new T.MeshBasicMaterial({
    map: ink(ctx, renderer),
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const etchPlane = new T.Mesh(new T.PlaneGeometry(paneW, paneH), etchMat);
  etchPlane.position.set(0, glassCenterY, paneThick / 2 + 0.003);
  group.add(etchPlane);

  // ========================================================================
  // PHYSICAL 3D SCULPTURAL METALLIC TRAJECTORY SUSPENDED INSIDE THE GLASS
  // ========================================================================
  const eraPts = pts.filter((p) => era.filter(p.date));
  if (eraPts.length > 1) {
    const metalMat = new T.MeshStandardMaterial({
      color: era.metalColor,
      metalness: era.metalness,
      roughness: era.roughness,
    });

    const pts3d = eraPts.map((p, i) => {
      const { x, y } = glassDataToLocal(p.u, p.pi);
      // Slight 2.4 cm chronological Z-relief inside the 10 cm glass cavity so overlapping
      // years never z-fight and catch physical depth as you walk past
      const zOff = ((i / (eraPts.length - 1)) - 0.5) * 0.026;
      return new T.Vector3(x, y, zOff);
    });

    const curve = new T.CatmullRomCurve3(pts3d);
    const tubeSegments = Math.min(480, Math.max(80, eraPts.length * 2));
    const tube = new T.Mesh(
      new T.TubeGeometry(curve, tubeSegments, 0.024, 10, false),
      metalMat,
    );
    tube.castShadow = true;
    tube.receiveShadow = true;
    group.add(tube);

    // Instanced machined metallic nodes at each monthly observation
    const nodeGeo = new T.SphereGeometry(0.036, 10, 8);
    const nodes = new T.InstancedMesh(nodeGeo, metalMat, pts3d.length);
    const dummy = new T.Object3D();
    pts3d.forEach((pt, idx) => {
      dummy.position.copy(pt);
      dummy.updateMatrix();
      nodes.setMatrixAt(idx, dummy.matrix);
    });
    nodes.castShadow = true;
    group.add(nodes);

    // Highlight the final 2026 observation with a machined brass collar ring
    if (isLatest) {
      const last = pts3d[pts3d.length - 1];
      const ring = new T.Mesh(new T.TorusGeometry(0.085, 0.016, 10, 24), m.brass);
      ring.position.copy(last);
      group.add(ring);
    }
  }

  return { group, w: plinthW, d: plinthD };
}

// ============================================================================
// MUSEUM CURATORIAL WALL PANELS (Consistent with museum wall typography)
// ============================================================================
function buildYieldCurveWallText(renderer) {
  const ctx = canvas(1600, 960);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, 1600, 960);
  ctx.strokeStyle = "#cfc3ae";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 1594, 954);

  ctx.fillStyle = "#0f5c66";
  ctx.fillRect(72, 68, 96, 8);

  ctx.fillStyle = "#1f1a15";
  ctx.textAlign = "left";
  ctx.font = "600 62px Georgia, serif";
  ctx.fillText("The US Treasury Yield Curve", 72, 152);

  ctx.fillStyle = "#5c5145";
  ctx.font = "500 32px Helvetica, Arial, sans-serif";
  ctx.fillText("Constant-Maturity Treasury Yields, 1962–2026  ·  3-Month Bill to 30-Year Bond", 72, 210);

  ctx.fillStyle = "#2b241d";
  ctx.font = "400 33px Georgia, serif";
  let y = 286;
  y = wrapLines(
    ctx,
    "Each vertical hot-rolled steel plate represents a single date's yield curve across eight maturities—from 3-month Treasury bills along the north edge to 30-year bonds along the south, spanning 1962 on the west to 2026 on the east. Height measures the annualized yield (%).",
    72,
    y,
    1440,
    48,
  );

  y += 38;
  ctx.fillStyle = "#303439";
  ctx.fillRect(72, y - 24, 34, 34);
  ctx.fillStyle = "#1f1a15";
  ctx.font = "600 30px Helvetica, Arial, sans-serif";
  y = wrapLines(
    ctx,
    "Normal Curve (Hot-Rolled Steel): Long-term bonds yield more than 3-month bills.",
    126,
    y + 4,
    1390,
    42,
  );

  y += 28;
  ctx.fillStyle = "#8a3c1b";
  ctx.fillRect(72, y - 24, 34, 34);
  ctx.fillStyle = "#1f1a15";
  wrapLines(
    ctx,
    "Inverted Curve (Weathered Corten): 3-month bills exceed 10-year yields—a classic tightening signal.",
    126,
    y + 4,
    1390,
    42,
  );

  ctx.fillStyle = "#6c6052";
  ctx.font = "500 26px Helvetica, Arial, sans-serif";
  ctx.fillText("Source: Board of Governors of the Federal Reserve System (H.15 via FRED).", 72, 902);

  return new T.Mesh(
    new T.PlaneGeometry(5.2, 3.12),
    basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
  );
}

// ============================================================================
// PHILLIPS CURVE CURATORIAL PANELS:
// 1. Main Intro Panel at the start of the East Leg (aligned with Alignment Bench)
// 2. Four Individual Era Panels on the West Wall, each lined up with its glass
// 3. "Phillips Curve: The Equation Eras" on the monumental North Closure Wall
// ============================================================================
function buildPhillipsIntroPanel(renderer) {
  const ctx = canvas(1600, 960);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, 1600, 960);
  ctx.strokeStyle = "#cfc3ae";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 1594, 954);

  ctx.fillStyle = "#0f5c66";
  ctx.fillRect(72, 68, 104, 8);

  ctx.fillStyle = "#1f1a15";
  ctx.textAlign = "left";
  ctx.font = "600 66px Georgia, serif";
  ctx.fillText("Phillips Curve: The Eras Tour", 72, 158);

  ctx.fillStyle = "#5c5145";
  ctx.font = "500 32px Helvetica, Arial, sans-serif";
  ctx.fillText("Unemployment Rate vs. 12-Month Core CPI  ·  1958–2026", 72, 216);

  ctx.fillStyle = "#2b241d";
  ctx.font = "400 34px Georgia, serif";
  let y = 296;
  y = wrapLines(
    ctx,
    "In macroeconomics, the Phillips Curve stands in for the economy's short-run aggregate supply curve, capturing how changes in real activity and labor-market slack translate into inflation.",
    72,
    y,
    1440,
    52,
  );

  y += 24;
  wrapLines(
    ctx,
    "Plotted flat, seven decades of US data look like a tangled cloud. From the basalt bench beside this panel, looking straight north collapses all four glass walls back into that cloud; walk north and the history unstacks into four distinct eras—culminating in the three equation eras ahead.",
    72,
    y,
    1440,
    52,
  );

  // Subtle 4-era color strip preview along bottom
  const barW = 330;
  const barGap = 40;
  ERAS.forEach((era, i) => {
    const bx = 72 + i * (barW + barGap);
    ctx.fillStyle = era.color;
    ctx.fillRect(bx, 760, barW, 10);
    ctx.fillStyle = "#362e26";
    ctx.font = "600 28px Helvetica, Arial, sans-serif";
    ctx.fillText(era.id, bx, 810);
  });

  ctx.fillStyle = "#6c6052";
  ctx.font = "500 25px Helvetica, Arial, sans-serif";
  ctx.fillText("Source: Bureau of Labor Statistics (UNRATE, CPILFESL via FRED). Highlighted line marks 2% core inflation.", 72, 904);

  return new T.Mesh(
    new T.PlaneGeometry(4.2, 2.52),
    basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
  );
}

function buildPhillipsEraPanel(era, index, renderer) {
  const ctx = canvas(1280, 820);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, 1280, 820);
  ctx.strokeStyle = "#cfc3ae";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 1274, 814);

  // Top accent rule matched to the glass pane's 3D metal trajectory
  ctx.fillStyle = era.color;
  ctx.fillRect(68, 64, 1144, 12);

  ctx.fillStyle = "#6c6052";
  ctx.textAlign = "left";
  ctx.font = "600 28px Helvetica, Arial, sans-serif";
  ctx.fillText(`ERA 0${index + 1}`, 68, 134);

  ctx.fillStyle = era.color;
  ctx.font = "700 62px Helvetica, Arial, sans-serif";
  ctx.fillText(era.id, 68, 212);

  ctx.fillStyle = "#1f1a15";
  ctx.font = "600 46px Georgia, serif";
  const cy = wrapLines(ctx, era.name, 68, 294, 1130, 58);

  ctx.fillStyle = "#2b241d";
  ctx.font = "400 36px Georgia, serif";
  wrapLines(ctx, era.copy, 68, cy + 28, 1130, 54);

  return new T.Mesh(
    new T.PlaneGeometry(3.35, 2.15),
    basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
  );
}

// LaTeX-style mathematical equation canvas typesetter (italic serif variables,
// stacked subscripts/superscripts, proper TeX operator spacing)
function drawLatexTokens(ctx, tokens, startX, baselineY, size = 66) {
  let x = startX;
  const subSize = Math.round(size * 0.58);
  const mathFont = `italic 400 ${size}px Georgia, "Times New Roman", serif`;
  const opFont = `400 ${size}px Georgia, "Times New Roman", serif`;
  const subFont = `italic 400 ${subSize}px Georgia, "Times New Roman", serif`;
  const subRomanFont = `400 ${subSize}px Georgia, "Times New Roman", serif`;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#171411";

  for (const tok of tokens) {
    if (tok.op) {
      ctx.font = opFont;
      const pad = tok.tight ? 4 : 18;
      x += pad;
      ctx.fillText(tok.op, x, baselineY);
      x += ctx.measureText(tok.op).width + pad;
    } else if (tok.sym) {
      ctx.font = tok.roman ? opFont : mathFont;
      ctx.fillText(tok.sym, x, baselineY);
      x += ctx.measureText(tok.sym).width;

      let advSub = 0;
      let advSup = 0;
      if (tok.sub) {
        ctx.font = /^[0-9+\-−*]+$/.test(tok.sub) ? subRomanFont : subFont;
        ctx.fillText(tok.sub, x + 2, baselineY + Math.round(size * 0.24));
        advSub = ctx.measureText(tok.sub).width + 4;
      }
      if (tok.sup) {
        ctx.font = /^[0-9+\-−*]+$/.test(tok.sup) ? subRomanFont : subFont;
        ctx.fillText(tok.sup, x + 2, baselineY - Math.round(size * 0.42));
        advSup = ctx.measureText(tok.sup).width + 4;
      }
      x += Math.max(advSub, advSup) + (tok.space ?? 2);
    }
  }
  return x;
}

function buildPhillipsEquationsWall(renderer) {
  const ctx = canvas(2600, 1180);
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, 2600, 1180);
  ctx.strokeStyle = "#cfc3ae";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 2592, 1172);

  // Top Deep Teal museum accent bar
  ctx.fillStyle = "#0f5c66";
  ctx.fillRect(96, 74, 128, 10);

  ctx.fillStyle = "#1f1a15";
  ctx.textAlign = "left";
  ctx.font = "600 76px Georgia, serif";
  ctx.fillText("Phillips Curve: The Equation Eras", 96, 174);

  ctx.fillStyle = "#5c5145";
  ctx.font = "500 34px Helvetica, Arial, sans-serif";
  ctx.fillText("How Macroeconomics Rewrote the Inflation–Unemployment Relationship Across Three Generations", 96, 232);

  const rows = [
    {
      era: "01  ·  OLD SCHOOL  (1958–1969)",
      title: "The Static Tradeoff",
      accent: "#3f657d",
      tokens: [
        { sym: "π", sub: "t" },
        { op: "=" },
        { sym: "α" },
        { op: "−" },
        { sym: "β", space: 6 },
        { sym: "u", sub: "t" },
        { op: "+" },
        { sym: "ε", sub: "t" },
      ],
      statement:
        "Inflation responds directly to the level of unemployment—implying policymakers could permanently trade modestly higher inflation for lower joblessness.",
    },
    {
      era: "02  ·  ACCELERATIONIST  (1970s–1990s)",
      title: "Expectations-Augmented / Adaptive",
      accent: "#8f3d1c",
      tokens: [
        { sym: "π", sub: "t" },
        { op: "=" },
        { sym: "π", sub: "t−1" },
        { op: "−" },
        { sym: "β", space: 6 },
        { op: "(", tight: true },
        { sym: "u", sub: "t" },
        { op: "−" },
        { sym: "u", sub: "t", sup: "*" },
        { op: ")", tight: true },
        { op: "+" },
        { sym: "ε", sub: "t" },
      ],
      statement:
        "Once workers and firms expect yesterday's inflation to persist, holding unemployment below the natural rate u* doesn't just raise inflation—it accelerates it.",
    },
    {
      era: "03  ·  NEW KEYNESIAN  (1990s–PRESENT)",
      title: "Forward-Looking & Anchored",
      accent: "#1b6a72",
      tokens: [
        { sym: "π", sub: "t" },
        { op: "=" },
        { sym: "β", space: 6 },
        { sym: "E", sub: "t", space: 2 },
        { op: "[", tight: true },
        { sym: "π", sub: "t+1" },
        { op: "]", tight: true },
        { op: "−" },
        { sym: "κ", space: 6 },
        { op: "(", tight: true },
        { sym: "u", sub: "t" },
        { op: "−" },
        { sym: "u", sub: "t", sup: "*" },
        { op: ")", tight: true },
        { op: "+" },
        { sym: "ε", sub: "t" },
      ],
      statement:
        "Forward-looking price-setters anchor on expected future inflation; credible policy flattens the slope κ, leaving supply shocks (ε) and extreme tightness to drive surges.",
    },
  ];

  const rowTop = 296;
  const rowH = 248;

  rows.forEach((row, i) => {
    const ry = rowTop + i * rowH;

    // Subtle horizontal divider rule
    ctx.strokeStyle = "#d9cebc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, ry);
    ctx.lineTo(2504, ry);
    ctx.stroke();

    // Left accent pillar
    ctx.fillStyle = row.accent;
    ctx.fillRect(96, ry + 30, 10, rowH - 58);

    // Era kicker & subtitle above the LaTeX equation box
    ctx.fillStyle = row.accent;
    ctx.font = "700 28px Helvetica, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(row.era, 134, ry + 58);

    ctx.fillStyle = "#5c5145";
    ctx.font = "600 28px Georgia, serif";
    ctx.fillText("—  " + row.title, 740, ry + 58);

    // Recessed warm-ivory mathematical equation plate on left
    ctx.fillStyle = "#ebe3d5";
    ctx.fillRect(134, ry + 84, 1140, 128);
    ctx.strokeStyle = "#d2c5b0";
    ctx.lineWidth = 2;
    ctx.strokeRect(134, ry + 84, 1140, 128);

    drawLatexTokens(ctx, row.tokens, 184, ry + 166, 66);

    // Concise curatorial statement aligned beside the equation
    ctx.fillStyle = "#2b241d";
    ctx.font = "400 33px Georgia, serif";
    wrapLines(ctx, row.statement, 1332, ry + 114, 1160, 48);
  });

  // Notation key along bottom footer
  ctx.strokeStyle = "#d9cebc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 1054);
  ctx.lineTo(2504, 1054);
  ctx.stroke();

  ctx.fillStyle = "#6c6052";
  ctx.font = "500 27px Helvetica, Arial, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "Notation:   πₜ = Core Inflation   ·   uₜ = Unemployment Rate   ·   uₜ* = Natural Rate (NAIRU)   ·   Eₜ[πₜ₊₁] = Expected Future Inflation   ·   εₜ = Supply Shocks",
    96,
    1114,
  );

  return new T.Mesh(
    new T.PlaneGeometry(10.4, 4.72),
    basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
  );
}

// ============================================================================
// INSTALL BOTH MONUMENTAL VISITING EXHIBITS ACROSS THE L-SHAPED PAVILION
// - South Leg (u = 9.8..40.0, v = 22.5..40.0): Monumental US Treasury Yield Curve
// - East Leg  (u = 26.0..40.0, v = -18.0..22.5): Monumental Phillips Curve Glass
// ============================================================================
export async function visitingExhibits(k, room, renderer) {
  const data = await loadStudioData();
  const { block } = k;

  // LEG 1 (SOUTH): 16.4m (W–E Time) × 6.2m (N–S Maturity) × 3.1m Monumental Yield Curve
  // Shifted East for a generous 6m West arrival foyer and clean North-aisle sightlines
  const ycU = 24.0;
  const ycV = 31.8;
  const yc = buildCenterYieldCurve(data.yieldCurve, renderer);
  yc.group.position.set(ycU, 0, ycV);
  room.group.add(yc.group);
  block(ycU, ycV, yc.w + 0.25, yc.d + 0.25);
  k.shadow(ycU, ycV, yc.w, yc.d);

  // Curatorial wall panel positioned near the West entry on the north exhibition wall
  const ycWall = buildYieldCurveWallText(renderer);
  ycWall.position.set(14.2, 2.35, 22.72);
  room.group.add(ycWall);

  // LEG 2 (EAST): Phillips Curve: The Eras Tour — 4 Monumental 7.2m × 4.65m Glass Walls
  // Spaced 6.0m apart down the center of the 14m-wide East Leg (u = 32.7)
  const longPts = data.phillips.longPoints ?? data.phillips.points;
  const glassU = 32.7;
  const paneVs = [13.5, 7.5, 1.5, -4.5];

  ERAS.forEach((era, i) => {
    const vz = paneVs[i];
    const pane = buildPhillipsEraGlass(longPts, era, renderer, i === ERAS.length - 1);
    pane.group.position.set(glassU, 0, vz);
    pane.group.rotation.y = 0;
    room.group.add(pane.group);
    block(glassU, vz, pane.w + 0.16, pane.d + 0.16);
    k.shadow(glassU, vz, pane.w, pane.d);
  });

  // Optical Alignment Viewing Bench at the South approach (v = 19.6)
  // Sitting or standing here aligns all 4 giant panes into the tangled 70-year cloud.
  const benchV = 19.6;
  const benchW = 3.6;
  const benchD = 0.72;
  const basaltBench = standard(0x2d3034, { roughness: 0.76, metalness: 0.14 });
  const seat = k.seat(glassU, benchV, benchW, benchD, Math.PI, 0, true);
  block(glassU, benchV, benchW, benchD);
  k.shadow(glassU, benchV, benchW, benchD);

  for (const [w, h, d, y, mat] of [
    [benchW - 0.36, 0.26, 0.48, 0.13, m.bronze],
    [benchW, 0.19, benchD, 0.355, basaltBench],
  ]) {
    const mesh = k.add(new RoundedBoxGeometry(w, h, d, 2, 0.014), mat, glassU, y, benchV);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.seat = seat;
  }

  // Subtle inlaid brass floor alignment marker clearly in front of the bench (approach side)
  const alignLabel = floorInlay(
    renderer,
    "OPTICAL ALIGNMENT  ·  LOOK NORTH TO COLLAPSE ALL FOUR ERAS",
    4.6,
    0.26,
    "center",
    44,
  );
  alignLabel.position.set(glassU, 0.042, benchV + 1.05);
  room.group.add(alignLabel);

  // Main Phillips Curve intro panel at the beginning of the East Leg (aligned with bench)
  const phillipsIntro = buildPhillipsIntroPanel(renderer);
  phillipsIntro.position.set(26.22, 2.65, benchV);
  phillipsIntro.rotation.y = Math.PI / 2;
  room.group.add(phillipsIntro);

  // Individual era wall panels on the West Wall, each lined up directly with its glass monolith
  ERAS.forEach((era, i) => {
    const eraPanel = buildPhillipsEraPanel(era, i, renderer);
    eraPanel.position.set(26.22, 2.65, paneVs[i]);
    eraPanel.rotation.y = Math.PI / 2;
    room.group.add(eraPanel);
  });

  // Monumental "Phillips Curve: The Equation Eras" panel on the North Closure Wall (v = -18)
  const equationsWall = buildPhillipsEquationsWall(renderer);
  equationsWall.position.set(32.7, 3.15, -17.78);
  room.group.add(equationsWall);
}
