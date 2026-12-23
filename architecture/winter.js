import * as T from "three";
import { profile } from "../profile";

// Single seasonal switches. Flip HOLIDAY_LIGHTS to false in January while
// keeping WINTER = true until Spring, when both can return to false.
export const WINTER = true;
export const HOLIDAY_LIGHTS = true;

// Shared GLSL helpers: procedural windswept snow noise and a strict allowlist
// of open-air world-space rectangles so snow never lands inside any gallery,
// skylight, covered cloister, Entry canopy, or Visiting Exhibits Pavilion roof.
export const openAirGLSL = /* glsl */ `
float snowHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float snowNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(snowHash(i + vec2(0.0, 0.0)), snowHash(i + vec2(1.0, 0.0)), u.x),
    mix(snowHash(i + vec2(0.0, 1.0)), snowHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float snowRect(vec2 p, vec2 lo, vec2 hi, float edge) {
  vec2 a = smoothstep(lo - edge, lo + edge, p);
  vec2 b = 1.0 - smoothstep(hi - edge, hi + edge, p);
  return a.x * a.y * b.x * b.y;
}
float openAirMask(vec3 p) {
  float e = 0.22;
  // 1. Water Court open sky well (keep submerged pool bottom dark, keep
  //    cloister fascia overhangs clean above y = 3.95).
  float court = snowRect(p.xz, vec2(-14.70, -8.70), vec2(14.70, 8.70), e);
  float inPoolBasin = snowRect(p.xz, vec2(-10.92, -4.92), vec2(10.92, 4.92), 0.06);
  float underwater = inPoolBasin * (1.0 - smoothstep(-0.47, -0.45, p.y));
  court *= (1.0 - underwater) * (1.0 - smoothstep(3.85, 4.05, p.y));

  // 2. Garden Path (south of Entry doorway canopy)
  float garden = snowRect(p.xz, vec2(-3.75, 24.05), vec2(3.75, 45.0), e);

  // 3. West Spur & SW Esplanade (south of JOLTS at z = 34)
  float westSpur = snowRect(p.xz, vec2(-120.0, 34.62), vec2(-4.15, 54.6), e);

  // 4. Open-Air River Overlook (west of roofed Visiting Exhibits Pavilion)
  float overlook = snowRect(p.xz, vec2(4.55, 36.95), vec2(21.25, 54.45), e);

  // 5. South River Walk & South East River
  float southWalk = smoothstep(54.35, 54.75, p.z);

  // 6. East River Walk & East River
  float eastWalk = smoothstep(52.35, 52.75, p.x);

  // 7. NE Background Esplanade (north of Visiting Exhibits East Leg at z = -4)
  float neEsplanade = snowRect(p.xz, vec2(38.65, -80.0), vec2(52.6, -4.65), e);

  return clamp(
    max(max(max(court, garden), max(westSpur, overlook)), max(max(southWalk, eastWalk), neEsplanade)),
    0.0,
    1.0
  );
}
`;

