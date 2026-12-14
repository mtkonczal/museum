import { onWalk, walkHeight } from "./architecture/walk";
// Navigation uses the same local metre coordinates as the modeled galleries.
import { employmentGround } from "./architecture/employment-layout";
const extent = (r) => (r.id === "study" ? r.d + 12 : r.d);
const clamp = (a, l, h) => Math.max(l, Math.min(h, a));
function blocked(blocks, x, z) {
  return blocks.some(
    ([u, v, w, d]) =>
      Math.abs(x - u) < w / 2 + 0.24 && Math.abs(z - v) < d / 2 + 0.24,
  );
}
export function geography({ rooms, court: c, opening }) {
  const X = c.x + c.walk,
    Z = c.z + c.walk;
  for (const r of rooms) {
    const a = Math.round(Math.cos((r.turn * Math.PI) / 2)),
      b = Math.round(Math.sin((r.turn * Math.PI) / 2));
    r.world = (x, z) => [r.x + a * x + b * z, r.z - b * x + a * z];
    r.local = (x, z) => [
      a * (x - r.x) - b * (z - r.z),
      b * (x - r.x) + a * (z - r.z),
    ];
  }
  function room(x, z) {
    return rooms.find((r) => {
      let [u, v] = r.local(x, z);
      if (
        r.id === "entry" &&
        v > r.d &&
        v <= 31 &&
        (Math.abs(u) < 4 || (u >= -16 && u <= -4 && Math.abs(v - 25.5) <= 2))
      )
        return true;
      if (
        r.id === "study" &&
        (onWalk(u, v) ||
          (u >= -8 && u <= 34 && v >= 22.5 && v <= 31) ||
          (u > 26 && u <= 34 && v >= -18 && v < 22.5))
      )
        return true;
      return (
        Math.abs(u) < (r.hall && v >= r.hall.throat ? r.hall.width : r.w) / 2 &&
        v > 0 &&
        v <= extent(r)
      );
    });
  }
  function ground(x, z, height = 0) {
    if (Math.abs(x) <= X && Math.abs(z) <= Z) {
      const a = Math.abs(x),
        b = Math.abs(z);
      if (a > X - 0.33 || b > Z - 0.33) {
        if (
          !rooms.some((r) => {
            let [u, v] = r.local(x, z);
            return (
              Math.abs(v) < 0.4 && Math.abs(u - r.door) < opening / 2 - 0.28
            );
          })
        )
          return null;
      }
      if (blocked(c.blocks, x, z)) return null;
      if (a < c.pool[0] && b < c.pool[1]) {
        if (
          !c.stones.some(
            ([u, v]) => Math.abs(x - u) < 0.74 && Math.abs(z - v) < 0.66,
          )
        )
          return null;
        return -c.depth + 0.08;
      }
      return -c.depth * clamp(Math.min(c.x - a, c.z - b) / 2, 0, 1);
    }
    const r = room(x, z);
    if (!r) return null;
    const [u, v] = r.local(x, z);
    if (r.id === "entry" && v >= r.d - 0.36) {
      if (v < 9 && Math.abs(u) > 1.31) return null;
      if (v >= 9 && v < 20.3 && Math.abs(u) > 1.69) return null;
      if (u < -3.43) return u >= -15 && Math.abs(v - 25.5) <= 1.7 ? 0 : null;
      if (v > 30.3 || (u > 3.43 && (v < 24.3 || v > 26.7))) return null;
      return 0;
    }
    if (r.id === "study" && (u >= 8 || v >= 22.5)) {
      if (onWalk(u, v))
        return blocked(r.blocks, u, v) ? null : walkHeight(u, v);
      if (v < -17.6 || (v < 22.5 && u < 26.4 && Math.abs(v + 14) > 1.6))
        return null;
      return blocked(r.blocks, u, v) ? null : 0;
    }
    if (
      Math.abs(u) >
        (r.hall && v >= r.hall.throat ? r.hall.width : r.w) / 2 - 0.43 ||
      (v > extent(r) - 0.36 && !(r.id === "eci" && Math.abs(u) <= 1.6)) ||
      (r.id === "study" && v >= 19 && v < 22.5 && Math.abs(u) > 2.2) ||
      (v < 0.32 && Math.abs(u - r.door) > opening / 2 - 0.28)
    )
      return null;
    if (r.hall) {
      const y = employmentGround(r, u, v, height);
      return y === r.hall.floor && blocked(r.blocks, u, v) ? null : y;
    }
    // Query the surface reachable at the visitor's current elevation. The upper floors overlap the ground plan.
    if (r.pit) {
      const [a, f, g, l, b, h] = r.pit;
      if (v > f && v < b) {
        if (Math.abs(Math.abs(u) - a) < 0.22) return null;
        if (Math.abs(u) < a) {
          if (Math.hypot(u, v - (g + l) / 2) < 1.85) return null;
          return -h * Math.min(1, (v - f) / (g - f), (b - v) / (b - l));
        }
      }
    }
    for (const [x, z, w, d, top, base] of r.flights || []) {
      if (r.pit) break;
      // The upper GDP stair starts a full storey above the passage.
      if (height + 2.1 < base) continue;
      if (v > z && v < z + d && Math.abs(u - x) < w / 2 + 0.18) {
        if (Math.abs(u - x) > w / 2 - 0.18) return null;
        const y = top + ((base - top) * (v - z)) / d;
        if (Math.abs(height - y) < 0.8) return y;
        return null;
      }
    }
    if (r.decks) {
      if (
        height < 1 &&
        r.id === "cpi" &&
        v > 3.95 &&
        v < 6.06 &&
        Math.abs(u + 5.35) < 0.36
      )
        return null;
      if (
        height < 1 &&
        r.id === "gdp" &&
        Math.abs(v - 5) < 0.57 &&
        Math.abs(u - 7.48) < 0.53
      )
        return null;
      const [x, z, w, d] = r.flights[0];
      if (height > 1.2) {
        for (const [y, L, R, F, B] of r.decks) {
          if (Math.abs(y - height) > 0.8 || u < L || u > R || v < F || v > B)
            continue;
          if (
            v <= z &&
            v > z - 0.22 &&
            u > -5.15 &&
            (height > 7 || Math.abs(u - x) > w / 2 - 0.19)
          )
            return null;
          if (
            r.id === "gdp" &&
            v > 4.73 &&
            u > -5.21 &&
            (height > 7 || Math.abs(u - x) > w / 2 - 0.19)
          )
            return null;
          if (v > z && u <= -5 && u > -5.22) return null;
          if (r.id === "gdp" && height > 7 && u > -7.74 && v >= 14 && v < 14.25)
            return null;
          return y;
        }
        return null;
      }
      if (v > z && v < z + d && Math.abs(u - x) < w / 2 + 0.2) return null;
      // Leave both sides of the freestanding exhibit wall accessible.
      if (r.id === "gdp" && u > -5.45 && u < -4.25 && v > 4.73) return null;
    }
    if (blocked(r.blocks, u, v)) return null;
    return 0;
  }
  // Sample segments including elevation so routes cannot cut across railings or stairs.
  function line(a, b) {
    let n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.11) || 1,
      h = a[2];
    for (let i = 1; i <= n; i++) {
      let t = i / n,
        H = ground(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h);
      if (H === null || Math.abs(h - H) > 0.18) return false;
      h = H;
    }
    return Math.abs(h - b[2]) < 0.14;
  }
  function route(start, end) {
    if (line(start, end)) return [end];
    const queue = [start],
      seen = new Set(),
      prev = new Map();
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      if (Math.hypot(p[0] - end[0], p[1] - end[1]) < 0.85 && line(p, end)) {
        let path = [end];
        for (let q = p; q; q = prev.get(q)) path.push(q);
        let result = [];
        for (let j = path.length - 1; j > 0;) {
          let k = 0;
          while (k < j - 1 && !line(path[j], path[k])) k++;
          result.push(path[k]);
          j = k;
        }
        return result;
      }
      for (const [dx, dz] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const x = Math.round(p[0] * 2 + dx) / 2,
          z = Math.round(p[1] * 2 + dz) / 2;
        const h = ground(x, z, p[2]);
        if (h === null || Math.abs(h - p[2]) > 0.45) continue;
        const key = (x + 50) * 1000 + z * 2 + Math.round(h * 10) * 1e6;
        if (seen.has(key)) continue;
        let q = [x, z, h];
        if (!line(p, q)) continue;
        seen.add(key);
        prev.set(q, p);
        queue.push(q);
      }
    }
    return null;
  }
  return { room, ground, route, line };
}
