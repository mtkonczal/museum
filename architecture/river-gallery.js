import * as T from "three";
import { mats as m, standard } from "../materials";
import { atriumMaterials } from "./atrium";
import { pane } from "./glazing";
import { bench } from "./furniture";
import { laborShareWall } from "./labor-share";

// Prices & Productivity — The River Gallery (Option A: board-formed concrete,
// honed travertine, coffered clerestory ceiling, The Labor Share wall, and
// axial bronze-framed glass portal opening onto River Terrace).
export async function riverGallery(k, r, renderer, art, opening) {
  const pbr = await atriumMaterials(renderer);
  const { box, block, light } = k;
  const W = r.w / 2, // 8
    D = r.d, // 19
    H = 6.2;

  const stoneMat = pbr.floor.clone();
  stoneMat.color.setHex(0xf6ead8);
  const floorMat = pbr.floor.clone();
  floorMat.color.setHex(0xffffff);
  const concreteMat = pbr.cement.clone();
  concreteMat.color.setHex(0xe8e2d8);
  const plasterMat = standard(0xf7f3eb, { roughness: 0.9 });

  // Honed warm travertine floor slab with subtle bronze shadow reveals
  box(floorMat, 0, -0.1, D / 2, r.w + 0.2, 0.2, D + 0.2);

  // Outer perimeter walls (left +X behind Labor Share, right -X behind chart alcoves)
  box(concreteMat, W + 0.1, H / 2, D / 2, 0.2, H, D);
  box(concreteMat, -W - 0.1, H / 2, D / 2, 0.2, H, D);

  // Upper concrete clerestory walls above y = 4.85
  box(concreteMat, W - 0.04, 5.55, D / 2, 0.16, 1.4, D);
  box(concreteMat, -W + 0.04, 5.55, D / 2, 0.16, 1.4, D);

  // Right (-X) wall: rhythmic board-formed concrete piers framing 3 recessed white-plaster alcoves
  const pierZs = [0.6, 6.2, 12.2, 18.2];
  box(plasterMat, -W + 0.06, 2.45, D / 2, 0.12, 4.9, D - 0.6);
  // Continuous recessed bronze baseboard shadow gap along right wall
  box(m.bronze, -W + 0.13, 0.06, D / 2, 0.04, 0.12, D - 0.4);
  for (const z of pierZs) {
    box(concreteMat, -W + 0.36, H / 2, z, 0.72, H, 0.56);
    block(-W + 0.36, z, 0.72, 0.56);
  }
  // Travertine lintel spanning across the chart alcoves
  box(stoneMat, -W + 0.34, 4.72, D / 2, 0.68, 0.38, D);

  // Front (court, z = 0) wall: tall bronze-framed glazing flanking the centered doorway
  for (const s of [-1, 1]) {
    const edge = r.door + (s * opening) / 2;
    const outer = s * W;
    const span = Math.abs(outer - edge);
    pane(k, (edge + outer) / 2, 0, span, 4.5);
    box(m.bronze, edge, 2.25, 0, 0.09, 4.5, 0.16);
    box(m.bronze, outer, 2.25, 0, 0.12, 4.5, 0.18);
  }
  box(m.glass, r.door, 3.92, 0, opening, 1.14, 0.05);
  box(m.bronze, 0, 3.36, 0, r.w, 0.09, 0.16);
  box(m.bronze, 0, 4.5, 0, r.w, 0.12, 0.18);
  // Upper concrete frieze above front glazing (visible from Water Court!)
  box(concreteMat, 0, 5.4, 0, r.w + 0.3, 1.8, 0.36);
  box(m.bronze, 0, 6.32, 0, r.w + 0.34, 0.1, 0.42);
  box(stoneMat, 0, 6.5, 0.08, r.w + 0.5, 0.28, 0.62);

  // Rear (river, z = D = 19) wall: tall centered bronze-framed glass portal opening to River Terrace
  const portalHalf = 1.75; // 3.5m clear opening straight onto terrace
  const glassHalf = 3.2; // flanked by full-height sidelights
  for (const s of [-1, 1]) {
    const inner = s * glassHalf;
    const outer = s * W;
    box(concreteMat, (inner + outer) / 2, H / 2, D, Math.abs(outer - inner), H, 0.34);
    block((inner + outer) / 2, D, Math.abs(outer - inner), 0.34);
    // Tall sidelight glass panels flanking the open portal
    box(m.glass, s * ((portalHalf + glassHalf) / 2), 2.35, D, glassHalf - portalHalf, 4.7, 0.04);
    box(m.bronze, s * portalHalf, 2.35, D, 0.09, 4.7, 0.22);
    box(m.bronze, s * glassHalf, 2.35, D, 0.11, 4.7, 0.28);
  }
  // Transom glass & concrete lintel above the river portal
  box(m.glass, 0, 4.05, D, 2 * portalHalf, 1.3, 0.04);
  box(m.bronze, 0, 3.38, D, 2 * glassHalf, 0.09, 0.22);
  box(m.bronze, 0, 4.72, D, 2 * glassHalf + 0.14, 0.12, 0.3);
  box(concreteMat, 0, 5.5, D, 2 * glassHalf + 0.2, 1.48, 0.34);

  // Coffered board-formed concrete clerestory ceiling with recessed daylight bays
  const beamH = 0.68;
  // Two longitudinal concrete spine beams creating a bright central + perimeter skylight rhythm
  for (const x of [-4.2, 0, 4.2]) {
    box(concreteMat, x, H - beamH / 2, D / 2, 0.44, beamH, D);
  }
  for (let z = 0.4; z <= D - 0.2; z += 3.1) {
    box(concreteMat, 0, H - beamH / 2, z, r.w, beamH, 0.42);
  }
  // Translucent bright skylight plane sealing the coffers cleanly
  box(m.sky, 0, H + 0.06, D / 2, r.w + 0.1, 0.06, D + 0.1);

  // Soft museum daylighting from overhead coffers (kept within area-light budget)
  light(0, H - 0.8, 6.2, 11, 6.5, 2.2, 0xfff8ec);
  light(0, H - 0.8, 13.4, 11, 6.5, 2.2, 0xfff8ec);

  // Monumental "The Labor Share" split walnut-rib / travertine wall on the left (+X)
  await laborShareWall(k, r, renderer, pbr);

  // Hang Prices & Productivity charts inside the recessed right-wall (-X) alcoves
  const wallCharts = (r.mounts ?? r.charts).slice(0, 6);
  const bays = [
    [2.1, 4.7],
    [7.9, 10.5],
    [13.9, 16.5],
  ];
  wallCharts.forEach((c, i) => {
    if (!c) return;
    const bay = bays[Math.floor(i / 2)];
    const zPos = bay[i % 2];
    art(i, -W + 0.16, zPos, Math.PI / 2, 2.05);
  });

  // Sculpted warm-oak and travertine center bench facing The Labor Share wall
  k.shade(.4,9.5,1.35,4.5);
  bench(k, 0.4, 9.5, 3.2, m.oak, Math.PI / 2, false);
}
