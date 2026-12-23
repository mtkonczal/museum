import * as T from "three";
import { onApproach } from "../detail";
import { mats as m, standard, random } from "../materials";
import { atriumMaterials } from "./atrium";
import { pane } from "./glazing";

// Employment Cost Index — The Library (Option A: Phillips Exeter / Kahn
// concrete & travertine reading room, flush smoked-walnut bookshelves,
// recessed travertine chart niches, one monumental walnut reading table,
// and an axial bronze-framed glass portal overlooking the East River).
export async function eciLibrary(k, r, renderer, art, opening) {
  const pbr = await atriumMaterials(renderer);
  const { box, block, light, label, shade } = k;
  const W = r.w / 2, // 8
    D = r.d, // 18
    H = 6.2;

  const stoneMat = pbr.floor.clone();
  stoneMat.color.setHex(0xf5e9d7);
  stoneMat.userData.shellFinish = "stone";
  const floorMat = pbr.floor.clone();
  floorMat.color.setHex(0xeadac5);
  floorMat.userData.shellFinish = "floor";
  const concreteMat = pbr.cement.clone();
  concreteMat.color.setHex(0xcab69b);
  concreteMat.userData.shellFinish = "cement";
  const walnutMat = pbr.oak.clone();
  walnutMat.color.setHex(0x563622);
  walnutMat.roughness = 0.62;
  const leatherMat = standard(0x503127, { roughness: 0.55 });
  const plasterMat = standard(0xeee1ce, { roughness: 0.9 });
  plasterMat.userData.shellFinish = "plaster";

  // Honed warm travertine floor slab
  box(floorMat, 0, -0.1, D / 2, r.w + 0.2, 0.2, D + 0.2);

  // Outer perimeter board-formed concrete walls
  box(concreteMat, W + 0.12, H / 2, D / 2, 0.24, H, D);
  box(concreteMat, -W - 0.12, H / 2, D / 2, 0.24, H, D);

  // Upper concrete wall band above bookcases & chart niches (y = 3.85..6.2)
  for (const s of [-1, 1]) {
    box(concreteMat, s * (W - 0.18), 5.02, D / 2, 0.36, 2.35, D);
  }

  // Book colors (restrained museum-library palette: muted linen, slate, walnut, ochre)
  const bookPalette = [0x4c4036, 0x35444d, 0x6b4735, 0x7d6b52, 0x2f3438, 0x5d4c3e].map(
    (c) => standard(c, { roughness: 0.85 }),
  );

  // Side walls: flush smoked-walnut bookshelves flanking a central travertine-trimmed chart niche
  // Niche spans z = 5.2 .. 12.8 (7.6m wide); bookcases span z = 0.8 .. 4.9 and z = 13.1 .. 17.2
  for (const s of [-1, 1]) {
    const faceX = s * (W - 0.36);
    // Bookcase bays (front & rear)
    for (const [z0, z1] of [
      [0.7, 4.9],
      [13.1, 17.3],
    ]) {
      const zMid = (z0 + z1) / 2,
        len = z1 - z0;
      box(walnutMat, s * (W - 0.04), 1.92, zMid, 0.08, 3.84, len);
      // Top, bottom, and intermediate shelves
      for (let y = 0.14; y <= 3.74; y += 0.58) {
        box(walnutMat, s * (W - 0.2), y, zMid, 0.34, 0.055, len);
      }
      // Vertical bookcase dividers
      for (let z = z0; z <= z1 + 0.01; z += len / 3) {
        box(walnutMat, s * (W - 0.2), 1.92, z, 0.36, 3.84, 0.06);
      }
      // Subtle recessed book rows (instanced-feeling neat clusters)
      for (let y = 0.17; y < 3.4; y += 0.58) {
        let bz = z0 + 0.14;
        while (bz < z1 - 0.18) {
          const bw = 0.07 + random() * 0.09;
          const bh = 0.32 + random() * 0.14;
          const mat = bookPalette[Math.floor(random() * bookPalette.length)];
          box(mat, s * (W - 0.18), y + bh / 2, bz, 0.22, bh, bw);
          bz += bw + 0.015;
        }
      }
      block(s * (W - 0.2), zMid, 0.4, len);
    }

    // Central recessed travertine-trimmed exhibition niche (z = 5.0..13.0)
    const nz0 = 5.0,
      nz1 = 13.0,
      nMid = 9.0,
      nLen = nz1 - nz0;
    // White plaster back plane inside niche
    box(plasterMat, s * (W - 0.04), 2.15, nMid, 0.08, 3.4, nLen - 0.24);
    // Travertine surround (sill bench, top lintel, side jambs)
    box(stoneMat, s * (W - 0.22), 0.26, nMid, 0.44, 0.52, nLen);
    box(stoneMat, s * (W - 0.22), 3.76, nMid, 0.44, 0.22, nLen);
    box(stoneMat, s * (W - 0.22), 2.14, nz0 + 0.12, 0.44, 3.12, 0.24);
    box(stoneMat, s * (W - 0.22), 2.14, nz1 - 0.12, 0.44, 3.12, 0.24);
    // Subtle warm niche downlight strip
    box(m.glow, s * (W - 0.24), 3.63, nMid, 0.05, 0.03, nLen - 0.6);
    block(s * (W - 0.22), nMid, 0.44, nLen);
  }

  // Restrained architectural bronze title above the left (+X) exhibition niche
  label("EMPLOYMENT COST INDEX", W - 0.38, 4.24, 9.0, 5.4, 0.34, -Math.PI / 2, "#3a2b1f");

  // Front (Water Court, z = 0) wall: tall bronze-framed glazing flanking centered doorway
  for (const s of [-1, 1]) {
    const edge = r.door + (s * opening) / 2;
    const outer = s * W;
    pane(k, (edge + outer) / 2, 0, Math.abs(outer - edge), 4.5);
    box(m.bronze, edge, 2.25, 0, 0.09, 4.5, 0.16);
    box(m.bronze, outer, 2.25, 0, 0.12, 4.5, 0.18);
  }
  box(m.glass, r.door, 3.92, 0, opening, 1.14, 0.05);
  box(m.bronze, 0, 3.36, 0, r.w, 0.09, 0.16);
  box(m.bronze, 0, 4.5, 0, r.w, 0.12, 0.18);
  // Exterior concrete frieze & stone cornice above front glazing (visible from Water Court!)
  box(concreteMat, 0, 5.4, 0, r.w + 0.3, 1.8, 0.36);
  box(m.bronze, 0, 6.32, 0, r.w + 0.34, 0.1, 0.42);
  box(stoneMat, 0, 6.5, 0.08, r.w + 0.5, 0.28, 0.62);

  // Rear (River Terrace, z = D = 18) wall: tall centered bronze-framed glass portal
  // aligned flush with the River Terrace loggia soffit (y = 4.2m)
  const portalHalf = 1.65;
  const glassHalf = 2.95;
  for (const s of [-1, 1]) {
    const inner = s * glassHalf;
    const outer = s * W;
    box(concreteMat, (inner + outer) / 2, H / 2, D, Math.abs(outer - inner), H, 0.34);
    block((inner + outer) / 2, D, Math.abs(outer - inner), 0.34);
    box(m.glass, s * ((portalHalf + glassHalf) / 2), 2.1, D, glassHalf - portalHalf, 4.2, 0.04);
    box(m.bronze, s * portalHalf, 2.1, D, 0.09, 4.2, 0.22);
    box(m.bronze, s * glassHalf, 2.1, D, 0.11, 4.2, 0.28);
  }
  box(m.glass, 0, 3.78, D, 2 * portalHalf, 0.84, 0.04);
  box(m.bronze, 0, 3.36, D, 2 * glassHalf, 0.09, 0.22);
  box(m.bronze, 0, 4.22, D, 2 * glassHalf + 0.14, 0.12, 0.3);
  // The header fits between the piers, covering the top of the bronze frame.
  box(concreteMat, 0, 5.23, D, 2 * glassHalf, 1.94, 0.34);

  // Deep coffered board-formed concrete skylight ceiling
  const beamH = 0.72;
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    box(concreteMat, x, H - beamH / 2, D / 2, 0.36, beamH, D);
  }
  for (let z = 0.4; z <= D - 0.2; z += 3.0) {
    box(concreteMat, 0, H - beamH / 2, z, r.w, beamH, 0.36);
  }
  box(m.sky, 0, H + 0.02, D / 2, r.w, 0.06, D);

  // Monumental central smoked-walnut reading table (1 single centerpiece!)
  const tW = 2.05,
    tL = 6.2,
    tH = 0.78,
    tz = 9.0;
  const top = walnutMat.clone();
  top.map = walnutMat.map.clone();
  top.map.repeat.set(2, 5);
  top.map.needsUpdate = true;
  // This is the only oak map with a separate UV repeat. Its source is
  // shared but the GPU upload state belongs to the cloned texture.
  if (import.meta.env.PROD) onApproach(r.id, async () => {
    if (walnutMat.map.userData.upgrade) {
      await walnutMat.map.userData.upgrade();
      top.map.dispose();
      top.map.needsUpdate = true;
    }
  });
  box(top, 0, tH - 0.037, tz, tW, 0.074, tL);
  box(m.brass, 0, tH - 0.079, tz, tW - .025, .01, tL - .025);
  box(walnutMat, 0, tH - .12, tz, tW - .12, .075, tL - .12);
  for (const side of [-1,1]) {
    shade(side*(W-.35),9,1.5,20);
    for (const z of [2.8,15.2])
      box(m.glow,side*(W-.4),3.73,z,.04,.024,4.16);
  }
  // Sculpted solid slab legs recessed neatly beneath tabletop
  for (const dz of [-2.25, 2.25]) {
    box(walnutMat, 0, (tH - 0.08) / 2, tz + dz, tW - 0.44, tH - 0.08, 0.24);
  }
  block(0, tz, tW + 1.1, tL + 0.6);
  shade(0, tz, tW + 1.6, tL + 1.4);

  // Refined walnut-and-cognac-leather reading chairs (4 per side)
  for (const s of [-1, 1]) {
    for (const dz of [-2.1, -0.7, 0.7, 2.1]) {
      const cx = s * (tW / 2 + 0.36);
      const cz = tz + dz;
      // Seat cushion
      shade(cx,cz,1.1,1.05);
      const place = k.seat(cx,cz,.5,.5,-s*Math.PI/2);
      box(walnutMat,cx,.419,cz,.5,.048,.51,0,0,0,place);
      box(leatherMat, cx, 0.465, cz, 0.47, 0.055, 0.47,0,0,0,place);
      // Curved/angled leather backrest
      for (const side of [-1,1]) {
        k.rod(walnutMat,[cx+s*.19,.41,cz+side*.212],[cx+s*.275,.91,cz+side*.212],.023);
        k.rod(walnutMat,[cx-.19,.19,cz+side*.19],[cx+.19,.19,cz+side*.19],.013);
      }
      box(walnutMat,cx+s*.255,.815,cz,.045,.21,.484,0,0,-s*.15,place);
      box(leatherMat,cx+s*.226,.815,cz,.026,.168,.412,0,0,-s*.15,place);
      // Slender walnut legs
      for (const lx of [-0.19, 0.19]) {
        for (const lz of [-0.19, 0.19]) {
          box(walnutMat, cx + lx, 0.23, cz + lz, 0.033, 0.46, 0.033);
        }
      }
    }
  }

  // Three spaced brushed-brass library task lamps down the center spine of the table
  for (const dz of [-1.95, 0, 1.95]) {
    const lz = tz + dz;
    box(m.brass, 0, tH + 0.02, lz, 0.22, 0.03, 0.22);
    box(m.brass, 0, tH + 0.24, lz, 0.032, 0.42, 0.032);
    box(m.brass, 0, tH + 0.46, lz, 0.48, 0.08, 0.24);
    light(0,tH+.397,lz,.43,.21,25,0xffc677);
    box(m.glow, 0, tH + 0.415, lz, 0.42, 0.02, 0.18);
  }

  // Soft overhead skylight + warm reading-table fill
  light(0, H - 0.85, 9.0, 9.5, 11.5, 1.25, 0xffe6c6);
  light(0, 2.6, 9.0, 2.2, 5.4, 1.15, 0xffdca8);

  // Hang up to 6 ECI charts (3 inside left niche, 3 inside right niche)
  const allCharts = r.mounts ?? r.charts;
  const zSlots = [6.58, 9.0, 11.42];
  allCharts.slice(0, 6).forEach((c, i) => {
    if (!c) return;
    const isLeft = i < 3;
    const zPos = zSlots[i % 3];
    art(i, isLeft ? W - 0.12 : -W + 0.12, zPos, isLeft ? -Math.PI / 2 : Math.PI / 2, 2.04, 1.75);
  });
}
