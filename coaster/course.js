// Where the ride goes and what it says, in its own metres: x across the river
// side of the bars, z along them, h above the deck. Angles are museum yaw.
import { bearing } from "./compass";

export const EYE = 1.72;
const LANE = 6.6,
  START = 49.5,
  SPIRE = -49.5;
const DEG = Math.PI / 180,
  FEET = 3.28084;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
export const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const blend = (a, b, k) => ({
  yaw: a.yaw + wrap(b.yaw - a.yaw) * k,
  pitch: mix(a.pitch, b.pitch, k),
});

// Feet and inches below ten feet, whole feet above
export function formatHeight(m) {
  const sign = m < 0 ? "−" : "",
    exact = Math.abs(m) * FEET * 12,
    inches = Math.round(exact);
  if (inches < 1)
    return exact.toFixed(1) === "0.0" ? "0 in" : `${sign}${exact.toFixed(1)} in`;
  if (inches < 12) return `${sign}${inches} in`;
  if (inches < 120)
    return `${sign}${Math.floor(inches / 12)} ft${inches % 12 ? ` ${inches % 12} in` : ""}`;
  return `${sign}${Math.round(exact / 12).toLocaleString("en-US")} ft`;
}
export const money = (v) =>
  `${v < 0 ? "−" : ""}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`;
export const short = (v) =>
  v < 1e6 ? money(Math.round(v / 1e4) * 1e4) : `$${(v / 1e6).toFixed(1)}M`;

