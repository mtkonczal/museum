// Where the ride goes and what it says, in its own metres: x across the river
// side of the bars, z along them, h above the deck. Only the slide along the
// bars has a view of its own. From the median on, visitors look where they like.

export const EYE = 1.72;
const LANE = 6.6,
  START = 49.5;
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

export function course(data) {
  const { worth, median, p90, dollarsPerMetre, slices } = data;
  const top1 = data.heights[99],
    top01 = slices.at(-1).height;
  const dollarsAt = (m) => m * dollarsPerMetre;
  // Net worth at percentile p, read between bar averages. The 50 and 90
  // marks are the median and the 90th percentile themselves.
  const worthAt = (p) => {
    const i = clamp(Math.floor(p), 1, 99),
      at = (q) => (q === 50 ? median : q === 90 ? p90 : worth[q - 1]);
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
  const climbLength = climb.at(-1).d,
    toP90 = climb[1600].d; // 40 points a percentile, from the 50th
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

  const BOARD = { yaw: -312 * DEG, pitch: -9 * DEG },
    ACROSS = { yaw: -254 * DEG, pitch: -15 * DEG };
  // At the top 1% the platform stands 56 m off the bar, far enough to see its slices
  const OUT = { x: 50, z: -75 };
  const stops = [
    { h: worthAt(1) / dollarsPerMetre, money: money(worthAt(1)), place: "Percentile 1" },
    {
      h: EYE,
      money: money(median),
      place: "Median",
      note: `The bottom half hold ${Math.round(data.bottom50Share)}% of all wealth.`,
    },
    {
      h: p90 / dollarsPerMetre,
      money: short(p90),
      place: "Entry to the top 10%",
      note: `The top 10% of families hold ${Math.round(data.top10Share)}% of all wealth.`,
      big: true,
    },
    {
      h: top1,
      money: short(worth[99]),
      place: "Top 1% average",
      note: `Split into tenths: ${short(slices[0].worth)} to ${short(slices.at(-1).worth)}.`,
      big: true,
    },
    { h: top01, money: short(slices.at(-1).worth), place: "Top 0.1% average", big: true },
  ];
  // One shared ramp gives the two long legs the same cruise speed, so the longer
  // wait comes only from the larger dollar gap.
  const LEG = [4.5, 3.5, 4.5, 9],
    legRatio = (top01 - top1) / (climbLength - toP90),
    RAMP = clamp((LEG[2] * legRatio - LEG[3]) / (legRatio - 1), 0.4, LEG[2] / 2);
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
      };
    const done = climbed(u * LEG[i], LEG[i]);
    // Along the bar tops to the 90th percentile, still in the boarding lane
    if (i === 1) return { ...climbAt(done * toP90), x: LANE };
    // Swing out while following the rest
    if (i === 2) {
      const at = climbAt(mix(toP90, climbLength, done));
      return {
        ...at,
        x: mix(LANE, OUT.x, smooth(0, 1, u)),
        z: at.z + (OUT.z - trackAt(100).z) * smooth(0.1, 1, u),
      };
    }
    // Drift back in beside the spire while climbing it
    const near = smooth(0.1, 0.9, u),
      top = trackAt(100);
    return {
      x: mix(OUT.x, top.x, near),
      z: mix(OUT.z, top.z, near),
      h: mix(a.h, b.h, done),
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
    return spot;
  }
  // Marks passed on each leg: percentiles on the slide, metres on the climbs.
  // Buildings carry their published heights. Each leg ends on its own stop, which
  // the headline already shows, so that row is only for screen readers.
  const marks = [
    [
      { k: 10, name: "First bar above zero", money: money(worthAt(10)), height: "" },
      { k: 50, name: "Median family", money: stops[1].money, height: formatHeight(EYE) },
    ],
    [
      { k: data.meanHeight, name: "Average family" },
      { k: p90 / dollarsPerMetre, name: "90th percentile" },
    ],
    [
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
    leg.map((m, i) => ({
      k: m.k,
      own: i === leg.length - 1,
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
    names: ["Percentile 1", "Median", "Top 10%", "Top 1%", "Top 0.1%"],
    stops,
    marks,
    legPose,
    returnPose,
    last: LEG.length,
    // Which kind of reading each leg takes
    part: (leg) => (leg === 0 ? 0 : leg < 3 ? 1 : 2),
    stopPose: (at) => (at < LEG.length ? legPose(at, 0) : legPose(LEG.length - 1, 1)),
    reading,
  };
}
