import * as T from "three";
import { mats as m, standard, canvas } from "../materials";
import { atriumMaterials } from "./atrium";
import { bench } from "./furniture";

let cache;
function loadBeveridge() {
  return (cache ??= fetch("./exhibits/beveridge-wall.json").then((r) =>
    r.json(),
  ));
}

// Build the Kimbell concrete barrel-vault shell for JOLTS using GDP-grade PBR surfaces
// (clean of the old narrow partition) + the Recessed Charcoal-Basalt Constellation Wall.
export async function joltsGallery(k, r, renderer, art, vaultFn, opening) {
  const pbr = await atriumMaterials(renderer);
  const { box } = k;
  const W = r.w / 2, // 8
    D = r.d, // 20
    R = W / 2; // 4

  const stoneMat = pbr.floor.clone();
  stoneMat.color.setHex(0xf5e9d7);
  stoneMat.userData.shellFinish = "stone";
  const floorMat = pbr.floor.clone();
  floorMat.color.setHex(0xffffff);
  floorMat.userData.shellFinish = "floor";
  const concreteMat = pbr.cement.clone();
  concreteMat.color.setHex(0xe5dfd4);
  concreteMat.side = T.DoubleSide;
  concreteMat.userData.shellFinish = "cement";

  // Honed warm travertine floor + three perimeter walls
  box(floorMat, 0, -0.1, D / 2, r.w + 0.2, 0.2, D + 0.2);
  box(stoneMat, -W - 0.1, 2.25, D / 2, 0.2, 4.5, D);
  box(stoneMat, W + 0.1, 2.25, D / 2, 0.2, 4.5, D);
  box(stoneMat, 0, 2.25, D + 0.1, r.w + 0.2, 4.5, 0.2);

  // Twin Kimbell concrete barrel vaults (leaving the 1.08m central skylight slit open)
  for (const cx of [-R, R]) {
    for (const [startA, endA] of [
      [0, Math.PI / 2 - 0.14],
      [Math.PI / 2 + 0.14, Math.PI],
    ]) {
      const segs = 18;
      const geo = new T.BufferGeometry();
      const verts = [],
        uvs = [],
        idx = [];
      for (let i = 0; i <= segs; i++) {
        const t = startA + ((endA - startA) * i) / segs;
        const x = cx + R * Math.cos(t);
        const y = 4.5 + 2.5 * Math.sin(t);
        verts.push(x, y, 0, x, y, D);
        const u = (i / segs) * 2.5;
        uvs.push(u, 0, u, D / 3);
        if (i < segs) {
          const a = i * 2,
            b = a + 1,
            c = a + 2,
            d = a + 3;
          idx.push(a, b, c, b, d, c);
        }
      }
      geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
      geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, concreteMat);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      r.group.add(mesh);
    }
  }

  // Standard Kimbell lunette, skylight baffles, concrete ribs, and vault area lights
  vaultFn(k, r, opening);

  // Span the first two bays just in front of the projecting concrete rib.
  const { relief } = await import("./employment-relief.js");
  await relief(r.mounts[0], r, renderer, 1, 4, 7.38, 0.24);
  // Keep the five smaller charts inside the remaining structural bays.
  // (vault ribs sit at z = 0, 4, 8, 12, 16, 20; bays center at 6, 10, 14)
  const allCharts = r.mounts ?? r.charts;
  const zSlots = [6.0, 10.0, 14.0];
  allCharts.slice(0, 6).forEach((c, i) => {
    if (!c || i === 0) return;
    const isLeft = i < 3;
    art(i, isLeft ? W - 0.14 : -W + 0.14, zSlots[i % 3], isLeft ? -Math.PI / 2 : Math.PI / 2, 2.42);
  });

  await beveridgeWall(k, r, renderer);
}

