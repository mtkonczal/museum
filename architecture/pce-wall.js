import * as T from "three";
import { mats as m, basic, canvas, ink } from "../materials";

// Data-driven, wall-inscribed PCE Inflation Breakdown mounted directly on the
// board-formed concrete wall under the GDP ground-floor stairs (no white poster).
// To update for a new release, edit public/exhibits/pce-inflation-wall.json.
export async function installPceInflationWall(room, k, renderer) {
  const response = await fetch("./exhibits/pce-inflation-wall.json", {
    cache: "no-cache",
  });
  if (!response.ok) return;
  const data = await response.json();

  // Wall-space placement on GDP's +X concrete wall (x = 9.50, facing -X).
  // Centered under the flat walnut soffit (z = 0..5), clear of the z = 0 glass
  // corner and sloping stair stringer beyond z = 6.
  const wallX = 9.5;
  const centerZ = 3.55;
  const centerY = 2.02;
  const W = 5.85; // spans z = 0.625 .. 6.475
  const H = 3.12; // spans y = 0.46 .. 3.58

  const cw = 3072;
  const ch = Math.round((cw * H) / W); // 1638
  const ctx = canvas(cw, ch);
  ctx.clearRect(0, 0, cw, ch);

  const px = (nx) => nx * cw;
  const py = (ny) => ny * ch;
  const toWallZ = (nx) => centerZ - W / 2 + nx * W;
  const toWallY = (ny) => centerY + H / 2 - ny * H;

  const padL = 0.015;
  const padR = 0.985;
  const maxTextW = px(padR - padL);
  const ruleW = W * (padR - padL);
  const ruleMidZ = toWallZ((padL + padR) / 2);

  const shadowText = (text, x, y, color, blur = 5, ox = 2, oy = 3, maxW = undefined) => {
    ctx.save();
    ctx.shadowColor = "rgba(16, 10, 5, 0.82)";
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
    ctx.fillStyle = color;
    if (maxW !== undefined) ctx.fillText(text, x, y, maxW);
    else ctx.fillText(text, x, y);
    ctx.restore();
  };

  // 1. Physical short brushed-brass accent bar top-left above title
  const brassBarMat = m.brass;
  const bronzeBarMat = m.bronze;
  k.box(
    brassBarMat,
    wallX - 0.016,
    toWallY(0.022),
    toWallZ(padL + 0.038),
    0.028,
    0.026,
    0.46,
  );

  // 2. Title & subtitle inscribed directly onto concrete
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = '600 84px Georgia, "Times New Roman", serif';
  shadowText(data.title, px(padL), py(0.095), "#f7ebd2", 8, 3, 4, maxTextW);

  ctx.font =
    '400 46px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
  shadowText(data.subtitle, px(padL), py(0.14), "#dfd0b3", 5, 2, 2, maxTextW);

  // 3. Column layout (category left, 6 right-aligned tabular numeric columns)
  const colEdges = [0.39, 0.495, 0.60, 0.705, 0.805, 0.892, padR];
  const headerTop = 0.175;
  const headerBot = 0.28;
  const headerMidY = toWallY((headerTop + headerBot) / 2);
  const headerH = H * (headerBot - headerTop);

  // Physical dark cast-bronze lintel bar behind column headers + thin brass edge reveals
  k.box(
    bronzeBarMat,
    wallX - 0.02,
    headerMidY,
    ruleMidZ,
    0.036,
    headerH,
    ruleW,
  );
  k.box(
    brassBarMat,
    wallX - 0.032,
    toWallY(headerTop),
    ruleMidZ,
    0.02,
    0.014,
    ruleW,
  );
  k.box(
    brassBarMat,
    wallX - 0.032,
    toWallY(headerBot),
    ruleMidZ,
    0.02,
    0.014,
    ruleW,
  );

  // Column headers wrapped neatly onto 2 crisp lines
  const headerLabels = (data.columns || []).map((c) => {
    if (c === "Past 1 Month") return ["Past 1", "Month"];
    if (c === "Past 3 Months") return ["Past 3", "Months"];
    if (c === "Past 6 Months") return ["Past 6", "Months"];
    if (c === "2026 (So far)") return ["2026", "(So far)"];
    if (c === "2018–2019" || c === "2018-2019") return ["2018–", "2019"];
    return [c];
  });

  ctx.textBaseline = "middle";
  ctx.font =
    '600 48px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.textAlign = "left";
  shadowText("CATEGORY", px(padL + 0.014), py((headerTop + headerBot) / 2), "#fff1d4", 4, 1, 2);

  ctx.textAlign = "right";
  headerLabels.forEach((lines, idx) => {
    const rx = px(colEdges[idx + 1] - 0.008);
    if (lines.length === 1) {
      shadowText(lines[0], rx, py((headerTop + headerBot) / 2), "#fff1d4", 4, 1, 2);
    } else {
      shadowText(lines[0], rx, py(headerTop + 0.034), "#fff1d4", 4, 1, 2);
      shadowText(lines[1], rx, py(headerBot - 0.032), "#fff1d4", 4, 1, 2);
    }
  });

  // 4. Table sections & rows (taller vertical rhythm for high readability)
  let y = 0.326;
  const sectionGap = 0.026;
  const totalRowH = 0.094;
  const rowH = 0.088;

  for (const section of data.sections || []) {
    // Tracked uppercase section kicker
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.font =
      '600 35px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
    shadowText(
      (section.label || "").toUpperCase().split("").join(" "),
      px(padL + 0.004),
      py(y),
      "#d4b986",
      4,
      1,
      2,
    );
    const ruleNy = y + 0.014;
    k.box(
      bronzeBarMat,
      wallX - 0.012,
      toWallY(ruleNy),
      ruleMidZ,
      0.014,
      0.009,
      ruleW,
    );
    y += sectionGap;

    for (let rIdx = 0; rIdx < (section.rows || []).length; rIdx++) {
      const row = section.rows[rIdx];
      const step = row.emphasis ? totalRowH : rowH;
      const midNy = y + step * 0.45;

      ctx.textBaseline = "middle";
      if (row.emphasis) {
        ctx.textAlign = "left";
        ctx.font = '700 66px Georgia, "Times New Roman", serif';
        shadowText(row.category, px(padL + 0.006), py(midNy), "#fff1cf", 7, 3, 4);

        ctx.textAlign = "right";
        ctx.font =
          '700 64px "SF Mono", "Helvetica Neue", Helvetica, Arial, sans-serif';
        (row.values || []).forEach((val, idx) => {
          shadowText(val, px(colEdges[idx + 1] - 0.008), py(midNy), "#fff1cf", 7, 3, 4);
        });

        // Physical inlaid brushed-brass double ledger rule under Total row
        const b1 = y + step - 0.004;
        k.box(
          brassBarMat,
          wallX - 0.018,
          toWallY(b1),
          ruleMidZ,
          0.022,
          0.016,
          ruleW,
        );
        k.box(
          brassBarMat,
          wallX - 0.018,
          toWallY(b1 + 0.014),
          ruleMidZ,
          0.022,
          0.009,
          ruleW,
        );
        y += step + 0.056;
      } else {
        ctx.textAlign = "left";
        ctx.font = '500 60px Georgia, "Times New Roman", serif';
        shadowText(row.category, px(padL + 0.006), py(midNy), "#f4e8cf", 6, 2, 3);

        ctx.textAlign = "right";
        ctx.font =
          '600 60px "SF Mono", "Helvetica Neue", Helvetica, Arial, sans-serif';
        (row.values || []).forEach((val, idx) => {
          const isNeg = typeof val === "string" && (val.startsWith("−") || val.startsWith("-"));
          const col = isNeg ? "#dfc79e" : "#f7ecd7";
          shadowText(val, px(colEdges[idx + 1] - 0.008), py(midNy), col, 6, 2, 3);
        });

        // Subtle thin cast-bronze row rule
        const lineNy = y + step - 0.004;
        k.box(
          bronzeBarMat,
          wallX - 0.01,
          toWallY(lineNy),
          ruleMidZ,
          0.012,
          0.008,
          ruleW,
        );
        y += step;
      }
    }
  }

  // 5. Source footnote with generous breathing room below the final row
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font =
    '400 35px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';
  shadowText(data.source || "", px(padL), py(0.966), "#cbb898", 4, 1, 2, maxTextW);

  // Transparent inscription plane placed cleanly proud of the bronze lintel face (9.462)
  const tex = ink(ctx, renderer);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const mat = basic(0xffffff, {
    map: tex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = k.plane(mat, wallX - 0.045, centerY, centerZ, W, H, -Math.PI / 2);
  mesh.name = "pceInflationWall";
  mesh.raycast = () => {};

  // Slim overhead dark-bronze picture-rail graze fixture kept cleanly short of
  // the z = 5.0 deck fascia beam (spans z = 0.70 .. 4.75 under the flat walnut soffit).
  k.box(bronzeBarMat, 8.95, 3.74, 2.725, 0.14, 0.055, 4.05);
  k.box(m.glow, 8.95, 3.71, 2.725, 0.055, 0.02, 3.9);
  k.light(8.4, 3.62, centerZ, 1.4, 5.4, 2.0, 0xffe8c4);
}
