// The city around the museum during the ride: ground, water, buildings, bridges and one sun.
// Drawn in its own scene, +x east and +z south, and set behind the museum by view.js. It shares
// its source with the stand-alone page at /wealth/.
import * as T from "three";
import { standard, basic } from "../materials.js";
import { cloudNoise, dusk, duskSun, skySampleGLSL, skyMap, skyReady } from "../architecture/sky.js";
import { profile, capImage } from "../profile.js";

export const R_EFF = 7_320_000.0;
export const WATER_Y = -4.5; // sea level; the court floor sits at y = 0
export const curvDrop = (x, z) => -(x * x + z * z) / (2.0 * R_EFF);

// Scene height of a point g metres above sea level. Ground is drawn at full scale, so roofs line
// up with the wealth bars.
const groundY = (x, z, g) => WATER_Y + g + curvDrop(x, z);
const FOOT = 6; // walls continue below grade so sloping streets never expose a gap

// The museum's axes are +x south, +z west; this room uses +x east, +z south.
const fromMuseum = (v) => new T.Vector3(-v.z, v.y, v.x).normalize();
// Lower and further east than the museum's day sun: it rakes across every summit view, so each
// tower shows a lit side and a shaded side instead of a flat front.
export const SUN_DAY = new T.Vector3(0.819, 0.53, 0.219).normalize();
export const SUN_DUSK = fromMuseum(duskSun);
// Clear-day air. The sky meets the haze in the same color, so the far city dissolves into it.
export const hazeGLSL = "const vec3 HAZE = vec3(0.50, 0.64, 0.78);";
export const toMuseumGLSL = "vec3 toMuseum(vec3 d) { return vec3(d.z, d.y, -d.x); }";

const flat = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
flat.needsUpdate = true;

export const uFogDensity = { value: 0.00018 };
const U = {
  cloudNoise, dusk, skyMap, skyReady, uFogDensity,
  time: { value: 0 },
  sunDay: { value: SUN_DAY }, sunDusk: { value: SUN_DUSK },
  pHero: { value: flat }, pMid: { value: flat }, pMetro: { value: flat }, pFar: { value: flat },
  pMask: { value: flat }, pCity: { value: flat },
  lHero: { value: new T.Vector3() }, lMid: { value: new T.Vector3() }, lMetro: { value: new T.Vector3() }, lFar: { value: new T.Vector3() }, lCity: { value: new T.Vector3() },
  shNear: { value: flat }, shWide: { value: flat },
  mNear: { value: new T.Matrix4() }, mWide: { value: new T.Matrix4() },
  shTexel: { value: 1 / 4096 }, shReady: { value: 0 },
};

const cityGLSL = /* glsl */ `
  uniform sampler2D cloudNoise, pHero, pMid, pMetro, pFar, pMask, pCity, shNear, shWide;
  uniform vec3 lHero, lMid, lMetro, lFar, lCity, sunDay, sunDusk;
  uniform mat4 mNear, mWide;
  uniform float dusk, uFogDensity, shTexel, shReady, time;
  ${skySampleGLSL}
  ${toMuseumGLSL}
  ${hazeGLSL}
  vec2 inLayer(vec2 w, vec3 l) { return (w - l.xy) / l.z; }
  float feather(vec2 uv, float f) { vec2 e = min(uv, 1.0 - uv); return smoothstep(0.0, f, min(e.x, e.y)); }

  vec3 photo(vec2 w) {
    vec2 a = inLayer(w, lHero), b = inLayer(w, lMid), c = inLayer(w, lMetro), d = inLayer(w, lFar);
    vec3 col = texture2D(pFar, d).rgb;
    col = mix(col, texture2D(pMetro, c).rgb, feather(c, 0.08));
    col = mix(col, texture2D(pMid, b).rgb, feather(b, 0.05));
    return mix(col, texture2D(pHero, a).rgb, feather(a, 0.05));
  }
  // Red: how much sky a street sees. Green: where street light collects.
  vec2 cityMap(vec2 w) {
    vec2 uv = inLayer(w, lCity);
    return mix(vec2(1.0, 0.0), texture2D(pCity, uv).rg, feather(uv, 0.03));
  }
  float landAt(vec2 w) {
    vec2 b = inLayer(w, lMid), c = inLayer(w, lMetro), d = inLayer(w, lFar);
    float l = texture2D(pMask, d).b;
    l = mix(l, texture2D(pMask, c).g, step(0.001, feather(c, 0.01)));
    l = mix(l, texture2D(pMask, b).r, step(0.001, feather(b, 0.01)));
    float f = clamp(fwidth(l), 0.08, 0.5);
    return smoothstep(0.5 - f, 0.5 + f, l);
  }
  float lookup(sampler2D map, vec3 c, float bias) {
    float s = 0.0;
    for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++)
      s += step(c.z - bias, texture2D(map, c.xy + vec2(i, j) * shTexel).r);
    return s / 9.0;
  }
  // Direct sun after the city's own shadows; twilight has no hard shadows.
  float sunlight(vec3 w) {
    if (shReady < 0.5) return 1.0;
    vec3 n = (mNear * vec4(w, 1.0)).xyz * 0.5 + 0.5;
    vec3 f = (mWide * vec4(w, 1.0)).xyz * 0.5 + 0.5;
    float s = 1.0;
    if (feather(n.xy, 0.01) > 0.99) s = lookup(shNear, n, 0.00018);
    else s = mix(1.0, lookup(shWide, f, 0.0005), feather(f.xy, 0.06));
    return mix(s, 1.0, dusk);
  }
  vec3 skyFill() { return mix(vec3(0.44, 0.58, 0.84) * 0.60, vec3(0.20, 0.24, 0.40) * 0.42, dusk); }
  vec3 sunFill() { return mix(vec3(1.20, 1.03, 0.82) * 1.62, vec3(1.0, 0.52, 0.28) * 0.36, dusk); }
  vec3 air(vec3 col, vec3 w) {
    float haze = 1.0 - exp(-max(0.0, length(w - cameraPosition) - 220.0 - 1.5 * cameraPosition.y * (1.0 - dusk)) * uFogDensity);
    vec2 dir = normalize(w.xz - cameraPosition.xz + 1e-4);
    float toward = pow(max(0.0, dot(dir, normalize(sunDusk.xz))), 3.0);
    vec3 mist = mix(mix(vec3(0.46, 0.60, 0.77), HAZE, smoothstep(0.25, 0.85, haze)), mix(vec3(0.18, 0.20, 0.32), vec3(0.56, 0.38, 0.36), toward), dusk);
    // Roll off highlights so pale walls in full sun keep their detail
    col = mix(col, 0.62 + 0.38 * (1.0 - exp(-(col - 0.62) / 0.38)), step(0.62, col));
    return mix(col, mist, clamp(haze, 0.0, 0.985));
  }
`;

