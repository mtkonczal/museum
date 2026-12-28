import { mats as m, standard, own } from "../materials";
import { WINTER } from "./winter";
import { dusk } from "./sky";

// These surfaces have no baked evening light, so give them the sky's blue fill,
// and a warm glow behind the glass.
function evening(material, glow = "diffuseColor.rgb*vec3(.5,.49,.62)*.42") {
  const before = material.onBeforeCompile,
    key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.evening = dusk;
    shader.fragmentShader =
      "uniform float evening;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
 totalEmissiveRadiance+=${glow}*evening;`,
      );
  };
  material.customProgramCacheKey = () => "evening-" + glow + key;
  return material;
}

// The Growth gallery's outer walls. The room itself is an oak box that was
// only meant to be seen from inside; from the River Walk's north end and from
// the ride its back shows, so it gets a limestone front on every open side.
// They cast no shadow: the room's lighting is baked without them.
export function growthBacks({ box: solid }) {
  const box = (...args) => solid(...args),
    stone = evening(own(m.stone)),
    base = evening(own(m.cement)),
    glass = evening(
      standard(0x26363c, { metalness: 0.35, roughness: 0.28 }),
      "vec3(1.,.62,.3)*.5",
    );
  stone.color.setHex(0xf5ecdf);
  for (const mat of [stone, base, glass]) mat.userData.noShadow = true;
  // One wall, drawn along s from the corner at a. put() maps along, out, up.
  function face(length, bays, bottom, put) {
    const top = 13.3;
    put(stone, length / 2, 0.08, (bottom + top) / 2, length, 0.16, top - bottom);
    if (bottom < 1) put(base, length / 2, 0.2, 0.45, length + 0.4, 0.4, 1.5);
    // Frieze, cornice and parapet
    put(base, length / 2, 0.2, 13.0, length + 0.4, 0.4, 0.5);
    put(stone, length / 2, 0.32, 13.62, length + 0.64, 0.64, 0.74);
    put(base, length / 2, 0.42, 14.08, length + 0.84, 0.84, 0.18);
    put(stone, length / 2, 0.02, 14.42, length + 0.04, 0.5, 0.5);
    const bay = length / bays;
    for (let i = 0; i <= bays; i++) {
      const s = Math.min(length - 0.38, Math.max(0.38, i * bay));
      put(stone, s, 0.22, (Math.max(bottom, 1.2) + 12.75) / 2, 0.76, 0.44, 12.75 - Math.max(bottom, 1.2));
    }
    // Courses, and a tall blind window in each bay
    for (let y = Math.max(bottom, 1.2) + 1.45; y < 12.6; y += 1.45)
      put(base, length / 2, 0.085, y, length, 0.17, 0.035);
    if (bottom > 1) return;
    for (let i = 0; i < bays; i++) {
      const s = (i + 0.5) * bay,
        w = bay * 0.42;
      put(base, s, 0.12, 6.9, w + 0.5, 0.24, 8.5);
      put(glass, s, 0.14, 6.9, w, 0.24, 8);
      for (const e of [-0.5, -0.17, 0.17, 0.5])
        put(m.bronze, s + e * w, 0.17, 6.9, 0.07, 0.28, 8);
      for (const y of [2.9, 4.9, 6.9, 8.9, 10.9])
        put(m.bronze, s, 0.16, y, w, 0.28, 0.07);
    }
  }
  // Clear of the room's own walls, which have no thickness
  const gap = 0.06;
  // North, then east, then the west wall above the Prices roof
  face(19, 4, 0, (mat, s, out, y, w, d, h) =>
    box(mat, s - 9.5, y, 25 + gap + out, w, h, d),
  );
  face(25.1, 5, 0, (mat, s, out, y, w, d, h) =>
    box(mat, -9.5 - gap - out, y, s - 0.1, d, h, w),
  );
  face(25.1, 5, 8.6, (mat, s, out, y, w, d, h) =>
    box(mat, 9.5 + gap + out, y, s - 0.1, d, h, w),
  );
  // Roof paving around the skylight
  const roof = WINTER ? evening(own(m.stone)) : base;
  for (const [u, v, w, d] of [
    [-7, 13.5, 5, 23],
    [8.4, 13.5, 2.2, 23],
    [1.4, 23.2, 11.8, 3.6],
  ])
    box(roof, u, 14.1, v, w, 0.06, d);
}

// The open ground around the galleries, laid out as formal gardens so the
// island has something on it when seen from the ride. Study-local metres.
export function gardens({ box }) {
  const hedge = evening(standard(0x2f4a34, { roughness: 0.95 })),
    snow = evening(standard(0xe9eef2, { roughness: 0.95 })),
    path = evening(own(m.floor)),
    y = -0.06;
  const wall = (x, z, w, d, h = 0.8) => {
    box(hedge, x, y + h / 2, z, w, h, d);
    if (WINTER) box(snow, x, y + h + 0.03, z, w * 0.94, 0.07, d * 0.94);
  };
  function bed(x0, x1, z0, z1) {
    const x = (x0 + x1) / 2,
      z = (z0 + z1) / 2,
      long = z1 - z0 > x1 - x0;
    for (const e of [x0, x1]) wall(e, z, 0.7, z1 - z0);
    for (const e of [z0, z1]) wall(x, e, x1 - x0, 0.7);
    // Clipped blocks along the middle
    wall(x, z, 2.2, 2.2, 1.7);
    for (const s of [-3.6, 3.6]) wall(x + (long ? 0 : s), z + (long ? s : 0), 1, 1, 1.1);
  }
  // Beds in a grid, with paths between and around them
  function garden(x0, x1, z0, z1, across, along) {
    const w = (x1 - x0) / across,
      d = (z1 - z0) / along;
    for (let i = 0; i <= across; i++)
      box(path, x0 + i * w, y + 0.02, (z0 + z1) / 2, 2.4, 0.05, z1 - z0 + 2.4);
    for (let i = 0; i <= along; i++)
      box(path, (x0 + x1) / 2, y + 0.015, z0 + i * d, x1 - x0 + 2.4, 0.05, 2.4);
    for (let i = 0; i < across; i++)
      for (let j = 0; j < along; j++)
        bed(
          x0 + i * w + 1.9,
          x0 + (i + 1) * w - 1.9,
          z0 + j * d + 1.9,
          z0 + (j + 1) * d - 1.9,
        );
  }
  garden(9.6, 32, -127, -30, 2, 6); // beside the bars
  garden(-87, -37, 4, 28, 4, 2); // south of the Employment gallery
  // The court between Prices & Productivity and the Compensation gallery
  box(WINTER ? snow : path, 17, -2.53, 8.4, 18.4, 4.94, 29.4);
  garden(10, 24, -3.5, 20.5, 1, 2);
}