// Recessed Charcoal-Basalt Constellation Wall for the JOLTS gallery.
// Driven by real monthly BLS JOLTS (JTS000000000000000JOR) x CPS (LNS14000000).
export async function beveridgeWall(k, r, renderer) {
  const data = await loadBeveridge();
  const valid = data.points.filter(p => p.u != null && p.o != null);
  const lastDate = valid.at(-1).date;
  const month = date => new Date(date).toLocaleDateString("en-US", {month:"short",year:"numeric",timeZone:"UTC"});
  const { box, block, add, shade } = k;
  const zc = 10.2;
  const monoW = 6.4,
    monoH = 4.35,
    monoD = 0.62;
  const frame = 0.46;
  const innerW = monoW - 2 * frame,
    innerH = monoH - 2 * frame;

  // Freestanding honed travertine monolith framing the recessed basalt panel
  box(m.stone, 0, frame / 2, zc, monoW, frame, monoD);
  box(m.stone, 0, monoH - frame / 2, zc, monoW, frame, monoD);
  for (const s of [-1, 1]) {
    box(m.stone, s * (monoW / 2 - frame / 2), monoH / 2, zc, frame, innerH, monoD);
  }
  // Solid rear travertine backing so the monolith reads cleanly from behind
  box(m.stone, 0, monoH / 2, zc + 0.08, innerW, innerH, monoD - 0.16);
  // Subtle bronze shadow-gap plinth at floor
  box(m.bronze, 0, 0.04, zc, monoW + 0.04, 0.08, monoD + 0.04);
  block(0, zc, monoW, monoD);
  shade(0, zc, monoW + 0.9, monoD + 0.9);

  // Recessed matte charcoal-basalt panel on the front (-Z) face
  const basalt = standard(0x1f2224, { roughness: 0.92, metalness: 0.04 });
  const faceZ = zc - monoD / 2 + 0.09;
  box(basalt, 0, monoH / 2, faceZ + 0.02, innerW, innerH, 0.04);
  // Slim bronze inner reveal trim
  for (const s of [-1, 1]) {
    box(m.bronze, s * (innerW / 2 - 0.015), monoH / 2, faceZ - 0.01, 0.03, innerH, 0.08);
    box(m.bronze, 0, monoH / 2 + s * (innerH / 2 - 0.015), faceZ - 0.01, innerW, 0.03, 0.08);
  }

  // High-resolution engraved architectural typography & axes overlay on the basalt face
  const W = 2048,
    H = Math.round((W * innerH) / innerW);
  const ctx = canvas(W, H);
  ctx.clearRect(0, 0, W, H);

  const padL = 220,
    padR = 130,
    padT = 220,
    padB = 190;
  const plotW = W - padL - padR,
    plotH = H - padT - padB;
  const uMin = 2.8,
    uMax = 15.6;
  const oMin = 1.2,
    oMax = 8.0;
  const toPxX = (u) => padL + ((u - uMin) / (uMax - uMin)) * plotW;
  const toPxY = (o) => padT + (1 - (o - oMin) / (oMax - oMin)) * plotH;

  // Title & source
  ctx.fillStyle = "#d8be8f";
  ctx.font = '500 62px Georgia, "Times New Roman", serif';
  ctx.textAlign = "left";
  ctx.fillText("THE BEVERIDGE CURVE", padL, 118);

  ctx.fillStyle = "rgba(216,190,143,0.72)";
  ctx.font = '400 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(
    `Monthly job openings rate vs. unemployment rate, ${month(valid[0].date)} – ${month(lastDate)} · BLS JOLTS & CPS (SA)`,
    padL,
    162,
  );

  // Minimal brass axes
  ctx.strokeStyle = "rgba(205,176,122,0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + plotH);
  ctx.lineTo(padL + plotW, padT + plotH);
  ctx.stroke();

  // Subtle grid ticks & labels
  ctx.fillStyle = "rgba(216,190,143,0.75)";
  ctx.font = '400 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  for (const u of [4, 6, 8, 10, 12, 14]) {
    const px = toPxX(u);
    ctx.beginPath();
    ctx.moveTo(px, padT + plotH);
    ctx.lineTo(px, padT + plotH + 12);
    ctx.stroke();
    ctx.fillText(u + "%", px, padT + plotH + 46);
  }
  ctx.fillText("Unemployment rate", padL + plotW / 2, padT + plotH + 98);

  ctx.textAlign = "right";
  for (const o of [2, 4, 6, 8]) {
    const py = toPxY(o);
    ctx.beginPath();
    ctx.moveTo(padL - 12, py);
    ctx.lineTo(padL, py);
    ctx.stroke();
    ctx.fillText(o + "%", padL - 22, py + 9);
  }
  ctx.save();
  ctx.translate(padL - 115, padT + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillText("Job openings rate", 0, 0);
  ctx.restore();

  // Era legend (distinct saturated colors matching the backlit dots)
  const legend = [
    ["2000–2019", "#d4943a"],
    ["2020–2024", "#e35a36"],
    ["2025–"+lastDate.slice(0,4), "#22cfc6"],
  ];
  let lx = W - padR;
  ctx.textAlign = "right";
  ctx.font = '500 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  for (let i = legend.length - 1; i >= 0; i--) {
    const [text, color] = legend[i];
    ctx.fillStyle = "rgba(216,190,143,0.82)";
    ctx.fillText(text, lx, 114);
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx - tw - 16, 106, 7, 0, Math.PI * 2);
    ctx.fill();
    lx -= tw + 54;
  }

  // Key milestone year labels positioned at real observations
  const milestones = {
    "2001-03-01": ["2001", -18, 34],
    "2009-10-01": ["2009", 18, 32],
    "2019-12-01": ["2019", -18, -22],
    "2020-04-01": ["Apr 2020", 12, -22],
    "2022-03-01": ["2022", 24, -14],
    [lastDate]: [month(lastDate), 26, 8],
  };
  ctx.font = '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  for (const p of data.points) {
    if (!milestones[p.date] || p.u == null || p.o == null) continue;
    const [txt, dx, dy] = milestones[p.date];
    const px = toPxX(p.u),
      py = toPxY(p.o);
    ctx.fillStyle = p.date === lastDate ? "#fff0c4" : "rgba(226,204,162,0.9)";
    ctx.textAlign = dx < 0 ? "right" : "left";
    ctx.fillText(txt, px + dx, py + dy);
  }

  const labelTex = new T.CanvasTexture(ctx.canvas);
  labelTex.colorSpace = T.SRGBColorSpace;
  labelTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const overlay = new T.Mesh(
    new T.PlaneGeometry(innerW, innerH),
    new T.MeshBasicMaterial({ map: labelTex, transparent: true }),
  );
  overlay.position.set(0, monoH / 2, faceZ - 0.004);
  overlay.rotation.y = Math.PI; // faces -Z (toward visitor entering from court)
  r.group.add(overlay);

  // Map data (u, o) into 3D coordinates on the front (-Z) face
  // Note: looking from -Z toward +Z, left is +X and right is -X in local coords!
  // Let's verify: JOLTS has turn = 0, court door at z = 0, visitor walks toward +Z.
  // Looking in +Z direction: right-hand side is -X, left-hand side is +X!
  // Wait: in right-handed Three.js (Y up), camera looking +Z has right = (-1, 0, 0) and left = (+1, 0, 0).
  // And overlay rotated by PI around Y maps canvas x=0 (left) to +innerW/2 and x=W (right) to -innerW/2!
  const toWorldX = (u) => innerW / 2 - (toPxX(u) / W) * innerW;
  const toWorldY = (o) => monoH / 2 + innerH / 2 - (toPxY(o) / H) * innerH;

  // Only connect consecutive calendar months, even when a row is absent.
  const serial = p => Number(p.date.slice(0,4))*12 + Number(p.date.slice(5,7));

  // Ultra-fine hairline brass connecting path
  const linePts = valid.map(
    (p) => new T.Vector3(toWorldX(p.u), toWorldY(p.o), faceZ - 0.008),
  );
  const segments = [];
  for(let i=1;i<valid.length;i++)
    if(serial(valid[i]) === serial(valid[i-1])+1) segments.push(linePts[i-1],linePts[i]);
  const pathLine = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(segments),
    new T.LineBasicMaterial({
      color: 0xb7965c,
      transparent: true,
      opacity: 0.48,
    }),
  );
  r.group.add(pathLine);

  // Instanced brass bezels & backlit monthly pin-lights
  const count = valid.length;
  const bezelGeo = new T.RingGeometry(0.015, 0.024, 14);
  const bezelMat = new T.MeshStandardMaterial({
    color: 0xc29e61,
    roughness: 0.35,
    metalness: 0.85,
  });
  const bezels = new T.InstancedMesh(bezelGeo, bezelMat, count);

  const dotGeo = new T.CircleGeometry(0.019, 14);
  const dotMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const dots = new T.InstancedMesh(dotGeo, dotMat, count);

  const glowGeo = new T.CircleGeometry(0.048, 16);
  const glowCanvas = canvas(64, 64);
  const g = glowCanvas.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,0.55)");
  g.addColorStop(0.5, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  glowCanvas.fillStyle = g;
  glowCanvas.fillRect(0, 0, 64, 64);
  const glowTex = new T.CanvasTexture(glowCanvas.canvas);
  const glowMat = new T.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const glows = new T.InstancedMesh(glowGeo, glowMat, count);

  const dummy = new T.Object3D();
  const color = new T.Color();
  const eraColors = {
    e2000: 0xd4943a, // warm muted amber-gold (2000–2019)
    e2020: 0xe35a36, // vivid coral-terracotta (2020–2024 COVID shock & peak)
    e2025: 0x22cfc6, // luminous cyan-teal (2025–2026 current regime)
  };

  for (let i = 0; i < count; i++) {
    const p = valid[i];
    const x = toWorldX(p.u),
      y = toWorldY(p.o);
    dummy.position.set(x, y, faceZ - 0.011);
    dummy.rotation.set(0, Math.PI, 0);
    const scale = i === count - 1 ? 1.65 : p.era === "e2025" ? 1.25 : p.era === "e2020" ? 1.08 : 0.86;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    bezels.setMatrixAt(i, dummy.matrix);

    dummy.position.z = faceZ - 0.013;
    dummy.updateMatrix();
    dots.setMatrixAt(i, dummy.matrix);

    dummy.position.z = faceZ - 0.015;
    dummy.scale.setScalar(i === count - 1 ? 2.2 : p.era === "e2025" ? 1.35 : 0.95);
    dummy.updateMatrix();
    glows.setMatrixAt(i, dummy.matrix);

    color.setHex(eraColors[p.era] ?? 0xd4943a);
    if (p.era === "e2000" && p.date < "2008-01-01") color.setHex(0xb5864c);
    dots.setColorAt(i, color);
    glows.setColorAt(i, color);
  }
  bezels.instanceMatrix.needsUpdate = true;
  dots.instanceMatrix.needsUpdate = true;
  glows.instanceMatrix.needsUpdate = true;
  dots.instanceColor.needsUpdate = true;
  glows.instanceColor.needsUpdate = true;
  r.group.add(bezels, dots, glows);

  // Subtle glowing beacon halo on the latest month (Oct 2026)
  const latest = valid[count - 1];
  const beacon = new T.Mesh(
    new T.RingGeometry(0.032, 0.048, 24),
    new T.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.9,
      side: T.DoubleSide,
    }),
  );
  beacon.position.set(toWorldX(latest.u), toWorldY(latest.o), faceZ - 0.016);
  beacon.rotation.y = Math.PI;
  r.group.add(beacon);

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const prevAnimate = r.animate;
  r.animate = (t, cam) => {
    prevAnimate?.(t, cam);
    if (!reduced) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.2);
      beacon.scale.setScalar(0.95 + 0.18 * Math.sin(t * 2.2));
      beacon.material.opacity = 0.55 + 0.4 * pulse;
    }
  };

  // Dedicated warm gallery wash light aimed gently at the monolith
  k.light(0, 4.7, zc - 2.2, 5.2, 1.4, 2.2, 0xfff3de);

  // Slender dark-bronze and warm-oak viewing bench in front of the Beveridge Curve
  bench(k, 0, zc - 2.8, 2.4, m.oak, 0, false);
}
