import * as T from "three";
import { profile } from "../profile";
import { Reflector } from "three/addons/objects/Reflector.js";
import { mats as m, standard, basic, canvas, ink } from "../materials";
import { relief } from "./employment-relief";
import { dusk } from "./sky";
import { installUnemployment } from "./history";
import { buildFloorFlows } from "./sculptures/spatial";
import { kit } from "./tools";
const pi = Math.PI;

function vault(k, mat, w, z, Z, y, rise, bays) {
  const pos = [],
    uv = [],
    indices = [];
  const pt = (i, t, d = 0) => [
    (w - d) * Math.cos((pi * i) / 80),
    y + (rise - d) * Math.sin((pi * i) / 80),
    t,
  ];
  for (let i = 0; i <= 80; i++) {
    pos.push(...pt(i, z), ...pt(i, Z));
    uv.push(0, i / 80, 1, i / 80);
    let n = i * 2;
    if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  k.add(geo, mat, 0, 0, 0).castShadow = true;
  for (let j = 0; j <= bays; j++) {
    const t = z + (j * (Z - z)) / bays;
    for (let i = 0; i < 80; i++) {
      k.rod(m.stone, pt(i, t, 0.08), pt(i + 1, t, 0.08), 0.19);
      k.rod(m.brass, pt(i, t, 0.26), pt(i + 1, t, 0.26), 0.047);
    }
  }
}
function windowArch(k, x, z, w, y, height, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    R = w / 2;
  const p = (u, v, d = 0) => [x + u * c + d * s, y + v, z - u * s + d * c];
  const spring = height - R,
    shape = new T.Shape();
  shape.moveTo(-R, 0);
  shape.lineTo(R, 0);
  shape.lineTo(R, spring);
  shape.absarc(0, spring, R, 0, pi, false);
  shape.closePath();
  const glass = k.add(new T.ShapeGeometry(shape), m.sky, x, y, z);
  glass.rotation.y = yaw;
  for (let i = -6; i <= 6; i++) {
    const u = (i * R) / 6;
    k.rod(
      m.bronze,
      p(u, 0, 0.06),
      p(u, spring + Math.sqrt(Math.max(0, R * R - u * u)), 0.06),
      i % 3 ? 0.028 : 0.061,
    );
  }
  for (let i = 0; i <= 4; i++)
    k.rod(
      m.bronze,
      p(-R, (i * spring) / 4, 0.06),
      p(R, (i * spring) / 4, 0.06),
      0.044,
    );
  const arc = (i, d) =>
    p(R * Math.cos((pi * i) / 36), spring + R * Math.sin((pi * i) / 36), d);
  for (let i = 0; i < 36; i++) {
    k.rod(m.stone, arc(i, 0.02), arc(i + 1, 0.02), 0.17);
    k.rod(m.brass, arc(i, 0.18), arc(i + 1, 0.18), 0.037);
    if (i % 4 === 0) k.rod(m.bronze, p(0, spring, 0.06), arc(i, 0.06), 0.036);
  }
}
function rail(k, A, B) {
  const point = (t, y) => [
    A[0] + t * (B[0] - A[0]),
    A[1] + t * (B[1] - A[1]) + y,
    A[2] + t * (B[2] - A[2]),
  ];
  const n = Math.ceil(Math.hypot(A[2] - B[2], A[0] - B[0]) / 1.1);
  for (const y of [0.13, 0.91, 1.04])
    k.rod(
      y === 1.04 ? m.brass : m.bronze,
      point(0, y),
      point(1, y),
      y === 1.04 ? 0.055 : 0.033,
    );
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    k.rod(m.bronze, point(t, 0), point(t, 1.04), 0.044);
    k.rod(m.brass, point(t, 0.03), point(t, 0.2), 0.069);
    if (i)
      for (const s of [-1, 1])
        k.rod(
          m.bronze,
          point(t - 1 / n, 0.52 + s * 0.38),
          point(t, 0.52 - s * 0.38),
          0.019,
        );
  }
}
function stairs(k, h, s) {
  const { edge, stairFoot: a, stairWidth: w, center: z, deck: y, floor: f } = h;
  const n = 22,
    run = (edge - a) / n;
  for (let i = 0; i < n; i++) {
    const H = ((y - f) * (i + 1)) / n;
    k.box(m.stone, s * (a + (i + 0.5) * run), f + H / 2, z, run, H, w);
    k.box(
      m.brass,
      s * (a + (i + 0.09) * run),
      f + H + 0.005,
      z,
      0.028,
      0.01,
      w - 0.1,
    );
  }
  for (const side of [-1, 1]) {
    const Z = z + side * (w / 2 - 0.08);
    rail(k, [s * a, f + 0.08, Z], [s * edge, y + 0.08, Z]);
    rail(k, [s * edge, y, Z], [s * edge, y, side < 0 ? h.throat : h.depth]);
    for (const [x, Y] of [
      [a, f],
      [edge, y],
    ]) {
      k.box(m.stone, s * x, Y + 0.57, Z, 0.45, 1.14, 0.45);
      k.box(m.brass, s * x, Y + 1.15, Z, 0.5, 0.08, 0.5);
      k.rod(m.bronze, [s * x, Y + 1.2, Z], [s * x, Y + 1.67, Z], 0.07);
      k.add(new T.SphereGeometry(0.19, 24, 16), m.glow, s * x, Y + 1.8, Z);
    }
  }
}

