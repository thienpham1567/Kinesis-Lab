// Measures the eight solved elbow muscles again from the file's own bytes, without trusting the builder.
// Size, licence and the lighter muscles: check-joint-motion.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { length, norm, readShapes, sub, sunk, thickness, thirds, volume } from "./lib/joint-shapes.mjs";

const { angles, quantum, parts, carried, still } = readShapes("elbow-left");
const muscles = parts.filter(part => part.level === "solved");
const each = check => muscles.forEach(part => check(part, part.poses));

test("the eight muscles are there", () => assert.equal(muscles.length, 8));

test("every muscle keeps its volume", () => each((part, poses) => {
  const at = volume(part, part.rest);
  assert.ok(at > 0, part.english);
  poses.forEach((p, i) => assert.ok(Math.abs(volume(part, p) / at - 1) <= 0.03, `${part.english} ${angles[i]}: ${volume(part, p) / at}`));
}));

test("both ends stay on their bone", () => each((part, poses) => {
  poses.forEach((p, i) => Object.entries(part.held).forEach(([side, held]) => {
    const at = held.map(k => part.rest[k]), goal = side === "still" ? at : carried(at, 0, i);
    held.forEach((k, n) => assert.ok(norm(sub(p[k], goal[n])) <= 0.001, `${part.english} ${side} ${angles[i]}`));
  }));
}));

test("flexors shorten and the triceps lengthens at every step", () => each((part, poses) => {
  const sizes = poses.map(p => length(part, p));
  sizes.slice(1).forEach((x, i) => assert.ok(part.role === "flexor" ? x < sizes[i] : x > sizes[i],
    `${part.english} ${angles[i]} -> ${angles[i + 1]}: ${sizes[i]} -> ${x}`));
}));

test("the middle of the belly thickens as it shortens and thins as it lengthens", () => each((part, poses) => {
  const widths = poses.map(p => thickness(part, p));
  // A change smaller than one stored step (0.05 mm) is not a change.
  widths.slice(1).forEach((x, i) => assert.ok(part.role === "flexor" ? x > widths[i] - quantum : x < widths[i] + quantum,
    `${part.english} ${angles[i]} -> ${angles[i + 1]}: ${widths[i]} -> ${x}`));
}));

// The level set for this was 4 mm for every point. It is just missed by a few points when the elbow is bent far. The
// owner chose on 2026-12-30 to show the motion anyway, having seen the film and these figures; the bounds hold it there.
// See the review document.
test("few points jerk from one angle to the next, and none far", () => each(part => {
  const n = part.bent * 3, q = part.deltas;
  for (let step = 1; step < angles.length - 1; step++) {
    const bends = Array.from({ length: part.bent }, (_, v) => norm([0, 1, 2].map(k =>
      (q[(step - 1) * n + v * 3 + k] - 2 * q[step * n + v * 3 + k] + q[(step + 1) * n + v * 3 + k]) * quantum)));
    const share = bends.filter(bend => bend > 0.004).length / part.vertices, worst = Math.max(...bends);
    assert.ok(angles[step] < 60 ? share === 0 : share <= 0.002 && worst <= 0.0045, `${part.english} at ${angles[step]}: ${share}, ${worst}`);
  }
}));

test("the brachioradialis stands off the elbow instead of hugging it", () => {
  // Lever = change of length per radian. Measured on limbs: 7.7 cm (Murray 2000). It was 3.5 when a sleeve tied it to the bones.
  const part = muscles.find(({ english }) => english === "Brachioradialis muscle"), sizes = part.poses.map(p => length(part, p));
  const levers = sizes.slice(1).map((x, i) => (sizes[i] - x) / (((angles[i + 1] - angles[i]) * Math.PI) / 180));
  assert.ok(Math.max(...levers) > 0.05, `${Math.max(...levers)}`);
});

test("the biceps shortens more in the middle of its belly than near the elbow", () => {
  const [, middle, low] = thirds(muscles.find(part => part.english === "Long head of biceps brachii"), angles.length - 1);
  assert.ok(middle > 1.5 * low, `${middle} against ${low}`);
});

test("nothing sinks more than 1 mm further into its neighbour than in the source model", () => {
  const solids = [...muscles, still("Humerus"), ...parts.filter(({ english }) => ["Radius", "Ulna"].includes(english))];
  const bad = muscles.flatMap(part => {
    const held = new Set(Object.values(part.held).flat());
    return solids.filter(other => other !== part).flatMap(other => angles.flatMap((angle, step) => {
      const far = Math.max(...sunk(part, step, other).filter((_, i) => !held.has(i)));
      return far > 0.001 ? [`${angle}: ${part.english} in ${other.english} ${(far * 1000).toFixed(1)} mm`] : [];
    }));
  });
  assert.deepEqual(bad, []);
});
