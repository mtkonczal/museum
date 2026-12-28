import { promenade } from "./promenade";
import { wealthCoaster } from "./coaster";
import { waterfront } from "./river";
import { southEdge, eastEdge } from "./walk";
import { visitingExhibits } from "./visiting";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mats as m, standard } from "../materials";
import { kit } from "./tools";
import { WINTER, patchWinterSnow } from "./winter";

// Legacy helper kept as a no-op for rebuilt procedural galleries.
export function openRearWall() {}

// Expanded L-Shaped Visiting Exhibits Pavilion (both South Leg and East Leg expanded to
// full 6.8m gallery height and wider proportions) + Open-Air Overlook + River Walk.
// - South Leg (u = 9.8..40.0, v = 22.5..40.0): US Treasury Yield Curve
// - East Leg  (u = 26.0..40.0, v = -18.0..22.5): Phillips Curve: The Eras Tour
export async function terrace(room, renderer) {
  const group = new T.Group();
  room.group.add(group);
  const k = kit(group, renderer, room);
  const { box, block, label } = k;

  const S = southEdge; // 40.0
  const E = eastEdge;  // 40.0
  const H = 6.8;       // Unified monumental Visiting Exhibits gallery height across both L-legs
  const hLow = 4.4;    // Height of open-air overlook walls

  function wall(x, z, w, d, h, mat) {
    box(mat, x, h / 2, z, w, h, d);
    block(x, z, w, d);
  }

  // Clean axial threshold connecting Prices & Productivity (u=0, v=19) to Overlook (v=22.5)
  for (const s of [-1, 1]) {
    wall(s * 2.55, 20.75, 0.34, 3.5, hLow, m.stone);
    box(m.bronze, s * 2.36, 0.08, 20.75, 0.04, 0.16, 3.5);
  }
  box(m.cement, 0, 4.46, 20.75, 5.6, 0.36, 3.5);
  box(m.glow, 0, 4.26, 20.75, 4.6, 0.03, 0.09);

  // West entrance wall (u = -7.77) facing the Main Entrance garden plaza —
  // doorway at v = 24..27 serves as the dedicated "Visiting Exhibits" entrance door!
  wall(-7.77, 23.25, 0.59, 1.5, hLow, m.stone);
  wall(-7.77, (27 + S) / 2, 0.59, S - 27, hLow, m.stone);
  box(m.stone, -7.77, 3.85, 25.5, 0.59, 1.1, 3.0);
  label("Garden Path", -7.46, 3.78, 25.5, 2.4, 0.31, Math.PI / 2);
  box(m.bronze, -8.1, 3.82, 25.5, 0.06, 0.58, 3.6);
  label("WELCOME TO VISITING EXHIBITS", -8.15, 3.82, 25.5, 3.35, 0.28, -Math.PI / 2, "#fff3d7");

  // Dividing wall between Open-Air Overlook (u < 9.8) and Visiting Exhibits Pavilion (u = 9.8..40.0)
  // Wide 5.2m monumental portal at v = 23.2..28.4 leading directly into Visiting Exhibits!
  wall(9.8, 22.85, 0.59, 0.7, H, m.stone);
  wall(9.8, (28.4 + S) / 2, 0.59, S - 28.4, H, m.stone);
  box(m.stone, 9.8, 5.3, 25.8, 0.59, 3.0, 5.2);
  box(m.bronze, 9.48, 1.62, 30.8, 0.06, 0.46, 2.35);
  label("←   ECI Library", 9.44, 1.62, 30.8, 2.0, 0.29, -Math.PI / 2, "#fff3d7");
  label("VISITING EXHIBITS", 9.46, 4.45, 25.8, 4.4, 0.42, -Math.PI / 2, "#483120");
  label("River Overlook", 10.12, 4.45, 25.8, 3.4, 0.36, Math.PI / 2, "#483120");

  // Inner museum walls closing the Overlook and both legs of the Visiting Exhibits Pavilion:
  // 1. Overlook north walls flanking the Prices & Productivity threshold (u = -7.77..-2.55 and u = 2.55..9.8)
  wall(-5.15, 22.5, 5.2, 0.36, hLow, m.stone);
  wall(6.2, 22.5, 7.3, 0.36, hLow, m.stone); // Closes the gap cleanly between Prices & Productivity and Visiting Exhibits!
  // 2. South Leg north exhibition wall (v = 22.5, u = 9.8..26.0, full 6.8m height!)
  wall(17.9, 22.5, 16.2, 0.36, H, m.stone);
  // 3. East Leg west inner wall (u = 26.0, v = -18..22.5, full 6.8m height!) with 3.3m ECI Library portal at v = -14
  wall(26, 5.1, 0.36, 34.8, H, m.stone); // v = -12.3 .. 22.5 (holds the Phillips Curve wall panel!)
  wall(26, -16.85, 0.36, 2.3, H, m.stone); // v = -18.0 .. -15.7
  box(m.stone, 26, (4.4 + H) / 2, -14.0, 0.36, H - 4.4, 3.4); // Transom above ECI portal
  // 4. North closure wall of East Leg at v = -18 (u = 26..40, full 6.8m height!)
  wall((26 + E) / 2, -18, E - 26 + 0.3, 0.36, H, m.stone);

  label("ECI Library", 26.22, 3.85, -14, 2.6, 0.32, Math.PI / 2, "#483120");

  // Unified 6.8m coffered board-formed concrete ceiling on ONE continuous L-shaped structural grid
  const southMidU = (9.8 + E) / 2;  // 24.9
  const southW = E - 9.8;           // 30.2m
  const southMidV = (22.5 + S) / 2; // 31.25
  const southD = S - 22.5;          // 17.5m
  const eastMidU = (26 + E) / 2;    // 33.0
  const eastW = E - 26;             // 14.0m
  const fullV = S - -18;            // 58.0m
  const fullMidV = (-18 + S) / 2;   // 11.0

  // Non-overlapping roof slabs meeting cleanly at v = 22.5
  box(m.cement, southMidU, H + 0.18, southMidV, southW, 0.36, southD);
  box(m.cement, eastMidU, H + 0.18, 2.25, eastW, 0.36, 40.5);

  // Continuous N–S concrete beams on a single 3.5m module across both wings (zero dead-end stubs)
  for (const ux of [12.0, 15.5, 19.0, 22.5]) {
    box(m.cement, ux, H - 0.21, southMidV, 0.4, 0.42, southD);
  }
  for (const ux of [26.0, 29.5, 33.0, 36.5]) {
    box(m.cement, ux, H - 0.21, fullMidV, 0.4, 0.42, fullV);
  }

  // Continuous E–W concrete beams on a single 4.5m module anchored at the v = 22.5 L-junction
  for (const vz of [-13.5, -9.0, -4.5, 0.0, 4.5, 9.0, 13.5, 18.0]) {
    box(m.cement, eastMidU, H - 0.21, vz, eastW, 0.42, 0.4);
  }
  for (const vz of [22.5, 27.0, 31.5, 36.0]) {
    box(m.cement, southMidU, H - 0.21, vz, southW, 0.42, 0.4);
  }

  // Recessed per-coffer linear light fixtures clipped cleanly inside each bay (never piercing beams)
  const bayLight = (u0, u1, v0, v1) => {
    box(m.glow, (u0 + u1) / 2, H - 0.016, (v0 + v1) / 2, u1 - u0 - 1.1, 0.03, 0.1);
  };
  const southUs = [12.0, 15.5, 19.0, 22.5, 26.0, 29.5, 33.0, 36.5];
  const southVs = [22.5, 27.0, 31.5, 36.0];
  for (let i = 0; i < southUs.length - 1; i++) {
    for (let j = 0; j < southVs.length - 1; j++) {
      bayLight(southUs[i], southUs[i + 1], southVs[j], southVs[j + 1]);
    }
  }
  const eastUs = [26.0, 29.5, 33.0, 36.5];
  const eastVs = [-13.5, -9.0, -4.5, 0.0, 4.5, 9.0, 13.5, 18.0, 22.5];
  for (let i = 0; i < eastUs.length - 1; i++) {
    for (let j = 0; j < eastVs.length - 1; j++) {
      bayLight(eastUs[i], eastUs[i + 1], eastVs[j], eastVs[j + 1]);
    }
  }

  // Exterior cantilevered concrete cornice & shadow-gap parapet around the full L
  box(m.bronze, southMidU, H, S + 0.08, southW + 0.4, 0.12, 0.16);
  box(m.cement, southMidU, H + 0.3, S + 0.18, southW + 0.8, 0.3, 0.44);
  box(m.bronze, E + 0.08, H, (S - 18) / 2, 0.16, 0.12, S + 18.4);
  box(m.cement, E + 0.18, H + 0.3, (S - 18) / 2, 0.44, 0.3, S + 18.8);

  // Deep travertine waterfront arcade with tall bronze-framed East River picture windows & benches
  function arcade(side, start, end, slots, wallH = H, winTop = 5.1) {
    const depth = 0.78;
    const coord = side ? E - 0.38 : S - 0.38;
    function stone(a, b, y, h) {
      const mid = (a + b) / 2;
      if (side) box(m.stone, coord, y, mid, depth, h, b - a);
      else box(m.stone, mid, y, coord, b - a, h, depth);
    }
    let edge = start;
    for (const center of slots) {
      const halfW = 1.85;
      const a = center - halfW,
        b = center + halfW;
      stone(edge, a, wallH / 2, wallH);
      stone(a, b, 0.38, 0.76);
      const topH = wallH - winTop;
      stone(a, b, winTop + topH / 2, topH);
      const winH = winTop - 0.76;
      const winMid = 0.76 + winH / 2;
      if (side) {
        box(m.bronze, coord, 0.78, center, depth + 0.04, 0.06, b - a + 0.04);
        box(m.bronze, coord, winTop, center, depth + 0.04, 0.06, b - a + 0.04);
        for (const p of [a, b])
          box(m.bronze, coord, winMid, p, depth + 0.04, winH + 0.06, 0.06);
        const seat = k.seat(coord - 0.64, center, 0.52, 2.8, -Math.PI / 2, 0, false);
        const slat = k.add(new T.BoxGeometry(0.48, 0.08, 2.85), m.oak, coord - 0.64, 0.46, center);
        slat.castShadow = slat.receiveShadow = true;
        slat.userData.seat = seat;
        box(m.bronze, coord - 0.58, 0.22, center - 1.15, 0.32, 0.4, 0.06);
        box(m.bronze, coord - 0.58, 0.22, center + 1.15, 0.32, 0.4, 0.06);
        block(coord - 0.64, center, 0.52, 2.85);
      } else {
        box(m.bronze, center, 0.78, coord, b - a + 0.04, 0.06, depth + 0.04);
        box(m.bronze, center, winTop, coord, b - a + 0.04, 0.06, depth + 0.04);
        for (const p of [a, b])
          box(m.bronze, p, winMid, coord, 0.06, winH + 0.06, depth + 0.04);
        const seat = k.seat(center, coord - 0.64, 2.8, 0.52, Math.PI, 0, false);
        const slat = k.add(new T.BoxGeometry(2.85, 0.08, 0.48), m.oak, center, 0.46, coord - 0.64);
        slat.castShadow = slat.receiveShadow = true;
        slat.userData.seat = seat;
        box(m.bronze, center - 1.15, 0.22, coord - 0.58, 0.06, 0.4, 0.32);
        box(m.bronze, center + 1.15, 0.22, coord - 0.58, 0.06, 0.4, 0.32);
        block(center, coord - 0.64, 2.85, 0.52);
      }
      edge = b;
    }
    stone(edge, end, wallH / 2, wallH);
    const mid = (start + end) / 2;
    if (side) block(coord, mid, depth, end - start);
    else block(mid, coord, end - start, depth);
  }

  // South waterfront arcade (v = 39.62, u = 10.08..39.24)
  arcade(false, 10.08, E - 0.76, [14.2, 20.8, 27.4, 34.4], H, 5.1);
  // East waterfront arcade (u = 39.62, v = -14.2..40.0) + North-East stair portal at v = -15.5
  wall(E - 0.38, -17.4, 0.78, 1.2, H, m.stone);
  box(m.stone, E - 0.38, (3.44 + H) / 2, -15.5, 0.78, H - 3.44, 2.6);
  arcade(true, -14.2, S, [-9.5, -1.0, 7.5, 16.0, 26.0, 34.5], H, 5.1);

  // Museum daylighting: 4 focused RectAreaLights (keeps study+terrace at 5 lights for zero shader recompile)
  k.light(0, 4.0, 20.75, 4.8, 2.4, 2.6, 0xffdda8);
  k.light(1, 5.2, 31, 17, 16, 2.5, 0xfff6ea);
  // Focused linear grazing strip directly over the Yield Curve steel ridge
  k.light(24.0, 6.1, 31.8, 17.5, 6.0, 2.8, 0xfff4e2);
  // Focused linear gallery strip grazing the 4 Phillips Curve glass monoliths
  k.light(32.7, 6.1, 4.5, 8.2, 22.0, 3.8, 0xf8fbff);
  for (const light of room.lights.slice(-4)) light.userData.outdoor = true;

  // Pale honed travertine paving slabs covering overlook, South Leg, and East Leg
  const paving = m.floor;
  function pave(x, z, w, d, n, l) {
    box(m.bronze, x, -0.082, z, w, 0.14, d);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < l; j++)
        box(
          paving,
          x - w / 2 + ((i + 0.5) * w) / n,
          -0.042,
          z - d / 2 + ((j + 0.5) * d) / l,
          w / n - 0.006,
          0.084,
          d / l - 0.006,
        );
  }
  pave(1, 29.5, 18, 21, 12, 14);
  pave(southMidU, southMidV, southW + 0.4, southD, 18, 11);
  pave(eastMidU, 2.25, eastW + 0.4, 40.5, 9, 26);

  // Open-air overlook south parapet & two granite/bronze benches
  wall(2.6, S - 0.2, 14.4, 0.4, 0.78, m.stone);
  box(m.stone, 2.6, 0.81, S - 0.2, 14.4, 0.06, 0.48);
  const granite = standard(0xbbae99, { roughness: 0.75 });
  if (WINTER) patchWinterSnow(granite, 0.72, "granite");
  for (const x of [-3.15, 3.15]) {
    const z = 34.4;
    const seat = k.seat(x, z, 3.5, 0.72, 0, 0, true);
    block(x, z, 3.5, 0.72);
    k.shade(x, z, 4.65, 1.65);
    for (const [w, h, d, y, material] of [
      [3.12, 0.27, 0.5, 0.135, m.bronze],
      [3.5, 0.21, 0.72, 0.375, granite],
    ]) {
      const mesh = k.add(new RoundedBoxGeometry(w, h, d, 2, 0.015), material, x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.seat = seat;
    }
  }

  // Install the two Visiting Exhibits split across the South Leg and East Leg!
  await visitingExhibits(k, room, renderer);

  promenade(k);
  await wealthCoaster(k, renderer, room);
  k.finish();
  await waterfront(room, renderer);
}

export function eciDoor() {}
