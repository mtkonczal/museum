import * as T from "three";
import { profile } from "./profile";
import { WINTER, patchWinterSnow } from "./architecture/winter";
export const loader = new T.TextureLoader();
export const standard = (color, o = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.7, ...o });
export const basic = (color, o = {}) =>
  new T.MeshBasicMaterial({ color, ...o });
export const mats = {
  iron: standard(0x293831, { metalness: 0.55 }),
  bronze: standard(0x584437, { metalness: 0.68, roughness: 0.38 }),
  brass: standard(0xc49a53, { metalness: 0.76, roughness: 0.31 }),
  silver: standard(0xb7b4aa, { metalness: 0.65 }),
  glass: standard(0xc1e2ea, {
    transparent: true,
    opacity: 0.105,
    roughness: 0.08,
    metalness: 0.38,
    side: 2,
    depthWrite: false,
  }),
  sky: basic(0xfffbef, { side: 2 }),
  glow: basic(0xffdb98),
  dark: standard(0x30271f),
};
if (WINTER) patchWinterSnow(mats.iron, 0.72, "iron");
let seed = 318;
export function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
export function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d");
}
export function ink(ctx, renderer) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = Math.min(
    profile.maxAnisotropy,
    renderer.capabilities.getMaxAnisotropy(),
  );
  return t;
}
export async function surfaces() {
  const data = [
    ["stone", "marble_01", [216, 194, 165], 4, 2],
    ["cement", "wood_textured_concrete", [174, 168, 158], 3, 3],
    ["floor", "marble_01", [205, 187, 164], 4, 4],
    ["walnut", "natural_walnut_veneer", [97, 61, 39], 2, 2],
    ["ash", "oak_veneer_01", [212, 186, 156], 1.9, 4],
    ["oak", "oak_veneer_01", [187, 148, 104], 2, 2],
  ];
  await Promise.all(
    data.map(async ([key, file, rgb, w, h]) => {
      const n = profile.surfaceSize,
        scale = 1024 / n,
        c = canvas(n, n),
        b = canvas(n, n),
        r = canvas(n, n),
        im = await new T.ImageLoader().loadAsync(
          import.meta.env.PROD && file !== "marble_01"
            ? "./nearby/" + file + ".webp"
            : "./" + file + ".jpg",
        );
      c.drawImage(im, 0, 0, n, n);
      const pic = c.getImageData(0, 0, n, n),
        p = pic.data,
        height = b.createImageData(n, n),
        rough = r.createImageData(n, n);
      let avg = 0;
      for (let i = 0; i < p.length; i += 4) avg += p[i + 1] / (n * n);
      const stone = key === "stone" || key === "floor",
        wood = ["walnut", "oak", "ash"].includes(key);
      for (let y = 0; y < n; y++) {
        const sy = y * scale;
        const vein = stone
          ? Math.sin(sy * 0.32) * 1.7 + Math.sin(sy * 0.054) * 2
          : 0;
        for (let x = 0; x < n; x++) {
          const sx = x * scale;
          const i = (y * n + x) * 4;
          let v =
            (p[i + 1] - avg) * (stone ? 0.52 : wood ? 0.66 : 0.62) +
            vein +
            (random() - 0.5) * 9;
          if (key === "ash") {
            const board = Math.floor(sx / 128);
            v += 8 * Math.sin(board * 3.69);
            if (sx % 128 < 2 * scale || (sy + board * 320) % 1024 < 2 * scale)
              v -= 58;
          }
          if (stone && random() < 0.013) v -= random() * 58;
          if (key === "cement") {
            const d = Math.hypot((sx % 256) - 128, (sy % 256) - 128);
            if (d < 7) v -= d < 5 ? 90 : 28;
            if (sy % 64 < scale) v -= 24;
          }
          if (
            !wood &&
            (sx % 512 < 2 * scale ||
              sy % (key === "floor" ? 256 : 512) < 2 * scale)
          )
            v -= 44;
          for (let a = 0; a < 3; a++) {
            p[i + a] = rgb[a] + v;
            height.data[i + a] = 128 + v;
            rough.data[i + a] = 165 + v * 1.6;
          }
          height.data[i + 3] = rough.data[i + 3] = 255;
        }
      }
      c.putImageData(pic, 0, 0);
      b.putImageData(height, 0, 0);
      r.putImageData(rough, 0, 0);
      function tex(ctx) {
        const t = new T.CanvasTexture(ctx.canvas);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.repeat.set(1 / w, 1 / h);
        t.anisotropy = Math.min(8, profile.maxAnisotropy);
        return t;
      }
      const map = tex(c);
      map.colorSpace = T.SRGBColorSpace;
      mats[key] = standard(0xffffff, {
        map,
        bumpMap: tex(b),
        roughnessMap: tex(r),
        bumpScale: stone ? 0.008 : 0.018,
        roughness: key === "floor" ? 0.58 : 1,
        side: 2,
      });
      // Keep board grain and form ties in metre units on scaled box instances.
      mats[key].onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
 #ifdef USE_INSTANCING
 vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 span=abs(normal.y)>.5?dims.xz:abs(normal.x)>.5?dims.zy:dims.xy;
 vMapUv*=span; vBumpMapUv*=span; vRoughnessMapUv*=span;
 #endif`,
        );
      };
      if (WINTER) {
        const snowStrength = {
          floor: 0.50,
          stone: 0.74,
          cement: 0.64,
          oak: 0.55,
        }[key];
        if (snowStrength) patchWinterSnow(mats[key], snowStrength, key);
      }
    }),
  );
}

// The baked shells replace every stone, floor and cement box they find in a
// room. A copy keeps the look and stays.
export function own(source) {
  const copy = source.clone();
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.customProgramCacheKey = source.customProgramCacheKey;
  return copy;
}
