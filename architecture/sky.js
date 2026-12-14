import * as T from "three";

// A shared, stationary cloud field. Directional sampling keeps the pattern
// aligned across the two terrace openings and the reflected courtyard view.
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

// 0 by day, 1 at dusk. Only the river view changes; the galleries keep their
// daylight bake, so the main loop eases this back to 0 indoors.
export const dusk = { value: 0 };
// Mid-December sunset over New Jersey: west-south-west, at the horizon.
// World axes run +x south, +z west, as in the skyline data.
export const duskSun = new T.Vector3(0.53, 0.03, 0.85).normalize();

export const skyGLSL = `
uniform sampler2D cloudNoise;
uniform float dusk;
const vec3 duskSun=vec3(${duskSun.toArray().map((n) => n.toFixed(4))});
vec3 lakeSky(vec3 d){
  vec3 blue=mix(vec3(.62,.79,.94),vec3(.022,.223,.72),smoothstep(-.09,.57,d.y));
  vec2 p=d.xz*vec2(2.6,3.8)/max(.065,d.y)+vec2(115.,73.);
  float f=0.;
  float weight=.52;
  for(int i=0;i<6;i++){
    f+=texture2D(cloudNoise,p/256.).r*weight;
    p=mat2(1.65,1.21,-1.21,1.65)*p;
    weight*=.51;
  }
  float cover=smoothstep(.49,.71,f)*smoothstep(.04,.26,d.y);
  vec3 cloud=mix(vec3(.65,.77,.89),vec3(1.,.995,.96),smoothstep(.51,.65,f));
  vec3 day=mix(blue,cloud,cover*.92);
  if(dusk<=0.)return day;
  // Afterglow: peach low toward the set sun, violet across the rest of the
  // horizon, deep blue overhead; cloud bases catch the last warm light.
  vec2 level=normalize(d.xz+1e-5);
  float toward=max(0.,dot(level,normalize(duskSun.xz)));
  vec3 horizon=mix(vec3(.47,.40,.58),vec3(1.,.6,.33),toward*toward);
  vec3 sky=mix(horizon,vec3(.055,.10,.29),smoothstep(-.03,.5,d.y));
  sky+=vec3(1.,.5,.2)*pow(toward,6.)*exp(-max(d.y,0.)*9.)*.55;
  vec3 lit=mix(vec3(.27,.25,.36),vec3(.98,.56,.42),pow(toward,1.6)*(1.-smoothstep(.05,.6,d.y))+.12*toward);
  vec3 evening=mix(sky,mix(lit,vec3(.16,.16,.25),(1.-smoothstep(.5,.62,f))*.4),cover*.88);
  return mix(day,evening,dusk);
}
`;
