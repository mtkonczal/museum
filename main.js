import { exteriorLayer } from "./architecture/river";
import { cloudNoise, dusk, skyGLSL } from "./architecture/sky";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { surfaces } from "./materials";
import { manifest } from "./charts";
import { build } from "./architecture/rooms";
import { chosenEdition, installShell, installed } from "./architecture/edition";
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
      uniforms: { cloudNoise, dusk },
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
  // Each room takes its baked lighting as soon as it is built, so visitors
  // never see the legacy surfaces switch over.
  const edition = chosenEdition();
  const shell = (room, index) =>
    edition &&
    installShell(room, index, scene, renderer, edition, layout.court);
  const raise = async (r) => {
    await build(r, renderer, layout);
    await shell(r, rooms.indexOf(r));
  };
  await Promise.all([
    raise(initial),
    shell({ id: "court", group: scene }, rooms.length),
  ]);
  // Three keys shader programs on light counts. Pad to the largest room
  // (the study and terrace lights), even in the courtyard.
  const spare = Array.from(
    { length: 9 },
    () => new T.RectAreaLight(0xffffff, 0),
  );
  for (const light of spare) light.userData.previewOnly = true;
  scene.add(...spare);
  const step = navigate(layout, camera, renderer, scene, initial);
  // Development probes for geometry checks; absent from the static build.
  if (import.meta.env.DEV)
    window.__museum = { scene, camera, rooms, T, renderer };
  // Dusk is a view of the river only: the galleries and court keep their
  // daylight bake, so it eases back to daylight whenever the river is hidden.
  let evening = new URLSearchParams(location.search).has("dusk");
  const duskButton = document.querySelector("#dusk");
  const label = () =>
    (duskButton.querySelector("span").textContent = evening
      ? "Daylight"
      : "Dusk");
  label();
  duskButton.onclick = () => {
    evening = !evening;
    label();
    duskButton.blur();
  };
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.querySelector("dialog[open]")) return;
    if (e.key.toLowerCase() === "n" && !duskButton.hidden) duskButton.onclick();
  });
  const noon = sun.color.clone(),
    sunset = new T.Color(0xff9a5c),
    daySky = skyLight.color.clone(),
    nightSky = new T.Color(0x8796c8),
    dayFog = scene.fog.color.clone(),
    duskFog = new T.Color(0x5a5b78);
  let dimmed = -1,
    shells = 0;
  let last = performance.now();
  function draw(now) {
    const r = step(Math.min(0.06, (now - last) / 1000));
    const [across, depth] = r
      ? r.local(camera.position.x, camera.position.z)
      : [0, 0];
    // Show the East River & Midtown skyline immediately upon entering Prices &
    // Productivity or ECI Library (and from the adjacent Water Court colonnade)
    // so the rear glass portals never pop in mid-room.
    const riverView =
      r?.id === "study" ||
      r?.id === "eci" ||
      (!r && camera.position.x > 2 && camera.position.z > -8);
    const onTerrace =
      (r?.id === "study" && (depth > 13 || camera.position.x >= r.x + 8)) ||
      (r?.id === "eci" && depth > 10);
    duskButton.hidden = !onTerrace;
    const goal = evening && onTerrace ? 1 : 0;
    dusk.value += (goal - dusk.value) * Math.min(1, (now - last) / 700);
    if (Math.abs(goal - dusk.value) < 0.002) dusk.value = goal;
    const far = riverView ? 5200 : 160;
    if (camera.far !== far) {
      camera.far = far;
      camera.updateProjectionMatrix();
      for (const layer of [exteriorLayer, exteriorLayer + 1]) {
        if (riverView) camera.layers.enable(layer);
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
    // Each lit area light costs every pixel on screen. The study's lamps and
    // the terrace lights overlap only near its rear wall, so fade the terrace
    // set in over the back of the room (or the ECI passage) and the lamps
    // out once on the terrace.
    const back = Math.max(
      T.MathUtils.smoothstep(depth, 12, 17),
      T.MathUtils.smoothstep(across, 7, 9),
    );
    const lamps = 1 - T.MathUtils.smoothstep(depth, 20, 24);
    for (const room of rooms) {
      const weight = room === r ? interior : 0;
      for (const light of room.lights) {
        light.userData.fullIntensity ??= light.intensity;
        const share =
          room.id !== "study" ? 1 : light.userData.outdoor ? back : lamps;
        light.visible = weight > 0;
        if (light.visible) active++;
        light.intensity = light.userData.fullIntensity * weight * share;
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
    renderer.toneMappingExposure =
      (0.95 - 0.17 * hall) * (1 - 0.3 * dusk.value);
    const d = dusk.value;
    skyLight.intensity = (0.34 - 0.12 * hall) * (1 - 0.6 * d);
    skyLight.color.lerpColors(daySky, nightSky, d);
    sun.intensity = 3.15 * (1 - 0.82 * d);
    sun.color.lerpColors(noon, sunset, d);
    scene.environmentIntensity = 0.4 * (1 - 0.75 * d);
    // The terrace and study shells carry a daylight bake: dim it with the sky.
    scene.fog.color.lerpColors(dayFog, duskFog, d);
    // Re-dim only when the level changes, and once more when a room's
    // baked shell has just been swapped in.
    if (d !== dimmed || (d > 0 && installed.length !== shells)) {
      dimmed = d;
      shells = installed.length;
      for (const id of ["study", "eci"])
        rooms
          .find((room) => room.id === id)
          ?.group.traverse(({ material }) => {
            if (!material?.lightMap) return;
            material.userData.daylight ??= material.lightMapIntensity;
            material.lightMapIntensity =
              material.userData.daylight * (1 - 0.68 * d);
          });
    }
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
        await raise(r);
        renderer.shadowMap.needsUpdate = true;
      }),
  );
  document.body.dataset.rendered = installed.join(",");

  if (import.meta.env.DEV && location.search.includes("captureShell")) {
    const { snapshot } = await import("./scripts/snapshot.js");
    window.captureShell = (id) => snapshot(scene, rooms, id);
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
