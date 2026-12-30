// The files that move the Atlas model, read from their own bytes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createAppLoader } from "./lib/load-app-module.mjs";

const load = createAppLoader();
const { decodeJoint, poseJointPart, restT } = load("src/components/atlas3d/motion/joint-motion.ts");
const read = name => {
  const at = new URL(`../public/anatomy/3d/motion/${name}`, import.meta.url), bin = readFileSync(`${at.pathname}.bin`);
  return { info: JSON.parse(readFileSync(`${at.pathname}.json`)), bytes: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) };
};
const { info, bytes } = read("elbow-left-v2");
const elbow = decodeJoint(info, bytes);
const pose = (motion, part, t) => { const out = new Float32Array(part.vertices * 3); poseJointPart(motion, part, t, out); return out; };
const apart = (a, b) => { let worst = 0; for (let i = 0; i < a.length; i += 3) worst = Math.max(worst, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])); return worst; };

test("a file cut short, too long or of another version is refused", () => {
  assert.throws(() => decodeJoint({ ...info, version: 1 }, bytes));
  assert.throws(() => decodeJoint(info, bytes.slice(0, bytes.byteLength - 4)));
  const longer = new Uint8Array(bytes.byteLength + 4);
  longer.set(new Uint8Array(bytes));
  assert.throws(() => decodeJoint(info, longer.buffer));
});

test("the elbow moves exactly as it did in its own frame", () => {
  const { decodeMotion, poseVertices } = load("src/components/atlas3d/motion/elbow-motion.ts");
  const old = read("elbow-left"), was = decodeMotion(old.info, old.bytes);
  const muscles = elbow.parts.filter(part => part.level === "solved");
  assert.equal(muscles.length, 8);
  for (const part of muscles) {
    const before = was.parts.find(({ id }) => id === part.ids[0]);
    for (let i = 0; i <= 24; i++) {
      const out = new Float32Array(part.vertices * 3);
      poseVertices(was, before, i / 24, out);
      const far = apart(out, pose(elbow, part, i / 24));
      assert.ok(far <= (i % 2 ? 0.0002 : 0.0001), `${part.ids} ${i / 24}: ${far}`);
    }
  }
});

test("at the source pose nothing has moved", () => {
  for (const part of elbow.parts) {
    const far = apart(Float32Array.from(part.rest, q => q * elbow.quantum), pose(elbow, part, restT(elbow)));
    assert.ok(far <= 0.0001, `${part.ids}: ${far}`);
  }
});
