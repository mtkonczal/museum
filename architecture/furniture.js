import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { basic, loader, mats as m, standard } from "../materials";
import { WINTER, patchWinterSnow } from "./winter";

const hide = standard(0x76442d, { roughness: 0.54 }),
  stone = standard(0xcabea7);

// A thin seat on recessed supports. The same footprint keeps the aisle clear.
export function bench(k, x, z, width, finish, yaw = 0, back = false, y = 0) {
  const side = Math.abs(Math.sin(yaw)) > 0.5;
  const w = side ? 0.56 : width,
    d = side ? width : 0.56;
  const frame = finish === stone ? stone : finish === m.oak ? m.bronze : m.iron;
  const p = (u, h, v) => [
    x + u * Math.cos(yaw) + v * Math.sin(yaw),
    y + h,
    z - u * Math.sin(yaw) + v * Math.cos(yaw),
  ];
  const place = k.seat(x, z, w, d, yaw, y, !back);
  k.block(x, z, w, d);
  k.shade(x, z, w + 0.6, d + 0.6, y);
  const slab = (h, v, t, depth) => {
    const o = k.add(
      new RoundedBoxGeometry(width, t, depth, 2, 0.018),
      finish,
      ...p(0, h, v),
    );
    o.userData.seat = place;
    o.rotation.y = yaw;
    o.castShadow = o.receiveShadow = true;
  };
  slab(0.435, 0, 0.085, 0.56);
  k.box(frame, ...p(0, 0.378, 0), width - 0.055, 0.03, 0.5, yaw, 0, 0, place);
  for (const s of [-1, 1]) {
    const u = s * (width / 2 - 0.235);
    k.box(
      frame,
      ...p(u, 0.183, 0),
      finish === stone ? 0.22 : 0.038,
      0.366,
      0.415,
      yaw,
      0,
      0,
      place,
    );
    if (back)
      k.box(
        frame,
        ...p(u, 0.595, -0.235),
        0.034,
        0.47,
        0.037,
        yaw,
        0,
        0,
        place,
      );
  }
  if (back) slab(0.765, -0.237, 0.235, 0.064);
}
export function courtSeat(k) {
  bench(k, 17.5, 7.6, 2.15, stone, -Math.PI / 2);
}
export function seating(k, r) {
  if (r.hall)
    for (const s of [-1, 1])
      bench(
        k,
        s * 13.7,
        r.hall.center - 4.7,
        1.85,
        hide,
        (-s * Math.PI) / 2,
        true,
        r.hall.floor,
      );
  if (r.partition && r.id !== "jolts")
    bench(k, 0, r.partition[1] + r.partition[3] / 2 + 1.05, 2, m.oak);
  if (r.id === "gdp") bench(k, 2.15, 16.8, 2, hide);
}

