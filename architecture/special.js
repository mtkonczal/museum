import { pane } from "./glazing";
import * as T from "three";
import { mats as m, standard, basic, random } from "../materials";

const pi = Math.PI;
export function special(r, k, art, plinth, opening) {
  const { box, rod, block, shadow, add, label, light } = k,
    W = r.w / 2,
    D = r.d;
  function glazing(l, L, h, mat) {
    for (let s of [-1, 1]) {
      const a = s < 0 ? l : L,
        b = r.door + (s * opening) / 2;
      pane(k, (a + b) / 2, 0, Math.abs(a - b), h, "study");
      for (let x of [a, b]) box(mat, x, h / 2, 0, 0.11, h, 0.16);
    }
    box(m.glass, r.door, (h + 3.3) / 2, 0, opening, h - 3.3, 0.06);
    box(mat, (l + L) / 2, 3.3, 0, L - l, 0.11, 0.16);
  }
  {
    glazing(-W, W, 4.6, m.walnut);
    // Close the top of the study from outside: a roof slab over the coffers and
    // a fascia above the glazing and walls, so the court never sees into it.
    box(m.cement, 0, 5.03, D / 2, 2 * W + 0.3, 0.3, D + 0.3);
    box(m.cement, 0, 4.82, -0.08, 2 * W + 0.3, 0.44, 0.16);
    for (const s of [-1, 1])
      box(m.cement, s * (W + 0.08), 4.82, D / 2, 0.16, 0.44, D + 0.3);
    for (let i = 0; i <= 4; i++) {
      // Edge beams sit inside the walls instead of straddling them.
      let x = i * 4 - W,
        beam = Math.min(W - 0.22, Math.max(-W + 0.22, x));
      box(m.walnut, beam, 4.4, D / 2, 0.33, 0.45, D - 0.4);
      box(m.walnut, beam, 4.21, D / 2, 0.43, 0.08, D - 0.4);
      for (let j = 0; j <= 5; j++) {
        let z = (j * D) / 5;
        if (i === 0) {
          const zb = Math.min(D - 0.2, Math.max(0.2, z));
          box(m.walnut, 0, 4.4, zb, 2 * W - 0.1, 0.41, 0.32);
          box(m.walnut, 0, 4.21, zb, 2 * W - 0.1, 0.08, 0.4);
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
        }
      }
    }
    // One area light per row of lamps instead of one per lamp: every lit
    // area light is shaded on every pixel, including the court seen through
    // the glass. Intensity is scaled so the total output stays the same.
    for (const x of [-6, 2])
      light(x, 4.1, D / 2, 3, 18.2, (2 * 9) / 18.2, 0xffdeb0);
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
      for (let z of [5.65, 11.5]) {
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
