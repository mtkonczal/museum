import * as T from "three";
import { mats as m, standard, basic, random } from "../materials";
import { garden } from "./court";
const pi = Math.PI;
export function special(r, k, art, plinth, opening) {
  const { box, rod, block, shadow, add, label, light } = k,
    W = r.w / 2,
    D = r.d;
  function glazing(l, L, h, mat) {
    for (let s of [-1, 1]) {
      const a = s < 0 ? l : L,
        b = r.door + (s * opening) / 2;
      box(m.glass, (a + b) / 2, h / 2, 0, Math.abs(a - b), h, 0.06);
      for (let x of [a, b]) box(mat, x, h / 2, 0, 0.11, h, 0.16);
    }
    box(m.glass, r.door, (h + 3.3) / 2, 0, opening, h - 3.3, 0.06);
    box(mat, (l + L) / 2, 3.3, 0, L - l, 0.11, 0.16);
  }
  if (r.id === "gdp") {
    const [x, z, width, len, H, n] = r.stairs;
    glazing(-4, 5, 9, m.bronze);
    box(m.bronze, 1, 6.7, 0, 0.1, 4.6, 0.15);
    for (let side of [-1, 1]) {
      const X = x + (side * width) / 2;
      rod(m.bronze, [X, 1, z + len], [X, H + 1, z], 0.052);
      for (let i = 0; i <= n; i += 2) {
        const Z = z + len - (i * len) / n,
          Y = (H * i) / n;
        rod(m.bronze, [X, Y, Z], [X, Y + 1, Z], 0.026);
      }
      for (let i = 0; i < n; i++) {
        const Y = (H * (i + 1)) / n,
          Z = z + len - (i * len) / n;
        box(m.cement, X, Y / 2, Z - len / n / 2, 0.09, Y, len / n);
        box(m.bronze, x, Y + 0.01, Z - 0.023, width, 0.018, 0.046);
      }
    }
    for (let [a, b] of [
      [-W, x - width / 2],
      [x + width / 2, W],
    ]) {
      rod(m.bronze, [a, H + 1, z], [b, H + 1, z], 0.044);
      box(m.glass, (a + b) / 2, H + 0.5, z, b - a, 1, 0.04);
      for (let i = a; i <= b; i += 1.5)
        box(m.bronze, i, H + 0.5, z, 0.044, 1, 0.044);
    }
    // Glazing spans each coffered face.
    for (let s of [-1, 1]) {
      const geo = new T.BufferGeometry(),
        tri = [];
      for (let pts of [
        [
          [s * 6, 9, 4],
          [s * 6, 9, 17],
          [s, 12, 11.5],
          [s, 12, 9.5],
        ],
        [
          [-6, 9, 10.5 + s * 6.5],
          [6, 9, 10.5 + s * 6.5],
          [1, 12, 10.5 + s],
          [-1, 12, 10.5 + s],
        ],
      ]) {
        for (let i of [0, 1, 2, 2, 3, 0]) tri.push(...pts[i]);
      }
      geo.setAttribute("position", new T.Float32BufferAttribute(tri, 3));
      geo.computeVertexNormals();
      add(geo, m.glass, 0, 0, 0);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        for (let [a, b] of [
          [
            [s * 6, 9, 4 + 13 * t],
            [s * 1, 12, 9.5 + 2 * t],
          ],
          [
            [12 * t - 6, 9, 10.5 + s * 6.5],
            [2 * t - 1, 12, 10.5 + s],
          ],
        ])
          rod(m.iron, a, b, 0.073);
      }
      for (let i = 0; i <= 6; i++) {
        const t = i / 6,
          A = 6 - 5 * t,
          B = 6.5 - 5.5 * t,
          Y = 9 + t * 3;
        rod(m.iron, [s * A, Y, 10.5 - B], [s * A, Y, 10.5 + B], 0.062);
        rod(m.iron, [-A, Y, 10.5 + s * B], [A, Y, 10.5 + s * B], 0.062);
      }
      for (let j = 0; j < 6; j++) {
        box(m.cement, s * (W - 0.14), 7, 2 + j * 3.3, 0.35, 4, 0.26);
        box(m.sky, s * (W - 0.06), 7.2, 3.65 + j * 3.3, 0.05, 2.4, 3.02);
      }
    }
    light(0, 9, 10.5, 12, 13, 1.4);
    label("GROSS DOMESTIC PRODUCT", -W + 0.08, 4, 10, 10, 0.83, pi / 2);
    for (let i = 0; i < 3; i++) art(i, -W + 0.15, 14.5 - 4.4 * i, pi / 2, 4);
    plinth(3, -3.4, 12, 2.6);
    plinth(4, 0.6, 8, 2.45);
    art(5, -W + 0.15, 2.6, pi / 2, 3, H + 1.75);
  } else if (r.id === "cpi") {
    const g = garden(k),
      iron = m.iron;
    glazing(-W, W, 4, iron);
    const arc = (i, z, d = 0) => [
      (W - d) * Math.cos((i * pi) / 32),
      4 + (5.5 - d) * Math.sin((i * pi) / 32),
      z,
    ];
    for (let Z of [0, D]) {
      const fan = new T.Shape();
      fan.moveTo(-W, 0);
      fan.absellipse(0, 0, W, 5.5, pi, 0, true);
      add(new T.ShapeGeometry(fan, 48), m.glass, 0, 4, Z);
    }
    for (let j = 0; j <= 12; j++) {
      const z = (D * j) / 12;
      for (let i = 0; i < 32; i++) {
        rod(iron, arc(i, z), arc(i + 1, z), 0.046);
        if (j % 3 === 0) {
          rod(iron, arc(i, z, 0.46), arc(i + 1, z, 0.46), 0.063);
          rod(
            iron,
            arc(i, z, i % 2 ? 0.46 : 0),
            arc(i + 1, z, i % 2 ? 0 : 0.46),
            0.038,
          );
        }
        if (!j && i % 2 === 0) rod(iron, arc(i, 0), arc(i, D), 0.04);
        if (!j)
          for (let Z of [0, D]) {
            let [x, y] = arc(i, Z);
            rod(iron, [x, 4, Z], [x, y, Z], 0.026);
          }
      }
      for (let s of [-1, 1]) {
        box(iron, s * W, 2, z, 0.12, 4, 0.12);
        if (j % 3 === 0) {
          box(m.stone, s * (W - 0.25), 0.48, z, 0.58, 0.96, 0.65);
          box(iron, s * (W - 0.25), 2.55, z, 0.26, 3.1, 0.25);
          rod(iron, [s * (W - 0.25), 3, z], [s * (W - 1.15), 5.65, z], 0.087);
        }
      }
    }
    const glass = add(
      new T.CylinderGeometry(1, 1, D, 48, 1, true, -pi / 2, pi),
      m.glass,
      0,
      4,
      D / 2,
    );
    glass.rotation.x = -pi / 2;
    glass.scale.set(W, D / D, 5.5);
    box(m.glass, 0, 2, D, r.w, 4, 0.06);
    for (let x = -W; x <= W; x += 1.9) box(iron, x, 2, D, 0.1, 4, 0.1);
    for (let s of [-1, 1]) {
      box(m.glass, s * W, 2, D / 2, 0.05, 4, D);
      for (let h of [0.7, 3.3, 4]) box(iron, s * W, h, D / 2, 0.15, 0.14, D);
      for (let z of [2, 7, 12, 18]) {
        let x = s * 7.6;
        add(new T.CylinderGeometry(0.76, 0.49, 0.95, 24), m.stone, x, 0.475, z);
        k.shade(x, z, 3, 3);
        block(x, z, 1.5, 1.5);
        g.tree(x, 0.9, z, 4 + random() * 2);
        g.fern(x, 0.86, z, 1.4);
      }
      for (let z = 1; z < D; z += 1.6) g.fern(s * 8.5, 0, z, 1.47);
      for (let z of [4.5, 15]) {
        let x = s * 6.5;
        block(x, z, 0.85, 2.7);
        shadow(x, z, 0.8, 2.6);
        for (let j = 0; j < 7; j++) {
          box(m.oak, x + s * (j - 3) * 0.1, 0.53, z, 0.085, 0.07, 2.7);
          box(m.oak, x + s * 0.32, 0.64 + j * 0.094, z, 0.07, 0.075, 2.7);
        }
        for (let h of [-1, 1])
          for (let l of [-1, 1])
            box(iron, x + h * 0.29, 0.25, z + l * 1.13, 0.07, 0.5, 0.09);
      }
    }
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? -1 : 1,
        x = s * 3.22 + (i % 2) * 0.55,
        z = 3.2 + Math.floor(i / 2) * 4.65 + (i % 2) * 1.2;
      art(i, x, z, 0, 2.86);
      block(x, z, 3.14, 0.7);
      for (let side of [-1, 1]) {
        let X = x + side * 1.46;
        k.shade(X, z, 0.7, 1.35);
        rod(iron, [X, 0.03, z], [X, 2.89, z], 0.046);
        for (let f of [-1, 1])
          rod(iron, [X, 0.68, z], [X, 0.04, z + f * 0.5], 0.031);
        box(iron, X, 0.034, z, 0.075, 0.065, 1.1);
      }
      box(m.oak, x, 0.64, z, 3.03, 0.12, 0.16);
    }
    // The GDP hall shares the east edge of the glasshouse.
    for (let z = 2; z <= D + 4; z += 3.4) g.tree(12.5, 0, z, 6 + random() * 3);
    for (let x = -10; x < 11; x += 3) g.tree(x, 0, D + 3, 7);
    box(m.stone, 4, -0.26, D / 2 + 3, 27, 0.42, D + 6);
    g.finish();
  } else {
    glazing(-W, W, 4.6, m.walnut);
    for (let i = 0; i <= 4; i++) {
      let x = i * 4 - W;
      box(m.walnut, x, 4.4, D / 2, 0.33, 0.45, D);
      box(m.walnut, x, 4.21, D / 2, 0.43, 0.08, D);
      for (let j = 0; j <= 5; j++) {
        let z = (j * D) / 5;
        if (i === 0) {
          box(m.walnut, 0, 4.4, z, 16, 0.41, 0.32);
          box(m.walnut, 0, 4.21, z, 16, 0.08, 0.4);
        }
        if (i === 4 || j === 5) continue;
        box(m.sky, x + 2, 4.81, z + 1.9, 4, 0.06, 3.8);
        for (let s of [-1, 1]) {
          box(m.stone, x + 2 + s * 1.95, 4.62, z + 1.9, 0.1, 0.37, 3.8);
          box(m.stone, x + 2, 4.62, z + 1.9 + s * 1.85, 4, 0.37, 0.1);
        }
        if (i % 2 === 0 && j % 2 === 0) {
          rod(m.brass, [x + 3, 4.8, z + 1.9], [x + 3, 3.47, z + 1.9], 0.029);
          add(
            new T.CylinderGeometry(0.11, 0.44, 0.32, 28),
            m.brass,
            x + 3,
            3.55,
            z + 1.9,
          );
          add(new T.SphereGeometry(0.17, 16, 10), m.glow, x + 3, 3.41, z + 1.9);
          light(x + 2, 4.1, z + 1.9, 3, 3, 2, 0xffdeb0);
        }
      }
    }
    const books = [
      0x643a29, 0x715641, 0x283335, 0x9c7345, 0x352b21, 0x84604c,
    ].map((c) => standard(c));
    for (let s of [-1, 1]) {
      for (let h of [0.16, 0.81, 2.94, 4.05])
        box(m.walnut, s * 7.92, h, D / 2, 0.15, 0.115, D);
      for (let i = 0; i < 3; i++) {
        const z = 3.4 + i * 5.6;
        art(i * 2 + (s > 0 ? 1 : 0), s * 7.8, z, (-s * pi) / 2, 3.16);
        for (let j of [-1, 1])
          box(m.walnut, s * 7.9, 2.1, z + j * 1.82, 0.2, 4.2, 0.14);
        let Z = z + 2.8;
        block(s * 7.78, Z, 0.54, 1.52);
        for (let h = 0; h < 8; h++) {
          box(m.walnut, s * 7.7, 0.12 + h * 0.48, Z, 0.57, 0.065, 1.52);
          for (let a = 0; a < 13; a++) {
            const height = 0.26 + 0.15 * random();
            box(
              books[Math.floor(random() * 6)],
              s * 7.7,
              0.16 + h * 0.48 + height / 2,
              Z - 0.66 + a * 0.11,
              0.42,
              height,
              0.085,
            );
          }
        }
      }
      for (let z of [5, 11.5]) {
        let x = s * 3.35;
        block(x, z, 3.36, 3.24);
        shadow(x, z, 1.6, 3);
        box(m.walnut, x, 0.84, z, 1.76, 0.12, 3.1);
        for (let a of [-1, 1])
          for (let b of [-1, 1]) {
            box(m.walnut, x + a * 0.7, 0.42, z + b * 1.36, 0.12, 0.84, 0.12);
            let X = x + a * 1.28,
              Z = z + b * 0.79;
            k.shade(X, Z, 1.54, 1.54);
            box(m.walnut, X, 0.48, Z, 0.63, 0.1, 0.62);
            box(m.walnut, X + a * 0.32, 1.07, Z, 0.078, 0.24, 0.62);
            for (let i = -1; i <= 1; i++)
              box(m.walnut, X + a * 0.3, 0.78, Z + i * 0.23, 0.052, 0.62, 0.05);
            for (let A of [-1, 1])
              for (let B of [-1, 1])
                box(
                  m.walnut,
                  X + A * 0.26,
                  0.23,
                  Z + B * 0.25,
                  0.064,
                  0.46,
                  0.065,
                );
          }
        for (let a of [-1, 1]) {
          rod(m.brass, [x, 0.89, z + a * 0.83], [x, 1.47, z + a * 0.83], 0.027);
          box(m.brass, x, 0.94, z + a * 0.83, 0.22, 0.07, 0.31);
          add(
            new T.CylinderGeometry(0.115, 0.115, 0.56, 14, 1, false, 0, pi),
            m.brass,
            x,
            1.44,
            z + a * 0.83,
          ).rotation.x = -pi / 2;
          box(m.brass, x, 1.42, z + a * 0.83, 0.26, 0.035, 0.58);
          box(m.glow, x, 1.4, z + a * 0.83, 0.28, 0.04, 0.52);
        }
      }
    }
    label(
      "PRICES & PRODUCTIVITY",
      -7.72,
      3.39,
      9,
      3.48,
      0.35,
      pi / 2,
      "#eed5a5",
    );
  }
}
