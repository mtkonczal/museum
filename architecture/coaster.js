import * as T from "three";
import { mats as m, standard, basic, canvas, ink, random, own } from "../materials";
import { dusk } from "./sky";
import { WINTER } from "./winter";
import { gardens } from "./backs";
import { walkY, coaster as site } from "./walk";

// The Wealth Inequality Roller Coaster: the 2025 SCF distribution at the north
// end of the River Walk. Bars stand exactly where the ride (public/wealth/) has
// them, offset by site.x and site.z, so the view carries over when it starts.
const at = (x, z) => [site.x + x, site.z + z];

// The baked walk still has the kerb that used to close its north end. Sink it.
export function openWalkEnd(model, room) {
  if (room.id !== "study") return;
  const point = new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position,
      inverse = o.matrixWorld.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      // Not yet in the room's group, so these are study-local metres
      const { x: u, z: v } = point;
      if (u < 43.7 || u > 47.8 || Math.abs(Math.abs(v + 18.25) - 0.22) > 0.01)
        continue;
      if (point.y < walkY - 0.02 || point.y > walkY + 0.2) continue;
      point.y = walkY - 0.2;
      point.applyMatrix4(inverse);
      pos.setXYZ(i, point.x, point.y, point.z);
      pos.needsUpdate = true;
    }
  });
}

// Brushed metal, as on the ride's bars
function metal(renderer, rgb, grain, roughBase) {
  const n = 256,
    layers = [canvas(n, n), canvas(n, n), canvas(n, n)],
    images = layers.map((c) => c.createImageData(n, n));
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * 2,
      y = Math.floor(i / n) * 2;
    const v =
      Math.sin(y * 0.045) * 6 +
      Math.sin(y * 0.19) * 3 +
      Math.sin(x * 0.12 + y * 0.014) * 5 +
      (random() - 0.5) * grain;
    images[0].data.set(
      [rgb[0] + v * 0.9, rgb[1] + v * 0.85, rgb[2] + v * 0.85, 255],
      i * 4,
    );
    images[1].data.fill(roughBase - v * 0.7, i * 4, i * 4 + 3);
    images[2].data.fill(128 + v * 1.5, i * 4, i * 4 + 3);
    images[1].data[i * 4 + 3] = images[2].data[i * 4 + 3] = 255;
  }
  const [map, roughnessMap, bumpMap] = layers.map((c, i) => {
    c.putImageData(images[i], 0, 0);
    const t = new T.CanvasTexture(c.canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(0.4, 0.4);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (!i) t.colorSpace = T.SRGBColorSpace;
    return t;
  });
  return { map, roughnessMap, bumpMap };
}

