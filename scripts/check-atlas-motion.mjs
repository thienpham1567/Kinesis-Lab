// The motion on the published model itself, decoded as in the browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { loadBundle, structures } from "./lib/atlas-bundle.mjs";
import { createAppLoader } from "./lib/load-app-module.mjs";
import { accelerateSourceMesh } from "../src/components/atlas3d/raycast-acceleration.mjs";

const load = createAppLoader({ mocks: { three: THREE } });
const { decodeJoint, restT } = load("src/components/atlas3d/motion/joint-motion.ts");
const { AtlasMotion, MotionMismatch } = load("src/components/atlas3d/motion/atlas-motion.ts");
const read = name => {
  const at = new URL(`../public/anatomy/3d/motion/${name}`, import.meta.url).pathname, bin = readFileSync(`${at}.bin`);
  return decodeJoint(JSON.parse(readFileSync(`${at}.json`)), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
};
const elbow = read("elbow-left"), knee = read("knee-left"), ankle = read("ankle-left"), wrist = read("wrist-left");
const idsOf = motion => new Set(motion.parts.flatMap(part => part.ids).filter(Boolean));
const model = (bundle, motion) => loadBundle(bundle, idsOf(motion));
const named = (english, side) => [...structures.values()].find(s => s.english === english && s.side === side).id;
const world = mesh => {
  const { position } = mesh.geometry.attributes, out = [];
  for (let i = 0; i < position.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
  return out;
};
const state = meshes => meshes.map(m => [m.geometry.attributes.position.array.slice(), m.geometry.attributes.normal.array.slice(), m.matrixWorld.toArray()]);

for (const [motion, bundles] of [[elbow, ["full", "upper"]], [knee, ["full", "lower"]], [ankle, ["full", "lower"]], [wrist, ["full", "upper"]]]) {
  for (const bundle of bundles) for (const side of ["left", "right"])
    test(`${motion.joint}: every part fits the ${bundle} model, ${side}`, () => {
      const meshes = model(bundle, motion), moving = new AtlasMotion(motion, side, meshes), all = [...meshes.values()].flat(), before = state(all);
      moving.seek(restT(motion));
      all.forEach((mesh, i) => {
        const was = before[i][0], now = mesh.geometry.attributes.position.array;
        assert.ok(was.every((x, k) => Math.abs(x - now[k]) < 0.001), `${mesh.userData.structureId} at rest`);
      });
      for (let i = 0; i < 10; i++) moving.seek((i * 7 % 10) / 9);
      assert.notDeepEqual(state(all), before);
      moving.restore();
      assert.deepEqual(state(all), before);
    });
}

test("a model with one point elsewhere, or without one part, is refused and left alone", () => {
  const meshes = model("upper", elbow), id = named("Brachialis muscle", "left"), array = meshes.get(id)[0].geometry.attributes.position.array;
  array[300] += 0.001;
  const before = state([...meshes.values()].flat());
  assert.throws(() => new AtlasMotion(elbow, "left", meshes), MotionMismatch);
  assert.deepEqual(state([...meshes.values()].flat()), before);
  meshes.delete(id);
  assert.throws(() => new AtlasMotion(elbow, "left", meshes), MotionMismatch);
});

/** Share of faces whose shading looks the way the face does. */
function facing(mesh) {
  const points = world(mesh), { normal } = mesh.geometry.attributes, { index } = mesh.geometry, flip = Math.sign(mesh.matrixWorld.determinant());
  const matrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  let same = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index.getX(i + k));
    const face = points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a])).multiplyScalar(flip);
    if (face.dot(new THREE.Vector3().fromBufferAttribute(normal, a).applyMatrix3(matrix)) > 0) same++;
  }
  return same / (index.count / 3);
}

test("the right arm is the mirror of the left and is not inside out", () => {
  const meshes = model("upper", elbow), all = [...meshes.values()].flat(), before = all.map(facing);
  for (const side of ["left", "right"]) new AtlasMotion(elbow, side, meshes).seek(1);
  for (const english of ["Brachialis muscle", "Radius"]) {
    const [left, right] = ["left", "right"].map(side => meshes.get(named(english, side)));
    const far = right.flatMap(world), near = left.flatMap(world).map(p => p.setX(-p.x));
    for (let i = 0; i < far.length; i += 37) assert.ok(Math.min(...near.map(p => p.distanceTo(far[i]))) < 0.0004, english);
  }
  all.forEach((mesh, i) => {
    const now = facing(mesh);
    // A few folded faces turn at full bend; a surface inside out would score near 0.
    assert.ok(now > 0.7 * before[i], `${mesh.userData.structureId}: ${before[i]} -> ${now}`);
  });
});

test("a tap finds what is there now, as an exact search of every face does", () => {
  const meshes = model("upper", elbow), all = [...meshes.values()].flat();
  for (const mesh of all) accelerateSourceMesh(mesh);
  const moving = new AtlasMotion(elbow, "left", meshes), id = named("Brachioradialis muscle", "left");
  const box = () => meshes.get(id).reduce((sum, mesh) => sum.expandByObject(mesh), new THREE.Box3());
  let hits = 0;
  for (const t of [0.3, 1, 0]) {
    moving.seek(t);
    const plain = all.map(mesh => {
      const geometry = new THREE.BufferGeometry().setAttribute("position", mesh.geometry.attributes.position.clone()).setIndex(mesh.geometry.index);
      const copy = new THREE.Mesh(geometry, mesh.material);
      copy.matrixWorld.copy(mesh.matrixWorld);
      copy.userData = mesh.userData;
      return copy;
    });
    const { min, max } = box();
    for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
      const ray = new THREE.Raycaster(new THREE.Vector3(min.x + (max.x - min.x) * i / 6, min.y + (max.y - min.y) * j / 6, 2), new THREE.Vector3(0, 0, -1));
      const exact = ray.intersectObjects(plain, false)[0];
      ray.firstHitOnly = true;
      const found = ray.intersectObjects(all, false)[0];
      assert.equal(found?.object.userData.structureId, exact?.object.userData.structureId);
      if (exact) hits++;
    }
  }
  assert.ok(hits > 30, `${hits}`);
});
