// The files that move the Atlas model, read from their own bytes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { structures } from "./lib/atlas-bundle.mjs";
import { length, near, norm, readShapes, sub, sunk, volume } from "./lib/joint-shapes.mjs";
import { createAppLoader } from "./lib/load-app-module.mjs";

const load = createAppLoader();
const { atRest, decodeJoint, poseJointPart, restT } = load("src/components/atlas3d/motion/joint-motion.ts");
const read = name => {
  const at = new URL(`../public/anatomy/3d/motion/${name}`, import.meta.url), bin = readFileSync(`${at.pathname}.bin`);
  return { info: JSON.parse(readFileSync(`${at.pathname}.json`)), bytes: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) };
};
const { info, bytes } = read("elbow-left");
const elbow = decodeJoint(info, bytes);
const JOINED = ["elbow-left", "knee-left", "ankle-left", "wrist-left"].map(name => { const { info, bytes } = read(name), motion = decodeJoint(info, bytes); return { motion, parts: motion.parts.filter(({ level }) => level === "solved" || level === "light") }; });
const pose = (motion, part, t) => { const out = new Float32Array(part.vertices * 3); poseJointPart(motion, part, t, out); return out; };
const apart = (a, b) => { let worst = 0; for (let i = 0; i < a.length; i += 3) worst = Math.max(worst, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return worst; };

test("a file cut short, too long or of another version is refused", () => {
  assert.throws(() => decodeJoint({ ...info, version: 1 }, bytes));
  assert.throws(() => decodeJoint(info, bytes.slice(0, bytes.byteLength - 4)));
  const longer = new Uint8Array(bytes.byteLength + 4);
  longer.set(new Uint8Array(bytes));
  assert.throws(() => decodeJoint(info, longer.buffer));
});

test("at the source pose nothing has moved", () => {
  for (const part of elbow.parts) {
    const far = apart(Float32Array.from(part.rest, q => q * elbow.quantum), pose(elbow, part, restT(elbow)));
    assert.ok(far <= 0.0001, `${part.ids}: ${far}`);
  }
});

test("name tags may show only at the source pose, wherever that is on the slider", () => {
  for (const angles of [[0, 70], [-15, 0, 40], [-60, 0, 60], [-20, 110]]) {
    const motion = { ...elbow, angles }, stop = Math.round(restT(motion) * 100);
    const free = Array.from({ length: 101 }, (_, i) => i).filter(i => atRest(motion, i / 100));
    assert.ok(free.includes(stop) && free.length <= 2, `${angles}: ${free}`);
  }
  // The drawing itself asks this.
  assert.match(readFileSync(new URL("../src/components/atlas3d/atlas-stage.ts", import.meta.url), "utf8"), /showStructureLabels && .*atRest\(this\.motion\.motion, this\.track\.t\)/);
});

test("between poses nothing jumps, and out-of-range values stop at the ends", () => {
  for (const { motion, parts } of JOINED) for (const part of parts) {
    let last = pose(motion, part, 0);
    for (let k = 1; k <= 200; k++) {
      const now = pose(motion, part, k / 200);
      assert.ok(apart(last, now) <= 0.006, `${part.ids} ${k}: ${apart(last, now)}`);
      last = now;
    }
    for (const [out, end] of [[-1, 0], [NaN, 0], [2, 1]]) assert.deepEqual(pose(motion, part, out), pose(motion, part, end));
  }
});

// The levels every light joint has to meet; see the design. `stays` cross the height of the joint but end on the still bone.
const LIGHT = {
  "elbow-left": { area: "upper", height: 1.1, beside: 0.2, still: ["Humerus"], bones: ["Ulna", "Radius"], stays: ["Humerus"], light: 11 },
  "knee-left": { area: "lower", height: 0.455, beside: 0, still: ["Femur"], bones: ["Tibia", "Fibula", "Patella"], stays: ["Femur"], light: 14 },
  // The leg above the malleoli, with the ligaments that tie its two bones together there.
  "ankle-left": {
    area: "lower", height: 0.0865, beside: 0, still: ["Tibia", "Fibula"], light: 15,
    bones: ["Talus", "Calcaneus", "Navicular bone", "Cuboid bone", "Medial cuneiform bone", "Intermediate cuneiform bone", "Lateral cuneiform bone", ...["First", "Second", "Third", "Fourth", "Fifth"].map(n => `${n} metatarsal bone`)],
    stays: ["Tibia", "Fibula", "Anterior tibiofibular ligament", "Posterior tibiofibular ligament", "Transverse tibiofibular ligament"],
  },
  // The forearm, with what holds its two bones together at the wrist and a muscle that ends on the radius.
  "wrist-left": {
    area: "upper", height: 0.8655, beside: 0.2, still: ["Radius", "Ulna", "Humerus"], light: 18,
    bones: ["Capitate bone", "Hamate bone", "Trapezium bone", "Trapezoid bone", "Pisiform bone", "Scaphoid bone", "Lunate bone", "Triquetrum bone", ...["First", "Second", "Third", "Fourth", "Fifth"].map(n => `${n} metacarpal bone`)],
    stays: ["Radius", "Ulna", "Brachioradialis muscle", "Articular disc of distal radio-ulnar joint", "Dorsal radio-ulnar ligament"],
  },
};
// JOINT=knee-left checks one joint alone.
for (const [name, plan] of Object.entries(LIGHT).filter(([name]) => name.startsWith(process.env.JOINT ?? ""))) {
  const shapes = readShapes(name), { angles, parts, carried, whole } = shapes, light = parts.filter(part => part.level === "light");
  const by = new Map(parts.map(part => [part.english, part]));
  const bones = [...plan.still.map(shapes.still), ...plan.bones.map(bone => by.get(bone))], fixed = plan.still.length;
  const segments = new Map(shapes.info.segments.map(({ name }, i) => [name, i]));
  const each = check => light.forEach(part => check(part, `${name} ${part.english}`));

  test(`${name}: small, intact and honest about its origin`, () => {
    assert.ok(shapes.bin.length + shapes.text.length <= 3 * 1024 * 1024, `${shapes.bin.length + shapes.text.length} bytes`);
    assert.equal(createHash("sha256").update(shapes.bin).digest("hex"), shapes.info.sha256);
    assert.equal(shapes.info.license, "CC-BY-SA-4.0");
    assert.equal(shapes.info.reviewedBy, null);
    assert.equal(light.length, plan.light);
  });

  test(`${name}: nothing past the joint is left behind`, () => {
    const missing = [...structures.values()].filter(s => s.side === "left" && s.areas.includes(plan.area) && !by.has(s.english)).filter(s => {
      const { points } = whole(s.id);
      return Math.max(...points.map(p => p[0])) > plan.beside && Math.min(...points.map(p => p[1])) < plan.height;
    });
    assert.deepEqual(missing.map(s => s.english).sort(), [...plan.stays].sort());
  });

  test(`${name}: light muscles keep their volume within 5%`, () => each((part, label) => {
    const at = volume(part, part.rest);
    part.poses.forEach((p, i) => assert.ok(Math.abs(volume(part, p) / at - 1) <= 0.05, `${label} ${angles[i]}: ${volume(part, p) / at}`));
  }));

  test(`${name}: light muscles stay on their bones within 1 mm`, () => each((part, label) => {
    part.poses.forEach((p, i) => Object.entries(part.held).forEach(([side, held]) => {
      const where = held.map(k => part.rest[k]), goal = side === "still" ? where : carried(where, segments.get(side) ?? 0, i);
      const far = Math.max(0, ...held.map((k, n) => norm(sub(p[k], goal[n]))));
      assert.ok(far <= 0.001, `${label} ${side} ${angles[i]}: ${far}`);
    }));
  }));

  test(`${name}: light muscles sink at most 3 mm further into a bone than in the source`, () => each((part, label) => {
    angles.forEach((a, i) => bones.forEach((bone, n) => {
      const far = Math.max(...sunk(part, i, bone));
      assert.ok(far <= 0.003, `${label} ${a} bone ${n}: ${far}`);
    }));
  }));

  test(`${name}: no point of a light muscle jerks more than 4 mm`, () => each((part, label) => {
    const n = part.bent * 3, at = (i, k) => part.deltas[i * n + k] * shapes.quantum;
    for (let i = 1; i < angles.length - 1; i++) {
      const before = angles[i] - angles[i - 1], after = angles[i + 1] - angles[i];
      let worst = 0;
      for (let k = 0; k < n; k += 3) worst = Math.max(worst, 2 * norm([0, 1, 2].map(x => (at(i - 1, k + x) * after + at(i + 1, k + x) * before) / (before + after) - at(i, k + x))));
      assert.ok(worst <= 0.004, `${label} ${angles[i]}: ${worst}`);
    }
  }));

  test(`${name}: muscles with a sourced role shorten or lengthen at every step`, () => each((part, label) => {
    if (!part.role) return;
    const sizes = part.poses.map(p => length(part, p, true));
    sizes.slice(1).forEach((x, i) => assert.ok(part.role === "flexor" ? x < sizes[i] : x > sizes[i], `${label} ${angles[i]} -> ${angles[i + 1]}: ${sizes[i]} -> ${x}`));
  }));

  if (/ankle|wrist/.test(name)) test(`${name}: past the joint, every strand of a tendon stays within 1 mm of the groove it lies in`, () => {
    let checked = 0;
    each((part, label) => {
      const { turns, centre, shifts } = shapes.info.segments[0], triangles = [];
      for (let i = 0; i < part.faces.length; i += 3) triangles.push([0, 1, 2].map(k => part.rest[part.faces[i + k]]));
      const low = Math.min(...part.rest.map(p => p[1])), cells = new Map(), cell = y => Math.floor((y - low) / 0.004);
      for (const t of triangles) for (let c = cell(Math.min(...t.map(p => p[1]))) - 1; c <= cell(Math.max(...t.map(p => p[1]))) + 1; c++) cells.set(c, [...(cells.get(c) ?? []), t]);
      for (const i of [0, angles.length - 1]) {
        const [x, y, z, w] = turns[i], back = p => {
          // carried() turned round: the pose as the hand or the foot sees it
          const v = p.map((c, k) => c - centre[k] - shifts[i][k]), q = [-x, -y, -z], a = [q[1] * v[2] - q[2] * v[1] + w * v[0], q[2] * v[0] - q[0] * v[2] + w * v[1], q[0] * v[1] - q[1] * v[0] + w * v[2]];
          return [0, 1, 2].map(k => v[k] + 2 * (q[(k + 1) % 3] * a[(k + 2) % 3] - q[(k + 2) % 3] * a[(k + 1) % 3]) + centre[k]);
        };
        part.rest.forEach((p, k) => {
          if (part.weight[k] < 255 || p[1] > plan.height - 0.03) return;
          const at = back(part.poses[i][k]);
          const off = Math.min(...(cells.get(cell(at[1])) ?? []).map(t => near(at, ...t)).filter(d => d >= 0));
          checked++;
          assert.ok(off <= 0.001, `${label} ${angles[i]} ${p}: ${off}`);
        });
      }
    });
    assert.ok(checked > 500, `${checked}`);
  });

  test(`${name}: ligaments and capsules stay on the bones they are fixed to`, () => {
    const reach = (p, { faces, rest }) => {
      let least = Infinity;
      for (let i = 0; i < faces.length; i += 3) {
        const a = rest[faces[i]];
        const off = Math.abs(a[1] - p[1]) < 0.03 ? near(p, a, rest[faces[i + 1]], rest[faces[i + 2]]) : NaN;
        if (off < least) least = off; // a face without area has no distance
      }
      return least;
    };
    let checked = 0;
    for (const part of parts.filter(({ level, deltas }) => level === "carried" && deltas)) part.rest.forEach((p, k) => {
      const far = bones.map(bone => reach(p, bone)), n = far.indexOf(Math.min(...far));
      // Beside two bones at once a point belongs to neither.
      if (far[n] > 0.0003 || far.some((x, i) => i !== n && x < 0.004)) return;
      checked++;
      angles.forEach((a, i) => {
        const goal = n >= fixed ? carried([p], bones[n].segment, i)[0] : p, off = norm(sub(part.poses[i][k], goal));
        assert.ok(off <= 0.001, `${part.english} ${a}: ${off}`);
      });
    });
    assert.ok(checked > 10, `${checked}`);
  });
}