const cityFacadeShader = new T.ShaderMaterial({
  uniforms: U,
  defines: { FOOT: FOOT.toFixed(1) },
  vertexShader: /* glsl */ `
    #ifdef USE_INSTANCING
      attribute float aStyle;
      attribute float aRoof;
      attribute vec3 aTop;
    #else
      attribute vec3 aColor;
      attribute vec2 aWall;
      attribute float aSeed;
      attribute float aStyle;
      attribute float aRoof;
      attribute vec3 aTop;
    #endif
    varying vec3 vTint, vNormal, vWorld, vTop;
    varying vec2 vFace;
    varying float vKind, vRoof, vSeed;
    void main() {
      vTop = aTop;
      #ifdef USE_INSTANCING
        mat4 m = modelMatrix * instanceMatrix;
        vTint = instanceColor;
        float wSpan = abs(normal.x) > 0.5 ? length(m[2].xyz) : length(m[0].xyz);
        float hSpan = length(m[1].xyz);
        vFace = uv * vec2(wSpan, hSpan) - vec2(0.0, FOOT);
        vSeed = fract(sin(dot(m[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      #else
        mat4 m = modelMatrix;
        vTint = aColor;
        vFace = aWall;
        vSeed = aSeed;
      #endif
      vKind = aStyle;
      vRoof = aRoof;
      vec4 wp = m * vec4(position, 1.0);
      vWorld = wp.xyz;
      vNormal = normalize(mat3(m) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vTint, vNormal, vWorld, vTop;
    varying vec2 vFace;
    varying float vKind, vRoof, vSeed;
    ${cityGLSL}
    float h21(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    // Sky light fades toward the bottom of narrow streets; sunlight only lands where nothing blocks it
    vec3 daylight(vec3 nn) {
      float open = nn.y > 0.68 ? 1.0 : mix(cityMap(vWorld.xz + nn.xz * 9.0).r, 1.0, smoothstep(4.0, 80.0, vFace.y));
      float ndl = max(0.0, dot(nn, normalize(mix(sunDay, sunDusk, dusk))));
      return skyFill() * mix(0.42, 1.0, open) + sunFill() * ndl * sunlight(vWorld + nn * 2.0);
    }
    void main() {
      vec3 nn = normalize(vNormal);
      vec3 col = vTint;
      float isRoof = step(0.68, nn.y);
      vec3 V = normalize(cameraPosition - vWorld);

      if (isRoof > 0.5) {
        // Real roof: the building's own colour from the photo, with the photo's detail on top
        col = mix(vTop, photo(vWorld.xz), vTop.r < 0.0 ? 1.0 : 0.6) * 1.25;
      } else if (vKind > 0.5) {
        bool glass = vKind > 1.5;
        bool park432 = vKind > 3.5;
        vec2 pitch = park432 ? vec2(3.6, 4.2) : vec2(glass ? 2.2 : 3.1, vKind > 2.5 ? 4.2 : 3.6);
        vec2 p = vFace / pitch;
        vec2 fw = max(fwidth(p), vec2(0.002));
        vec2 fill = park432 ? vec2(0.36, 0.36) : glass ? vec2(0.45, 0.39) : vec2(0.29, 0.31);
        vec2 mask = 1.0 - smoothstep(fill - fw * 0.5, fill + fw * 0.5, abs(fract(p) - 0.5));
        mask = mix(mask, 2.0 * fill, smoothstep(0.30, 0.72, fw));
        float winMask = mask.x * mask.y;

        float story = floor(p.y);
        vec2 cellId = floor(p) + floor(vec2(vSeed * 430.0, vSeed * 190.0) + 0.5);
        float wHash = h21(cellId);
        bool mech = !park432 && vRoof > 110.0 && story > 4.0 && mod(story, 24.0) < 1.0;
        bool openFloor = park432 && story > 4.0 && mod(story, 12.0) < 1.0;

        if (openFloor) {
          col = vec3(0.07, 0.085, 0.10);
        } else if (mech) {
          col = mix(col, vec3(0.10, 0.12, 0.14), 0.58);
        } else if (glass) {
          vec3 refl = reflect(-V, nn);
          refl.y = abs(refl.y) * 0.82 + 0.06;
          vec3 skyRefl = lakeSkyFast(toMuseum(refl));
          float tintLum = clamp(dot(vTint, vec3(0.333)) * 2.5, 0.28, 1.0);
          float fres = (0.22 + 0.58 * pow(1.0 - max(0.0, dot(nn, V)), 3.0)) * tintLum;
          vec3 glassBase = mix(vTint * 0.68, skyRefl, fres);
          float spandrel = 1.0 - smoothstep(0.08 - fw.y * 0.4, 0.08 + fw.y * 0.4, abs(fract(p.y) - 0.5));
          float mullion = (1.0 - smoothstep(0.05 - fw.x * 0.4, 0.05 + fw.x * 0.4, abs(fract(p.x) - 0.5))) * (1.0 - smoothstep(0.18, 0.55, fw.x));
          col = glassBase * (0.94 + 0.08 * sin(story * 19.3));
          col = mix(col, vTint * 0.44, clamp(spandrel * 0.65 + mullion * 0.26, 0.0, 1.0));
        } else {
          vec3 pane = vec3(0.09, 0.13, 0.17) * (0.88 + (wHash - 0.5) * 0.42);
          vec3 refl = reflect(-V, nn);
          refl.y = abs(refl.y) * 0.75 + 0.1;
          pane += lakeSkyFast(toMuseum(refl)) * 0.16 * (1.0 - 0.65 * dusk);
          col = mix(col, pane, winMask);
        }

        col *= daylight(nn);
        gl_FragColor = vec4(air(col, vWorld), 1.0);
        #include <colorspace_fragment>
        return;
      }

      gl_FragColor = vec4(air(col * daylight(nn), vWorld), 1.0);
      #include <colorspace_fragment>
    }
  `,
  side: T.DoubleSide,
});

