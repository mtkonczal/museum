import * as T from "three";
import { mats as m, canvas, basic, ink, standard, random } from "../materials";
const cube = new T.BoxGeometry(),
  stick = new T.CylinderGeometry(1, 1, 1, 10),
  dot = new T.CircleGeometry(1, 20),
  panel = new T.PlaneGeometry();
const scratch = new T.Object3D(),
  up = new T.Vector3(0, 1, 0);
export const v = (...p) => new T.Vector3(...p);
const shade = canvas(64, 128),
  fade = shade.createLinearGradient(0, 0, 0, 128);
fade.addColorStop(0, "#24150800");
fade.addColorStop(0.75, "#24150822");
fade.addColorStop(1, "#24150899");
shade.fillStyle = fade;
shade.fillRect(0, 0, 64, 128);
const ao = basic(0xffffff, {
  map: new T.CanvasTexture(shade.canvas),
  transparent: true,
  depthWrite: false,
  side: 2,
});
const contact = canvas(128, 128),
  gradient = contact.createRadialGradient(64, 64, 2, 64, 64, 64);
gradient.addColorStop(0, "rgba(32,16,4,.68)");
gradient.addColorStop(0.54, "rgba(37,15,3,.36)");
gradient.addColorStop(1, "rgba(30,18,9,0)");
contact.fillStyle = gradient;
contact.fillRect(0, 0, 128, 128);
const base = basic(0xffffff, {
  map: new T.CanvasTexture(contact.canvas),
  transparent: true,
  depthWrite: false,
  side: 2,
});
export function kit(group, renderer, r) {
  const batches = new Map();
  function add(g, mat, x, y, z) {
    const obj = new T.Mesh(g, mat);
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function seat(x, z, w, d, yaw = 0, y = 0, twoSided = false) {
    const place = { x, z, w, d, y, yaw, twoSided };
    (r.seats ??= []).push(place);
    return place;
  }
  function batch(geo, mat, place) {
    scratch.updateMatrix();
    let key = geo.uuid + mat.uuid;
    if (!batches.has(key)) batches.set(key, { geo, mat, arr: [] });
    const batch = batches.get(key);
    if (place) (batch.seats ??= [])[batch.arr.length] = place;
    batch.arr.push(scratch.matrix.clone());
  }
  function box(mat, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, place) {
    scratch.position.set(x, y, z);
    scratch.scale.set(w, h, d);
    scratch.rotation.set(rx, ry, rz, "YXZ");
    batch(cube, mat, place);
  }
  // A flat disc facing yaw, for markings printed on a surface.
  function disc(mat, x, y, z, radius, yaw = 0) {
    scratch.position.set(x, y, z);
    scratch.scale.set(radius, radius, 1);
    scratch.rotation.set(0, yaw, 0, "YXZ");
    batch(dot, mat);
  }
  function rod(mat, a, b, t = 0.03) {
    let A = v(...a),
      B = v(...b);
    scratch.position.lerpVectors(A, B, 0.5);
    scratch.scale.set(t, A.distanceTo(B), t);
    scratch.quaternion.setFromUnitVectors(up, B.sub(A).normalize());
    batch(stick, mat);
  }
  function finish() {
    for (const { geo, mat, arr, seats } of batches.values()) {
      const o = new T.InstancedMesh(geo, mat, arr.length);
      arr.forEach((a, i) => o.setMatrixAt(i, a));
      if (seats) o.userData.seats = seats;
      o.castShadow =
        !mat.transparent && !mat.isMeshBasicMaterial && !mat.userData.noShadow;
      o.receiveShadow = true;
      group.add(o);
    }
  }
  function plane(mat, x, y, z, w, h, yaw = 0, tilt = 0) {
    const o = add(panel, mat, x, y, z);
    o.scale.set(w, h, 1);
    o.rotation.set(tilt, yaw, 0, "YXZ");
    return o;
  }
  function label(str, x, y, z, w, h, yaw = 0, color = "#35291f") {
    const ctx = canvas(2048, Math.round((2048 * h) / w));
    ctx.fillStyle = color;
    ctx.font =
      "600 " +
      Math.round(ctx.canvas.height * 0.69) +
      (r.pit || r.id === "gdp" ? "px Georgia" : "px Helvetica");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(str, 1024, ctx.canvas.height * 0.53, 2020);
    plane(
      basic(0xffffff, {
        map: ink(ctx, renderer),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      x,
      y,
      z,
      w,
      h,
      yaw,
    );
  }
  function shade(x, z, w, d, y = 0) {
    plane(base, x, y + 0.036, z, w, d, 0, -Math.PI / 2);
  }
  function shadow(x, z, w, d, y = 0) {
    shade(x, z, w * 1.55 + 0.8, d * 1.55 + 0.8, y);
    for (let s of [-1, 1]) {
      plane(
        ao,
        x,
        y + 0.032,
        z + s * (d / 2 + 0.17),
        w + 0.06,
        0.34,
        s > 0 ? Math.PI : 0,
        -Math.PI / 2,
      );
      plane(
        ao,
        x + s * (w / 2 + 0.17),
        y + 0.034,
        z,
        d,
        0.34,
        (-s * Math.PI) / 2,
        -Math.PI / 2,
      );
    }
  }
  function block(x, z, w, d) {
    r.blocks.push([x, z, w, d]);
  }
  function light(x, y, z, w, h, p = 3, color = 0xfff4de) {
    const o = new T.RectAreaLight(color, p, w, h);
    o.position.set(x, y, z);
    o.rotation.x = -Math.PI / 2;
    group.add(o);
    o.visible = false; // Activated with the other room lights on the next frame.
    r.lights.push(o);
  }
  return {
    seat,
    shade,
    addMesh: (o) => group.add(o),
    box,
    rod,
    disc,
    add,
    plane,
    label,
    shadow,
    finish,
    block,
    light,
  };
}
