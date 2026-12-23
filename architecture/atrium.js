import { dusk } from "./sky";
import { distantTexture } from "../detail";
import { profile, capImage } from "../profile";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { loader, standard, mats as m } from "../materials.js";

// UV0 is in metres, UV1 indexes the Cycles atlas. The atlas already contains
// direct sunlight and bounced diffuse illumination. Keep real-time specular
// response but don't add a second sky and sun on top of the baked surfaces.
// GDP and the preview shells clone their finishes but can share the nine
// source textures. Keep one set per WebGL renderer.
const finishesByRenderer = new WeakMap();
export function atriumMaterials(renderer) {
  if (!finishesByRenderer.has(renderer))
    finishesByRenderer.set(renderer, loadFinishes(renderer));
  return finishesByRenderer.get(renderer);
}

async function loadFinishes(renderer) {
  const sets = {};
  await Promise.all(
    ["cement", "floor", "oak"].map(async (key) => {
      const [map, normalMap, roughnessMap] = await Promise.all(
        ["color", "normal", "rough"].map(async (channel) => {
          const url = "./atrium/" + key + "-" + channel + ".jpg";
          const tex =
            key === "oak"
              ? await distantTexture(
                  url,
                  ["gdp", "jobs", "eci", "cpi", "study", "jolts"],
                  profile.atriumMaxDim,
                )
              : await loader.loadAsync(url);
          if (key !== "oak" && Number.isFinite(profile.atriumMaxDim) && tex.image) {
            const capped = capImage(tex.image, profile.atriumMaxDim);
            if (capped !== tex.image) {
              tex.image = capped;
              tex.needsUpdate = true;
            }
          }
          tex.wrapS = tex.wrapT = T.RepeatWrapping;
          tex.anisotropy = Math.min(
            8,
            profile.maxAnisotropy,
            renderer.capabilities.getMaxAnisotropy(),
          );
          const scale = key === "oak" ? 3.2 : 4.8;
          tex.repeat.set(1 / scale, 1 / scale);
          tex.flipY = false;
          if (channel === "color") tex.colorSpace = T.SRGBColorSpace;
          return tex;
        }),
      );
      const amp = key === "cement" ? 0.64 : key === "oak" ? 0.4 : 0.63;
      sets[key] = standard(0xffffff, {
        map,
        normalMap,
        roughnessMap,
        roughness: 1,
        normalScale: new T.Vector2(amp, -amp),
        side: T.DoubleSide,
      });
    }),
  );
  return sets;
}
// All finishes in a room use the same UV1 atlas, including split stairs.
export const PHASE2 = "20261223-003500";
export const PHASE2_ROOMS = new Set(["court", "study", "eci", "jolts"]);
const passes = Object.fromEntries(
  ["gdp", "jobs", "cpi", "entry", ...PHASE2_ROOMS].map((id) => [
    id,
    { value: null },
  ]),
);
let loading;
export function eveningMaps() {
  return (loading ??= Promise.all(
    Object.entries(passes).map(async ([id, uniform]) => {
      const url = PHASE2_ROOMS.has(id)
        ? "./shell/" + PHASE2 + "/" + id + "-dusk.jpg"
        : "./dusk/" + id + ".jpg";
      const map = await loader.loadAsync(url);
      map.colorSpace = T.SRGBColorSpace;
      map.flipY = false;
      if (Number.isFinite(profile.maxTextureDim) && map.image) {
        const capped = capImage(map.image, profile.maxTextureDim);
        if (capped !== map.image) {
          map.image = capped;
          map.needsUpdate = true;
        }
      }
      uniform.value = map;
    }),
  ).catch((error) => {
    loading = undefined;
    throw error;
  }));
}
export function litShell(mat, key, retiredWallZ = null, room = "gdp") {
  // Old CPI bakes contain shadows from two removed prints. Restrict
  // compensation to the lower rear wall of the checkpoint edition.
  mat.customProgramCacheKey = () => "shell-" + retiredWallZ + "-" + room;
  mat.lightMapIntensity = key === "oak" ? 10 : 9;
  mat.onBeforeCompile = (shader) => {
    // Both sRGB textures are decoded before blending linear irradiance.
    shader.uniforms.eveningMap = passes[room] ?? { value: mat.lightMap };
    shader.uniforms.museumDusk = dusk;
    shader.fragmentShader =
      "uniform sampler2D eveningMap; uniform float museumDusk;\n" +
      shader.fragmentShader;
    if (retiredWallZ !== null) {
      shader.vertexShader =
        "varying vec3 wallPoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n wallPoint=(modelMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 wallPoint;\n" + shader.fragmentShader;
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      "vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;",
      `vec3 baked = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity * RECIPROCAL_PI * diffuseColor.rgb;
 ${retiredWallZ === null ? "" : `if(abs(wallPoint.z - (${retiredWallZ.toFixed(4)}))<.005 ) baked=mix(max(baked,vec3(1.12,.93,.67)*diffuseColor.rgb),baked,smoothstep(3.35,4.8,wallPoint.y));`}
 if(museumDusk>0.){
   vec3 practical = texture2D(eveningMap,vLightMapUv).rgb * lightMapIntensity * RECIPROCAL_PI;
   baked = mix(baked, (practical + vec3(.055,.06,.09))*diffuseColor.rgb, museumDusk);
 }
 vec3 totalDiffuse = baked * .94 + reflectedLight.indirectDiffuse * .06 + reflectedLight.directDiffuse * .055;
 totalDiffuse *= 1.0 + 0.55*dot(normal - nonPerturbedNormal, normalize(mat3(viewMatrix)*vec3(-0.49,1.,-0.32)));`,
    );
  };
}
// Use a distinct finish on the horizontal and vertical stair faces, retaining
// their own baked shadows. The renderer and raycaster both expect one material
// per object, so split just these indexed triangles off the shell.
export function stairStone(o, r, mat, finish) {
  const g = o.geometry;
  const points = g.getAttribute("position"),
    ids = g.index.array;
  const remaining = [],
    stairs = [];
  for (let j = 0; j < ids.length; j += 3) {
    const tri = [ids[j], ids[j + 1], ids[j + 2]];
    const inFlight = r.flights.some(([x, z, width, run, top, base]) =>
      tri.every(
        (i) =>
          Math.abs(points.getX(i) - x) < width / 2 + 0.001 &&
          points.getZ(i) >= z - 0.001 &&
          points.getZ(i) <= z + run + 0.001 &&
          points.getY(i) >= base - 0.001 &&
          points.getY(i) <= top + 0.001,
      ),
    );
    (inFlight ? stairs : remaining).push(...tri);
  }
  if (!stairs.length) throw Error("GDP stair geometry not found");
  const steps = g.clone();
  steps.setIndex(stairs);
  g.setIndex(remaining);
  const stone = finish.clone();
  stone.color.set(0xd9d3d0);
  stone.lightMap = mat.lightMap;
  stone.roughness = 0.98;
  litShell(stone, "steps");
  const mesh = new T.Mesh(steps, stone);
  mesh.receiveShadow = mesh.castShadow = true;
  o.add(mesh);
}
export function finishes(k, r, materials) {
  const { box, rod, add } = k;
  const steel = standard(0x4b4135, { roughness: 0.27, metalness: 0.78 });
  const stone = standard(0xb3a492, { roughness: 0.71 });
  const trim = standard(0xb8945d, { roughness: 0.34, metalness: 0.7 });
  // Sliding highlights along the polished handrail and rounded newel caps.
  for (const [x, z, w, d, y, base] of r.flights) {
    for (let side of [-1, 1]) {
      const X = x + side * (w / 2 - 0.07);
      rod(steel, [X, y + 0.93, z], [X, base + 0.93, z + d], 0.016);
      for (let j of [0, 1]) {
        const Y = j ? base : y,
          Z = z + j * d;
        add(new T.SphereGeometry(0.058, 18, 10), trim, X, Y + 1, Z);
        rod(trim, [X, Y + 1, Z], [X, Y + 0.74, Z], 0.045);
      }
    }
  }
  // Satin reveals where wood wall panels meet the bronze skirting.
  for (const y of [4.2, 8.4]) {
    box(steel, 0, y + 0.065, 0.05, 18.94, 0.13, 0.08);
    box(steel, -9.44, y + 0.065, 12.5, 0.09, 0.13, 25);
    for (const z of [3.08, 16.47, 19.91, 23.31]) {
      for (const s of [-1, 1]) {
        const ring = add(
          new T.TorusGeometry(0.098, 0.017, 8, 20),
          steel,
          -7.2,
          y + 3.828,
          z + s * 0.92,
        );
        ring.rotation.x = Math.PI / 2;
      }
    }
  }
  // Bronze frame rebates catch highlights at grazing angles.
  for (const chart of r.charts) {
    const panel = chart.obj;
    if (!panel || chart.tilt) continue;
    const { x, y, z } = panel.position,
      width = chart.w,
      height = (width * 720) / 1024;
    for (const sign of [-1, 1]) {
      box(
        trim,
        x,
        y + sign * (height / 2 + 0.015),
        z,
        0.027,
        0.026,
        width + 0.05,
      );
      box(
        trim,
        x,
        y,
        z + sign * (width / 2 + 0.015),
        0.027,
        height + 0.04,
        0.027,
      );
    }
  }
  // Shadow reveals, brass picture lights and fine joints at the base of the bays.
  for (let j = 0; j < 3; j++) {
    const z = 18.2 - j * 4.65;
    box(steel, -4.8, 0.08, z, 0.26, 0.16, 4.42);
    box(m.bronze, -4.69, 3.01, z, 0.075, 0.082, 3.06);
    box(m.glow, -4.68, 2.967, z, 0.047, 0.019, 2.93);
    for (let s of [-1, 1]) {
      box(steel, -4.688, 1.56, z + s * 2.17, 0.045, 2.99, 0.026);
      box(trim, -4.671, 1.56, z + s * 2.17, 0.02, 2.95, 0.012);
    }
  }
  box(steel, 9.452, 0.085, 12.5, 0.085, 0.17, 25);
  box(steel, 0, 0.085, 24.957, 19, 0.17, 0.085);
  // Thin bronze glazing stops sit inside the concrete coffer grid.
  for (let j = 0; j <= 6; j++)
    for (let s of [-1, 1])
      box(steel, -4 + (j * 11) / 6 + s * 0.193, 14.48, 13.5, 0.036, 0.16, 15);
  for (let j = 0; j <= 8; j++)
    for (let s of [-1, 1])
      box(steel, 1.5, 14.48, 6 + (j * 15) / 8 + s * 0.193, 11, 0.16, 0.036);
  // A shallow chamfer catches light around the two oculi.
  for (const [side, radius] of [
    [false, 4.2],
    [true, 4.48],
  ]) {
    const edge = add(
      new T.TorusGeometry(radius, 0.031, 8, 160),
      stone,
      side ? -4.505 : -0.7,
      8.55,
      side ? 14.7 : 5.495,
    );
    if (side) edge.rotation.y = Math.PI / 2;
    edge.receiveShadow = true;
  }
  const base = add(
    new RoundedBoxGeometry(2.13, 0.117, 1.09, 3, 0.024),
    steel,
    0.15,
    0.107,
    15,
  );
  base.receiveShadow = true;
  floorMirror(k, r, materials);
}
export function floorMirror(k, r, materials, layer = 2) {
  if (!profile.floorMirrors) return;
  // Restrict the reflection pass to the active gallery. Other mirrors see
  // only layer zero. Refresh on camera motion, leaving still views inexpensive.
  const mirror = new Reflector(new T.PlaneGeometry(r.w, r.d), {
    textureWidth: 960,
    textureHeight: 600,
    multisample: 0,
    clipBias: 0.001,
  });
  r.mirrorLayer = layer;
  r.mirror = mirror;
  mirror.layers.set(layer);
  mirror.position.set(0, 0.006, r.d / 2);
  mirror.rotation.x = -Math.PI / 2;
  const mat = mirror.material;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.uniforms.interior = { value: 0 };
  mat.uniforms.polish = {
    value: (r.id === "study" || r.id === "cpi"
      ? materials.oak
      : materials.floor
    ).roughnessMap,
  };
  mat.vertexShader =
    "varying vec3 floorPoint;\n" +
    mat.vertexShader.replace(
      "void main() {",
      "void main() { floorPoint=(modelMatrix*vec4(position,1.)).xyz;",
    );
  mat.fragmentShader =
    "varying vec3 floorPoint; uniform sampler2D polish; uniform float interior;\n" +
    mat.fragmentShader
      .replace(
        "vec4 base = texture2DProj( tDiffuse, vUv );",
        `
 vec2 p=vUv.xy/vUv.w;
 float rough=texture2D(polish, floorPoint.xz/4.8).r;
 float fresnel=1.-abs(normalize(cameraPosition-floorPoint).y);
 vec2 radius=vec2(.002,.011)*rough*(1.+fresnel);
 vec3 reflected=vec3(0.);
 for(int i=0;i<12;i++){
   float angle=2.4*float(i);
   vec2 delta=vec2(sin(angle),cos(angle))*sqrt(float(i)/12.);
   reflected+=texture2D(tDiffuse,p+radius*delta).rgb;
 }
 vec4 base=vec4(reflected/12.,1.);
 `,
      )
      .replace(
        "vec4( blendOverlay( base.rgb, color ), 1.0 )",
        "vec4(base.rgb, interior*(.025+.26*pow(fresnel,2.))*(1.-rough))",
      );
  let reflectedDusk = -1,
    reflectedDetail;
  const render = mirror.onBeforeRender,
    pose = new T.Matrix4(),
    projection = new T.Matrix4();
  mirror.onBeforeRender = function (renderer, scene, camera) {
    if (
      reflectedDetail === r.detailed &&
      reflectedDusk === dusk.value &&
      pose.equals(camera.matrixWorld) &&
      projection.equals(camera.projectionMatrix) &&
      document.body.dataset.ready
    )
      return;
    reflectedDetail = r.detailed;
    reflectedDusk = dusk.value;
    pose.copy(camera.matrixWorld);
    projection.copy(camera.projectionMatrix);
    // The blurred, faint reflection does not need the room's area lights,
    // which would otherwise be paid for a second time on every pixel.
    const lit = r.lights.map((light) => light.intensity);
    for (const light of r.lights) light.intensity = 0;
    try {
      render.call(this, renderer, scene, camera);
    } finally {
      r.lights.forEach((light, i) => (light.intensity = lit[i]));
    }
  };
  k.addMesh(mirror);
}