// Appends walls and roofs to one merged mesh
function createCityMeshBuilder() {
  const seeds = [];
  let seed = 0;
  const pos = [], norm = [], col = [], wall = [], style = [], roof = [], top = [], idx = [];
  const c = new T.Color(), lid = new T.Color();
  let hasLid = false;

  function addQuad(a, b, d, e, nx, ny, nz, u0, u1, v0, v1, hex, st, rf) {
    c.setHex(hex);
    const k = pos.length / 3;
    pos.push(...a, ...b, ...d, ...e);
    for (let i = 0; i < 4; i++) {
      norm.push(nx, ny, nz);
      col.push(c.r, c.g, c.b);
      style.push(st);
      roof.push(rf);
      top.push(0, 0, 0);
      seeds.push(seed);
    }
    wall.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  function addExtrudedPoly(ringPts, baseY, y0, y1, hex, st, totalH) {
    const n = ringPts.length;
    if (n < 3) return;
    // One random seed per building, so its window pattern is steady across every wall
    const s = Math.sin(ringPts[0][0] * 12.9898 + ringPts[0][1] * 78.233) * 43758.5453;
    seed = s - Math.floor(s);
    let u = 0;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = ringPts[i];
      const [x1, z1] = ringPts[(i + 1) % n];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.2) continue;
      // Outward normal for a ring with positive shoelace area in (x, z)
      const nx = (z1 - z0) / len;
      const nz = -(x1 - x0) / len;
      addQuad(
        [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0],
        nx, 0, nz, u, u + len, y0 - baseY, y1 - baseY, hex, st, totalH,
      );
      u += len;
    }
    // Roof cap via earcut/Three ShapeUtils.triangulateShape
    const v2 = ringPts.map(([x, z]) => new T.Vector2(x, -z));
    const tris = T.ShapeUtils.triangulateShape(v2, []);
    c.setHex(hex);
    const baseIdx = pos.length / 3;
    for (const [x, z] of ringPts) {
      pos.push(x, y1, z);
      norm.push(0, 1, 0);
      col.push(c.r, c.g, c.b);
      wall.push(x, z);
      style.push(0);
      roof.push(totalH);
      top.push(hasLid ? lid.r : -1, lid.g, lid.b);
      seeds.push(seed);
    }
    for (const [a, b, d] of tris) idx.push(baseIdx + a, baseIdx + b, baseIdx + d);
  }

  function addBox(cx, cz, baseY, y0, y1, w, d, yaw, hex, st, totalH) {
    const co = Math.cos(yaw), si = Math.sin(yaw);
    const hw = w / 2, hd = d / 2;
    const corners = [
      [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
    ].map(([lx, lz]) => [cx + lx * co + lz * si, cz - lx * si + lz * co]);
    addExtrudedPoly(corners, baseY, y0, y1, hex, st, totalH);
  }

  function finish(parent) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(norm, 3));
    geo.setAttribute("aColor", new T.Float32BufferAttribute(col, 3));
    geo.setAttribute("aWall", new T.Float32BufferAttribute(wall, 2));
    geo.setAttribute("aSeed", new T.Float32BufferAttribute(seeds, 1));
    geo.setAttribute("aStyle", new T.Float32BufferAttribute(style, 1));
    geo.setAttribute("aRoof", new T.Float32BufferAttribute(roof, 1));
    geo.setAttribute("aTop", new T.Float32BufferAttribute(top, 3));
    geo.setIndex(idx);
    const mesh = new T.Mesh(geo, cityFacadeShader);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  // Roof colour for the next shapes, or null to take it straight from the photo
  function setLid(rgb565) { hasLid = rgb565 != null; if (hasLid) from565(lid, rgb565); }
  return { addQuad, addExtrudedPoly, addBox, finish, setLid };
}

function shrinkRing(pts, scale) {
  let gx = 0, gz = 0;
  for (const [x, z] of pts) { gx += x; gz += z; }
  gx /= pts.length; gz /= pts.length;
  return pts.map(([x, z]) => [gx + (x - gx) * scale, gz + (z - gz) * scale]);
}
const from565 = (c, v) => c.setRGB((v >> 11) / 31, ((v >> 5) & 63) / 63, (v & 31) / 31, T.SRGBColorSpace);