// The museum's fog is tuned for rooms and would hide a 1,009-foot column. Use
// the skyline's haze here instead. At dusk, lamps along the row wash the bars
// and the paving beside them, as on the ride.
function outdoors(material) {
  const before = material.onBeforeCompile,
    key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.dusk = dusk;
    shader.uniforms.row = row;
    shader.vertexShader =
      "varying vec3 lampPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
#ifdef USE_INSTANCING
 lampPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
#else
 lampPoint=(modelMatrix*vec4(position,1.)).xyz;
#endif`,
      );
    shader.fragmentShader =
      "uniform float dusk;\nuniform vec3 row;\nvarying vec3 lampPoint;\n" +
      shader.fragmentShader
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
 float lampAway=max(0.,lampPoint.x-row.x-1.3),lampUp=max(0.,lampPoint.y-row.y);
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.42)*dusk*1.15*smoothstep(0.,9.,row.z-lampPoint.z)*exp(-lampAway*.42-lampUp*.16);
 // The sky's evening fill, which the baked walk beside this deck already carries
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(.5,.49,.62)*dusk*.42;`,
        )
        .replace(
          "#include <fog_fragment>",
          `float haze=1.-exp(-max(0.,vFogDepth-95.)*${WINTER ? ".00034" : ".00024"});
 gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(${WINTER ? "vec3(.915,.934,.953)" : "vec3(.873,.914,.948)"},vec3(.53,.545,.65),dusk),haze);`,
        );
  };
  material.customProgramCacheKey = () => "coaster-" + key;
  return material;
}
// World x of the row's centre line, the deck's height, and z at the gate
const row = { value: new T.Vector3() };

export async function wealthCoaster(k, renderer, room) {
  const response = await fetch("./wealth/bars.json");
  if (!response.ok) throw Error("Unable to load the wealth bars");
  const data = await response.json(),
    { heights, negatives, slices } = data;
  const { box, block, plane, rod } = k;
  row.value.set(room.x + site.x, walkY, room.z + site.gate);
  const floor = outdoors(own(m.floor)),
    stone = outdoors(own(m.stone));
  stone.color.setHex(0xffedd2); // the baked stone's warmer tone
  const y = walkY,
    north = site.north,
    south = site.gate;
  const [x0, x1] = [site.x - 1.65, site.x + 1.65];
  const deckEnd = 47.75;
  // Local z of the trench's far lip
  const lip = site.z + 50 - negatives;
  const [, trenchSouth] = at(0, 50.2);
  const basalt = outdoors(
    standard(0x282b2e, { roughness: 0.78, metalness: 0.12 }),
  );

  function deck(a, b, z0, z1) {
    const nx = Math.round((b - a) / 2) || 1,
      nz = Math.round((z1 - z0) / 2) || 1,
      w = (b - a) / nx,
      d = (z1 - z0) / nz;
    box(m.bronze, (a + b) / 2, y - 1.61, (z0 + z1) / 2, b - a, 3.14, z1 - z0);
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        box(
          floor,
          a + (i + 0.5) * w,
          y - 0.055,
          z0 + (j + 0.5) * d,
          w - 0.01,
          0.11,
          d - 0.01,
        );
  }
  // Meets the River Walk's own paving at v = -18
  // Same two-metre paving grid as the River Walk, with a strip under the band
  deck(40, 48, north, south);
  deck(x1, 40, north, south);
  deck(x0, x1, trenchSouth, south);
  deck(x0, x1, north, lip);

  // Net worth below zero steps down into a trench
  const depth = 1.31,
    tz = (trenchSouth + lip) / 2,
    tl = trenchSouth - lip;
  box(basalt, site.x, y - depth - 0.9, tz, 3.3, 1.8, tl);
  for (const s of [-1, 1]) {
    box(basalt, site.x + s * 1.72, y - depth / 2, tz, 0.16, depth, tl);
    box(m.bronze, site.x + s * 1.71, y + 0.028, tz, 0.12, 0.055, tl + 0.18);
  }
  for (const z of [lip, trenchSouth])
    box(basalt, site.x, y - depth / 2 - 0.02, z, 3.3, depth, 0.12);
  // Edge band and brass rail beside the bars
  box(basalt, site.x + 2.08, y + 0.01, site.z, 0.85, 0.02, 102.4);
  box(m.brass, site.x + 1.62, y + 0.018, site.z, 0.07, 0.036, 102.6);
  // A bronze strip across the paving at every tenth percentile
  for (let p = 0; p <= 100; p += 10)
    box(m.bronze, 43.8, y + 0.004, site.z + 50 - p, 7.4, 0.016, 0.055);
  // Retaining kerb behind the bars
  box(stone, x0 - 0.35, y - 0.9, (north + south) / 2, 0.4, 2.7, south - north);

  // River rail, continuing the walk's
  const rx = deckEnd;
  function rail(a, b, first = 0) {
    const [ax, az] = a,
      [bx, bz] = b,
      n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.8));
    box(
      stone,
      (ax + bx) / 2,
      y + 0.09,
      (az + bz) / 2,
      Math.abs(bx - ax) || 0.44,
      0.18,
      Math.abs(bz - az) || 0.44,
    );
    for (let i = first; i <= n; i++)
      box(
        m.bronze,
        ax + ((bx - ax) * i) / n,
        y + 0.65,
        az + ((bz - az) * i) / n,
        0.055,
        1.06,
        0.055,
      );
    for (const h of [0.42, 0.76, 1.18])
      rod(
        m.bronze,
        [ax, y + h, az],
        [bx, y + h, bz],
        h === 1.18 ? 0.044 : 0.018,
      );
  }
  rail([rx, south - 0.25], [rx, north + 0.2], 1);
  rail([x0, north + 0.2], [rx, north + 0.2]);

  gardens(k);

  // Bars. No cast shadows: the pole's would reach the Water Court, whose
  // lighting is baked without it.
  const cube = new T.BoxGeometry();
  const steel = outdoors(
    new T.MeshStandardMaterial({
      ...metal(renderer, [54, 58, 64], 14, 175),
      bumpScale: 0.012,
      metalness: 0.56,
      roughness: 0.78,
    }),
  );
  const amber = outdoors(
    new T.MeshStandardMaterial({
      ...metal(renderer, [178, 80, 26], 22, 195),
      bumpScale: 0.016,
      metalness: 0.44,
      roughness: 0.74,
    }),
  );
  const tealMaps = metal(renderer, [17, 94, 104], 16, 165);
  const teal = outdoors(
    new T.MeshStandardMaterial({
      ...tealMaps,
      bumpScale: 0.014,
      metalness: 0.46,
      roughness: 0.64,
    }),
  );
  const pole = outdoors(
    new T.MeshStandardMaterial({
      ...tealMaps,
      bumpScale: 0.018,
      color: 0x2899a8,
      // The museum's sun barely catches the side the ride looks at
      emissive: 0x0f6470,
      emissiveIntensity: 0.55,
      metalness: 0.34,
      roughness: 0.56,
    }),
  );
  const brass = outdoors(
    standard(0xc49a53, { metalness: 0.76, roughness: 0.31 }),
  );
  // Everything that moves is drawn from one state: how far the row has risen,
  // whether the top 1% is split into tenths, and which bar is lit.
  const o = new T.Object3D(),
    meshes = new Map();
  for (const [material, count] of [
    [amber, negatives],
    [basalt, negatives],
    [steel, 90 - negatives],
    [teal, 9],
    [pole, 10],
    [brass, 6],
  ]) {
    const mesh = new T.InstancedMesh(cube, material, count);
    // The museum's shadow map does not reach up the tall ones
    mesh.receiveShadow = ![teal, pole, brass].includes(material);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    meshes.set(material, mesh);
    k.addMesh(mesh);
  }
  const gold = new T.Mesh(
    cube,
    outdoors(standard(0xe0a81e, { metalness: 0.35, roughness: 0.42 })),
  );
  gold.visible = false;
  k.addMesh(gold);
  // The rise runs along the row from the gate, and the top 1% comes up last
  const spread = 0.8;
  const risen = (p, rise) =>
    T.MathUtils.smoothstep(rise * (1 + spread) - (spread * p) / 100, 0, 1);
  const state = { rise: 0, split: false, lit: 0 };
  function lay() {
    const used = new Map();
    const put = (material, x, cy, z, w, h, d) => {
      const n = used.get(material) ?? 0;
      used.set(material, n + 1);
      o.position.set(x, cy, z);
      o.scale.set(w, h, d);
      o.updateMatrix();
      meshes.get(material).setMatrixAt(n, o.matrix);
    };
    heights.forEach((full, i) => {
      const p = i + 1;
      if (p === 100) return;
      const [x, z] = at(0, 50.5 - p),
        up = risen(p, state.rise),
        size = Math.max(0.014, Math.abs(full) * up);
      if (p <= negatives) {
        const plinth = depth - size - 0.05;
        put(amber, x, y - size - 0.025, z, 2.6, 0.05, 0.9);
        put(basalt, x, y - depth + plinth / 2, z, 2.6, plinth, 0.9);
      } else {
        put(p >= 91 ? teal : steel, x, y + size / 2, z, 2.6, size, 0.9);
      }
      if (p === 50) put(brass, x, y + size + 0.0225, z, 2.63, 0.045, 0.93);
    });
    const up = risen(100, state.rise),
      tail = state.split
        ? slices.map((s, i) => [-49.05 - i * 0.1, 0.088, s.height])
        : [[-49.5, 0.9, heights[99]]];
    for (const [z, d, h] of tail) {
      const size = Math.max(0.014, h * up);
      put(pole, site.x, y + size / 2, site.z + z, 2.6, size, d);
    }
    // Brass edges and cap on the tallest
    const [tz, td, th] = tail.at(-1),
      size = Math.max(0.014, th * up),
      edge = Math.max(0.03, Math.min(0.06, td * 0.18)),
      cap = Math.max(0.03, Math.max(0.32, th * 0.0012) * up);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        put(
          brass,
          site.x + sx * 1.305,
          y + size / 2,
          site.z + tz + sz * (td / 2 + edge * 0.3),
          edge,
          size,
          edge,
        );
    put(brass, site.x, y + size, site.z + tz, 2.68, cap, Math.max(td + 0.06, 0.14));
    for (const [material, mesh] of meshes) {
      mesh.count = used.get(material);
      mesh.instanceMatrix.needsUpdate = true;
    }
    const p = state.lit;
    gold.visible = p >= 1 && p <= 99;
    if (gold.visible) {
      const h = Math.max(0.014, Math.abs(heights[p - 1]));
      gold.scale.set(2.62, p <= negatives ? 0.06 : h + 0.01, 0.92);
      gold.position.set(
        site.x,
        p <= negatives ? y - h - 0.025 : y + h / 2,
        site.z + 50.5 - p,
      );
    }
  }
  lay();
  block(site.x, site.z, 4.1, 101);

  // Percentile markers, read from the walking side
  function flat(text, x, z, w, h, size, color = "#dfd1b5") {
    const ctx = canvas(1024, Math.max(96, Math.round((1024 * h) / w)));
    ctx.fillStyle = color;
    ctx.font = `600 ${size}px Helvetica, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const lines = text.split("\n");
    lines.forEach((line, i) =>
      ctx.fillText(line, 512, (ctx.canvas.height * (i + 0.5)) / lines.length, 1000),
    );
    plane(
      basic(0xffffff, {
        map: ink(ctx, renderer),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      x,
      y + 0.026,
      z,
      w,
      h,
      Math.PI / 2,
      -Math.PI / 2,
    );
  }
  for (const [text, z, w, h, size] of [
    ["1%", 49.5, 1.5, 0.42, 120],
    ...[10, 20, 30, 40, 60, 70, 80, 90].map((p) => [
      p + "%",
      50 - p,
      1.7,
      0.42,
      110,
    ]),
    ["MEDIAN\nONE PERSON TALL", 0.6, 2.75, 0.74, 104],
    ["TOP 1%", -49.5, 2.3, 0.48, 92],
  ])
    flat(
      text,
      ...at(text === "TOP 1%" ? 3.2 : text.includes("\n") ? 2.08 : 2.32, z),
      w,
      h,
      size,
      /[A-Z]/.test(text) ? "#f4d38a" : undefined,
    );

  // A bronze adult, 5 ft 8 in, beside the median bar
  const figure = new T.Group();
  for (const [g, fy, s] of [
    [new T.CylinderGeometry(0.24, 0.24, 0.025, 24), 0.0125],
    [new T.CylinderGeometry(0.11, 0.095, 0.86, 14), 0.43],
    [new T.CylinderGeometry(0.175, 0.135, 0.56, 14), 1.12],
    [new T.SphereGeometry(0.17, 14, 10), 1.38, [1.06, 0.5, 0.7]],
    [new T.CylinderGeometry(0.055, 0.06, 0.08, 12), 1.46],
    [new T.SphereGeometry(0.115, 16, 14), 1.6, [0.92, 1.08, 0.96]],
  ]) {
    const part = new T.Mesh(g, m.bronze);
    part.position.y = fy;
    if (s) part.scale.set(...s);
    figure.add(part);
  }
  const [fx, fz] = at(2.75, 2.75);
  figure.position.set(fx, y, fz);
  k.addMesh(figure);
  block(fx, fz, 0.4, 0.4);

  // Boarding platform: open glass with a brass edge, as on the ride
  const platform = new T.Group();
  for (const [material, w, h, d, dx, dy, dz] of [
    [m.glass, 3, 0.04, 3, 0, 0, 0],
    [m.brass, 0.05, 0.06, 3.05, -1.5, 0, 0],
    [m.brass, 0.05, 0.06, 3.05, 1.5, 0, 0],
    [m.brass, 3.05, 0.06, 0.05, 0, 0, -1.5],
    [m.brass, 3.05, 0.06, 0.05, 0, 0, 1.5],
  ]) {
    const part = new T.Mesh(cube, material);
    part.scale.set(w, h, d);
    part.position.set(dx, dy, dz);
    platform.add(part);
  }
  k.addMesh(platform);

  // What the ride moves. Positions are in the ride's own metres.
  function change(next) {
    if (Object.keys(next).every((key) => state[key] === next[key])) return;
    Object.assign(state, next);
    lay();
  }
  room.coaster = {
    data,
    change,
    get rise() {
      return state.rise;
    },
    movePlatform(x, h, z) {
      platform.position.set(site.x + x, y + 0.03 + h, site.z + z);
    },
  };
  room.coaster.movePlatform(site.lane, 0, site.start);

  // Stone piers at the gate, where the old end kerb met the wall and the rail
  box(stone, 43.68, y + 0.55, -18.5, 0.34, 1.1, 0.56);
  box(stone, 47.75, y + 0.68, -18.25, 0.56, 1.36, 0.6);
  box(m.bronze, 47.75, y + 1.38, -18.25, 0.62, 0.05, 0.66);
  block(47.75, -18.25, 0.56, 0.6);
  block(43.68, -18.5, 0.34, 0.56);
  // Close the gap under the East Loggia's end wall, and the space behind the sign
  box(stone, 36.5, -0.12, -18.08, 7, 0.3, 0.2);
  block(37.6, -20.6, 3.7, 5.2);
  block(37.6, -126.3, 4.1, 4);

  // Names on the end wall, and the notes beside the first bar
  k.label("Wealth Inequality", 41.85, 2.3, -18.29, 3.0, 0.36, 0, "#35291f");
  k.label("Roller Coaster   →", 41.85, 1.84, -18.29, 3.0, 0.36, 0, "#35291f");
  const w = 2.0,
    h = 1.06,
    tall = Math.round((1024 * h) / w),
    ctx = canvas(2048, tall * 2);
  ctx.scale(2, 2);
  ctx.fillStyle = "#1f2326";
  ctx.fillRect(0, 0, 1024, tall);
  ctx.strokeStyle = "#c49a53";
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, tall - 36);
  ctx.textBaseline = "top";
  ctx.fillStyle = "#f4ebda";
  ctx.font = "600 50px Georgia, serif";
  ctx.fillText("The Wealth Inequality Roller Coaster", 48, 48, 928);
  ctx.fillStyle = "#e5dfd3";
  let line = 128;
  for (const [size, paragraph] of [
    [36, "U.S. families lined up by net worth in 2025, from most in debt to richest. Each bar is one percent of them."],
    [36, "The median family has $215,874. Its bar is as tall as an adult, 5 ft 8 in."],
    [36, "On that scale the top 1% average, $38.6 million, stands 1,009 feet tall."],
    [23, "Source: Federal Reserve, 2025 Survey of Consumer Finances. Excludes the Forbes 400."],
  ]) {
    ctx.font = `400 ${size}px Helvetica, Arial, sans-serif`;
    let text = "";
    for (const word of paragraph.split(" ")) {
      if (ctx.measureText(text + word).width > 928) {
        ctx.fillText(text, 48, line);
        line += size * 1.2;
        text = "";
      }
      text += word + " ";
    }
    ctx.fillText(text, 48, line);
    line += size * 1.2 + 14;
  }
  // Turned to face visitors coming through the gate, clear of the ride's lane
  const stand = new T.Group();
  for (const [material, sw, sh, sd, dy, dz, tilt] of [
    [basalt, 0.8, 0.9, 0.24, 0.45, 0, 0],
    [basalt, w + 0.08, h + 0.08, 0.08, 1.19, 0, -0.32],
    [m.bronze, w + 0.12, h + 0.12, 0.04, 1.19, -0.03, -0.32],
  ]) {
    const part = new T.Mesh(cube, material);
    part.scale.set(sw, sh, sd);
    part.position.set(0, dy, dz);
    part.rotation.x = tilt;
    part.castShadow = part.receiveShadow = true;
    stand.add(part);
  }
  const notes = new T.Mesh(
    new T.PlaneGeometry(w, h),
    basic(0xffffff, { map: ink(ctx, renderer), toneMapped: false }),
  );
  notes.position.set(0, 1.19 + Math.sin(0.32) * 0.045, Math.cos(0.32) * 0.045);
  notes.rotation.x = -0.32;
  stand.add(notes);
  stand.name = "coasterNotes";
  const [sx, sz, turn] = [41.65, -23.6, 0.82];
  stand.position.set(sx, y, sz);
  stand.rotation.y = turn;
  k.addMesh(stand);
  block(sx, sz, 1.8, 1.8);
}
