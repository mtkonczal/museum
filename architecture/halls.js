import { pane, guard } from "./glazing.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import * as T from "three";
import { profile } from "../profile";
import { mats as m, standard, basic, canvas, ink } from "../materials.js";
const pi = Math.PI;
// A single flight description drives the baked treads, soffits, handrails and walking surface.
function stairs(r, k) {
  const { box, rod } = k;
  for (const [x, z, w, d, top, base, n] of r.flights) {
    const rise = top - base,
      len = Math.hypot(d, rise),
      angle = Math.atan(rise / d);
    const stone = r.id === "cpi" ? m.plaster : r.pit ? m.stone : m.cement;
    if (!r.pit)
      box(stone, x, (top + base) / 2 - 0.23, z + d / 2, w, 0.32, len, 0, angle);
    for (let s of [-1, 1]) {
      const X = x + s * (w / 2 - 0.07);
      if (!r.pit)
        box(
          stone,
          X,
          (top + base) / 2 - 0.105,
          z + d / 2,
          0.16,
          0.56,
          len,
          0,
          angle,
        );
      const metal = r.id === "cpi" ? m.iron : m.brass;
      rod(metal, [X, top + 1, z], [X, base + 1, z + d], 0.043);
      if (r.id === "cpi") {
        guard(k, [X, top, z], [X, base, z + d], 1);
        rod(metal, [X, top + 1, z], [x + (s * w) / 2, top + 1.08, z], 0.041);
      }
      for (let i = 0; i <= 6; i++) {
        const y = top - (rise * i) / 6,
          Z = z + (d * i) / 6;
        rod(metal, [X, y, Z], [X, y + 1, Z], 0.026);
        rod(metal, [X, y, Z], [X, y + 0.075, Z], 0.07);
      }
    }
    for (let i = 0; i < n; i++)
      box(
        r.id === "cpi" ? m.silver : m.bronze,
        x,
        top - (rise * i) / n + 0.007,
        z + (d * (i + 0.89)) / n,
        w - 0.18,
        0.01,
        0.022,
      );
  }
}
function rail(k, x, z, X, Z, h, mode) {
  const { rod } = k,
    len = Math.hypot(X - x, Z - z);
  const metal = mode === "jobs" ? m.brass : mode === "cpi" ? m.iron : m.bronze;
  const pt = (t, y) => [x + (X - x) * t, h + y, z + (Z - z) * t];
  rod(metal, pt(0, 1.08), pt(1, 1.08), 0.037);
  if (mode === "cpi") guard(k, pt(0, 0), pt(1, 0), 1.055);
  else
    for (let y of [0.14, mode === "jobs" ? 0.96 : 0.55])
      rod(metal, pt(0, y), pt(1, y), 0.021);
  const n = Math.ceil(len / (mode === "jobs" ? 1.25 : 1.9));
  for (let i = 0; i <= n; i++) {
    rod(metal, pt(i / n, 0), pt(i / n, 1.08), 0.027);
    if (mode === "jobs" && i) {
      for (let sign of [-1, 1])
        rod(
          m.bronze,
          pt((i - 1) / n, 0.55 + 0.39 * sign),
          pt(i / n, 0.55 - 0.39 * sign),
          0.02,
        );
      rod(m.brass, pt((i - 0.5) / n, 0.49), pt((i - 0.5) / n, 0.61), 0.074);
    }
  }
}
export function modernHall(r, k, art, plinth, opening) {
  const { box, light, label, shadow, block, rod } = k,
    W = r.w / 2,
    D = r.d,
    gdp = r.id === "gdp",
    H = gdp ? 14 : 9;
  stairs(r, k);
  const [x, z, w, d, Y] = r.flights[0],
    a = x - w / 2,
    b = x + w / 2;
  const wall = gdp ? m.cement : m.plaster;
  for (const y of gdp ? [Y, Y * 2] : [Y]) {
    if (gdp) {
      box(wall, 0, y - 0.16, z, r.w, 0.32, 0.055);
      box(wall, -5, y - 0.16, (D + z) / 2, 0.05, 0.32, D - z);
    } else {
      // Return the fascia only along exposed edges, below the oak nosing.
      for (const [l, h] of [
        [-5, a],
        [b, W],
      ]) {
        box(wall, (l + h) / 2, y - 0.175, z, h - l, 0.29, 0.055);
        box(m.ash, (l + h) / 2, y - 0.016, z, h - l, 0.03, 0.062);
      }
      box(wall, -5, y - 0.175, (D + z) / 2, 0.05, 0.29, D - z);
      box(m.ash, -5, y - 0.016, (D + z) / 2, 0.06, 0.03, D - z);
    }
    rail(k, -5, z, gdp && y > Y ? W : a, z, y, r.id);
    rail(k, -5, z, -5, D, y, r.id);
    if (!gdp || y === Y) rail(k, b, z, W, z, y, r.id);
    if (gdp) {
      for (let j = 0; j < 4; j++) {
        const Z = [3.08, 16.47, 19.91, 23.31][j];
        art(
          4 + j + (y > Y ? 4 : 0),
          -W + 0.15,
          Z,
          pi / 2,
          j ? 2.73 : 2.24,
          y + 1.75,
        );
        shadow(-W, Z, 0.02, 4.92, y);
        for (let s of [-1, 1]) {
          box(m.walnut, -W + 0.05, y + 1.91, Z + s * 1.66, 0.1, 3.78, 0.06);
          box(m.glow, -7.2, y + 3.86, Z + s * 0.92, 0.13, 0.05, 0.13);
        }
      }
      for (let j = 0; j < 9; j++)
        box(m.walnut, -8 + j * 2, y + 1.92, 0.07, 0.052, 3.84, 0.12);
      for (let j = 0; j < 6; j++)
        box(m.glow, -4 + j * 2.2, y + 3.84, 2.4, 0.13, 0.05, 0.13);
    }
  }
  if (gdp) {
    const [sx, sz, sw, sd, sy] = r.flights[1];
    label(
      "←   Level 2     /     Stairs to level 3",
      x,
      Y + 1.76,
      0.15,
      4.65,
      0.41,
      0,
      "#fff0cb",
    );
    label("Level 3   →", sx, sy + 1.8, 0.15, 2.43, 0.32, 0, "#fff0cb");
    label("Level 3   ↑", sx, Y + 3.04, 14.075, 1.87, 0.3, 0, "#fff0cb");
    box(m.walnut, sx, Y + 3.04, 14, 2.14, 0.42, 0.06);
    for (let sign of [-1, 1])
      rod(
        m.bronze,
        [sx + sign * 0.84, Y + 3.23, 14],
        [sx + sign * 0.84, Y + 3.93, 14],
        0.014,
      );
    rail(k, sx - sw / 2, sz + sd, -5, sz + sd, sy, r.id);
    box(wall, sx, sy - 0.16, sz + sd, sw, 0.32, 0.09);
    box(wall, -5.1, sy - 0.16, sz + sd, 0.35, 0.32, 0.09);
    for (let y of [4.2, 8.4]) {
      for (let i = 0; i < 3; i++) {
        const x = -2.32 + 2.12 * i;
        box(m.walnut, x, y + 1.9, 0.12, 1.96, 3.73, 0.12);
        box(m.walnut, x, y + 1.89, 0.21, 1.82, 3.58, 0.08);
      }
      light(-2, y + 3.64, 2.1, 7, 2.1, 2.3);
      label(
        y === 4.2
          ? "LEVEL  2     /     Upper gallery     →"
          : "LEVEL  3     /     Overlook",
        -9.38,
        y + 2.93,
        3,
        2.45,
        0.26,
        pi / 2,
        "#ffeed0",
      );
    }
    for (let s of [-1, 1]) {
      const edge = r.door + (s * opening) / 2,
        out = s < 0 ? -5 : 6;
      pane(k, (edge + out) / 2, 0, Math.abs(edge - out), 4);
      box(m.bronze, edge, 2, 0, 0.09, 4, 0.14);
      box(wall, s < 0 ? -4.76 : 7.48, 1.83, 5, 0.55, 3.66, 0.62);
    }
    box(m.glass, r.door, 3.8, 0, opening, 0.8, 0.055);
    for (let j = 0; j <= 6; j++)
      box(wall, -4 + (j * 11) / 6, 14.2, 13.5, 0.36, 0.95, 15.5);
    for (let j = 0; j <= 8; j++)
      box(wall, 1.5, 14.2, 6 + (j * 15) / 8, 11.2, 0.95, 0.36);
    box(m.glass, 1.5, 14.73, 13.5, 11.4, 0.04, 15.3);
    light(1, 13.6, 13, 10, 14, 3.5);
    // Line the rear of the exhibit wall so its projecting frame backs
    // and light hoods cannot poke through into the ground-floor passage.
    box(wall, -5.10, 1.92, (D + 5) / 2, 0.18, 3.84, D - 5);
    box(m.bronze, -5.195, 0.08, (D + 5) / 2, 0.025, 0.16, D - 5);
    // Cover the bottom of the upper flight where it meets the soffit.
    box(m.walnut, -7.25, 3.78, (D + 5) / 2, 4.49, 0.16, D - 5);
    label(
      "G R O S S   D O M E S T I C   P R O D U C T",
      -4.4,
      // Clear of the frames and their stone hoods when seen from below,
      // centred over the three bays.
      3.62,
      13.55,
      10,
      0.51,
      pi / 2,
    );
    for (let j = 0; j < 3; j++) {
      const Z = 18.2 - 4.65 * j;
      box(m.stone, -4.91, 3.06, Z, 0.44, 0.15, 4.5);
      for (const s of [-1, 1])
        box(wall, -4.85, 1.56, Z + 2.24 * s, 0.3, 3.12, 0.14);
      box(m.glow, -4.76, 2.97, Z, 0.09, 0.025, 2.65);
      art(j, -4.74, Z, pi / 2, j ? 3.25 : 3.6);
    }
    plinth(3, 0.15, 15, 2.24, pi);
    shadow(-4.9, 14, 0.18, 17);
    // Hang the 6 condensed PCE charts along GDP's right wall (+X),
    // entirely beyond the stair run. Keep every view on level ground.
    const pceSlots = [14.95, 16.76, 18.57, 20.38, 22.19, 24.0];
    for (let j = 0; j < pceSlots.length; j++) {
      if ((r.mounts ?? r.charts)[12 + j])
        art(12 + j, W - 0.16, pceSlots[j], -pi / 2, 1.55);
    }
    label(
      "PERSONAL CONSUMPTION EXPENDITURES",
      W - 0.14,
      3.52,
      19.0,
      7.4,
      0.34,
      -pi / 2,
    );
  } else {
    const door = r.door;
    for (const [l, L] of [
      [-W, door - opening / 2],
      [door + opening / 2, 0.6],
    ]) {
      pane(k, (l + L) / 2, 0, L - l, 4.2);
      for (let u of [l, L]) box(m.iron, u, 2.1, 0, 0.05, 4.2, 0.08);
    }
    box(m.glass, door, 3.91, 0, opening, 0.65, 0.05);
    // Leave the white oak portal clear across the side aisle.
    for (let u of [-9.3, -5.35]) box(m.ash, u, 2, 5, 0.24, 4, 1.6);
    box(m.ash, -7.3, 3.83, 5, 4.3, 0.33, 1.6);
    // The shell cutout runs from -4 to 5 and 6 to 16.
    box(m.sky, 0.5, 9.5, 11, 9, 0.04, 10);
    for (const side of [-1, 1]) {
      box(m.plaster, 0.5 + side * 4.55, 9.25, 11, 0.1, 0.5, 10);
      box(m.plaster, 0.5, 9.25, 11 + side * 5.05, 9, 0.5, 0.1);
      box(m.silver, 0.5 + side * 4.48, 9.42, 11, 0.04, 0.06, 10);
      box(m.silver, 0.5, 9.42, 11 + side * 4.98, 8.96, 0.06, 0.04);
    }
    for (const s of [-1, 1]) {
      box(m.iron, 0.5 + s * 6.3, 8.972, D / 2, 0.043, 0.045, D - 1);
      for (let z = 2; z < D; z += 3)
        box(m.glow, 0.5 + s * 6.3, 8.93, z, 0.075, 0.06, 0.46);
    }
    light(0.5, 8.85, 11, 9, 10, 3.3, 0xfffafa);
    // Keep the title below the soffit and above both stone panels.
    label("Consumer Price Index", -W + 0.18, 3.73, 11.1, 5, 0.37, pi / 2);
    for (let j = 0; j < 2; j++) art(2 + j, 2.87 + j * 4.12, 0.16, 0, 3.36);
    // The two rear demo mounts have given way to the CPI installation.
    for (let j = 0; j < 3; j++)
      art(6 + j, 6 - j * 5.9, 0.15, 0, 3.52, Y + 1.75);
    // High clerestory ribbon above the mezzanine front-wall charts (y = 7.6..8.92),
    // reconciling CPI's interior mezzanine with the exterior clerestory band.
    box(m.sky, 0, 8.26, 0.05, r.w - 0.9, 1.24, 0.04);
    box(m.glass, 0, 8.26, 0.09, r.w - 0.9, 1.24, 0.03);
    box(m.iron, 0, 7.62, 0.11, r.w - 0.8, 0.07, 0.12);
    box(m.iron, 0, 8.9, 0.11, r.w - 0.8, 0.07, 0.12);
    for (let j = -3; j <= 3; j++)
      box(m.iron, j * 2.4, 8.26, 0.11, 0.05, 1.28, 0.1);
    for (let j = 0; j < 3; j++)
      art(9 + j, -W + 0.15, 7.85 + 5 * j, pi / 2, 3.54, Y + 1.75);
    for (let y of [0, Y]) shadow(-W, D / 2, 0.04, D, y);
    const seat = k.seat(-1, 9.8, 1, 3.84, -pi / 2, 0, true);
    box(m.iron, -1, 0.21, 9.8, 0.76, 0.39, 3.36, 0, 0, 0, seat);
    for (let i = 0; i < 12; i++)
      box(m.dark, -1, 0.45, 8.04 + i * 0.32, 0.95, 0.16, 0.314, 0, 0, 0, seat);
    shadow(-1, 9.8, 0.8, 3.65);
    block(-1, 9.8, 1, 3.84);
  }
}
// A continuous gilt star chart wraps over the elliptical vault.
export function ceiling(renderer, D) {
  const s = profile.ceilingWidth / 4096;
  const g = canvas(4096 * s, 2048 * s);
  if (s !== 1) g.scale(s, s);
  let seed = 1301;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#416766";
  g.fillRect(0, 0, 4096, 2048);
  const flecks = Math.round(13000 * s * s);
  for (let i = 0; i < flecks; i++) {
    g.fillStyle = rand() < 0.5 ? "#c5c0960b" : "#1824160a";
    g.fillRect(rand() * 4096, rand() * 2048, rand() * 16 + 4, rand() * 22 + 4);
  }
  g.strokeStyle = "#ecbb6b";
  g.fillStyle = "#f6d391";
  for (let j = 0; j < 4; j++) {
    const X = 512 + j * 1024;
    for (let s of [-1, 1]) {
      g.lineWidth = 3;
      g.beginPath();
      for (let i = 0; i < 11; i++) {
        const x = X - 420 + i * 84,
          y = 1024 + s * (300 + rand() * 530);
        g.lineTo(x, y);
        g.fillRect(x - 4, y - 4, 8, 8);
      }
      g.stroke();
    }
    g.save();
    g.translate(X, 1024);
    for (let i = 0; i < 6; i++) {
      g.rotate(pi / 6);
      g.beginPath();
      g.ellipse(0, 0, 210, 80, 0, 0, pi * 2);
      g.stroke();
    }
    for (let R of [36, 52, 194, 226, 238]) {
      g.beginPath();
      g.arc(0, 0, R, 0, pi * 2);
      g.stroke();
    }
    g.restore();
  }
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 4096,
      y = rand() * 2048,
      R = rand() ** 5 * 7 + 1;
    g.fillRect(x - R, y - 1, 2 * R, 2);
    g.fillRect(x - 1, y - R, 2, 2 * R);
  }
  const tex = ink(g, renderer);
  tex.repeat.x = 1 / D;
  return standard(0xffffff, {
    map: tex,
    side: 2,
    emissiveMap: tex,
    emissive: 0x666666,
  });
}
function clock(k, renderer, z, floor) {
  const { box, rod, add, plane } = k;
  const g = canvas(768, 768);
  g.fillStyle = "#fff0c6";
  g.beginPath();
  g.arc(384, 384, 380, 0, pi * 2);
  g.fill();
  g.translate(384, 384);
  g.fillStyle = "#2d2117";
  g.font = "57px Georgia";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let i = 0; i < 60; i++) {
    g.fillRect(-3, -364, 6, i % 5 ? 15 : 34);
    g.rotate(pi / 30);
  }
  for (let i = 1; i <= 12; i++)
    g.fillText(i, 290 * Math.sin((i * pi) / 6), -290 * Math.cos((i * pi) / 6));
  for (const [angle, size] of [
    [-1, 183],
    [1.04, 266],
  ]) {
    g.save();
    g.rotate(angle);
    g.fillRect(-8, -size, 16, size + 45);
    g.restore();
  }
  const dial = basic(0xffffff, {
    map: ink(g, renderer),
    transparent: true,
    toneMapped: false,
  });
  function drum(mat, r, R, y, h) {
    const o = add(new T.CylinderGeometry(r, R, h, 64), mat, 0, floor + y, z);
    o.castShadow = true;
  }
  drum(m.walnut, 1.45, 1.45, 0.55, 1.1);
  for (let i = 0; i < 96; i++) {
    let a = (i * pi) / 48;
    box(
      m.oak,
      1.45 * Math.sin(a),
      floor + 0.55,
      z + 1.45 * Math.cos(a),
      0.057,
      0.9,
      0.035,
      a,
    );
  }
  for (let y of [0.08, 1.04]) drum(m.brass, 1.51, 1.51, y, 0.14);
  drum(m.dark, 1.54, 1.54, 1.15, 0.083);
  drum(m.brass, 0.085, 0.16, 1.84, 1.4);
  drum(m.brass, 0.39, 0.65, 2.45, 0.25);
  drum(m.brass, 0.64, 0.64, 3, 0.98);
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2 + 0.59,
      s = Math.sin(a),
      c = Math.cos(a);
    const bezel = add(
      new T.TorusGeometry(0.485, 0.052, 10, 56),
      m.brass,
      0.64 * s,
      floor + 3,
      z + 0.64 * c,
    );
    bezel.rotation.y = a;
    plane(dial, 0.67 * s, floor + 3, z + 0.67 * c, 0.96, 0.96, a);
  }
  drum(m.brass, 0.1, 0.72, 3.59, 0.31);
  add(new T.SphereGeometry(0.112, 20, 12), m.brass, 0, floor + 3.83, z);
  k.shade(0, z, 5, 5, floor);
}
export function concourse(r, k, art, renderer) {
  const { box, rod, label, light, shadow, add } = k;
  const [a, f, g, l, b, h] = r.pit,
    D = r.d,
    W = r.w / 2;
  stairs(r, k);
  clock(k, renderer, D / 2, -h);
  // A faint reflection over the honed floor. Only the visitor camera sees
  // layer 1, so the court and the clock cannot recursively reflect each other.
  if (profile.floorMirrors) {
    const polish = new Reflector(new T.PlaneGeometry(a * 2, l - g), {
      textureWidth: 512,
      textureHeight: 320,
      color: 0xbcbcbc,
      multisample: 0,
    });
    polish.material.transparent = true;
    polish.material.depthWrite = false;
    polish.material.fragmentShader = polish.material.fragmentShader.replace(
      "blendOverlay( base.rgb, color ), 1.0",
      "blendOverlay( base.rgb, color ), 0.24",
    );
    polish.rotation.x = -pi / 2;
    polish.position.set(0, -h + 0.033, D / 2);
    polish.layers.set(1);
    const renderReflection = polish.onBeforeRender;
    const lastPose = new T.Matrix4();
    polish.onBeforeRender = function (renderer, scene, camera) {
      if (lastPose.equals(camera.matrixWorld)) return;
      lastPose.copy(camera.matrixWorld);
      renderReflection.call(this, renderer, scene, camera);
    };
    k.addMesh(polish);
  }
  const trim = standard(0xe3caa3),
    gold = standard(0xb98a41, { metalness: 0.52 });
  for (let s of [-1, 1]) {
    rail(k, s * a, f, s * a, b, 0, r.id);
    box(m.stone, s * a, 0.014, D / 2, 0.28, 0.09, b - f);
    box(m.bronze, s * (a - 0.44), -h + 0.009, D / 2, 0.07, 0.016, l - g);
    box(m.bronze, s * (a + 0.45), 0.012, D / 2, 0.076, 0.023, D);
    for (let Z of [g + 0.4, l - 0.4])
      box(m.bronze, 0, -h + 0.009, Z, 2 * a - 0.85, 0.016, 0.075);
    shadow(s * W, D / 2, 0.1, D);
    for (let [y, width, H] of [
      [0.16, 0.29, 0.32],
      [3.94, 0.31, 0.14],
      [4.15, 0.46, 0.19],
      [4.31, 0.56, 0.085],
      [7.25, 0.38, 0.16],
      [7.43, 0.52, 0.15],
    ]) {
      box(y === 4.31 ? gold : m.stone, s * (W - 0.1), y, D / 2, width, H, D);
    }
    for (let i = 0; i < 5; i++) {
      const z = ((i + 0.5) * D) / 5;
      art(s < 0 ? 4 - i : i + 5, s * (W - 0.23), z, (-s * pi) / 2, 3.35);
      box(m.brass, s * (W - 0.39), 3.21, z, 0.14, 0.103, 2.36);
      box(m.glow, s * (W - 0.41), 3.145, z, 0.102, 0.026, 2.25);
      box(m.glass, s * W, 5.85, z, 0.05, 3.04, 5.6);
      for (let j = -3; j <= 3; j++)
        box(m.bronze, s * W, 5.85, z + j * 0.64, 0.07, 3.12, 0.045);
      for (let y of [5.15, 6.22]) box(m.bronze, s * W, y, z, 0.08, 0.062, 5.6);
    }
    for (let i = 0; i <= 5; i++) {
      const z = (i * D) / 5;
      box(m.stone, s * (W - 0.13), 3.73, z, 0.48, 7.46, 0.64);
      for (let y of [0.3, 3.67, 3.85, 4.18, 7.16])
        box(trim, s * (W - 0.2), y, z, 0.59, 0.17, 0.91);
      if (i && i < 5) {
        box(m.brass, s * (W - 0.42), 2.05, z, 0.16, 1.13, 0.23);
        rod(m.glow, [s * (W - 0.6), 1.64, z], [s * (W - 0.6), 2.46, z], 0.087);
      }
    }
  }
  for (let i = 0; i <= 4; i++) {
    const z = (i * D) / 4;
    for (let j = 0; j < 56; j++) {
      function node(n, offset = 0) {
        return [
          (W - 0.13 - offset) * Math.cos((n * pi) / 56),
          7.4 + (3.42 - offset) * Math.sin((n * pi) / 56),
          z,
        ];
      }
      rod(trim, node(j), node(j + 1), 0.17);
      rod(gold, node(j, 0.165), node(j + 1, 0.165), 0.031);
    }
  }
  // Carve three round-headed portals through the end wall.
  const end = new T.Shape();
  end.moveTo(-W, 0);
  for (const x of [-5, 0, 5]) {
    const R = 2.1;
    end.lineTo(x - R, 0);
    end.lineTo(x - R, 2.8);
    end.absarc(x, 2.8, R, pi, 0, true);
    end.lineTo(x + R, 0);
    if (x) box(m.glass, x, 2, 0, 4.2, 4, 0.047);
    for (const s of [-1, 1])
      box(trim, x + s * (R + 0.07), 1.4, 0.31, 0.19, 2.8, 0.16);
    for (let i = 0; i < 36; i++) {
      const pt = (t) => [
        x + (R + 0.09) * Math.cos((t * pi) / 36),
        2.8 + (R + 0.09) * Math.sin((t * pi) / 36),
        0.36,
      ];
      rod(trim, pt(i), pt(i + 1), 0.12);
    }
  }
  end.lineTo(W, 0);
  end.lineTo(W, 7.4);
  end.absellipse(0, 7.4, W, 3.55, 0, pi, false);
  end.closePath();
  const o = add(
    new T.ExtrudeGeometry(end, {
      depth: 0.3,
      bevelEnabled: false,
      curveSegments: 48,
    }),
    m.stone,
    0,
    0,
    0,
  );
  o.castShadow = o.receiveShadow = true;
  for (const z of [0.38, D - 0.16]) {
    for (let y of [5.26, 6.84, 7.27]) box(trim, 0, y, z, r.w, 0.155, 0.3);
    for (let x of [-7.58, -2.5, 2.5, 7.58]) {
      box(m.stone, x, 2.62, z, 0.65, 5.24, 0.32);
      for (let y of [0.23, 4.8, 5.03]) box(trim, x, y, z, 0.93, 0.2, 0.48);
    }
    label(
      "E M P L O Y M E N T    S I T U A T I O N",
      0,
      6.06,
      z < 1 ? 0.56 : D - 0.35,
      12.2,
      0.99,
      z < 1 ? 0 : pi,
    );
  }
  const back = new T.Shape();
  back.absellipse(0, 0, W, 3.55, 0, pi, false);
  add(new T.ShapeGeometry(back), m.stone, 0, 7.4, D);
  for (let s of [-1, 1]) light(s * 5.5, 7.3, D / 2, 3, D, 2.3);
  light(0, 9.4, D / 2, 7, D, 1.2);
}