// Group items by 3 km ground square
function squares(count, x, z) {
  const cells = new Map();
  for (let i = 0; i < count; i++) {
    const key = `${Math.floor(x(i) / 3000)},${Math.floor(z(i) / 3000)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  return cells.values();
}

async function buildBuildings(meta, boxes, clear, rest) {
  const cityGroup = new T.Group();
  const builder = createCityMeshBuilder();
  const beacons = [];

  // 1. Surveyed footprints for the 2,600 most prominent towers
  for (const [cx, cz, h, g, st, hex, lid, ring] of meta.polys) {
    if (clear(cx, cz)) continue;
    if (rest.due()) await rest();
    const pts = [];
    for (let k = 0; k < ring.length; k += 2) pts.push([cx + ring[k] * 0.1, cz + ring[k + 1] * 0.1]);
    const baseY = groundY(cx, cz, g);
    builder.setLid(lid);
    if (h > 85) {
      const podium = Math.min(42, h * 0.3);
      builder.addExtrudedPoly(pts, baseY, baseY - FOOT, baseY + podium, hex, st, h);
      const upper = shrinkRing(pts, 0.8);
      builder.addExtrudedPoly(upper, baseY, baseY + podium, baseY + h, hex, st, h);
      builder.addExtrudedPoly(shrinkRing(upper, 0.48), baseY, baseY + h, baseY + h + Math.min(7, h * 0.04), 0x77756f, 0, h);
    } else builder.addExtrudedPoly(pts, baseY, baseY - FOOT, baseY + h, hex, st, h);
  }
  builder.setLid(null);

  // 2. All 16 Hero Landmarks using the exact cityFacadeShader + spires
  const steelMat = standard(0xd3d8dc, { roughness: 0.26, metalness: 0.78 });
  const beaconMat = basic(0xff3b2f, { toneMapped: false });
  const addBeacon = (x, y, z) => {
    const sp = new T.Mesh(new T.SphereGeometry(2.6, 8, 6), beaconMat);
    sp.position.set(x, y, z);
    cityGroup.add(sp);
    beacons.push(sp);
  };

  for (const h of meta.heroes) {
    const baseY = groundY(h.x, h.z, h.g);
    const yaw = h.yaw ?? -0.505;
    const tier = (y0, y1, w, d, hex, st = 2) =>
      builder.addBox(h.x, h.z, baseY, baseY + y0, baseY + y1, w, d, yaw, hex, st, h.h);

    if (h.id === "un") {
      tier(0, 154, 22, 87, 0x4ca8ab, 3);
      for (const s of [-1, 1]) {
        const ox = s * 0.5 * Math.sin(yaw) * 86;
        const oz = s * 0.5 * Math.cos(yaw) * 86;
        builder.addBox(h.x + ox, h.z + oz, baseY, baseY, baseY + 155, 23, 4, yaw, 0xede3d2, 0, 155);
      }
      // General Assembly hall & dome
      const ax = h.x - Math.sin(yaw) * 95 - Math.cos(yaw) * 28;
      const az = h.z - Math.cos(yaw) * 95 + Math.sin(yaw) * 28;
      builder.addBox(ax, az, baseY, baseY, baseY + 21, 56, 72, yaw, 0xded6c8, 1, 22);
      const dome = new T.Mesh(new T.SphereGeometry(20, 16, 10), standard(0xbec6bc, { roughness: 0.72 }));
      dome.scale.set(1, 0.32, 1); dome.position.set(ax, baseY + 21, az); cityGroup.add(dome);
    } else if (h.id === "chrysler") {
      tier(0, 62, 48, 48, 0xd8cfc0, 1);
      tier(62, 152, 40, 40, 0xd4cbb9, 1);
      tier(152, 222, 32, 32, 0xdcd4c4, 1);
      for (let i = 0; i < 6; i++) {
        const r = 16 - i * 2.1;
        const arch = new T.Mesh(new T.CylinderGeometry(r * 0.84, r, 9.5, 16), steelMat);
        arch.position.set(h.x, baseY + 227 + i * 9.2, h.z); cityGroup.add(arch);
      }
      const sp = new T.Mesh(new T.ConeGeometry(2.6, 44, 8), steelMat);
      sp.position.set(h.x, baseY + 298, h.z); cityGroup.add(sp);
      addBeacon(h.x, baseY + 320, h.z);
    } else if (h.id === "empire") {
      for (const [a, b, s] of [[0, 0.2, 1], [0.2, 0.68, 0.66], [0.68, 0.83, 0.50], [0.83, 0.93, 0.34], [0.93, 1.0, 0.16]]) {
        tier(h.h * a, h.h * b, h.w * s, h.d * s, 0xd8d0c2, 1);
      }
      const mast = new T.Mesh(new T.CylinderGeometry(5.5, 9.5, 32, 16), steelMat);
      mast.position.set(h.x, baseY + h.h + 16, h.z);
      const ant = new T.Mesh(new T.CylinderGeometry(0.9, 2.2, 62, 10), steelMat);
      ant.position.set(h.x, baseY + h.h + 31, h.z);
      cityGroup.add(mast, ant);
      addBeacon(h.x, baseY + h.h + 63, h.z);
    } else if (h.id === "vanderbilt") {
      tier(0, h.h * 0.30, 56, 54, 0x8ea9ba, 2);
      tier(h.h * 0.30, h.h * 0.58, 46, 44, 0x9ab3c2, 2);
      tier(h.h * 0.58, h.h * 0.78, 36, 36, 0xa8bfcc, 2);
      tier(h.h * 0.78, h.h * 0.92, 25, 25, 0xbed0db, 2);
      tier(h.h * 0.92, h.h * 1.0, 13, 13, 0xbed0db, 2);
      const sp = new T.Mesh(new T.CylinderGeometry(1.0, 2.8, 58, 8), steelMat);
      sp.position.set(h.x, baseY + h.h + 1, h.z); cityGroup.add(sp);
      addBeacon(h.x, baseY + h.h + 31, h.z);
    } else if (h.id === "citigroup") {
      tier(34, h.h - 46, 48, 48, 0xdde1e2, 2);
      for (const [ox, oz] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
        const rx = h.x + ox * Math.cos(yaw) + oz * Math.sin(yaw);
        const rz = h.z - ox * Math.sin(yaw) + oz * Math.cos(yaw);
        builder.addBox(rx, rz, baseY, baseY, baseY + 34, 9, 9, yaw, 0xd2d6d6, 0, 34);
      }
      // Iconic 45° slanted crown
      const rf = new T.Shape(); rf.moveTo(-24, 0); rf.lineTo(24, 0); rf.lineTo(-24, 48); rf.closePath();
      const rg = new T.ExtrudeGeometry(rf, { depth: 48, bevelEnabled: false }); rg.translate(0, 0, -24);
      const rm = new T.Mesh(rg, steelMat); rm.position.set(h.x, baseY + h.h - 46, h.z); rm.rotation.y = yaw;
      cityGroup.add(rm);
    } else if (h.id === "park432") {
      tier(0, 32, 32, 32, 0xcfc9bd, 1);
      tier(32, h.h, 28.5, 28.5, 0xe8e2d7, 4);
      addBeacon(h.x, baseY + h.h + 4, h.z);
    } else if (h.id === "trump_world") {
      tier(0, h.h, 24, 48, 0x22262c, 2);
    } else if (h.id === "cpt") {
      tier(0, 415, 42, 38, 0x6ea0be, 3);
      tier(415, 472, 30, 36, 0x7cb0ce, 3);
      addBeacon(h.x, baseY + 474, h.z);
    } else if (h.id === "steinway") {
      tier(0, 120, 22, 26, 0xa88f76, 1);
      tier(120, 260, 18, 22, 0xb89f85, 1);
      tier(260, 370, 14, 18, 0xc6ae94, 1);
      tier(370, 435, 9, 12, 0xd4be9f, 0);
      addBeacon(h.x, baseY + 437, h.z);
    } else if (h.id === "jp270") {
      tier(0, 110, 56, 48, 0x5c4c40, 2);
      tier(110, 260, 46, 40, 0x6e5c4e, 2);
      tier(260, 370, 36, 32, 0x826d5d, 2);
      tier(370, 423, 28, 24, 0x947d6b, 2);
      addBeacon(h.x, baseY + 425, h.z);
    } else if (h.id === "hy30") {
      tier(0, 280, 52, 46, 0x5f8ea8, 3);
      tier(280, 387, 40, 38, 0x76a6c0, 3);
      // Cantilevered Edge sky deck
      const deck = new T.Mesh(new T.BoxGeometry(28, 5, 22), steelMat);
      deck.position.set(h.x + 28, baseY + 335, h.z + 18); deck.rotation.y = yaw; cityGroup.add(deck);
      addBeacon(h.x, baseY + 390, h.z);
    } else if (h.id === "bofa") {
      tier(0, 290, 48, 50, 0x9db8c4, 3);
      const sp = new T.Mesh(new T.CylinderGeometry(1.0, 3.0, 76, 8), steelMat);
      sp.position.set(h.x, baseY + 328, h.z); cityGroup.add(sp);
      addBeacon(h.x, baseY + 366, h.z);
    } else if (h.id === "rock30") {
      tier(0, 88, 46, 108, 0xc9bfb0, 1);
      tier(88, 175, 42, 74, 0xd0c6b6, 1);
      tier(175, 259, 34, 48, 0xd6ccbc, 1);
    } else if (h.id === "metlife") {
      tier(0, 246, 36, 88, 0xc4bfb5, 1);
    } else if (h.id === "bk_tower") {
      tier(0, 325, 34, 34, 0x2b2c30, 2);
      addBeacon(h.x, baseY + 327, h.z);
    } else if (h.id === "owtc") {
      const base = new T.Mesh(new T.BoxGeometry(61, 56, 61), steelMat); base.position.set(h.x, baseY + 28, h.z); base.rotation.y = yaw;
      for (let k = 0; k < 8; k++) {
        const a0 = yaw + (k * Math.PI) / 4, a1 = a0 + Math.PI / 4, am = (a0 + a1) / 2;
        const at = (a, rad, y) => [h.x + Math.cos(a) * rad, baseY + y, h.z + Math.sin(a) * rad];
        builder.addQuad(at(a1, 34, 56), at(a0, 34, 56), at(a0, 24, 417), at(a1, 24, 417),
          Math.cos(am), 0.03, Math.sin(am), k * 24, k * 24 + 24, 56, 417, 0x8fb0c4, 2, 417);
      }
      const ring = new T.Mesh(new T.CylinderGeometry(18, 22, 16, 16), steelMat); ring.position.set(h.x, baseY + 417, h.z);
      const sp = new T.Mesh(new T.CylinderGeometry(0.9, 2.4, 124, 10), steelMat); sp.position.set(h.x, baseY + 479, h.z);
      cityGroup.add(base, ring, sp);
      addBeacon(h.x, baseY + 541, h.z);
    }
  }
  await rest();
  builder.finish(cityGroup);
  await rest();

  // 3. Every other building as a box sized to its true footprint area. One draw call per 3 km square,
  // so whatever is behind the camera costs nothing.
  const N = 10, total = boxes.length / N, count = profile.mobile ? Math.min(total, 26000) : total;
  const cube = new T.BoxGeometry(1, 1, 1);
  const m = new T.Object3D(), color = new T.Color();
  for (const ids of squares(count, (i) => boxes[i * N], (i) => boxes[i * N + 1])) {
    if (rest.due()) await rest();
    const geo = new T.BufferGeometry();
    geo.setIndex(cube.index);
    for (const name of ["position", "normal", "uv"]) geo.setAttribute(name, cube.getAttribute(name));
    const n = ids.length, styles = new Float32Array(n), roofs = new Float32Array(n), tops = new Float32Array(n * 3);
    const inst = new T.InstancedMesh(geo, cityFacadeShader, n);
    ids.forEach((id, i) => {
      const [x, z, w, d, h, g, yaw, st, wall, lid] = boxes.subarray(id * N, id * N + N);
      const hm = clear(x, z) ? 0 : h * 0.1 + FOOT;
      m.position.set(x, groundY(x, z, g * 0.1) - FOOT + hm / 2, z);
      m.scale.set(w * 0.1, hm, d * 0.1);
      m.rotation.set(0, yaw / 1000, 0);
      m.updateMatrix();
      inst.setMatrixAt(i, m.matrix);
      inst.setColorAt(i, from565(color, wall & 0xffff));
      from565(color, lid & 0xffff).toArray(tops, i * 3);
      styles[i] = st; roofs[i] = h * 0.1;
    });
    geo.setAttribute("aStyle", new T.InstancedBufferAttribute(styles, 1));
    geo.setAttribute("aRoof", new T.InstancedBufferAttribute(roofs, 1));
    geo.setAttribute("aTop", new T.InstancedBufferAttribute(tops, 3));
    cityGroup.add(inst);
  }

  // Statue of Liberty on Liberty Island
  const [lx, lz] = [-7010, 6715];
  const lib = new T.Group();
  lib.position.set(lx, groundY(lx, lz, 3), lz);
  const ped = new T.Mesh(new T.BoxGeometry(18, 47, 18), standard(0xcfc6b8, { roughness: 0.8 })); ped.position.y = 23.5;
  const fig = new T.Mesh(new T.CylinderGeometry(3.2, 6.2, 46, 8), standard(0x6da69a, { roughness: 0.65 })); fig.position.y = 70;
  lib.add(ped, fig);
  cityGroup.add(lib);
  return { cityGroup, beacons, count };
}

// Each tree is one camera-facing card shaded as a round, leafy crown.
// Colors match FALL in build_nyc_panorama.py: gold, yellow, olive, amber, russet, red, green.
const FALL = [0xb48a42, 0xac9a5a, 0x7a7a4a, 0x9c6c3e, 0x78503a, 0x7f4a3c, 0x4a563e];
async function buildTrees(trees, clear, rest) {
  const g = new T.Group(), N = 4, total = trees.length / N, count = profile.mobile ? Math.min(total, 30000) : total;
  const mat = new T.ShaderMaterial({
    uniforms: U,
    vertexShader: /* glsl */ `
      attribute vec4 aTree;
      attribute vec3 aLeaf;
      varying vec3 vLeaf, vMid, vRight, vUp, vOut;
      varying vec2 vP;
      varying float vSeed;
      uniform vec3 sunDay;
      void main() {
        vMid = aTree.xyz; vLeaf = aLeaf; vP = position.xy;
        vSeed = fract(sin(dot(aTree.xz, vec2(12.9898, 78.233))) * 43758.5453);
        #ifdef FROM_SUN
          vOut = sunDay;
        #else
          vOut = normalize(cameraPosition - vMid);
        #endif
        vRight = normalize(cross(vec3(0.0, 1.0, 0.0), vOut));
        vUp = cross(vOut, vRight);
        vec3 p = vMid + (vRight * position.x + vUp * position.y + vOut * 0.35) * aTree.w * 1.12;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLeaf, vMid, vRight, vUp, vOut;
      varying vec2 vP;
      varying float vSeed;
      ${cityGLSL}
      void main() {
        float near = 1.0 - smoothstep(0.08, 0.30, fwidth(vP.x));
        vec2 q = vP * 0.16 + vSeed * vec2(7.3, 3.1);
        // Fixed blur levels keep close crowns leafy instead of speckled
        float leaf = mix(0.5, smoothstep(0.25, 0.75, textureLod(cloudNoise, q, 2.0).r), near);
        float clump = mix(0.5, smoothstep(0.30, 0.70, textureLod(cloudNoise, q * 2.6 + 0.31, 3.0).r), near);
        float d = length(vP);
        if (d > 0.76 + 0.26 * (leaf - 0.5) + 0.38 * (clump - 0.5) + 0.10 * vSeed) discard;
        vec3 n = normalize(vRight * vP.x + vUp * vP.y + vOut * sqrt(max(0.05, 1.0 - d * d)) + (clump - 0.5) * 1.6);
        vec3 L = normalize(mix(sunDay, sunDusk, dusk));
        // Leaves let some light through, so the shaded side never goes black
        float lit = clamp(dot(n, L) * 0.75 + 0.25, 0.0, 1.0) * sunlight(vMid + sunDay * 8.0);
        float open = cityMap(vMid.xz).r * (0.45 + 0.55 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
        vec3 col = vLeaf * (0.50 + 0.35 * leaf + 0.70 * clump) * (skyFill() * open + sunFill() * lit * 0.72);
        gl_FragColor = vec4(air(col, vMid), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const card = new T.PlaneGeometry(2, 2), leaf = FALL.map((h) => new T.Color(h));
  for (const ids of squares(count, (i) => trees[i * N] / 2, (i) => trees[i * N + 1] / 2)) {
    if (rest.due()) await rest();
    const geo = new T.InstancedBufferGeometry(), at = new Float32Array(ids.length * 4), tint = new Float32Array(ids.length * 3);
    geo.setIndex(card.index);
    geo.setAttribute("position", card.getAttribute("position"));
    const bounds = new T.Box3(), p = new T.Vector3(), c = new T.Color();
    ids.forEach((id, i) => {
      const [x2, z2, gd, rc] = trees.subarray(id * N, id * N + N);
      const x = x2 / 2, z = z2 / 2, r = clear(x, z) ? 0 : (rc & 255) * 0.1;
      p.set(x, groundY(x, z, gd * 0.1) + r * 1.15 + 1.2, z);
      bounds.expandByPoint(p);
      at.set([p.x, p.y, p.z, r], i * 4);
      c.copy(leaf[rc >> 8]).multiplyScalar(0.85 + 0.3 * ((id * 0.618034) % 1)).toArray(tint, i * 3);
    });
    geo.setAttribute("aTree", new T.InstancedBufferAttribute(at, 4));
    geo.setAttribute("aLeaf", new T.InstancedBufferAttribute(tint, 3));
    geo.instanceCount = ids.length;
    geo.boundingSphere = bounds.expandByScalar(10).getBoundingSphere(new T.Sphere());
    g.add(new T.Mesh(geo, mat));
  }
  // For the shadow bake, the same cards turned to face the sun
  const caster = new T.ShaderMaterial({
    uniforms: U, vertexShader: mat.vertexShader, defines: { FROM_SUN: 1 },
    fragmentShader: "varying vec2 vP; void main() { if (length(vP) > 0.8) discard; gl_FragColor = vec4(1.0); }",
  });
  return { group: g, count, wear: (sun) => g.children.forEach((o) => { o.material = sun ? caster : mat; }) };
}

// One surface for land and water. The photo supplies color; the Census shoreline decides which is which.
function buildGround(meta, heights, site) {
  const { xs, zs } = meta.grid, nx = xs.length, nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
    pos[k * 3] = xs[i];
    pos[k * 3 + 1] = groundY(xs[i], zs[j], heights[k] * 0.1);
    pos[k * 3 + 2] = zs[j];
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  for (let j = 0, k = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = a + nx;
    idx.set([a, c, a + 1, a + 1, c, c + 1], k); k += 6;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    uniforms: { ...U, site: { value: site } }, defines: { SITE: site.length },
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vN;
      void main() { vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld, vN;
      uniform vec4 site[SITE];
      ${cityGLSL}
      float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      vec3 water() {
        float dist = length(vWorld - cameraPosition);
        vec2 p = vWorld.xz * 0.018;
        float ripple = vnoise(p + vec2(time * 0.09, -time * 0.05)) * 0.6 + vnoise(p * 3.1 + vec2(-time * 0.06, time * 0.12)) * 0.4 - 0.5;
        ripple *= 1.0 - smoothstep(1500.0, 9000.0, dist);
        vec3 N = normalize(vec3(ripple * 0.08, 1.0, ripple * 0.06));
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 refl = reflect(-V, N);
        refl.y = abs(refl.y) * 0.8 + 0.04;
        float fres = 0.16 + 0.70 * pow(1.0 - max(0.0, dot(N, V)), 3.2);
        vec3 deep = mix(vec3(0.045, 0.150, 0.235), vec3(0.04, 0.07, 0.14), dusk);
        // On a clear day the river takes the blue of the open sky more than the clouds
        vec3 skyCol = lakeSkyFast(toMuseum(refl));
        skyCol = mix(mix(skyCol, vec3(0.26, 0.46, 0.68), 0.70 * smoothstep(20.0, 260.0, cameraPosition.y)), skyCol, dusk);
        return mix(deep, skyCol, fres * 0.85);
      }
      void main() {
        // The museum stands on its own ground here
        #ifndef UNDER
        for (int i = 0; i < SITE; i++) { vec4 q = site[i]; if (vWorld.x > q.x && vWorld.x < q.y && vWorld.z > q.z && vWorld.z < q.w) discard; }
        #endif
        vec2 w = vWorld.xz;
        vec3 ph = photo(w);
        vec2 street = cityMap(w);
        float land = landAt(w);
        vec3 L = normalize(mix(sunDay, sunDusk, dusk));
        float ndl = mix(L.y, max(0.0, dot(normalize(vN), L)), 0.7);
        vec3 col = ph * (skyFill() * mix(0.40, 1.0, street.r) + sunFill() * ndl * sunlight(vWorld)) * 1.35;
        // Asphalt between buildings reads dark from the air; this keeps the street grid legible
        col *= mix(1.0, 0.42, smoothstep(0.15, 0.75, street.g) * (1.0 - dusk));
        if (dusk > 0.01) {
          // Street lamps in the mapped city; scattered lights wherever the photo shows pavement beyond it
          float px = max(fwidth(w.x), fwidth(w.y));
          float lum = dot(ph, vec3(0.333)), grey = 1.0 - smoothstep(0.02, 0.09, max(ph.g - ph.b, 0.0));
          vec2 post = (fract(w / 27.0) - 0.5) * 27.0;
          float lamp = 0.34 + mix(exp(-dot(post, post) / 34.0), 0.14, smoothstep(3.0, 12.0, px));
          float mapped = feather(inLayer(w, lCity), 0.05);
          float town = smoothstep(0.08, 0.26, lum) * grey * (1.0 - mapped);
          float dots = mix(step(0.93, hash21(floor(w / 70.0))) * 2.4, 0.17, smoothstep(20.0, 60.0, px));
          col += vec3(1.0, 0.66, 0.32) * (street.g * street.g * lamp * 0.62 + town * dots * 0.42) * dusk;
        }
        col = mix(water(), col, land);
        gl_FragColor = vec4(air(col, vWorld), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  // Under the museum the same ground lies flat, below its lowest open floor
  const under = mat.clone();
  under.uniforms = mat.uniforms;
  under.defines = { ...mat.defines, UNDER: 1 };
  const flats = site.map((q) => {
    const plane = new T.PlaneGeometry(q.y - q.x + 6, q.w - q.z + 6).rotateX(-Math.PI / 2)
      .translate((q.x + q.y) / 2, WATER_Y + 1.2, (q.z + q.w) / 2);
    return new T.Mesh(plane, under);
  });
  return [mesh, ...flats];
}

// Decks follow the mapped alignment; towers sit a true main span apart, centred on the water.
function buildBridges(meta) {
  const g = new T.Group();
  const steel = standard(0x5b646a, { metalness: 0.35, roughness: 0.62 }), blue = standard(0x73808a, { metalness: 0.3, roughness: 0.62 });
  const stone = standard(0x94806a, { roughness: 0.9 }), deckMat = standard(0x6f6e6a, { roughness: 0.85 });
  const box = (p, w, h, d, x, y, z, mat, tilt = 0) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); b.rotation.z = tilt; p.add(b); };
  for (const br of meta.bridges) {
    const dx = br.x2 - br.x1, dz = br.z2 - br.z1, len = Math.hypot(dx, dz);
    const b = new T.Group();
    b.position.set(br.x1 + dx * br.mid, 0, br.z1 + dz * br.mid);
    b.position.y = groundY(b.position.x, b.position.z, 0);
    b.rotation.y = -Math.atan2(dz, dx);
    const mat = br.kind === "stone" ? stone : br.name.startsWith("Manhattan") ? blue : steel;
    const west = -len * br.mid, east = len * (1 - br.mid);
    const towers = br.kind === "cantilever" ? [-426, -66, 126, 426] : [-br.span / 2, br.span / 2];
    const first = towers[0], last = towers[towers.length - 1];
    const deckY = (x) => br.deck_h * T.MathUtils.clamp(x < first ? (x - west) / (first - west) : x > last ? (east - x) / (east - last) : 1, 0.12, 1);
    for (let i = 0, n = 40; i < n; i++) {
      const xa = west + (len * i) / n, xb = west + (len * (i + 1)) / n, ya = deckY(xa), yb = deckY(xb);
      box(b, Math.hypot(xb - xa, yb - ya) + 1, 4, 26, (xa + xb) / 2, (ya + yb) / 2, 0, deckMat, Math.atan2(yb - ya, xb - xa));
    }
    for (const x of towers) {
      if (br.kind === "stone") box(b, 14, br.tower_h, 38, x, br.tower_h / 2, 0, mat);
      else {
        for (const s of [-1, 1]) box(b, 9, br.tower_h, 6, x, br.tower_h / 2, s * 14, mat);
        for (const y of [0.62, 0.97]) box(b, 7, 7, 30, x, br.tower_h * y, 0, mat);
      }
    }
    // Cable or top-chord height along the bridge
    const reach = br.kind === "cantilever" ? 140 : Math.min(br.span * 0.62, first - west);
    const chord = (x) => {
      const near = Math.min(...towers.map((t) => Math.abs(t - x)));
      if (x < first || x > last) return T.MathUtils.lerp(br.tower_h, deckY(x) + 3, Math.min(1, near / reach) ** 0.85);
      if (br.kind === "cantilever") return br.deck_h + 17 + (br.tower_h - br.deck_h - 17) * Math.exp(-near / 55);
      return br.deck_h + 5 + (br.tower_h - br.deck_h - 5) * (x / (br.span / 2)) ** 2;
    };
    const hang = [];
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const x = T.MathUtils.lerp(first - reach, last + reach, i / 72), y = chord(x);
        pts.push(new T.Vector3(x, y, s * 14));
        hang.push(x, y, s * 14, x, deckY(x), s * 14);
      }
      b.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 110, br.kind === "cantilever" ? 2.2 : 0.9, 5), mat));
    }
    const lines = new T.BufferGeometry();
    lines.setAttribute("position", new T.Float32BufferAttribute(hang, 3));
    b.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0x5b646a, transparent: true, opacity: 0.6 })));
    g.add(b);
  }
  return g;
}

