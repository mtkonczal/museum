import * as T from "three";
import { surface } from "../architecture/edition.js";
export function snapshot(scene, rooms, id) {
  const room = rooms.find((r) => r.id === id);
  const root = room?.group ?? scene;
  scene.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const mesh = [],
    lights = [];
  const groups = new Set(rooms.map((r) => r.group));
  function collect(o, neighbor = false) {
    if (o.userData.previewOnly || o.userData.monthlyWall) return;
    if (o.isRectAreaLight && !neighbor)
      lights.push([
        ...o.position.toArray(),
        o.width,
        o.height,
        o.userData.fullIntensity ?? o.intensity,
      ]);
    if (o.isMesh) {
      const mat = o.material;
      if (
        mat.transparent ||
        mat.isMeshBasicMaterial ||
        o.userData.labor ||
        o.isWater ||
        o.isReflector
      )
        return;
      const key = neighbor ? null : surface(id, o, root);
      const g = o.geometry,
        p = g.attributes.position;
      if (!key && p.count > 3000) return;
      const indices = g.index
        ? Array.from(g.index.array)
        : Array.from({ length: p.count }, (_, i) => i);
      const world = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld);
      const m = new T.Matrix4(),
        v = new T.Vector3();
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(i, m);
          m.premultiply(world);
        } else m.copy(world);
        const points = [];
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j).applyMatrix4(m);
          points.push([v.x, -v.z, v.y].map((n) => Number(n.toFixed(5))));
        }
        mesh.push([key || null, points, indices]);
      }
    }
    for (const child of o.children)
      collect(child, neighbor || groups.has(child));
  }
  collect(root);
  return JSON.stringify({ id, lights, mesh });
}
