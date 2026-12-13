import { Water } from "three/addons/objects/Water.js";
import * as T from "three";
import { kit } from "./tools";
import { mats as m, standard, random, canvas } from "../materials";
const pi = Math.PI;
const greens = [0x314e22, 0x577937, 0x87984a, 0x496331, 0x698340].map((c) =>
  standard(c, { side: 2 }),
);
const bark = standard(0x64523e);
const leaves = new T.BufferGeometry();
leaves.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    [0, 0, 0, 0.3, 0.12, 0.13, 1, 0, 0, 0.32, 0.09, -0.13, 0.45, 0.15, 0],
    3,
  ),
);
leaves.setIndex([0, 1, 4, 4, 1, 2, 0, 4, 3, 3, 4, 2]);
leaves.computeVertexNormals();
export function garden(k) {
  const batches = greens.map(() => []),
    o = new T.Object3D();
  function leaf(x, y, z, size, yaw, pitch) {
    o.position.set(x, y, z);
    o.rotation.set(0, yaw, pitch, "YXZ");
    o.scale.setScalar(size);
    o.updateMatrix();
    batches[Math.floor(random() * 5)].push(o.matrix.clone());
  }
  function fern(x, y, z, s) {
    for (let j = 0; j < 26; j++) {
      const a = j * 2.4,
        t = 0.2 + random() * 1.23,
        l = s * (0.45 + random() * 0.65);
      leaf(x, y, z, l, a, t);
      for (let i = 1; i < 7; i++)
        for (let d of [-1, 1]) {
          const h = (i / 8) * l * Math.cos(t);
          leaf(
            x + Math.cos(a) * h,
            y + (i / 8) * l * Math.sin(t) + 0.08 * l,
            z - Math.sin(a) * h,
            l * (0.28 - 0.018 * i),
            a + d * 0.95,
            t - 0.45,
          );
        }
    }
  }
  function tree(x, y, z, s) {
    let center = [x, y + s * 0.43, z];
    k.rod(bark, [x, y, z], center, s * 0.024);
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4,
        h = s * (0.06 + random() * 0.214);
      let end = [
        x + Math.sin(a) * h,
        y + s * (0.55 + random() * 0.41),
        z + Math.cos(a) * h,
      ];
      k.rod(bark, center, end, 0.009 * s);
      for (let b = 0; b < 5; b++) {
        const tip = end.map((t) => t + (random() - 0.5) * s * 0.22);
        k.rod(bark, end, tip, 0.004 * s);
        for (let f = 0; f < 23; f++)
          leaf(
            ...tip.map((t) => t + (random() - 0.5) * s * 0.13),
            s * (0.05 + 0.07 * random()),
            random() * pi * 2,
            random() * 2 - 1,
          );
      }
    }
  }
  function finish() {
    batches.forEach((arr, i) => {
      const mesh = new T.InstancedMesh(leaves, greens[i], arr.length);
      arr.forEach((mat, j) => mesh.setMatrixAt(j, mat));
      mesh.castShadow = mesh.receiveShadow = true;
      k.addMesh(mesh);
    });
  }
  return { tree, fern, finish };
}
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
  const { box, rod, shadow } = k,
    g = garden(k);
  // Infill between frontages and shelter the promenade with glazed canopies.
  for (const r of layout.rooms) {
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
    box(m.glass, 0, 4.17, s * (Z + c.walk / 2), 2 * (X + c.walk), 0.05, c.walk);
    box(m.glass, s * (X + c.walk / 2), 4.17, 0, c.walk, 0.05, 2 * Z);
    for (let x = -X - c.walk; x <= X + c.walk; x += 2.5)
      box(m.bronze, x, 4.13, s * (Z + c.walk / 2), 0.07, 0.1, c.walk);
    for (let z = -Z; z <= Z; z += 2.25)
      box(m.bronze, s * (X + c.walk / 2), 4.13, z, c.walk, 0.1, 0.07);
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
    for (let j = -X; j < X; j += 3) {
      if (Math.abs(j + 1.5) < 3 || Math.abs(j + 1.5 - bridge) < 2) continue;
      box(m.glass, j + 1.5, 1.95, s * Z, 3, 3.9, 0.06);
      box(m.bronze, j, 1.95, s * Z, 0.075, 3.9, 0.1);
    }
    for (let j = -Z; j < Z; j += 3) {
      if (Math.abs(j + 1.5) < 3) continue;
      box(m.glass, s * X, 1.95, j + 1.5, 0.06, 3.9, 3);
      box(m.bronze, s * X, 1.95, j, 0.1, 3.9, 0.075);
    }
    for (let [x, z, w, d] of [
      [0, s * Z, 2 * X, 0.25],
      [s * X, 0, 0.25, 2 * Z],
    ]) {
      box(m.stone, x, 4, z, w, 0.27, d);
    }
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
    for (let side of [-1, 1]) {
      const x = s * 12.2,
        z = side * 5.95;
      box(m.stone, x, -0.22, z, 1.55, 0.6, 1.65);
      box(m.dark, x, 0.085, z, 1.46, 0.04, 1.55);
      g.tree(x, 0.1, z, 6.7);
      g.fern(x, 0.1, z, 1.2);
    }
    for (let i = 0; i < 10; i++) g.fern(s * 11.98, -depth, i - 4.5, 0.95);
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
  g.finish();
  k.finish();
  return pool.material.uniforms.time;
}