// The sun is fixed by day, so the city's shadows are drawn once at load and reused.
async function bakeShadows(renderer, group, wood, rest) {
  const size = Math.min(profile.mobile ? 2048 : 4096, renderer.capabilities.maxTextureSize);
  const stage = new T.Scene(), parent = group.parent;
  stage.overrideMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide });
  stage.add(group);
  const grove = new T.Scene();
  grove.add(wood.group);
  wood.wear(true);
  // Drawn a few blocks at a time between the museum's own frames
  const batches = [];
  for (const [scene, blocks] of [[stage, group.children.flatMap((g) => g.children)], [grove, wood.group.children]]) {
    const n = scene === stage ? 12 : 16;
    for (let i = 0; i < blocks.length; i += n) batches.push([scene, blocks, i, i + n]);
  }
  for (const [map, matrix, cx, cz, r] of [["shNear", "mNear", -1750, 250, 2400], ["shWide", "mWide", -1900, 2300, 7500]]) {
    const cam = new T.OrthographicCamera(-r, r, r, -r, 100, 20100);
    cam.position.set(cx, 0, cz).addScaledVector(SUN_DAY, 10000);
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld();
    const rt = new T.WebGLRenderTarget(size, size, { format: T.RedFormat, depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType) });
    for (const batch of batches) {
      const [scene, blocks, from, to] = batch;
      const autoClear = renderer.autoClear, autoShadow = renderer.shadowMap.enabled;
      renderer.autoClear = renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(rt);
      if (batch === batches[0]) renderer.clear();
      blocks.forEach((o, i) => { o.visible = i >= from && i < to; });
      renderer.render(scene, cam);
      blocks.forEach((o) => { o.visible = true; });
      renderer.setRenderTarget(null);
      renderer.shadowMap.enabled = autoShadow;
      renderer.autoClear = autoClear;
      if (rest.due()) await rest();
    }
    U[map].value = rt.depthTexture;
    U[matrix].value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  wood.wear(false);
  parent.add(group, wood.group);
  U.shTexel.value = 1 / size;
  U.shReady.value = 1;
}

