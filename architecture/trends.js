// Each window includes Q1 of the first year through Q4 of the last.
// OLS in logs with a free intercept. Keep the fitted level at the break.
export function fitTrend(values, start, first, last) {
  const from = (first - start) * 4,
    through = (last - start) * 4 + 3;
  const n = through - from + 1,
    center = (from + through) / 2;
  let sum = 0,
    cov = 0,
    ss = 0;
  for (let t = from; t <= through; t++) {
    if (!Number.isFinite(values[t]) || values[t] <= 0)
      throw Error(
        "Missing GDP observation in trend window " + first + "-" + last,
      );
    const log = Math.log(values[t]);
    sum += log;
    cov += (t - center) * log;
    ss += (t - center) ** 2;
  }
  const slope = cov / ss;
  return {
    first,
    last,
    from,
    through,
    annual: 100 * Math.expm1(slope * 4),
    level: (t) => Math.exp(sum / n + slope * (t - center)),
  };
}
