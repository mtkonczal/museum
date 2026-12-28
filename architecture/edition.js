import { distantTexture } from "../detail";
import { profile, capImage } from "../profile";
import { openRearWall } from "./terrace";
import { openWalkEnd } from "./coaster";
import { fitEntrance } from "./furniture";
import { soffitInset } from "./court.js";
import { mats } from "../materials.js";

// Only replace opaque architectural surfaces. Keep the live exhibits, water,
// curved moldings, vault mural, reflections and all interactive objects.
export function surface(id, mesh, root) {
  if (mesh.userData.seats || mesh.userData.seat || mesh.userData.previewOnly)
    return;
  if (mesh.userData.shellFinish) return mesh.userData.shellFinish;
  if (mesh.material?.userData?.shellFinish)
    return mesh.material.userData.shellFinish;
  if (id === "court") {
    if (mesh.parent !== root) return;
    if (!["BoxGeometry", "ShapeGeometry", "ExtrudeGeometry"].includes(mesh.geometry.type))
      return;
    return ["stone", "cement", "floor"].find((k) => mats[k] === mesh.material);
  }
  if (id === "jobs") {
    if (mesh.parent !== root) return;
    if (!["BoxGeometry", "ShapeGeometry"].includes(mesh.geometry.type)) return;
    return ["stone", "cement", "floor"].find((k) => mats[k] === mesh.material);
  }
  if (id === "study") {
    if (!["BoxGeometry", "ShapeGeometry"].includes(mesh.geometry.type)) return;
    return ["stone", "cement", "floor"].find((k) => mats[k] === mesh.material);
  }
  if (id === "jolts") {
    if (!["BoxGeometry", "ShapeGeometry"].includes(mesh.geometry.type)) return;
    return ["stone", "cement"].find((k) => mats[k] === mesh.material);
  }
}

import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  atriumMaterials,
  litShell,
  floorMirror,
  PHASE2,
  PHASE2_ROOMS,
} from "./atrium.js";
import { WINTER, patchWinterSnow } from "./winter.js";

const finishes = {
  cement: ["cement", 0xffffff],
  stone: ["floor", 0xf7eada],
  floor: ["floor", 0xffffff],
  plaster: ["cement", 0xfffaf0],
  ash: ["oak", 0xfff4de],
  walnut: ["oak", 0x885435],
  parquet: ["oak", 0xb97d52],
};

// The edition the public build ships. Its lightmaps live in public/shell/.
export const SHIPPED = "20261213-014043";

// ?edition=plain shows the legacy shell. In development another timestamp
// previews an unpromoted bake from .bakes/.
export function chosenEdition() {
  const q = new URLSearchParams(location.search).get("edition");
  // Bake capture reads the legacy shell.
  if (q === "plain" || location.search.includes("captureShell")) return null;
  if (q && /^\d{8}-\d{6}$/.test(q) && (q === SHIPPED || import.meta.env.DEV))
    return q;
  return SHIPPED;
}

let pbrLoad;
export const installed = [];

// Replace one room's legacy surfaces with the baked edition as soon as the room
// is built. If anything fails the legacy shell stays. The courtyard is the
// scene root, with index rooms.length.
export async function installShell(
  room,
  index,
  scene,
  renderer,
  edition,
  layoutCourt,
) {
  const { id, group } = room;
  if (
    id === "gdp" ||
    (id === "jobs" &&
      new URLSearchParams(location.search).get("windows") === "full")
  )
    return;
  try {
    const roomEdition =
      edition === SHIPPED && PHASE2_ROOMS.has(id) ? PHASE2 : edition;
    const url =
      (edition === SHIPPED ? "./shell/" : "/.bakes/") + roomEdition + "/" + id;
    if (edition !== SHIPPED) {
      const check = await fetch(url + ".ready", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!check.ok || check.headers.get("content-type")?.includes("text/html"))
        return;
      const record = await check.json();
      if (!record[".glb"] || !record[".jpg"]) return;
    }
    const deferred =
      edition === SHIPPED &&
      ["jobs", "cpi", "study", "eci", "jolts"].includes(id);
    const [model, map, pbr] = await Promise.all([
      new GLTFLoader().loadAsync(url + ".glb"),
      deferred
        ? distantTexture(url + ".jpg", [id])
        : new T.TextureLoader().loadAsync(url + ".jpg"),
      (pbrLoad ??= atriumMaterials(renderer)),
    ]);
    map.flipY = false;
    map.channel = 1;
    map.colorSpace = T.SRGBColorSpace;
    if (!deferred && Number.isFinite(profile.maxTextureDim) && map.image) {
      const capped = capImage(map.image, profile.maxTextureDim);
      if (capped !== map.image) {
        map.image = capped;
        map.needsUpdate = true;
      }
    }
    fitEntrance(model.scene, room);
    openRearWall(model.scene, room);
    openWalkEnd(model.scene, room);
    model.scene.updateMatrixWorld(true);
    model.scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = o.material.name;
      // Move just the old soffit ends in memory, retaining both UV sets.
      // The north slab and future captures already have this setback.
      if (id === "court" && name === "cement" && roomEdition === SHIPPED) {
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
        edition === SHIPPED ? id : null,
      );
      if (WINTER && (id === "court" || id === "study")) {
        const snowStrength =
          name === "floor" ? 0.50 : name === "stone" ? 0.74 : 0.64;
        patchWinterSnow(material, snowStrength, `shell-${id}-${name}`);
      }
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
    const legacy = new Set();
    for (const o of old) {
      o.removeFromParent();
      // Legacy GLB meshes own their geometry and lightmap. Procedural court
      // and Employment boxes may share geometry, so leave those alone.
      if (o.userData.shellFinish && !o.isInstancedMesh) {
        o.geometry.dispose();
        if (o.material.lightMap) legacy.add(o.material.lightMap);
      }
    }
    for (const t of legacy) t.dispose();
    group.add(model.scene);
    if (profile.floorMirrors && id !== "court" && id !== "jobs") {
      room.mirrorLayer = index + 3;
      floorMirror(
        { addMesh: (o) => group.add(o) },
        room,
        pbr,
        room.mirrorLayer,
      );
    }
    installed.push(id);
    renderer.shadowMap.needsUpdate = true;
  } catch (e) {
    console.warn("Keeping the legacy shell for " + id, e);
  }
}