export async function employment(r, k, renderer, ceiling, exhibit) {
  const h = r.hall,
    {
      floor: f,
      deck: y,
      center: z,
      edge: e,
      throat: F,
      depth: D,
      spring: H,
    } = h;
  const W = h.width / 2,
    w = r.w / 2,
    { box, rod, add, label, light } = k;
  const allWindows =
    new URLSearchParams(location.search).get("windows") === "full";
  const glazed = (j) => allWindows || j === 1 || j === 2;
  const art = [];
  const mount = (i, ...args) =>
    art.push(exhibit(r.mounts[i], i, r, k, renderer, ...args));
  const trim = standard(0xb99d77),
    inlay = standard(0x65564a, { roughness: 0.34 });
  const mural = ceiling(renderer, 1);
  mural.color.setHex(0x88b4b8);
  mural.emissive.setHex(0x52656a);
  vault(k, mural, W, F, D, H, h.crown - H, 4);
  vault(k, mural, w, 0, F, 7.5, 3.8, 3);
  box(m.floor, 0, -0.14, h.descent / 2, r.w, 0.28, h.descent);
  const n = r.flights[0][6],
    run = (F - h.descent) / n;
  for (let i = 0; i < n; i++) {
    const Y = (f * i) / n,
      Z = h.descent + (i + 0.5) * run;
    box(m.stone, 0, Y - 0.14, Z, r.w, 0.28, run);
    box(m.bronze, 0, Y + 0.01, Z + run * 0.38, r.w, 0.015, 0.038);
  }
  box(m.floor, 0, f - 0.16, z, 2 * W, 0.32, D - F);
  for (let i = -5; i <= 5; i++)
    box(inlay, i * 2, f + 0.007, z, 0.022, 0.012, D - F);
  for (let i = -6; i <= 6; i++)
    box(inlay, 0, f + 0.008, z + i * 2, e * 2, 0.012, 0.023);
  for (const R of [4.48, 4.61, 5.05]) {
    const ring = add(
      new T.RingGeometry(R, R + 0.063, 144),
      m.brass,
      0,
      f + 0.017,
      z,
    );
    ring.rotation.x = -pi / 2;
  }
  // Flush brass-and-slate Gross Labor Force Flows medallion inlaid inside the concentric rings.
  const floorFlows = buildFloorFlows(renderer, 7.6);
  floorFlows.position.set(0, f + 0.012, z);
  floorFlows.rotation.y = pi;
  r.group.add(floorFlows);
  if (profile.floorMirrors) {
    const polish = new Reflector(new T.PlaneGeometry(2 * e, D - F), {
      textureWidth: 768,
      textureHeight: 512,
      color: 0xbeb6a5,
      multisample: 0,
    });
    polish.rotation.x = -pi / 2;
    polish.position.set(0, f + 0.025, z);
    r.mirror = polish;
    r.mirrorLayer = 1;
    polish.layers.set(1);
    polish.material.uniforms.interior = { value: 0 };
    polish.material.transparent = true;
    polish.material.depthWrite = false;
    polish.material.fragmentShader =
      "uniform float interior;\n" +
      polish.material.fragmentShader.replace(
        "blendOverlay( base.rgb, color ), 1.0",
        "blendOverlay( base.rgb, color ), interior*0.19",
      );
    const reflect = polish.onBeforeRender,
      pose = new T.Matrix4();
    let reflectedDusk = -1,
      reflectedDetail;
    polish.onBeforeRender = function (renderer, scene, camera) {
      if (
        pose.equals(camera.matrixWorld) &&
        reflectedDusk === dusk.value &&
        reflectedDetail === r.detailed
      )
        return;
      reflectedDetail = r.detailed;
      reflectedDusk = dusk.value;
      pose.copy(camera.matrixWorld);
      reflect.call(this, renderer, scene, camera);
    };
    k.addMesh(polish);
  }
  // Monumental end walls. The entrance passage remains open beneath the vault.
  for (const Z of [D, F]) {
    const shape = new T.Shape();
    shape.moveTo(-W, f);
    if (Z === F) {
      // The arch opens at floor level. Trace its edge in the perimeter,
      // since a triangulated hole cannot intersect the outer boundary.
      shape.lineTo(-w, f);
      shape.lineTo(-w, 7.5);
      shape.absellipse(0, 7.5, w, 3.8, pi, 0, true);
      shape.lineTo(w, f);
    }
    shape.lineTo(W, f);
    shape.lineTo(W, H);
    shape.absellipse(0, H, W, h.crown - H, 0, pi, false);
    shape.closePath();
    const geo = new T.ShapeGeometry(shape, 60);
    const endWall = add(geo, m.stone, 0, 0, Z);
    endWall.castShadow = endWall.receiveShadow = true;
    for (const Y of [H - 0.5, H - 0.19, H + 0.03])
      box(
        Y === H - 0.19 ? m.brass : trim,
        0,
        Y,
        Z + (Z === D ? -0.12 : 0.12),
        2 * W,
        0.16,
        0.32,
      );
    for (let j = -1; j <= 1; j++)
      windowArch(
        k,
        j * 6.2,
        Z + (Z === D ? -0.09 : 0.09),
        5.6,
        H + 0.32,
        j ? 5.1 : 6.1,
        Z === D ? pi : 0,
      );
  }
  for (const s of [-1, 1]) {
    const yaw = (-s * pi) / 2;
    box(m.stone, s * (w + 0.15), (7.5 + f) / 2, F / 2, 0.3, 7.5 - f, F);
    box(m.stone, s * 5.05, 3.8, 0, 5.9, 7.6, 0.28);
    box(m.stone, 0, 5.75, 0, 4.21, 3.5, 0.28);
    for (let j = 0; j < 3; j++) {
      windowArch(k, s * (w - 0.07), 3 + j * 6, 5.4, 4, 3.4, yaw);
      for (let Y of [3.7, 3.95, 7.36])
        box(trim, s * (w - 0.09), Y, 3 + j * 6, 0.26, 0.14, 6);
    }
    // Household on the visitor's left, establishment on the right.
    const first = r.mounts[s > 0 ? 3 : 0];
    if (["jobs-prime-age", "jobs-payroll-revisions"].includes(first.chartId))
      art.push(relief(first, r, renderer, s));
    else mount(s > 0 ? 3 : 0, s * (w - 0.19), 3, yaw, 4.05);
    const second = r.mounts[s > 0 ? 1 : 2];
    if (["jobs-unemployment-rate", "jobs-wage-momentum"].includes(second.chartId))
      art.push(relief(second, r, renderer, s, 9));
    else mount(s > 0 ? 1 : 2, s * (w - 0.19), 9, yaw, 4.05);
    for (let j = 0; j <= 3; j++)
      box(m.stone, s * (w - 0.09), (7.45 + f) / 2, j * 6, 0.48, 7.45 - f, 0.49);
    // Long side galleries with clear views across the nave.
    box(m.stone, s * (W + 0.17), (5.5 + f) / 2, z, 0.34, 5.5 - f, D - F);
    // Recessed clear openings cast the fanlight and mullion shadows.
    for (let j = 0; j < 4; j++) {
      if (!glazed(j)) {
        const center = F + (j + 0.5) * 6.5;
        box(m.stone, s * (W + 0.17), 8.75, center, 0.34, 6.5, 6.5);
        for (const side of [-1, 1]) {
          box(
            trim,
            s * (W - 0.035),
            8.45,
            center + side * 2.35,
            0.09,
            5.25,
            0.12,
          );
          box(
            trim,
            s * (W - 0.035),
            8.45 + side * 2.58,
            center,
            0.09,
            0.12,
            4.7,
          );
        }
        for (const radius of [1.13, 1.23]) {
          const frame = add(
            new T.TorusGeometry(radius, 0.04, 8, 80),
            m.brass,
            s * (W - 0.11),
            8.45,
            center,
          );
          frame.rotation.y = yaw;
        }
        for (let i = 0; i < 16; i++) {
          const a = (i * pi) / 8;
          const point = (t, d) => [
            s * (W - 0.13),
            8.45 + Math.sin(t) * d,
            center + Math.cos(t) * d,
          ];
          rod(m.brass, point(a, 0.94), point(a + pi * 0.625, 0.94), 0.024);
        }
        continue;
      }
      const span = 6.5,
        radius = 2.83,
        top = 11.6 - radius;
      const cut = new T.Shape();
      cut.moveTo(-span / 2, 5.5);
      cut.lineTo(-radius, 5.5);
      cut.lineTo(-radius, top);
      cut.absarc(0, top, radius, pi, 0, true);
      cut.lineTo(radius, 5.5);
      cut.lineTo(span / 2, 5.5);
      cut.lineTo(span / 2, H);
      cut.lineTo(-span / 2, H);
      cut.closePath();
      const pier = add(
        new T.ShapeGeometry(cut),
        m.stone,
        s * W,
        0,
        F + (j + 0.5) * span,
      );
      pier.rotation.y = yaw;
      pier.castShadow = pier.receiveShadow = true;
    }
    for (let Y of [f + 0.12, f + 0.32, y - 0.9])
      box(trim, s * (W - 0.08), Y, z, 0.19, 0.16, D - F);
    for (let j = 0; j < 8; j++) {
      const Z = F + (j + 0.5) * 3.25;
      box(inlay, s * (W - 0.06), f + 1.58, Z, 0.16, 2.52, 2.66);
      box(m.stone, s * (W - 0.155), f + 1.58, Z, 0.07, 2.36, 2.49);
      for (const side of [-1, 1])
        box(
          m.brass,
          s * (W - 0.21),
          f + 1.58,
          Z + side * 1.22,
          0.05,
          2.4,
          0.024,
        );
    }
    k.shadow(s * W, z, 0.62, D - F, f);
    for (const Z of [24.5, 37.5, 21.25, 40.75])
      k.shadow(s * e, Z, 0.58, 0.58, f);
    k.shadow((s * (e + h.stairFoot)) / 2, z, e - h.stairFoot, h.stairWidth, f);

    const mid = (s * (W + e)) / 2;
    box(m.stone, mid, y - 0.25, z, W - e, 0.5, D - F);
    for (const Y of [y - 0.51, y - 0.12])
      box(m.brass, s * e, Y, z, 0.12, 0.075, D - F);
    for (const Z of [21.25, 24.5, 37.5, 40.75]) {
      box(m.stone, s * e, (y + f) / 2, Z, 0.56, y - f, 0.56);
      for (const Y of [y - 0.66, f + 0.18])
        box(trim, s * e, Y, Z, 0.78, 0.31, 0.78);
    }
    for (let j = 0; j < 8; j++) {
      // Clear the projecting end piers with the full bronze frame.
      const Z =
        F + ((j + 0.5) * (D - F)) / 8 + (j === 0 ? 0.29 : j === 7 ? -0.29 : 0);
      mount((s > 0 ? 4 : 12) + j, s * (W - 0.18), Z, yaw, 2.63, y + 1.75);
      box(m.bronze, s * (W - 0.26), y + 2.99, Z, 0.25, 0.1, 2.06);
      box(m.glow, s * (W - 0.32), y + 2.93, Z, 0.09, 0.025, 1.92);
    }
    for (let j = 0; j < 4; j++)
      if (glazed(j))
        windowArch(k, s * (W - 0.07), F + (j + 0.5) * 6.5, 5.66, 5.5, 6.1, yaw);
    for (const Y of [4.98, 5.24, 11.6, 11.87])
      box(trim, s * (W - 0.09), Y, z, 0.36, 0.18, D - F);
    for (let i = 0; i <= 4; i++) {
      const Z = F + 6.5 * i;
      box(m.stone, s * (W - 0.11), (H + f) / 2, Z, 0.53, H - f, 0.48);
      for (const Y of [y + 0.15, 4.69, 5.09, 11.36, 11.75])
        box(trim, s * (W - 0.2), Y, Z, 0.63, 0.16, 0.79);
      for (const side of [-1, 1])
        box(m.brass, s * (W - 0.39), 8.27, Z + side * 0.16, 0.028, 5.91, 0.04);
    }
    stairs(k, h, s);
    // Bridge the projecting pier and its capital above the stair axis.
    box(m.bronze, s * (W - 0.63), 4.76, z, 0.13, 0.66, 5.5);
    label(
      s > 0 ? "HOUSEHOLD SURVEY" : "PAYROLL SURVEY",
      s * (W - 0.71),
      4.76,
      z,
      4.92,
      0.41,
      yaw,
      "#fff3d7",
    );
    for (const Z of [F + 0.24, D - 0.24])
      for (const X of [10.95, 15.4]) {
        box(m.stone, s * X, (H + f) / 2, Z, 0.6, H - f, 0.48);
        for (const Y of [f + 0.3, 1.5, 11.25, 11.6])
          box(trim, s * X, Y, Z, 0.92, 0.29, 0.7);
      }
    for (const Z of [23, 39]) {
      const X = s * 10.55;
      rod(m.bronze, [X, 8.47, Z], [X, 18, Z], 0.036);
      for (const Y of [8.4, 8.18]) {
        add(
          new T.TorusGeometry(1.08, 0.054, 8, 48),
          m.brass,
          X,
          Y,
          Z,
        ).rotation.x = pi / 2;
      }
      for (let i = 0; i < 12; i++) {
        const a = (pi * i) / 6,
          x = X + 1.08 * Math.cos(a),
          zz = Z + 1.08 * Math.sin(a);
        rod(m.glow, [x, 8.22, zz], [x, 8.75, zz], 0.079);
        if (i % 3 === 0) rod(m.bronze, [X, 9.83, Z], [x, 8.4, zz], 0.031);
      }
    }
    light(s * 10, 11.5, z, 8, 24, 1.5);
    light(s * 6.75, 3.57, 3, 4.9, 1.25, 5.8, 0xffe4be);
    const wash = r.lights.at(-1);
    wash.rotation.set(-0.96, (-s * pi) / 2, 0, "YXZ");
    k.shadow(s * (W - 0.21), z, 0.2, D - F, y);
    k.shadow(s * (w - 0.21), 6, 0.2, 12);
  }
  const front = new T.Shape();
  front.absellipse(0, 0, w, 3.8, 0, pi, false);
  front.closePath();
  add(new T.ShapeGeometry(front), m.stone, 0, 7.5, 0);

  // Exterior courtyard architectural crown (kept in a child group so edition.js
  // never replaces it when swapping the baked interior shell).
  const ext = new T.Group();
  r.group.add(ext);
  const ek = kit(ext, renderer, r);
  const extStone = m.stone.clone();
  const patinaRoof = standard(0x4b433a, { metalness: 0.56, roughness: 0.44 });

  // Standing-seam patinated-bronze outer cladding over both barrel vaults,
  // offset +0.24 m outside the interior mural so there is zero z-fighting.
  function outerVault(rx, ry, z0, z1, y0, seams) {
    const pos = [],
      uv = [],
      idx = [];
    const segs = 48;
    const ox = rx + 0.24,
      oy = ry + 0.24;
    const pt = (i, zz, dr = 0) => {
      const a = (pi * i) / segs;
      return [(ox + dr) * Math.cos(a), y0 + (oy + dr) * Math.sin(a), zz];
    };
    for (let i = 0; i <= segs; i++) {
      pos.push(...pt(i, z0), ...pt(i, z1));
      uv.push(0, i / segs, (z1 - z0) / 4, i / segs);
      const n = i * 2;
      if (i) idx.push(n - 2, n - 1, n, n, n - 1, n + 1);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const shell = ek.add(geo, patinaRoof, 0, 0, 0);
    shell.castShadow = true;
    shell.receiveShadow = true;
    // Longitudinal standing-seam bronze ribs
    for (let s = 1; s < seams; s++) {
      const a = (pi * s) / seams;
      const sx = (ox + 0.05) * Math.cos(a);
      const sy = y0 + (oy + 0.05) * Math.sin(a);
      ek.rod(m.bronze, [sx, sy, z0], [sx, sy, z1], 0.045);
    }
    // Subtle continuous ridge skylight curb along the vault crown
    ek.box(m.bronze, 0, y0 + oy + 0.08, (z0 + z1) / 2, 0.92, 0.16, z1 - z0 - 0.4);
    ek.box(m.sky, 0, y0 + oy + 0.17, (z0 + z1) / 2, 0.64, 0.04, z1 - z0 - 0.6);
  }
  outerVault(w, 3.8, 0.04, F + 0.15, 7.5, 16);
  outerVault(W, h.crown - H, F - 0.05, D, H, 22);

  // Carved travertine arched gable architrave helper
  function archHood(rxIn, ryIn, rxOut, ryOut, y0, zFront, depth) {
    const segs = 36;
    const arch = new T.Shape();
    for (let i = 0; i <= segs; i++) {
      const t = (pi * i) / segs;
      const px = rxOut * Math.cos(t),
        py = ryOut * Math.sin(t);
      if (i === 0) arch.moveTo(px, py);
      else arch.lineTo(px, py);
    }
    for (let i = segs; i >= 0; i--) {
      const t = (pi * i) / segs;
      arch.lineTo(rxIn * Math.cos(t), ryIn * Math.sin(t));
    }
    arch.closePath();
    const geo = new T.ExtrudeGeometry(arch, {
      depth,
      bevelEnabled: false,
      curveSegments: 1,
    });
    const mesh = ek.add(geo, extStone, 0, y0, zFront);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  // Entrance throat exterior gable (z < 0 faces the Water Court):
  // stepped travertine parapet coping, carved arch hood, and radial bronze lunette.
  ek.box(m.bronze, 0, 7.42, -0.24, 2 * w + 0.72, 0.12, 0.44);
  ek.box(extStone, 0, 7.64, -0.32, 2 * w + 0.96, 0.34, 0.68);
  archHood(w - 0.92, 3.16, w + 0.34, 4.18, 7.5, -0.58, 0.62);
  archHood(w - 0.66, 3.38, w - 0.1, 3.82, 7.5, -0.44, 0.36);

  // Recessed radial bronze-mullioned lunette clerestory window (mirrored on both
  // the exterior courtyard face at z = -0.22 and the interior entrance face at z = +0.10).
  const lunRx = w - 0.96,
    lunRy = 3.12,
    lunY = 7.68;
  const lunShape = new T.Shape();
  lunShape.absellipse(0, 0, lunRx, lunRy, 0, pi, false);
  lunShape.closePath();
  const lunGeo = new T.ShapeGeometry(lunShape, 40);
  const arcSegs = 32;
  for (const [lunZ, dir] of [
    [-0.22, -1],
    [0.12, 1],
  ]) {
    ek.add(lunGeo, m.sky, 0, lunY, lunZ - dir * 0.05);
    ek.add(lunGeo, m.glass, 0, lunY, lunZ + dir * 0.02);
    ek.box(m.bronze, 0, lunY + 0.05, lunZ + dir * 0.06, 2 * lunRx + 0.12, 0.12, 0.18);
    for (const scale of [1, 0.42]) {
      for (let i = 0; i < arcSegs; i++) {
        const a0 = (pi * i) / arcSegs,
          a1 = (pi * (i + 1)) / arcSegs;
        ek.rod(
          m.bronze,
          [lunRx * scale * Math.cos(a0), lunY + lunRy * scale * Math.sin(a0), lunZ + dir * 0.05],
          [lunRx * scale * Math.cos(a1), lunY + lunRy * scale * Math.sin(a1), lunZ + dir * 0.05],
          scale === 1 ? 0.065 : 0.05,
        );
      }
    }
    for (let i = 1; i <= 9; i++) {
      const a = (pi * i) / 10;
      ek.rod(
        m.bronze,
        [lunRx * 0.42 * Math.cos(a), lunY + lunRy * 0.42 * Math.sin(a), lunZ + dir * 0.05],
        [lunRx * Math.cos(a), lunY + lunRy * Math.sin(a), lunZ + dir * 0.05],
        0.048,
      );
    }
    ek.rod(m.bronze, [0, lunY, lunZ + dir * 0.05], [0, lunY + lunRy * 0.42, lunZ + dir * 0.05], 0.045);
  }

  // Matching travertine arch hood on the taller main hall gable (z = F) visible behind
  archHood(W - 0.85, h.crown - H - 0.65, W + 0.36, h.crown - H + 0.36, H, F - 0.46, 0.56);
  ek.finish();

  label("E M P L O Y M E N T    S I T U A T I O N", 0, 5.75, 0.19, 11, 0.86);
  light(0, 13.5, z, 13, 21, 1.25);
  k.shadow(0, D, 2 * W, 0.4, f);
  // A single reading station on the nave floor faces the arrival stair,
  // positioned close to the foot of the stairs (z = h.throat = 18) so the
  // entire Gross Labor Force Flows medallion at z = h.center (31) is clear.
  const tabW = 2.65,
    tabH = 1.24,
    tabZ = h.throat + 2.4,
    tilt = -1.02;
  const ped = new T.BoxGeometry(tabW - 0.24, 1.0, 1.04);
  const pts = ped.attributes.position;
  for (let j = 0; j < pts.count; j++) {
    pts.setY(j, pts.getY(j) > 0 ? 1.08 - pts.getZ(j) / Math.tan(1.02) : 0);
  }
  ped.computeVertexNormals();
  const pedMat = m.stone.clone();
  const pedMesh = add(ped, pedMat, 0, f, tabZ);
  pedMesh.rotation.y = pi;
  pedMesh.castShadow = pedMesh.receiveShadow = true;
  box(m.bronze, 0, f + 0.08, tabZ, tabW - 0.18, 0.16, 1.08, pi);
  k.block(0, tabZ, tabW + 0.25, 1.38);
  k.shadow(0, tabZ, tabW - 0.2, 1.05, f);

  const tc = canvas(2048, 960);
  tc.fillStyle = "#123c3e";
  tc.fillRect(0, 0, 2048, 960);
  tc.strokeStyle = "rgba(232,208,154,0.45)";
  tc.lineWidth = 4;
  tc.strokeRect(28, 28, 1992, 904);

  tc.fillStyle = "#d9c28f";
  tc.font =
    '500 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  tc.textAlign = "center";
  tc.fillText("THE EMPLOYMENT SITUATION  ·  TWO MONTHLY SURVEYS", 1024, 108);

  tc.fillStyle = "#fff8e8";
  tc.font = '600 56px Georgia, "Times New Roman", serif';
  tc.fillText("One Release, Two Perspectives on Jobs", 1024, 178);

  // Subtle vertical divider between Left (CPS) and Right (CES)
  tc.strokeStyle = "rgba(232,208,154,0.35)";
  tc.lineWidth = 3;
  tc.beginPath();
  tc.moveTo(1024, 240);
  tc.lineTo(1024, 765);
  tc.stroke();

  // Left column: Population / Household Survey (CPS) -> Left Balcony
  tc.textAlign = "left";
  tc.fillStyle = "#f2cf83";
  tc.font = '600 44px Georgia, "Times New Roman", serif';
  tc.fillText("←  HOUSEHOLD SURVEY (CPS)", 108, 308);
  tc.fillStyle = "rgba(255,248,232,0.78)";
  tc.font =
    '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  tc.fillText("Current Population Survey · ~60,000 households", 108, 362);
  tc.fillStyle = "#fff8e8";
  tc.font =
    '400 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  [
    "Counts people — who is employed,",
    "unemployed, or outside the labor force.",
    "Source of the unemployment rate,",
    "prime-age employment, and participation.",
  ].forEach((ln, idx) => tc.fillText(ln, 108, 442 + idx * 54));

  // Right column: Establishment / Payroll Survey (CES) -> Right Balcony
  tc.textAlign = "right";
  tc.fillStyle = "#f2cf83";
  tc.font = '600 44px Georgia, "Times New Roman", serif';
  tc.fillText("PAYROLL SURVEY (CES)  →", 1940, 308);
  tc.fillStyle = "rgba(255,248,232,0.78)";
  tc.font =
    '500 28px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  tc.fillText("~121,000 businesses & government agencies", 1940, 362);
  tc.fillStyle = "#fff8e8";
  tc.font =
    '400 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  [
    "Counts jobs on nonfarm payrolls",
    "across industries and employers.",
    "Source of monthly payroll growth,",
    "weekly hours, and average hourly earnings.",
  ].forEach((ln, idx) => tc.fillText(ln, 1940, 442 + idx * 54));

  // Footer note
  tc.strokeStyle = "rgba(232,208,154,0.28)";
  tc.beginPath();
  tc.moveTo(108, 805);
  tc.lineTo(1940, 805);
  tc.stroke();
  tc.textAlign = "center";
  tc.fillStyle = "rgba(255,248,232,0.82)";
  tc.font =
    '400 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  tc.fillText(
    "Left stairs ascend to Household (CPS) exhibits  ·  Right stairs ascend to Payroll (CES) exhibits",
    1024,
    868,
  );

  // Bronze & oak tablet frame + angled reading face
  const nVec = new T.Vector3(0, 0, 1).applyEuler(
    new T.Euler(tilt, pi, 0, "YXZ"),
  );
  const tPos = new T.Vector3(0, f + 1.15, tabZ);
  const f1 = tPos.clone().addScaledVector(nVec, 0);
  box(m.bronze, f1.x, f1.y, f1.z, tabW + 0.14, tabH + 0.14, 0.085, pi, tilt);
  const f2 = tPos.clone().addScaledVector(nVec, 0.048);
  box(m.brass, f2.x, f2.y, f2.z, tabW + 0.06, tabH + 0.06, 0.02, pi, tilt);
  const fFace = tPos.clone().addScaledVector(nVec, 0.066);
  k.plane(
    basic(0xffffff, { map: ink(tc, renderer), toneMapped: false }),
    fFace.x,
    fFace.y,
    fFace.z,
    tabW,
    tabH,
    pi,
    tilt,
  );

  await Promise.all([...art, installUnemployment(r, k)]);
}
