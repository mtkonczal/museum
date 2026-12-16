import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { surfaces, mats as m, standard } from "./materials";
import {
  buildYieldCurve,
  buildPhillipsCurve,
  buildBeveridgeWage,
  buildPhillipsSkyline,
  buildPhillipsGlassStack,
  buildInflationDist,
  buildLexisSurface,
} from "./architecture/sculptures/three-d";
import {
  buildGlassSlices,
  buildEraColumns,
  buildFloorFlows,
  buildGdpBalance,
} from "./architecture/sculptures/spatial";

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((s) => s.replace(/^"|"$/g, "").trim());
  return lines.slice(1).map((line) => {
    // Handle simple quoted fields
    const cols = [];
    let cur = "", inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { cols.push(cur); cur = ""; }
      else cur += ch;
    }
    cols.push(cur);
    const obj = {};
    headers.forEach((h, i) => {
      const v = (cols[i] ?? "").replace(/^"|"$/g, "").trim();
      const num = Number(v);
      obj[h] = v !== "" && !Number.isNaN(num) && h !== "date" && h !== "name" && h !== "from" && h !== "to" ? num : v;
    });
    return obj;
  });
}

async function fetchCsvFromManifest(manifestPath, mountId) {
  const cat = await fetch(manifestPath).then((r) => r.json());
  const url = cat.mounts[mountId].csvUrl;
  const text = await fetch(url).then((r) => r.text());
  return parseCsv(text);
}

