import { profile } from "./profile";
import { approach, retreat } from "./detail";
import { eveningMaps } from "./architecture/atrium";
import { exteriorLayer } from "./architecture/river";
import {
  WINTER,
  createSnow,
  createCourtHolidayLights,
  createCourtChristmasTree,
} from "./architecture/winter";
import { cloudNoise, dusk, skyGLSL, skyMap, skyReady, loadSky } from "./architecture/sky";
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { surfaces, mats } from "./materials";
import { manifest } from "./charts";
import { build } from "./architecture/rooms";
import { chosenEdition, installShell, installed } from "./architecture/edition";
import { court } from "./architecture/court";
import { navigate } from "./navigation";
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
// Progress weights are milestones, not predicted download times.
function progress(value, phase) {
  document.querySelector("#loading progress").value = value;
  document.querySelector("#percent").textContent = value + "%";
  document.querySelector("#phase").textContent = phase;
}
async function open() {
  document.body.dataset.quality = profile.mobile ? "mobile" : "desktop";
  document.getElementById("stage").inert = true;
  await frame();
  progress(4, "Preparing light");
  // Avoid evaluating the area-light integral for unused slots.
  T.ShaderChunk.lights_fragment_begin =
    T.ShaderChunk.lights_fragment_begin.replace(
      "RE_Direct_RectArea( rectAreaLight,",
      "if(any(greaterThan(rectAreaLight.color,vec3(0.)))) RE_Direct_RectArea( rectAreaLight,",
    );
  const renderer = new T.WebGLRenderer({ antialias: profile.antialias });
  document.querySelector("#stage").append(renderer.domElement);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.PerspectiveCamera(64, 1, 0.055, 8000);
  camera.layers.enable(exteriorLayer);
  function baseFov() {
    if (camera.aspect >= 1) return 64;
    return Math.min(
      92,
      Math.max(
        64,
        (360 / Math.PI) *
          Math.atan(Math.tan((31 * Math.PI) / 180) / camera.aspect),
      ),
    );
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    if (!document.body.classList.contains("viewing")) {
      camera.fov = baseFov();
    }
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        profile.maxPixelRatio,
        Math.sqrt(profile.maxPixels / (innerWidth * innerHeight)),
      ),
    );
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
      uniforms: { cloudNoise, dusk, skyMap, skyReady },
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
  scene.fog = new T.FogExp2(WINTER ? 0xdce4ec : 0xf7f2df, 0.008);
  RectAreaLightUniformsLib.init();
  const sun = new T.DirectionalLight(
    WINTER ? 0xedf3fa : 0xffebce,
    WINTER ? 2.15 : 3.15,
  );
  sun.castShadow = true;
  // One shadow projection covers the court and all galleries. Moving the
  // sun with the visitor used to relight distant rooms at every doorway.
  sun.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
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
  const skyLight = new T.HemisphereLight(
    WINTER ? 0xeef4fb : 0xfffafa,
    WINTER ? 0xcad2dc : 0xd7b693,
    WINTER ? 0.56 : 0.34,
  );
  scene.add(sun, sun.target, skyLight);
  progress(12, "Loading materials");
  const [layout] = await Promise.all([manifest(), surfaces(), loadSky()]);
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
  progress(25, "Building Water Court");
  const water = court(layout, scene, renderer);
  const snow = createSnow(scene, dusk, exteriorLayer);
  const courtLights = createCourtHolidayLights(scene, dusk);
  const courtTree = createCourtChristmasTree(scene, dusk);
  const initial =
    rooms.find((r) => r.id === location.hash.slice(1)) ??
    rooms.find(
      (r) =>
        r.id === "study" &&
        new URLSearchParams(location.search).get("at") === "wealth",
    ) ??
    rooms.find((r) => r.id === "entry");
  // Each room takes its baked lighting as soon as it is built, so visitors
  // never see the legacy surfaces switch over.
  const edition = chosenEdition();
  const shell = (room, index) =>
    edition &&
    installShell(room, index, scene, renderer, edition, layout.court);
  const raise = async (r) => {
    // Keep the entry and CPI fallback geometry until the replacement
    // shell loads. Request the legacy lightmap only if installation fails.
    const fallback = edition && ["entry", "cpi"].includes(r.id);
    await build(r, renderer, layout, fallback);
    await shell(r, rooms.indexOf(r));
    if (fallback && !installed.includes(r.id)) {
      const map = await new T.TextureLoader().loadAsync("./" + r.id + ".jpg");
      map.flipY = false;
      map.channel = 1;
      map.colorSpace = T.SRGBColorSpace;
      r.group.traverse((o) => {
        if (!o.userData.shellFinish) return;
        o.material.lightMap = map;
        o.material.needsUpdate = true;
      });
    }
  };
  await Promise.all([
    raise(initial),
    shell({ id: "court", group: scene }, rooms.length),
  ]);
  const nearby = new Set();
  // Direct gallery links open on the finished exhibition.
  await approach(initial);
  nearby.add(initial);
  progress(40, "Preparing galleries");
  let complete = 0;
  const rest = rooms.filter((r) => r !== initial);
  await Promise.all(
    rest.map(async (r) => {
      await raise(r);
      progress(
        40 + Math.round((36 * ++complete) / rest.length),
        "Preparing galleries",
      );
    }),
  );
  renderer.shadowMap.needsUpdate = true;
  document.body.dataset.rendered = installed.join(",");
  progress(78, "Preparing lighting");
  // Three keys shader programs on light counts. Pad to the largest room
  // (the study and terrace lights), even in the courtyard.
  const spare = Array.from(
    { length: 5 },
    () => new T.RectAreaLight(0xffffff, 0),
  );
  for (const light of spare) light.userData.previewOnly = true;
  [
    [0, -11.6, 26, 1.2],
    [0, 11.6, 26, 1.2],
    [-17.6, 0, 1.2, 16],
    [17.6, 0, 1.2, 16],
  ].forEach(([x, z, w, h], i) => {
    const light = spare[i];
    light.position.set(x, 3.85, z);
    light.rotation.x = -Math.PI / 2;
    light.width = w;
    light.height = h;
    light.color.setHex(0xffc98a);
  });
  scene.add(...spare);
  // The ride draws the whole city and its sky in place of the painted-in one
  rooms.find((r) => r.id === "study").scenery.push(sky);
  const step = navigate(layout, camera, renderer, scene, initial);
  const { ride } = step;
  // Development probes for geometry checks; absent from the static build.
  if (import.meta.env.DEV)
    window.__museum = { scene, camera, rooms, T, renderer, ride };
  let evening = new URLSearchParams(location.search).has("dusk");
  const duskButton = document.querySelector("#dusk");
  const label = () =>
    (duskButton.querySelector("span").textContent = evening
      ? "Daylight"
      : "Dusk");
  label();
  let loaded = false;
  async function prepareEvening() {
    duskButton.disabled = true;
    try {
      await eveningMaps();
      duskButton.removeAttribute("title");
      loaded = true;
      document.body.dataset.duskReady = "true";
    } catch (error) {
      evening = false;
      label();
      console.error(error);
      duskButton.title = "Evening lighting unavailable. Click to retry.";
    } finally {
      duskButton.disabled = false;
    }
  }
  if (evening) await prepareEvening();
  dusk.value = Number(evening);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (WINTER) mats.sky.color.setHex(0xeef4fa);
  const skyPanel = mats.sky.color.clone(),
    eveningPanel = new T.Color(0x9399bb);
  const nightLamp = new T.Color(0xffbf86);
  duskButton.onclick = () => {
    if (duskButton.disabled) return;
    evening = !evening;
    if (evening && !loaded) prepareEvening();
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

  const look = new T.Vector3();
  let last = performance.now();
  let rafId = 0,
    contextLost = false;
  function showContextLost() {
    if (document.getElementById("contextLost")) return;
    const box = document.createElement("div");
    box.id = "contextLost";
    box.setAttribute("role", "alertdialog");
    box.innerHTML =
      '<div><small>Working Macro Museum</small><p>Graphics memory was reclaimed by the browser.</p><button type="button">Reload museum</button></div>';
    box.querySelector("button").onclick = () => location.reload();
    document.body.append(box);
  }
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    cancelAnimationFrame(rafId);
    showContextLost();
  });
  renderer.domElement.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    document.getElementById("contextLost")?.remove();
    if (document.body.dataset.ready && !document.hidden) {
      last = performance.now();
      rafId = requestAnimationFrame(draw);
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else if (!contextLost && document.body.dataset.ready) {
      last = performance.now();
      rafId = requestAnimationFrame(draw);
    }
  });
  function draw(now) {
    if (contextLost) return;
    const dt = Math.min(0.06, (now - last) / 1000);
    const r = step(dt);
    if (document.body.dataset.ready) {
      for (const room of rooms) {
        const [u, v] = room.local(camera.position.x, camera.position.z);
        const enterClose =
          room === r || (!r && Math.hypot(u - room.door, v) < 10);
        const stayClose =
          room === r || (!r && Math.hypot(u - room.door, v) < 14);
        if (enterClose && !nearby.has(room)) {
          nearby.add(room);
          approach(room);
        } else if (!stayClose && nearby.has(room)) {
          nearby.delete(room);
          if (profile.evictInactiveRooms) retreat(room);
        }
      }
    }
    const [across, depth] = r
      ? r.local(camera.position.x, camera.position.z)
      : [0, 0];
    // The Midtown skyline stays enabled on exteriorLayer everywhere (8 batched
    // draw calls, early-Z occluded behind room walls) so towers remain visible
    // through gallery glass walls without popping at doorways. Only gate the
    // East River Reflector pass (exteriorLayer + 1) on riverView.
    const riverView =
      (r?.id === "entry" &&
        (depth > 6 || camera.getWorldDirection(look).z > -0.9)) ||
      r?.id === "study" ||
      r?.id === "eci" ||
      (!r &&
        ((camera.position.x > 2 && camera.position.z > -8) ||
          (camera.position.z > 6 && camera.getWorldDirection(look).z > 0)));
    const goal = Number(evening && loaded);
    dusk.value +=
      (goal - dusk.value) *
      (reduced.matches ? 1 : 1 - Math.exp(-(now - last) / 520));
    if (Math.abs(goal - dusk.value) < 0.002) dusk.value = goal;
    const d = dusk.value;
    mats.sky.color.lerpColors(skyPanel, eveningPanel, d);
    if (riverView) camera.layers.enable(exteriorLayer + 1);
    else camera.layers.disable(exteriorLayer + 1);
    const targetFov = document.body.classList.contains("viewing")
      ? camera.userData.viewFov
      : baseFov();
    if (!ride.riding && Math.abs(targetFov - camera.fov) > 0.01) {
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
        light.userData.dayColor ??= light.color.clone();
        light.color.lerpColors(light.userData.dayColor, nightLamp, d * 0.68);
        const factor = light.userData.outdoor ? 1 - 0.86 * d : 1 + 0.2 * d;
        light.intensity =
          light.userData.fullIntensity * weight * share * factor;
      }
      if (room.mirror) {
        room.mirror.material.uniforms.interior.value = weight;
        if (weight > 0 && !(room.id === "study" && depth > 21))
          camera.layers.enable(room.mirrorLayer);
        else camera.layers.disable(room.mirrorLayer);
      }
    }
    // Reuse the padded area lights to wash the four porticos at night.
    spare.forEach((light, i) => {
      light.visible = i >= active;
      light.intensity = !r && i < 4 ? d * 4.8 : 0;
    });
    if (r?.pit) camera.layers.enable(1);
    else if (!r?.hall) camera.layers.disable(1);
    const hall = r?.hall ? T.MathUtils.smoothstep(depth, 0, 10) : 0;
    renderer.toneMappingExposure =
      (0.95 - 0.17 * hall) * (1 - 0.21 * dusk.value);
    skyLight.intensity = ((WINTER ? 0.56 : 0.34) - 0.12 * hall) * (1 - 0.6 * d);
    skyLight.color.lerpColors(daySky, nightSky, d);
    sun.intensity = (WINTER ? 2.15 : 3.15) * (1 - d);
    sun.color.lerpColors(noon, sunset, d);
    scene.environmentIntensity = 0.4 * (1 - 0.75 * d);
    scene.fog.color.lerpColors(dayFog, duskFog, d);
    r?.animate?.(now / 1000, camera);
    if (r?.id === "eci" || (riverView && r?.id !== "study"))
      rooms.find((room) => room.id === "study").animate?.(now / 1000);
    water.value = reduced.matches ? 0 : now * 0.00015;
    const animT = reduced.matches ? 0 : now / 1000;
    const vh = innerHeight * renderer.getPixelRatio();
    snow.update(animT, vh);
    courtLights.update(animT, vh);
    courtTree.update(animT, vh);
    rooms.find((room) => room.id === "gdp")?.holidayLights?.update(animT, vh);
    if (ride.view) {
      // City first, then the museum into the same picture
      ride.view.update(camera, animT, dt);
      renderer.render(ride.view.scene, ride.view.camera);
      renderer.autoClear = false;
      renderer.render(scene, camera);
      renderer.autoClear = true;
    } else renderer.render(scene, camera);
    ride.rendered();
    if (document.body.dataset.ready && !document.hidden && !contextLost)
      rafId = requestAnimationFrame(draw);
  }
  progress(82, "Rendering the entrance");
  draw(last);
  await frame();
  if (import.meta.env.DEV && location.search.includes("captureShell")) {
    const { snapshot } = await import("./scripts/snapshot.js");
    window.captureShell = (id) => snapshot(scene, rooms, id);
  }
  // Warm the already downloaded textures before revealing the scene.
  progress(87, "Finishing surfaces");
  const maps = new Set();
  scene.traverse((o) => {
    if (!o.material) return;
    for (const t of Object.values(o.material))
      if (t?.isTexture && !t.isRenderTargetTexture && t.image) maps.add(t);
  });
  await renderer.compileAsync(scene, camera);
  let count = 0,
    start = performance.now();
  for (const t of maps) {
    count++;
    if (renderer.properties.get(t).__version === t.version) continue;
    renderer.initTexture(t);
    if (performance.now() - start > 10) {
      progress(90 + Math.floor((9 * count) / maps.size), "Finishing surfaces");
      await frame();
      start = performance.now();
    }
  }
  document.body.dataset.warm = "true";
  progress(100, "Welcome");
  await frame();
  await frame();
  document.querySelector("#loading").remove();
  document.getElementById("stage").inert = false;
  document.body.dataset.ready = "true";
  last = performance.now();
  if (!document.hidden && !contextLost) rafId = requestAnimationFrame(draw);
  window.dispatchEvent(new Event("museum-ready"));
}
open().catch((e) => {
  document.querySelector("#loading")?.remove();
  console.error(e);
  document.body.append("Unable to open the museum. " + e.message);
});
