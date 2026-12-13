import { fitTrend } from "./trends.js";
import * as T from "three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import typeface from "three/examples/fonts/helvetiker_regular.typeface.json";

export function segments(values) {
  const pairs = [];
  for (let i = 1; i < values.length; i++)
    if (values[i - 1] != null && values[i] != null) pairs.push([i - 1, i]);
  return pairs;
}

export async function installGDP(room, k) {
  const response = await fetch("./history.json", { cache: "no-cache" });
  if (!response.ok) throw Error("GDP history unavailable");
  const { GDPC1: series, vintage } = await response.json();
  const { step } = series;
  const start = 1980;
  const values = series.values.slice((start - series.start) * 4);
  if (
    series.start !== 1947 ||
    step !== 3 ||
    values.some((v) => v !== null && !(v > 0)) ||
    room.history.series !== "GDPC1"
  )
    throw Error("Expected quarterly GDPC1 levels from 1947");
  const { wall, width, height, bronze, shadow, text, finish } =
    inscriptions(room);
  const last = values.length - 1,
    end = start + last / 4;
  const left = 1.18,
    right = width - 0.24,
    bottom = 1.16,
    top = height - 1.74;
  const x = (i) => left + ((right - left) * i) / last;
  // The archived levels are already trillions. Only the spatial mapping is logarithmic.
  const trends = [
    fitTrend(values, start, 2002, 2007),
    fitTrend(values, start, 2014, 2019),
  ];
  const ceiling = Math.max(31, ...values, ...trends.map((f) => f.level(last)));
  const y = (v) =>
    bottom + ((top - bottom) * Math.log(v / 7)) / Math.log(ceiling / 7);
  text("Real GDP", 0, height - 0.66, 0.58);
  text(
    "1980 Q1   /   " + Math.floor(end) + " Q" + ((last % 4) + 1),
    width,
    height - 0.6,
    0.29,
    1,
  );
  text("Trillions of chained 2017 dollars, SAAR", 0, height - 1.24, 0.238);
  text("Logarithmic scale", width, height - 1.24, 0.238, 1);
  text(
    "U.S. Bureau of Economic Analysis   /   GDPC1 via FRED   /   " + vintage,
    0,
    0,
    0.19,
  );
  for (const v of [7, 10, 15, 20, 25, 30]) {
    text("$" + v, left - 0.29, y(v) - 0.102, 0.2, 1);
    k.box(
      bronze,
      wall.position.x - left + 0.125,
      wall.position.y + y(v),
      room.d - 0.045,
      0.17,
      0.023,
      0.05,
    );
  }
  for (let year = start; year <= end; year += 10) {
    const xx = x((year - start) * 4);
    text(String(year), xx, 0.57, 0.216, 0.5);
    k.box(
      bronze,
      wall.position.x - xx,
      wall.position.y + bottom - 0.12,
      room.d - 0.045,
      0.023,
      0.16,
      0.05,
    );
  }
  // Brass studs sit proud of the solid bronze so a convergence is visible.
  const brass = new T.MeshStandardMaterial({
    color: 0xffcd76,
    metalness: 0.62,
    roughness: 0.38,
    emissive: 0x694219,
  });
  for (const [j, fit] of trends.entries()) {
    const count = Math.ceil((x(last) - x(fit.from)) / 0.144);
    const studs = new T.InstancedMesh(
      new T.SphereGeometry(0.038, 12, 8),
      brass,
      count + 1,
    );
    for (let i = 0; i <= count; i++) {
      const t = fit.from + ((last - fit.from) * i) / count;
      const X = wall.position.x - x(t),
        Y = wall.position.y + y(fit.level(t));
      k.rod(bronze, [X, Y, room.d - 0.005], [X, Y, room.d - 0.14], 0.016);
      studs.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(x(t), y(fit.level(t)), 0.142),
      );
    }
    wall.add(studs);
    const label = fit.first + "-" + fit.last + " trend";
    if (j === 0)
      text(
        label,
        x(fit.through) - 0.2,
        y(fit.level(fit.from)) + 1.55,
        0.204,
        0.5,
      );
    else text(label, x(fit.through), y(fit.level(fit.from)) - 0.91, 0.204, 0.5);
  }
  finish();
  const line = bronze.clone();
  line.color.setHex(0xa66128);
  line.roughness = 0.28;
  const points = values.map((v, i) =>
    v == null
      ? null
      : [wall.position.x - x(i), wall.position.y + y(v), room.d - 0.087],
  );
  // Round the joins without interpolating between quarterly observations.
  const joins = new T.InstancedMesh(
    new T.SphereGeometry(0.046, 10, 6),
    line,
    points.length,
  );
  joins.count = 0;
  for (const point of points)
    if (point)
      joins.setMatrixAt(
        joins.count++,
        new T.Matrix4().makeTranslation(...point),
      );
  room.group.add(joins);
  for (const [a, b] of segments(values)) {
    k.rod(line, points[a], points[b], 0.046);
    const project = ([X, Y]) => [X - 0.036, Y - 0.058, room.d - 0.009];
    k.rod(shadow, project(points[a]), project(points[b]), 0.044);
  }
}

