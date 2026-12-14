import * as T from "three";
import { mats as m, standard, canvas } from "../materials";

let cache;
function loadLaborShare() {
  return (cache ??= fetch("./exhibits/labor-share-wall.json").then((r) =>
    r.json(),
  ));
}

// Monumental split-material architectural wall for Prices & Productivity (River Gallery).
// 319 vertical fluted walnut ribs (Labor's share) capped by a cast-bronze horizon curve
// beneath honed travertine (Capital's share), driven by real BLS quarterly data (1947–2026).
export async function laborShareWall(k, r, renderer, pbr) {
  const data = await loadLaborShare();
  const { box } = k;
  const pts = data.quarterly; // [[year, quarter, pct], ...]
  const n = pts.length;

  // Mounted along the +X wall (visitor's LEFT when walking from court door toward river)
  const wallX = r.w / 2 - 0.14;
  const zStart = 2.4,
    zEnd = 16.4;
  const spanZ = zEnd - zStart;
  const plinthH = 0.42;
  const wallH = 4.95;

  // Monolithic honed travertine upper & backing wall
  const stoneMat = pbr ? pbr.floor.clone() : m.stone;
  if (pbr) stoneMat.color.setHex(0xf3e7d6);
  box(stoneMat, wallX + 0.05, wallH / 2, (zStart + zEnd) / 2, 0.1, wallH, spanZ + 0.4);

  // Continuous dark-bronze datum plinth along the base
  box(m.bronze, wallX - 0.055, plinthH / 2, (zStart + zEnd) / 2, 0.11, plinthH, spanZ + 0.1);

  // Map quarterly index -> Z (1947 on left/near door zStart, 2026 on right/near river zEnd)
  // Map percent [48% .. 70%] -> Y [plinthH .. 3.88]
  const pMin = 48,
    pMax = 70;
  const yBase = plinthH,
    yTop = 3.88;
  const toZ = (i) => zStart + .68 + ((i + 0.5) / n) * (spanZ-.68);
  const toY = (pct) => yBase + ((pct - pMin) / (pMax - pMin)) * (yTop - yBase);

  // 319 instanced vertical fluted smoked-walnut ribs rising from the bronze plinth
  const ribPitch = (spanZ-.68) / n;
  const ribW = ribPitch * 0.72;
  const ribDepth = 0.075;
  const walnutMat = pbr
    ? pbr.oak.clone()
    : standard(0x6b4228, { roughness: 0.62 });
  if (pbr) {
    walnutMat.color.setHex(0x6e4328);
    walnutMat.roughness = 0.64;
  }

  const ribGeo = new T.BoxGeometry(ribDepth, 1, ribW);
  const ribs = new T.InstancedMesh(ribGeo, walnutMat, n);
  ribs.castShadow = true;
  ribs.receiveShadow = true;
  const dummy = new T.Object3D();
  for (let i = 0; i < n; i++) {
    const h = Math.max(0.08, toY(pts[i][2]) - yBase);
    dummy.position.set(wallX - ribDepth / 2 - 0.005, yBase + h / 2, toZ(i));
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    ribs.setMatrixAt(i, dummy.matrix);
  }
  ribs.instanceMatrix.needsUpdate = true;
  r.group.add(ribs);

  // Continuous cast-bronze undulating horizon curve capping the walnut ribs
  const curvePts = pts.map(
    (p, i) => new T.Vector3(wallX - ribDepth - 0.015, toY(p[2]), toZ(i)),
  );
  const spline = new T.CatmullRomCurve3(curvePts, false, "centripetal", 0.25);
  const tube = new T.Mesh(
    new T.TubeGeometry(spline, n * 2, 0.026, 8, false),
    standard(0x4a3525, { roughness: 0.34, metalness: 0.78 }),
  );
  tube.castShadow = true;
  r.group.add(tube);

  // High-resolution architectural typography overlay (title, subtitle, Y-ticks) on upper travertine
  const texW = 2560,
    texH = 920;
  const ctx = canvas(texW, texH);
  ctx.clearRect(0, 0, texW, texH);

  // Facing -X: plane rotated -PI/2 around Y maps canvas x=0 to zStart (left) and x=texW to zEnd (right)
  ctx.fillStyle = "#3a2b1f";
  ctx.font = '600 84px Georgia, "Times New Roman", serif';
  ctx.textAlign = "left";
  ctx.fillText("THE LABOR SHARE", 125, 118);

  ctx.fillStyle = "#5c4938";
  ctx.font = '400 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(
    `Nonfarm business income · Seasonally adjusted · ${data.start} – ${data.end} · BLS (${data.release})`,
    128,
    168,
  );

  ctx.fillText("Quarterly labor share · Scale starts at 48%",128,214);
  // Latest value callout on the far right
  ctx.textAlign = "right";
  ctx.fillStyle = "#0f5c6e";
  ctx.font = '600 64px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(`${data.latest.toFixed(1)}%`, texW - 60, 128);
  ctx.fillStyle = "#5c4938";
  ctx.font = '400 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(data.end, texW - 60, 166);

  // Minimal left percentage axis & ticks (50%, 60%, 70%)
  const toCanvasY = (yWorld) => ((wallH - yWorld) / wallH) * texH;
  ctx.strokeStyle = "#4a3525";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(96, toCanvasY(toY(70)));
  ctx.lineTo(96, toCanvasY(toY(48)));
  ctx.stroke();

  ctx.fillStyle = "#3a2b1f";
  ctx.font = '500 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = "right";
  for (const pct of [48, 55, 60, 65, 70]) {
    const cy = toCanvasY(toY(pct));
    ctx.beginPath();
    ctx.moveTo(78, cy);
    ctx.lineTo(96, cy);
    ctx.stroke();
    ctx.fillText(pct + "%", 90, cy + (pct===48 ? -6 : 11), 80);
  }

  const labelTex = new T.CanvasTexture(ctx.canvas);
  labelTex.colorSpace = T.SRGBColorSpace;
  labelTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const labelPlane = new T.Mesh(
    new T.PlaneGeometry(spanZ + 0.4, wallH),
    new T.MeshBasicMaterial({ map: labelTex, transparent: true }),
  );
  labelPlane.position.set(wallX - 0.014, wallH / 2, (zStart + zEnd) / 2);
  labelPlane.rotation.y = -Math.PI / 2;
  r.group.add(labelPlane);

  // Engraved bronze decade labels on the base plinth
  const pW = 2048,
    pH = 128;
  const pCtx = canvas(pW, pH);
  pCtx.clearRect(0, 0, pW, pH);
  pCtx.fillStyle = "#d9be8c";
  pCtx.font = '500 44px Georgia, "Times New Roman", serif';
  pCtx.textAlign = "center";
  for (let i = 0; i < n; i++) {
    const [yr, q] = pts[i];
    if (q === 1 && yr % 10 === 0) {
      const px = (toZ(i)-zStart)/spanZ * pW;
      pCtx.fillText(String(yr), px, 82);
    }
  }
  const plinthTex = new T.CanvasTexture(pCtx.canvas);
  plinthTex.colorSpace = T.SRGBColorSpace;
  plinthTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const plinthPlane = new T.Mesh(
    new T.PlaneGeometry(spanZ, plinthH),
    new T.MeshBasicMaterial({ map: plinthTex, transparent: true }),
  );
  plinthPlane.position.set(wallX - 0.112, plinthH / 2, (zStart + zEnd) / 2);
  plinthPlane.rotation.y = -Math.PI / 2;
  r.group.add(plinthPlane);
}
