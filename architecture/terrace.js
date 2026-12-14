import { promenade } from "./promenade";
import { waterfront } from "./river";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mats as m, standard } from "../materials";
import { kit } from "./tools";

// Legacy helper kept as a no-op for rebuilt procedural galleries.
export function openRearWall() {}

// River Terrace Loggia (Option A: Louis Kahn Four Freedoms Park meets museum
// sculpture loggia—coffered concrete soffit with recessed warm linear dusk
// lights, deep bronze-trimmed open window embrasures with integrated slatted
// oak benches facing the East River & UN, and an articulated inner wall).
export async function terrace(room, renderer) {
  const group = new T.Group();
  room.group.add(group);
  const k = kit(group, renderer, room);
  const { box, block, label } = k;

  function wall(x, z, w, d, h, mat) {
    box(mat, x, h / 2, z, w, h, d);
    block(x, z, w, d);
  }

  // Clean axial threshold connecting Prices & Productivity (u=0, v=19) to River Terrace (v=22.5)
  for (const s of [-1, 1]) {
    wall(s * 2.55, 20.75, 0.34, 3.5, 4.4, m.stone);
    box(m.bronze, s * 2.36, 0.08, 20.75, 0.04, 0.16, 3.5);
  }
  box(m.cement, 0, 4.46, 20.75, 5.6, 0.36, 3.5);
  box(m.glow, 0, 4.26, 20.75, 4.6, 0.03, 0.09);

  // Open-air overlook walls flanking the terrace room (v = 22.5 .. 31)
  for (const x of [-7.77, 9.8]) {
    if(x<0){
      wall(x,23.25,.59,1.5,4.4,m.stone);
      wall(x,29,.59,4,4.4,m.stone);
      box(m.stone,x,3.85,25.5,.59,1.1,3);
      label("Garden Path", -7.46,3.78,25.5,2.4,.31, Math.PI/2);
      continue;
    }
    const first = 25.7;
    const count = 4,
      step = (31 - first) / count;
    for (let i = 0; i < count; i++)
      wall(x, first + (i + 0.5) * step, 0.59, step - 0.017, 4.4, m.stone);
    block(x, (31 + first) / 2, 0.59, 31 - first);
  }
  box(m.stone, 9.8, 3.85, 24.1, 0.59, 1.1, 3.2);
  box(m.bronze, 9.48, 1.62, 26.96, 0.06, 0.46, 2.35);
  label("←   ECI Library", 9.44, 1.62, 26.96, 2, 0.29, -Math.PI / 2, "#fff3d7");
  label("River Terrace", 10.115, 3.7, 24.1, 2.45, 0.32, Math.PI / 2, "#483120");

  // Inner museum walls bounding the L-shaped covered loggia
  // South leg inner wall (v = 22.5, u = 2.7..26) and north-west side of threshold
  wall(-5.15, 22.5, 5.2, 0.3, 4.4, m.stone);
  wall(14.35, 22.5, 23.3, 0.3, 4.4, m.stone);
  // East return leg inner wall (u = 26, v = -18 .. 22.5) with centered 3.3m ECI Library portal at v = -14!
  wall(26, 5.1, 0.3, 34.8, 4.4, m.stone); // v = -12.3 .. 22.5
  wall(26, -16.85, 0.3, 2.3, 4.4, m.stone); // v = -18.0 .. -15.7
  // North end closure of the return leg at v = -18
  wall(30, -18, 8.2, 0.34, 4.4, m.stone);

  // Articulated dark-bronze low-relief timeline frieze along the inner loggia walls
  // (replaces the blank beige corridor feeling!)
  const friezeMat = standard(0x3a2e25, { roughness: 0.45, metalness: 0.65 });
  box(friezeMat, 17.5, 1.65, 22.68, 12.6, 0.54, 0.05);
  box(m.bronze, 17.5, 1.94, 22.68, 12.6, 0.03, 0.07);
  box(m.bronze, 17.5, 1.36, 22.68, 12.6, 0.03, 0.07);
  for (const vz of [-4, 6, 15]) {
    box(friezeMat, 26.18, 1.65, vz, 0.05, 0.54, 6.2);
    box(m.bronze, 26.18, 1.94, vz, 0.07, 0.03, 6.2);
    box(m.bronze, 26.18, 1.36, vz, 0.07, 0.03, 6.2);
  }

  label("ECI Library   →", 20.5, 2.45, 22.68, 3.4, 0.3, 0, "#483120");
  label("ECI Library", 26.2, 3.65, -14, 2.6, 0.3, Math.PI / 2, "#483120");

  // Coffered board-formed concrete ceiling slab over both legs of the loggia
  // South leg: u = 9.8..34.1, v = 22.5..31.0
  box(m.cement, 22, 4.55, 26.75, 24.4, 0.34, 8.55);
  // East leg: u = 26..34.1, v = -18..22.5
  box(m.cement, 30.075, 4.55, 2.25, 8.2, 0.34, 40.6);

  // Coffered concrete cross-beams + recessed warm linear light strips (makes Dusk glow!)
  for (let ux = 11.5; ux <= 32.5; ux += 3.5) {
    box(m.cement, ux, 4.24, 26.75, 0.36, 0.32, 8.4);
    box(m.glow, ux + 1.75, 4.37, 26.75, 0.06, 0.025, 6.8);
  }
  for (let vz = -16.5; vz <= 21.5; vz += 3.8) {
    box(m.cement, 30, 4.24, vz, 8.1, 0.32, 0.36);
    box(m.glow, 30, 4.37, vz + 1.9, 6.4, 0.025, 0.06);
  }

  // Exterior cantilevered concrete cornice & shadow-gap parapet (fixes blank exterior box from River Walk!)
  box(m.bronze, 22, 4.4, 31.08, 24.6, 0.1, 0.14);
  box(m.cement, 22, 4.68, 31.18, 24.9, 0.28, 0.42);
  box(m.bronze, 34.08, 4.4, 6.5, 0.14, 0.1, 49.2);
  box(m.cement, 34.18, 4.68, 6.5, 0.42, 0.28, 49.6);

  // Deep travertine waterfront arcade with bronze window reveals & integrated oak window-sill benches!
  function arcade(side, start, end, slots) {
    const depth = 0.78;
    function stone(a, b, y, h) {
      const mid = (a + b) / 2;
      if (side) box(m.stone, 33.62, y, mid, depth, h, b - a);
      else box(m.stone, mid, y, 30.62, b - a, h, depth);
    }
    let edge = start;
    for (const center of slots) {
      const a = center - 1.45,
        b = center + 1.45;
      stone(edge, a, 2.2, 4.4);
      stone(a, b, 0.38, 0.76);
      stone(a, b, 3.92, 0.96);
      // Dark bronze architectural window-reveal frame inside each opening
      if (side) {
        box(m.bronze, 33.62, 0.78, center, depth + 0.04, 0.06, b - a + 0.04);
        box(m.bronze, 33.62, 3.42, center, depth + 0.04, 0.06, b - a + 0.04);
        for (const p of [a, b])
          box(m.bronze, 33.62, 2.1, p, depth + 0.04, 2.7, 0.06);
        // Integrated slatted oak bench tucked into the deep window embrasure!
        const seat = k.seat(32.98, center, 0.52, 2.5);
        const slat = k.add(
          new T.BoxGeometry(0.48, 0.08, 2.55),
          m.oak,
          32.98,
          0.46,
          center,
        );
        slat.castShadow = slat.receiveShadow = true;
        slat.userData.seat = seat;
        box(m.bronze, 33.04, 0.22, center - 1.0, 0.32, 0.4, 0.06);
        box(m.bronze, 33.04, 0.22, center + 1.0, 0.32, 0.4, 0.06);
        block(32.98, center, 0.52, 2.55);
      } else {
        box(m.bronze, center, 0.78, 30.62, b - a + 0.04, 0.06, depth + 0.04);
        box(m.bronze, center, 3.42, 30.62, b - a + 0.04, 0.06, depth + 0.04);
        for (const p of [a, b])
          box(m.bronze, p, 2.1, 30.62, 0.06, 2.7, depth + 0.04);
        // Integrated slatted oak bench tucked into the south window embrasure
        const seat = k.seat(center, 29.98, 2.5, 0.52);
        const slat = k.add(
          new T.BoxGeometry(2.55, 0.08, 0.48),
          m.oak,
          center,
          0.46,
          29.98,
        );
        slat.castShadow = slat.receiveShadow = true;
        slat.userData.seat = seat;
        box(m.bronze, center - 1.0, 0.22, 30.04, 0.06, 0.4, 0.32);
        box(m.bronze, center + 1.0, 0.22, 30.04, 0.06, 0.4, 0.32);
        block(center, 29.98, 2.55, 0.52);
      }
      edge = b;
    }
    stone(edge, end, 2.2, 4.4);
    const mid = (start + end) / 2;
    if (side) block(33.62, mid, depth, end - start);
    else block(mid, 30.62, end - start, depth);
  }

  // South loggia window slots
  arcade(false, 10.08, 33.24, [14.5, 22.5, 30.0]);
  // East loggia: open stair portal at v = -15.5, plus aligned window at v = -14?
  // Note: north stair descends at v = -15.5 (width 2.6m: -16.8..-14.2), so put the
  // open-air north stair portal at -15.5 (looking straight out from ECI Library!)
  wall(33.62, -17.4, 0.78, 1.2, 4.4, m.stone);
  box(m.stone, 33.62, 3.92, -15.5, 0.78, 0.96, 2.6);
  arcade(true, -14.2, 31.0, [-10.0, -2.0, 6.0, 14.0, 22.0]);

  // Warm architectural outdoor lighting (active near rear & at Dusk)
  k.light(0, 4.0, 20.75, 4.8, 2.4, 2.6, 0xffdda8);
  k.light(1, 5, 27, 17, 8, 2.8, 0xfff6ea);
  k.light(30, 4.1, 6, 6, 40, 1.65, 0xffedd9);
  for (const light of room.lights.slice(-3)) light.userData.outdoor = true;

  // Pale honed travertine paving slabs with crisp bronze joints
  const paving = m.floor;
  box(m.bronze, 0, -0.082, 25, 16, 0.14, 12);
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 10; j++)
      box(paving, -7.2 + i * 1.6, -0.042, 19.6 + j * 1.2, 1.594, 0.084, 1.194);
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
  pave(21, 26.75, 26, 8.5, 16, 7);
  pave(30, 2.25, 8, 40.5, 5, 32);

  // Open-air terrace parapet & two monumental granite/bronze overlook benches
  wall(2.6, 30.8, 14.4, 0.4, 0.78, m.stone);
  box(m.stone, 2.6, 0.81, 30.8, 14.4, 0.06, 0.48);
  const granite = standard(0xbbae99, { roughness: 0.75 });
  for (const x of [-3.15, 3.15]) {
    const z = 26.4;
    const seat = k.seat(x, z, 3.5, 0.72);
    block(x, z, 3.5, 0.72);
    k.shade(x, z, 4.65, 1.65);
    for (const [w, h, d, y, material] of [
      [3.12, 0.27, 0.5, 0.135, m.bronze],
      [3.5, 0.21, 0.72, 0.375, granite],
    ]) {
      const mesh = k.add(
        new RoundedBoxGeometry(w, h, d, 2, 0.015),
        material,
        x,
        y,
        z,
      );
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.seat = seat;
    }
  }
  promenade(k);
  k.finish();
  await waterfront(room, renderer);
}

export function eciDoor() {}
