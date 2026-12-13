import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { surfaces } from "./materials";
import { manifest } from "./charts";
import { build } from "./architecture/rooms";
import { court } from "./architecture/court";
import { navigate } from "./navigation";
async function open() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  document.querySelector("#stage").append(renderer.domElement);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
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
  scene.background = new T.Color(0xeaf4fc);
  scene.fog = new T.FogExp2(0xf7f2df, 0.008);
  RectAreaLightUniformsLib.init();
  const sun = new T.DirectionalLight(0xffebce, 3.15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -26,
    right: 26,
    top: 26,
    bottom: -26,
    near: 0.1,
    far: 105,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.028;
  sun.shadow.bias = -0.00015;
  sun.position.set(13, 26, -40);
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
  await build(rooms[0], renderer, layout.opening);
  const step = navigate(layout, camera, renderer, scene);
  let last = performance.now(),
    active;
  function draw(now) {
    const r = step(Math.min(0.06, (now - last) / 1000));
    const targetFov =
      (r?.pit || r?.hall) && !document.body.classList.contains("viewing")
        ? 76
        : 64;
    if (Math.abs(targetFov - camera.fov) > 0.01) {
      camera.fov +=
        (targetFov - camera.fov) *
        (last === now ? 1 : 1 - Math.exp((-8 * (now - last)) / 1000));
      camera.updateProjectionMatrix();
    }
    last = now;
    if (active !== r) {
      active = r;
      if (r?.id === "gdp") camera.layers.enable(2);
      else camera.layers.disable(2);
      if (r?.pit || r?.hall) camera.layers.enable(1);
      else camera.layers.disable(1);
      for (const other of rooms)
        other.lights.forEach((l) => (l.visible = other === r));
      sun.target.position.copy(r?.group.position ?? new T.Vector3());
      if (r?.hall) sun.target.position.z += r.hall.center;
      sun.intensity = r?.hall ? 3.5 : 3.15;
      renderer.toneMappingExposure = r?.hall ? 0.78 : 0.95;
      skyLight.intensity = r?.hall ? 0.22 : 0.34;
      const daylight = {
        jobs: [-38, 23, -8],
        gdp: [-20.58, 42, -13.44],
        cpi: [21, 42, -10],
      };
      sun.position
        .copy(sun.target.position)
        .add(new T.Vector3(...(daylight[r?.id] ?? [13, 26, -40])));
      renderer.shadowMap.needsUpdate = true;
    }
    if (import.meta.env.DEV && document.body.dataset.rendered) {
      for (const other of rooms)
        if (other.mirrorLayer) {
          if (other === r) camera.layers.enable(other.mirrorLayer);
          else camera.layers.disable(other.mirrorLayer);
        }
    }
    r?.animate?.(now / 1000, camera);
    water.value = now * 0.00015;
    renderer.render(scene, r?.tableCamera ?? camera);
    requestAnimationFrame(draw);
  }
  draw(last);
  document.querySelector("#loading").remove();
  await Promise.all(
    rooms.slice(1).map(async (r) => {
      await build(r, renderer, layout.opening);
      r.lights.forEach((l) => (l.visible = r === active));
      renderer.shadowMap.needsUpdate = true;
    }),
  );
  renderer.shadowMap.autoUpdate = false;
  if (import.meta.env.DEV && location.search.includes("captureShell")) {
    const { snapshot } = await import("./scripts/snapshot.js");
    window.captureShell = (id) => snapshot(scene, rooms, id);
  }
  if (import.meta.env.DEV) {
    const edition = new URLSearchParams(location.search).get("edition");
    if (edition) {
      const { preview } = await import("./architecture/edition.js");
      await preview(scene, rooms, renderer, edition);
    }
  }
  document.body.dataset.ready = "true";
}
open().catch((e) => {
  document.querySelector("#loading")?.remove();
  console.error(e);
  document.body.append("Unable to open the museum. " + e.message);
});