function inscriptions(room) {
  const [cx, cy, width, height] = room.history.wall;
  // Looking toward +Z, the visitor's right is local -X.
  const wall = new T.Group();
  wall.rotation.y = Math.PI;
  wall.position.set(cx + width / 2, cy - height / 2, room.d);
  room.group.add(wall);
  const bronze = new T.MeshStandardMaterial({
    color: 0x452b19,
    metalness: 0.78,
    roughness: 0.49,
  });
  const shadow = new T.MeshBasicMaterial({
    color: 0x211206,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const font = new FontLoader().parse(typeface);
  const letters = [];
  function text(str, x, y, size, align = 0, max = width) {
    const g = new TextGeometry(str, {
      font,
      size,
      depth: 0.037,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.003,
      bevelSegments: 1,
    });
    g.computeBoundingBox();
    const b = g.boundingBox,
      w = b.max.x - b.min.x;
    const scale = Math.min(1, max / w);
    g.translate(-b.min.x - align * w, -b.min.y, 0);
    g.scale(scale, scale, 1);
    g.translate(x, y, 0);
    letters.push(g);
  }
  function finish() {
    const inscription = new T.Mesh(mergeGeometries(letters), bronze);
    inscription.position.z = 0.024;
    wall.add(inscription);
    const contact = new T.Mesh(inscription.geometry, shadow);
    contact.scale.z = 0.05;
    contact.position.set(0.018, -0.026, 0.007);
    wall.add(contact);
  }
  return { wall, width, height, bronze, shadow, text, finish };
}
export async function installUnemployment(room, k) {
  const response = await fetch("./history.json", { cache: "no-cache" });
  if (!response.ok) throw Error("Unemployment history unavailable");
  const {
    UNRATE: { values, start, step },
    vintage,
  } = await response.json();
  if (
    start !== 1948 ||
    step !== 1 ||
    values.some((v) => v !== null && (!Number.isFinite(v) || v < 0 || v > 100))
  )
    throw Error("Expected monthly UNRATE from 1948");
  const { wall, width, height, bronze, shadow, text, finish } =
    inscriptions(room);
  const last = values.length - 1,
    end = new Date(Date.UTC(start, last, 1));
  const left = 1.36,
    top = height - 1.93,
    bottom = 1.04;
  const x = (i) => left + (i * (width - left - 0.22)) / last;
  const max = Math.max(15, ...values),
    y = (v) => bottom + (v * (top - bottom)) / max;
  text("Unemployment rate", 0, height - 0.75, 0.63);
  text(
    "1948   /   " +
      end.toLocaleString("en-US", {
        year: "numeric",
        month: "short",
        timeZone: "UTC",
      }),
    width,
    height - 0.72,
    0.39,
    1,
  );
  text(
    "Percent of the civilian labor force, seasonally adjusted",
    0,
    height - 1.43,
    0.263,
  );
  text(
    "Bureau of Labor Statistics   /   UNRATE via FRED   /   " + vintage,
    0,
    0,
    0.221,
  );
  for (let rate = 0; rate <= max; rate += 5) {
    text(rate + "%", left - 0.2, y(rate) - 0.12, 0.23, 1);
    k.box(
      bronze,
      wall.position.x - left + 0.08,
      wall.position.y + y(rate),
      room.d - 0.06,
      0.16,
      0.034,
      0.06,
    );
  }
  for (let year = 1950; year <= end.getUTCFullYear(); year += 10) {
    const X = x((year - start) * 12);
    text(String(year), X, 0.49, 0.245, 0.5);
    k.box(
      bronze,
      wall.position.x - X,
      wall.position.y + bottom - 0.09,
      room.d - 0.06,
      0.026,
      0.15,
      0.06,
    );
  }
  const metal = bronze.clone();
  metal.color.setHex(0x865024);
  const pt = (i, offset) => [
    wall.position.x - x(i),
    wall.position.y + y(values[i]) - offset,
    room.d - (offset ? 0.012 : 0.089),
  ];
  for (const [i, j] of segments(values)) {
    k.rod(metal, pt(i, 0), pt(j, 0), 0.043);
    k.rod(shadow, pt(i, 0.053), pt(j, 0.053), 0.042);
  }
  finish();
}
