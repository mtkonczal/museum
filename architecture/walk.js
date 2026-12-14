// Study-local metres. Each stair descends outward from the upper facade.
export const walkY = -1.8;
export const stairs = [
  { x: -5.9, z: 31, side: false },
  { x: 34, z: -15.5, side: true },
];
export const run = 3.96;
export const lindens = [
  [4.35, 32.6],
  [12.6, 32.6],
  [21, 32.6],
  [30, 32.6],
  [35.6, 25],
  [35.6, 17],
  [35.6, 8],
  [35.6, -1],
  [35.6, -9.5],
];
export function onWalk(x, z) {
  return (
    (z > 31 && z <= 38.35 && x >= -7.5 && x <= 41.35) ||
    (x > 34 && x <= 41.35 && z >= -18 && z <= 31)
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
  return x < 34.28 && z < 31.28 ? null : walkY;
}