async function init() {
  const stage = document.getElementById("stage");
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.background = new T.Color(0xf2ece1);

  const pm = new T.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pm.fromScene(env).texture;
  scene.environmentIntensity = 0.55;
  env.dispose();
  pm.dispose();

  const camera = new T.PerspectiveCamera(50, innerWidth / innerHeight, 0.08, 120);
  camera.position.set(0, 5.4, 17.8);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.target.set(0, 1.0, 0.2);

  // Museum daylighting
  const hemi = new T.HemisphereLight(0xfff9ee, 0xd8cbb6, 0.72);
  scene.add(hemi);

  const sun = new T.DirectionalLight(0xfff1da, 2.2);
  sun.position.set(11, 17, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 24, bottom: -24, near: 2, far: 55 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Load real museum PBR textures + datasets in parallel
  const [, studioData, bevData, pce3, study3, gdp2, eci5] = await Promise.all([
    surfaces(),
    fetch("./exhibits/studio-data.json").then((r) => r.json()),
    fetch("./exhibits/beveridge-wall.json").then((r) => r.json()),
    fetchCsvFromManifest("./exhibits/pce.json", "pce-3"),
    fetchCsvFromManifest("./exhibits/study.json", "study-3"),
    fetchCsvFromManifest("./exhibits/gdp.json", "gdp-2"),
    fetchCsvFromManifest("./exhibits/eci.json", "eci-5"),
  ]);

  // Build sunlit travertine & concrete Sculpture Studio shell (28m x 22m x 7.4m)
  const W = 28, D = 22, H = 7.4;
  const floor = new T.Mesh(new T.PlaneGeometry(W, D), m.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Open-air stone terrace behind the gallery (-Z) for the monumental outdoor Yield Curve sculpture
  const terrace = new T.Mesh(new T.PlaneGeometry(34, 16), standard(0xd8d2c7, { roughness: 0.9 }));
  terrace.rotation.x = -Math.PI / 2;
  terrace.position.set(0, -0.02, -D / 2 - 8);
  terrace.receiveShadow = true;
  scene.add(terrace);

  const wallMat = standard(0xeae3d7, { roughness: 0.88 });
  // Back wall with a wide open portal looking out onto the outdoor sculpture terrace
  for (const s of [-1, 1]) {
    const backWing = new T.Mesh(new T.BoxGeometry(9.5, H, 0.3), wallMat);
    backWing.position.set(s * 9.25, H / 2, -D / 2);
    backWing.receiveShadow = true;
    scene.add(backWing);
  }
  const lintel = new T.Mesh(new T.BoxGeometry(9.2, 2.2, 0.3), wallMat);
  lintel.position.set(0, H - 1.1, -D / 2);
  scene.add(lintel);

  for (const s of [-1, 1]) {
    const sideWall = new T.Mesh(new T.BoxGeometry(0.3, H, D), wallMat);
    sideWall.position.set(s * (W / 2), H / 2, 0);
    sideWall.receiveShadow = true;
    scene.add(sideWall);
  }

  // Coffered concrete skylight beams overhead
  for (let x = -12; x <= 12; x += 4) {
    const beam = new T.Mesh(new T.BoxGeometry(0.32, 0.52, D), m.cement);
    beam.position.set(x, H, 0);
    scene.add(beam);
  }
  for (let z = -8; z <= 8; z += 4) {
    const beam = new T.Mesh(new T.BoxGeometry(W, 0.52, 0.32), m.cement);
    beam.position.set(0, H, z);
    scene.add(beam);
  }

  // Place all prototypes cleanly across the indoor gallery + outdoor terrace
  const exhibits = [
    {
      id: "overview",
      label: "Overview",
      title: "Sculpture Studio — All Prototypes",
      desc: "Through the rear portal: the monumental 8m outdoor hard-metal Treasury Yield Curve. Inside: three Phillips Curve studies (Wireframe, Skyline, 4-Pane Glass), upgraded Beveridge–Wage Skyline, Era Columns, and spatial formats.",
      source: "Drag to orbit, scroll to zoom, or click any exhibit below to inspect it up close.",
      cam: [0, 5.4, 17.8],
      target: [0, 1.0, 0.2],
    },
    {
      id: "yield-curve",
      label: "1. Outdoor Yield Curve",
      title: "US Treasury Yield Curve — Monumental Outdoor Steel (1962–2026)",
      desc: "8.0m × 2.8m hard-metal outdoor sculpture on the open terrace (1.75m visitor shown at left for scale). Heavy gunmetal & brushed steel for normal curves; burnished Corten rust-amber steel whenever inverted (3M > 10Y).",
      source: studioData.yieldCurve.source,
      pos: [0, 0, -17.8],
      cam: [2.8, 2.9, -11.6],
      target: [-0.2, 1.3, -17.8],
      mesh: buildYieldCurve(studioData.yieldCurve, renderer),
    },
    {
      id: "phillips",
      label: "2a. Phillips Wireframe",
      title: "3D Phillips Curve — Wireframe Ribbon (1978–2026)",
      desc: "X = UNRATE, Y = Core CPI YoY, Z = MICH 1-yr Expectations. Bronze (1978–89), Brass (1990–2019), Teal (2020–26).",
      source: studioData.phillips.source,
      pos: [-9.2, 0, -5.2],
      cam: [-6.8, 2.15, -0.8],
      target: [-9.2, 1.15, -5.2],
      mesh: buildPhillipsCurve(studioData.phillips, renderer),
    },
    {
      id: "phillips-skyline",
      label: "2b. Phillips Skyline",
      title: "Phillips Curve — Basalt Floor & Skyline Columns (UNRATE × MICH)",
      desc: "Same upgraded Beveridge-style format: charcoal-basalt floor = Unemployment (X) × MICH Expectations (Z), vertical machined columns + brass trajectory ribbon = Core CPI YoY.",
      source: studioData.phillips.source,
      pos: [-3.2, 0, -5.2],
      cam: [-0.8, 2.25, -1.2],
      target: [-3.2, 0.95, -5.2],
      mesh: buildPhillipsSkyline(studioData.phillips, renderer),
    },
    {
      id: "phillips-glass",
      label: "2c. Phillips Glass",
      title: "Phillips Curve — 4-Pane Glass Regime Stack",
      desc: "Iterating on the Glass Slices format: stand dead-on to see the tangled 50-year 2D Phillips cloud; orbit 45° sideways to separate the 4 MICH expectation regimes (1978–89, 1990–07, 2008–19, 2020–26) cleanly.",
      source: studioData.phillips.source,
      pos: [2.8, 0, -5.2],
      cam: [4.8, 1.65, -1.2],
      target: [2.8, 1.15, -5.2],
      mesh: buildPhillipsGlassStack(studioData.phillips, renderer),
    },
    {
      id: "beveridge",
      label: "3. Beveridge Skyline",
      title: "3D Beveridge–Wage Skyline (2002–2026)",
      desc: "Upgraded from thin pins to quarterly machined square columns linked by a brushed-brass top trajectory ribbon. Teal columns (2021–26) spire in the tight top-left corner.",
      source: "Real museum data: JOLTS (beveridge-wall.json) × ECI private wages YoY (eci-5)",
      pos: [8.8, 0, -5.2],
      cam: [11.1, 2.3, -1.4],
      target: [8.8, 0.95, -5.2],
      mesh: buildBeveridgeWage(bevData, eci5, renderer),
    },
    {
      id: "inflation-dist",
      label: "4. Inflation Dist.",
      title: "3D Inflation Distribution Surface (Prototype)",
      desc: "64 parallel ceramic slices showing how a tight 2% bell curve (2018–19, ivory) flattened and smeared right in 2021–22 (teal/amber) before narrowing back with a right tail.",
      source: "Illustrative prototype — awaits disaggregated CPI item-level changes & weights.",
      pos: [9.2, 0, 0.8],
      cam: [11.2, 2.1, 4.1],
      target: [9.2, 0.9, 0.8],
      mesh: buildInflationDist(renderer),
    },
    {
      id: "lexis",
      label: "5. Lexis Surface",
      title: "Demographic Participation Lexis Surface (1948–2026)",
      desc: "Left: carved smoked-walnut topography of LFPR across Age (16–19 to 55+) × Year. Right: Women 20+ (teal) rising steadily against Men 20+ (bronze).",
      source: studioData.lexis.source,
      pos: [2.4, 0, 0.8],
      cam: [4.4, 2.2, 4.1],
      target: [2.4, 0.95, 0.8],
      mesh: buildLexisSurface(studioData.lexis, renderer),
    },
    {
      id: "floor-flows",
      label: "6. Floor Flows",
      title: "Floor-Inlaid Gross Labor Force Flows",
      desc: "Flush brass and dark-slate medallion inlaid directly into the travertine floor — zero blocked sightlines, dramatic when viewed from the Employment nave stairs or balconies.",
      source: "Illustrative flow proportions for jobs-5 (Employment nave centerpiece).",
      pos: [-5.5, 0, 0.8],
      cam: [-5.5, 4.4, 5.2],
      target: [-5.5, 0.05, 0.8],
      mesh: buildFloorFlows(renderer),
    },
    {
      id: "glass-slices",
      label: "7. PCE Glass",
      title: "Layered Glass Depth-Slice Sculpture (Core PCE)",
      desc: "Three parallel low-iron glass sheets carrying 1m (front), 3m (middle), and 6m (back) Core PCE annualized inflation. View dead-on to align axes; orbit sideways to separate noise from trend.",
      source: "Real museum data: pce-3 (pce-core-momentum.csv, 2020–2026).",
      pos: [-8.8, 0, 6.6],
      cam: [-7.0, 1.55, 10.4],
      target: [-8.8, 1.05, 6.6],
      mesh: buildGlassSlices(pce3, renderer),
    },
    {
      id: "era-columns",
      label: "8. Era Columns",
      title: "Machined Era Columns (Productivity by Era)",
      desc: "Upgraded with distinct full-shaft architectural materials and large, distance-legible rate & year typography printed directly onto each column face.",
      source: "Real museum data: study-3 (prod-eras.csv, 1948–2026).",
      pos: [-2.6, 0, 6.6],
      cam: [-1.8, 1.85, 11.4],
      target: [-2.6, 1.15, 6.6],
      mesh: buildEraColumns(study3, renderer),
    },
    {
      id: "gdp-balance",
      label: "9. GDP YoY Balance",
      title: "Suspended Four-Material GDP Balance (Year-over-Year)",
      desc: "Suspended from the coffered ceiling on bronze cables: 4-quarter (YoY) contributions to real GDP growth — limestone (C), green marble (I), bronze (G), and charcoal slate (X−M hanging below zero).",
      source: "Real museum data: gdp-2 (4-quarter average of annualized contributions, reconciling to gdp-1 YoY GDP).",
      pos: [4.4, 0, 6.6],
      cam: [5.4, 2.25, 12.6],
      target: [4.4, 1.8, 6.6],
      mesh: buildGdpBalance(gdp2, renderer, H),
    },
  ];

  for (const ex of exhibits) {
    if (ex.mesh && ex.pos) {
      ex.mesh.position.set(...ex.pos);
      scene.add(ex.mesh);
    }
  }

  // Smooth camera transition controller
  let anim = null;
  const titleEl = document.getElementById("title");
  const descEl = document.getElementById("desc");
  const srcEl = document.getElementById("source");
  const dock = document.getElementById("dock");

  function focusExhibit(ex, btn) {
    dock.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    if (btn) btn.classList.add("active");
    titleEl.textContent = ex.title;
    descEl.textContent = ex.desc;
    srcEl.textContent = ex.source;
    anim = {
      t: 0,
      fromCam: camera.position.clone(),
      toCam: new T.Vector3(...ex.cam),
      fromTgt: controls.target.clone(),
      toTgt: new T.Vector3(...ex.target),
    };
  }

  exhibits.forEach((ex, idx) => {
    const btn = document.createElement("button");
    btn.textContent = ex.label;
    if (idx === 0) btn.classList.add("active");
    btn.addEventListener("click", () => focusExhibit(ex, btn));
    dock.appendChild(btn);
  });

  // Allow direct hash jump (e.g. studio.html#yield-curve)
  const initialHash = location.hash.replace(/^#/, "");
  if (initialHash) {
    const idx = exhibits.findIndex((e) => e.id === initialHash);
    if (idx >= 0) focusExhibit(exhibits[idx], dock.children[idx]);
  }

  window.addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  document.getElementById("loading").remove();

  function tick() {
    requestAnimationFrame(tick);
    if (anim) {
      anim.t = Math.min(1, anim.t + 0.055);
      const ease = 1 - Math.pow(1 - anim.t, 3);
      camera.position.lerpVectors(anim.fromCam, anim.toCam, ease);
      controls.target.lerpVectors(anim.fromTgt, anim.toTgt, ease);
      if (anim.t >= 1) anim = null;
    }
    controls.update();
    renderer.render(scene, camera);
  }
  tick();
}

init().catch((err) => {
  console.error(err);
  document.getElementById("loading").textContent = "Error: " + err.message;
});
