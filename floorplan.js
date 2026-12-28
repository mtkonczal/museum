import { coaster, lindens } from "./architecture/walk";

const rect = (x, z, w, h, fill = "inherit") =>
  `<rect x="${x - w / 2}" y="${z - h / 2}" width="${w}" height="${h}" fill="${fill}"/>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const tree = (x, z) => `<use href="#linden" x="${x}" y="${z}"/>`;

// Visiting exhibit titles shown on the floor plan, directory, and HUD menu.
export const visitingExhibitsBySpace = {
  terrace: { short: "Yield Curve", caption: ["Yield Curve", 39.5, 46.5] },
  return: { short: "Phillips Curve", caption: ["Phillips|Curve", 45, 6.2] },
};

// The roller coaster runs 110 metres north. Draw it at about a third of its
// length so the galleries keep their size on the page.
const gateZ = -4,
  squeeze = 0.34;
export const planZ = (x, z) => (x > 46 && z < gateZ ? gateZ + (z - gateZ) * squeeze : z);

// Shared destination order for both the floor map directory and the HUD location menu.
export function destinationList(rooms) {
  return [
    { id: "court", name: "Water Court" },
    ...rooms.map((r) => ({ id: r.id, name: r.title })),
    { id: "path", name: "Garden Path" },
    {
      id: "terrace",
      name: "River Terrace",
      exhibit: visitingExhibitsBySpace.terrace.short,
    },
    {
      id: "return",
      name: "East Loggia",
      exhibit: visitingExhibitsBySpace.return.short,
    },
    { id: "walk", name: "River Walk" },
    { id: "wealth", name: "Wealth Inequality Roller Coaster" },
  ];
}

// Paper coordinates follow world metres, including the moving compass marker.
export function floorplan({ rooms, court: c, opening }, travel) {
  const plan = document.getElementById("plan"),
    directory = document.getElementById("directory");
  let drawing = `<defs>
    <pattern id="ripples" width="8" height="2" patternUnits="userSpaceOnUse">
      <path d="M0 1q2 -1 4 0t4 0" fill="none" stroke="#779795" stroke-width=".16"/>
    </pattern>
    <g id="linden" fill="#b1b998" stroke="#576749" stroke-width=".18">
      <circle r="1.35"/><path d="M-1 0h2M0 -1v2M-.7 -.7l1.4 1.4M.7 -.7L-.7 .7"/>
    </g>
  </defs>
  <path fill="url(#ripples)" d="M-70 63.5H61.5V-45H69V69H-70Z"/>
  <g transform="translate(-55 -32)" fill="#284540">
    <text y="-6" font-size="3">N</text>
    <circle r="4" stroke="currentColor" fill="none" stroke-width=".18"/>
    <path d="M0 -5L1.7 3L0 1.8L-1.7 3Z"/>
  </g>
  <text x="-36" y="55" fill="#487575" font-size="3.4" font-style="italic" letter-spacing="1">East River</text>
  <g stroke="#354942" stroke-width=".53" fill="#e4d7bb">`;
  // Keep the full names in the directory and mark the larger spaces in situ.
  const captions = {
    jobs: ["Employment", -51, -11.5],
    court: ["Water Court", 1, 7.8],
    gdp: ["GDP & PCE", 10, -34],
    cpi: ["CPI", -10, -30.5],
    jolts: ["JOLTS", -12, 30],
    eci: ["ECI", 29, 6],
    study: ["Prices &|Productivity", 12, 28.8],
    terrace: visitingExhibitsBySpace.terrace.caption,
    return: visitingExhibitsBySpace.return.caption,
    walk: ["River Walk", 42, 59.0],
    wealth: ["Wealth|Inequality|Roller|Coaster", 41, -27],
  };
  const destinations = [];
  function add(id, name, x, z, body) {
    const exhibit = visitingExhibitsBySpace[id]?.short;
    destinations.push({ id, name, exhibit });
    if (captions[id]) {
      const [title, u, v] = captions[id];
      if (exhibit) {
        body += `<text class="caption" x="${u}" y="${v - 2.8}" stroke="none" fill="#5b6d66" font-size="1.65" font-style="italic">Visiting</text>`;
      }
      title.split("|").forEach((line, i) => {
        body += `<text class="caption" x="${u}" y="${v + 2.8 * i}" stroke="none" fill="#233e37" font-size="2.52">${line}</text>`;
      });
    }
    const label = exhibit ? `${name} — Visiting exhibit: ${exhibit}` : name;
    drawing += `<g data-id="${id}" aria-label="${label}" role="button" tabindex="0">${body}
      <g transform="translate(${x} ${z})" stroke="none">
        <circle r="2.68" fill="#234b43"/>
        <text y="1.02" font-size="3.1" fill="white">${destinations.length}</text>
      </g></g>`;
  }
  add(
    "court",
    "Water Court",
    2,
    0,
    rect(0, 0, 2 * (c.x + c.walk), 2 * (c.z + c.walk)) +
      `<g stroke-width=".14">` +
      repeat(4, (i) => rect(0, 0, 2 * c.x - i, 2 * c.z - i, "#faf4e6")) +
      rect(0, 0, 2 * c.pool[0], 2 * c.pool[1], "#91bcbb") +
      c.stones.map(([x, z]) => rect(x, z, 1.65, 0.85, "#faf4e6")).join("") +
      "</g>",
  );
  for (const r of rooms) {
    const h = r.hall,
      d = h?.throat ?? r.d;
    let body = rect(0, d / 2, r.w, d);
    if (h) {
      body += rect(0, h.center, h.width, h.depth - h.throat);
      body +=
        '<g stroke="none">' +
        rect(0, d, r.w - 0.5, 0.65) +
        rect(0, h.center, 2.65, 1.24, "#977647");
      for (const s of [-1, 1])
        body += repeat(12, (i) =>
          rect(
            s * (h.stairFoot + (i * (h.edge - h.stairFoot)) / 12),
            h.center,
            0.14,
            h.stairWidth,
            "#716653",
          ),
        );
      body += "</g>";
    } else {
      for (const [x, z, w, len] of r.flights ?? [])
        body += repeat(12, (i) =>
          rect(x, z + (i * len) / 12, w, 0.04, "none"),
        ).replaceAll("<rect", '<rect stroke-width=".15"');
      if (r.partition) body += rect(...r.partition, "#746951");
    }
    body +=
      '<g stroke="none">' + rect(r.door, 0, opening, 0.7, "#faf4e6") + "</g>";
    // Keep the badges clear of the visitor arrow at the default arrivals.
    const station = {
      entry: -0.5,
      jobs: 6,
      jolts: 9,
      cpi: 5,
      gdp: 12,
      study: 8,
    };
    const [x, z] = r.world(0, station[r.id] ?? d / 2);
    add(
      r.id,
      r.title,
      x,
      z,
      `<g transform="translate(${r.x} ${r.z}) rotate(${-90 * r.turn})">${body}</g>`,
    );
  }
  add(
    "path",
    "Garden Path",
    0,
    35,
    `<path fill="#d5dcc1" d="M-4 21H4V45H-4V41.5H-16V37.5H-4Z"/>
    <path stroke="#faf4e6" stroke-width="3" fill="none" d="M0 20.6V39.5H5M0 39.5H-15"/>` +
      repeat(3, (i) => tree(-2.65, 24 + i * 4) + tree(2.65, 24 + i * 4)),
  );
  add(
    "terrace",
    "River Terrace",
    26,
    45.2,
    `<path d="M4 36.5H9.4V33H14.6V36.5H52V54H4Z"/>
    <path d="M21.8 42.4V54" stroke-width=".45"/>
    <path stroke="#faf4e6" stroke-width=".8" d="M10.3 33h3.4M4 38v3"/>`,
  );
  add(
    "return",
    "East Loggia",
    45,
    16.5,
    `<path d="M38 36.5V-4H52V36.5"/>
    <path stroke="#faf4e6" stroke-width=".8" d="M38 -1.65v3.3M38.5 36.5h13"/>`,
  );
  add(
    "walk",
    "River Walk",
    28.8,
    58.2,
    `<path fill="#d5dcc1" d="M4.5 54H52V-4H59.4V61.4H4.5Z"/>` +
      lindens.map(([x, z]) => tree(12 + x, 14 + z)).join("") +
      repeat(
        8,
        (i) =>
          `<path stroke-width=".2" d="M5 ${54 + i * 0.5}h2.2M${52 + i * 0.5} -2.6v2.2"/>`,
      ),
  );
  const bars = 12 + coaster.x,
    at = (z) => planZ(bars, 14 + coaster.z + z);
  add(
    "wealth",
    "Wealth Inequality Roller Coaster",
    55.6,
    -12,
    `<path fill="#d5dcc1" d="M${bars - 1.7} -4H59.4V${planZ(bars, 14 + coaster.north)}H${bars - 1.7}Z"/>` +
      `<g stroke-width=".1">` +
      repeat(100, (i) =>
        rect(bars, at(49.5 - i), 2.6, 0.3, i < 9 ? "#b2501a" : i < 90 ? "#4a5057" : "#115e68"),
      ) +
      "</g>",
  );
  plan.innerHTML =
    drawing +
    `</g><path id="you" fill="#ba3921" stroke="white" stroke-width=".42" pointer-events="none" d="M0 -2.45L1.8 1.8L0 1.1L-1.8 1.8Z"/>`;
  destinations.forEach(({ id, name, exhibit }, i) => {
    const room = plan.querySelector(`[data-id="${id}"]`);
    const button = document.createElement("button");
    button.innerHTML = exhibit
      ? `<span>${i + 1}</span><div>${name} <em class="exhibit">· ${exhibit}</em></div>`
      : `<span>${i + 1}</span><div>${name}</div>`;
    directory.append(button);
    button.onclick = room.onclick = () => {
      if (!document.body.dataset.ready) return;
      document.getElementById("map").close();
      travel(
        rooms.find((r) => r.id === id),
        id === "terrace" || id === "return",
        id === "return",
        id === "walk",
        id === "path",
        id === "wealth",
      );
    };
    room.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        button.click();
      }
    };
    for (const [a, b] of [
      [button, room],
      [room, button],
    ]) {
      a.onmouseenter = a.onfocus = () => b.classList.add("lit");
      a.onmouseleave = a.onblur = () => b.classList.remove("lit");
    }
  });
}
