import { openRearWall } from "./terrace";
import { fitEntrance } from "./furniture";
import { soffitInset } from "./court.js";
import { mats } from "../materials.js";

// Only replace opaque architectural surfaces. Keep the live exhibits, water,
// curved moldings, vault mural, reflections and all interactive objects.
export function surface(id, mesh, root) {
  if (mesh.userData.shellFinish) return mesh.userData.shellFinish;
  if (mesh.parent !== root || !["jobs", "court"].includes(id)) return;
  if (!["BoxGeometry", "ShapeGeometry"].includes(mesh.geometry.type)) return;
  return ["stone", "cement", "floor"].find((k) => mats[k] === mesh.material);
}

import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { atriumMaterials, litShell, floorMirror } from "./atrium.js";

const finishes = {
  cement: ["cement", 0xffffff],
  stone: ["floor", 0xf7eada],
  floor: ["floor", 0xffffff],
  plaster: ["cement", 0xfffaf0],
  ash: ["oak", 0xfff4de],
  walnut: ["oak", 0x885435],
  parquet: ["oak", 0xb97d52],
};

// Development review only. The original shell stays visible until a verified
// pair is available. The courtyard is a scene root containing all the rooms.
export async function preview(scene, rooms, renderer, edition, layoutCourt) {
  if (!/^\d{8}-\d{6}$/.test(edition)) throw Error("Invalid render edition");
  const pbr = await atriumMaterials(renderer);
  const installed = [];
  for (const [index, room] of [
    ...rooms,
    { id: "court", group: scene },
  ].entries()) {
    const { id, group } = room;
    if (
      id === "gdp" ||
      (id === "jobs" &&
        new URLSearchParams(location.search).get("windows") === "full")
    )
      continue;
    const url = "/.bakes/" + edition + "/" + id;
    const check = await fetch(url + ".ready", {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!check.ok || check.headers.get("content-type")?.includes("text/html"))
      continue;
    const record = await check.json();
    if (!record[".glb"] || !record[".jpg"]) continue;
    const [model, map] = await Promise.all([
      new GLTFLoader().loadAsync(url + ".glb"),
      new T.TextureLoader().loadAsync(url + ".jpg"),
    ]);
    map.flipY = false;
    map.channel = 1;
    map.colorSpace = T.SRGBColorSpace;
    fitEntrance(model.scene, room);
    openRearWall(model.scene, room);
    model.scene.updateMatrixWorld(true);
    model.scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.material.name;
      // Move just the old soffit ends in memory, retaining both UV sets.
      // The north slab and future captures already have this setback.
      if (id === "court" && name === "cement") {
        const pos = o.geometry.attributes.position,
          point = new T.Vector3();
        const inverse = o.matrixWorld.clone().invert();
        const { x, z, walk } = layoutCourt;
        for (let i = 0; i < pos.count; i++) {
          point.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          if (point.y < 4.08 || point.y > 4.68) continue;
          if (
            Math.abs(Math.abs(point.x) - x - walk) < 0.001 &&
            Math.abs(point.z) <= z + 0.001
          )
            point.x -= Math.sign(point.x) * soffitInset;
          else if (
            Math.abs(point.z - z - walk) < 0.001 &&
            Math.abs(point.x) <= x + 0.001
          )
            point.z -= soffitInset;
          else continue;
          point.applyMatrix4(inverse);
          pos.setXYZ(i, point.x, point.y, point.z);
        }
        pos.needsUpdate = true;
      }
      const [key, tint] = finishes[name];
      const material = pbr[key].clone();
      material.color.setHex(tint);
      material.lightMap = map;
      litShell(
        material,
        key,
        id === "cpi" && edition === "20261213-014043" ? room.z - room.d : null,
      );
      o.material = material;
      o.receiveShadow = o.castShadow = true;
    });
    const old = [];
    group.traverse((o) => {
      if (
        o.isMesh &&
        (id !== "court" || o.parent === scene) &&
        surface(id, o, group)
      )
        old.push(o);
    });
    if (!old.length) throw Error("No architectural surfaces in " + id);
    for (const o of old) o.removeFromParent();
    group.add(model.scene);
    if (id !== "court" && id !== "jobs") {
      room.mirrorLayer = index + 3;
      floorMirror(
        { addMesh: (o) => group.add(o) },
        room,
        pbr,
        room.mirrorLayer,
      );
    }
    installed.push(id);
  }
  renderer.shadowMap.needsUpdate = true;
  document.body.dataset.rendered = installed.join(",");
}
