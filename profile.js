function detectMobile() {
  if (typeof location !== "undefined") {
    const q = new URLSearchParams(location.search).get("quality");
    if (q === "mobile") return true;
    if (q === "desktop") return false;
  }
  const coarse =
    typeof matchMedia === "function" &&
    matchMedia("(hover: none) and (pointer: coarse)").matches;
  const ua =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  return coarse || ua;
}

const mobile = detectMobile();

export const profile = {
  mobile,
  antialias: !mobile,
  maxPixelRatio: mobile ? 1.25 : 1.6,
  maxPixels: mobile ? 1_200_000 : 2_400_000,
  shadowMapSize: mobile ? 1024 : 4096,
  cityShadowSize: mobile ? 1024 : 4096,
  surfaceSize: mobile ? 512 : 1024,
  maxAnisotropy: mobile ? 4 : Infinity,
  maxTextureDim: mobile ? 1536 : Infinity,
  atriumMaxDim: mobile ? 1024 : Infinity,
  chartScale: mobile ? 1 : 2,
  identityScale: mobile ? 1.5 : 3,
  ceilingWidth: mobile ? 2048 : 4096,
  reliefDensityScale: mobile ? 0.5 : 1,
  floorMirrors: !mobile,
  waterSize: mobile ? [384, 192] : [768, 384],
  riverSize: mobile ? [384, 224] : [768, 448],
  evictInactiveRooms: mobile,
};

/**
 * Downscale an HTMLImageElement or canvas so its longest edge fits within maxDim.
 * Returns a 2D canvas to avoid cross-browser ImageBitmap flipY quirks in WebGL.
 */
export function capImage(image, maxDim) {
  if (!image || !Number.isFinite(maxDim)) return image;
  const w = image.naturalWidth || image.width;
  const h = image.naturalHeight || image.height;
  if (!w || !h || Math.max(w, h) <= maxDim) return image;
  const scale = maxDim / Math.max(w, h);
  const nw = Math.max(1, Math.round(w * scale));
  const nh = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = nw;
  c.height = nh;
  c.getContext("2d").drawImage(image, 0, 0, nw, nh);
  return c;
}

// Direct links to the roller coaster: /coaster/, or ?at=wealth
export const atCoaster =
  /\/coaster\/(index\.html)?$/.test(location.pathname) ||
  new URLSearchParams(location.search).get("at") === "wealth";
