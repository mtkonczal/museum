import { dusk } from "./sky";
import { WINTER } from "./winter";
import { profile } from "../profile";
import { courtSeat } from "./furniture";
import { pane, threshold } from "./glazing";
import { Water } from "three/addons/objects/Water.js";
import * as T from "three";
import { kit } from "./tools";
import { mats as m, standard, random, canvas, basic } from "../materials";
const pi = Math.PI;
export const soffitInset = 0.02;
export function court(layout, scene, renderer) {
  const c = layout.court,
    {
      x: X,
      z: Z,
      pool: [a, b],
      bridge,
      depth,
    } = c,
    k = kit(scene, renderer, c);
  const { box } = k;
  c.blocks = [];
  courtSeat(k);
  // The cloister shelters the portals and opens at the corners.
  for (const r of layout.rooms) {
    // Express each upper gallery's interior architecture on its courtyard facade.
    if (r.decks) {
      const height = r.id === "gdp" ? 14 : 9,
        floor = r.decks[0][0];
      const bays = r.id === "gdp" ? 5 : 4;
      const spanH = height - floor;
      const midY = (height + floor) / 2;
      // Offset exterior upper facade outward so it never z-fights with interior walls.
      // Stop GDP's backing wall at atticTop (12.2 m) so the wrap-around clerestory
      // lantern above it is completely unobstructed beneath the coffered canopy.
      const backingTop = r.id === "gdp" ? 12.2 : height;
      box(m.cement, r.x, (floor + backingTop) / 2, r.z + 0.28, r.w, backingTop - floor, 0.16);
      if (r.id === "gdp") {
        // GDP (Option A): Monumental travertine structural fin facade over
        // recessed board-formed concrete, crowned by a luminous wrap-around
        // clerestory lantern and a wide cantilevered coffered roof canopy.
        const atticTop = 12.2;
        const atticH = atticTop - floor;
        const atticMid = (atticTop + floor) / 2;

        // Recessed board-formed concrete backing wall
        box(m.cement, r.x, atticMid, r.z + 0.34, r.w - 0.6, atticH, 0.24);

        // Travertine perimeter frame: corner piers, base spandrel, and upper entablature
        for (const s of [-1, 1]) {
          box(m.stone, r.x + s * (r.w / 2 - 0.52), atticMid, r.z + 0.62, 1.04, atticH, 0.96);
        }
        box(m.stone, r.x, floor + 0.34, r.z + 0.64, r.w, 0.68, 0.96);
        box(m.stone, r.x, atticTop - 0.36, r.z + 0.66, r.w + 0.16, 0.72, 1.04);

        // Deep vertical honed-travertine structural fins dividing the facade into 5 rhythmic bays
        const finSpan = r.w - 2.08;
        const bayW = finSpan / 5;
        for (let j = 1; j < 5; j++) {
          const fx = r.x - finSpan / 2 + j * bayW;
          box(m.stone, fx, atticMid, r.z + 0.68, 0.56, atticH - 0.16, 1.02);
        }

        // Recessed mid-height horizontal clerestory ribbon behind the travertine fins
        const bandY = floor + 3.72;
        const bandH = 1.08;
        box(m.oak, r.x, bandY + bandH / 2 + 0.06, r.z + 0.48, finSpan, 0.12, 0.34);
        box(m.dark, r.x, bandY, r.z + 0.44, finSpan, bandH - 0.08, 0.06);
        box(m.glass, r.x, bandY, r.z + 0.53, finSpan, bandH - 0.06, 0.04);
        box(m.bronze, r.x, bandY - bandH / 2, r.z + 0.55, finSpan, 0.08, 0.16);
        box(m.bronze, r.x, bandY + bandH / 2, r.z + 0.55, finSpan, 0.08, 0.16);

        // Tall vertical architectural glazing slots paired against the fins for scale & rhythm
        for (let j = 0; j < 5; j++) {
          const bayL = r.x - finSpan / 2 + j * bayW;
          const bayR = bayL + bayW;
          const slotX = j === 0 ? bayL + 0.42 : j === 4 ? bayR - 0.42 : j === 1 ? bayL + 0.46 : j === 3 ? bayR - 0.46 : null;
          if (slotX !== null) {
            const slotW = 0.64;
            const slotH = atticH - 1.48;
            box(m.dark, slotX, atticMid, r.z + 0.45, slotW - 0.08, slotH, 0.05);
            box(m.glass, slotX, atticMid, r.z + 0.52, slotW - 0.06, slotH, 0.04);
            for (const side of [-1, 1]) {
              box(m.bronze, slotX + side * (slotW / 2), atticMid, r.z + 0.54, 0.06, slotH + 0.08, 0.14);
            }
            box(m.bronze, slotX, atticMid + slotH / 2, r.z + 0.54, slotW + 0.06, 0.06, 0.14);
            box(m.bronze, slotX, atticMid - slotH / 2, r.z + 0.54, slotW + 0.06, 0.06, 0.14);
          }
          // Subtle intermediate bronze mullions along the horizontal ribbon
          const midX = (bayL + bayR) / 2;
          box(m.bronze, midX, bandY, r.z + 0.56, 0.055, bandH, 0.14);
        }

        // Crisp bronze shadow-gap reveal beneath the lantern
        box(m.bronze, r.x, atticTop + 0.04, r.z + 0.64, r.w + 0.12, 0.1, 1.06);

        // Luminous wrap-around clerestory lantern (y = 12.28 .. 14.33)
        // Stop cleanly at world z = -19.9 (local z = 5.9) so GDP's interior skylight
        // (local z = 6..21, world z = -20..-35) stays 100% open to the sky.
        const lanW = r.w - 2.0;
        const lanH = 2.05;
        const lanBase = atticTop + 0.08;
        const lanMid = lanBase + lanH / 2;
        const lanFrontZ = r.z + 0.18; // -13.82
        const lanD = 6.0; // ends at -19.82, clear of the z = -20 skylight edge
        const lanCenterZ = lanFrontZ - lanD / 2;

        // Glowing front & side skylight backing + crisp glazing
        box(m.sky, r.x, lanMid, lanFrontZ - 0.1, lanW - 0.2, lanH - 0.14, 0.08);
        box(m.glass, r.x, lanMid, lanFrontZ + 0.04, lanW - 0.12, lanH - 0.1, 0.04);
        box(m.bronze, r.x, lanBase + 0.05, lanFrontZ + 0.06, lanW + 0.14, 0.1, 0.22);
        box(m.bronze, r.x, lanBase + lanH - 0.05, lanFrontZ + 0.06, lanW + 0.14, 0.1, 0.22);
        const frontMullions = 10;
        for (let j = 0; j <= frontMullions; j++) {
          const mx = r.x - lanW / 2 + (j * lanW) / frontMullions;
          const wMul = j === 0 || j === frontMullions ? 0.14 : 0.065;
          box(m.bronze, mx, lanMid, lanFrontZ + 0.08, wMul, lanH, 0.2);
        }
        // Glazed side returns so the lantern glows from oblique angles
        for (const s of [-1, 1]) {
          const sx = r.x + s * (lanW / 2);
          box(m.sky, sx - s * 0.1, lanMid, lanCenterZ, 0.08, lanH - 0.14, lanD - 0.2);
          box(m.glass, sx + s * 0.03, lanMid, lanCenterZ, 0.04, lanH - 0.1, lanD - 0.12);
          box(m.bronze, sx, lanBase + 0.05, lanCenterZ, 0.2, 0.1, lanD);
          box(m.bronze, sx, lanBase + lanH - 0.05, lanCenterZ, 0.2, 0.1, lanD);
          for (let j = 1; j < 4; j++) {
            box(m.bronze, sx + s * 0.04, lanMid, lanFrontZ - (j * lanD) / 4, 0.16, lanH, 0.065);
          }
        }

        // Dramatic cantilevered coffered concrete-and-bronze roof canopy (y = 14.33 .. 15.17)
        // Terminates at z = -19.95, flush with the solid front ceiling bay before the skylight.
        const canW = r.w + 3.2; // overhangs cleanly past both sides
        const canFrontZ = r.z + 1.85; // -12.15, deep forward cantilever over the facade
        const canD = 7.75; // ends at -19.90, leaving GDP's skylight completely unobstructed
        const canCenterZ = canFrontZ - canD / 2;
        const canBaseY = lanBase + lanH;
        const ribH = 0.44;
        const ribMidY = canBaseY + ribH / 2;

        // Coffered waffle soffit grid (visible from the Water Court looking up)
        const nx = 11;
        for (let j = 0; j <= nx; j++) {
          const cx = r.x - canW / 2 + 0.18 + (j * (canW - 0.36)) / nx;
          box(m.cement, cx, ribMidY, canCenterZ, 0.2, ribH, canD - 0.24);
        }
        const nz = 4;
        for (let j = 0; j <= nz; j++) {
          const cz = canFrontZ - 0.18 - (j * (canD - 0.36)) / nz;
          box(m.cement, r.x, ribMidY, cz, canW - 0.24, ribH, 0.2);
        }
        // Solid roof deck above the coffers + crisp dark-bronze fascia trim + travertine coping
        box(m.cement, r.x, canBaseY + ribH + 0.12, canCenterZ, canW + 0.08, 0.24, canD + 0.08);
        box(m.bronze, r.x, canBaseY + ribH + 0.27, canCenterZ, canW + 0.24, 0.1, canD + 0.24);
        box(m.stone, r.x, canBaseY + ribH + 0.41, canCenterZ, canW + 0.32, 0.2, canD + 0.32);
      } else {
        // CPI (Option A, reconciled): Solid board-formed concrete bays where the
        // mezzanine charts hang (y = 4.4..7.6), an honest high clerestory ribbon
        // above chart height (y = 7.6..9.02), and four Kimbell barrel vault shells
        // crowning the front roof bay (stopping before CPI's z = -20 skylight).
        const springY = height + 0.02; // y = 9.02, clear of cpi.glb's 9 m wall
        const clerBaseY = floor + 3.2; // y = 7.6, clear above the 3 mezzanine charts inside
        const vaultRise = 1.82; // crown at y = 10.84, shell top ~11.08
        const bayW = (r.w - 0.54) / bays;
        const vaultFrontZ = r.z + 1.12; // -12.88
        const vaultDepth = 6.9; // ends at -19.78, clear of CPI's z = -20 skylight cutout
        const vaultBackZ = vaultFrontZ - vaultDepth;

        // Solid travertine base spandrel + board-formed concrete gallery wall (y = 4.4..7.6)
        box(m.stone, r.x, floor + 0.28, r.z + 0.56, r.w, 0.56, 0.84);
        box(m.cement, r.x, (floor + 0.56 + clerBaseY) / 2, r.z + 0.42, r.w - 0.5, clerBaseY - floor - 0.56, 0.22);

        // Honest high clerestory glazing ribbon above chart height (y = 7.6..9.02)
        const clerH = springY - clerBaseY;
        box(m.sky, r.x, clerBaseY + clerH / 2, r.z + 0.38, r.w - 0.8, clerH - 0.12, 0.06);
        box(m.glass, r.x, clerBaseY + clerH / 2, r.z + 0.46, r.w - 0.8, clerH - 0.12, 0.04);
        box(m.bronze, r.x, clerBaseY, r.z + 0.54, r.w - 0.4, 0.14, 0.28);
        box(m.bronze, r.x, springY - 0.08, r.z + 0.56, r.w - 0.3, 0.2, 0.36);

        // Travertine structural piers rising from floor to the vault springline
        const fullH = springY - floor;
        for (let j = 0; j <= bays; j++) {
          const u = r.x + ((j - bays / 2) * (r.w - 0.54)) / bays;
          box(m.stone, u, floor + fullH / 2, r.z + 0.64, 0.54, fullH, 0.98);
          // Subtle travertine springline impost block
          box(m.stone, u, springY + 0.08, r.z + 0.74, 0.66, 0.2, 1.18);
          // Valley rain-channel beam between adjacent vault shells
          if (j > 0 && j < bays) {
            box(m.bronze, u, springY + 0.15, (vaultFrontZ + vaultBackZ) / 2, 0.26, 0.18, vaultDepth);
          }
        }

        // Four sculpted Kimbell-style barrel vault shells + arched lunette glazing
        const segs = 20;
        const shellThick = 0.24;
        for (let b = 0; b < bays; b++) {
          const cx = r.x - (r.w - 0.54) / 2 + (b + 0.5) * bayW;
          const rx = bayW / 2 - 0.04;
          const innerRx = rx - 0.24;
          const innerRy = vaultRise - 0.22;

          // Vertical bronze mullions in the high clerestory ribbon
          for (let mIdx = 1; mIdx <= 4; mIdx++) {
            const mx = cx - innerRx + (mIdx * 2 * innerRx) / 5;
            box(m.bronze, mx, clerBaseY + clerH / 2, r.z + 0.52, 0.055, clerH - 0.08, 0.16);
          }

          // Luminous arched lunette backing + glass inside the vault gable
          const lunette = new T.Shape();
          lunette.absellipse(0, 0, innerRx, innerRy, 0, pi, false);
          lunette.closePath();
          const lunGeo = new T.ShapeGeometry(lunette, 28);
          k.add(lunGeo, m.sky, cx, springY, r.z + 0.36);
          k.add(lunGeo, m.glass, cx, springY, r.z + 0.45);
          // Central vertical bronze mullion + curved bronze lunette arch trim
          box(m.bronze, cx, springY + innerRy / 2, r.z + 0.5, 0.065, innerRy, 0.16);

          // Extruded concrete/travertine vault shell arch with overhanging front hood
          const arch = new T.Shape();
          for (let i = 0; i <= segs; i++) {
            const t = (pi * i) / segs;
            const px = (rx + 0.04) * Math.cos(t);
            const py = (vaultRise + shellThick) * Math.sin(t);
            if (i === 0) arch.moveTo(px, py);
            else arch.lineTo(px, py);
          }
          for (let i = segs; i >= 0; i--) {
            const t = (pi * i) / segs;
            arch.lineTo(innerRx * Math.cos(t), innerRy * Math.sin(t));
          }
          arch.closePath();
          const vaultGeo = new T.ExtrudeGeometry(arch, {
            depth: vaultDepth,
            bevelEnabled: false,
            curveSegments: 1,
          });
          // ExtrudeGeometry extrudes along +Z, so start at vaultBackZ to end at vaultFrontZ
          const shellMesh = k.add(vaultGeo, m.cement, cx, springY, vaultBackZ);
          shellMesh.castShadow = true;
          shellMesh.receiveShadow = true;

          // Crisp travertine front arch fascia rim + inner bronze arch bead
          const rimGeo = new T.ExtrudeGeometry(arch, {
            depth: 0.16,
            bevelEnabled: false,
            curveSegments: 1,
          });
          const rimMesh = k.add(rimGeo, m.stone, cx, springY, vaultFrontZ - 0.12);
          rimMesh.castShadow = true;
          rimMesh.receiveShadow = true;

          for (let i = 0; i < segs; i++) {
            const a0 = (pi * i) / segs;
            const a1 = (pi * (i + 1)) / segs;
            k.rod(
              m.bronze,
              [cx + innerRx * Math.cos(a0), springY + innerRy * Math.sin(a0), r.z + 0.52],
              [cx + innerRx * Math.cos(a1), springY + innerRy * Math.sin(a1), r.z + 0.52],
              0.042,
            );
          }
        }
      }
    }
    const a = (r.turn * pi) / 2,
      dx = Math.cos(a),
      dz = -Math.sin(a);
    const x = r.x + dx * r.door,
      z = r.z + dz * r.door;
    box(
      m.bronze,
      x - Math.sin(a) * 0.15,
      3.48,
      z - Math.cos(a) * 0.15,
      4.48,
      0.43,
      0.12,
      a,
    );
    threshold(k, x, z, layout.opening, a);
    k.label(
      r.id === "gdp" ? "GDP & PCE" : r.title,
      x - Math.sin(a) * 0.23,
      3.48,
      z - Math.cos(a) * 0.23,
      4.22,
      0.36,
      a + pi,
      "#fff4de",
    );
  }
  for (const [x, z, w, d] of [
    [-20, -11, 0.24, 6.4],
    [-20, 11, 0.24, 6.4],
    [20, -11, 0.24, 6.4],
    [20, 11, 0.24, 6.4],
    [-19.75, -14, 0.72, 0.42],
    [19.75, -14, 0.72, 0.42],
    [-19.75, 14, 0.72, 0.42],
    [19.75, 14, 0.72, 0.42],
    [0, -14, 1.1, 0.24],
    [-3.75, 14, 0.6, 0.24],
    [3.75, 14, 0.6, 0.24],
  ]) {
    box(m.stone, x, 2.25, z, w, 4.5, d);
  }
  // Exterior cladding on CPI's solid ground-floor front wall (x = -19.5..-10.6)
  // so baked interior chart shadows on the single-plane shell cannot bleed into the Water Court.
  box(m.cement, -15.05, 2.2, -13.92, 8.86, 4.4, 0.12);
  box(m.bronze, -15.05, 0.08, -13.85, 8.88, 0.16, 0.06);
  // Unify CPI and GDP above the colonnade (y = 4.4..9.02) with a continuous
  // travertine pier tying CPI's vault springline into GDP's corner pier.
  box(m.stone, 0, 6.72, -13.4, 1.38, 4.64, 0.92);
  box(m.stone, 0, 9.1, -13.3, 1.5, 0.22, 1.12);
  box(m.stone, 0, -depth - 0.12, 0, 2 * X, 0.24, 2 * Z);
  // Carry each side tread around the corner to the matching end riser.
  // Keep the infill separate so it also survives swapping in the baked shell.
  const infill = m.stone.clone();
  // Direct sun flattens the north risers. Grade the stone toward its joint
  // with the tread below, leaving the actual shadows and texture visible.
  const joint = canvas(2,64);
  const fade = joint.createLinearGradient(0,0,0,64);
  fade.addColorStop(0,"rgba(52,35,18,.14)");
  fade.addColorStop(.75,"rgba(52,35,18,.21)");
  fade.addColorStop(1,"rgba(52,35,18,.4)");
  joint.fillStyle=fade;
  joint.fillRect(0,0,2,64);
  const shade = basic(0xffffff,{map:new T.CanvasTexture(joint.canvas),transparent:true,depthWrite:false,toneMapped:false});
  for(let i=0;i<4;i++)
    k.plane(shade,0,-(i+.5)*depth/4,-Z+i*.5+.003,2*X-i,depth/4);
  for (let s of [-1, 1]) {
    // Deep coffered concrete entablature over the promenade with bronze fascia reveals.
    const span = c.walk - soffitInset;
    box(m.cement, 0, 4.46, s * (Z + span / 2), 2 * X, 0.74, span);
    box(m.cement, s * (X + span / 2), 4.46, 0, span, 0.74, 2 * Z);
    box(m.bronze, 0, 4.1, s * (Z + 0.04), 2 * X, 0.07, 0.08);
    box(m.bronze, s * (X + 0.04), 4.1, 0, 0.08, 0.07, 2 * Z);
    const half = 0.305;
    for (const x of [-15, -9, -3, 3, 9, 15]) {
      box(m.stone, x, 2.15, s * Z, 2 * half, 4.3, 0.72);
      box(m.cement, x, 4.02, s * (Z + span / 2), 0.38, 0.18, span - 0.1);
      k.shade(x, s*Z, 2.5, 2.6);
      k.block(x, s * Z, 2 * half, 0.72);
    }
    for (const z of [-3, 3]) {
      box(m.stone, s * X, 2.15, z, 0.72, 4.3, 2 * half);
      box(m.cement, s * (X + span / 2), 4.02, z, span - 0.1, 0.18, 0.38);
      k.shade(s*X, z, 2.6, 2.5);
      k.block(s * X, z, 0.72, 2 * half);
    }
    // End the short western pane at the bridge reveal. The western
    // pier is the other jamb, so the crossing stays centred on the stones.
    const left = -9 + half,
      right = 2 * bridge - left;
    for (const [lo, hi] of [
      [-X + half, left - 2 * half],
      [right, -3 - half],
      [3 + half, 9 - half],
      [9 + half, X - half],
    ]) {
      const x = (lo + hi) / 2;
      pane(k, x, s * Z, hi - lo, 4, "court");
      k.shade(x, s*Z, 2.5, 2.6);
      k.block(x, s * Z, hi - lo, 0.082);
    }
    for (const side of [-1, 1]) {
      const length = Z - 3 - half,
        z = side * (Z - length / 2);
      pane(k, s * X, z, length, 4, "court", pi / 2);
      k.shade(s*X, z, 2.6, 2.5);
      k.block(s * X, z, 0.082, length);
    }
    threshold(k, bridge, s * Z, right - left, s < 0 ? pi : 0, depth);
    threshold(k, 0, s * Z, 6 - 2 * half, s < 0 ? pi : 0, depth);
    threshold(k, s * X, 0, 6 - 2 * half, (s * pi) / 2, depth);
    box(
      m.floor,
      0,
      -0.13,
      s * (Z + c.walk / 2),
      2 * (X + c.walk),
      0.26,
      c.walk,
    );
    box(m.floor, s * (X + c.walk / 2), -0.13, 0, c.walk, 0.26, 2 * Z);
    for (let j = 0; j < 4; j++) {
      const t = ((j + 1) * depth) / 4;
      const length = (3 - j) * 0.5;
      if (length) for (const end of [-1, 1])
        box(infill, s * (X - 0.25 - 0.5 * j), -t - 0.31,
          end * (Z - 2 + length / 2), 0.5, 0.62, length);
      box(m.stone, 0, -t - 0.31, s * (Z - 0.25 - 0.5 * j), 2 * X, 0.62, 0.5);
      box(
        m.stone,
        s * (X - 0.25 - 0.5 * j),
        -t - 0.31,
        0,
        0.5,
        0.62,
        2 * Z - 4,
      );
    }
    for (let [x, z, w, d] of [
      [0, s * b, 2 * a + 0.44, 0.22],
      [s * a, 0, 0.22, 2 * b],
    ]) {
      box(m.stone, x, -depth + 0.045, z, w, 0.09, d);
    }
  }
  c.stones = [];
  for (let i = -4; i <= 4; i++) {
    const x = bridge + 0.23 * Math.sin(i * 1.35),
      z = i * 1.13;
    box(m.stone, x, -depth, z, 1.68, 0.16, 0.96);
    c.stones.push([x, z]);
  }
  const ctx = canvas(256, 256);
  for (let i = 0; i < 256; i++)
    for (let j = 0; j < 256; j++) {
      ctx.fillStyle =
        "rgb(" +
        Math.round(128 + 22 * Math.sin(i * 0.14726 + j * 0.098)) +
        "," +
        Math.round(
          128 +
            19 * Math.cos(j * 0.245 + Math.sin(i * 0.123) * 3) +
            random() * 7,
        ) +
        ",255)";
      ctx.fillRect(i, j, 1, 1);
    }
  const normal = new T.CanvasTexture(ctx.canvas);
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  const pool = new Water(new T.PlaneGeometry(a * 2, b * 2), {
    textureWidth: profile.waterSize[0],
    textureHeight: profile.waterSize[1],
    waterNormals: normal,
    waterColor: WINTER ? 0x3b6472 : 0x4b888c,
    sunColor: WINTER ? 0xc2d0da : 0x9eaea9,
    sunDirection: new T.Vector3(13, 26, -40).normalize(),
    distortionScale: WINTER ? 0.15 : 0.19,
    fog: true,
  });
  pool.material.uniforms.size.value = 10;
  pool.rotation.x = -pi / 2;
  pool.position.y = -depth + 0.038;
  pool.receiveShadow = true;
  scene.add(pool);
  // Reflections are static at rest. Keep ripple animation on the main frame.
  const reflect = pool.onBeforeRender;
  const previous = new T.Matrix4();
  let last = 0, reflectedDusk = -1;
  pool.onBeforeRender = function (renderer, scene, camera) {
    const now = performance.now();
    if (
      now - last < 45 ||
      (document.body.dataset.ready &&
        reflectedDusk === dusk.value && previous.equals(camera.matrixWorld) &&
        now - last < 1500)
    )
      return;
    last = now;
    reflectedDusk = dusk.value;
    previous.copy(camera.matrixWorld);
    reflect.call(pool, renderer, scene, camera);
  };

  k.finish();
  return pool.material.uniforms.time;
}