// Two East River ferries
function buildTransit(scene, route) {
  const g = new T.Group();
  // Same boat as the museum's river (ferry() in architecture/river.js): 25 m long, bow along +z here
  const parts = [
    [0, 0.58, 24, 1.3, 8, 0x143852], [0, 1.32, 25, 0.35, 8.1, 0x42bed0], [0, 2.38, 21, 1.85, 7, 0xffffff],
    [0, 2.55, 21.1, 1.12, 7.08, 0x183446], [0, 3.55, 22, 0.5, 7.7, 0xffffff], [0, 4.35, 9, 1.25, 5.8, 0x224260],
    [0, 5.06, 10, 0.21, 6, 0xffffff], [0, 5.97, 0.12, 1.8, 0.12, 0x333333],
  ];
  for (let x = -9; x <= 9; x += 1.5) parts.push([x, 2.55, 0.11, 1.2, 7.15, 0xffffff]);
  const hullGeo = new T.BoxGeometry(), hullMat = standard(0xffffff, { roughness: 0.5 });
  const makeFerry = () => {
    const f = new T.Group(), boat = new T.InstancedMesh(hullGeo, hullMat, parts.length), o = new T.Object3D();
    parts.forEach(([x, y, w, h, d, color], i) => {
      o.position.set(x, y, 0); o.scale.set(w, h, d); o.updateMatrix();
      boat.setMatrixAt(i, o.matrix); boat.setColorAt(i, new T.Color(color));
    });
    boat.rotation.y = -Math.PI / 2;
    f.add(boat); g.add(f);
    return f;
  };
  const curve = new T.CatmullRomCurve3(route.map(([x, z]) => new T.Vector3(x, WATER_Y, z)));
  const ferries = [makeFerry(), makeFerry()], at = new T.Vector3(), dir = new T.Vector3();
  scene.add(g);
  return (t) => {
    ferries.forEach((f, i) => {
      const s = (t * 0.0033 + i * 0.45) % 1, q = i ? 1 - s : s;
      curve.getPointAt(q, at); curve.getTangentAt(q, dir).multiplyScalar(i ? -1 : 1);
      f.position.set(at.x + (i ? 45 : -45), at.y, at.z);
      f.rotation.y = Math.atan2(dir.x, dir.z);
    });
  };
}

