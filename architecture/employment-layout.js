// Retain the original court frontage and the baked prototype on disk.
// The cross hall starts beyond the back wall of the entrance (local z=16).
export const hall = {
  width: 32,
  throat: 18,
  depth: 44,
  floor: -2.1,
  deck: 1.5,
  edge: 11.5,
  stairFoot: 5.25,
  stairWidth: 5.6,
  center: 31,
  tableWidth: 5.6,
  tableDepth: 3.65,
  spring: 12,
  crown: 19,
  descent: 12,
};
export function setEmployment(room, catalog) {
  const h = hall;
  room.hall = h;
  room.d = h.depth;
  room.view = [0, 13.1, 0, 32, 5.45];
  room.flights = [[0, h.descent, room.w, h.throat - h.descent, 0, h.floor, 14]];
  delete room.pit;
  room.history = { series: "UNRATE", wall: [0, 6.5, 20.6, 9.3] };
  room.lab = catalog.lab;
  room.vintage = catalog.edition.reference_month;
  room.mounts = Array.from({ length: 20 }, (_, i) => {
    const id = "jobs-" + (i + 1),
      item = catalog.mounts[id];
    if (item === null) return { id, vacant: true };
    if (!item?.imageUrl || !item.csvUrl)
      throw Error("Incomplete Employment mount " + id);
    return { id, ...item };
  });
  const byId = new Map(room.mounts.map((a) => [a.id, a]));
  room.charts = Object.keys(catalog.mounts)
    .map((id) => byId.get(id))
    .filter((a) => !a.vacant);
}

export function employmentGround(r, u, v, height) {
  const h = r.hall,
    x = Math.abs(u),
    dz = Math.abs(v - h.center);
  if (v < h.throat + 0.56 && x > r.w / 2 - 0.57) return null;
  if (v < h.throat)
    return h.floor * Math.max(0, (v - h.descent) / (h.throat - h.descent));
  if (x < h.tableWidth / 2 + 0.25 && dz < h.tableDepth / 2 + 0.25) return null;
  if (x >= h.stairFoot && x <= h.edge && dz < h.stairWidth / 2 + 0.24) {
    if (dz > h.stairWidth / 2 - 0.25) return null;
    return (
      h.floor +
      ((h.deck - h.floor) * (x - h.stairFoot)) / (h.edge - h.stairFoot)
    );
  }
  if (height > h.floor + 1) {
    if (x < h.edge + 0.23 && dz > h.stairWidth / 2 - 0.25) return null;
    return x >= h.edge && v > h.throat + 0.45 ? h.deck : null;
  }
  if (x > h.edge - 0.26 && dz < h.stairWidth / 2 + 0.24) return null;
  if (
    Math.abs(x - h.edge) < 0.47 &&
    [21.25, 24.5, 37.5, 40.75].some((z) => Math.abs(v - z) < 0.48)
  )
    return null;
  return h.floor;
}
