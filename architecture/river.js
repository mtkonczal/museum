import { lindens, walkY } from "./walk";
import { profile, capImage } from "../profile";
import { WINTER } from "./winter";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import {
  cloudNoise,
  daySun,
  dusk,
  duskSun,
  skyMap,
  skyReady,
  skySampleGLSL,
} from "./sky";

// The reflection camera sees only the exterior and sky. Keep both off the
// indoor cameras, including the gallery mirrors and the Water Court pool.
export const exteriorLayer = 15;
const waterY = -4.5;
const grid = -Math.atan2(0.486, 0.874);

// Era-matched NYC palettes (from construction_year packed in midtown.json):
// 0 = pre-war masonry, 1 = post-war brick/limestone,
// 2 = mid-century glass/steel, 3 = contemporary glass/supertall.
const eraPalettes = [
  [0xb8a38d, 0x9c7b67, 0xc9b99f, 0x8e6e60, 0xa8927f, 0xd4c6ae],
  [0xc7baa4, 0xab9784, 0xd7cbb6, 0x988878, 0xb9aa96],
  [0x7d8a8e, 0x627885, 0x706c68, 0x5c7380, 0x89847c],
  [0x5caeb5, 0x7aa6bd, 0x9ec0cf, 0x4b879e, 0xa8c3ce],
];

const sunDay = daySun;
// Filled once by bakeShadows: a depth map of the city seen from the day sun.
const shadow = {
  shadowMap: { value: null },
  shadowMatrix: { value: new T.Matrix4() },
  shadowBias: { value: 0 },
};

