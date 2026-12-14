import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mats as m, standard } from "../materials";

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
  const place = k.seat(x, z, w, d, yaw, y);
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

// The relief is oriented like the visitor's view, with the court ahead.
export function welcome(k, layout) {
  // Close the 0.5 m slots between the lobby (outer walls at x = ±3.5) and the
  // study and JOLTS (walls at ±4). A recessed concrete reveal, set 0.3 m back
  // from the court frontage and up to the study roof, hides the void behind.
  for (const s of [-1, 1])
    k.box(m.cement, s * 3.75, 2.6, 3.83, 0.52, 5.2, 7.06);
  // The open space behind the lobby, between JOLTS and the study, keeps its
  // sight line from the north. Give it a floor, and face the study's west
  // side, which has no outer skin and showed the reading room through it.
  k.box(m.stone, 0, -0.05, 13.03, 7.96, 0.1, 11.94);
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
    "Macro Desk Museum",
    x + 0.469,
    0.51,
    z,
    2.05,
    0.225,
    Math.PI / 2,
    "#35291f",
  );
  bench(k, 2.91, 3.6, 1.68, hide, -Math.PI / 2, true);
  for (let i = 0; i < 3; i++) {
    const h = 0.44 + i * 0.13;
    k.box(m.oak, 2.87, h, 1.78, 0.44, 0.05, 0.44);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        k.rod(
          m.iron,
          [2.87 + s * (0.2 + i * 0.043), h - 0.42, 1.78 + t * 0.19],
          [2.87 + s * 0.15, h, 1.78 + t * 0.15],
          0.016,
        );
  }
  k.block(2.87, 1.78, 0.59, 0.47);
}

// Both original entry shells span 16 m. A future short bake already fits.
export function fitEntrance(model, room) {
  if (room.id !== "entry") return;
  const size = new T.Box3().setFromObject(model).getSize(new T.Vector3());
  model.scale.z *= room.d / size.z;
}
