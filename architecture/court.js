import { Water } from "three/addons/objects/Water.js";
import * as T from "three";
import { kit } from "./tools";
import { mats as m, standard, random, canvas } from "../materials";
const pi = Math.PI;
export function court(layout, scene, renderer) {
  const c = layout.court,
    {
      x: X,
      z: Z,
      pool: [a, b],
      bridge,
      depth,
    } = c,
    k = kit(scene, renderer, c);
  const { box } = k;
  // The cloister shelters the portals and opens at the corners.
  for (const r of layout.rooms) {
    // The oak-lined upper galleries have a deep, weather-facing stone skin.
    if (r.decks) {
      const height = r.id === "gdp" ? 14 : 9,
        floor = r.decks[0][0];
      const bays = r.id === "gdp" ? 5 : 4;
      box(
        m.cement,
        r.x,
        (height + floor) / 2,
        r.z + 0.13,
        r.w,
        height - floor,
        0.21,
      );
      for (let j = 0; j <= bays; j++) {
        const u = r.x + ((j - bays / 2) * (r.w - 0.54)) / bays;
        box(
          m.stone,
          u,
          (height + floor) / 2,
          r.z + 0.51,
          0.54,
          height - floor,
          0.9,
        );
      }
      for (let y = floor; y < height; y += 4.2)
        box(m.stone, r.x, y + 0.22, r.z + 0.5, r.w, 0.39, 0.92);
      box(m.stone, r.x, height, r.z + 0.5, r.w, 0.35, 1.03);
    }
    const a = (r.turn * pi) / 2,
      dx = Math.cos(a),
      dz = -Math.sin(a);
    const x = r.x + dx * r.door,
      z = r.z + dz * r.door;
    box(
      m.bronze,
      x - Math.sin(a) * 0.15,
      3.48,
      z - Math.cos(a) * 0.15,
      4.24,
      0.32,
      0.12,
      a,
    );
    k.label(
      r.title,
      x - Math.sin(a) * 0.23,
      3.48,
      z - Math.cos(a) * 0.23,
      3.96,
      0.26,
      a + pi,
      "#fff4de",
    );
  }
  for (const [x, z, w, d] of [
    [-20, -11, 0.18, 6],
    [-20, 11, 0.18, 6],
    [20, 0, 0.18, 1],
    [0, -14, 1, 0.18],
    [-3.75, 14, 0.5, 0.18],
    [3.75, 14, 0.5, 0.18],
  ]) {
    box(m.stone, x, 2.25, z, w, 4.5, d);
  }
  box(m.stone, 0, -depth - 0.12, 0, 2 * X, 0.24, 2 * Z);
  for (let s of [-1, 1]) {
    // Deep stone soffits over the promenade with open corner loggias.
    // Leave the north soffit just inside the facade so its end face
    // doesn't share a plane with the GDP and CPI upper gallery walls.
    const span = s < 0 ? c.walk - 0.02 : c.walk;
    box(m.cement, 0, 4.38, s * (Z + span / 2), 2 * X, 0.58, span);
    box(m.cement, s * (X + c.walk / 2), 4.38, 0, c.walk, 0.58, 2 * Z);
    for (let x of [-15, -9, -3, 3, 9, 15])
      box(m.stone, x, 2.15, s * Z, 0.61, 4.3, 0.72);
    for (let z of [-3, 3]) box(m.stone, s * X, 2.15, z, 0.72, 4.3, 0.61);
    for (let x of [6, 12]) box(m.glass, x, 2, s * Z, 5.5, 4, 0.043);
    for (let z of [-6, 6]) box(m.glass, s * X, 2, z, 0.04, 4, 5.5);
    box(m.glass, -13.5, 2, s * Z, 3, 4, 0.043);
    box(m.glass, -4.5, 2, s * Z, 3, 4, 0.043);
    box(
      m.floor,
      0,
      -0.13,
      s * (Z + c.walk / 2),
      2 * (X + c.walk),
      0.26,
      c.walk,
    );
    box(m.floor, s * (X + c.walk / 2), -0.13, 0, c.walk, 0.26, 2 * Z);
    for (let j = 0; j < 4; j++) {
      let t = ((j + 1) * depth) / 4;
      box(m.stone, 0, -t - 0.31, s * (Z - 0.25 - 0.5 * j), 2 * X, 0.62, 0.5);
      box(
        m.stone,
        s * (X - 0.25 - 0.5 * j),
        -t - 0.31,
        0,
        0.5,
        0.62,
        2 * Z - 4,
      );
    }
    for (let [x, z, w, d] of [
      [0, s * b, 2 * a + 0.44, 0.22],
      [s * a, 0, 0.22, 2 * b],
    ]) {
      box(m.stone, x, -depth + 0.045, z, w, 0.09, d);
    }
  }
  c.stones = [];
  for (let i = -4; i <= 4; i++) {
    const x = bridge + 0.23 * Math.sin(i * 1.35),
      z = i * 1.13;
    box(m.stone, x, -depth, z, 1.68, 0.16, 0.96);
    c.stones.push([x, z]);
  }
  const ctx = canvas(256, 256);
  for (let i = 0; i < 256; i++)
    for (let j = 0; j < 256; j++) {
      ctx.fillStyle =
        "rgb(" +
        Math.round(128 + 22 * Math.sin(i * 0.14726 + j * 0.098)) +
        "," +
        Math.round(
          128 +
            19 * Math.cos(j * 0.245 + Math.sin(i * 0.123) * 3) +
            random() * 7,
        ) +
        ",255)";
      ctx.fillRect(i, j, 1, 1);
    }
  const normal = new T.CanvasTexture(ctx.canvas);
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  const pool = new Water(new T.PlaneGeometry(a * 2, b * 2), {
    textureWidth: 768,
    textureHeight: 384,
    waterNormals: normal,
    waterColor: 0x4b888c,
    sunColor: 0x9eaea9,
    sunDirection: new T.Vector3(13, 26, -40).normalize(),
    distortionScale: 0.19,
    fog: true,
  });
  pool.material.uniforms.size.value = 10;
  pool.rotation.x = -pi / 2;
  pool.position.y = -depth + 0.038;
  pool.receiveShadow = true;
  scene.add(pool);
  // Reflections are static at rest. Keep ripple animation on the main frame.
  const reflect = pool.onBeforeRender;
  const previous = new T.Matrix4();
  let last = 0;
  pool.onBeforeRender = function (renderer, scene, camera) {
    const now = performance.now();
    if (
      now - last < 45 ||
      (document.body.dataset.ready &&
        previous.equals(camera.matrixWorld) &&
        now - last < 1500)
    )
      return;
    last = now;
    previous.copy(camera.matrixWorld);
    reflect.call(pool, renderer, scene, camera);
  };

  k.finish();
  return pool.material.uniforms.time;
}