// Entry-local coordinates. The open pair of doors looks south down the
// garden axis. The west opening in River Terrace is at world z 38..41.
function garden({ box, label, plane, rod }) {
  const soil = standard(0x34281e, { roughness: 0.96 });
  if (WINTER) patchWinterSnow(soil, 0.94, "soil");
  box(m.stone, 0, 3.97, 7, 7, 1.06, 0.28);
  box(m.bronze, 0, 3.4, 7, 7, 0.1, 0.32);
  box(m.bronze, 0, 3.05, 7, 3.4, 0.54, 0.19);
  label("Garden Path", 0, 3.06, 6.89, 2.55, 0.32, Math.PI, "#fff3d7");
  label("Working Macro Museum", 0, 3.06, 7.11, 3.05, 0.32, 0, "#fff3d7");
  box(m.cement, 0, 3.55, 8.35, 7.6, 0.23, 2.7);
  box(m.glow, 0, 3.425, 9.5, 6, 0.025, 0.08);
  box(m.stone, 0, -0.27, 19, 8, 0.43, 24);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 4; j++)
      box(m.floor, -3 + j * 2, -0.04, 7.75 + i * 1.5, 1.993, 0.08, 1.493);
  for (const s of [-1, 1]) {
    box(m.glass, s * 2.55, 1.7, 7, 1.7, 3.4, 0.05);
    for (const x of [1.69, 3.39]) box(m.bronze, s * x, 1.7, 7, 0.11, 3.4, 0.18);
    box(m.bronze, s * 2.55, 0.12, 7, 1.7, 0.24, 0.15);
    box(m.glass, s * 1.69, 1.4, 7.84, 0.055, 2.8, 1.68);
    box(m.bronze, s * 1.69, 1.4, 8.66, 0.1, 2.8, 0.09);
    for (const y of [0.07, 2.75])
      box(m.bronze, s * 1.69, y, 7.84, 0.11, 0.12, 1.68);
    rod(m.brass, [s * 1.59, 0.75, 8.45], [s * 1.59, 1.6, 8.45], 0.03);
    for (let i = 0; i < 3; i++) {
      const x = s * 2.82,
        z = 10 + 4 * i;
      box(m.stone, x, 0.31, z, 1.75, 0.62, 3.85);
      // Dark soil/mulch bed sits visibly above the stone base (top y = 0.645)
      // framed inside a thin perimeter coping lip so every trunk reads as planted.
      box(soil, x, 0.63, z, 1.56, 0.03, 3.66);
      for (const side of [-1, 1]) {
        box(m.stone, x + side * 0.825, 0.65, z, 0.1, 0.06, 3.85);
        box(m.stone, x, 0.65, z + side * 1.875, 1.75, 0.06, 0.1);
      }
    }
  }
  box(m.stone, -3.96, 2.6, 13.5, 0.08, 5.2, 13);
  // West spur: walk-through portal back to www.workingmacro.org.
  for (const side of [-1, 1]) {
    box(m.stone, -3.85, 0.61, 25.5 + side * 3.75, 0.3, 1.22, 3.5);
    const edge = 25.5 + side * 2.15;
    box(m.stone, -17, 0.46, edge, 26, 0.92, 0.3);
    box(m.bronze, -17, 0.94, edge, 26, 0.04, 0.32);
    for (let i = 0; i < 13; i++)
      box(m.floor, -5 - i * 2, -0.04, 25.5 + side, 1.993, 0.08, 1.993);
    box(m.bronze, -15.45, 1.75, 25.5 + side * 1.78, 0.18, 3.5, 0.18);
    box(m.glow, -15.45, 1.66, 25.5 + side * 1.67, 0.05, 3.32, 0.04);
  }
  box(m.stone, -17, -0.27, 25.5, 26, 0.43, 4.6);
  box(m.bronze, -15.45, 3.54, 25.5, 0.22, 0.22, 3.74);
  box(m.glow, -15.45, 3.41, 25.5, 0.05, 0.04, 3.38);
  box(m.glow, -15.45, 0.015, 25.5, 0.08, 0.03, 3.38);
  box(m.bronze, -15.36, 3.12, 25.5, 0.12, 0.52, 3.32);
  label(
    "Back to Working Macro!",
    -15.29,
    3.12,
    25.5,
    3.1,
    0.31,
    Math.PI / 2,
    "#fff3d7",
  );
  const veil = plane(
    basic(0xf4f9f9, {
      transparent: true,
      opacity: 0.72,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    -15.46,
    1.44,
    25.5,
    3.3,
    2.84,
    Math.PI / 2,
  );
  veil.userData.portal = true;
  const portalMat = basic(0xffffff, {
    transparent: true,
    opacity: 0.96,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const portalArt = plane(
    portalMat,
    -15.43,
    1.48,
    25.5,
    2.95,
    2.17,
    Math.PI / 2,
  );
  portalArt.userData.portal = true;
  // Non-blocking async load so the portal illustration never delays or breaks startup.
  loader.load(
    "./working-macro-portal.webp",
    (tex) => {
      tex.colorSpace = T.SRGBColorSpace;
      portalMat.map = tex;
      portalMat.needsUpdate = true;
    },
    undefined,
    () => {},
  );
  box(m.stone, 0, 0.61, 30.8, 8, 1.22, 0.4);
  box(m.bronze, 0, 1.24, 30.8, 8, 0.055, 0.46);
  box(m.stone, 3.85, 0.61, 20.75, 0.3, 1.22, 3.5);
  label("←   Visiting Exhibits", 0, 0.89, 30.58, 3.4, 0.32, Math.PI);
}

export function welcome(k, layout) {
  // Close the 0.5 m slots between the lobby (outer walls at x = ±3.5) and the
  // study and JOLTS (walls at ±4). A recessed concrete reveal, set 0.3 m back
  // from the court frontage and up to the study roof, hides the void behind.
  for (const s of [-1, 1])
    k.box(m.cement, s * 3.75, 2.6, 3.83, 0.52, 5.2, 7.06);
  // The open space behind the lobby, between JOLTS and the study, keeps its
  // sight line from the north. Give it a floor, and face the study's west
  // side, which has no outer skin and showed the reading room through it.
  garden(k);
  k.box(m.stone, 3.96, 2.6, 13.03, 0.08, 5.2, 11.94);
  // Line the short lobby independently of the old demo chart shadows.
  for (const s of [-1, 1]) {
    k.box(m.oak, s * 3.455, 2.12, 3.5, 0.08, 4.24, 7);
    k.box(m.bronze, s * 3.4, 0.07, 3.5, 0.045, 0.14, 7);
  }
  const x = -2.35,
    z = 2.68;
  k.block(x, z, 1.05, 2.55);
  k.shade(x, z, 1.7, 3.2);
  k.box(m.bronze, x, 0.07, z, 0.8, 0.14, 2.27);
  k.box(m.oak, x, 0.455, z, 0.92, 0.65, 2.4);
  k.box(stone, x, 0.82, z, 1.05, 0.085, 2.55);
  k.box(m.bronze, x, 0.872, z - 0.23, 0.94, 0.019, 0.71);
  const scale = 0.0079;
  function slab(mat, cx, cz, w, d, h) {
    k.box(
      mat,
      x + (cx + 13) * scale,
      0.882 + h / 2,
      z - 0.23 + (cz - 3) * scale,
      w * scale,
      h,
      d * scale,
    );
  }
  const c = layout.court;
  slab(stone, 0, 0, 2 * (c.x + c.walk), 2 * (c.z + c.walk), 0.012);
  slab(stone, 0, 33, 8, 24, 0.012);
  slab(stone, -10, 39.5, 12, 4, 0.012);
  slab(m.iron, 0, 0, 2 * c.pool[0], 2 * c.pool[1], 0.019);
  for (const r of layout.rooms) {
    const draw = (front, end, width) => {
      const a = (r.turn * Math.PI) / 2,
        t = (front + end) / 2;
      slab(
        r.id === "entry" ? m.brass : m.oak,
        r.x + Math.sin(a) * t,
        r.z + Math.cos(a) * t,
        r.turn % 2 ? end - front : width,
        r.turn % 2 ? width : end - front,
        0.047,
      );
    };
    draw(0, r.hall?.throat ?? r.d, r.w);
    if (r.hall) draw(r.hall.throat, r.d, r.hall.width);
    if (r.id === "study") {
      draw(r.d, r.d + 3.5, 10);
      slab(m.oak, 25, 40.75, 42, 8.5, 0.047);
      slab(m.oak, 42, 21.75, 8, 29.5, 0.047);
      slab(stone, 29, 49, 50, 8, 0.03);
      slab(stone, 50, 26, 8, 38, 0.03);
    }
  }
  k.label(
    "Working Macro Museum",
    x + 0.469,
    0.51,
    z,
    2.05,
    0.225,
    Math.PI / 2,
    "#35291f",
  );
  // Welcome sign mounted on a bronze architectural bar above the Water Court doorway
  k.box(m.bronze, 0, 3.72, 0.08, 4.95, 0.46, 0.08);
  k.label(
    "Welcome! Explore the Latest Data Release Galleries",
    0,
    3.72,
    0.13,
    4.6,
    0.27,
    0,
    "#fff6e3",
  );
  bench(k, 2.91, 3.6, 1.68, hide, -Math.PI / 2, true);
}

// Both original entry shells span 16 m. A future short bake already fits.
export function fitEntrance(model, room) {
  if (room.id !== "entry") return;
  const size = new T.Box3().setFromObject(model).getSize(new T.Vector3());
  // Both shells have a single flat rear wall. Keep the side walls and
  // their baked UVs intact when replacing it with the glazed entrance.
  model.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry,
      p = g.attributes.position;
    const indices =
      g.index?.array ?? Array.from({ length: p.count }, (_, i) => i);
    const keep = [];
    for (let i = 0; i < indices.length; i += 3) {
      const tri = indices.slice(i, i + 3);
      if (!tri.every((j) => Math.abs(p.getZ(j) - size.z) < 0.001))
        keep.push(...tri);
    }
    if (keep.length !== indices.length) g.setIndex(keep);
  });
  model.scale.z *= room.d / size.z;
}
