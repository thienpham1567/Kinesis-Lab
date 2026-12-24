// Reads the elbow asset the web viewer loads and rebuilds the shapes from its bytes alone.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const base = new URL("../../public/anatomy/3d/motion/", import.meta.url);
assert.ok(existsSync(new URL("elbow-left.bin", base)), "build the elbow asset first");
export const text = readFileSync(new URL("elbow-left.json", base));
export const info = JSON.parse(text);
export const bin = readFileSync(new URL("elbow-left.bin", base));
const buffer = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length);
export const { angles, quantum, axis } = info;
export const muscles = info.parts.filter(part => part.layer === "muscle");

export const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => Math.hypot(...a);
const mean = points => [0, 1, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);

export function turn(p, degrees) {
  const a = (degrees * Math.PI) / 180, v = sub(p, axis.point), d = axis.dir, c = cross(d, v), along = dot(d, v);
  return v.map((x, i) => axis.point[i] + x * Math.cos(a) + c[i] * Math.sin(a) + d[i] * along * (1 - Math.cos(a)));
}
const read = (part, name, Type, size) => new Type(buffer, part.offsets[name], size);
export function rest(part) {
  const q = read(part, "rest", Int16Array, part.vertices * 3);
  return Array.from({ length: part.vertices }, (_, i) => [0, 1, 2].map(k => q[i * 3 + k] * quantum));
}
export function pose(part, step) {
  const share = read(part, "weight", Uint8Array, part.vertices);
  const q = new Int16Array(buffer, part.offsets.deltas + step * part.vertices * 6, part.vertices * 3);
  return rest(part).map((p, i) => {
    const w = share[i] / 255, t = turn(p, angles[step]);
    return p.map((x, k) => x + w * (t[k] - x) + q[i * 3 + k] * quantum);
  });
}
export const shapes = new Map(muscles.map(part => [part.english, angles.map((_, step) => pose(part, step))]));
const triangles = part => {
  const last = part.groups.at(-1);
  return read(part, "index", part.vertices < 65536 ? Uint16Array : Uint32Array, last.start + last.count);
};
export function volume(part, points) {
  const f = triangles(part), o = mean(points);
  let sum = 0;
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => sub(points[f[i + k]], o));
    sum += dot(a, cross(b, c));
  }
  return sum / 6;
}

/** Slices across the muscle, taken in the rest shape and followed through the motion. */
const COUNT = 16;
export function slices(part) {
  const p = rest(part), { origin, insertion } = part.held;
  const from = mean(origin.map(i => p[i]));
  const far = insertion.length ? mean(insertion.map(i => p[i])) : p.reduce((a, b) => (norm(sub(b, from)) > norm(sub(a, from)) ? b : a));
  const along = sub(far, from), size = dot(along, along);
  const bands = Array.from({ length: COUNT }, () => []);
  p.forEach((x, i) => bands[Math.max(0, Math.min(COUNT - 1, Math.floor((dot(sub(x, from), along) / size) * COUNT)))].push(i));
  return bands.filter(band => band.length > 3);
}
export const path = (points, bands) => bands.map(band => mean(band.map(i => points[i])));
export const steps = line => line.slice(1).map((p, i) => norm(sub(p, line[i])));
export const total = values => values.reduce((a, b) => a + b, 0);
export const length = (part, points) => total(steps(path(points, slices(part))));
/** Mean distance from the middle line in the middle third. */
export function thickness(part, points) {
  const bands = slices(part), line = path(points, bands), low = Math.floor(bands.length / 3), high = Math.ceil((bands.length * 2) / 3);
  const widths = [];
  for (let b = low; b < high; b++) {
    const way = sub(line[Math.min(b + 1, line.length - 1)], line[Math.max(b - 1, 0)]), size = norm(way);
    for (const i of bands[b]) {
      const v = sub(points[i], line[b]), h = dot(v, way) / size;
      widths.push(Math.sqrt(Math.max(0, dot(v, v) - h * h)));
    }
  }
  return total(widths) / widths.length;
}

