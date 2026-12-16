// Study-local metres. Each stair descends outward from the upper facade.
export const walkY = -1.8;
export const southEdge = 40;
export const eastEdge = 40;
export const stairs = [
  { x: -5.9, z: southEdge, side: false },
  { x: eastEdge, z: -15.5, side: true },
];
export const run = 3.96;
export const lindens = [
  [4.35, southEdge + 1.6],
  [12.6, southEdge + 1.6],
  [21, southEdge + 1.6],
  [30, southEdge + 1.6],
  [38, southEdge + 1.6],
  [eastEdge + 1.6, 33],
  [eastEdge + 1.6, 25],
  [eastEdge + 1.6, 17],
  [eastEdge + 1.6, 8],
  [eastEdge + 1.6, -1],
  [eastEdge + 1.6, -9.5],
];
export function onWalk(x, z) {
  return (
    (z > southEdge && z <= southEdge + 7.35 && x >= -7.5 && x <= eastEdge + 7.35) ||
    (x > eastEdge && x <= eastEdge + 7.35 && z >= -18 && z <= southEdge)
  );
}
export function walkHeight(x, z) {
  for (const s of stairs) {
    const along = s.side ? x - s.x : z - s.z;
    const across = Math.abs(s.side ? z - s.z : x - s.x);
    if (along > 0 && along < run && across < 1.6)
      return across < 1.05 ? (walkY * along) / run : null;
  }
  // Clearance along the retaining wall, including the inside corner.
  return x < eastEdge + 0.28 && z < southEdge + 0.28 ? null : walkY;
}