export function course(data, museum) {
  const { worth, median, dollarsPerMetre, slices } = data;
  const top1 = data.heights[99],
    top01 = slices.at(-1).height;
  const dollarsAt = (m) => m * dollarsPerMetre;
  // Net worth at percentile p, read between bar averages. The 50 mark is the median itself.
  const worthAt = (p) => {
    const i = clamp(Math.floor(p), 1, 99),
      at = (q) => (q === 50 ? median : worth[q - 1]);
    return mix(at(i), at(i + 1), p - i);
  };
  // Level with the bar beside it, never below the floor
  const trackAt = (p) => ({
    p,
    h: Math.max(0, worthAt(p) / dollarsPerMetre),
    x: mix(LANE, 3, smooth(60, 95, p)),
    z: p <= 90 ? START + 1 - p : START - 89 - 6.8 * ((p - 90) / 10),
  });
  // Distance along the curve from the median to the top 1%, for an even climb
  const climb = [{ ...trackAt(50), d: 0 }];
  for (let i = 1; i <= 2000; i++) {
    const a = climb[i - 1],
      b = trackAt(50 + i / 40);
    climb.push({ ...b, d: a.d + Math.hypot(b.x - a.x, b.h - a.h, b.z - a.z) });
  }
  const climbLength = climb.at(-1).d;
  const climbAt = (d) => {
    let lo = 0,
      hi = climb.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (climb[m].d <= d) lo = m;
      else hi = m;
    }
    return trackAt(
      mix(climb[lo].p, climb[hi].p, (d - climb[lo].d) / (climb[hi].d - climb[lo].d)),
    );
  };

  // Views along the bars, and one over the city: down the length of Manhattan
  const BOARD = { yaw: -312 * DEG, pitch: -9 * DEG },
    ACROSS = { yaw: -254 * DEG, pitch: -15 * DEG },
    DOWNTOWN = { yaw: bearing(214), pitch: -21 * DEG };
  const atSpire = (x, z) => ({
    yaw: Math.atan2(x, z - SPIRE),
    pitch: 20 * DEG,
  });
  // Down at the museum the platform has just left
  const atMuseum = ({ x, z, h }) => {
    const dx = museum.x - x,
      dz = museum.z - z;
    return {
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.max(-80 * DEG, -Math.atan2(h + EYE - museum.h, Math.hypot(dx, dz))),
    };
  };
  // At the top 1% the platform stands 56 m off the bar, far enough to see its slices
  const OUT = { x: 50, z: -75 },
    SPLIT_FOV = 68;
  let startFov = 64;
  const lens = (fov) => (innerWidth < innerHeight ? 68 : fov);
  const stops = [
    { h: worthAt(1) / dollarsPerMetre, money: money(worthAt(1)), place: "Percentile 1", fov: () => startFov },
    { h: EYE, money: money(median), place: "Median", fov: () => lens(60) },
    {
      h: top1,
      money: short(worth[99]),
      place: `Top 1% average. Split into tenths, it runs from ${short(slices[0].worth)} to ${short(slices.at(-1).worth)}.`,
      fov: () => lens(55),
    },
    { h: top01, money: short(slices.at(-1).worth), place: "Top 0.1% average", fov: () => lens(55) },
  ];
  // One shared ramp gives both long legs the same cruise speed, so the longer
  // wait comes only from the larger dollar gap.
  const LEG = [4.5, 4.5, 9],
    legRatio = (top01 - top1) / climbLength,
    RAMP = clamp((LEG[1] * legRatio - LEG[2]) / (legRatio - 1), 0.4, LEG[1] / 2);
  const area = (x) => x * x * x - (x * x * x * x) / 2;
  function climbed(t, dur) {
    if (t <= 0) return 0;
    if (t >= dur) return 1;
    const ramp = Math.min(RAMP, dur / 2);
    const d =
      t < ramp
        ? ramp * area(t / ramp)
        : t <= dur - ramp
          ? t - ramp / 2
          : dur - ramp - ramp * area((dur - t) / ramp);
    return d / (dur - ramp);
  }
  // Up to speed within the first part a, then a long slow-down
  const setOff = (u, a, power) => {
    const g = (u < a ? (u * u) / (2 * a) : u - a / 2) / (1 - a / 2);
    return 1 - Math.pow(Math.max(0, 1 - g), power);
  };
  function legPose(i, u) {
    const a = stops[i],
      b = stops[i + 1];
    if (i === 0)
      return {
        ...trackAt(mix(1, 50, setOff(u, 0.1, 1.8))),
        ...blend(BOARD, ACROSS, smooth(0.35, 1, u)),
        fov: mix(a.fov(), b.fov(), u),
      };
    const done = climbed(u * LEG[i], LEG[i]);
    if (i === 1) {
      const at = climbAt(done * climbLength),
        x = mix(LANE, OUT.x, smooth(0, 1, u)),
        z = at.z + (OUT.z - trackAt(100).z) * smooth(0.1, 1, u),
        spot = { ...at, x, z };
      return {
        ...spot,
        ...blend(
          blend(ACROSS, atMuseum(spot), smooth(0, 0.35, u)),
          atSpire(x, z),
          smooth(0.55, 1, u),
        ),
        fov: mix(a.fov(), SPLIT_FOV, smooth(0.1, 0.7, u)),
      };
    }
    // Drift back in beside the spire while climbing it
    const near = smooth(0.1, 0.9, u),
      top = trackAt(100),
      spot = {
        x: mix(OUT.x, top.x, near),
        z: mix(OUT.z, top.z, near),
        h: mix(a.h, b.h, done),
      };
    return {
      ...spot,
      ...blend(
        blend(atSpire(spot.x, spot.z), atMuseum(spot), smooth(0.12, 0.42, u)),
        DOWNTOWN,
        smooth(0.6, 1, u),
      ),
      fov: mix(SPLIT_FOV, b.fov(), smooth(0.35, 1, u)),
    };
  }
  const SLIDE = 49,
    DROP = top01 - top1;
  function returnPose(u) {
    const left = (DROP + climbLength + SLIDE) * (1 - setOff(u, 0.12, 2.5));
    const spot =
      left > climbLength + SLIDE
        ? { ...trackAt(100), h: top1 + left - climbLength - SLIDE, part: 2 }
        : left > SLIDE
          ? { ...climbAt(left - SLIDE), part: 1 }
          : { ...trackAt(1 + left), part: 0 };
    return {
      ...spot,
      ...blend(
        blend(DOWNTOWN, atMuseum(spot), smooth(0, 0.25, u)),
        BOARD,
        smooth(0.62, 1, u),
      ),
      fov: mix(stops[3].fov(), startFov, smooth(0.2, 0.8, u)),
    };
  }
  // Marks passed on each leg: percentiles on the slide, metres on the climbs.
  // Buildings carry their published heights.
  const marks = [
    [
      { k: 10, name: "First bar above zero", money: money(worthAt(10)), height: "" },
      { k: 50, name: "Median family", money: stops[1].money, height: formatHeight(EYE) },
    ],
    [
      { k: data.meanHeight, name: "Average family" },
      { k: data.top1From / dollarsPerMetre, name: "Entry to the top 1%" },
      { k: 154, name: "UN Secretariat", height: "505 ft" },
      { k: top1, name: "Top 1% average" },
    ],
    [
      { k: 381, name: "Empire State Building roof", height: "1,250 ft" },
      { k: 472, name: "Central Park Tower", height: "1,550 ft" },
      { k: 541, name: "One World Trade Center", height: "1,776 ft" },
      { k: top01, name: "Top 0.1% average" },
    ],
  ].map((leg) =>
    leg.map((m) => ({
      k: m.k,
      cells: [m.name, m.money ?? short(dollarsAt(m.k)), m.height ?? formatHeight(m.k)],
    })),
  );
  // What the panel says at a pose on part 0 (slide), 1 (climb) or 2 (above the top 1%)
  function reading(pose, part) {
    if (part === 0) {
      const v = worthAt(pose.p);
      return [
        v / dollarsPerMetre,
        money(Math.round(v / 100) * 100),
        `Percentile ${Math.round(pose.p)}`,
      ];
    }
    const v = dollarsAt(pose.h);
    return [
      pose.h,
      short(v),
      part === 2
        ? "Above the top 1% average"
        : v < data.top1From
          ? `Percentile ${Math.round(pose.p)}`
          : "Top 1%",
    ];
  }
  return {
    LANE,
    START,
    LEG,
    RETURN: 7,
    names: ["Percentile 1", "Median", "Top 1%", "Top 0.1%"],
    stops,
    marks,
    legPose,
    returnPose,
    stopPose: (at) => (at < 3 ? legPose(at, 0) : legPose(2, 1)),
    reading,
    setStartFov: (fov) => (startFov = fov),
  };
}