// One dropped connection should not cost the visitor the whole page.
export async function retry(load, tries = 4) {
  for (let i = 1; ; i++) {
    try { return await load(); } catch (err) {
      if (i === tries) throw err;
      await new Promise((r) => setTimeout(r, 400 * 2 ** i));
    }
  }
}

// files: the hashed names of the ride page's data, from public/wealth/bars.json
export async function loadCity(renderer, files) {
  const named = (part) => new URL("./wealth/" + files.find((f) => f.includes(part)), document.baseURI);
  const url = {
    meta: named("nyc_meta"), boxes: named("nyc_boxes"), trees: named("nyc_trees"), terrain: named("nyc_terrain"),
    pHero: named("photo_hero"), pMid: named("photo_mid"), pMetro: named("photo_metro"), pFar: named("photo_far"),
    pMask: named("nyc_masks"), pCity: named("nyc_city"),
  };
  // Bitmaps decode off the main thread, so the museum does not stall
  const loader = new T.ImageBitmapLoader();
  loader.setOptions({ premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: "none" });
  const texture = async (name) => {
    const image = await retry(() => loader.loadAsync(url[name].href));
    const t = new T.Texture(profile.mobile ? capImage(image, name === "pMask" ? 2048 : 1536) : image);
    t.needsUpdate = true;
    t.colorSpace = name === "pMask" || name === "pCity" ? T.NoColorSpace : T.SRGBColorSpace;
    t.flipY = false;
    t.anisotropy = Math.min(profile.maxAnisotropy, 8, renderer.capabilities.getMaxAnisotropy());
    U[name].value = t;
  };
  // The shared build carries these as base64 JSON (build.config.js), since some hosts withhold .bin files.
  const buffer = (u) => retry(async () => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${r.status} ${u.pathname}`);
    if (!u.pathname.endsWith(".json")) return r.arrayBuffer();
    const text = atob((await r.json())[0]), bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return bytes.buffer;
  });
  const [meta, boxes, trees, terrain] = await Promise.all([
    retry(() => fetch(url.meta).then((r) => { if (!r.ok) throw new Error(`${r.status} city data`); return r.json(); })), buffer(url.boxes), buffer(url.trees), buffer(url.terrain),
    ...["pHero", "pMid", "pMetro", "pFar", "pMask", "pCity"].map(texture),
  ]);
  for (const [k, v] of Object.entries({ lHero: "hero", lMid: "mid", lMetro: "metro", lFar: "far", lCity: "city" })) U[k].value.fromArray(meta.layers[v]);
  return { meta, boxes: new Int16Array(boxes), trees: new Int16Array(trees), heights: new Int16Array(terrain) };
}

// One step per frame, so the museum keeps moving while the city goes up behind it
export async function buildCity(renderer, scene, { meta, boxes, trees, heights }, site, rest) {
  const clear = (x, z) => site.some((q) => x > q.x - 4 && x < q.y + 4 && z > q.z - 4 && z < q.w + 4);
  const parts = new T.Group();
  scene.add(parts);
  parts.add(...buildGround(meta, heights, site));
  await rest();
  const casters = new T.Group();
  const { cityGroup, beacons, count } = await buildBuildings(meta, boxes, clear, rest);
  await rest();
  casters.add(cityGroup, buildBridges(meta));
  parts.add(casters);
  await rest();
  const wood = await buildTrees(trees, clear, rest);
  await rest();
  await bakeShadows(renderer, casters, wood, rest);
  await rest();
  const moveTransit = buildTransit(parts, meta.ferry);
  const dispose = () => {
    for (const key of ["shNear", "shWide"]) { U[key].value.dispose(); U[key].value = flat; }
    for (const key of ["pHero", "pMid", "pMetro", "pFar", "pMask", "pCity"]) { U[key].value.dispose(); U[key].value = flat; }
    U.shReady.value = 0;
  };
  const maps = ["pHero", "pMid", "pMetro", "pFar", "pMask", "pCity"].map((key) => U[key].value);
  return { beacons, dispose, maps, boxCount: count, treeCount: wood.count, update: (t) => { U.time.value = t; moveTransit(t); } };
}
