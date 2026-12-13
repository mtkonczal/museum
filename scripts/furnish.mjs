// Replay the browser's layout to give Cycles identical shadow casters.
// Only the print substrate participates. Chart content stays independent.
import { modernHall } from "../architecture/halls.js";
import { mats } from "../materials.js";
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
const layout = JSON.parse(readFileSync("public/manifest.json"));
for (const key of ["cement", "oak", "walnut", "stone", "floor"]) mats[key] = {};
const geometry = [];
function capture(mat, geo, object) {
  if (mat === mats.glass || mat === mats.glow) return;
  object.updateMatrix();
  geo.applyMatrix4(object.matrix);
  const data = geo.attributes.position,
    verts = [];
  for (let j = 0; j < data.count; j++)
    verts.push([data.getX(j), -data.getZ(j), data.getY(j)]);
  geometry.push([
    Object.keys(mats).find((k) => mats[k] === mat),
    verts,
    Array.from(geo.index.array),
  ]);
}
function box(mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
  const obj = new T.Object3D();
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz, "YXZ");
  capture(mat, new T.BoxGeometry(w, h, d), obj);
}
function rod(mat, a, b, t) {
  const u = new T.Vector3(...a),
    v = new T.Vector3(...b),
    obj = new T.Object3D();
  obj.position.lerpVectors(u, v, 0.5);
  const len = u.distanceTo(v);
  obj.quaternion.setFromUnitVectors(
    new T.Vector3(0, 1, 0),
    v.sub(u).normalize(),
  );
  capture(mat, new T.CylinderGeometry(t, t, len, 10), obj);
}
function frame(i, x, z, yaw, width, y = 1.75, tilt = 0) {
  box(
    mats.stone,
    x,
    y,
    z,
    width + 0.145,
    (width * 720) / 1024 + 0.145,
    0.116,
    yaw,
    tilt,
  );
}
function plinth(i, x, z, w, yaw = 0) {
  const g = new T.BoxGeometry(w - 0.23, 1, 1.02),
    v = g.attributes.position;
  for (let j = 0; j < v.count; j++)
    v.setY(j, v.getY(j) > 0 ? 1.08 - v.getZ(j) / Math.tan(1.02) : 0);
  const o = new T.Object3D();
  o.position.set(x, 0, z);
  o.rotation.y = yaw;
  capture(mats.stone, g, o);
  frame(i, x, z, yaw, w, 1.14, -1.02);
}
const noop = () => {};
modernHall(
  layout.rooms.find((r) => r.id === "gdp"),
  { box, rod, light: noop, label: noop, shadow: noop, block: noop },
  frame,
  plinth,
  layout.opening,
);
writeFileSync(".bakes/furnish.json", JSON.stringify(geometry));
console.log(geometry.length, "furnishings");