// Chain procedural open-air snow dusting onto a MeshStandardMaterial without
// clobbering any existing onBeforeCompile hook (e.g. instanced UV scaling in
// materials.js). Linear-space snow albedo stays <= 0.74 to avoid ACES blowout.
export function patchWinterSnow(material, strength = 0.72, cacheTag = "snow") {
  if (!WINTER || !material) return material;
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey
    ? material.customProgramCacheKey.bind(material)
    : null;
  material.customProgramCacheKey = () =>
    (prevKey ? prevKey() + "-" : "") + "winter-" + cacheTag;
  const s = strength.toFixed(3);
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader =
      `varying vec3 vSnowWorld;
varying vec3 vSnowNormal;
` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
#ifdef USE_INSTANCING
  mat4 snowMat = modelMatrix * instanceMatrix;
#else
  mat4 snowMat = modelMatrix;
#endif
  vSnowWorld = (snowMat * vec4(transformed, 1.0)).xyz;
  vSnowNormal = normalize(mat3(snowMat) * objectNormal);`,
    );
    shader.fragmentShader =
      `varying vec3 vSnowWorld;
varying vec3 vSnowNormal;
${openAirGLSL}
` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
  float snowUp = smoothstep(0.62, 0.88, normalize(vSnowNormal).y);
  float snowArea = openAirMask(vSnowWorld);
  float snowN1 = snowNoise(vSnowWorld.xz * 0.45);
  float snowN2 = snowNoise(vSnowWorld.xz * 2.4 + vec2(17.3, 9.1));
  float snowFbm = snowN1 * 0.68 + snowN2 * 0.32;
  // Keep central walkable slabs slightly wind-scoured so joints/stone read through.
  float walkLight = 1.0;
  if (vSnowWorld.x > -2.4 && vSnowWorld.x < 2.4 && vSnowWorld.z > 24.0 && vSnowWorld.z < 44.0) {
    walkLight = 0.72;
  } else if (vSnowWorld.z > 55.2 && vSnowWorld.z < 60.2 && vSnowWorld.x > 6.0 && vSnowWorld.x < 57.0) {
    walkLight = 0.74;
  } else if (vSnowWorld.x > 53.2 && vSnowWorld.x < 58.2 && vSnowWorld.z > -2.0 && vSnowWorld.z < 59.0) {
    walkLight = 0.74;
  }
  float snowAmt = snowUp * snowArea * smoothstep(0.24, 0.82, snowFbm) * (${s} * walkLight);
  vec3 snowLinear = mix(vec3(0.54, 0.61, 0.70), vec3(0.68, 0.74, 0.82), snowN2);
  diffuseColor.rgb = mix(diffuseColor.rgb, snowLinear, snowAmt);`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.90, snowAmt);`,
    );
  };
  material.needsUpdate = true;
  return material;
}

// Deterministic PRNG matching materials.js / river.js so renders are repeatable.
function makeRng(seedStart = 4219) {
  let seed = seedStart;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function buildSnowPoints(boxes, material, rng, scale, layer) {
  let total = 0;
  const counts = boxes.map((b) => {
    const n = Math.max(1, Math.round(b.count * scale));
    total += n;
    return n;
  });
  const positions = new Float32Array(total * 3);
  const bounds = new Float32Array(total * 2);
  const params = new Float32Array(total * 4);
  let i = 0;
  boxes.forEach((box, idx) => {
    const [x0, x1] = box.x;
    const [y0, y1] = box.y;
    const [z0, z1] = box.z;
    const spanY = y1 - y0;
    for (let k = 0; k < counts[idx]; k++) {
      positions[i * 3] = x0 + rng() * (x1 - x0);
      positions[i * 3 + 1] = y0 + rng() * spanY;
      positions[i * 3 + 2] = z0 + rng() * (z1 - z0);
      bounds[i * 2] = y0;
      bounds[i * 2 + 1] = spanY;
      params[i * 4] = 0.06 + rng() * 0.075; // size in metres
      params[i * 4 + 1] = 0.65 + rng() * 0.75; // fall speed m/s
      params[i * 4 + 2] = rng() * Math.PI * 2; // wind phase
      params[i * 4 + 3] = Math.min(0.24, 0.08 + rng() * 0.16); // horizontal sway <= 0.24m
      i++;
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("aBounds", new T.BufferAttribute(bounds, 2));
  geo.setAttribute("aParam", new T.BufferAttribute(params, 4));
  const points = new T.Points(geo, material);
  points.layers.set(layer);
  points.raycast = () => {};
  points.frustumCulled = false;
  points.renderOrder = 20;
  points.userData.previewOnly = true;
  return points;
}

export function createSnow(scene, dusk, layer) {
  if (!WINTER) return { update() {} };

  const uTime = { value: 0 };
  const uViewportH = { value: typeof innerHeight === "number" ? innerHeight : 800 };

  const material = new T.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    uniforms: {
      uTime,
      uViewportH,
      dusk,
    },
    vertexShader: /* glsl */ `
      attribute vec2 aBounds;
      attribute vec4 aParam;
      uniform float uTime;
      uniform float uViewportH;
      varying float vAlpha;
      varying float vWorldY;
      void main() {
        float yMin = aBounds.x;
        float ySpan = aBounds.y;
        float size = aParam.x;
        float speed = aParam.y;
        float phase = aParam.z;
        float drift = aParam.w;

        float y = yMin + mod(position.y - yMin - uTime * speed, ySpan);
        float x = position.x + sin(uTime * 0.55 + phase + y * 0.28) * drift;
        float z = position.z + cos(uTime * 0.43 + phase * 1.37 + y * 0.24) * drift;
        vWorldY = y;

        vec4 worldPos = modelMatrix * vec4(x, y, z, 1.0);
        vec4 mvPos = viewMatrix * worldPos;
        float dist = -mvPos.z;

        float fadeBottom = smoothstep(0.0, 1.4, y - yMin);
        float fadeTop = smoothstep(0.0, 2.0, (yMin + ySpan) - y);
        float fadeNear = smoothstep(0.55, 1.6, dist);
        float fadeFar = 1.0 - smoothstep(55.0, 115.0, dist);
        vAlpha = fadeBottom * fadeTop * fadeNear * fadeFar;

        gl_PointSize = clamp(size * (uViewportH * 0.42) / max(1.0, dist), 1.5, 8.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float dusk;
      varying float vAlpha;
      varying float vWorldY;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.12, d);
        vec3 dayCol = vec3(0.95, 0.97, 1.0);
        vec3 duskCol = vec3(0.76, 0.83, 0.95);
        vec3 col = mix(dayCol, duskCol, dusk);
        // Subtle warm lift near the lit Water Court porticos and ground level at dusk.
        col += vec3(0.16, 0.11, 0.05) * dusk * smoothstep(6.0, 1.5, vWorldY);
        float alpha = soft * vAlpha * mix(0.88, 0.72, dusk);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  });

  const rng = makeRng(20261222);
  const courtScale = profile.mobile ? 800 / 1800 : 1;
  const extScale = profile.mobile ? 2000 / 4600 : 1;

  // Water Court open sky well inset 0.65m from cloister glazing/walls so ±0.24m
  // wind sway can never drift flakes into the covered cloister or galleries.
  const courtSnow = buildSnowPoints(
    [{ x: [-14.35, 14.35], z: [-8.35, 8.35], y: [-0.52, 16.5], count: 1800 }],
    material,
    rng,
    courtScale,
    layer,
  );
  courtSnow.name = "courtSnow";

  // Exterior open-air boxes strictly outside all roofed buildings, skylights,
  // Entry canopy, and both legs of the Visiting Exhibits Pavilion.
  const exteriorSnow = buildSnowPoints(
    [
      { x: [-3.55, 3.55], z: [24.2, 44.8], y: [0.0, 14.0], count: 450 }, // Garden Path
      { x: [-34.0, -4.4], z: [34.8, 54.5], y: [-1.8, 16.0], count: 550 }, // West Spur & SW Esplanade
      { x: [4.75, 21.25], z: [37.1, 54.4], y: [0.0, 16.0], count: 700 }, // River Overlook
      { x: [-28.0, 76.0], z: [54.8, 92.0], y: [-4.5, 22.0], count: 1500 }, // South River Walk + East River
      { x: [52.8, 86.0], z: [-24.0, 54.8], y: [-4.5, 22.0], count: 1150 }, // East River Walk + East River
      { x: [38.7, 52.6], z: [-24.0, -4.7], y: [-1.8, 16.0], count: 250 }, // NE Esplanade
    ],
    material,
    rng,
    extScale,
    layer,
  );
  exteriorSnow.name = "exteriorSnow";

  scene.add(courtSnow, exteriorSnow);

  return {
    update(t, viewportHeight) {
      uTime.value = t;
      if (viewportHeight > 0) uViewportH.value = viewportHeight;
    },
  };
}

