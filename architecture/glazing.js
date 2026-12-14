import * as T from "three";
import { mats as m, standard } from "../materials.js";

const porcelain = standard(0xfff3d6);
const glass = m.glass.clone();
glass.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `float grazing = 1.0 - abs(dot(normalize(vViewPosition), normal));
     float nearPane = 1.0 - smoothstep(0.5, 3.5, length(vViewPosition));
     diffuseColor.a += nearPane * (0.035 + 0.18 * grazing * grazing);
     #include <opaque_fragment>`,
  );
};

// Water Court panes catch a faint sheen around the marking rows, so the
// dots read as printed on a sheet of glass rather than floating.
const courtGlass = glass.clone();
courtGlass.onBeforeCompile = (shader) => {
  glass.onBeforeCompile(shader);
  shader.vertexShader =
    "varying vec2 paneUV;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n paneUV = uv;",
    );
  shader.fragmentShader =
    "varying vec2 paneUV;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float band = exp(-pow((paneUV.y - 0.328) / 0.05, 2.0));
     diffuseColor.a += band * (0.035 + 0.12 * grazing);
     outgoingLight += band * 0.05;
     #include <opaque_fragment>`,
    );
};

const smoked = glass.clone();
smoked.onBeforeCompile = glass.onBeforeCompile;
smoked.color.set(0x745747);
smoked.opacity = 0.27;
const frost = standard(0xfff8e7, {
  transparent: true,
  opacity: 0.81,
  roughness: 0.95,
  depthWrite: false,
});

// Local UVs measure metres along the run and height above the sloping shoe.
// Filter subpixel dots into a faint haze to avoid shimmer across the atrium.
const frit = glass.clone();
frit.onBeforeCompile = (shader) => {
  glass.onBeforeCompile(shader);
  shader.vertexShader =
    "varying vec2 guardUV;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n guardUV = uv;",
    );
  shader.fragmentShader =
    "varying vec2 guardUV;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec2 cell = guardUV / 0.022;
    float radius = .36 * (1.0 - smoothstep(.03,.72,guardUV.y));
    float aa = max(.001, fwidth(cell.x) + fwidth(cell.y));
    float dist = length(fract(cell)-.5);
    float mask = 1.0-smoothstep(radius-aa*.32,radius+aa*.32,dist);
    float coverage = mix(mask,3.14159*radius*radius,smoothstep(.38,1.3,aa));
    float enamel = coverage*.74;
    outgoingLight = mix(outgoingLight,vec3(.88,.84,.73),enamel/(diffuseColor.a+enamel));
    diffuseColor.a += enamel;
    #include <opaque_fragment>`,
    );
};

export function guard(k, a, b, h) {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const lift = ([x, y, z], d) => [x, y + d, z];
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute([...a, ...b, ...lift(b, h), ...lift(a, h)], 3),
  );
  geo.setAttribute(
    "uv",
    new T.Float32BufferAttribute([0, 0, length, 0, length, h, 0, h], 2),
  );
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  k.add(geo, frit, 0, 0, 0);
  k.rod(m.bronze, lift(a, 0.053), lift(b, 0.053), 0.04);
}

export function pane(k, x, z, width, height, style = "gallery", yaw = 0) {
  const study = style === "study";
  const court = style === "court";
  k.box(
    study ? smoked : court ? courtGlass : glass,
    x,
    height / 2,
    z,
    width,
    height,
    0.043,
    yaw,
  );
  k.box(m.bronze, x, 0.053, z, width, 0.106, 0.082, yaw);
  if (style !== "court") {
    for (const y of [1.22, 1.42])
      k.box(
        study ? m.brass : frost,
        x,
        y,
        z,
        width - 0.15,
        study ? 0.016 : 0.025,
        0.048,
        yaw,
      );
    return;
  }
  // Two contrasting rows remain distinctive to Water Court.
  const n = Math.ceil(width / 0.19);
  for (let i = 0; i < n; i++) {
    const u = width * ((i + 0.5) / n - 0.5);
    for (const row of [0, 1]) {
      const p = (d) => [
        x + u * Math.cos(yaw) + d * Math.sin(yaw),
        1.27 + row * 0.083,
        z - u * Math.sin(yaw) + d * Math.cos(yaw),
      ];
      // Same size and spacing as before, now printed on both faces of the
      // pane instead of a solid stud through it.
      const t = 0.0222;
      for (const s of [-1, 1])
        k.disc(
          row ? porcelain : m.bronze,
          ...p(s * t),
          0.023,
          yaw + (s < 0 ? Math.PI : 0),
        );
    }
  }
}

export function threshold(k, x, z, width, yaw = 0, steps = 0) {
  for (const s of [-1, 1]) {
    const u = s * (width / 2 - 0.12);
    const joint = (v, y, length) =>
      k.box(
        porcelain,
        x + u * Math.cos(yaw) + v * Math.sin(yaw),
        y,
        z - u * Math.sin(yaw) + v * Math.cos(yaw),
        0.058,
        0.012,
        length,
        yaw,
      );
    if (steps) {
      joint(0.45, 0.009, 0.9);
      for (let i = 1; i <= 4; i++)
        joint(0.25 - i * 0.5, 0.009 - (steps * i) / 4, 0.49);
    } else joint(0, 0.032, 1.6);
  }
  const y = steps ? 4.02 : 3.29;
  k.box(m.bronze, x, y + 0.055, z, width, 0.095, 0.19, yaw);
  k.box(m.glow, x, y, z, width - 0.18, 0.035, 0.14, yaw);
}
