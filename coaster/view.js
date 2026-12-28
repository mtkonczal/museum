import * as T from "three";
import { cloudNoise, dusk, skyGLSL, skyMap, skyReady } from "../architecture/sky";
import { SUN_DAY, SUN_DUSK, buildCity, hazeGLSL, toMuseumGLSL, uFogDensity } from "./city";
export { loadCity } from "./city";

// The city keeps its own axes, a quarter turn from the museum's and 31 m along
// the river. Both use the same origin, sea level and sun, so one camera serves
// two scenes: the city is drawn first and the museum over it, sharing depth.
const SHIFT = 31;
const toCity = (v, out) => out.set(SHIFT - v.z, v.y, v.x);

// Museum ground, in city metres: west, east, north and south edges
const site = [
  [-31, 80, -74, 60.4],
  [79, 159.5, 20, 60.4],
].map((q) => new T.Vector4(...q));

export async function cityView(renderer, environment, data, visitor, pause) {
  // Give the museum a frame whenever the build has run for 10 ms
  let since = performance.now();
  const rest = async () => {
    await pause();
    since = performance.now();
  };
  rest.due = () => performance.now() - since > 10;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  camera.rotation.order = "YXZ";
  scene.environment = environment;
  const altitude = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(78, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { cloudNoise, dusk, skyMap, skyReady, altitude, sunDusk: { value: SUN_DUSK } },
      vertexShader: `varying vec3 direction;
 void main(){ direction=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `${skyGLSL}
 ${toMuseumGLSL}
 ${hazeGLSL}
 uniform float altitude;
 uniform vec3 sunDusk;
 varying vec3 direction;
 void main(){
   vec3 d=normalize(direction);
   vec3 col=lakeSky(toMuseum(d));
   // From high up the day sky opens to pale blue and meets the haze
   float up=max(d.y,0.);
   vec3 clear=mix(HAZE,vec3(.36,.55,.78),smoothstep(.05,.55,up));
   col=mix(col,clear,mix(.72,1.,exp(-up*9.))*smoothstep(20.,260.,altitude)*(1.-dusk));
   // At dusk the same haze that hides the far city climbs a little way up the sky
   float toward=pow(max(0.,dot(normalize(d.xz+1e-4),normalize(sunDusk.xz))),3.);
   vec3 mist=mix(vec3(.18,.20,.32),vec3(.56,.38,.36),toward);
   col=mix(col,mist,exp(-up*16.)*.92*smoothstep(20.,260.,altitude)*dusk);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  const day = new T.Color(0xbcd1e4),
    evening = new T.Color(0x4b4e68);
  scene.fog = new T.FogExp2(day.getHex(), 0.00018);
  const sun = new T.DirectionalLight(0xffeed4, 2.85),
    fill = new T.HemisphereLight(0xf6f9fc, 0xcbb69a, 0.54);
  sun.position.copy(SUN_DAY).multiplyScalar(300);
  scene.add(sky, sun, sun.target, fill);
  const noon = sun.color.clone(),
    sunset = new T.Color(0xff9a5c),
    daySky = fill.color.clone(),
    nightSky = new T.Color(0x8796c8);

  const city = await buildCity(renderer, scene, data, site, rest);

  function follow(from) {
    toCity(from.position, camera.position);
    camera.rotation.set(from.rotation.x, from.rotation.y - Math.PI / 2, 0, "YXZ");
    camera.near = from.near;
    camera.far = from.far;
    camera.projectionMatrix.copy(from.projectionMatrix);
    camera.projectionMatrixInverse.copy(from.projectionMatrixInverse);
    camera.updateMatrixWorld();
  }
  // Draw once out of sight, so the first real frame has nothing left to upload
  follow(visitor);
  camera.far = 95000;
  await renderer.compileAsync(scene, camera);
  for (const map of city.maps) {
    renderer.initTexture(map);
    await rest();
  }
  const small = new T.WebGLRenderTarget(4, 4);
  scene.traverse((o) => {
    o.userData.cull = o.frustumCulled;
    o.frustumCulled = false;
  });
  renderer.setRenderTarget(small);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  small.dispose();
  scene.traverse((o) => (o.frustumCulled = o.userData.cull));
  await rest();

  let density = 0.00018;
  return {
    scene,
    camera,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
        if (o.isInstancedMesh) o.dispose();
      });
      city.dispose();
    },
    update(from, time, dt) {
      follow(from);
      const y = from.position.y,
        d = dusk.value;
      const goal =
        y < 15 ? 0.00018 : y < 400 ? (d > 0.5 ? 0.000038 : 0.000085) : d > 0.5 ? 0.000016 : 0.000062;
      density += (goal - density) * Math.min(1, dt * 6);
      scene.fog.density = uFogDensity.value = density;
      scene.fog.color.lerpColors(day, evening, d);
      altitude.value = y;
      sun.intensity = 2.85 * (1 - 0.9 * d);
      sun.color.lerpColors(noon, sunset, d);
      fill.intensity = 0.54 * (1 - 0.55 * d);
      fill.color.lerpColors(daySky, nightSky, d);
      scene.environmentIntensity = 0.42 * (1 - 0.72 * d);
      city.update(time);
      const blink = Math.sin(time * 2.8) > 0.35;
      for (const b of city.beacons) b.visible = d > 0.25 && blink;
    },
  };
}