// Refined warm-gold-dominant incandescent palette with classic jewel accents.
const BULB_PALETTE = [
  0xffdf96,
  0xffd278,
  0xf05246,
  0xffdf96,
  0x3bc26e,
  0xffdf96,
  0xffa83e,
  0x5299ff,
  0xffdf96,
];

function buildLightStrings(parent, strands, dusk, opts = {}) {
  const {
    bulbRadius = 0.034,
    haloScale = 0.22,
    seed = 1223,
    name = "holidayLights",
  } = opts;
  const rng = makeRng(seed);
  const wireVerts = [];
  const bulbs = [];
  let colorIdx = 0;

  for (const strand of strands) {
    if (strand.type === "catenary") {
      const { a, b, sag, count } = strand;
      const wireSegs = Math.max(12, count * 2);
      for (let i = 0; i < wireSegs; i++) {
        const t0 = i / wireSegs;
        const t1 = (i + 1) / wireSegs;
        wireVerts.push(
          a[0] + (b[0] - a[0]) * t0,
          a[1] + (b[1] - a[1]) * t0 - 4 * sag * t0 * (1 - t0),
          a[2] + (b[2] - a[2]) * t0,
          a[0] + (b[0] - a[0]) * t1,
          a[1] + (b[1] - a[1]) * t1 - 4 * sag * t1 * (1 - t1),
          a[2] + (b[2] - a[2]) * t1,
        );
      }
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        bulbs.push({
          x: a[0] + (b[0] - a[0]) * t,
          y: a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t) - bulbRadius * 1.1,
          z: a[2] + (b[2] - a[2]) * t,
          color: BULB_PALETTE[colorIdx++ % BULB_PALETTE.length],
          phase: rng() * Math.PI * 2,
        });
      }
    } else if (strand.type === "ring") {
      const { center, radius, axis, count } = strand;
      const wireSegs = Math.max(64, count * 2);
      const pt = (ang) => {
        const c = Math.cos(ang) * radius;
        const s = Math.sin(ang) * radius;
        return axis === "x"
          ? [center[0], center[1] + s, center[2] + c]
          : [center[0] + c, center[1] + s, center[2]];
      };
      for (let i = 0; i < wireSegs; i++) {
        const p0 = pt((i / wireSegs) * Math.PI * 2);
        const p1 = pt(((i + 1) / wireSegs) * Math.PI * 2);
        wireVerts.push(...p0, ...p1);
      }
      for (let i = 0; i < count; i++) {
        const p = pt((i / count) * Math.PI * 2);
        bulbs.push({
          x: p[0],
          y: p[1],
          z: p[2],
          color: BULB_PALETTE[colorIdx++ % BULB_PALETTE.length],
          phase: rng() * Math.PI * 2,
        });
      }
    }
  }

  const group = new T.Group();
  group.name = name;
  group.userData.previewOnly = true;

  // 1. Dark insulated wire
  const wireGeo = new T.BufferGeometry();
  wireGeo.setAttribute("position", new T.Float32BufferAttribute(wireVerts, 3));
  const wireMat = new T.LineBasicMaterial({ color: 0x202822 });
  const wire = new T.LineSegments(wireGeo, wireMat);
  wire.raycast = () => {};
  wire.userData.previewOnly = true;
  group.add(wire);

  // 2. Crisp glass bulbs (toneMapped: false so warm gold and jewel accents read clearly)
  const bulbGeo = new T.SphereGeometry(bulbRadius, 8, 6);
  const bulbMat = new T.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  const bulbMesh = new T.InstancedMesh(bulbGeo, bulbMat, bulbs.length);
  const mat4 = new T.Matrix4();
  const col = new T.Color();
  const glowPos = new Float32Array(bulbs.length * 3);
  const glowCol = new Float32Array(bulbs.length * 3);
  const glowPhase = new Float32Array(bulbs.length);

  bulbs.forEach((b, i) => {
    mat4.makeTranslation(b.x, b.y, b.z);
    bulbMesh.setMatrixAt(i, mat4);
    col.setHex(b.color);
    bulbMesh.setColorAt(i, col);
    glowPos[i * 3] = b.x;
    glowPos[i * 3 + 1] = b.y;
    glowPos[i * 3 + 2] = b.z;
    glowCol[i * 3] = col.r;
    glowCol[i * 3 + 1] = col.g;
    glowCol[i * 3 + 2] = col.b;
    glowPhase[i] = b.phase;
  });
  bulbMesh.instanceMatrix.needsUpdate = true;
  if (bulbMesh.instanceColor) bulbMesh.instanceColor.needsUpdate = true;
  bulbMesh.raycast = () => {};
  bulbMesh.frustumCulled = false;
  bulbMesh.userData.previewOnly = true;
  group.add(bulbMesh);

  // 3. Soft additive optical glow halos
  const uTime = { value: 0 };
  const uViewportH = { value: typeof innerHeight === "number" ? innerHeight : 800 };
  const haloGeo = new T.BufferGeometry();
  haloGeo.setAttribute("position", new T.BufferAttribute(glowPos, 3));
  haloGeo.setAttribute("aColor", new T.BufferAttribute(glowCol, 3));
  haloGeo.setAttribute("aPhase", new T.BufferAttribute(glowPhase, 1));
  const haloMat = new T.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      uTime,
      uViewportH,
      uScale: { value: haloScale },
      dusk,
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aPhase;
      uniform float uTime;
      uniform float uViewportH;
      uniform float uScale;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = max(1.0, -mvPos.z);
        vColor = aColor;
        vTwinkle = 0.88 + 0.12 * sin(uTime * 1.8 + aPhase);
        gl_PointSize = clamp(uScale * (uViewportH * 0.42) / dist, 4.0, 26.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float dusk;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 4.5);
        float halo = smoothstep(1.0, 0.0, d) * 0.42;
        float intensity = (core * 0.72 + halo) * vTwinkle * mix(0.62, 0.92, dusk);
        gl_FragColor = vec4(vColor * intensity, intensity);
      }
    `,
  });
  const halos = new T.Points(haloGeo, haloMat);
  halos.raycast = () => {};
  halos.frustumCulled = false;
  halos.renderOrder = 22;
  halos.userData.previewOnly = true;
  group.add(halos);

  // Stay on default layer 0 so lights reflect naturally in Water Court pool
  // and GDP polished floor mirror.
  parent.add(group);

  return {
    update(t, viewportHeight) {
      uTime.value = t;
      if (viewportHeight > 0) uViewportH.value = viewportHeight;
    },
  };
}

// 16 catenary swags around all 4 inner edges of the Water Court cloister entablature.
export function createCourtHolidayLights(scene, dusk) {
  if (!HOLIDAY_LIGHTS) return { update() {} };
  const strands = [];
  const xPiers = [-15, -9, -3, 3, 9, 15];
  const zPiers = [-9, -3, 3, 9];
  const y = 4.04;
  for (let i = 0; i < xPiers.length - 1; i++) {
    for (const z of [-8.62, 8.62]) {
      strands.push({
        type: "catenary",
        a: [xPiers[i], y, z],
        b: [xPiers[i + 1], y, z],
        sag: 0.42,
        count: 13,
      });
    }
  }
  for (let i = 0; i < zPiers.length - 1; i++) {
    for (const x of [-14.62, 14.62]) {
      strands.push({
        type: "catenary",
        a: [x, y, zPiers[i]],
        b: [x, y, zPiers[i + 1]],
        sag: 0.42,
        count: 13,
      });
    }
  }
  return buildLightStrings(scene, strands, dusk, {
    bulbRadius: 0.036,
    haloScale: 0.28,
    seed: 20261223,
    name: "courtHolidayLights",
  });
}

// Architectural holiday lights in the GDP atrium framing the Real GDP wall,
// circular oculus, mezzanine balcony rails, ascending brass stair rail, and PCE wall.
export function createGdpHolidayLights(room, dusk) {
  if (!HOLIDAY_LIGHTS) return { update() {} };
  const strands = [
    // 1. 3 high catenary swags framing the top of the Real GDP bronze wall (clear above y = 11.7)
    { type: "catenary", a: [-4.3, 13.45, 24.82], b: [0.2, 13.45, 24.82], sag: 0.58, count: 15 },
    { type: "catenary", a: [0.2, 13.45, 24.82], b: [4.7, 13.45, 24.82], sag: 0.58, count: 15 },
    { type: "catenary", a: [4.7, 13.45, 24.82], b: [9.2, 13.45, 24.82], sag: 0.58, count: 15 },

    // 2. Monumental circular oculus ring (6.5 cm atrium-side of the stone chamfer torus at x = -4.505)
    { type: "ring", center: [-4.44, 8.55, 14.7], radius: 4.46, axis: "x", count: 56 },

    // 3. Level 2 & Level 3 mezzanine balcony handrails visible through the oculus
    { type: "catenary", a: [-4.96, 5.31, 10.2], b: [-4.96, 5.31, 19.2], sag: 0.14, count: 18 },
    { type: "catenary", a: [-4.96, 9.51, 10.2], b: [-4.96, 9.51, 19.2], sag: 0.14, count: 18 },

    // Front Level 2 & Level 3 atrium bridge handrails
    { type: "catenary", a: [-4.8, 5.31, 5.06], b: [3.5, 5.31, 5.06], sag: 0.22, count: 16 },
    { type: "catenary", a: [-4.8, 9.51, 5.06], b: [2.2, 9.51, 5.06], sag: 0.24, count: 14 },
    { type: "catenary", a: [2.2, 9.51, 5.06], b: [9.2, 9.51, 5.06], sag: 0.24, count: 14 },

    // 4. Ascending ground-floor brass stair handrail (3 gentle draped segments along z = 14 -> 5)
    { type: "catenary", a: [3.77, 1.04, 14.0], b: [3.77, 2.44, 11.0], sag: 0.12, count: 9 },
    { type: "catenary", a: [3.77, 2.44, 11.0], b: [3.77, 3.84, 8.0], sag: 0.12, count: 9 },
    { type: "catenary", a: [3.77, 3.84, 8.0], b: [3.77, 5.24, 5.0], sag: 0.12, count: 9 },

    // 5. 2 subtle swags above the PCE right wall (+X, clear above title at y = 3.52)
    { type: "catenary", a: [9.32, 4.35, 14.2], b: [9.32, 4.35, 19.3], sag: 0.26, count: 12 },
    { type: "catenary", a: [9.32, 4.35, 19.3], b: [9.32, 4.35, 24.4], sag: 0.26, count: 12 },
  ];
  return buildLightStrings(room.group, strands, dusk, {
    bulbRadius: 0.034,
    haloScale: 0.24,
    seed: 20261224,
    name: "gdpHolidayLights",
  });
}
