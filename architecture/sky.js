import * as T from "three";
import { profile, capImage } from "../profile";
import { WINTER } from "./winter";

// A shared, stationary cloud field (still drives East River wave normals and
// serves as the procedural sky fallback if sky-day.webp fails to load).
let seed = 1847;
const pixels = Uint8Array.from({ length: 256 * 256 }, () => {
  seed = (seed * 16807) % 2147483647;
  return seed % 256;
});
const noise = new T.DataTexture(pixels, 256, 256, T.RedFormat);
noise.wrapS = noise.wrapT = T.RepeatWrapping;
noise.magFilter = T.LinearFilter;
noise.minFilter = T.LinearMipmapLinearFilter;
noise.generateMipmaps = true;
noise.needsUpdate = true;
export const cloudNoise = { value: noise };

// 1x1 placeholder keeps WebGL uniforms valid even before/without sky-day.webp.
const placeholderSky = new T.DataTexture(
  new Uint8Array([120, 165, 220, 255]),
  1,
  1,
  T.RGBAFormat,
);
placeholderSky.colorSpace = T.SRGBColorSpace;
placeholderSky.needsUpdate = true;
export const skyMap = { value: placeholderSky };
export const skyReady = { value: 0 };

// Shared by sky, city, water, trees, gallery shells and exhibit paper.
export const dusk = { value: 0 };
// Mid-December sunset over New Jersey: west-south-west, at the horizon.
// World axes run +x south, +z west, as in the skyline data.
export const duskSun = new T.Vector3(0.53, 0.03, 0.85).normalize();
export const daySun = new T.Vector3(0.68, 0.75, -0.42).normalize();

// Peak sun pixel in public/exterior/sky-day.webp (kloofendal_48d_partly_cloudy_puresky)
// reported by scripts/exterior_assets.py: u = 0.5952 -> phi = 3.7398 rad.
const skySunPhi = 3.7398;
const daySunPhi = Math.atan2(daySun.z, daySun.x);
const skyAzimuthOffset = skySunPhi - daySunPhi;

let skyLoadPromise;
export function loadSky() {
  return (skyLoadPromise ??= new T.TextureLoader()
    .loadAsync("./exterior/sky-day.webp")
    .then((tex) => {
      if (Number.isFinite(profile.maxTextureDim) && tex.image) {
        const capped = capImage(tex.image, profile.maxTextureDim);
        if (capped !== tex.image) {
          tex.image = capped;
          tex.needsUpdate = true;
        }
      }
      tex.colorSpace = T.SRGBColorSpace;
      // Disable mipmaps to avoid the 1-pixel wrap seam across atan(d.z, d.x) = ±pi.
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
      tex.magFilter = T.LinearFilter;
      tex.wrapS = T.RepeatWrapping;
      tex.wrapT = T.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      skyMap.value = tex;
      skyReady.value = 1;
      return tex;
    })
    .catch((err) => {
      console.warn("Photographed sky unavailable; using procedural sky.", err);
      skyReady.value = 0;
      return null;
    }));
}

// Reusable GLSL helpers for shaders that already declare cloudNoise and dusk
// (such as facade in river.js) — avoids duplicate uniform declarations.
export const skySampleGLSL = `
uniform sampler2D skyMap;
uniform float skyReady;
const float PI_SKY = 3.14159265;
const vec3 duskSunSky = vec3(${duskSun.toArray().map((n) => n.toFixed(4))});
vec3 sampleDayPhotoSky(vec3 d){
  vec3 dir = normalize(d);
  float u = fract((atan(dir.z, dir.x) + ${skyAzimuthOffset.toFixed(4)}) / (2.0 * PI_SKY));
  // Clamp lower hemisphere so the photo's dark horizon reflection never peeks through.
  float v = asin(clamp(max(dir.y, 0.008), -1.0, 1.0)) / PI_SKY + 0.5;
  vec3 photo = texture2D(skyMap, vec2(u, v)).rgb;
  // Brighten and soften heavy blue saturation so daylight reads crisp and sunlit.
  float luma = dot(photo, vec3(0.299, 0.587, 0.114));
  ${
    WINTER
      ? `photo = clamp(mix(vec3(luma), photo, 0.34) * 1.04 + vec3(0.06, 0.08, 0.10), 0.0, 1.0);
  // Shift toward luminous overcast winter silver-blue zenith and snowy horizon mist.
  vec3 winterZenith = vec3(0.69, 0.75, 0.81);
  photo = mix(photo, winterZenith, 0.42);
  float mist = smoothstep(0.24, 0.0, dir.y);
  return mix(photo, vec3(0.84, 0.88, 0.91), mist * 0.84);`
      : `photo = clamp(mix(vec3(luma), photo, 0.86) * 1.16 + vec3(0.03, 0.04, 0.05), 0.0, 1.0);
  // Blend the lower band smoothly into luminous pale coastal NYC horizon haze.
  float mist = smoothstep(0.16, 0.0, dir.y);
  return mix(photo, vec3(0.76, 0.84, 0.91), mist * 0.72);`
  }
}
vec3 lakeSkyFast(vec3 d){
  vec3 dir = normalize(d);
  vec3 day = skyReady > 0.5
    ? sampleDayPhotoSky(dir)
    : ${
      WINTER
        ? `mix(vec3(0.84, 0.88, 0.91), vec3(0.66, 0.73, 0.80), smoothstep(-0.08, 0.56, dir.y))`
        : `mix(vec3(0.62, 0.79, 0.94), vec3(0.05, 0.27, 0.72), smoothstep(-0.08, 0.56, dir.y))`
    };
  if(dusk <= 0.0) return day;
  vec2 level = normalize(dir.xz + 1e-5);
  float toward = max(0.0, dot(level, normalize(duskSunSky.xz)));
  vec3 horizon = mix(vec3(0.47, 0.40, 0.58), vec3(1.0, 0.6, 0.33), toward * toward);
  vec3 evening = mix(horizon, vec3(0.055, 0.10, 0.29), smoothstep(-0.03, 0.5, dir.y));
  evening += vec3(1.0, 0.5, 0.2) * pow(toward, 6.0) * exp(-max(dir.y, 0.0) * 9.0) * 0.55;
  return mix(day, evening, dusk);
}
`;

