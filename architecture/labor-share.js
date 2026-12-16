import * as T from "three";
import { mats as m, standard, basic, ink, canvas } from "../materials";

let cache;
function loadLaborShare() {
  return (cache ??= fetch("./exhibits/labor-share-wall.json").then((r) =>
    r.json(),
  ));
}

function wrapLines(ctx, text, x, y, maxW, lineH) {
  const words = text.split(/\s+/);
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineH;
  }
  return y;
}

function buildNorthWallText(data, renderer) {
  const w = 1600,
    h = 1230;
  const ctx = canvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Subtle bronze/walnut accent rule inlaid above the heading
  ctx.fillStyle = "#8c4e27";
  ctx.fillRect(68, 64, 112, 8);

  // Title
  ctx.fillStyle = "#241a12";
  ctx.textAlign = "left";
  ctx.font = '600 78px Georgia, "Times New Roman", serif';
  ctx.fillText("THE LABOR SHARE", 68, 162);

  // Metadata subtitle
  ctx.fillStyle = "#5c4938";
  ctx.font =
    '500 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  ctx.fillText(
    "Nonfarm business income · Quarterly · Seasonally adjusted",
    68,
    218,
  );
  ctx.fillText(`${data.start} – ${data.end} · BLS (${data.release})`, 68, 256);

  // Thin carved divider hairline
  ctx.strokeStyle = "rgba(58, 43, 31, 0.22)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(68, 294);
  ctx.lineTo(w - 68, 294);
  ctx.stroke();

  // Curatorial description carved/set directly onto the inlaid travertine
  ctx.fillStyle = "#332519";
  ctx.font = '400 41px Georgia, "Times New Roman", serif';
  let y = 372;
  y = wrapLines(
    ctx,
    "Each vertical walnut rib marks one quarter of labor’s share of nonfarm business income, traced along the top by the cast-bronze edge.",
    68,
    y,
    w - 136,
    58,
  );

  y += 30;
  ctx.fillStyle = "#1d140d";
  ctx.font = '600 44px Georgia, "Times New Roman", serif';
  y = wrapLines(
    ctx,
    "This is wood that was steady for half a century, and is now being burnt to a crisp.",
    68,
    y,
    w - 136,
    60,
  );

  y += 28;
  ctx.fillStyle = "#332519";
  ctx.font = '400 40px Georgia, "Times New Roman", serif';
  y = wrapLines(
    ctx,
    "From 1950 through 1999, workers received about 63 cents of every dollar, never once falling below 60%. Starting in 2000, the char spreads across the grain. Even through temporary rebounds, the share kept sliding, down to " +
      `${data.latest.toFixed(1)}% in ${data.end}, the lowest reading in the series.`,
    68,
    y,
    w - 136,
    56,
  );

  // Material legend swatches
  y += 38;
  ctx.fillStyle = "#9d5a30";
  ctx.fillRect(68, y - 30, 34, 34);
  ctx.fillStyle = "#2b1f16";
  ctx.font =
    '600 30px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  ctx.fillText("1947–1999  Steady walnut", 118, y - 2);

  ctx.fillStyle = "#1b1614";
  ctx.fillRect(600, y - 30, 34, 34);
  ctx.strokeStyle = "#4a3b30";
  ctx.lineWidth = 2;
  ctx.strokeRect(600, y - 30, 34, 34);
  ctx.fillStyle = "#2b1f16";
  ctx.fillText("2000–2026  Charred wood", 650, y - 2);

  // Scale note
  ctx.fillStyle = "#5c4938";
  ctx.font =
    '500 27px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
  ctx.fillText(
    "Scale starts at 48%; wood height marks the rate, not total income.",
    68,
    h - 56,
    w - 136,
  );

  return new T.Mesh(
    new T.PlaneGeometry(2.5, 1.92),
    basic(0xffffff, {
      map: ink(ctx, renderer),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
}

// Monumental split-material 3D architectural relief for Prices & Productivity (River Gallery).
// Separate curatorial description panel to the north (+X wall near entrance), followed by a
// deeply projecting honed-travertine monolith, cantilevered bronze datum plinth, and 319 deep
// 3D fluted walnut ribs (steady through 1999, charred to a crisp post-2000) capped by a cast-bronze
// horizon rail driven by real BLS quarterly data (1947–2026).
export async function laborShareWall(k, r, renderer, pbr) {
  const data = await loadLaborShare();
  const { box, block, shade } = k;
  const pts = data.quarterly; // [[year, quarter, pct], ...]
  const n = pts.length;

  const wallFaceX = r.w / 2; // +8.0 (inner face of concrete East wall)
  const stoneMat = pbr ? pbr.floor.clone() : m.stone;
  if (pbr) stoneMat.color.setHex(0xf3e7d6);

  // --- 1. Flush-Inlaid Honed Travertine Tablet on the North Concrete Wall ---
  const tabletZ = 1.75;
  const tabletY = 2.02;
  const tabletW = 2.5;
  const tabletH = 1.92;
  // Subtle recessed kerf/shadow joint cut into the concrete (not a thick picture frame)
  box(m.bronze, wallFaceX - 0.005, tabletY, tabletZ, 0.01, tabletH + 0.028, tabletW + 0.028);
  // Honed travertine slab inlaid nearly flush into the concrete wall
  box(stoneMat, wallFaceX - 0.012, tabletY, tabletZ, 0.024, tabletH, tabletW);
  const descWall = buildNorthWallText(data, renderer);
  descWall.position.set(wallFaceX - 0.026, tabletY, tabletZ);
  descWall.rotation.y = -Math.PI / 2;
  r.group.add(descWall);

  // --- 2. Monumental 3D Labor Share Relief to the South of the Panel ---
  // Clean 0.72m poured-concrete separation between panel (ends z=2.81) and monolith (starts z=3.50)
  const zStart = 3.68,
    zEnd = 17.32;
  const spanZ = zEnd - zStart;
  const midZ = (zStart + zEnd) / 2;
  const slabSpanZ = spanZ + 0.36; // z = 3.50 .. 17.50
  const plinthH = 0.44;
  const wallH = 4.92;

  // Deep architectural projection off the concrete wall
  const revealDepth = 0.05;
  const slabDepth = 0.24;
  const slabFrontX = wallFaceX - revealDepth - slabDepth; // 7.71

  // Recessed dark shadow-reveal neck behind the travertine monolith
  box(
    m.bronze,
    wallFaceX - revealDepth / 2,
    (wallH - 0.14) / 2,
    midZ,
    revealDepth,
    wallH - 0.14,
    slabSpanZ - 0.16,
  );

  // Deep honed-travertine monolith standing proud of the concrete wall
  box(
    stoneMat,
    slabFrontX + slabDepth / 2,
    wallH / 2,
    midZ,
    slabDepth,
    wallH,
    slabSpanZ,
  );

  // Crisp bronze architectural reveal strips on the north, south, and top edges of the monolith
  box(
    m.bronze,
    slabFrontX + slabDepth / 2,
    wallH + 0.018,
    midZ,
    slabDepth + 0.02,
    0.036,
    slabSpanZ + 0.02,
  );
  for (const edgeZ of [midZ - slabSpanZ / 2 - 0.015, midZ + slabSpanZ / 2 + 0.015]) {
    box(m.bronze, slabFrontX + slabDepth / 2, wallH / 2, edgeZ, slabDepth + 0.01, wallH, 0.03);
  }

  // Deep cantilevered cast-bronze datum plinth along the base
  const plinthProj = 0.36; // projects 36cm proud of the travertine face (65cm total off concrete wall)
  const plinthFrontX = slabFrontX - plinthProj; // 7.35
  const plinthSpanZ = slabSpanZ + 0.08;
  // Recessed toe-kick shadow base
  box(
    m.bronze,
    plinthFrontX + (plinthProj + slabDepth) / 2 + 0.03,
    0.03,
    midZ,
    plinthProj + slabDepth - 0.06,
    0.06,
    plinthSpanZ - 0.08,
  );
  // Main bronze plinth body
  box(
    m.bronze,
    plinthFrontX + (plinthProj + slabDepth) / 2,
    0.235,
    midZ,
    plinthProj + slabDepth,
    0.35,
    plinthSpanZ,
  );
  // Stepped top datum lip supporting the walnut ribs
  box(
    m.bronze,
    plinthFrontX - 0.01 + (plinthProj + slabDepth + 0.02) / 2,
    plinthH - 0.016,
    midZ,
    plinthProj + slabDepth + 0.02,
    0.032,
    plinthSpanZ + 0.03,
  );

  // Floor grounding contact shadow and visitor collision barrier for the protruding plinth
  shade(plinthFrontX + 0.16, midZ, 0.92, plinthSpanZ + 0.65);
  block(
    wallFaceX - (revealDepth + slabDepth + plinthProj) / 2,
    midZ,
    revealDepth + slabDepth + plinthProj + 0.12,
    plinthSpanZ + 0.2,
  );

  // Map quarterly index -> Z (1947 on north/left zStart, 2026 on south/right zEnd)
  // Map percent [48% .. 70%] -> Y [plinthH .. 4.00]
  const pMin = 48,
    pMax = 70;
  const yBase = plinthH,
    yTop = 4.0;
  const toZ = (i) => zStart + 0.64 + ((i + 0.5) / n) * (spanZ - 0.72);
  const toY = (pct) => yBase + ((pct - pMin) / (pMax - pMin)) * (yTop - yBase);

  // 319 deep 3D sculpted walnut ribs rising from the bronze plinth.
  // Each rib has 4 outward-facing 3D planes (front, north flute, south flute, top cap)
  // mapped directly to the procedural wood/char diffuse, bump, roughness, and ember maps.
  const ribPitch = (spanZ - 0.72) / n;
  const ribW = ribPitch * 0.72; // 28% physical shadow flute between adjacent quarterly ribs
  const baseRibDepth = 0.27; // deep 27cm architectural fin projection

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const ribDepths = new Float32Array(n);

  let vCount = 0;
  function pushQuad(p0, p1, p2, p3, nx, ny, nz, u0, u1, v0, v1) {
    positions.push(
      p0[0], p0[1], p0[2],
      p1[0], p1[1], p1[2],
      p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2],
    );
    for (let k = 0; k < 4; k++) normals.push(nx, ny, nz);
    uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    indices.push(vCount, vCount + 1, vCount + 2, vCount, vCount + 2, vCount + 3);
    vCount += 4;
  }

  let depthSeed = 1947;
  const depthRand = () =>
    (depthSeed = (depthSeed * 16807) % 2147483647) / 2147483647;

  for (let i = 0; i < n; i++) {
    const [year, q, pct] = pts[i];
    const age = Math.max(0, year + (q - 1) / 4 - 2000);
    // Steady full-depth walnut fins before 2000; subtle charred shrinkage/relief post-2000
    const charShrink = age > 0 ? Math.min(0.055, age * 0.0022) : 0;
    const jitter = (depthRand() - 0.5) * (age > 0 ? 0.022 : 0.006);
    const depth = Math.max(0.18, baseRibDepth - charShrink + jitter);
    ribDepths[i] = depth;

    const h = Math.max(0.08, toY(pct) - yBase);
    const x0 = slabFrontX + 0.004; // embedded slightly into travertine backing
    const x1 = slabFrontX - depth; // proud front face
    const y0 = yBase;
    const y1 = yBase + h;
    const cz = toZ(i);
    const z0 = cz - ribW / 2; // north side
    const z1 = cz + ribW / 2; // south side

    const u0 = (i + 0.08) / n;
    const u1 = (i + 0.92) / n;
    const uSide0 = (i + 0.2) / n;
    const uSide1 = (i + 0.8) / n;

    // Front face (-X)
    pushQuad(
      [x1, y0, z0],
      [x1, y0, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      -1, 0, 0,
      u0, u1, 0, 1,
    );
    // North side face (-Z) — catches entrance daylight and creates strong 3D perspective
    pushQuad(
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y1, z0],
      [x0, y1, z0],
      0, 0, -1,
      uSide0, uSide1, 0, 1,
    );
    // South side face (+Z) — drops into rich shadow flutes
    pushQuad(
      [x1, y0, z1],
      [x0, y0, z1],
      [x0, y1, z1],
      [x1, y1, z1],
      0, 0, 1,
      uSide0, uSide1, 0, 1,
    );
    // Top cap (+Y)
    pushQuad(
      [x1, y1, z0],
      [x1, y1, z1],
      [x0, y1, z1],
      [x0, y1, z0],
      0, 1, 0,
      u0, u1, 0.95, 1,
    );
  }

  const ribGeo = new T.BufferGeometry();
  ribGeo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  ribGeo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  ribGeo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  ribGeo.setIndex(indices);

  const { colorMap, bumpMap, roughMap } = scorchedWoodMaps(pts);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const t of [colorMap, bumpMap, roughMap]) {
    t.anisotropy = maxAniso;
  }

  const ribMesh = new T.Mesh(
    ribGeo,
    standard(0xffffff, {
      map: colorMap,
      bumpMap,
      bumpScale: 0.042,
      roughnessMap: roughMap,
      roughness: 1.0,
      metalness: 0.04,
    }),
  );
  ribMesh.castShadow = true;
  ribMesh.receiveShadow = true;
  r.group.add(ribMesh);

  // Bold cast-bronze undulating horizon rail capping the front/top edge of the walnut ribs
  const curvePts = pts.map(
    (p, i) =>
      new T.Vector3(slabFrontX - ribDepths[i] - 0.012, toY(p[2]) + 0.012, toZ(i)),
  );
  const spline = new T.CatmullRomCurve3(curvePts, false, "centripetal", 0.25);
  const tube = new T.Mesh(
    new T.TubeGeometry(spline, n * 2, 0.036, 10, false),
    standard(0xd89f54, {
      emissive: 0x2a1807,
      roughness: 0.34,
      metalness: 0.68,
    }),
  );
  tube.castShadow = true;
  tube.receiveShadow = true;
  r.group.add(tube);

  // Physical 3D bronze Y-axis bar and tick pins projecting from the travertine slab
  const axisZ = zStart + 0.36;
  const yAxisMin = toY(48);
  const yAxisMax = toY(70);
  box(
    m.bronze,
    slabFrontX - 0.014,
    (yAxisMin + yAxisMax) / 2,
    axisZ,
    0.028,
    yAxisMax - yAxisMin + 0.02,
    0.024,
  );
  for (const pct of [48, 55, 60, 65, 70]) {
    const ty = toY(pct);
    box(m.bronze, slabFrontX - 0.016, ty, axisZ - 0.06, 0.032, 0.022, 0.12);
  }

  // Clean travertine typography overlay: architectural title above the relief,
  // Y-axis labels, subtle horizontal datum lines, and the latest-value endpoint callout.
  const texW = 2560,
    texH = 920;
  const ctx = canvas(texW, texH);
  ctx.clearRect(0, 0, texW, texH);

  // Monumental title over the Labor Share relief
  ctx.fillStyle = "#3a2b1f";
  ctx.font = '600 92px Georgia, "Times New Roman", serif';
  ctx.textAlign = "left";
  ctx.fillText("THE LABOR SHARE", 125, 112);

  const toCanvasY = (yWorld) => ((wallH - yWorld) / wallH) * texH;
  const toCanvasX = (zWorld) =>
    ((zWorld - (midZ - slabSpanZ / 2)) / slabSpanZ) * texW;

  // Subtle horizontal datum hairlines across the travertine
  ctx.strokeStyle = "rgba(74, 53, 37, 0.16)";
  ctx.lineWidth = 2;
  const xLineStart = toCanvasX(axisZ + 0.08);
  const xLineEnd = toCanvasX(zEnd - 0.04);
  for (const pct of [55, 60, 65, 70]) {
    const cy = toCanvasY(toY(pct));
    ctx.beginPath();
    ctx.moveTo(xLineStart, cy);
    ctx.lineTo(xLineEnd, cy);
    ctx.stroke();
  }

  // Crisp left percentage labels next to the 3D bronze ticks
  ctx.fillStyle = "#3a2b1f";
  ctx.font =
    '600 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = "right";
  const tickLabelX = toCanvasX(axisZ - 0.14);
  for (const pct of [48, 55, 60, 65, 70]) {
    const cy = toCanvasY(toY(pct));
    ctx.fillText(pct + "%", tickLabelX, cy + (pct === 48 ? -4 : 11));
  }

  // Latest value callout on the far right (south) above the 2026 endpoint
  ctx.textAlign = "right";
  ctx.fillStyle = "#0f5c6e";
  ctx.font =
    '600 66px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`${data.latest.toFixed(1)}%`, texW - 56, 132);
  ctx.fillStyle = "#5c4938";
  ctx.font =
    '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`${data.end} · Series low`, texW - 56, 174);

  const labelTex = new T.CanvasTexture(ctx.canvas);
  labelTex.colorSpace = T.SRGBColorSpace;
  labelTex.anisotropy = maxAniso;
  const labelPlane = new T.Mesh(
    new T.PlaneGeometry(slabSpanZ, wallH),
    new T.MeshBasicMaterial({ map: labelTex, transparent: true }),
  );
  labelPlane.position.set(slabFrontX - 0.004, wallH / 2, midZ);
  labelPlane.rotation.y = -Math.PI / 2;
  r.group.add(labelPlane);

  // Engraved bronze decade labels on the cantilevered plinth front face
  const pW = 2048,
    pH = 128;
  const pCtx = canvas(pW, pH);
  pCtx.clearRect(0, 0, pW, pH);
  pCtx.fillStyle = "#e3c896";
  pCtx.font = '500 48px Georgia, "Times New Roman", serif';
  pCtx.textAlign = "center";
  for (let i = 0; i < n; i++) {
    const [yr, q] = pts[i];
    if (q === 1 && yr % 10 === 0) {
      const px = ((toZ(i) - (midZ - plinthSpanZ / 2)) / plinthSpanZ) * pW;
      pCtx.fillText(String(yr), px, 84);
    }
  }
  const plinthTex = new T.CanvasTexture(pCtx.canvas);
  plinthTex.colorSpace = T.SRGBColorSpace;
  plinthTex.anisotropy = maxAniso;
  const plinthPlane = new T.Mesh(
    new T.PlaneGeometry(plinthSpanZ, 0.35),
    new T.MeshBasicMaterial({ map: plinthTex, transparent: true }),
  );
  plinthPlane.position.set(plinthFrontX - 0.003, 0.235, midZ);
  plinthPlane.rotation.y = -Math.PI / 2;
  r.group.add(plinthPlane);
}