/** How much each third of the red belly has shortened against the source pose: [shoulder side, middle, elbow side]. */
export function thirds(part, step) {
  const red = new Set(), f = triangles(part);
  for (const g of part.groups) if (g.kind === "muscle") for (let i = g.start; i < g.start + g.count; i++) red.add(f[i]);
  const bands = slices(part).map(band => band.filter(i => red.has(i))).filter(band => band.length > 5);
  const poses = shapes.get(part.english), at = steps(path(rest(part), bands)), now = steps(path(poses[step], bands));
  const cut = k => Math.round((k * at.length) / 3);
  return [0, 1, 2].map(k => 1 - total(now.slice(cut(k), cut(k + 1))) / total(at.slice(cut(k), cut(k + 1))));
}

const near = (p, a, b, c) => {                              // distance from a point to a triangle (Ericson)
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  const to = (s, t) => norm(ap.map((x, i) => x - s * ab[i] - t * ac[i]));
  if (d1 <= 0 && d2 <= 0) return to(0, 0);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return to(1, 0);
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return to(0, 1);
  const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(d1 / (d1 - d3), 0);
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(0, d2 / (d2 - d6));
  if (va <= 0 && d4 >= d3 && d5 >= d6) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return to(1 - w, w); }
  return to(vb / (va + vb + vc), vc / (va + vb + vc));
};
/** Depth of every point inside a closed mesh, 0 outside. Inside is told by signed crossings of a ray along x. */
export function depths(points, part, mesh) {
  const f = triangles(part), CELL = 0.004, columns = new Map(), out = new Float64Array(points.length);
  const low = [1, 2].map(k => Math.min(...mesh.map(p => p[k]))), high = [1, 2].map(k => Math.max(...mesh.map(p => p[k])));
  const cell = (v, k) => Math.floor((v - low[k - 1]) / CELL);
  for (let i = 0; i < f.length; i += 3) {
    const t = [mesh[f[i]], mesh[f[i + 1]], mesh[f[i + 2]]];
    const [y0, y1, z0, z1] = [1, 2].flatMap(k => [cell(Math.min(...t.map(p => p[k])), k), cell(Math.max(...t.map(p => p[k])), k)]);
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const key = y * 4096 + z;
      if (!columns.has(key)) columns.set(key, []);
      columns.get(key).push(t);
    }
  }
  points.forEach((point, i) => {
    const p = [point[0], point[1] + 1.3e-8, point[2] + 2.7e-8];     // off the edges
    if (p[1] < low[0] || p[1] > high[0] || p[2] < low[1] || p[2] > high[1]) return;
    let ahead = 0, behind = 0;                             // both must agree: a bone's surface can have a gap
    for (const [a, b, c] of columns.get(cell(p[1], 1) * 4096 + cell(p[2], 2)) ?? []) {
      const side = (u, v) => (u[1] - p[1]) * (v[2] - p[2]) - (v[1] - p[1]) * (u[2] - p[2]);
      const wa = side(b, c), wb = side(c, a), wc = side(a, b);
      if (!((wa > 0 && wb > 0 && wc > 0) || (wa < 0 && wb < 0 && wc < 0))) continue;
      if ((wa * a[0] + wb * b[0] + wc * c[0]) / (wa + wb + wc) > p[0]) ahead += Math.sign(wa);
      else behind += Math.sign(wa);
    }
    if (!ahead || !behind) return;
    out[i] = Infinity;
    for (let k = 0; k < f.length; k += 3) out[i] = Math.min(out[i], near(p, mesh[f[k]], mesh[f[k + 1]], mesh[f[k + 2]]));
  });
  return out;
}
/** Deepest place where one part is further inside another than in the source model. */
export function overlaps(step) {
  const solid = [...muscles, ...info.parts.filter(p => ["Humerus", "Radius", "Ulna"].includes(p.english))];
  const at = part => part.layer === "muscle" ? shapes.get(part.english)[step] : part.moves ? rest(part).map(p => turn(p, angles[step])) : rest(part);
  const now = new Map(solid.map(p => [p, at(p)])), found = [];
  for (const a of muscles) for (const b of solid) if (a !== b) {
    const held = new Set([...a.held.origin, ...a.held.insertion]);
    const before = sourceDepth(a, b);
    depths(now.get(a), b, now.get(b)).forEach((d, i) => { if (!held.has(i) && d - before[i] > 0.0005) found.push({ a: a.english, b: b.english, vertex: i, extra: d - before[i] }); });
  }
  return found.sort((x, y) => y.extra - x.extra);
}
const known = new Map();
function sourceDepth(a, b) {
  const key = `${a.english}|${b.english}`;
  if (!known.has(key)) known.set(key, depths(rest(a), b, rest(b)));
  return known.get(key);
}