export const skyGLSL = `
uniform sampler2D cloudNoise;
uniform float dusk;
${skySampleGLSL}
vec3 lakeSky(vec3 d){
  vec3 dir = normalize(d);
  vec3 day;
  if(skyReady > 0.5){
    day = sampleDayPhotoSky(dir);
  } else {
    ${
      WINTER
        ? `vec3 blue = mix(vec3(0.84, 0.88, 0.91), vec3(0.66, 0.73, 0.80), smoothstep(-0.09, 0.57, dir.y));`
        : `vec3 blue = mix(vec3(0.62, 0.79, 0.94), vec3(0.022, 0.223, 0.72), smoothstep(-0.09, 0.57, dir.y));`
    }
    vec2 p = dir.xz * vec2(2.6, 3.8) / max(0.065, dir.y) + vec2(115.0, 73.0);
    float f = 0.0;
    float weight = 0.52;
    for(int i = 0; i < 6; i++){
      f += texture2D(cloudNoise, p / 256.0).r * weight;
      p = mat2(1.65, 1.21, -1.21, 1.65) * p;
      weight *= 0.51;
    }
    float cover = smoothstep(0.49, 0.71, f) * smoothstep(0.04, 0.26, dir.y);
    vec3 cloud = ${
      WINTER
        ? `mix(vec3(0.76, 0.81, 0.86), vec3(0.90, 0.93, 0.95), smoothstep(0.51, 0.65, f))`
        : `mix(vec3(0.65, 0.77, 0.89), vec3(1.0, 0.995, 0.96), smoothstep(0.51, 0.65, f))`
    };
    day = mix(blue, cloud, cover * 0.92);
  }
  if(dusk <= 0.0) return day;
  // Afterglow: peach low toward the set sun, violet across the rest of the
  // horizon, deep blue overhead; cloud bases catch the last warm light.
  vec2 level = normalize(dir.xz + 1e-5);
  float toward = max(0.0, dot(level, normalize(duskSunSky.xz)));
  vec3 horizon = mix(vec3(0.47, 0.40, 0.58), vec3(1.0, 0.6, 0.33), toward * toward);
  vec3 sky = mix(horizon, vec3(0.055, 0.10, 0.29), smoothstep(-0.03, 0.5, dir.y));
  sky += vec3(1.0, 0.5, 0.2) * pow(toward, 6.0) * exp(-max(dir.y, 0.0) * 9.0) * 0.55;
  // Use photo luminance or procedural FBM to tint cloud undersides at dusk.
  float cover;
  float litMask;
  if(skyReady > 0.5){
    vec3 raw = sampleDayPhotoSky(dir);
    float whiten = raw.b > 0.01 ? clamp((raw.r - raw.b * 0.62) * 2.2, 0.0, 1.0) : 0.0;
    cover = smoothstep(0.18, 0.62, whiten) * smoothstep(0.03, 0.22, dir.y);
    litMask = smoothstep(0.28, 0.72, whiten);
  } else {
    vec2 p = dir.xz * vec2(2.6, 3.8) / max(0.065, dir.y) + vec2(115.0, 73.0);
    float f = 0.0;
    float weight = 0.52;
    for(int i = 0; i < 6; i++){
      f += texture2D(cloudNoise, p / 256.0).r * weight;
      p = mat2(1.65, 1.21, -1.21, 1.65) * p;
      weight *= 0.51;
    }
    cover = smoothstep(0.49, 0.71, f) * smoothstep(0.04, 0.26, dir.y);
    litMask = smoothstep(0.5, 0.62, f);
  }
  vec3 lit = mix(vec3(0.27, 0.25, 0.36), vec3(0.98, 0.56, 0.42), pow(toward, 1.6) * (1.0 - smoothstep(0.05, 0.6, dir.y)) + 0.12 * toward);
  vec3 evening = mix(sky, mix(lit, vec3(0.16, 0.16, 0.25), (1.0 - litMask) * 0.4), cover * 0.88);
  return mix(day, evening, dusk);
}
`;
