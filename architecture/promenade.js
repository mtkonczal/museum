import { mats as m } from "../materials";
import { bench } from "./furniture";
import { walkY as y, southEdge, eastEdge, stairs, run, lindens } from "./walk";

export function promenade(k) {
  const { box, block, rod, label } = k;
  const southSpan = eastEdge + 8; // -8 .. eastEdge (48m)
  const southMid = (eastEdge - 8) / 2;
  const eastW = eastEdge - 26; // 14m
  const eastMid = (26 + eastEdge) / 2;
  const eastLen = southEdge + 18; // -18 .. southEdge (58m)
  const eastZMid = (southEdge - 18) / 2;

  // Two L-shaped retaining plinths strictly outside the museum footprint
  box(m.stone, southMid, -2.5, (19 + southEdge) / 2, southSpan, 4.64, southEdge - 19);
  box(m.stone, eastMid, -2.5, eastZMid, eastW, 4.64, eastLen);
  box(m.stone, southMid, -0.1, southEdge - 0.07, southSpan, 0.2, 0.18);
  box(m.stone, eastEdge - 0.07, -0.1, eastZMid, 0.18, 0.2, eastLen - 0.16);
  // Stone end walls screen the unmodeled service side of the island.
  box(m.stone, -8.01, 0.68, southEdge + 1.9, 0.4, 5.3, 3.8);
  box(m.stone, eastEdge + 1.9, 0.68, -18.51, 3.8, 5.3, 0.4);
  block(eastEdge + 1.9, -18.51, 3.8, 0.4);
  function deck(x, z, n, l) {
    box(m.bronze, x, y - 1.6, z, n * 2, 3.16, l * 2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < l; j++)
        box(
          m.floor,
          x - n + 2 * i + 1,
          y - 0.055,
          z - l + 2 * j + 1,
          1.99,
          0.11,
          1.99,
        );
  }
  deck(20, southEdge + 4, 28, 4);
  deck(eastEdge + 4, 11, 4, 29);
  // Bronze guard with a stone curb. Short returns close the ends of the path.
  function rail(x, z, dx, dz) {
    const count = Math.ceil(Math.hypot(dx, dz) / 1.8);
    box(
      m.stone,
      x + dx / 2,
      y + 0.09,
      z + dz / 2,
      Math.abs(dx) || 0.44,
      0.18,
      Math.abs(dz) || 0.44,
    );
    for (let i = 0; i <= count; i++)
      box(
        m.bronze,
        x + (dx * i) / count,
        y + 0.65,
        z + (dz * i) / count,
        0.055,
        1.06,
        0.055,
      );
    for (const h of [0.42, 0.76, 1.18])
      rod(
        m.bronze,
        [x, y + h, z],
        [x + dx, y + h, z + dz],
        h === 1.18 ? 0.044 : 0.018,
      );
  }
  rail(-7.8, southEdge + 7.75, eastEdge + 15.55, 0);
  rail(eastEdge + 7.75, -18.25, 0, southEdge + 26);
  rail(-7.8, southEdge + 3.8, 0, 3.95);
  for (const { x, z, side } of stairs) {
    const at = (u, h, v) => (side ? [x + v, h, z + u] : [x + u, h, z + v]);
    for (let i = 0; i < 12; i++) {
      const top = (y * (i + 0.5)) / 12;
      box(
        m.stone,
        ...at(0, (top + y) / 2, (run * (i + 0.5)) / 12),
        side ? run / 12 : 2.66,
        top - y,
        side ? 2.66 : run / 12,
      );
    }
    for (const u of [-1.25, 1.25]) {
      rod(m.bronze, at(u, 0.93, 0), at(u, y + 0.93, run), 0.041);
      for (let i = 0; i <= 4; i++)
        rod(
          m.bronze,
          at(u, (y * i) / 4 - 0.08, (run * i) / 4),
          at(u, (y * i) / 4 + 0.93, (run * i) / 4),
          0.029,
        );
    }
  }
  box(m.bronze, -7.46, 1.5, southEdge - 1.9, 0.06, 0.46, 2.35);
  label("←   River Walk", -7.42, 1.5, southEdge - 1.9, 2, 0.31, Math.PI / 2, "#fff3d7");
  label("River Walk", eastEdge - 0.74, 3.73, -15.5, 2.25, 0.33, -Math.PI / 2);
  label("ECI Library", eastEdge + 0.02, 3.73, -15.5, 2.1, 0.33, Math.PI / 2);
  for (const [x, z] of lindens) {
    block(x, z, 1.58, 1.58);
    box(m.stone, x, y + 0.22, z, 1.58, 0.44, 1.58);
    box(m.iron, x, y + 0.45, z, 1.44, 0.035, 1.44);
    k.shade(x, z, 3.4, 3.4, y);
  }
  for (const x of [7, 17, 26, 34]) bench(k, x, southEdge + 1.25, 2.55, m.oak, 0, true, y);
  for (const z of [30, 21, 12.5, 3.5, -5.5])
    bench(k, eastEdge + 1.25, z, 2.55, m.oak, Math.PI / 2, true, y);
}
