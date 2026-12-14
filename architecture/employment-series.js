// These pinned Working Questions exports have only ISO dates and numeric
// fields. Reject other layouts rather than guessing the column or vintage.
export function series(csv, field, vintage) {
  const [head, ...rows] = csv.trim().split(/\r?\n/);
  const names = head.split(",");
  const index = names.indexOf(field);
  if (names[0] !== "date" || index < 1)
    throw Error("Missing Employment field " + field);
  const result = rows.map((line) => {
    const cells = line.split(",");
    const date = cells[0];
    if (
      cells.length !== names.length ||
      !/^\d{4}-(0[1-9]|1[012])-01$/.test(date)
    )
      throw Error("Unexpected Employment row " + date);
    const raw = cells[index];
    const value = raw === "" || raw === "NA" ? null : Number(raw);
    if (
      value !== null &&
      (!Number.isFinite(value) ||
        (field === "epop_pct" && (value < 0 || value > 100)))
    )
      throw Error("Invalid observation " + date);
    return {
      date,
      value,
      serial: Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)),
    };
  });
  if (
    !result.length ||
    result.at(-1).date.slice(0, 7) !== vintage ||
    result.some((p, i) => i && p.serial !== result[i - 1].serial + 1)
  )
    throw Error("Check Employment calendar and vintage for " + field);
  return result;
}

// The release CSV is in thousands. Revisions can be zero or negative,
// so only an absent estimate permits fallback to the prior release.
export function latestPayroll(csv, vintage) {
  const [first, second, third] = ["sa_1st", "sa_2nd", "sa_3rd"].map((field) =>
    series(csv, field, vintage),
  );
  return first.map((p, i) => ({
    ...p,
    value: third[i].value ?? second[i].value ?? p.value,
  }));
}