// One shader for all city blocks. Windows are measured in metres and fade
// to a facade average when their spacing drops below a screen pixel.
// Glass towers sample the photographed sky dome with Fresnel and warm office
// windows glow across Manhattan as dusk rises.
const facade = new T.ShaderMaterial({
  uniforms: {
    cloudNoise,
    dusk,
    skyMap,
    skyReady,
    sunDay: { value: sunDay },
    sunDusk: { value: duskSun },
    ...shadow,
  },
  vertexShader: `
 attribute float style;
 #ifndef USE_INSTANCING
 attribute vec3 paint, open, info;
 attribute vec2 wall;
 #endif
 varying vec3 tint, n, world, openness;
 varying vec2 face;
 varying float kind, roof;
 void main(){
 #ifdef USE_INSTANCING
   mat4 m=modelMatrix*instanceMatrix;
   tint=instanceColor;
   face=uv*vec2(abs(normal.x)>.5?length(m[2].xyz):length(m[0].xyz),length(m[1].xyz));
   openness=vec3(1.);
   roof=1e5;
   kind=style;
 #else
   mat4 m=modelMatrix;
   tint=paint;
   face=wall;
   openness=open;
   kind=info.x;
   roof=info.z;
 #endif
   vec4 p=m*vec4(position,1.);
   world=p.xyz;
   n=normalize(mat3(m)*normal);
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,
  fragmentShader: `
 uniform sampler2D cloudNoise, shadowMap;
 uniform mat4 shadowMatrix;
 uniform float shadowBias, dusk;
 uniform vec3 sunDay, sunDusk;
 varying vec3 tint, n, world, openness;
 varying vec2 face;
 varying float kind, roof;
 ${skySampleGLSL}
 float hash(vec2 a){return fract(52.982*fract(dot(a,vec2(.06711,.005837))));}
 float sunlit(vec3 nn){
   if(shadowBias<=0.)return 1.;
   vec4 s=shadowMatrix*vec4(world+nn*1.6,1.);
   if(any(lessThan(s.xyz,vec3(0.)))||any(greaterThan(s.xyz,vec3(1.))))return 1.;
   vec2 texel=1./vec2(textureSize(shadowMap,0));
   float sum=0.;
   for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
     sum+=step(s.z-shadowBias,texture2D(shadowMap,s.xy+vec2(i,j)*texel).r);
   return sum/9.;
 }
 void main(){
   vec3 nn=normalize(n);
   vec3 col=tint;
   // Leaf normals supply the flecks of light. Keep the shady side green.
   if(kind<-.5){
     nn.y=abs(nn.y);
     col*=.76+.36*nn.y;
   }
   if(kind>.5 && abs(nn.y)<.1){
     bool glass=kind>1.5;
     bool park432=kind>3.5;
     vec2 pitch=park432?vec2(3.6,4.2):vec2(glass?1.55:2.75,kind>2.5?3.9:3.5);
     vec2 p=face/pitch;
     vec2 fw=max(fwidth(p),vec2(.002));
     vec2 fill=park432?vec2(.35,.35):glass?vec2(.465,.41):vec2(.29,.32);
     vec2 mask=1.-smoothstep(fill-fw*.5,fill+fw*.5,abs(fract(p)-.5));
     mask=mix(mask,2.*fill,smoothstep(.45,1.,fw));
     float windowMask=mask.x*mask.y;
     float variation=(hash(floor(p))-.5)*(1.-smoothstep(.3,1.,fw.y));
     // Periodic dark mechanical floors on tall towers (~every 24 stories).
     float story=floor(p.y);
     bool mech=!park432 && roof>120. && roof<5e4 && story>4. && mod(story,24.)<1.0;
     // 432 Park Ave has open double-height wind floors every 12 stories.
     bool openFloor=park432 && story>4. && mod(story,12.)<1.0;
     vec3 V=normalize(cameraPosition-world);
     vec3 pane;
     if(openFloor){
       pane=vec3(.07,.085,.10);
       col=pane;
     } else if(mech){
       pane=vec3(.08,.10,.12);
       col=mix(col,pane,.55);
     } else if(glass){
       // Sleek horizontal floor-spandrel bands with subtle mullions that fade out
       // cleanly at distance so skyscrapers never look like noisy graph paper.
       vec3 refl=reflect(-V,nn);
       refl.y=abs(refl.y)*.82+.06;
       vec3 skyRefl=lakeSkyFast(refl);
       float tintLum=clamp(dot(tint,vec3(.333))*2.6,.22,1.);
       float fres=(0.20+0.58*pow(1.-max(0.,dot(nn,V)),3.0))*tintLum;
       vec3 glassBase=mix(tint*.72,skyRefl,fres);
       // Subtle horizontal slab line at each floor + soft vertical mullion fading with distance
       float spandrel=1.-smoothstep(.08-fw.y*.4,.08+fw.y*.4,abs(fract(p.y)-.5));
       float mullion=(1.-smoothstep(.05-fw.x*.4,.05+fw.x*.4,abs(fract(p.x)-.5)))*(1.-smoothstep(.18,.55,fw.x));
       float bandShade=.96+.06*sin(story*23.);
       col=glassBase*bandShade;
       col=mix(col,tint*.48,clamp(spandrel*.68+mullion*.28,0.,1.));
     } else {
       pane=vec3(.09,.13,.17);
       pane*=.88+variation*.46+.06*sin(story*23.);
       // Subtle sky glint on masonry-framed windows.
       vec3 refl=reflect(-V,nn);
       refl.y=abs(refl.y)*.75+.1;
       pane+=lakeSkyFast(refl)*.18*(1.-.6*dusk);
       col=mix(col,pane,windowMask);
     }
   }
   // Sky openness from the packed data at 8%, 45% and 85% of roof height.
   float f=face.y/max(roof,1.);
   float open=f<.45?mix(openness.x,openness.y,clamp((f-.08)/.37,0.,1.))
                   :mix(openness.y,openness.z,clamp((f-.45)/.4,0.,1.));
   vec3 L=normalize(mix(sunDay,sunDusk,dusk));
   float sun=max(0.,dot(nn,L))*mix(sunlit(nn),1.,dusk);
   // Crisp warm-sun vs. cool sky-blue shadow separation in daylight.
   vec3 ambient=mix(vec3(.52,.64,.80),vec3(.28,.34,.55),dusk)*.66*mix(.52,1.,open);
   vec3 direct=mix(vec3(1.06,1.01,.92),vec3(1.,.5,.26),dusk)*(1.-.6*dusk)*.92*sun;
   col=col*(ambient+direct);
   col*=.76+.24*smoothstep(0.,85.,world.y);
   ${
     WINTER
       ? `float roofSnow = smoothstep(0.62, 0.88, nn.y);
   col = mix(col, vec3(0.82, 0.86, 0.90) * mix(1.0, 0.48, dusk), roofSnow * 0.82);`
       : ""
   }
   float dist=length(world-cameraPosition);
   float haze=1.-exp(-max(0.,dist-95.)*${WINTER ? ".00072" : ".00050"});
   vec2 view=normalize(world.xz-cameraPosition.xz);
   float toward=pow(max(0.,dot(view,normalize(sunDusk.xz))),3.);
   vec3 mist=mix(${WINTER ? "vec3(.82,.86,.90)" : "vec3(.74,.82,.89)"},mix(vec3(.24,.26,.39),vec3(.62,.42,.38),toward),dusk);
   gl_FragColor=vec4(mix(col,mist,haze*(1.-.28*dusk)),1.);
   #include <colorspace_fragment>
 }`,
});

// Outline in metres, shrunk toward its area centroid for a setback tower.
function setback(ring, scale) {
  const pts = [];
  for (let i = 0; i < ring.length; i += 2)
    pts.push([ring[i] * 0.1, ring[i + 1] * 0.1]);
  if (scale === 1) return pts;
  let area = 0,
    gx = 0,
    gz = 0;
  pts.forEach(([x0, z0], i) => {
    const [x1, z1] = pts[(i + 1) % pts.length],
      c = x0 * z1 - x1 * z0;
    area += c;
    gx += (x0 + x1) * c;
    gz += (z0 + z1) * c;
  });
  gx /= 3 * area;
  gz /= 3 * area;
  return pts.map(([x, z]) => [gx + (x - gx) * scale, gz + (z - gz) * scale]);
}

// True when every point of the shrunk outline sits on the full one.
function seated(ring, scale) {
  const full = setback(ring, 1);
  return setback(ring, scale).every(([x, z]) => {
    let inside = false;
    full.forEach(([x0, z0], i) => {
      const [x1, z1] = full[(i + 1) % full.length];
      if (z0 > z !== z1 > z && x < x0 + ((z - z0) * (x1 - x0)) / (z1 - z0))
        inside = !inside;
    });
    return inside;
  });
}

// Real NYC outlines, extruded once into a single mesh.
function outlines(parent) {
  const position = [],
    normal = [],
    paint = [],
    wall = [],
    open = [],
    info = [],
    index = [];
  const color = new T.Color();
  function vertex(x, y, z, nx, ny, nz, u, base, sky, extra) {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    paint.push(color.r, color.g, color.b);
    wall.push(u, y - base);
    open.push(...sky);
    info.push(...extra);
  }
  function quad(a, b, c, d, nx, ny, nz, u0, u1, v0, v1, hex, extra) {
    color.set(hex);
    const k = position.length / 3;
    const o = [1, 1, 1];
    position.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      normal.push(nx, ny, nz);
      paint.push(color.r, color.g, color.b);
      open.push(...o);
      info.push(...extra);
    }
    wall.push(u0, v0, u1, v0, u1, v1, u0, v1);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // Slanted 45° prism crown for Citigroup Center (slopes down toward south +x in grid space).
  function slantCrown(cx, cz, base, bottom, top, w, d, angle, hex) {
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const toW = (lx, y, lz) => [cx + lx * ca + lz * sa, base + y, cz - lx * sa + lz * ca];
    const hw = w / 2,
      hd = d / 2;
    const b0 = toW(-hw, bottom, -hd),
      b1 = toW(hw, bottom, -hd),
      b2 = toW(hw, bottom, hd),
      b3 = toW(-hw, bottom, hd);
    const t0 = toW(-hw, top, -hd),
      t3 = toW(-hw, top, hd);
    // Sloping roof face facing south-upward (+x, +y in local coords)
    const rise = top - bottom,
      sl = Math.hypot(w, rise);
    const rn = toW(rise / sl, w / sl, 0);
    const rc = toW(0, 0, 0);
    const rnx = rn[0] - rc[0],
      rny = rn[1] - rc[1],
      rnz = rn[2] - rc[2];
    const infoRoof = [0, 0, top];
    const infoWall = [0, 0, top];
    quad(t0, t3, b2, b1, rnx, rny, rnz, 0, d, 0, sl, hex, infoRoof);
    // North vertical wall (local -x)
    const nn = toW(-1, 0, 0);
    quad(b3, b0, t0, t3, nn[0] - rc[0], 0, nn[2] - rc[2], 0, d, bottom, top, hex, infoWall);
    // East & West triangular gable walls (closed solids for bakeShadows!)
    const en = toW(0, 0, -1);
    const wn = toW(0, 0, 1);
    color.set(hex);
    for (const [p0, p1, p2, nx, nz] of [
      [b0, b1, t0, en[0] - rc[0], en[2] - rc[2]],
      [b2, b3, t3, wn[0] - rc[0], wn[2] - rc[2]],
    ]) {
      const k = position.length / 3;
      position.push(...p0, ...p1, ...p2);
      for (let i = 0; i < 3; i++) {
        normal.push(nx, 0, nz);
        paint.push(color.r, color.g, color.b);
        open.push(1, 1, 1);
        info.push(...infoWall);
      }
      wall.push(0, bottom, w, bottom, 0, top);
      index.push(k, k + 1, k + 2);
    }
  }
  function extrude(ring, sky, cx, cz, base, bottom, top, scale, hex, extra) {
    color.set(hex);
    const pts = setback(ring, scale).map(([x, z]) => [cx + x, cz + z]);
    let u = 0;
    pts.forEach(([x0, z0], i) => {
      const [x1, z1] = pts[(i + 1) % pts.length],
        len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 0.05) return;
      const nx = (z1 - z0) / len,
        nz = -(x1 - x0) / len,
        o = sky.slice(3 * i, 3 * i + 3).map((v) => v / 100),
        k = position.length / 3;
      vertex(x0, bottom, z0, nx, 0, nz, u, base, o, extra);
      vertex(x1, bottom, z1, nx, 0, nz, u + len, base, o, extra);
      vertex(x1, top, z1, nx, 0, nz, u + len, base, o, extra);
      vertex(x0, top, z0, nx, 0, nz, u, base, o, extra);
      index.push(k, k + 3, k + 2, k, k + 2, k + 1);
      u += len;
    });
    const k = position.length / 3;
    for (const [x, z] of pts)
      vertex(x, top, z, 0, 1, 0, 0, base, [1, 1, 1], [0, extra[1], extra[2]]);
    const roof = T.ShapeUtils.triangulateShape(
      pts.map(([x, z]) => new T.Vector2(x, z)),
      [],
    );
    for (const [a, b, c] of roof) {
      const [ax, az] = pts[a],
        [bx, bz] = pts[b],
        [cx2, cz2] = pts[c];
      const up = (bz - az) * (cx2 - ax) - (bx - ax) * (cz2 - az) > 0;
      index.push(k + a, up ? k + b : k + c, up ? k + c : k + b);
    }
  }
  function finish() {
    const geo = new T.BufferGeometry();
    const f = (a, n) => new T.Float32BufferAttribute(a, n);
    geo.setAttribute("position", f(position, 3));
    geo.setAttribute("normal", f(normal, 3));
    geo.setAttribute("paint", f(paint, 3));
    geo.setAttribute("wall", f(wall, 2));
    geo.setAttribute("open", f(open, 3));
    geo.setAttribute("info", f(info, 3));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    parent.add(new T.Mesh(geo, facade));
  }
  return { extrude, slantCrown, finish };
}

// Shade the city once from the day sun: render its depth from the sun into
// a 2048 map that the facade shader samples. Nothing in the skyline moves
// except the ferry, which is left out.
function bakeShadows(renderer, city, skip) {
  const size = profile.cityShadowSize;
  const target = new T.WebGLRenderTarget(size, size, {
    format: T.RedFormat,
    depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType),
  });
  const parent = city.parent;
  parent.updateMatrixWorld(true);
  const box = new T.Box3();
  city.traverse((o) => {
    if (o.isMesh && !skip.includes(o)) box.expandByObject(o);
  });
  const centre = box.getCenter(new T.Vector3()),
    reach = box.getSize(new T.Vector3()).length() / 2;
  const camera = new T.OrthographicCamera();
  camera.position.copy(centre).addScaledVector(sunDay, reach * 2);
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  const corners = [];
  for (let i = 0; i < 8; i++)
    corners.push(
      new T.Vector3(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      ).applyMatrix4(camera.matrixWorldInverse),
    );
  const lo = new T.Vector3(Infinity, Infinity, Infinity),
    hi = lo.clone().negate();
  for (const c of corners) (lo.min(c), hi.max(c));
  Object.assign(camera, {
    left: lo.x,
    right: hi.x,
    bottom: lo.y,
    top: hi.y,
    near: -hi.z - 10,
    far: -lo.z + 10,
  });
  camera.updateProjectionMatrix();
  camera.layers.set(exteriorLayer);
  const stage = new T.Scene();
  stage.matrixAutoUpdate = false;
  stage.matrix.copy(parent.matrixWorld);
  stage.matrixWorldNeedsUpdate = true;
  stage.overrideMaterial = new T.MeshDepthMaterial({ side: T.BackSide });
  const hidden = skip.filter((o) => o.visible);
  const before = renderer.getRenderTarget();
  try {
    stage.add(city);
    for (const o of hidden) o.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(stage, camera);
  } finally {
    renderer.setRenderTarget(before);
    for (const o of hidden) o.visible = true;
    parent.add(city);
    stage.overrideMaterial.dispose();
  }
  shadow.shadowMap.value = target.depthTexture;
  shadow.shadowMatrix.value
    .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse);
  shadow.shadowBias.value = 2 / (camera.far - camera.near);
}

function batch(parent, geo = new T.BoxGeometry()) {
  const transforms = [],
    shades = [],
    styles = [];
  const o = new T.Object3D();
  function add(x, y, z, w, h, d, color, angle = 0, style = 0, roll = 0) {
    o.position.set(x, y, z);
    o.rotation.set(0, angle, roll, "YXZ");
    o.scale.set(w, h, d);
    o.updateMatrix();
    transforms.push(o.matrix.clone());
    shades.push(new T.Color(color));
    styles.push(style);
  }
  function finish() {
    geo.setAttribute(
      "style",
      new T.InstancedBufferAttribute(new Float32Array(styles), 1),
    );
    const mesh = new T.InstancedMesh(geo, facade, styles.length);
    transforms.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, shades[i]);
    });
    parent.add(mesh);
  }
  return { add, finish };
}

// Merged 4-lobe irregular canopy cluster for distant shorelines (1 draw call via batch()).
function crownCluster() {
  const lobes = [
    [0, 0.05, 0, 0.72, 0.62, 0.68],
    [-0.44, -0.06, 0.16, 0.54, 0.48, 0.52],
    [0.46, -0.03, -0.14, 0.52, 0.50, 0.50],
    [0.08, 0.34, 0.18, 0.44, 0.42, 0.44],
  ];
  const base = new T.IcosahedronGeometry(1, 1);
  const nonIndexed = base.index ? base.toNonIndexed() : base;
  const bPos = nonIndexed.attributes.position.array;
  const bNorm = nonIndexed.attributes.normal.array;
  const pos = new Float32Array(bPos.length * lobes.length);
  const norm = new Float32Array(bNorm.length * lobes.length);
  const uvs = new Float32Array((pos.length / 3) * 2);
  let offset = 0;
  for (const [ox, oy, oz, sx, sy, sz] of lobes) {
    for (let i = 0; i < bPos.length; i += 3) {
      pos[offset + i] = bPos[i] * sx + ox;
      pos[offset + i + 1] = bPos[i + 1] * sy + oy;
      pos[offset + i + 2] = bPos[i + 2] * sz + oz;
      const nx = bNorm[i] / sx,
        ny = bNorm[i + 1] / sy,
        nz = bNorm[i + 2] / sz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      norm[offset + i] = nx / nl;
      norm[offset + i + 1] = ny / nl;
      norm[offset + i + 2] = nz / nl;
    }
    offset += bPos.length;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.BufferAttribute(norm, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  base.dispose();
  if (nonIndexed !== base) nonIndexed.dispose();
  return geo;
}

// Queensboro / Ed Koch Bridge (59th St) cantilever truss span, anchored cleanly
// to Manhattan bank (-942, 22) and Queens bank (-631, -537) along cross-street axis.
function queensboro(box) {
  const ox = -942,
    oz = 22;
  const ux = 0.486,
    uz = -0.874; // direction from Manhattan to Queens
  const bridgeAngle = -Math.atan2(uz, ux);
  const steel = 0x5c6266,
    darkSteel = 0x3b4044,
    granite = 0xa99e8e;
  const at = (s, y, lateral = 0) => [
    ox + s * ux - lateral * uz,
    y,
    oz + s * uz + lateral * ux,
  ];
  const deckY = 39;
  const sAnchorM = -115; // Manhattan inland anchor (York Ave / behind FDR)
  const sAnchorQ = 745;  // Queens inland anchor
  const spanLen = sAnchorQ - sAnchorM;
  const spanMid = (sAnchorM + sAnchorQ) / 2;

  // Closed-box double deck (lower + upper roadway) running anchor to anchor.
  for (const [y, h, w, c] of [
    [deckY, 3.2, 26, darkSteel],
    [deckY + 7.5, 2.2, 24, steel],
  ]) {
    const [cx, cy, cz] = at(spanMid, y);
    box(cx, cy, cz, spanLen, h, w, c, bridgeAngle);
  }

  // Granite anchor piers grounding both ends of the main span into land.
  for (const s of [sAnchorM, sAnchorQ]) {
    const [ax, , az] = at(s, 18);
    box(ax, 18, az, 22, 46, 34, granite, bridgeAngle);
  }

  // Descending approach viaducts connecting both anchor piers cleanly to street level.
  function approachViaduct(s0, y0, s1, y1, pierStep) {
    const ds = s1 - s0;
    const dy = y1 - y0;
    const len = Math.hypot(ds, dy);
    const slope = Math.atan2(dy, ds);
    const sm = (s0 + s1) / 2;
    const ym = (y0 + y1) / 2;
    for (const [offY, h, w, c] of [
      [0, 3.0, 25, darkSteel],
      [6.2, 1.8, 22, steel],
    ]) {
      const [cx, , cz] = at(sm, ym + offY);
      box(cx, ym + offY, cz, len + 2, h, w, c, bridgeAngle, 0, slope);
    }
    const dir = Math.sign(ds);
    for (let s = s0 + dir * pierStep; dir * (s1 - s) > 20; s += dir * pierStep) {
      const t = (s - s0) / ds;
      const topY = y0 + t * dy;
      const baseY = -5;
      const ph = topY - baseY;
      if (ph < 2) continue;
      for (const side of [-8.5, 8.5]) {
        const [px, , pz] = at(s, baseY + ph / 2, side);
        box(px, baseY + ph / 2, pz, 4.2, ph, 4.2, granite, bridgeAngle);
      }
      const [bx, , bz] = at(s, topY - 1.5);
      box(bx, topY - 1.5, bz, 4.0, 2.8, 22, darkSteel, bridgeAngle);
    }
  }
  approachViaduct(-440, 4, sAnchorM, deckY, 52);
  approachViaduct(sAnchorQ, deckY, 1070, 4, 52);

  // 4 signature cantilevered towers: Manhattan anchor, RI West, RI East, Queens anchor
  const towers = [
    { s: 0, h: 106 },
    { s: 340, h: 98 },
    { s: 470, h: 98 },
    { s: 640, h: 86 },
  ];
  for (const { s, h } of towers) {
    // Granite masonry pier base sunk below waterY
    const [px, , pz] = at(s, 14);
    box(px, 14, pz, 18, 42, 32, granite, bridgeAngle);
    // Twin steel legs + cross-portals + finials
    for (const side of [-10.5, 10.5]) {
      const [lx, , lz] = at(s, 35 + (h - 35) / 2, side);
      box(lx, 35 + (h - 35) / 2, lz, 4.4, h - 35, 3.8, steel, bridgeAngle);
      const [fx, , fz] = at(s, h + 3.5, side);
      box(fx, h + 3.5, fz, 5.2, 7, 5.2, darkSteel, bridgeAngle);
    }
    for (const py of [deckY + 12, h - 18, h - 4]) {
      const [bx, , bz] = at(s, py);
      box(bx, py, bz, 3.4, 3.2, 24, steel, bridgeAngle);
    }
  }
  // Graceful cantilevered top chord profiles spanning anchor to anchor (closed boxes for bakeShadows)
  const segs = 44;
  function chordHeight(s) {
    let best = deckY + 8;
    for (const { s: ts, h } of towers) {
      const d = Math.abs(s - ts);
      const reach =
        ts === 0 && s < 0 ? 115 : ts === 640 && s > 640 ? 105 : 220;
      if (d < reach) {
        const t = d / reach;
        const arch = deckY + 8 + (h - deckY - 8) * Math.pow(1 - t, 1.85);
        if (arch > best) best = arch;
      }
    }
    return best;
  }
  for (let i = 0; i < segs; i++) {
    const s0 = sAnchorM + (i / segs) * spanLen;
    const s1 = sAnchorM + ((i + 1) / segs) * spanLen;
    const sm = (s0 + s1) / 2;
    const ds = s1 - s0;
    const y0 = chordHeight(s0),
      y1 = chordHeight(s1);
    const ym = (y0 + y1) / 2;
    const slope = Math.atan2(y1 - y0, ds);
    const chordLen = Math.hypot(ds, y1 - y0);
    for (const side of [-10.5, 10.5]) {
      const [cx, , cz] = at(sm, ym, side);
      box(cx, ym, cz, chordLen + 0.8, 2.2, 1.9, steel, bridgeAngle, 0, slope);
      if (i % 2 === 0) {
        const [vx, , vz] = at(s0, (deckY + y0) / 2, side);
        box(vx, (deckY + y0) / 2, vz, 1.35, Math.max(4, y0 - deckY), 1.35, darkSteel, bridgeAngle);
      }
    }
  }
}

function city(parent, buildings, rand) {
  const blocks = batch(parent),
    box = blocks.add;
  const round = batch(parent, new T.CylinderGeometry(1, 1, 1, 24));
  const shell = outlines(parent);
  const silver = 0xdbe1dc,
    limestone = 0xe7dac2;
  for (const entry of buildings) {
    const [bin, x, z, w, d, h, elev, ring, sky, era = 0] = entry;
    const base = waterY + elev;
    const pal = eraPalettes[era] ?? eraPalettes[0];
    const color = pal[Math.floor(rand() * pal.length)];
    const style = era >= 2 ? 2 : 1;
    function tier(
      bottom,
      top,
      width,
      depth,
      col = color,
      st = style,
      offset = 0,
    ) {
      box(
        x + 0.874 * offset,
        base + (top + bottom) / 2,
        z + 0.486 * offset,
        width,
        top - bottom,
        depth,
        col,
        grid,
        st,
      );
    }
    if (bin === 1083875) {
      // UN Secretariat: luminous seafoam-teal curtain wall framed by pale limestone end walls.
      tier(0, h, w, d, 0x4ca7aa, 3);
      for (const side of [-1, 1])
        tier(0, h, 2, d + 1, 0xeee4d2, 0, (side * w) / 2);
      for (const y of [1, 38, 77, 116, h - 2])
        tier(y, y + 2, w, d + 1, 0x2a4e58, 0);
      tier(h, h + 2, w + 2, d + 1, silver, 0);
    } else if (bin === 1036156) {
      // Chrysler Building: Art Deco limestone base + terraced stainless sunburst arches.
      tier(0, 57, w, d, limestone, 1);
      tier(57, 145, 42, 44, 0xcfc6b3, 1);
      tier(145, 215, 33, 35, limestone, 1);
      for (let i = 0; i < 7; i++) {
        const radius = 17 - i * 2.1;
        round.add(x, base + 219 + i * 9.5, z, radius, 10.5, radius, 0xe4e8e6);
      }
      round.add(x, base + 296, z, 1.35, 48, 1.35, silver);
    } else if (bin === 1015862) {
      // Empire State Building.
      for (const [a, b, s] of [
        [0, 0.2, 1],
        [0.2, 0.7, 0.64],
        [0.7, 0.83, 0.5],
        [0.83, 0.93, 0.34],
        [0.93, 1, 0.12],
      ])
        tier(h * a, h * b, w * s, d * s, limestone, 1);
      tier(h, h + 65, 3, 3, silver, 0);
    } else if (bin === 1090825) {
      // One Vanderbilt: distinct tapering diagrid-glass crown + illuminated lantern + spire.
      tier(0, h * 0.26, w, d, 0x8ea9ba, 2);
      tier(h * 0.26, h * 0.54, w * 0.86, d * 0.86, 0x9ab3c2, 2);
      tier(h * 0.54, h * 0.72, w * 0.72, d * 0.72, 0xa8bfcc, 2);
      tier(h * 0.72, h * 0.84, w * 0.54, d * 0.54, 0xbed0db, 2);
      tier(h * 0.84, h * 0.92, w * 0.38, d * 0.38, 0xd8e4ea, 0);
      tier(h * 0.92, h, w * 0.20, d * 0.20, 0xe2ebef, 0);
      round.add(x, base + h + 28, z, 1.1, 56, 1.1, 0xe4ecef);
    } else if (bin === 1036474) {
      // Citigroup Center (601 Lexington): stilted plaza base, 48x48m aluminum shaft, 45° slanted crown.
      const shaft = 48;
      // Low plaza podium
      tier(0, 14, w, d * 0.45, 0xc7c4bd, 1);
      // 4 massive perimeter stilts lifting the shaft
      for (const ox of [-shaft * 0.38, shaft * 0.38]) {
        for (const oz of [-shaft * 0.38, shaft * 0.38]) {
          box(
            x + ox * Math.cos(grid) + oz * Math.sin(grid),
            base + 18,
            z - ox * Math.sin(grid) + oz * Math.cos(grid),
            9.5,
            36,
            9.5,
            0xd7dad9,
            grid,
            0,
          );
        }
      }
      // Pale aluminum tower shaft
      tier(34, h - 48, shaft, shaft, 0xdce1e2, 2);
      // Iconic 45° slanted roof facing south (+x in grid coords)
      shell.slantCrown(x, z, base, h - 48, h, shaft, shaft, grid, 0xe1e5e6);
    } else if (bin === 1088817) {
      // 432 Park Avenue: ultra-slender 28.5m square pale concrete pencil tower with open wind floors.
      tier(0, 32, w * 0.72, d * 0.62, 0xcfc9bd, 1);
      tier(32, h, 28.5, 28.5, 0xe8e2d7, 4);
      tier(h, h + 3, 29, 29, 0xdcd5c9, 0);
    } else if (bin === 1038909) {
      // Trump World Tower (845 UN Plaza): sleek dark bronze-black glass monolith beside the UN.
      tier(0, h, w, d, 0x1c2026, 2);
      tier(h, h + 2.5, w + 0.4, d + 0.4, 0x33302c, 0);
    } else {
      const top = h > 75 && w > 20 && d > 20;
      const podium = top ? Math.min(48, h * 0.32) : h;
      const extra = [style, 0, h];
      shell.extrude(ring, sky, x, z, base, waterY, base + podium, 1, color, extra);
      if (top) {
        const s = 0.66 + rand() * 0.27,
          lift = 3 + rand() * 5,
          fits = seated(ring, s);
        shell.extrude(
          ring,
          sky,
          x,
          z,
          base,
          base + podium,
          base + h,
          fits ? s : 1,
          color,
          extra,
        );
        if (fits) tier(h, h + lift, w * 0.39, d * 0.38, 0x757b79, 0);
      }
    }
  }
  // Low UN campus volumes and the General Assembly dome.
  box(-7, 14, 524, 190, 17, 76, limestone, grid);
  box(14, 14, 487, 174, 12, 6, 0x456074, grid, 2);
  for (let i = -20; i <= 20; i++)
    box(
      16 + 0.874 * i * 4.3,
      14,
      484 + 0.486 * i * 4.3,
      1,
      13,
      2,
      limestone,
      grid,
    );
  box(14, 21, 486, 177, 1.9, 7, silver, grid);
  box(-54, 23, 519, 69, 20, 56, limestone, grid);
  round.add(-54, 34, 519, 21, 3, 21, 0xb9c2b7);
  const dome = batch(parent, new T.SphereGeometry(1, 24, 10));
  dome.add(-54, 35, 519, 21, 6, 21, 0xb8c0b4);
  dome.finish();
  box(106, 13, 649, 24, 18, 66, limestone, grid, 1);

  queensboro(box);

  // Simplified river edge, FDR Drive, natural clustered treetops and service piers.
  const bank = [
    [-2300, -200],
    [-1000, 0],
    [-270, 275],
    [-185, 349],
    [190, 555],
    [570, 750],
    [1100, 870],
    [1750, 990],
    [2700, 890],
    [4500, 1490],
  ];
  const trees = batch(parent, crownCluster());
  const shoreGreens = [0x445934, 0x556c3c, 0x3b4e2f, 0x627746];
  for (let i = 1; i < bank.length; i++) {
    const [a, b] = bank[i - 1],
      [c, d] = bank[i],
      len = Math.hypot(c - a, d - b),
      angle = -Math.atan2(d - b, c - a);
    const edge = (y, offset, w, h, color) =>
      box(
        (a + c) / 2 + Math.sin(angle) * offset,
        y,
        (b + d) / 2 + Math.cos(angle) * offset,
        len + 1,
        h,
        w,
        color,
        angle,
      );
    edge(-1, 48, 96, 9, 0x766d63);
    edge(1, 0, 2, 2, 0x333e42);
    edge(-3, 0, 2, 1.8, 0x464644);
    edge(4, 10, 21, 3, 0x636971);
    edge(5.6, 0, 1, 1, 0xd9c9ac);
    for (let k = 0; k < len; k += 10) {
      const t = k / len,
        x = a + t * (c - a),
        z = b + t * (d - b);
      box(x, 0.5, z, 1.4, 6, 2, 0xaca59c);
      if (k % 30 === 0)
        box(
          x,
          6.5,
          z + 2,
          4.4,
          1.7,
          2,
          k % 90 === 0 ? 0xffc14a : 0xe1e1da,
          angle,
        );
      if (Math.abs(x) < 102) continue;
      trees.add(
        x + (rand() - 0.5) * 4,
        8.5 + rand() * 3.5,
        z + 15 + (rand() - 0.5) * 5,
        6.5 + rand() * 5.5,
        6 + rand() * 6,
        7 + rand() * 3.5,
        shoreGreens[Math.floor(rand() * shoreGreens.length)],
        rand() * Math.PI * 2,
        -1,
      );
      if (k % 40 === 0) box(x, 10, z, 0.45, 10, 0.45, 0x514b42);
    }
  }
  // Low piers and irregular clustered tree belt along Queens and Brooklyn.
  for (let i = -86; i < 254; i++) {
    const x = 120 + i * 18,
      z =
        Math.min(-300 + 0.375 * x, 0.12 * x - 70) + Math.max(0, x - 3200) * 0.4;
    box(x, -1, z - 70, 20, 9, 140, 0x857967);
    box(x, 4, z, 20, 2.3, 4, 0xae9e85);
    trees.add(
      x + (rand() - 0.5) * 6,
      9 + rand() * 3.5,
      z - 5 - rand() * 6,
      11 + rand() * 7,
      6.5 + rand() * 7,
      9 + rand() * 4.5,
      shoreGreens[Math.floor(rand() * shoreGreens.length)],
      rand() * Math.PI * 2,
      -1,
    );
    if (i % 7 === 0) box(x, -2, z + 10, 34, 5, 24, 0x726962);
  }
  // Low waterfront blocks fill in the gaps below the roof-height cutoff.
  for (let i = 0; i < 92; i++) {
    const x = 1050 + i * 37;
    const z = 0.12 * x - 70 + Math.max(0, x - 3200) * 0.4;
    const height = 10 + rand() * 18;
    box(
      x,
      height / 2,
      z - 48 - rand() * 55,
      24 + rand() * 14,
      height,
      34,
      eraPalettes[0][i % eraPalettes[0].length],
      grid,
      1,
    );
  }
  trees.finish();
  blocks.finish();
  round.finish();
  shell.finish();
}

function ferry(parent) {
  const boat = new T.Group();
  parent.add(boat);
  const parts = batch(boat),
    box = parts.add;
  for (const [y, w, h, d, c] of [
    [0.58, 24, 1.3, 8, 0x143852],
    [1.32, 25, 0.35, 8.1, 0x42bed0],
    [2.38, 21, 1.85, 7, 0xffffff],
    [2.55, 21.1, 1.12, 7.08, 0x183446],
    [3.55, 22, 0.5, 7.7, 0xffffff],
    [4.35, 9, 1.25, 5.8, 0x224260],
    [5.06, 10, 0.21, 6, 0xffffff],
    [5.97, 0.12, 1.8, 0.12, 0x333333],
  ])
    box(0, y, 0, w, h, d, c);
  for (let i = -9; i <= 9; i += 1.5) box(i, 2.55, 0, 0.11, 1.2, 7.15, 0xffffff);
  parts.finish();
  const move = (t) => {
    const a = t * 0.018;
    boat.position.set(335 * Math.sin(a), waterY, 184 + 47 * Math.cos(a));
    boat.rotation.y = Math.atan2(47 * Math.sin(a), 335 * Math.cos(a));
  };
  move.boat = boat;
  return move;
}

function river(parent) {
  const water = new Reflector(new T.PlaneGeometry(11000, 11000), {
    textureWidth: profile.riverSize[0],
    textureHeight: profile.riverSize[1],
    multisample: 0,
    clipBias: 0.00001,
  });
  water.position.y = waterY;
  water.rotation.x = -Math.PI / 2;
  water.camera.layers.set(exteriorLayer);
  const mat = water.material;
  mat.uniforms.time = { value: 0 };
  mat.uniforms.cloudNoise = cloudNoise;
  mat.uniforms.dusk = dusk;
  mat.vertexShader = `
   uniform mat4 textureMatrix;
   varying vec4 uvMirror;
   varying vec3 surface;
   void main(){
     uvMirror=textureMatrix*vec4(position,1.);
     surface=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`;
  mat.fragmentShader = `
   uniform sampler2D tDiffuse,cloudNoise;
   uniform float time, dusk;
   varying vec4 uvMirror;
   varying vec3 surface;
   void main(){
     vec2 p=surface.xz;
     vec3 eye=normalize(cameraPosition-surface);
     float a=texture2D(cloudNoise,p*vec2(.012,.041)+time*.002).r-.5;
     float b=texture2D(cloudNoise,p.yx*vec2(.085,.023)-time*.003).r-.5;
     float c=texture2D(cloudNoise,p*.004+time*.0004).r-.5;
     float waves=(a+b*.68+c*.4);
     vec2 uv=uvMirror.xy/uvMirror.w;
     uv+=vec2(.014*(a+c),.063*waves);
     vec3 reflected=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
     vec3 deep=${
       WINTER
         ? "mix(vec3(.04,.10,.14),vec3(.10,.19,.25),waves+.45)*(1.-.58*dusk)"
         : "mix(vec3(.045,.135,.165),vec3(.12,.27,.33),waves+.45)*(1.-.58*dusk)"
     };
     float f=.30+.48*pow(1.-max(0.,eye.y),5.);
     vec3 color=mix(deep,reflected,f)+${WINTER ? ".22" : ".42"}*(1.-.7*dusk)*pow(max(waves,0.),6.);
     gl_FragColor=vec4(color,1.);
     #include <colorspace_fragment>
   }`;
  const reflect = water.onBeforeRender;
  let last = -Infinity;
  const previous = new T.Matrix4();
  water.onBeforeRender = function (renderer, scene, camera) {
    const now = performance.now();
    if (now - last < (previous.equals(camera.matrixWorld) ? 100 : 40)) return;
    previous.copy(camera.matrixWorld);
    last = now;
    reflect.call(this, renderer, scene, camera);
  };
  water.layers.set(exteriorLayer + 1);
  water.raycast = () => {};
  parent.add(water);
  return (t) => (mat.uniforms.time.value = t);
}

// ---------------------------------------------------------------------------
// Realistic CC0 textured summer-green linden trees (2 draw calls + 1 shadow pass)
// ---------------------------------------------------------------------------
async function loadTreeTexture(url, renderer, isColor, repeat = false) {
  const tex = await new T.TextureLoader().loadAsync(url);
  if (Number.isFinite(profile.maxTextureDim) && tex.image) {
    const capped = capImage(tex.image, profile.maxTextureDim);
    if (capped !== tex.image) {
      tex.image = capped;
      tex.needsUpdate = true;
    }
  }
  tex.colorSpace = isColor ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(
    8,
    profile.maxAnisotropy,
    renderer.capabilities.getMaxAnisotropy(),
  );
  tex.needsUpdate = true;
  return tex;
}

function makeBarkMaterial(barkColor, barkNormal, windTime) {
  return new T.ShaderMaterial({
    uniforms: {
      barkColor: { value: barkColor },
      barkNormal: { value: barkNormal },
      dusk,
      sunDay: { value: sunDay },
      sunDusk: { value: duskSun },
      windTime,
    },
    vertexShader: `
      attribute vec3 aTangent;
      attribute float aAo;
      attribute float aSway;
      attribute float aPhase;
      uniform float windTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vTangent;
      varying vec3 vWorld;
      varying float vAo;
      void main() {
        vec3 pos = position;
        float sway = aSway * aSway;
        pos.x += sin(windTime * 1.15 + aPhase + pos.y * 0.45) * 0.032 * sway;
        pos.z += cos(windTime * 0.85 + aPhase * 1.3 + pos.y * 0.35) * 0.024 * sway;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vTangent = normalize(mat3(modelMatrix) * aTangent);
        vUv = uv;
        vAo = aAo;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D barkColor;
      uniform sampler2D barkNormal;
      uniform float dusk;
      uniform vec3 sunDay;
      uniform vec3 sunDusk;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vTangent;
      varying vec3 vWorld;
      varying float vAo;
      void main() {
        vec3 base = texture2D(barkColor, vUv).rgb;
        vec3 mapN = texture2D(barkNormal, vUv).rgb * 2.0 - 1.0;
        vec3 N = normalize(vNormal);
        vec3 T = normalize(vTangent - N * dot(vTangent, N));
        vec3 B = cross(N, T);
        vec3 nn = normalize(T * (mapN.x * 0.9) + B * (mapN.y * 0.9) + N * mapN.z);
        vec3 L = normalize(mix(sunDay, sunDusk, dusk));
        float wrap = max(0.0, (dot(nn, L) + 0.18) / 1.18);
        vec3 skyAmb = mix(vec3(0.56, 0.62, 0.72), vec3(0.22, 0.27, 0.44), dusk);
        vec3 gndAmb = mix(vec3(0.46, 0.40, 0.32), vec3(0.14, 0.12, 0.16), dusk);
        vec3 amb = mix(gndAmb, skyAmb, nn.y * 0.5 + 0.5) * 0.72 * vAo;
        vec3 dir = mix(vec3(1.05, 0.98, 0.86), vec3(0.95, 0.48, 0.24), dusk) * wrap * (1.0 - 0.62 * dusk);
        vec3 col = base * (amb + dir * (0.45 + 0.55 * vAo));
        ${
          WINTER
            ? `float branchSnow = smoothstep(0.46, 0.86, nn.y) * (0.45 + 0.55 * vAo);
        vec3 snowCol = mix(vec3(0.82, 0.87, 0.92), vec3(0.36, 0.42, 0.56), dusk);
        col = mix(col, snowCol, branchSnow * 0.82);`
            : ""
        }
        float dist = length(vWorld - cameraPosition);
        float haze = 1.0 - exp(-max(0.0, dist - 80.0) * 0.0005);
        vec3 mist = mix(${WINTER ? "vec3(0.82, 0.86, 0.90)" : "vec3(0.585, 0.727, 0.839)"}, vec3(0.28, 0.29, 0.42), dusk);
        gl_FragColor = vec4(mix(col, mist, haze * 0.6), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function makeFoliageMaterial(leafColor, leafNormal, windTime) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      leafColor: { value: leafColor },
      leafNormal: { value: leafNormal },
      dusk,
      sunDay: { value: sunDay },
      sunDusk: { value: duskSun },
      windTime,
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aAo;
      attribute float aTip;
      attribute float aPhase;
      uniform float windTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vAo;
      varying float vTip;
      void main() {
        vec3 pos = position;
        float flutter = 0.018 * aTip;
        float sway = 0.042;
        pos.x += sin(windTime * 1.15 + aPhase + pos.y * 0.45) * sway
               + sin(windTime * 3.1 + aPhase * 3.7 + pos.x * 2.1 + pos.z * 1.9) * flutter;
        pos.y += cos(windTime * 2.4 + aPhase * 2.3 + pos.z * 2.3) * (flutter * 0.6);
        pos.z += cos(windTime * 0.85 + aPhase * 1.3 + pos.y * 0.35) * (sway * 0.75);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vColor = color;
        vAo = aAo;
        vTip = aTip;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D leafColor;
      uniform sampler2D leafNormal;
      uniform float dusk;
      uniform vec3 sunDay;
      uniform vec3 sunDusk;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vColor;
      varying vec3 vWorld;
      varying float vAo;
      varying float vTip;
      void main() {
        vec4 tex = texture2D(leafColor, vUv);
        float dist = length(vWorld - cameraPosition);
        // Relax alpha cutoff gently with distance so mipmaps never thin crowns into sticks.
        float cutoff = mix(0.42, 0.24, smoothstep(14.0, 55.0, dist));
        if (tex.a < cutoff) discard;

        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 mapN = texture2D(leafNormal, vUv).rgb * 2.0 - 1.0;
        // Soft normal perturbation without requiring per-vertex foliage tangents.
        vec3 upRef = abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 T = normalize(cross(upRef, N));
        vec3 B = cross(N, T);
        vec3 nn = normalize(N + (T * mapN.x + B * mapN.y) * 0.42);

        vec3 L = normalize(mix(sunDay, sunDusk, dusk));
        vec3 V = normalize(cameraPosition - vWorld);
        float wrap = max(0.0, (dot(nn, L) + 0.36) / 1.36);

        vec3 base = tex.rgb * vColor;
        // Cool sky bounce from above, warm travertine bounce from below, scaled by canopy AO.
        vec3 skyAmb = mix(vec3(0.58, 0.68, 0.78), vec3(0.22, 0.28, 0.46), dusk);
        vec3 gndAmb = mix(vec3(0.44, 0.40, 0.30), vec3(0.11, 0.10, 0.13), dusk);
        vec3 amb = mix(gndAmb, skyAmb, nn.y * 0.5 + 0.5) * 0.88 * mix(0.42, 1.0, vAo);
        vec3 dir = mix(vec3(1.12, 1.06, 0.84), vec3(1.0, 0.52, 0.25), dusk) * wrap * (1.0 - 0.62 * dusk);
        // Backlit subsurface translucency when looking toward the sun through leaves.
        float back = pow(max(0.0, dot(V, -L)), 2.8);
        vec3 sss = vec3(0.55, 0.72, 0.18) * back * (0.35 + 0.65 * vTip) * (0.45 + 0.55 * vAo) * (1.0 - 0.75 * dusk);

        vec3 col = base * (amb + dir * (0.38 + 0.62 * vAo)) + base * sss * 1.15;
        float haze = 1.0 - exp(-max(0.0, dist - 80.0) * 0.0005);
        vec3 mist = mix(vec3(0.585, 0.727, 0.839), vec3(0.28, 0.29, 0.42), dusk);
        gl_FragColor = vec4(mix(col, mist, haze * 0.55), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function makeShadowMaterial(shadowTex) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      shadowTex: { value: shadowTex },
      dusk,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D shadowTex;
      uniform float dusk;
      varying vec2 vUv;
      void main() {
        vec4 s = texture2D(shadowTex, vUv);
        float alpha = s.a * 0.50 * (1.0 - dusk);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(s.rgb, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

async function esplanade(parent, rand) {
  const parts = batch(parent),
    box = parts.add;

  // Continue the island underneath the two wings visible past the stair landings.
  box(-49, -2.6, 16, 82, 5.08, 30, 0x988976);
  box(21, -2.6, -34, 26, 5.08, 54, 0x988976);
  for (let j = 0; j < 7; j++) {
    const reach = 0.24 + j * 0.28;
    for (let i = 0; i < 27; i++) {
      const u = 1.5 + 3 * i + (j % 2) * 1.4;
      const color = [0xc6b9a5, 0xb4ad9d, 0xd4c9b5, 0xaea593][(i + 3 * j) % 4];
      const h = -0.41 - 0.69 * j;
      box(-8 - u, h, 31 + reach / 2, 2.96, 0.67, reach, color);
      if (i < 18) box(34 + reach / 2, h, -7 - u, reach, 0.67, 2.96, color);
    }
  }
  // Background planter walls along the far edges.
  for (let i = 2; i < 10; i++) {
    const u = 4 + i * 5.1;
    box(-8 - u, 0.32, 30, 5.1, 0.8, 2, 0xafa086);
    box(33, 0.32, -7 - u, 2, 0.8, 5.1, 0xafa086);
  }
  parts.finish();

  const rendererRef = parent.userData.renderer;
  const [barkColor, barkNormal, leafColor, leafNormal, shadowTex] = WINTER
    ? [
        ...(await Promise.all([
          loadTreeTexture("./exterior/bark-color.webp", rendererRef, true, true),
          loadTreeTexture("./exterior/bark-normal.webp", rendererRef, false, true),
        ])),
        null,
        null,
        null,
      ]
    : await Promise.all([
        loadTreeTexture("./exterior/bark-color.webp", rendererRef, true, true),
        loadTreeTexture("./exterior/bark-normal.webp", rendererRef, false, true),
        loadTreeTexture("./exterior/leaves-color.webp", rendererRef, true, false),
        loadTreeTexture("./exterior/leaves-normal.webp", rendererRef, false, false),
        loadTreeTexture("./exterior/dappled-shadow.webp", rendererRef, true, false),
      ]);

  // Buffers for 1 merged wood mesh + 1 merged foliage mesh + 1 dappled shadow mesh.
  const wPos = [],
    wNorm = [],
    wTang = [],
    wUv = [],
    wAo = [],
    wSway = [],
    wPhase = [],
    wIdx = [];
  const fPos = [],
    fNorm = [],
    fUv = [],
    fCol = [],
    fAo = [],
    fTip = [],
    fPhase = [],
    fIdx = [];
  const sPos = [],
    sUv = [],
    sIdx = [];

  const tmp = new T.Vector3(),
    tangent = new T.Vector3(),
    bitan = new T.Vector3(),
    upVec = new T.Vector3(0, 1, 0),
    dir = new T.Vector3(),
    sideVec = new T.Vector3(),
    normalVec = new T.Vector3();

  // Clamp a point (in study-local coords) against the tree's clearance envelope.
  function clampPoint(p, cx, cz, limits) {
    if (limits.xMin !== undefined) p.x = Math.max(cx + limits.xMin, p.x);
    if (limits.xMax !== undefined) p.x = Math.min(cx + limits.xMax, p.x);
    if (limits.zMin !== undefined) p.z = Math.max(cz + limits.zMin, p.z);
    if (limits.zMax !== undefined) p.z = Math.min(cz + limits.zMax, p.z);
    return p;
  }

  // Sweep a tapered parallel-transport tube along a sequence of 3D points.
  function addTube(pts, radii, sides, aos, sways, phase, cx, cz, limits, rootFlareY = null) {
    if (pts.length < 2) return;
    const baseVertex = wPos.length / 3;
    let prevRef = new T.Vector3(1, 0, 0);
    let vDist = (phase * 0.7) % 1;
    for (let i = 0; i < pts.length; i++) {
      const p = clampPoint(pts[i].clone(), cx, cz, limits);
      if (i === 0) dir.subVectors(pts[1], pts[0]).normalize();
      else if (i === pts.length - 1) dir.subVectors(pts[i], pts[i - 1]).normalize();
      else dir.subVectors(pts[i + 1], pts[i - 1]).normalize();
      if (i > 0) vDist += pts[i].distanceTo(pts[i - 1]) / 0.85;

      // Parallel transport frame avoids twisting artifacts along curves.
      if (Math.abs(prevRef.dot(dir)) > 0.92) {
        prevRef.set(Math.abs(dir.y) < 0.8 ? 0 : 0, Math.abs(dir.y) < 0.8 ? 1 : 0, 1);
      }
      bitan.crossVectors(dir, prevRef).normalize();
      tangent.crossVectors(bitan, dir).normalize();
      prevRef.copy(tangent);

      const baseR = radii[i];
      const flare =
        rootFlareY !== null
          ? Math.exp(-Math.max(0, p.y - rootFlareY) / 0.22)
          : 0;
      const uWrap = Math.max(1, Math.round((2 * Math.PI * Math.max(baseR, 0.04)) / 0.65));

      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const ca = Math.cos(a),
          sa = Math.sin(a);
        const lobe =
          1 +
          flare * (0.42 + 0.24 * Math.sin(a * 3 + phase) + 0.14 * Math.sin(a * 5 + 1.3)) +
          (baseR > 0.045 ? 0.03 * Math.sin(a * 3 + p.y * 2.1 + phase) : 0);
        const r = baseR * lobe;
        const nx = tangent.x * ca + bitan.x * sa;
        const ny = tangent.y * ca + bitan.y * sa + flare * 0.28;
        const nz = tangent.z * ca + bitan.z * sa;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        wPos.push(p.x + (tangent.x * ca + bitan.x * sa) * r, p.y + (tangent.y * ca + bitan.y * sa) * r, p.z + (tangent.z * ca + bitan.z * sa) * r);
        wNorm.push(nx / nLen, ny / nLen, nz / nLen);
        // Tangential direction around circumference matches bark vertical ridges.
        wTang.push(-tangent.x * sa + bitan.x * ca, -tangent.y * sa + bitan.y * ca, -tangent.z * sa + bitan.z * ca);
        wUv.push((s / sides) * uWrap, vDist);
        wAo.push(aos[i] * (1 - 0.25 * flare));
        wSway.push(sways[i]);
        wPhase.push(phase);
      }
      if (i > 0) {
        const row0 = baseVertex + (i - 1) * (sides + 1);
        const row1 = baseVertex + i * (sides + 1);
        for (let s = 0; s < sides; s++) {
          wIdx.push(row0 + s, row1 + s, row0 + s + 1);
          wIdx.push(row0 + s + 1, row1 + s, row1 + s + 1);
        }
      }
    }
  }

  // Add a folded V-shaped multi-leaf sprig card (6 vertices, 4 triangles).
  // Steers outward direction away from tight wall limits and skips cards whose
  // base lies too close, preventing flattened vertical leaf fins on clamp planes.
  function addSprig(origin, outDir, size, qIdx, flipX, ao, colHex, phase, cx, cz, limits) {
    const fwd = outDir.clone().normalize();
    if (limits.zMin !== undefined && limits.zMin > -1.6 && origin.z + fwd.z * size < cz + limits.zMin) {
      const avail = origin.z - (cz + limits.zMin);
      if (avail < 0.14) return;
      fwd.z = Math.max(fwd.z, 0.28);
      fwd.normalize();
      size = Math.min(size, avail * 1.15);
    }
    if (limits.xMin !== undefined && limits.xMin > -1.6 && origin.x + fwd.x * size < cx + limits.xMin) {
      const avail = origin.x - (cx + limits.xMin);
      if (avail < 0.14) return;
      fwd.x = Math.max(fwd.x, 0.28);
      fwd.normalize();
      size = Math.min(size, avail * 1.15);
    }
    if (limits.xMax !== undefined && limits.xMax < 1.3 && origin.x + fwd.x * size > cx + limits.xMax) {
      const avail = (cx + limits.xMax) - origin.x;
      if (avail < 0.14) return;
      fwd.x = Math.min(fwd.x, -0.28);
      fwd.normalize();
      size = Math.min(size, avail * 1.15);
    }
    const start = fPos.length / 3;
    const ref = Math.abs(fwd.y) > 0.88 ? new T.Vector3(1, 0, 0) : upVec;
    sideVec.crossVectors(fwd, ref).normalize();
    normalVec.crossVectors(sideVec, fwd).normalize();
    // Ensure upward-ish canopy normal bias for cohesive sunlight hemisphere shading
    if (normalVec.y < -0.25) normalVec.negate();

    const fold = (rand() * 0.16 + 0.14) * (rand() < 0.5 ? 1 : -1) * size;
    const camber = (rand() * 0.10 - 0.03) * size;
    const halfW = size * 0.44;
    const col = new T.Color(colHex);
    const u0 = (qIdx % 2) * 0.5;
    const v0 = qIdx < 2 ? 0.5 : 0.0; // flipY = true: top row is v=[0.5, 1.0]

    for (let row = 0; row < 2; row++) {
      const t = row; // 0 = twig base, 1 = sprig tip
      for (let k = 0; k < 3; k++) {
        const s = k / 2; // 0 = left, 0.5 = center crease, 1 = right
        const across = (s - 0.5) * 2 * halfW;
        const creaseLift = Math.abs(s - 0.5) * 2 * fold + (row ? camber : 0);
        tmp
          .copy(origin)
          .addScaledVector(fwd, t * size)
          .addScaledVector(sideVec, across)
          .addScaledVector(normalVec, creaseLift);
        // CRITICAL: clamp outer vertex (not just card center) against walls!
        clampPoint(tmp, cx, cz, limits);
        fPos.push(tmp.x, tmp.y, tmp.z);
        const sideTilt = (s === 0 ? -0.32 : s === 2 ? 0.32 : 0) * Math.sign(fold);
        fNorm.push(
          normalVec.x + sideVec.x * sideTilt,
          normalVec.y + sideVec.y * sideTilt + 0.18,
          normalVec.z + sideVec.z * sideTilt,
        );
        const uLocal = flipX ? 1 - s : s;
        fUv.push(u0 + 0.01 + uLocal * 0.48, v0 + 0.01 + t * 0.48);
        fCol.push(col.r, col.g, col.b);
        fAo.push(ao * (0.86 + 0.14 * t));
        fTip.push(t);
        fPhase.push(phase);
      }
    }
    // Two V-folded quads (left + right half of the sprig)
    fIdx.push(start + 0, start + 1, start + 4, start + 0, start + 4, start + 3);
    fIdx.push(start + 1, start + 2, start + 5, start + 1, start + 5, start + 4);
  }

  // Add clipped soft dappled shadow quad onto walkable deck bounds.
  function addClippedShadow(cx, cz, y, radius, bounds) {
    const x0 = cx - radius,
      x1 = cx + radius,
      z0 = cz - radius,
      z1 = cz + radius;
    const cx0 = Math.max(x0, bounds.xMin),
      cx1 = Math.min(x1, bounds.xMax),
      cz0 = Math.max(z0, bounds.zMin),
      cz1 = Math.min(z1, bounds.zMax);
    if (cx1 - cx0 < 0.25 || cz1 - cz0 < 0.25) return;
    const u0 = (cx0 - x0) / (x1 - x0),
      u1 = (cx1 - x0) / (x1 - x0),
      v0 = (cz0 - z0) / (z1 - z0),
      v1 = (cz1 - z0) / (z1 - z0);
    const k = sPos.length / 3;
    sPos.push(cx0, y, cz0, cx1, y, cz0, cx1, y, cz1, cx0, y, cz1);
    sUv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    sIdx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }

  // Build one lush multi-order summer-green linden tree.
  const leafPalette = [0x8ea862, 0x7b9850, 0x9db46e, 0x6f8d48, 0xadc078];
  const sprigsPerBough = profile.mobile ? 32 : 54;

  // Softly pull sprig origin away from any wall-facing clamp so crowns keep a
  // natural ruffled silhouette instead of a flat sheared hedge line.
  function softenWallEdge(origin, cx, cz, limits) {
    if (limits.zMin !== undefined && limits.zMin > -1.6) {
      const margin = 0.36 + rand() * 0.24;
      origin.z = Math.max(origin.z, cz + limits.zMin + margin);
    }
    if (limits.xMin !== undefined && limits.xMin > -1.6) {
      const margin = 0.36 + rand() * 0.24;
      origin.x = Math.max(origin.x, cx + limits.xMin + margin);
    }
    if (limits.xMax !== undefined && limits.xMax < 1.3) {
      const margin = 0.32 + rand() * 0.22;
      origin.x = Math.min(origin.x, cx + limits.xMax - margin);
    }
    return origin;
  }

  function buildLinden(cx, cz, baseY, skirtY, height, spread, limits, shadowBounds, deckY) {
    const phase = rand() * Math.PI * 2;
    const leanX = (rand() - 0.5) * 0.16;
    const leanZ = (rand() - 0.5) * 0.16;
    const crownCenterY = baseY + height * 0.68;

    // Order 0: Organic curved trunk with fluted root flare at exact planter/soil top.
    const trunkPts = [];
    const trunkRadii = [];
    const trunkAos = [];
    const trunkSways = [];
    const trunkSteps = 9;
    for (let i = 0; i <= trunkSteps; i++) {
      const t = i / trunkSteps;
      const y = i === 0 ? skirtY : baseY + t * (height * 0.62);
      const sx = leanX * t + Math.sin(t * Math.PI * 1.4 + phase) * 0.06 * t;
      const sz = leanZ * t + Math.cos(t * Math.PI * 1.2 + phase) * 0.06 * t;
      trunkPts.push(new T.Vector3(cx + sx, y, cz + sz));
      const r = i === 0 ? 0.19 : 0.165 * (1 - 0.84 * t) + 0.008 * Math.sin(t * 9);
      trunkRadii.push(Math.max(0.022, r));
      trunkAos.push(0.68 + 0.24 * t);
      trunkSways.push(t * 0.45);
    }
    addTube(trunkPts, trunkRadii, 10, trunkAos, trunkSways, phase, cx, cz, limits, baseY);

    // Order 1: 6-7 primary ascending boughs seated cleanly inside the trunk center.
    const boughCount = 6 + (rand() < 0.45 ? 1 : 0);
    for (let b = 0; b < boughCount; b++) {
      const frac = 0.46 + (b / boughCount) * 0.52;
      const trunkIdx = Math.min(trunkPts.length - 1, Math.floor(frac * (trunkPts.length - 1)));
      const anchor = trunkPts[trunkIdx].clone();
      const trunkRAtFork = trunkRadii[trunkIdx];
      const az = phase + b * 2.39996 + (rand() - 0.5) * 0.35;
      const dx = Math.cos(az),
        dz = Math.sin(az);
      // Natural phototropic reach (biased gently outward where space permits)
      const reach = spread * (0.66 + 0.28 * Math.sin((b + 0.7) * 1.3));
      const rise = 1.45 + rand() * 0.85 + (b === boughCount - 1 ? 0.55 : 0);

      const bPts = [];
      const bRad = [];
      const bAo = [];
      const bSw = [];
      const steps = 5;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const arc = Math.sin(t * Math.PI * 0.55);
        // Seat the bough root slightly downward and dead-center inside the trunk
        // so the fork reads organically with zero cylinder seam.
        const px = anchor.x + dx * reach * arc + (rand() - 0.5) * 0.04;
        const py =
          anchor.y +
          (s === 0 ? -0.09 : rise * Math.pow(t, 0.86) + Math.sin(t * Math.PI) * 0.14);
        const pz = anchor.z + dz * reach * arc + (rand() - 0.5) * 0.04;
        bPts.push(new T.Vector3(px, py, pz));
        bRad.push(Math.min(trunkRAtFork * 0.78, 0.076) * (1 - 0.68 * t));
        bAo.push(0.58 + 0.40 * t);
        bSw.push(0.35 + 0.65 * t);
      }
      addTube(bPts, bRad, 6, bAo, bSw, phase + b * 0.3, cx, cz, limits);

      // Order 2: 2-3 secondary limbs branching cleanly off each bough
      const subCount = 2 + (rand() < 0.55 ? 1 : 0);
      const twigTips = [bPts[2], bPts[3], bPts[4], bPts[5]];
      for (let k = 0; k < subCount; k++) {
        const tStart = 0.42 + k * 0.22;
        const sIdx = Math.min(bPts.length - 1, Math.floor(tStart * (bPts.length - 1)));
        const startPt = bPts[sIdx].clone();
        const sAz = az + (k % 2 === 0 ? 1 : -1) * (0.48 + rand() * 0.42);
        const sReach = spread * (0.34 + rand() * 0.18);
        const sRise = 0.65 + rand() * 0.52;
        const sPts = [];
        const sRad = [];
        const sAo = [];
        const sSw = [];
        for (let m = 0; m <= 3; m++) {
          const mt = m / 3;
          sPts.push(
            new T.Vector3(
              startPt.x + Math.cos(sAz) * sReach * mt,
              startPt.y + sRise * Math.pow(mt, 0.82),
              startPt.z + Math.sin(sAz) * sReach * mt,
            ),
          );
          sRad.push(0.035 * (1 - 0.62 * mt));
          sAo.push(0.75 + 0.25 * mt);
          sSw.push(0.65 + 0.35 * mt);
        }
        addTube(sPts, sRad, 5, sAo, sSw, phase + b + k * 0.2, cx, cz, limits);
        twigTips.push(sPts[1], sPts[2], sPts[3]);

        // Order 3: fine terminal twig(s) visible through gaps (extra twig in winter)
        const twigCount = WINTER ? 2 : 1;
        for (let tw = 0; tw < twigCount; tw++) {
          const tip = sPts[tw === 0 ? 3 : 2].clone();
          const tAz = sAz + (tw === 0 ? 1 : -1) * (0.35 + rand() * 0.55);
          const tipEnd = new T.Vector3(
            tip.x + Math.cos(tAz) * (tw === 0 ? 0.42 : 0.34),
            tip.y + 0.24 + rand() * 0.26,
            tip.z + Math.sin(tAz) * (tw === 0 ? 0.42 : 0.34),
          );
          addTube([tip, tipEnd], [0.017, 0.008], 4, [0.9, 1.0], [0.9, 1.0], phase + k + tw * 0.3, cx, cz, limits);
          twigTips.push(tipEnd);
        }
      }

      if (!WINTER) {
        // Distribute folded V-shaped alpha-tested leaf sprigs across mid-limbs and twig tips
        // leaving natural sky pockets between bough clusters.
        for (let i = 0; i < sprigsPerBough; i++) {
          const tip = twigTips[Math.floor(rand() * twigTips.length)];
          const jitterAz = rand() * Math.PI * 2;
          const jitterR = 0.06 + rand() * 0.52;
          const jitterY = (rand() - 0.42) * 0.52;
          const origin = softenWallEdge(
            new T.Vector3(
              tip.x + Math.cos(jitterAz) * jitterR,
              tip.y + jitterY,
              tip.z + Math.sin(jitterAz) * jitterR,
            ),
            cx,
            cz,
            limits,
          );
          const out = new T.Vector3(
            origin.x - cx + (rand() - 0.5) * 0.72,
            (origin.y - crownCenterY) * 0.65 + (rand() - 0.2) * 0.8,
            origin.z - cz + (rand() - 0.5) * 0.72,
          );
          if (out.lengthSq() < 0.01) out.set(Math.cos(jitterAz), 0.5, Math.sin(jitterAz));
          const distFromCenter = Math.hypot(origin.x - cx, (origin.y - crownCenterY) * 0.85, origin.z - cz);
          const ao = T.MathUtils.clamp(
            0.34 + 0.58 * (distFromCenter / Math.max(spread, 1)) + 0.16 * ((origin.y - crownCenterY) / Math.max(height * 0.35, 1)),
            0.32,
            1.0,
          );
          const cardSize = (0.72 + rand() * 0.34) * (ao > 0.76 ? 0.94 : 1.06);
          const colHex = leafPalette[Math.floor(rand() * leafPalette.length)];
          addSprig(
            origin,
            out,
            cardSize,
            Math.floor(rand() * 4),
            rand() < 0.5,
            ao,
            colHex,
            phase + i * 0.07,
            cx,
            cz,
            limits,
          );
        }
      }
    }

    // Continuing central leader extending smoothly from the tapered trunk apex
    // so there is never a flat open horizontal stump inside the canopy.
    const apex = trunkPts[trunkPts.length - 1];
    const leaderEnd = new T.Vector3(
      apex.x + (rand() - 0.5) * 0.24,
      apex.y + 1.05 + rand() * 0.45,
      apex.z + (rand() - 0.5) * 0.24,
    );
    const leaderMid = apex.clone().lerp(leaderEnd, 0.5);
    leaderMid.x += (rand() - 0.5) * 0.12;
    leaderMid.z += (rand() - 0.5) * 0.12;
    addTube([apex, leaderMid, leaderEnd], [0.024, 0.016, 0.006], 5, [0.85, 0.94, 1.0], [0.65, 0.82, 1.0], phase + 1.7, cx, cz, limits);

    if (!WINTER) {
      // Crown apex filler sprigs so the top dome reads lush and continuous.
      const apexCount = profile.mobile ? 12 : 18;
      for (let i = 0; i < apexCount; i++) {
        const a = rand() * Math.PI * 2;
        const r = rand() * spread * 0.56;
        const origin = softenWallEdge(
          new T.Vector3(
            apex.x + Math.cos(a) * r,
            apex.y + 0.75 + rand() * 1.15,
            apex.z + Math.sin(a) * r,
          ),
          cx,
          cz,
          limits,
        );
        const out = new T.Vector3(Math.cos(a) * 0.7, 0.75 + rand() * 0.4, Math.sin(a) * 0.7);
        const colHex = leafPalette[Math.floor(rand() * leafPalette.length)];
        addSprig(
          origin,
          out,
          0.74 + rand() * 0.28,
          Math.floor(rand() * 4),
          rand() < 0.5,
          0.74 + rand() * 0.26,
          colHex,
          phase + 3.1 + i * 0.09,
          cx,
          cz,
          limits,
        );
      }

      // Soft dappled shadow offset along daylight sun vector (sun is at +26, +52, -80).
      if (shadowBounds) {
        addClippedShadow(cx - 0.85, cz + 2.55, deckY + 0.044, spread * 1.48, shadowBounds);
      }
    }
  }

  // 1) 11 River Walk lindens — planter stone/iron grates top out at walkY + 0.46.
  //    Arcade wall sits 1.60 m from trunk center; clamp wall side to <= 1.44 m,
  //    let river side reach 2.02 m for a natural phototropic canopy.
  const southDeckBounds = { xMin: -7.4, xMax: 47.4, zMin: 40.25, zMax: 47.4 };
  const eastDeckBounds = { xMin: 40.25, xMax: 47.4, zMin: -17.8, zMax: 47.4 };
  for (const [x, z] of lindens) {
    const isSouthRow = z > 40.5 && x < 41.0;
    const isEastRow = x > 40.5 && z < 40.5;
    const limits = isSouthRow
      ? { zMin: -1.18, zMax: 2.05, xMin: -1.95, xMax: 1.95 }
      : isEastRow
        ? { xMin: -1.18, xMax: 2.05, zMin: -1.95, zMax: 1.95 }
        : { xMin: -1.95, xMax: 1.95, zMin: -1.95, zMax: 1.95 };
    const bounds = isSouthRow ? southDeckBounds : eastDeckBounds;
    buildLinden(x, z, walkY + 0.46, walkY + 0.30, 5.4 + rand() * 0.9, 1.85, limits, bounds, walkY);
  }

  // 2) 6 background esplanade trees — planter walls top out at y = 0.72.
  for (let i = 2; i < 5; i++) {
    const u = 4 + i * 5.1;
    buildLinden(-8 - u, 30, 0.66, 0.45, 5.1 + rand() * 0.7, 1.75, { xMin: -1.9, xMax: 1.9, zMin: -1.9, zMax: 1.9 }, null, 0);
    buildLinden(33, -7 - u, 0.66, 0.45, 5.1 + rand() * 0.7, 1.75, { xMin: -1.9, xMax: 1.9, zMin: -1.9, zMax: 1.9 }, null, 0);
  }

  // 3) 6 Garden Path trees — stone planters top out at y = 0.645 (soil bed inside rim);
  //    inner gallery walls sit only 1.10 m from trunk centers along X -> clamp EVERY vertex |dx| <= 1.02 m!
  const gardenWalkBounds = { xMin: -13.9, xMax: -10.1, zMin: 7.5, zMax: 22.0 };
  const groundcoverLimits = { xMin: -0.74, xMax: 0.74, zMin: -1.72, zMax: 1.72 };
  const groundcoverPalette = [0x5d7a3c, 0x4c6831, 0x6f8d48, 0x435b2c];
  for (const side of [-1, 1]) {
    for (const z of [10, 14, 18]) {
      const gx = -12 + side * 2.82;
      // Front Garden Path pair shifts south to z = 10.90 with zMin = -1.02 so
      // 10.90 - 1.02 = 9.88 clears the entrance canopy overhang (z <= 9.70).
      const isFront = z === 10;
      const gzTree = isFront ? 10.90 : z;
      buildLinden(
        gx,
        gzTree,
        0.645,
        0.50,
        4.65 + rand() * 0.55,
        1.42,
        { xMin: -1.02, xMax: 1.02, zMin: isFront ? -1.02 : -1.65, zMax: 1.65 },
        gardenWalkBounds,
        0,
      );
      if (!WINTER) {
        // Low textured alpha-cutout groundcover sprigs matching the tree foliage above
        // (strictly y <= 0.92 m and on exteriorLayer=15, raycast = () => {}).
        const bedSprigs = profile.mobile ? 12 : 20;
        for (let g = 0; g < bedSprigs; g++) {
          const gz = z - 1.5 + (g / Math.max(bedSprigs - 1, 1)) * 3.0 + (rand() - 0.5) * 0.16;
          if (Math.abs(gz - gzTree) < 0.24) continue;
          const ox = gx + (rand() - 0.5) * 0.96;
          const az = rand() * Math.PI * 2;
          const out = new T.Vector3(Math.cos(az) * 0.85, 0.52 + rand() * 0.35, Math.sin(az) * 0.85);
          addSprig(
            new T.Vector3(ox, 0.625, gz),
            out,
            0.32 + rand() * 0.16,
            Math.floor(rand() * 4),
            rand() < 0.5,
            0.62 + rand() * 0.28,
            groundcoverPalette[Math.floor(rand() * groundcoverPalette.length)],
            rand() * Math.PI * 2,
            gx,
            z,
            groundcoverLimits,
          );
        }
      }
    }
  }

  const windTime = { value: 0 };

  const woodGeo = new T.BufferGeometry();
  woodGeo.setAttribute("position", new T.Float32BufferAttribute(wPos, 3));
  woodGeo.setAttribute("normal", new T.Float32BufferAttribute(wNorm, 3));
  woodGeo.setAttribute("aTangent", new T.Float32BufferAttribute(wTang, 3));
  woodGeo.setAttribute("uv", new T.Float32BufferAttribute(wUv, 2));
  woodGeo.setAttribute("aAo", new T.Float32BufferAttribute(wAo, 1));
  woodGeo.setAttribute("aSway", new T.Float32BufferAttribute(wSway, 1));
  woodGeo.setAttribute("aPhase", new T.Float32BufferAttribute(wPhase, 1));
  woodGeo.setIndex(wIdx);
  woodGeo.computeBoundingSphere();
  parent.add(new T.Mesh(woodGeo, makeBarkMaterial(barkColor, barkNormal, windTime)));

  if (!WINTER) {
    const leafGeo = new T.BufferGeometry();
    leafGeo.setAttribute("position", new T.Float32BufferAttribute(fPos, 3));
    leafGeo.setAttribute("normal", new T.Float32BufferAttribute(fNorm, 3));
    leafGeo.setAttribute("uv", new T.Float32BufferAttribute(fUv, 2));
    leafGeo.setAttribute("color", new T.Float32BufferAttribute(fCol, 3));
    leafGeo.setAttribute("aAo", new T.Float32BufferAttribute(fAo, 1));
    leafGeo.setAttribute("aTip", new T.Float32BufferAttribute(fTip, 1));
    leafGeo.setAttribute("aPhase", new T.Float32BufferAttribute(fPhase, 1));
    leafGeo.setIndex(fIdx);
    leafGeo.computeBoundingSphere();
    parent.add(new T.Mesh(leafGeo, makeFoliageMaterial(leafColor, leafNormal, windTime)));

    const shadGeo = new T.BufferGeometry();
    shadGeo.setAttribute("position", new T.Float32BufferAttribute(sPos, 3));
    shadGeo.setAttribute("uv", new T.Float32BufferAttribute(sUv, 2));
    shadGeo.setIndex(sIdx);
    shadGeo.computeBoundingSphere();
    const shadMesh = new T.Mesh(shadGeo, makeShadowMaterial(shadowTex));
    shadMesh.renderOrder = 1;
    parent.add(shadMesh);
  }

  return (t) => {
    windTime.value = t;
  };
}

export async function waterfront(room, renderer) {
  const response = await fetch("./midtown.json");
  if (!response.ok) throw Error("Unable to load Midtown building geometry");
  const { buildings } = await response.json();
  const group = new T.Group();
  group.userData.previewOnly = true;
  group.userData.renderer = renderer;
  room.group.add(group);
  let seed = 1941;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const distant = new T.Group();
  distant.position.set(0, 0, 31);
  group.add(distant);
  city(distant, buildings, rand);
  const swayTrees = await esplanade(group, rand);
  const move = ferry(distant);
  group.traverse((o) => {
    o.layers.set(exteriorLayer);
    o.raycast = () => {};
  });
  const boat = [];
  move.boat.traverse((o) => o.isMesh && boat.push(o));
  bakeShadows(renderer, distant, boat);
  const ripple = river(group);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  room.animate = (t) => {
    const time = reduced.matches ? 0 : t;
    move(time);
    ripple(time);
    swayTrees(time);
  };
  room.animate(0);
}
