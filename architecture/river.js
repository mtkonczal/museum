import { lindens, walkY } from "./walk";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { cloudNoise } from "./sky";

// The reflection camera sees only the exterior and sky. Keep both off the
// indoor cameras, including the gallery mirrors and the Water Court pool.
export const exteriorLayer = 15;
const waterY = -4.5;
const grid = -Math.atan2(0.486, 0.874);
const palette = [
  0xab9381, 0xc0af98, 0x947669, 0xe1d6c3, 0x897470, 0xc2b7a5, 0x93afbc,
  0x628399, 0x628090, 0x83a4b7,
];

// One shader for all city blocks. Windows are measured in metres and fade
// to a facade average when their spacing drops below a screen pixel.
const facade = new T.ShaderMaterial({
  uniforms: { cloudNoise },
  vertexShader: `
 attribute float style;
 varying vec3 tint, n, world;
 varying vec2 face;
 varying float kind;
 void main(){
   mat4 m=modelMatrix*instanceMatrix;
   vec4 p=m*vec4(position,1.);
   world=p.xyz;
   n=normalize(mat3(m)*normal);
   tint=instanceColor;
   kind=style;
   face=uv*vec2(abs(normal.x)>.5?length(m[2].xyz):length(m[0].xyz),length(m[1].xyz));
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,
  fragmentShader: `
 uniform sampler2D cloudNoise;
 varying vec3 tint, n, world;
 varying vec2 face;
 varying float kind;
 float hash(vec2 a){return fract(52.982*fract(dot(a,vec2(.06711,.005837))));}
 void main(){
   vec3 col=tint;
   float sun=max(0.,dot(normalize(n),normalize(vec3(.68,.75,-.42))));
   if(kind<-.5){
     vec2 coord=world.xz+world.y*vec2(.77,-.96);
     float leaves=texture2D(cloudNoise,coord*.075).r;
     float clump=texture2D(cloudNoise,coord*.018).r;
     if(leaves+.65*clump<.78)discard;
     col*=.28+1.45*leaves*clump;
   }
   if(kind>.5 && abs(n.y)<.1){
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
   col*=.45+.95*sun;
   col*=.71+.29*smoothstep(0.,85.,world.y);
   float dist=length(world-cameraPosition);
   float haze=1.-exp(-max(0.,dist-130.)*.00037);
   gl_FragColor=vec4(mix(col,vec3(.585,.727,.839),haze),1.);
   #include <colorspace_fragment>
 }`,
});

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
  const silver = 0xdbe1dc,
    limestone = 0xe7dac2;
  for (const [bin, x, z, w, d, h, elev] of buildings) {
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
      const top = h > 75 && w > 20 && d > 20;
      const podium = top ? Math.min(48, h * 0.32) : h;
      tier(-elev, podium, w, d);
      if (top) {
        const s = 0.66 + rand() * 0.27;
        tier(podium, h, w * s, d * s);
        tier(h, h + 3 + rand() * 5, w * 0.39, d * 0.38, 0x757b79, 0);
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
  return (t) => {
    const a = t * 0.018;
    boat.position.set(335 * Math.sin(a), waterY, 184 + 47 * Math.cos(a));
    boat.rotation.y = Math.atan2(47 * Math.sin(a), 335 * Math.cos(a));
  };
}

function river(parent) {
  const water = new Reflector(new T.PlaneGeometry(11000, 11000), {
    textureWidth: 768,
    textureHeight: 448,
    multisample: 0,
    clipBias: 0.00001,
  });
  water.position.y = waterY;
  water.rotation.x = -Math.PI / 2;
  water.camera.layers.set(exteriorLayer);
  const mat = water.material;
  mat.uniforms.time = { value: 0 };
  mat.uniforms.cloudNoise = cloudNoise;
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
   uniform float time;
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
     vec3 deep=mix(vec3(.012,.072,.081),vec3(.047,.193,.226),waves+.45);
     float f=.22+.39*pow(1.-max(0.,eye.y),6.);
     vec3 color=mix(deep,reflected,f)+.42*pow(max(waves,0.),6.);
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

// The tree trunks sit inside the solid planters on the walk.
function esplanade(parent, rand) {
  const parts = batch(parent),
    box = parts.add;
  const foliage = batch(parent, new T.IcosahedronGeometry(1, 1));
  function linden(x, z) {
    const y = walkY;
    box(x, y + 1.8, z, 0.21, 3.6, 0.21, 0x68513c);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4;
      box(
        x + 0.48 * Math.sin(a),
        y + 3.2,
        z - 0.48 * Math.cos(a),
        0.11,
        2,
        0.11,
        0x534532,
        Math.PI / 2 - a,
        0,
        -0.58,
      );
    }
    for (let i = 0; i < (x < -8 || z < -7 ? 45 : 96); i++) {
      const a = i * 2.4,
        b = rand() * 2 - 1,
        r = Math.sqrt(1 - b * b) * rand() ** 0.35;
      const size = 0.26 + 0.38 * rand();
      const color = [0x40512a, 0x64772f, 0x82953e, 0x9ba643][
        Math.floor((b + 1) * 1.45 + rand())
      ];
      foliage.add(
        x + Math.sin(a) * r * 1.9,
        y + 5.2 + b * 2.1,
        z + Math.cos(a) * r * 1.9,
        size,
        size * 1.29,
        size,
        color,
        a,
        -1,
      );
    }
  }
  for (const [x, z] of lindens) linden(x, z);
  // Continue the island underneath the two wings visible past the stair landings.
  // Keep this scenery outside the interior cameras and the sun shadow map.
  box(-49, -2.6, 16, 82, 5.08, 30, 0x988976);
  box(11, -2.6, -34, 46, 5.08, 54, 0x988976);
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
  for (let i = 0; i < 10; i++) {
    const u = 4 + i * 5.1;
    box(-8 - u, 0.32, 30, 5.1, 0.8, 2, 0xafa086);
    box(33, 0.32, -7 - u, 2, 0.8, 5.1, 0xafa086);
    if (i < 5) {
      linden(-8 - u, 30);
      linden(33, -7 - u);
    }
  }
  parts.finish();
  foliage.finish();
}

export async function waterfront(room) {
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
  const ripple = river(group);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  room.animate = (t) => {
    const time = reduced.matches ? 0 : t;
    move(time);
    ripple(time);
  };
  room.animate(0);
}
