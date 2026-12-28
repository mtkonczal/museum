import { distantTexture } from "../detail";
import { openRearWall, terrace, eciDoor } from "./terrace";
import { seating, welcome, fitEntrance } from "./furniture";
import { pane } from "./glazing";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { kit } from "./tools";
import { mats as m, loader, basic, standard, random } from "../materials";
import { exhibit } from "../charts";
import { atriumMaterials, litShell, finishes, stairStone } from "./atrium";
import { special } from "./special";
import { growthBacks } from "./backs";
import { modernHall, concourse, ceiling } from "./halls";
import { dusk } from "./sky.js";
import { createGdpHolidayLights } from "./winter.js";
const pi = Math.PI;
export function vault(k, r, opening) {
  const { box, rod, add, light } = k,
    W = r.w / 2,
    D = r.d,
    R = r.id === "entry" ? W : W / 2;
  for (const x of R === W ? [0] : [-R, R]) {
    const arc = (t, z) => [x + R * Math.cos(t), 4.5 + 2.5 * Math.sin(t), z];
    for (const z of [0, D]) {
      for (let j = 0; j < 40; j++) {
        const a = (j * pi) / 40,
          b = a + pi / 40;
        rod(z ? m.cement : m.bronze, arc(a, z), arc(b, z), z ? 0.18 : 0.075);
        if (z)
          box(
            m.cement,
            x + R * Math.cos((a + b) / 2),
            4.5 + 1.25 * Math.sin(b),
            D - 0.03,
            Math.abs(R * (Math.cos(a) - Math.cos(b))) + 0.014,
            2.5 * Math.sin(b) + 0.04,
            0.15,
          );
      }
    }
    const shape = new T.Shape();
    shape.moveTo(-R, 0);
    shape.absellipse(0, 0, R, 2.5, pi, 0, true);
    add(new T.ShapeGeometry(shape, 48), m.glass, x, 4.5, 0);
    box(m.bronze, x, 4.5, 0, 2 * R, 0.1, 0.15);
    box(m.bronze, x, 5.74, 0, 0.08, 2.5, 0.12);
    if (Math.abs(x - r.door) < 1) {
      for (const s of [-1, 1]) {
        let edge = r.door + (s * opening) / 2,
          outer = x + s * R;
        pane(k, (outer + edge) / 2, 0, Math.abs(outer - edge), 4.5);
        for (let y of [edge, outer]) box(m.bronze, y, 2.25, 0, 0.09, 4.5, 0.16);
      }
      box(m.glass, r.door, 3.92, 0, opening, 1.14, 0.05);
      box(m.bronze, x, 3.36, 0, 2 * R, 0.08, 0.15);
    }
    box(m.sky, x, 7.04, D / 2, 1.08, 0.05, D);
    for (let z = 0; z < D; z += 2) {
      box(m.silver, x, 6.98, z, 1, 0.07, 0.055);
      for (let s of [-1, 1])
        rod(m.bronze, [x + s * 0.24, 7, z], [x + s * 0.37, 6.42, z], 0.012);
    }
    for (let s of [-1, 1]) {
      box(m.silver, x + s * 0.44, 6.42, D / 2, 0.38, 0.045, D, 0, 0, s * 0.19);
      box(m.glow, x + s * 0.61, 6.49, D / 2, 0.035, 0.04, D);
    }
    light(x, 6.28, D / 2, 1.3, D, 4);
  }
  for (let s of [-1, 1]) {
    for (let z = 0; z <= D; z += 4) {
      box(m.cement, s * (W - 0.08), 2.25, z, 0.26, 4.5, 0.42);
      box(m.oak, 0, 0.012, z, r.w, 0.023, 0.19);
    }
    box(m.cement, s * (W - 0.06), 4.42, D / 2, 0.4, 0.33, D);
    box(m.oak, s * (W - 0.36), 0.014, D / 2, 0.16, 0.026, D);
  }
  if (W !== R) {
    box(m.cement, 0, 4.39, D / 2, 0.52, 0.53, D);
    box(m.oak, 0, 0.015, D / 2, 0.27, 0.029, D);
    for (let z of [0, D]) box(m.cement, 0, 2.25, z, 0.5, 4.5, 0.45);
  }
}
export async function build(r, renderer, layout, deferLegacy = false) {
  const { opening } = layout;
  const group = r.group,
    k = kit(group, renderer, r),
    { box, shadow, label, block } = k;
  seating(k, r);
  if (r.hall) {
    const { employment } = await import("./employment.js");
    await employment(r, k, renderer, ceiling, exhibit);
    k.finish();
    return;
  }
  if (r.id === "study" || r.id === "eci" || r.id === "jolts") {
    const faces = [];
    const art = (i, ...args) =>
      faces.push(
        exhibit((r.mounts ?? r.charts)[i], i, r, k, renderer, ...args),
      );
    if (r.id === "study") {
      const { riverGallery } = await import("./river-gallery.js");
      await riverGallery(k, r, renderer, art, opening);
      faces.push(terrace(r, renderer));
    } else if (r.id === "eci") {
      const { eciLibrary } = await import("./library.js");
      await eciLibrary(k, r, renderer, art, opening);
    } else if (r.id === "jolts") {
      const { joltsGallery } = await import("./beveridge.js");
      await joltsGallery(k, r, renderer, art, vault, opening);
    }
    await Promise.all(faces);
    k.finish();
    return;
  }
  const [model, map, pbr] = await Promise.all([
    new GLTFLoader().loadAsync("./" + r.id + ".glb"),
    r.id === "gdp"
      ? distantTexture("./gdp.jpg", ["gdp"])
      : deferLegacy
        ? null
        : loader.loadAsync("./" + r.id + ".jpg"),
    r.id === "gdp" ? atriumMaterials(renderer) : null,
  ]);
  if (map) {
    map.flipY = false;
    map.channel = 1;
    map.colorSpace = T.SRGBColorSpace;
  }
  m.plaster ??= standard(0xf8f5f1, { side: 2 });

  if (r.pit) m.vault = ceiling(renderer, r.d);
  let concrete;
  model.scene.traverse((o) => {
    if (!o.isMesh) return;
    const mat = (pbr ?? m)[o.material.name].clone();
    mat.lightMap = map;
    mat.lightMapIntensity =
      r.id === "study" ? 0.65 : r.pit ? 1.6 : r.decks ? 1.9 : 2.05;
    if (pbr) litShell(mat, o.material.name);
    if (pbr && o.material.name === "cement") concrete = o;
    o.userData.shellFinish = o.material.name;
    o.material = mat;
    o.receiveShadow = true;
    o.castShadow = true;
  });
  if (pbr) stairStone(concrete, r, concrete.material, pbr.floor);
  fitEntrance(model.scene, r);
  openRearWall(model.scene, r);
  group.add(model.scene);
  const W = r.w / 2,
    D = r.d,
    faces = [];
  function art(i, ...args) {
    faces.push(exhibit((r.mounts ?? r.charts)[i], i, r, k, renderer, ...args));
  }
  function plinth(i, x, z, w = 2, yaw = 0, mat = m.stone) {
    // Slope the stone top parallel to the reading panel, clear of its lower edge.
    const base = new T.BoxGeometry(w - 0.23, 1, 1.02);
    const points = base.attributes.position;
    for (let j = 0; j < points.count; j++) {
      points.setY(
        j,
        points.getY(j) > 0 ? 1.08 - points.getZ(j) / Math.tan(1.02) : 0,
      );
    }
    base.computeVertexNormals();
    if (pbr) {
      mat = pbr.floor.clone();
      mat.color.set(0xdbc7b0);
      const uv = base.attributes.uv;
      for (let j = 0; j < uv.count; j++)
        uv.setXY(j, uv.getX(j) * w, uv.getY(j) * 1.4);
    }
    const pedestal = k.add(base, mat, x, 0, z);
    pedestal.rotation.y = yaw;
    pedestal.castShadow = pedestal.receiveShadow = true;
    block(x, z, w + 0.24, 1.36);
    shadow(x, z, w - 0.23, 1.02);
    box(m.bronze, x, 0.09, z, w - 0.18, 0.14, 1.06, yaw);
    art(i, x, z, yaw, w, 1.14, -1.02);
  }
  if (r.id !== "cpi") {
    for (let s of [-1, 1]) shadow(s * W, D / 2, 0.04, D);
    shadow(0, D, r.w, 0.04);
  }
  if (r.decks) modernHall(r, k, art, plinth, opening);
  else if (r.pit) concourse(r, k, art, renderer);
  else if (r.id === "study") {
    special(r, k, art, plinth, opening);
    faces.push(terrace(r, renderer));
  } else {
    vault(k, r, opening);
    if (r.id === "entry") welcome(k, layout);
    else if (r.partition) {
      const [x, z, a, d] = r.partition;
      block(x, z, a + 0.3, d + 0.32);
      shadow(x, z, a, d);
      for (let s of [-1, 1]) {
        box(m.cement, x, 2.18, z + (s * d) / 2, 0.54, 4.36, 0.52);
        label(
          r.title.toUpperCase(),
          s * (a / 2 + 0.05),
          3.12,
          z,
          d - 0.85,
          0.5,
          (s * pi) / 2,
        );
        for (let i = 0; i < 2; i++)
          art(
            (s === 1 ? 0 : 2) + i,
            s * (a / 2 + 0.12),
            z + s * (1 - 2 * i) * d * 0.215,
            (s * pi) / 2,
            (d - 0.95) / 2 - 0.2,
          );
      }
      plinth(4, r.id === "jolts" ? 3.1 : 3, 10.6, 2.05);
      for (let i = 5; i < (r.mounts ?? r.charts).length; i++)
        art(
          i,
          i <= 7 ? W - 0.14 : -W + 0.14,
          i <= 7 ? 6 + 4 * (i - 5) : 6 + 4 * (i - 8),
          i <= 7 ? -pi / 2 : pi / 2,
          2.65,
        );
    } else {
      if (r.id === "eci") eciDoor(k, r);
      (r.mounts ?? r.charts).forEach((_, i) => {
        let s = i % 2 ? 1 : -1;
        art(i, s * (W - 0.14), 2 + 4 * Math.floor(i / 2), (-s * pi) / 2, 2.58);
      });
      label(
        r.title.toUpperCase(),
        r.id === "eci" ? 3.25 : 0,
        3.2,
        D - (r.id === "eci" ? 0.15 : 0.08),
        r.id === "eci" ? 5.35 : Math.min(W * 1.75, 10),
        0.65,
        pi,
      );
    }
  }
  if (r.id === "cpi") {
    const { installCPI } = await import("./cpi.js");
    const { relief } = await import("./employment-relief.js");
    faces.push(
      installCPI(r, k, renderer),
      relief(r.mounts[0], r, renderer, -1, 13.65, 5.1),
      relief(r.mounts[1], r, renderer, -1, 8.55, 5.1),
    );
  }
  await Promise.all(faces);
  if (pbr) {
    finishes(k, r, pbr);
    growthBacks(k);
    const [{ installGDP }, { installPceInflationWall }] = await Promise.all([
      import("./history.js"),
      import("./pce-wall.js"),
    ]);
    await Promise.all([
      installGDP(r, k),
      installPceInflationWall(r, k, renderer),
    ]);
    r.holidayLights = createGdpHolidayLights(r, dusk);
  }
  k.finish();
}
