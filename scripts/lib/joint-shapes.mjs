// Rebuilds the shapes of a joint from the bytes the web viewer loads: the motion file and the published model.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { loadBundle, structures } from "./atlas-bundle.mjs";
import { createAppLoader } from "./load-app-module.mjs";

const load = createAppLoader({ mocks: { three: THREE } });
const web = load("src/components/atlas3d/motion/joint-motion.ts");
const { AtlasMotion } = load("src/components/atlas3d/motion/atlas-motion.ts");

export const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => Math.hypot(...a);
const mean = points => [0, 1, 2].map(k => points.reduce((sum, p) => sum + p[k], 0) / points.length);
const list = flat => Array.from({ length: flat.length / 3 }, (_, i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]);

export function readMotion(name) {
  const at = new URL(`../../public/anatomy/3d/motion/${name}`, import.meta.url).pathname;
  const text = readFileSync(`${at}.json`, "utf8"), bin = readFileSync(`${at}.bin`), info = JSON.parse(text);
  return { text, bin, info, motion: web.decodeJoint(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)) };
}

/** Every part of the left limb with its faces, and its points at rest and at each stored angle. */
export function readShapes(name) {
  const file = readMotion(name), { motion, info } = file, { angles } = motion;
  const model = loadBundle("full", new Set([...structures.values()].filter(s => s.side === "left").map(s => s.id)));
  const at = angles.map(a => (a - angles[0]) / (angles.at(-1) - angles[0]));
  /** Points carried by a segment, as the bones are. */
  const carried = (points, segment, step) => {
    const { turn, centre, shift } = web.segmentPose(motion, segment, at[step]), q = new THREE.Quaternion(...turn), c = new THREE.Vector3(...centre), s = new THREE.Vector3(...shift);
    return points.map(p => new THREE.Vector3(...p).sub(c).applyQuaternion(q).add(c).add(s).toArray());
  };
  const whole = id => {
    const points = [], faces = [];
    for (const mesh of model.get(id)) {
      const { position } = mesh.geometry.attributes, start = points.length;
      for (let i = 0; i < position.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray());
      for (let i = 0; i < mesh.geometry.index.count; i++) faces.push(start + mesh.geometry.index.getX(i));
    }
    return { points, faces };
  };
  const bending = new Map(new AtlasMotion(motion, "left", model).bending.map(b => [b.part.ids[0], b]));
  const parts = motion.parts.filter(({ ids }) => ids[0]).map((part, i) => {
    const { english, held } = info.parts[i], { layer } = structures.get(part.ids[0]);
    if (part.level === "rigid") {
      const { points, faces } = whole(part.ids[0]);
      return { ...part, english, layer, faces, rest: points, poses: angles.map((_, step) => carried(points, part.segment, step)) };
    }
    const { faces, rest, meshes } = bending.get(part.ids[0]);
    let start = 0;
    const red = meshes.flatMap(({ mesh }) => {
      const own = faces.subarray(start, (start += mesh.geometry.index.count));
      return mesh.material.name.endsWith("_muscle") ? [...own] : [];
    });
    const poses = at.map(t => {
      const out = new Float32Array(rest.length);
      web.poseJointPart(motion, part, t, out);
      return list(out);
    });
    return { ...part, english, layer, held, faces: Array.from(faces, i => i / 3), red: red.map(i => i / 3), rest: list(rest), poses };
  });
  /** A left bone that does not move, as a part. */
  const still = english => {
    const { points, faces } = whole([...structures.values()].find(s => s.english === english && s.side === "left").id);
    return { english, faces, rest: points, poses: angles.map(() => points) };
  };
  return { ...file, angles, quantum: motion.quantum, parts, carried, whole, still };
}

export function volume({ faces: f }, points) {
  const o = mean(points);
  let sum = 0;
  for (let i = 0; i < f.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => sub(points[f[i + k]], o));
    sum += dot(a, cross(b, c));
  }
  return Math.abs(sum / 6);
}

/** Slices across the muscle, taken in the rest shape and followed through the motion. */
const COUNT = 16;
/** toTip: on to the end of the tendon. One that is fixed to bone along the way would have all that lies past there in one slice.
 *  Slices with few points count too: where a tendon has few, it bends round the joint. */
export function slices(part, toTip = false) {
  const p = part.rest, { still: origin = [], moving: insertion = [] } = part.held;
  const from = mean(origin.map(i => p[i]));
  const far = insertion.length && !toTip ? mean(insertion.map(i => p[i])) : p.reduce((a, b) => (norm(sub(b, from)) > norm(sub(a, from)) ? b : a));
  const along = sub(far, from), size = dot(along, along);
  const bands = Array.from({ length: COUNT }, () => []);
  p.forEach((x, i) => bands[Math.max(0, Math.min(COUNT - 1, Math.floor((dot(sub(x, from), along) / size) * COUNT)))].push(i));
  return bands.filter(band => band.length > (toTip ? 0 : 3));
}
export const path = (points, bands) => bands.map(band => mean(band.map(i => points[i])));
export const steps = line => line.slice(1).map((p, i) => norm(sub(p, line[i])));
export const total = values => values.reduce((a, b) => a + b, 0);
export const length = (part, points, toTip) => total(steps(path(points, slices(part, toTip))));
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
  const red = new Set(part.red);
  const bands = slices(part).map(band => band.filter(i => red.has(i))).filter(band => band.length > 5);
  const at = steps(path(part.rest, bands)), now = steps(path(part.poses[step], bands));
  const cut = k => Math.round((k * at.length) / 3);
  return [0, 1, 2].map(k => 1 - total(now.slice(cut(k), cut(k + 1))) / total(at.slice(cut(k), cut(k + 1))));
}

export const near = (p, a, b, c) => {                              // distance from a point to a triangle (Ericson)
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
export function depths(points, { faces: f }, mesh) {
  const CELL = 0.004, columns = new Map(), out = new Float64Array(points.length);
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

/** How far each point is further inside a solid than in the source model. */
export const sunk = (part, step, solid) => {
  solid.known ??= new Map();
  if (!solid.known.has(part)) solid.known.set(part, depths(part.rest, solid, solid.rest));
  const before = solid.known.get(part);
  return Array.from(depths(part.poses[step], solid, solid.poses[step]), (d, i) => d - before[i]);
};
