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

export const skyGLSL = `
uniform sampler2D cloudNoise;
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
  return mix(blue,cloud,cover*.92);
}
`;
