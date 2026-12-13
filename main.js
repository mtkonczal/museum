import { exteriorLayer } from "./architecture/river";
import { cloudNoise, skyGLSL } from "./architecture/sky";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { surfaces } from "./materials";
import { manifest } from "./charts";
import { build } from "./architecture/rooms";
import { court } from "./architecture/court";
import { navigate } from "./navigation";
async function open() {
  // Avoid evaluating the area-light integral for unused slots.
  T.ShaderChunk.lights_fragment_begin =
    T.ShaderChunk.lights_fragment_begin.replace(
      "RE_Direct_RectArea( rectAreaLight,",
      "if(any(greaterThan(rectAreaLight.color,vec3(0.)))) RE_Direct_RectArea( rectAreaLight,",
    );
  const renderer = new T.WebGLRenderer({ antialias: true });
  document.querySelector("#stage").append(renderer.domElement);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.PerspectiveCamera(64, 1, 0.055, 160);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(innerWidth, innerHeight);
  }
  resize();
  window.addEventListener("resize", resize);
  const scene = new T.Scene(),
    pm = new T.PMREMGenerator(renderer),
    env = new RoomEnvironment();
  scene.environment = pm.fromScene(env).texture;
  scene.environmentIntensity = 0.4;
  env.dispose();
  pm.dispose();
  // Both water surfaces reflect the same sky.
  const sky = new T.Mesh(
    new T.SphereGeometry(78, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { cloudNoise },
      vertexShader: `varying vec3 direction;
    void main(){
      direction=position;
      vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=p.xyww;
    }`,
      fragmentShader: `${skyGLSL}
    varying vec3 direction;
    void main(){
      vec3 color=lakeSky(normalize(direction));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  sky.layers.enable(exteriorLayer);
  sky.userData.previewOnly = true;
  sky.frustumCulled = false;
  sky.raycast = () => {};
  sky.renderOrder = 100;
  scene.add(sky);
  scene.fog = new T.FogExp2(0xf7f2df, 0.008);
  RectAreaLightUniformsLib.init();
  const sun = new T.DirectionalLight(0xffebce, 3.15);
  sun.castShadow = true;
  // One shadow projection covers the court and all galleries. Moving the
  // sun with the visitor used to relight distant rooms at every doorway.
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, {
    left: -60,
    right: 60,
    top: 47,
    bottom: -47,
    near: 0.1,
    far: 180,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.028;
  sun.shadow.bias = -0.00015;
  sun.target.position.set(-12, 0, -2);
  sun.position.set(26, 52, -80).add(sun.target.position);
  const skyLight = new T.HemisphereLight(0xfffafa, 0xd7b693, 0.34);
  scene.add(sun, sun.target, skyLight);
  const [layout] = await Promise.all([manifest(), surfaces()]);
  const rooms = layout.rooms;
  for (const r of rooms) {
    r.group = new T.Group();
    scene.add(r.group);
    r.group.position.set(r.x, 0, r.z);
    r.group.rotation.y = (r.turn * Math.PI) / 2;
    r.group.updateMatrixWorld();
    r.blocks = [];
    r.lights = [];
  }
  const water = court(layout, scene, renderer);
  const initial =
    rooms.find((r) => r.id === location.hash.slice(1)) ??
    rooms.find((r) => r.id === "entry");
  await build(initial, renderer, layout);
  // Three keys shader programs on light counts. Pad to the largest room
  // (six reading lamps and three terrace lights), even in the courtyard.
  const spare = Array.from(
    { length: 9 },
    () => new T.RectAreaLight(0xffffff, 0),
  );
  for (const light of spare) light.userData.previewOnly = true;
  scene.add(...spare);
  const step = navigate(layout, camera, renderer, scene, initial);
  let last = performance.now();
  function draw(now) {
    const r = step(Math.min(0.06, (now - last) / 1000));
    const depth = r ? r.local(camera.position.x, camera.position.z)[1] : 0;
    const river =
      (r?.id === "study" && (depth > 13 || camera.position.x >= r.x + 8)) ||
      (r?.id === "eci" && depth > 10);
    const far = river ? 5200 : 160;
    if (camera.far !== far) {
      camera.far = far;
      camera.updateProjectionMatrix();
      for (const layer of [exteriorLayer, exteriorLayer + 1]) {
        if (river) camera.layers.enable(layer);
        else camera.layers.disable(layer);
      }
    }
    const targetFov = document.body.classList.contains("viewing")
      ? camera.userData.viewFov
      : 64;
    if (Math.abs(targetFov - camera.fov) > 0.01) {
      camera.fov +=
        (targetFov - camera.fov) *
        (last === now ? 1 : 1 - Math.exp((-8 * (now - last)) / 1000));
      camera.updateProjectionMatrix();
    }
    last = now;
    // The doorway itself always has the court's lighting. Ease in the
    // room-specific fill and floor sheen over the first few metres.
    const interior = T.MathUtils.smoothstep(depth, 0, 4);
    let active = 0;
    for (const room of rooms) {
      const weight = room === r ? interior : 0;
      for (const light of room.lights) {
        light.userData.fullIntensity ??= light.intensity;
        light.visible = weight > 0;
        if (light.visible) active++;
        light.intensity = light.userData.fullIntensity * weight;
      }
      if (room.mirror) {
        room.mirror.material.uniforms.interior.value = weight;
        if (weight > 0 && !(room.id === "study" && depth > 21))
          camera.layers.enable(room.mirrorLayer);
        else camera.layers.disable(room.mirrorLayer);
      }
    }
    spare.forEach((light, i) => (light.visible = i >= active));
    if (r?.pit) camera.layers.enable(1);
    else if (!r?.hall) camera.layers.disable(1);
    const hall = r?.hall ? T.MathUtils.smoothstep(depth, 0, 10) : 0;
    renderer.toneMappingExposure = 0.95 - 0.17 * hall;
    skyLight.intensity = 0.34 - 0.12 * hall;
    r?.animate?.(now / 1000, camera);
    if (r?.id === "eci")
      rooms.find((room) => room.id === "study").animate?.(now / 1000);
    water.value = now * 0.00015;
    renderer.render(scene, r?.tableCamera ?? camera);
    requestAnimationFrame(draw);
  }
  draw(last);
  document.querySelector("#loading").remove();
  await Promise.all(
    rooms
      .filter((r) => r !== initial)
      .map(async (r) => {
        await build(r, renderer, layout);
        renderer.shadowMap.needsUpdate = true;
      }),
  );

  if (import.meta.env.DEV && location.search.includes("captureShell")) {
    const { snapshot } = await import("./scripts/snapshot.js");
    window.captureShell = (id) => snapshot(scene, rooms, id);
  }
  if (import.meta.env.DEV) {
    const edition = new URLSearchParams(location.search).get("edition");
    if (edition) {
      const { preview } = await import("./architecture/edition.js");
      await preview(scene, rooms, renderer, edition, layout.court);
    }
  }
  document.body.dataset.ready = "true";
  // Upload offscreen maps incrementally while the visitor explores.
  const maps = new Set();
  scene.traverse((o) => {
    if (!o.material) return;
    for (const t of Object.values(o.material))
      if (t?.isTexture && !t.isRenderTargetTexture && t.image) maps.add(t);
  });
  await renderer.compileAsync(scene, camera);
  for (const t of maps) {
    if (renderer.properties.get(t).__version === t.version) continue;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    renderer.initTexture(t);
  }
  document.body.dataset.warm = "true";
}
open().catch((e) => {
  document.querySelector("#loading")?.remove();
  console.error(e);
  document.body.append("Unable to open the museum. " + e.message);
});
