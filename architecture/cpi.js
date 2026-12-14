import { onApproach } from "../detail";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { calendar } from "./cpi-series.js";
import { kit } from "./tools.js";
import { canvas, ink, basic, standard, mats } from "../materials.js";

async function collection(renderer) {
  const names = [
    "long_life_food",
    "alarm_clock_01",
    "vintage_electric_kettle",
    "multi_cleaner_bottle",
    "food_apple_01",
    "russian_food_cans_01",
    "plastic_bottle_gallon",
    "leather_cleaner_can",
  ];
  const loader = new GLTFLoader();
  const sets = await Promise.all(
    names.map(async (name) => {
      const { scene } = await loader.loadAsync(
        "./cpi-objects/" + name + "/" + name + ".gltf",
      );
      return name === "long_life_food" || name === "russian_food_cans_01"
        ? [...scene.children]
        : [scene];
    }),
  );
  return sets.flat().map((o) => {
    const model = new T.Group();
    model.add(o.clone());
    model.traverse((mesh) => {
      if (mesh.material?.map)
        mesh.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    });
    const box = new T.Box3().setFromObject(model, true);
    return {
      model,
      size: box.getSize(new T.Vector3()),
      center: box.getCenter(new T.Vector3()),
    };
  });
}

// Scenery only. A stack has no statistical weight. Seed each bay independently
// so a new release cannot rearrange completed years, including at rollover.
function objects(group, stock, years, x, y, unit, k) {
  const batches = new Map();
  function batch(mesh) {
    mesh.updateMatrixWorld(true);
    mesh.traverse((o) => {
      if (!o.isMesh || o.material.name === "alarm_clock_01_Glass") return;
      if (!batches.has(o.geometry)) batches.set(o.geometry, [o.material, []]);
      batches.get(o.geometry)[1].push(o.matrixWorld.clone());
    });
  }
  const ctx = canvas(128, 128);
  ctx.filter = "blur(10px)";
  ctx.fillRect(21, 21, 86, 86);
  const mask = new T.Mesh(
    new T.PlaneGeometry(),
    basic(0x271607, {
      map: new T.CanvasTexture(ctx.canvas),
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  const anchors = new Map([
    [1968, 4],
    [1972, 5],
    [1978, 4],
    [1985, 5],
    [1995, 4],
    [2007, 5],
    [2018, 4],
    [2021, 5],
  ]);
  // Keep detailed scans sparse. The cartons and cans repeat cheaply.
  const pantry = [0, 1, 2, 3, 8, 9, 10, 12];
  years.forEach(({ year, values }, i) => {
    let seed = year * 733;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const current = i === years.length - 1;
    const center = x(i * 12 + 5.5),
      start = y(0);
    // The moving clamp and its tray follow the latest actual observation.
    // A missing comparison never borrows the previous month's rate.
    // Stop moving completed bays at their midpoint on the time axis.
    const rate = current ? values.at(-1) : values[5];
    if (rate == null || rate <= 0) {
      return;
    }
    let bottom = start + 0.024;
    const top = y(rate) - 0.085;
    function place(id, cx, width, limit) {
      const { model, size, center: origin } = stock[id];
      const scale = Math.min(
        (width - 0.014) / size.x,
        (limit - bottom - 0.012) / size.y,
        0.25 / size.z,
      );
      if (scale <= 0) return;
      const h = size.y * scale,
        d = size.z * scale,
        bw = size.x * scale;
      if (!model) {
        k.box(
          stock[id].color,
          cx,
          bottom + h / 2 + 0.003,
          0.04 + d / 2,
          bw,
          h,
          d,
          (rand() - 0.5) * 0.25,
        );
        bottom += h + 0.017;
        return;
      }
      const pivot = new T.Group(),
        item = model.clone();
      item.position.copy(origin).multiplyScalar(-1);
      pivot.add(item);
      pivot.scale.setScalar(scale);
      pivot.rotation.y = (rand() - 0.5) * 0.25;
      pivot.position.set(cx, bottom + h / 2 + 0.003, 0.04 + d / 2);
      batch(pivot);
      mask.position.set(cx + 0.032, bottom + h * 0.37, 0.009);
      mask.scale.set(bw * 1.7, h * 1.82, 1);
      batch(mask);
      k.box(
        current ? mats.brass : mats.bronze,
        cx,
        bottom - 0.007,
        d * 0.31,
        bw * 0.84,
        0.014,
        d * 0.62,
      );
      bottom += h + 0.017;
    }
    if (anchors.has(year))
      place(
        anchors.get(year),
        center + unit / 2,
        2 * unit,
        Math.min(top, bottom + 0.33),
      );
    if (i && anchors.has(year - 1)) bottom = start + 0.38;
    if (year % 4 === 0 && !anchors.has(year) && top - bottom > 0.19)
      place([6, 7, 11][(year / 4) % 3], center, unit, top);
    let previous;
    while (top - bottom > 0.075) {
      const available = pantry.filter(
        (id) =>
          id !== previous &&
          (stock[id].size.y / stock[id].size.x) * unit < (top - bottom) * 1.4,
      );
      const id = available.length
        ? available[Math.floor(rand() * available.length)]
        : previous === 3
          ? 9
          : 3;
      previous = id;
      place(id, center, unit, top);
    }
  });
  for (const [geometry, [material, poses]] of batches) {
    const mesh = new T.InstancedMesh(geometry, material, poses.length);
    poses.forEach((pose, i) => mesh.setMatrixAt(i, pose));
    mesh.receiveShadow = !material.transparent;
    group.add(mesh);
  }
}

export async function installCPI(room, roomKit, renderer) {
  const data = await fetch("./exhibits/cpi-wall.json", {
    cache: "no-cache",
  }).then((r) => {
    if (!r.ok) throw Error("CPI installation unavailable");
    return r.json();
  });
  const { years, visible, first, floor, ceiling } = calendar(data);
  const [cx, , width] = room.history.wall;
  const group = new T.Group();
  group.position.set(cx, 0, room.d - 0.035);
  group.rotation.y = Math.PI;
  group.userData.monthlyWall = true;
  room.group.add(group);
  roomKit.block(cx, room.d - 0.205, width, 0.41);
  const k = kit(group, renderer, room);
  const left = -width / 2 + 0.91,
    right = width / 2 - 0.08,
    unit = (right - left) / 70;
  const x = (i) => left + (unit * (i + 0.5)) / 12;
  const y = (v) => 1.05 + ((v - floor) * 5.75) / (ceiling - floor);
  // Keep the ruler, wire and pin at a common depth just clear of the goods.
  const rail = 0.325;
  const metal = standard(0xba8332, {
    metalness: 0.62,
    roughness: 0.33,
    emissive: 0x563006,
  });
  const patina = standard(0x422d1c, { roughness: 0.46 });
  const teal = standard(0x0f5c66, { metalness: 0.28 });
  function lettering(
    text,
    X,
    Y,
    h,
    align = 0.5,
    color = "#302419",
    face = "Helvetica",
    depth = 0.058,
  ) {
    const measure = canvas(1, 1);
    const font = "600 100px " + face;
    measure.font = font;
    const c = canvas(Math.ceil(measure.measureText(text).width) + 10, 132);
    c.font = font;
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(text, 5, 67);
    const w = (c.canvas.width * h) / 100;
    k.plane(
      basic(0xffffff, {
        map: ink(c, renderer),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      X + w * (0.5 - align),
      Y,
      depth,
      w,
      h * 1.32,
    );
  }
  lettering(
    "The Cost of Living",
    -width / 2,
    8.05,
    0.45,
    0,
    "#382719",
    "Georgia",
  );
  lettering(
    "U.S. consumer prices   /   12-month change in CPI-U, not seasonally adjusted",
    -width / 2,
    7.47,
    0.19,
    0,
  );
  const latest = visible.at(-1);
  const date = new Date(
    data.reference_month + "-01T00:00:00Z",
  ).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  lettering(date, right, 8.1, 0.235, 1);
  lettering(
    latest === null ? "Unavailable" : latest.toFixed(1) + "%",
    right,
    7.53,
    0.43,
    1,
    "#0f5c66",
  );
  k.box(
    patina,
    left - 0.046,
    (y(floor) + y(ceiling)) / 2,
    rail,
    0.024,
    5.75,
    0.042,
  );
  // Bring the ruler forward to the wire so the ticks still line up
  // when read at an angle from the floor or balcony.
  for (const v of [floor, 0, ceiling])
    k.box(patina, left - 0.046, y(v), rail / 2, 0.024, 0.028, rail);
  for (let v = floor; v <= ceiling; v++) {
    const major = v % 5 === 0 || v === floor;
    k.box(patina, left - 0.088, y(v), rail, major ? 0.15 : 0.065, 0.017, 0.04);
    if (major)
      lettering(
        (v < 0 ? "−" + -v : v) + "%",
        left - 0.24,
        y(v),
        0.168,
        1,
        "#302419",
        "Helvetica",
        rail + 0.02,
      );
  }
  k.box(
    patina,
    (left + right) / 2,
    y(0) - 0.01,
    0.14,
    right - left,
    0.038,
    0.28,
  );
  k.box(metal, (left + right) / 2, y(0), 0.29, right - left, 0.019, 0.024);
  k.box(patina, (left + right) / 2, 0.996, rail, right - left, 0.013, 0.018);
  for (let X of [left, (left + right) / 2, right])
    k.box(patina, X, 0.996, rail / 2, 0.018, 0.013, rail);
  for (let i = 0; i < 70; i++) {
    const X = left + unit * i;
    const major = (first + i) % 5 === 0;
    k.box(patina, X, 0.91, rail, 0.015, major ? 0.16 : 0.065, 0.048);
    if (major)
      lettering(
        String(first + i),
        X,
        0.668,
        0.135,
        0.5,
        "#302419",
        "Helvetica",
        rail + 0.02,
      );
  }
  lettering(
    "Bureau of Labor Statistics    /    CUUR0000SA0    /    Brass follows monthly readings. Gaps indicate unavailable comparisons.",
    left,
    0.29,
    0.111,
    0,
  );
  // From the entrance each package is only a few pixels tall. Use the
  // catalog's bounding boxes until the detailed scans have arrived.
  const distant = new T.Group();
  if (import.meta.env.PROD) {
    const boxes = kit(distant, renderer, room);
    const sizes = [
      [0.1001, 0.2376, 0.0716],
      [0.1136, 0.1186, 0.1136],
      [0.0883, 0.1475, 0.0881],
      [0.1313, 0.0275, 0.0796],
      [0.1317, 0.1742, 0.0667],
      [0.3209, 0.3047, 0.2486],
      [0.0885, 0.2286, 0.0898],
      [0.0976, 0.0854, 0.0959],
      [0.0334, 0.0849, 0.0267],
      [0.0385, 0.0375, 0.0385],
      [0.0462, 0.0202, 0.0462],
      [0.1663, 0.2745, 0.1264],
      [0.0704, 0.1697, 0.0704],
    ];
    const colors = [0xb79578, 0x8f4233, 0x4f6569, 0x45352b].map((c) =>
      standard(c),
    );
    const proxy = sizes.map((dims, i) => ({
      size: new T.Vector3(...dims),
      color: colors[i % 4],
    }));
    objects(distant, proxy, years, x, y, unit, boxes);
    boxes.finish();
    group.add(distant);
  }
  const stock = async () => {
    const display = kit(group, renderer, room);
    objects(group, await collection(renderer), years, x, y, unit, display);
    display.finish();
    distant.removeFromParent();
  };
  if (import.meta.env.DEV) await stock();
  else onApproach(room.id, stock);
  // Join only adjacent months. The dark core keeps the thin brass legible
  // against both bright packaging and pale stone.
  for (let i = 1; i < visible.length; i++) {
    const a = visible[i - 1],
      b = visible[i];
    if (a == null || b == null) continue;
    for (const [mat, z, radius] of [
      [patina, rail, 0.016],
      [metal, rail + 0.012, 0.011],
    ]) {
      k.rod(mat, [x(i - 1), y(a), z], [x(i), y(b), z], radius);
    }
  }
  // Label selected observations directly on the same scale as the wire.
  for (const [year, month, label, side] of [
    [1974, 12, "Dec 1974", -1],
    [1980, 3, "Mar 1980", 1],
    [2021, 12, "Dec 2021", -1],
    [2022, 6, "Jun 2022", 1],
  ]) {
    const index = (year - first) * 12 + month - 1;
    const rate = visible[index];
    if (rate == null || index < 90) continue;
    const X = x(index),
      Y = y(rate);
    k.rod(teal, [X, Y, rail + 0.02], [X, Y, rail + 0.032], 0.038);
    k.rod(
      patina,
      [X, Y, rail + 0.016],
      [X + side * 0.34, Y + 0.12, 0.08],
      0.006,
    );
    lettering(
      label + "   " + rate.toFixed(1) + "%",
      X + side * 0.39,
      Y + 0.16,
      0.147,
      side < 0 ? 1 : 0,
      "#183f42",
    );
  }
  // The newest pin rides on a pair of bronze runners. Each new edition
  // advances it one calendar slot and raises or lowers the brass shelf.
  if (latest !== null) {
    const X = x(visible.length - 1),
      Y = y(latest);
    for (const s of [-1, 1])
      k.box(
        mats.bronze,
        X + s * 0.035,
        (Y + y(0)) / 2,
        0.028,
        0.009,
        Math.max(0.04, Math.abs(Y - y(0)) + 0.18),
        0.045,
      );
    k.box(metal, X, Y, rail / 2, 0.108, 0.018, rail);
    k.rod(teal, [X, Y, rail], [X, Y, rail + 0.032], 0.052);
    k.rod(mats.brass, [X, Y, rail + 0.032], [X, Y, rail + 0.043], 0.021);
  }
  k.finish();
}
