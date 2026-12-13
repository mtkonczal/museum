import { promenade } from "./promenade";
import { waterfront } from "./river";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mats as m, standard } from "../materials";
import { kit } from "./tools";

// Both editions have solid rear walls. Preserve their other triangles
// and baked UVs, replacing this one face with a doorway and matching panels.
export function openRearWall(root, room) {
  const finish = { study: "walnut", eci: "stone" }[room.id];
  if (!finish) return;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || (o.userData.shellFinish ?? o.material.name) !== finish)
      return;
    const g = o.geometry,
      p = g.attributes.position,
      v = new T.Vector3(),
      keep = [];
    const rear = Array.from(
      { length: p.count },
      (_, i) =>
        Math.abs(
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).z - room.d,
        ) < 0.002,
    );
    const indices = g.index?.array ?? Array.from(rear.keys());
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2];
      if (!rear[a] || !rear[b] || !rear[c]) keep.push(a, b, c);
    }
    g.setIndex(keep);
  });
}

export async function terrace(room, renderer) {
  const group = new T.Group();
  room.group.add(group);
  const k = kit(group, renderer, room);
  const { box, block, label } = k;
  function wall(x, z, w, d, h, mat) {
    box(mat, x, h / 2, z, w, h, d);
    block(x, z, w, d);
  }
  function portal(z, x, half, height, mat) {
    for (const [a, b] of [
      [-8, x - half],
      [x + half, 8],
    ])
      wall((a + b) / 2, z, b - a, 0.24, height, mat);
    box(mat, x, (height + 3.12) / 2, z, 2 * half, height - 3.12, 0.24);
    for (const s of [-1, 1])
      box(m.bronze, x + s * half, 1.56, z, 0.055, 3.12, 0.32);
    box(m.bronze, x, 3.12, z, 2 * half, 0.055, 0.32);
  }
  portal(19, -3.55, 1.15, 4.6, m.walnut);
  label("RIVER TERRACE", -3.55, 3.56, 18.86, 2.4, 0.31, Math.PI, "#ffe4ae");
  portal(22.5, 0.45, 1.65, 4.25, m.stone);
  label("←   River Terrace", -3.45, 1.65, 22.36, 2.3, 0.32, Math.PI, "#483120");
  label("←   Reading room", 0.45, 3.52, 22.64, 2.7, 0.31, 0, "#483120");
  for (const s of [-1, 1]) {
    wall(s * 5.15, 20.75, 0.3, 3.5, 3.35, m.stone);
  }
  box(m.cement, 0, 3.37, 20.75, 11, 0.24, 3.5);
  // Three sides of the open room. A gap at the rear of the south wall
  // preserves the walking loop without opening a second panorama.
  for (const x of [-7.77, 9.8]) {
    const first = x < 0 ? 22.5 : 25.7;
    const count = x < 0 ? 6 : 4,
      step = (31 - first) / count;
    for (let i = 0; i < count; i++)
      wall(x, first + (i + 0.5) * step, 0.59, step - 0.017, 4.25, m.stone);
    block(x, (31 + first) / 2, 0.59, 31 - first);
  }
  box(m.stone, 9.8, 3.77, 24.1, 0.59, 0.96, 3.2);
  label("ECI   →", 9.484, 1.62, 26.7, 1.4, 0.29, -Math.PI / 2, "#483120");
  label("River Terrace", 10.115, 3.7, 24.1, 2.45, 0.32, Math.PI / 2, "#483120");
  wall(17, 22.5, 18, 0.24, 4.25, m.stone);
  wall(30, -7, 8, 0.3, 4.25, m.stone);
  wall(26, 11, 0.24, 23, 4.25, m.stone);
  wall(29.7, -4.9, 0.32, 4.2, 4.25, m.stone);
  label(
    "River Terrace   →",
    29.52,
    1.65,
    -4,
    2.55,
    0.32,
    -Math.PI / 2,
    "#483120",
  );
  label("←   Employment Cost Index", 30, 2.3, -6.83, 5, 0.37, 0, "#483120");
  label("Employment Cost Index   →", 22, 1.75, 22.64, 4.8, 0.36, 0, "#483120");
  box(m.cement, 22, 4.28, 26.75, 24.32, 0.32, 8.5);
  box(m.cement, 30, 4.28, 7.75, 8.32, 0.32, 29.5);
  // Deep granite reveals, with low sills and a continuous lintel.
  function arcade(side, start, end, slots) {
    const depth = 0.72;
    function stone(a, b, y, h) {
      const mid = (a + b) / 2;
      if (side) box(m.stone, 33.64, y, mid, depth, h, b - a);
      else box(m.stone, mid, y, 30.64, b - a, h, depth);
    }
    let edge = start;
    for (const center of slots) {
      const a = center - 1.2,
        b = center + 1.2;
      stone(edge, a, 2.1, 4.2);
      stone(a, b, 0.385, 0.77);
      stone(a, b, 3.78, 0.84);
      edge = b;
    }
    stone(edge, end, 2.1, 4.2);
    const mid = (start + end) / 2;
    if (side) block(33.64, mid, depth, end - start);
    else block(mid, 30.64, end - start, depth);
    for (const center of slots) {
      if (side) {
        wall(30.75, center - 2, 0.53, 0.72, 4.16, m.stone);
        k.shade(30.75, center - 2, 1.65, 1.85);
      } else {
        wall(center - 2, 27.85, 0.72, 0.53, 4.16, m.stone);
        k.shade(center - 2, 27.85, 1.85, 1.65);
      }
    }
  }
  arcade(false, 10.08, 33.28, [14.5, 22.5, 30.5]);
  wall(33.64, -6.15, 0.72, 1.7, 4.2, m.stone);
  box(m.stone, 33.64, 3.78, -4, 0.72, 0.84, 2.6);
  arcade(true, -2.7, 31, [1, 9, 17, 25]);
  box(m.glow, 22, 4.108, 24.35, 23.8, 0.022, 0.09);
  box(m.glow, 28, 4.108, 7.75, 0.09, 0.022, 29.45);
  box(m.glow, 0, 3.23, 20.75, 9.8, 0.03, 0.09);
  k.light(-1.7, 3.17, 20.75, 6, 1.8, 3, 0xffdda8);
  k.light(1, 5, 27, 17, 8, 2.8, 0xfff6ea);
  k.light(30, 4, 10, 6, 32, 1.35, 0xffedd9);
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
  pave(30, 7.75, 8, 29.5, 5, 25);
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
  await waterfront(room);
}

// ECI faces east. Local x = -3 lines up with the sheltered end of the return.
export function eciDoor(k, r) {
  for (const [x, w] of [
    [-5.4, 2.2],
    [2.4, 8.2],
  ])
    k.box(m.stone, x, 2.25, r.d, w, 4.5, 0.24);
  k.box(m.stone, -3, 3.81, r.d, 2.6, 1.38, 0.24);
  for (const x of [-4.3, -1.7])
    k.box(m.bronze, x, 1.56, r.d, 0.065, 3.12, 0.32);
  k.box(m.bronze, -3, 3.12, r.d, 2.6, 0.065, 0.32);
  k.label("RIVER TERRACE", -3, 3.6, r.d - 0.14, 2.45, 0.31, Math.PI, "#483120");
  k.label(
    "Employment Cost Index",
    -3,
    3.6,
    r.d + 0.14,
    3.2,
    0.31,
    0,
    "#483120",
  );
}
