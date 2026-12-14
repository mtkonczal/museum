import { dusk } from "./sky";
import { courtSeat } from "./furniture";
import { pane, threshold } from "./glazing";
import { Water } from "three/addons/objects/Water.js";
import * as T from "three";
import { kit } from "./tools";
import { mats as m, standard, random, canvas, basic } from "../materials";
const pi = Math.PI;
export const soffitInset = 0.02;
export function court(layout, scene, renderer) {
  const c = layout.court,
    {
      x: X,
      z: Z,
      pool: [a, b],
      bridge,
      depth,
    } = c,
    k = kit(scene, renderer, c);
  const { box } = k;
  c.blocks = [];
  courtSeat(k);
  // The cloister shelters the portals and opens at the corners.
  for (const r of layout.rooms) {
    // Express each upper gallery's interior architecture on its courtyard facade.
    if (r.decks) {
      const height = r.id === "gdp" ? 14 : 9,
        floor = r.decks[0][0];
      const bays = r.id === "gdp" ? 5 : 4;
      const spanH = height - floor;
      const midY = (height + floor) / 2;
      // Offset exterior upper facade outward so it never z-fights with interior walls.
      box(m.cement, r.x, midY, r.z + 0.28, r.w, spanH, 0.16);
      if (r.id === "gdp") {
        // GDP: Calm monolithic board-formed concrete & travertine attic crowned by
        // a stepped-back bronze-and-glass skylight lantern echoing the interior coffered roof.
        const atticTop = 12.4;
        const atticH = atticTop - floor;
        const atticMid = (atticTop + floor) / 2;

        // Clean monolithic concrete face framed by monumental travertine corner piers
        box(m.cement, r.x, atticMid, r.z + 0.42, r.w - 1.4, atticH, 0.28);
        for (const s of [-1, 1]) {
          box(m.stone, r.x + s * (r.w / 2 - 0.55), atticMid, r.z + 0.56, 1.1, atticH, 0.72);
          box(m.bronze, r.x + s * (r.w / 2 - 1.12), atticMid, r.z + 0.54, 0.06, atticH, 0.2);
        }
        // Subtle vertical architectural shadow reveals (not a busy waffle grid)
        for (const dx of [-4.4, 0, 4.4]) {
          box(m.bronze, r.x + dx, atticMid, r.z + 0.57, 0.055, atticH - 0.5, 0.05);
        }
        // Restrained recessed horizontal clerestory slot at mid-height (level 2/3 transition)
        box(m.oak, r.x, floor + 4.35, r.z + 0.48, r.w - 2.3, 0.16, 0.34);
        box(m.glass, r.x, floor + 3.85, r.z + 0.58, r.w - 2.3, 0.92, 0.04);
        box(m.bronze, r.x, floor + 3.38, r.z + 0.62, r.w - 2.2, 0.08, 0.18);
        box(m.bronze, r.x, floor + 4.32, r.z + 0.62, r.w - 2.2, 0.08, 0.18);
        for (let lx = -r.w / 2 + 1.8; lx <= r.w / 2 - 1.8; lx += 1.54) {
          box(m.bronze, r.x + lx, floor + 3.85, r.z + 0.64, 0.05, 0.94, 0.14);
        }

        // Crisp cantilevered honed travertine cornice with recessed bronze shadow-gap reveal
        box(m.bronze, r.x, atticTop - 0.12, r.z + 0.62, r.w + 0.08, 0.16, 0.92);
        box(m.stone, r.x, atticTop + 0.16, r.z + 0.72, r.w + 0.36, 0.42, 1.16);

        // Stepped-back bronze-and-glass skylight lantern / monitor crown (y = 12.6 .. 15.5)
        const lanW = r.w - 3.2;
        const lanH = 2.75;
        const lanBase = atticTop + 0.36;
        const lanMid = lanBase + lanH / 2;
        const lanZ = r.z - 0.75; // stepped back cleanly so the bronze-mullioned glazing reads from the pool
        // Warm luminous skylight backing + crisp glass face
        box(m.sky, r.x, lanMid, lanZ - 0.12, lanW - 0.24, lanH - 0.16, 0.08);
        box(m.glass, r.x, lanMid, lanZ + 0.06, lanW - 0.16, lanH - 0.12, 0.04);
        // Dark-bronze lantern frame & slender rhythmic vertical mullions
        box(m.bronze, r.x, lanBase + 0.06, lanZ + 0.1, lanW + 0.12, 0.12, 0.24);
        box(m.bronze, r.x, lanBase + lanH - 0.06, lanZ + 0.1, lanW + 0.12, 0.12, 0.24);
        for (const s of [-1, 1]) {
          box(m.bronze, r.x + s * (lanW / 2), lanMid, lanZ + 0.06, 0.14, lanH, 0.28);
          // Side return walls of the lantern so it reads as a true 3D volume from oblique angles
          box(m.cement, r.x + s * (lanW / 2), lanMid, lanZ - 4.2, 0.24, lanH, 8.4);
        }
        const mullions = 10;
        for (let j = 1; j < mullions; j++) {
          const mx = r.x - lanW / 2 + (j * lanW) / mullions;
          box(m.bronze, mx, lanMid, lanZ + 0.12, 0.055, lanH - 0.1, 0.18);
        }
        // Cantilevered concrete & bronze lantern roof cap casting a crisp shadow
        box(m.bronze, r.x, lanBase + lanH + 0.05, lanZ + 0.02, lanW + 0.36, 0.1, 0.42);
        box(m.cement, r.x, lanBase + lanH + 0.24, lanZ - 4.0, lanW + 0.72, 0.32, 9.2);
      } else {
        // CPI: bright translucent clerestory ribbon behind vertical bronze louvers
        // framed by travertine piers and a cantilevered concrete roof fascia.
        box(m.sky, r.x, floor + 2.35, r.z + 0.38, r.w - 1.1, 2.7, 0.06);
        box(m.glass, r.x, floor + 2.35, r.z + 0.46, r.w - 1.1, 2.7, 0.04);
        box(m.bronze, r.x, floor + 1.0, r.z + 0.5, r.w - 0.8, 0.09, 0.16);
        box(m.bronze, r.x, floor + 3.7, r.z + 0.5, r.w - 0.8, 0.09, 0.16);
        // Slender vertical bronze brise-soleil louvers across clerestory
        for (let lx = -r.w / 2 + 0.9; lx <= r.w / 2 - 0.9; lx += 0.72) {
          box(m.bronze, r.x + lx, floor + 2.35, r.z + 0.64, 0.045, 2.68, 0.22);
        }
        // Travertine structural piers
        for (let j = 0; j <= bays; j++) {
          const u = r.x + ((j - bays / 2) * (r.w - 0.54)) / bays;
          box(m.stone, u, midY, r.z + 0.6, r.w ? 0.54 : 0.54, spanH, 0.92);
        }
        // Clean shadow-gap fascia & cantilevered cornice
        box(m.bronze, r.x, height - 0.2, r.z + 0.64, r.w + 0.04, 0.14, 0.98);
        box(m.cement, r.x, height + 0.08, r.z + 0.72, r.w + 0.26, 0.38, 1.2);
      }
    }
    const a = (r.turn * pi) / 2,
      dx = Math.cos(a),
      dz = -Math.sin(a);
    const x = r.x + dx * r.door,
      z = r.z + dz * r.door;
    box(
      m.bronze,
      x - Math.sin(a) * 0.15,
      3.48,
      z - Math.cos(a) * 0.15,
      4.48,
      0.43,
      0.12,
      a,
    );
    threshold(k, x, z, layout.opening, a);
    k.label(
      r.id === "gdp" ? "GDP & PCE" : r.title,
      x - Math.sin(a) * 0.23,
      3.48,
      z - Math.cos(a) * 0.23,
      4.22,
      0.36,
      a + pi,
      "#fff4de",
    );
  }
  for (const [x, z, w, d] of [
    [-20, -11, 0.24, 6.4],
    [-20, 11, 0.24, 6.4],
    [20, -11, 0.24, 6.4],
    [20, 11, 0.24, 6.4],
    [-19.75, -14, 0.72, 0.42],
    [19.75, -14, 0.72, 0.42],
    [-19.75, 14, 0.72, 0.42],
    [19.75, 14, 0.72, 0.42],
    [0, -14, 1.1, 0.24],
    [-3.75, 14, 0.6, 0.24],
    [3.75, 14, 0.6, 0.24],
  ]) {
    box(m.stone, x, 2.25, z, w, 4.5, d);
  }
  // Unify CPI and GDP above the colonnade (y = 4.5..9.0) with a continuous
  // travertine structural pier aligned flush with the ground-floor pier at (0, -14)
  // and CPI/GDP's facade piers (z = -13.42), tying CPI's cornice into GDP's mass.
  box(m.stone, 0, 6.75, -13.42, 1.38, 4.5, 0.76);
  box(m.bronze, 0, 8.8, -13.36, 1.42, 0.14, 0.98);
  box(m.cement, 0, 9.08, -13.28, 1.46, 0.38, 1.2);
  box(m.stone, 0, -depth - 0.12, 0, 2 * X, 0.24, 2 * Z);
  // Carry each side tread around the corner to the matching end riser.
  // Keep the infill separate so it also survives swapping in the baked shell.
  const infill = m.stone.clone();
  // Direct sun flattens the north risers. Grade the stone toward its joint
  // with the tread below, leaving the actual shadows and texture visible.
  const joint = canvas(2,64);
  const fade = joint.createLinearGradient(0,0,0,64);
  fade.addColorStop(0,"rgba(52,35,18,.14)");
  fade.addColorStop(.75,"rgba(52,35,18,.21)");
  fade.addColorStop(1,"rgba(52,35,18,.4)");
  joint.fillStyle=fade;
  joint.fillRect(0,0,2,64);
  const shade = basic(0xffffff,{map:new T.CanvasTexture(joint.canvas),transparent:true,depthWrite:false,toneMapped:false});
  for(let i=0;i<4;i++)
    k.plane(shade,0,-(i+.5)*depth/4,-Z+i*.5+.003,2*X-i,depth/4);
  for (let s of [-1, 1]) {
    // Deep coffered concrete entablature over the promenade with bronze fascia reveals.
    const span = c.walk - soffitInset;
    box(m.cement, 0, 4.46, s * (Z + span / 2), 2 * X, 0.74, span);
    box(m.cement, s * (X + span / 2), 4.46, 0, span, 0.74, 2 * Z);
    box(m.bronze, 0, 4.1, s * (Z + 0.04), 2 * X, 0.07, 0.08);
    box(m.bronze, s * (X + 0.04), 4.1, 0, 0.08, 0.07, 2 * Z);
    const half = 0.305;
    for (const x of [-15, -9, -3, 3, 9, 15]) {
      box(m.stone, x, 2.15, s * Z, 2 * half, 4.3, 0.72);
      box(m.cement, x, 4.02, s * (Z + span / 2), 0.38, 0.18, span - 0.1);
      k.shade(x, s*Z, 2.5, 2.6);
      k.block(x, s * Z, 2 * half, 0.72);
    }
    for (const z of [-3, 3]) {
      box(m.stone, s * X, 2.15, z, 0.72, 4.3, 2 * half);
      box(m.cement, s * (X + span / 2), 4.02, z, span - 0.1, 0.18, 0.38);
      k.shade(s*X, z, 2.6, 2.5);
      k.block(s * X, z, 0.72, 2 * half);
    }
    // End the short western pane at the bridge reveal. The western
    // pier is the other jamb, so the crossing stays centred on the stones.
    const left = -9 + half,
      right = 2 * bridge - left;
    for (const [lo, hi] of [
      [-X + half, left - 2 * half],
      [right, -3 - half],
      [3 + half, 9 - half],
      [9 + half, X - half],
    ]) {
      const x = (lo + hi) / 2;
      pane(k, x, s * Z, hi - lo, 4, "court");
      k.shade(x, s*Z, 2.5, 2.6);
      k.block(x, s * Z, hi - lo, 0.082);
    }
    for (const side of [-1, 1]) {
      const length = Z - 3 - half,
        z = side * (Z - length / 2);
      pane(k, s * X, z, length, 4, "court", pi / 2);
      k.shade(s*X, z, 2.6, 2.5);
      k.block(s * X, z, 0.082, length);
    }
    threshold(k, bridge, s * Z, right - left, s < 0 ? pi : 0, depth);
    threshold(k, 0, s * Z, 6 - 2 * half, s < 0 ? pi : 0, depth);
    threshold(k, s * X, 0, 6 - 2 * half, (s * pi) / 2, depth);
    box(
      m.floor,
      0,
      -0.13,
      s * (Z + c.walk / 2),
      2 * (X + c.walk),
      0.26,
      c.walk,
    );
    box(m.floor, s * (X + c.walk / 2), -0.13, 0, c.walk, 0.26, 2 * Z);
    for (let j = 0; j < 4; j++) {
      const t = ((j + 1) * depth) / 4;
      const length = (3 - j) * 0.5;
      if (length) for (const end of [-1, 1])
        box(infill, s * (X - 0.25 - 0.5 * j), -t - 0.31,
          end * (Z - 2 + length / 2), 0.5, 0.62, length);
      box(m.stone, 0, -t - 0.31, s * (Z - 0.25 - 0.5 * j), 2 * X, 0.62, 0.5);
      box(
        m.stone,
        s * (X - 0.25 - 0.5 * j),
        -t - 0.31,
        0,
        0.5,
        0.62,
        2 * Z - 4,
      );
    }
    for (let [x, z, w, d] of [
      [0, s * b, 2 * a + 0.44, 0.22],
      [s * a, 0, 0.22, 2 * b],
    ]) {
      box(m.stone, x, -depth + 0.045, z, w, 0.09, d);
    }
  }
  c.stones = [];
  for (let i = -4; i <= 4; i++) {
    const x = bridge + 0.23 * Math.sin(i * 1.35),
      z = i * 1.13;
    box(m.stone, x, -depth, z, 1.68, 0.16, 0.96);
    c.stones.push([x, z]);
  }
  const ctx = canvas(256, 256);
  for (let i = 0; i < 256; i++)
    for (let j = 0; j < 256; j++) {
      ctx.fillStyle =
        "rgb(" +
        Math.round(128 + 22 * Math.sin(i * 0.14726 + j * 0.098)) +
        "," +
        Math.round(
          128 +
            19 * Math.cos(j * 0.245 + Math.sin(i * 0.123) * 3) +
            random() * 7,
        ) +
        ",255)";
      ctx.fillRect(i, j, 1, 1);
    }
  const normal = new T.CanvasTexture(ctx.canvas);
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  const pool = new Water(new T.PlaneGeometry(a * 2, b * 2), {
    textureWidth: 768,
    textureHeight: 384,
    waterNormals: normal,
    waterColor: 0x4b888c,
    sunColor: 0x9eaea9,
    sunDirection: new T.Vector3(13, 26, -40).normalize(),
    distortionScale: 0.19,
    fog: true,
  });
  pool.material.uniforms.size.value = 10;
  pool.rotation.x = -pi / 2;
  pool.position.y = -depth + 0.038;
  pool.receiveShadow = true;
  scene.add(pool);
  // Reflections are static at rest. Keep ripple animation on the main frame.
  const reflect = pool.onBeforeRender;
  const previous = new T.Matrix4();
  let last = 0, reflectedDusk = -1;
  pool.onBeforeRender = function (renderer, scene, camera) {
    const now = performance.now();
    if (
      now - last < 45 ||
      (document.body.dataset.ready &&
        reflectedDusk === dusk.value && previous.equals(camera.matrixWorld) &&
        now - last < 1500)
    )
      return;
    last = now;
    reflectedDusk = dusk.value;
    previous.copy(camera.matrixWorld);
    reflect.call(pool, renderer, scene, camera);
  };

  k.finish();
  return pool.material.uniforms.time;
}
