// The brass line alone encodes the monthly observations. Calendar time
// continues through missing values and the reserved years on the right.
export function calendar(data) {
  const { series, start, reference_month, rates } = data;
  if (
    series !== "CUUR0000SA0" ||
    start !== "1965-01" ||
    !Array.isArray(rates) ||
    !rates.length
  )
    throw Error("Expected monthly all-items US CPI-U from January 1965");
  const end = 1965 + Math.floor((rates.length - 1) / 12);
  const month = ((rates.length - 1) % 12) + 1;
  if (
    reference_month !== end + "-" + String(month).padStart(2, "0") ||
    rates.some((v) => v !== null && !Number.isFinite(v))
  )
    throw Error("Invalid CPI calendar");
  const first = Math.max(1965, end - 69);
  const visible = rates.slice((first - 1965) * 12);
  const years = Array.from({ length: end - first + 1 }, (_, i) => ({
    year: first + i,
    values: visible.slice(i * 12, i * 12 + 12),
  }));
  const floor = Math.min(-2, Math.floor(Math.min(...visible)));
  const ceiling = Math.max(15, Math.ceil(Math.max(...visible) / 5) * 5);
  return { years, first, end, month, visible, floor, ceiling };
}
