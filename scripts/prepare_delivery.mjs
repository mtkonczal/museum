// Produce only distance previews in dist. Published chart PNGs and CSVs
// remain byte-for-byte identical to the frozen exhibits.
import sharp from "sharp";
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const target = join(dist, "nearby");
await mkdir(target, { recursive: true });
const previews = {};
for (const id of ["gdp", "jobs", "pce", "cpi", "study", "eci", "jolts"]) {
  const { mounts } = JSON.parse(
    await readFile(join(dist, "exhibits", id + ".json"), "utf8"),
  );
  for (const item of Object.values(mounts)) {
    if (!item?.imageUrl) continue;
    const bytes = await sharp(join(dist, item.imageUrl))
      .resize(192)
      .webp({ quality: 80 })
      .toBuffer();
    previews[item.imageUrl] =
      "data:image/webp;base64," + bytes.toString("base64");
  }
}
await writeFile(join(target, "prints.json"), JSON.stringify(previews));
for (const path of [
  "gdp",
  "shell/20261213-014043/jobs",
  "shell/20261213-014043/cpi",
  "shell/20261223-003500/study",
  "shell/20261223-003500/eci",
  "shell/20261223-003500/jolts",
  "atrium/oak-color",
  "atrium/oak-normal",
  "atrium/oak-rough",
]) {
  await sharp(join(dist, path + ".jpg"))
    .resize(384)
    .webp({ quality: 85 })
    .toFile(join(target, path.split("/").pop() + ".webp"));
}
// Procedural materials only sample green. Keep every sample at native resolution.
for (const name of [
  "oak_veneer_01",
  "natural_walnut_veneer",
  "wood_textured_concrete",
]) {
  await sharp(join(dist, name + ".jpg"))
    .extractChannel(1)
    .webp({ lossless: true })
    .toFile(join(target, name + ".webp"));
}
// Only remove known retired assets from the disposable build output.
const retired = [
  "chicago.png",
  "promontory-point.png",
  "lake-horizon.png",
  "herringbone_parquet.jpg",
];
for (const ext of [".jpg", ".glb"]) {
  for (const id of ["eci", "pce", "study", "jolts", "jobs"])
    retired.push(id + ext);
  for (const id of ["eci", "pce", "study", "jolts", "court"])
    retired.push("shell/20261213-014043/" + id + ext);
}
for (const path of retired)
  await unlink(join(dist, path)).catch((e) => {
    if (e.code !== "ENOENT") throw e;
  });

// The roller coaster's own address: the same museum, with its own preview card.
// The base keeps every path pointing at the site's root.
const site = "https://museum.workingmacro.org/";
let page = await readFile(join(dist, "index.html"), "utf8");
const swap = (from, to) => {
  if (!page.match(from)) throw Error(`coaster page: nothing matches ${from}`);
  page = page.replace(from, () => to);
};
const title = "The Wealth Inequality Roller Coaster",
  about =
    "Ride up the 2025 U.S. wealth distribution, over the East River. The median family's bar is as tall as an adult. The top 1% average is 1,009 feet up.",
  alt =
    "Looking down on Midtown Manhattan and the East River from the ride, high above the water.",
  image = site + "coaster/card.jpg";
swap(/<head>/, '<head>\n    <base href="../" />');
swap(/<title>[^<]*<\/title>/, `<title>${title} | Working Macro Museum</title>`);
swap(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${site}coaster/" />`);
for (const [key, value] of [
  ["description", about],
  ["og:title", title],
  ["og:description", about],
  ["og:url", site + "coaster/"],
  ["og:image", image],
  ["og:image:alt", alt],
  ["twitter:title", title],
  ["twitter:description", about],
  ["twitter:image", image],
  ["twitter:image:alt", alt],
]) {
  const kind = key.startsWith("og:") ? "property" : "name";
  swap(
    new RegExp(`<meta\\s+${kind}="${key}"[^>]*>`),
    `<meta ${kind}="${key}" content="${value}" />`,
  );
}
await writeFile(join(dist, "coaster/index.html"), page);
