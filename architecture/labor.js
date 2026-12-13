import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mats as m, basic, standard, ink, canvas } from "../materials";
import { kit } from "./tools";

export function labor(r, k, renderer) {
  const { floor, center, tableWidth: W, tableDepth: D } = r.hall;
  const { thousands: v, month } = r.lab;
  const names = { E: "Employed", U: "Unemployed", N: "Not in the labor force" };
  const date = new Date(month + "-01T00:00Z").toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const dialog = document.getElementById("flows");
  dialog.querySelector("h1").textContent = "Labor flows, " + date;
  const rows = dialog.querySelector("tbody");
  for (const [key, name] of Object.entries(names)) {
    const row = rows.insertRow();
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = name;
    row.append(heading);
    for (const entry of [key, ...Object.keys(names).map((to) => key + to)])
      row.insertCell().textContent =
        entry.length === 2 && entry[0] === entry[1]
          ? "—"
          : (v[entry] * 1000).toLocaleString("en-US");
  }
  dialog.querySelector("small").textContent =
    "BLS Current Population Survey · Seasonally adjusted · Retrieved " +
    r.lab.fetched.slice(0, 10);
  // The artisan's coordinates face the visitor descending from the court.
  const table = new T.Group();
  table.position.set(0, floor, center);
  table.rotation.y = Math.PI;
  k.addMesh(table);
  const { box, rod, plane, add, finish } = kit(table, renderer, r);
  const top = 0.86,
    gold = standard(0xd1a15d, { metalness: 0.71, roughness: 0.31 });
  const wood = (color, source = m.oak) => {
    const mat = source.clone();
    mat.color.setHex(color);
    mat.roughness = 0.64;
    mat.bumpScale = 0.003;
    mat.onBeforeCompile = source.onBeforeCompile;
    return mat;
  };
  const walnut = wood(0xd6b795, m.walnut),
    dark = wood(0x805a44, m.walnut);
  const maple = wood(0xffdfaf),
    cherry = wood(0xe5a575),
    slate = wood(0x80b7d2, m.ash);
  const umber = standard(0x3e271a),
    amber = standard(0xc48d52);
  function rounded(mat, x, y, z, w, h, d, radius) {
    const mesh = add(new RoundedBoxGeometry(w, h, d, 3, radius), mat, x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
  k.shade(0, center, W * 1.62, D * 1.72, floor);
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.52);
    for (const [y, w, h, d, mat] of [
      [0.11, 0.62, 0.15, D - 0.29, dark],
      [0.206, 0.56, 0.042, D - 0.39, gold],
      [0.412, 0.46, 0.39, D - 0.5, walnut],
      [0.635, 0.58, 0.058, D - 0.38, gold],
    ])
      rounded(mat, x, y, 0, w, h, d, 0.016);
    for (let j = -15; j <= 15; j++)
      box(dark, x + s * 0.232, 0.415, j * 0.093, 0.028, 0.37, 0.036);
    k.shadow(-x, center, 0.62, D - 0.29, floor);
  }
  for (const [y, w, h, d, mat] of [
    [0.635, W - 0.21, 0.1, D - 0.19, dark],
    [0.693, W - 0.12, 0.024, D - 0.12, gold],
    [0.756, W, 0.104, D, walnut],
    [0.823, W - 0.04, 0.03, D - 0.04, gold],
    [0.848, W - 0.065, 0.024, D - 0.065, walnut],
  ])
    rounded(mat, 0, y, 0, w, h, d, 0.009);
  for (const s of [-1, 1]) {
    box(gold, 0, top + 0.002, s * (D / 2 - 0.113), W - 0.218, 0.005, 0.012);
    box(gold, s * (W / 2 - 0.113), top + 0.002, 0, 0.012, 0.005, D - 0.218);
  }
  // Cut every district from the same outline. Uniform horizontal scale
  // sqrt(stock / employed) makes the projected areas exactly proportional.
  const districts = {
    E: [-1.52, 0.2, cherry],
    U: [0, -1.25, maple],
    N: [1.67, 0.27, slate],
  };
  const outline = new T.Shape();
  const points = [];
  for (let i = 0; i < 96; i++) {
    const a = (i * Math.PI) / 48;
    const curve = (t) => Math.sign(t) * Math.abs(t) ** 0.64;
    const ripple =
      1 +
      0.042 * Math.cos(5 * a) +
      0.03 * Math.sin(7 * a) +
      0.017 * Math.cos(11 * a);
    points.push(
      new T.Vector2(
        curve(Math.cos(a)) * 1.026 * ripple,
        curve(Math.sin(a)) * 0.97 * ripple,
      ),
    );
  }
  outline.setFromPoints(points);
  outline.closePath();
  const relief = new T.ExtrudeGeometry(outline, {
    depth: 1,
    bevelSegments: 2,
    bevelSize: 0.013,
    bevelThickness: 0.045,
  });
  relief.rotateX(-Math.PI / 2);
  function layer(mat, x, z, y, scale, h) {
    const part = add(relief, mat, x, y, z);
    part.scale.set(scale, h, scale);
    part.castShadow = part.receiveShadow = true;
  }
  const ground = top + 0.148;
  // Soft contact at carving edges supplements the hall's much coarser shadow map.
  const shade = canvas(128, 128);
  const grad = shade.createRadialGradient(64, 64, 10, 64, 64, 64);
  grad.addColorStop(0, "#221303db");
  grad.addColorStop(0.55, "#22130369");
  grad.addColorStop(1, "#22130300");
  shade.fillStyle = grad;
  shade.fillRect(0, 0, 128, 128);
  const ao = basic(0xffffff, {
    map: ink(shade, renderer),
    transparent: true,
    depthWrite: false,
  });
  const contact = (x, y, z, w, d) =>
    plane(ao, x + 0.014, y + 0.002, z + 0.012, w, d, 0, -Math.PI / 2);
  for (const [key, [x, z, mat]] of Object.entries(districts)) {
    const scale = Math.sqrt(v[key] / v.E);
    contact(x, top, z, 2.9 * scale, 2.65 * scale);
    layer(dark, x, z, top + 0.002, scale, 0.052);
    layer(gold, x, z, top + 0.056, scale, 0.014);
    layer(mat, x, z, top + 0.071, scale, 0.074);
  }
  // Sawn houses, stepped towers and sawtooth sheds are decorative. Their
  // number and their height never enter the stock or flow calculation.
  const roofShape = new T.Shape();
  roofShape.moveTo(-0.5, 0);
  roofShape.lineTo(0, 1);
  roofShape.lineTo(0.5, 0);
  roofShape.closePath();
  const roofGeo = new T.ExtrudeGeometry(roofShape, {
    depth: 1,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -0.5);
  function building(x, z, y, w, d, h, style, mat) {
    contact(x, y, z, w * 2.08, d * 2.08);
    box(mat, x, y + h / 2, z, w, h, d);
    box(umber, x, y + 0.006, z, w + 0.009, 0.012, d + 0.009);
    const roof = y + h;
    if (style === "house" || style === "mill") {
      const n = style === "house" ? 1 : 3;
      for (let j = 0; j < n; j++) {
        const cap = add(
          roofGeo,
          style === "mill" ? walnut : cherry,
          x + w * ((j + 0.5) / n - 0.5),
          roof,
          z,
        );
        cap.scale.set((w + 0.012) / n, (w * 0.38) / n, d + 0.016);
        cap.castShadow = true;
      }
      box(umber, x, y + h * 0.28, z + d / 2 + 0.002, w * 0.17, h * 0.56, 0.006);
    } else {
      const tiers = style === "tower" ? 3 : 1;
      for (let i = 0; i < tiers; i++)
        box(
          i ? mat : dark,
          x,
          roof + 0.008 + i * 0.026,
          z,
          w * (1.06 - 0.28 * i),
          i ? 0.036 : 0.016,
          d * (1.06 - 0.28 * i),
        );
      if (tiers > 1) rod(gold, [x, roof, z], [x, roof + 0.15, z], 0.004);
    }
    const floors = Math.max(1, Math.floor(h / 0.051));
    for (let i = 0; i < floors; i++) {
      const Y = y + (h * (i + 0.59)) / floors;
      for (const s of [-1, 1]) {
        for (const j of [-1, 1])
          box(
            umber,
            x + j * w * 0.285,
            Y,
            z + s * (d / 2 + 0.001),
            w * 0.128,
            0.018,
            0.004,
          );
        box(umber, x + s * (w / 2 + 0.001), Y, z, 0.004, 0.017, d * 0.57);
      }
    }
  }
  let seed = 392;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Employment: a gridded city with a central business district and rail yards.
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      if (
        Math.abs(i) + Math.abs(j) > 5 ||
        (i >= 2 && Math.abs(j) <= 1) ||
        (i >= 1 && j <= -2)
      )
        continue;
      const x = -1.52 + i * 0.246,
        z = 0.2 + j * 0.233;
      const tower = Math.abs(i + 1) + Math.abs(j + 1) < 2;
      const h = tower ? 0.31 + rand() * 0.24 : 0.075 + rand() * 0.105;
      building(
        x,
        z,
        ground,
        0.14 + 0.046 * rand(),
        0.13 + rand() * 0.052,
        h,
        tower ? "tower" : j === 2 ? "mill" : "office",
        rand() > 0.42 ? maple : walnut,
      );
    }
  for (const j of [-1, 1]) {
    box(gold, -1.52, ground + 0.002, 0.2 + j * 0.35, 1.76, 0.004, 0.014);
    box(gold, -1.52 + j * 0.37, ground + 0.002, 0.2, 0.014, 0.004, 1.62);
  }
  for (const [x, z] of [
    [-2.12, 0.29],
    [-1.14, -0.14],
  ]) {
    const Y = ground + 0.34;
    rod(gold, [x, ground, z], [x, Y + 0.06, z], 0.012);
    box(gold, x + 0.052, Y, z, 0.34, 0.014, 0.021);
    rod(gold, [x - 0.108, Y, z], [x, Y + 0.057, z], 0.004);
    rod(gold, [x + 0.21, Y, z], [x, Y + 0.057, z], 0.004);
    rod(dark, [x + 0.18, Y, z], [x + 0.18, Y - 0.11, z], 0.003);
    box(walnut, x + 0.18, Y - 0.12, z, 0.045, 0.025, 0.034);
  }
  // Smaller towns in the blue inlay.
  for (const [x, z, s] of [
    [1.67, -0.105, 0.27],
    [2.06, 0.48, 0.26],
    [1.44, 0.69, 0.21],
    [2.13, -0.17, 0.135],
    [1.2, 0.02, 0.115],
  ]) {
    layer(walnut, x, z, ground, s, 0.033);
    layer(maple, x, z, ground + 0.033, s * 0.92, 0.03);
    for (let i = -1; i <= 1; i++) {
      if (i && s < 0.15) continue;
      building(
        x + i * s * 0.55,
        z + (i ? 0.06 : -0.052),
        ground + 0.065,
        0.105,
        0.112,
        0.073 + rand() * 0.055,
        "house",
        i ? cherry : walnut,
      );
    }
  }
  // The smallest district carries a single civic building on stepped contours.
  for (let i = 0; i < 3; i++)
    layer(
      i === 1 ? cherry : maple,
      0,
      -1.25,
      ground + i * 0.035,
      0.197 - i * 0.027,
      0.035,
    );
  building(0, -1.25, ground + 0.106, 0.195, 0.127, 0.124, "mill", walnut);
  box(cherry, -0.065, ground + 0.27, -1.286, 0.027, 0.14, 0.027);
  function plate(text, detail, x, y, z, width, depth, angle = 0, flow = false) {
    const g = canvas(1024, Math.round((1024 * depth) / width));
    const h = g.canvas.height;
    const metal = g.createLinearGradient(0, 0, 1024, h);
    for (const [p, c] of [
      [0, "#b58c52"],
      [0.32, "#f4da9e"],
      [0.74, "#dfbe80"],
      [1, "#b18b54"],
    ])
      metal.addColorStop(p, c);
    g.fillStyle = flow ? "#183236" : metal;
    g.fillRect(0, 0, 1024, h);
    g.strokeStyle = flow ? "#dbbe84" : "#694624";
    g.lineWidth = 4;
    g.strokeRect(9, 9, 1006, h - 18);
    g.fillStyle = flow ? "#fff3d5" : "#28190e";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = flow
      ? "600 " + Math.round(h * 0.65) + "px Helvetica"
      : "bold " + Math.round(h * 0.3) + "px Georgia";
    g.fillText(text, 512, detail ? h * 0.35 : h * 0.51, 925);
    if (detail) {
      g.font = "500 " + Math.round(h * 0.33) + "px Helvetica";
      g.fillText(detail, 512, h * 0.73, 900);
    }
    for (const x of [29, 995])
      for (const Y of [28, h - 28]) {
        g.beginPath();
        g.arc(x, Y, 6, 0, Math.PI * 2);
        g.fill();
      }
    box(gold, x, y + 0.006, z, width + 0.014, 0.012, depth + 0.014, angle);
    plane(
      basic(0xffffff, { map: ink(g, renderer), toneMapped: false }),
      x,
      y + 0.013,
      z,
      width,
      depth,
      angle,
      -Math.PI / 2,
    );
  }
  for (const [key, x, z] of [
    ["E", -1.53, 1.458],
    ["N", 1.65, 1.458],
    ["U", 0, -0.49],
  ]) {
    plate(
      names[key],
      (v[key] * 1000).toLocaleString("en-US"),
      x,
      top,
      z,
      key === "U" ? 0.77 : 1.02,
      0.243,
    );
  }
  plate("Labor flows", date, 0, top, 1.392, 1.07, 0.277);
  const colors = { E: 0x0f7978, U: 0xda6d18, N: 0x327aa9 };
  const movements = [];
  const bead = new T.SphereGeometry(0.018, 12, 8);
  const glint = basic(0xfff9cc, { toneMapped: false });
  for (const pair of ["EU", "UN", "NE"]) {
    for (const key of [pair, pair[1] + pair[0]]) {
      const [a, b] = key,
        [x, z] = districts[a],
        [X, Z] = districts[b];
      const dir = new T.Vector3(X - x, 0, Z - z).normalize();
      const side = new T.Vector3(-dir.z, 0, dir.x);
      const off = side.clone().multiplyScalar(0.123);
      const A = new T.Vector3(x, ground + 0.032, z)
        .addScaledVector(dir, 0.845 * Math.sqrt(v[a] / v.E))
        .add(off);
      const B = new T.Vector3(X, ground + 0.032, Z)
        .addScaledVector(dir, -0.845 * Math.sqrt(v[b] / v.E))
        .add(off);
      const mid = A.clone().lerp(B, 0.5),
        len = A.distanceTo(B),
        angle = Math.atan2(-dir.z, dir.x);
      const w = v[key] * 0.000027;
      box(dark, mid.x, mid.y - 0.025, mid.z, len, 0.05, w + 0.042, angle);
      const enamel = standard(colors[b], {
        roughness: 0.23,
        metalness: 0.12,
        emissive: colors[b],
        emissiveIntensity: 0.27,
      });
      box(enamel, mid.x, mid.y, mid.z, len, 0.011, w, angle);
      for (const s of [-1, 1]) {
        const q = mid.clone().addScaledVector(side, s * (w / 2 + 0.009));
        box(gold, q.x, q.y + 0.004, q.z, len, 0.018, 0.017, angle);
      }
      for (const t of [0.22, 0.78]) {
        const q = A.clone().lerp(B, t);
        box(gold, q.x, top + 0.079, q.z, 0.049, 0.158, w + 0.027, angle);
      }
      // A slim brass marker beside each lane stays attached to the board.
      const q = mid.clone().addScaledVector(side, w / 2 + 0.076);
      if (pair !== "NE") q.addScaledVector(dir, a === "U" ? 0.21 : -0.21);
      box(dark, q.x, mid.y - 0.018, q.z, 0.65, 0.036, 0.132, angle);
      const left = dir.x > 0;
      const label =
        (left ? a + " → " + b : b + " ← " + a) +
        "   " +
        (v[key] / 1000).toFixed(2) +
        "m";
      plate(
        label,
        null,
        q.x,
        mid.y,
        q.z,
        0.634,
        0.116,
        angle + (left ? 0 : Math.PI),
        true,
      );
      const rate = v[key] / 500,
        n = Math.ceil((rate * len) / 1.7);
      const dots = new T.InstancedMesh(bead, glint, n);
      dots.frustumCulled = false;
      table.add(dots);
      movements.push({ A, B, rate, n, dots });
    }
  }
  const matrix = new T.Matrix4(),
    point = new T.Vector3();
  r.animate = (time) => {
    for (const { dots, n, rate, A, B } of movements) {
      for (let i = 0; i < n; i++) {
        point.lerpVectors(A, B, ((time * rate + i) % n) / n);
        dots.setMatrixAt(
          i,
          matrix.makeTranslation(point.x, point.y + 0.024, point.z),
        );
      }
      dots.instanceMatrix.needsUpdate = true;
    }
  };
  finish();
  table.traverse((child) => {
    if (child.isMesh) child.userData.labor = true;
  });
}
