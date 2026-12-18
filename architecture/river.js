import { lindens, walkY } from "./walk";
import { profile } from "../profile";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { cloudNoise, dusk, duskSun } from "./sky";

// The reflection camera sees only the exterior and sky. Keep both off the
// indoor cameras, including the gallery mirrors and the Water Court pool.
export const exteriorLayer = 15;
const waterY = -4.5;
const grid = -Math.atan2(0.486, 0.874);
const palette = [
  0xab9381, 0xc0af98, 0x947669, 0xe1d6c3, 0x897470, 0xc2b7a5, 0x93afbc,
  0x628399, 0x628090, 0x83a4b7,
];

const sunDay = new T.Vector3(0.68, 0.75, -0.42).normalize();
// Filled once by bakeShadows: a depth map of the city seen from the day sun.
const shadow = {
  shadowMap: { value: null },
  shadowMatrix: { value: new T.Matrix4() },
  shadowBias: { value: 0 },
};

// One shader for all city blocks. Windows are measured in metres and fade
// to a facade average when their spacing drops below a screen pixel. The
// extruded outlines carry per-wall sky openness; instanced pieces count as
// fully open.
const facade = new T.ShaderMaterial({
  uniforms: {
    cloudNoise,
    dusk,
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
     // Light filters through both sides of a leaf.
     nn.y=abs(nn.y);
     col*=.78+.34*nn.y;
   }
   if(kind>.5 && abs(nn.y)<.1){
     bool glass=kind>1.5;
     vec2 pitch=vec2(glass?1.55:2.75,kind>2.5?3.9:3.5);
     vec2 p=face/pitch;
     vec2 fw=max(fwidth(p),vec2(.002));
     vec2 fill=glass?vec2(.465,.41):vec2(.29,.32);
     vec2 mask=1.-smoothstep(fill-fw*.5,fill+fw*.5,abs(fract(p)-.5));
     mask=mix(mask,2.*fill,smoothstep(.45,1.,fw));
     float variation=(hash(floor(p))-.5)*(1.-smoothstep(.3,1.,fw.y));
     vec3 pane=glass?mix(tint,vec3(.56,.77,.92),clamp(world.y/530.,0.,.48)):vec3(.065,.103,.14);
     pane*=.85+variation*.56+.08*sin(floor(p.y)*23.);
     if(glass){
        float cloud=texture2D(cloudNoise,world.xy*.00031).r;
        pane*=.73+.5*cloud;
        col*=.41;
     }
     col=mix(col,pane,mask.x*mask.y);
   }
   // Sky openness from the packed data at 8%, 45% and 85% of roof height.
   float f=face.y/roof;
   float open=f<.45?mix(openness.x,openness.y,clamp((f-.08)/.37,0.,1.))
                   :mix(openness.y,openness.z,clamp((f-.45)/.4,0.,1.));
   vec3 L=normalize(mix(sunDay,sunDusk,dusk));
   float sun=max(0.,dot(nn,L))*mix(sunlit(nn),1.,dusk);
   vec3 ambient=mix(vec3(1.),vec3(.34,.41,.64),dusk)*.45*mix(.45,1.,open);
   vec3 direct=mix(vec3(1.),vec3(1.,.5,.26),dusk)*(1.-.6*dusk)*.95*sun;
   col*=ambient+direct;
   col*=.71+.29*smoothstep(0.,85.,world.y);
   float dist=length(world-cameraPosition);
   float haze=1.-exp(-max(0.,dist-130.)*.00037);
   vec2 view=normalize(world.xz-cameraPosition.xz);
   float toward=pow(max(0.,dot(view,normalize(sunDusk.xz))),3.);
   vec3 mist=mix(vec3(.585,.727,.839),mix(vec3(.28,.29,.42),vec3(.62,.44,.40),toward),dusk);
   gl_FragColor=vec4(mix(col,mist,haze*(1.-.3*dusk)),1.);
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
  // ring: decimetre offsets from (cx, cz), counter-clockwise; sky: openness
  // per wall in hundredths at three heights.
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
  return { extrude, finish };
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
  // With matrixAutoUpdate off, matrixWorld only follows matrix on request.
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

function city(parent, buildings, rand) {
  const blocks = batch(parent),
    box = blocks.add;
  const round = batch(parent, new T.CylinderGeometry(1, 1, 1, 24));
  const shell = outlines(parent);
  const silver = 0xdbe1dc,
    limestone = 0xe7dac2;
  for (const [bin, x, z, w, d, h, elev, ring, sky] of buildings) {
    const base = waterY + elev;
    const material = Math.floor(rand() * palette.length);
    function tier(
      bottom,
      top,
      width,
      depth,
      color = palette[material],
      style = material < 6 ? 1 : 2,
      offset = 0,
    ) {
      box(
        x + 0.874 * offset,
        base + (top + bottom) / 2,
        z + 0.486 * offset,
        width,
        top - bottom,
        depth,
        color,
        grid,
        style,
      );
    }
    if (bin === 1083875) {
      // Secretariat: a green curtain wall framed by two marble end walls.
      tier(0, h, w, d, 0x398c9a, 3);
      for (const side of [-1, 1])
        tier(0, h, 2, d + 1, limestone, 0, (side * w) / 2);
      for (const y of [1, 38, 77, 116, h - 2])
        tier(y, y + 2, w, d + 1, 0x254251, 0);
      tier(h, h + 2, w + 2, d + 1, silver, 0);
    } else if (bin === 1036156) {
      tier(0, 57, w, d, limestone, 1);
      tier(57, 145, 42, 44, 0xcfc6b3, 1);
      tier(145, 215, 33, 35, limestone, 1);
      for (let i = 0; i < 7; i++) {
        const radius = 17 - i * 2;
        round.add(x, base + 220 + i * 10, z, radius, 11, radius, silver);
      }
      round.add(x, base + 296, z, 1.3, 46, 1.3, silver);
    } else if (bin === 1015862 || bin === 1090825) {
      const esb = bin === 1015862;
      for (const [a, b, s] of [
        [0, 0.2, 1],
        [0.2, 0.7, 0.64],
        [0.7, 0.83, 0.5],
        [0.83, 0.93, 0.34],
        [0.93, 1, 0.12],
      ])
        tier(
          h * a,
          h * b,
          w * s,
          d * s,
          esb ? limestone : 0x8cabbf,
          esb ? 1 : 2,
        );
      if (esb) tier(h, h + 65, 3, 3, silver, 0);
    } else {
      // The real outline, with the same podium and setback rule as before.
      const top = h > 75 && w > 20 && d > 20;
      const podium = top ? Math.min(48, h * 0.32) : h;
      const extra = [material < 6 ? 1 : 2, 0, h],
        color = palette[material];
      shell.extrude(
        ring,
        sky,
        x,
        z,
        base,
        waterY,
        base + podium,
        1,
        color,
        extra,
      );
      if (top) {
        // Concave outlines (L, U, notched lots) keep a sheer tower: a shrunk
        // copy would hang off the podium. rand() runs either way.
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
  // Simplified river edge, FDR Drive, treetops and service piers.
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
  const trees = batch(parent, new T.IcosahedronGeometry(1, 1));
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
        x,
        9 + rand() * 3,
        z + 16,
        6 + rand() * 5,
        5 + rand() * 5,
        7,
        rand() < 0.5 ? 0x657847 : 0x405737,
      );
      if (k % 40 === 0) box(x, 10, z, 0.45, 10, 0.45, 0x514b42);
    }
  }
  // Low piers and a tree belt join the Queens and Brooklyn towers.
  for (let i = -86; i < 254; i++) {
    const x = 120 + i * 18,
      z =
        Math.min(-300 + 0.375 * x, 0.12 * x - 70) + Math.max(0, x - 3200) * 0.4;
    box(x, -1, z - 70, 20, 9, 140, 0x857967);
    box(x, 4, z, 20, 2.3, 4, 0xae9e85);
    trees.add(x, 10, z - 4, 13, 5 + rand() * 6, 9, 0x435a31);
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
      palette[i % 6],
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
     vec3 deep=mix(vec3(.012,.072,.081),vec3(.047,.193,.226),waves+.45)*(1.-.55*dusk);
     float f=.22+.39*pow(1.-max(0.,eye.y),6.);
     vec3 color=mix(deep,reflected,f)+.42*(1.-.7*dusk)*pow(max(waves,0.),6.);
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

// A single two-sided spray is shared by every nearby tree. Its leaves fit
// inside a unit ball, so the crown can be bounded before placing instances.
function leafSpray() {
  const positions = [],
    indices = [];
  for (let i = 0; i < 44; i++) {
    const az = i * 2.4,
      h = (i + 0.5) / 22 - 1;
    const radial = Math.sqrt(1 - h * h);
    const direction = new T.Vector3(
      radial * Math.cos(az),
      h,
      radial * Math.sin(az),
    );
    const center = direction
      .clone()
      .multiplyScalar(0.43 + 0.29 * Math.sin(az * 3.7) ** 2);
    const tip = new T.Vector3(
      Math.cos(az),
      0.57 * Math.sin(i * 1.9),
      Math.sin(az),
    )
      .normalize()
      .multiplyScalar(0.23);
    const width = new T.Vector3(
      -Math.sin(az),
      0.95 * Math.cos(i * 1.7),
      Math.cos(az),
    )
      .normalize()
      .multiplyScalar(0.136);
    for (const offset of [
      tip,
      width,
      tip.clone().negate(),
      width.clone().negate(),
    ])
      positions.push(...center.clone().add(offset).toArray());
    const j = i * 4;
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Reverse winding after computing normals to avoid cancelling them.
  geo.setIndex(indices.concat(indices.slice().reverse()));
  geo.setAttribute(
    "uv",
    new T.BufferAttribute(new Float32Array((positions.length / 3) * 2), 2),
  );
  return geo;
}

function esplanade(parent, rand) {
  const parts = batch(parent),
    box = parts.add;
  const wood = batch(parent, new T.CylinderGeometry(0.48, 1, 1, 7));
  const foliage = batch(parent, leafSpray());
  // Dimensions are in study-local metres. The narrow garden sits between
  // JOLTS and the study. Limit the entire crown, not just the trunk.
  function linden(x, z, y = walkY) {
    const garden = y === 0;
    const radius = garden ? 1.04 : 1.49;
    const height = 4.65 + rand() * 0.65,
      twist = rand() * Math.PI * 2;
    wood.add(x, y + height * 0.5, z, 0.145, height, 0.145, 0x69503b, twist);
    for (let j = 0; j < 9; j++) {
      const angle = twist + j * 2.4;
      const reach = radius * (0.32 + 0.34 * Math.sin(((j + 1) * Math.PI) / 10));
      const dx = reach * Math.cos(angle),
        dz = -reach * Math.sin(angle);
      const fork = height - 2.78 + j * 0.24;
      const rise = 1.32 + j * 0.068 + rand() * 0.36;
      wood.add(
        x + dx * 0.5,
        y + fork + rise * 0.5,
        z + dz * 0.5,
        0.067,
        Math.hypot(reach, rise),
        0.067,
        0x5d4633,
        angle,
        0,
        -Math.atan2(reach, rise),
      );
      for (let i = 0; i < 5; i++) {
        const a = angle + i * 2.4;
        const size = radius * (0.36 + rand() * 0.1);
        const u = dx * 0.68 + 0.24 * radius * Math.cos(a);
        const v = dz * 0.68 + 0.24 * radius * Math.sin(a);
        const color = [0x405c37, 0x597539, 0x759342, 0x9ab356][
          Math.floor((i + j * 0.55 + rand() * 2) / 2.8)
        ];
        foliage.add(
          x + T.MathUtils.clamp(u, size - radius, radius - size),
          y + fork + rise + (i - 2) * 0.34,
          z +
            T.MathUtils.clamp(v, size - radius, radius - size) *
              (garden ? 1.8 : 1),
          size,
          0.69 + rand() * 0.17,
          size,
          color,
          a,
          -1,
          0,
        );
      }
    }
  }
  for (const [x, z] of lindens) linden(x, z);
  // Continue the island underneath the two wings visible past the stair landings.
  // Keep this scenery outside the interior cameras and the sun shadow map.
  box(-49, -2.6, 16, 82, 5.08, 30, 0x988976);
  // End the east foundation at world x=20, outside the sunken Water Court.
  box(21, -2.6, -34, 26, 5.08, 54, 0x988976);
  // Stagger the joints and step the lower courses out toward the water.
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
  // The first two bays overlap the Garden Path and the ECI stair landing.
  // Start the background planting beyond both visitor routes.
  for (let i = 2; i < 10; i++) {
    const u = 4 + i * 5.1;
    box(-8 - u, 0.32, 30, 5.1, 0.8, 2, 0xafa086);
    box(33, 0.32, -7 - u, 2, 0.8, 5.1, 0xafa086);
    if (i < 5) {
      linden(-8 - u, 30);
      linden(33, -7 - u);
    }
  }
  // Match the two rows of entry planters in study-local coordinates.
  for (const side of [-1, 1])
    for (const z of [10, 14, 18]) linden(-12 + side * 2.82, z, 0);
  parts.finish();
  wood.finish();
  foliage.finish();
}

export async function waterfront(room, renderer) {
  const response = await fetch("./midtown.json");
  if (!response.ok) throw Error("Unable to load Midtown building geometry");
  const { buildings } = await response.json();
  const group = new T.Group();
  group.userData.previewOnly = true;
  room.group.add(group);
  let seed = 1941;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const distant = new T.Group();
  distant.position.set(0, 0, 31);
  group.add(distant);
  city(distant, buildings, rand);
  esplanade(group, rand);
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
  };
  room.animate(0);
}