// Generate paired color, bump, and roughness maps locally, once.
// Time controls the extent of the burn, independently of quarter-to-quarter changes in the share.
function scorchedWoodMaps(pts) {
  const w = pts.length * 10,
    h = 560;
  const gCol = canvas(w, h);
  const gBump = canvas(w, h);
  const gRough = canvas(w, h);

  let seed = 1950;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const colData = gCol.createImageData(w, h);
  const bumpData = gBump.createImageData(w, h);
  const roughData = gRough.createImageData(w, h);

  for (const [i, [year, q]] of pts.entries()) {
    const age = Math.max(0, year + (q - 1) / 4 - 2000);
    const tint = rand() * 26 - 13;
    const phase = rand() * 6;
    for (let u = 0; u < 10; u++) {
      const x = i * 10 + u;
      for (let y = 0; y < h; y++) {
        const grain =
          10 * Math.sin(u * 2.7 + phase + Math.sin(y / 70 + phase) * 2) +
          rand() * 12 -
          6;
        const wood = tint + grain + (u === 0 ? 22 : u === 9 ? -24 : 0);
        const front =
          age * 0.075 -
          y / h +
          0.11 * Math.sin(x / 19) +
          0.065 * Math.sin(x / 4 + y / 72) +
          grain * 0.005;
        const burn = age ? Math.min(1, Math.max(0, front * 3.8)) : 0;
        const scorch = 1 - 0.52 * 4 * burn * (1 - burn);
        const charCell =
          Math.sin(x * 0.45 + Math.sin(y * 0.08) * 2.5) *
          Math.cos(y * 0.14 + phase);
        const ash = 20 + grain * 0.65 + tint * 0.4 + charCell * 9;

        const j = 4 * (y * w + x);

        // Diffuse albedo: warm walnut -> dark smoked scorch -> deep charred crisp charcoal
        colData.data[j] = Math.min(
          255,
          Math.max(0, (176 + wood) * scorch * (1 - burn) + ash * burn),
        );
        colData.data[j + 1] = Math.min(
          255,
          Math.max(0, (102 + wood * 0.8) * scorch * (1 - burn) + ash * 0.93 * burn),
        );
        colData.data[j + 2] = Math.min(
          255,
          Math.max(0, (46 + wood * 0.52) * scorch * (1 - burn) + ash * 0.9 * burn),
        );
        colData.data[j + 3] = 255;

        // Bump height: vertical wood grain ridges + alligator-cracked char texture
        const woodBump = 128 + grain * 5.2;
        const charBump = 112 + charCell * 54 + grain * 2.5;
        const bVal = Math.min(
          255,
          Math.max(0, woodBump * (1 - burn) + charBump * burn),
        );
        bumpData.data[j] = bumpData.data[j + 1] = bumpData.data[j + 2] = bVal;
        bumpData.data[j + 3] = 255;

        // Roughness: satin walnut (~0.50 -> 128) vs matte crisp charcoal (~0.95 -> 244)
        const rVal = Math.min(
          255,
          Math.max(0, (128 - grain * 1.1) * (1 - burn) + 244 * burn),
        );
        roughData.data[j] =
          roughData.data[j + 1] =
          roughData.data[j + 2] =
            rVal;
        roughData.data[j + 3] = 255;
      }
    }
  }

  gCol.putImageData(colData, 0, 0);
  gBump.putImageData(bumpData, 0, 0);
  gRough.putImageData(roughData, 0, 0);

  // Deep char fissures across the post-2000 burnt wood
  const start = pts.findIndex(([year]) => year >= 2000) * 10;
  for (let i = 0; i < 1250; i++) {
    let x = start + rand() * (w - start),
      y = rand() * h;
    if (y / h > (x - start) / 145) continue;
    const lw = rand() * 2.2 + 0.7;
    const ptsCrack = [[x, y]];
    for (let j = 0; j < 5; j++) {
      x += rand() * 7 - 2;
      y += rand() * 13;
      ptsCrack.push([x, y]);
    }

    const strokePath = (ctx, style, width) => {
      ctx.beginPath();
      ctx.moveTo(ptsCrack[0][0], ptsCrack[0][1]);
      for (let k = 1; k < ptsCrack.length; k++)
        ctx.lineTo(ptsCrack[k][0], ptsCrack[k][1]);
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    strokePath(gCol, "#040303cc", lw);
    strokePath(gBump, "#080808", lw * 1.4);
  }

  const colorMap = new T.CanvasTexture(gCol.canvas);
  colorMap.colorSpace = T.SRGBColorSpace;
  const bumpMap = new T.CanvasTexture(gBump.canvas);
  const roughMap = new T.CanvasTexture(gRough.canvas);

  return { colorMap, bumpMap, roughMap };
}
