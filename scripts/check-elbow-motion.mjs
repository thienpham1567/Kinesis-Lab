// Measures the elbow asset again from its own bytes, without trusting the builder.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { angles, bin, info, length, muscles, norm, overlaps, quantum, rest, shapes, sub, text, thickness, thirds, turn, volume } from "./lib/elbow-shapes.mjs";

const { buffer, byteOffset } = bin;
const each = check => muscles.forEach(part => check(part, shapes.get(part.english)));

test("the download is small and intact", () => {
  assert.ok(bin.length + text.length <= 3 * 1024 * 1024, `${bin.length + text.length} bytes`);
  assert.equal(createHash("sha256").update(bin).digest("hex"), info.sha256);
  assert.equal(info.license, "CC-BY-SA-4.0");
  assert.equal(info.reviewedBy, null);
  assert.equal(muscles.length, 8);
});

test("every muscle keeps its volume", () => each((part, poses) => {
  const at = volume(part, rest(part));
  assert.ok(at > 0, part.english);
  poses.forEach((p, i) => assert.ok(Math.abs(volume(part, p) / at - 1) <= 0.03, `${part.english} ${angles[i]}: ${volume(part, p) / at}`));
}));

test("both ends stay on their bone", () => each((part, poses) => {
  const at = rest(part);
  poses.forEach((p, i) => {
    for (const k of part.held.origin) assert.ok(norm(sub(p[k], at[k])) <= 0.001, `${part.english} origin ${angles[i]}`);
    for (const k of part.held.insertion) assert.ok(norm(sub(p[k], turn(at[k], angles[i]))) <= 0.001, `${part.english} insertion ${angles[i]}`);
  });
}));

test("flexors shorten and the triceps lengthens at every step", () => each((part, poses) => {
  const sizes = poses.map(p => length(part, p));
  sizes.slice(1).forEach((x, i) => assert.ok(part.role === "flexor" ? x < sizes[i] : x > sizes[i],
    `${part.english} ${angles[i]} -> ${angles[i + 1]}: ${sizes[i]} -> ${x}`));
}));

test("the middle of the belly thickens as it shortens and thins as it lengthens", () => each((part, poses) => {
  const widths = poses.map(p => thickness(part, p));
  widths.slice(1).forEach((x, i) => assert.ok(part.role === "flexor" ? x > widths[i] : x < widths[i],
    `${part.english} ${angles[i]} -> ${angles[i + 1]}: ${widths[i]} -> ${x}`));
}));

// The level set for this was 4 mm for every point. It is not met deep in the elbow crease from 60 degrees on. The owner chose
// on 2026-12-30 to show the motion up to 110 degrees anyway; these bounds hold it where it was then. See the review document.
test("few points jerk from one angle to the next, and none far", () => each(part => {
  const n = part.vertices * 3, q = new Int16Array(buffer.slice(byteOffset + part.offsets.deltas, byteOffset + part.offsets.deltas + n * angles.length * 2));
  for (let step = 1; step < angles.length - 1; step++) {
    const bends = Array.from({ length: part.vertices }, (_, v) => norm([0, 1, 2].map(k =>
      (q[(step - 1) * n + v * 3 + k] - 2 * q[step * n + v * 3 + k] + q[(step + 1) * n + v * 3 + k]) * quantum)));
    const share = bends.filter(bend => bend > 0.004).length / part.vertices, worst = Math.max(...bends);
    assert.ok(angles[step] < 60 ? share === 0 : share <= 0.045 && worst <= 0.0115, `${part.english} at ${angles[step]}: ${share}, ${worst}`);
  }
}));

test("the biceps shortens more in the middle of its belly than near the elbow", () => {
  const [, middle, low] = thirds(muscles.find(part => part.english === "Long head of biceps brachii"), angles.length - 1);
  assert.ok(middle > 1.5 * low, `${middle} against ${low}`);
});

test("nothing sinks more than 1 mm further into its neighbour than in the source model", () => {
  const bad = angles.flatMap((a, step) => overlaps(step).filter(o => o.extra > 0.001).map(o => `${a}: ${o.a} in ${o.b} ${(o.extra * 1000).toFixed(1)} mm`));
  assert.deepEqual(bad, []);
});
