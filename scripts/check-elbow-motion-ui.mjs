// The web side of the elbow motion: blending between poses, the scene's housekeeping, and the panel in the Atlas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import * as surface from "../src/components/atlas3d/tissue-study-surface.mjs";
// A lazy panel would replace the page with an error when its code cannot be fetched.
assert.match(readFileSync(new URL("../src/components/atlas3d/Atlas3DExplorer.tsx", import.meta.url), "utf8"), /^import ElbowMotion from/m);
import { atlasExplorer, elbowMotion, NATIVE, nodes } from "./lib/atlas-explorer-harness.mjs";
import { angles, bin, info, muscles, norm, quantum, shapes, sub } from "./lib/elbow-shapes.mjs";
import { createAppLoader } from "./lib/load-app-module.mjs";

const bytes = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length);
const web = createAppLoader()("src/components/atlas3d/motion/elbow-motion.ts");
const { angleAt, changeOf, cycle, cycleTime, decodeMotion, motionMuscle, poseVertices, structureFor } = web;
const motion = decodeMotion(info, bytes);
const pose = (part, t) => { const out = new Float32Array(part.vertices * 3); poseVertices(motion, part, t, out); return out; };
const moving = motion.parts.filter(part => part.deltas);

const LEFT_BICEPS = "za-e51b14c43b3f", RIGHT_BICEPS = "za-9c0235353a40", LEFT_TRICEPS = "za-13175c41cad9", RIGHT_TRICEPS = "za-2b9227516bdc";
const FEMUR = JSON.parse(readFileSync(new URL("../public/anatomy/3d/manifest.json", import.meta.url))).structures.find(s => s.english === "Femur" && s.side === "left").id;
const text = node => Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : typeof node === "string" || typeof node === "number" ? String(node) : "";
const button = (tree, label) => tree.find(node => node.type === "button" && text(node).trim() === label);
const has = (tree, type) => tree.some(node => node.type === type);

test("the viewer reaches every stored pose", () => {
  assert.equal(moving.length, 8);
  for (const part of moving) angles.forEach((angle, i) => {
    const got = pose(part, i / (angles.length - 1)), want = shapes.get(part.english)[i];
    want.forEach((p, v) => assert.ok(norm(sub(p, [...got.slice(v * 3, v * 3 + 3)])) <= 1e-4, `${part.english} ${angle}`));
  });
});
test("between poses nothing jumps, and out-of-range values stop at the ends", () => {
  for (const part of moving) {
    let last = pose(part, 0);
    for (let k = 1; k <= 200; k++) {
      const now = pose(part, k / 200);
      for (let i = 0; i < now.length; i += 3) assert.ok(Math.hypot(now[i] - last[i], now[i + 1] - last[i + 1], now[i + 2] - last[i + 2]) <= 0.006, `${part.english} ${k}`);
      last = now;
    }
    assert.deepEqual(pose(part, -1), pose(part, 0));
    assert.deepEqual(pose(part, NaN), pose(part, 0));
    assert.deepEqual(pose(part, 2), pose(part, 1));
  }
  assert.equal(angleAt(motion, 0), -10);
  assert.equal(angleAt(motion, 1), 110);
});
test("a file cut short or of another version is refused", () => {
  for (const size of [0, 100, bytes.byteLength - 4]) assert.throws(() => decodeMotion(info, bytes.slice(0, size)));
  assert.throws(() => decodeMotion({ ...info, version: 2 }, bytes));
  assert.throws(() => decodeMotion(null, bytes));
});
test("muscles, sides and directions", () => {
  const structures = JSON.parse(readFileSync(new URL("../public/anatomy/3d/manifest.json", import.meta.url))).structures;
  const evidence = createAppLoader({ mocks: NATIVE })("src/lib/clinical/structure-anatomy-evidence.ts");
  for (const part of muscles) for (const side of ["left", "right"]) {
    const id = structureFor(part.id, side);
    if (part.english === "Anconeus muscle") { assert.equal(id, null); continue; }
    const structure = structures.find(entry => entry.id === id), muscle = motionMuscle(id);
    assert.equal(structure.side, side);
    assert.equal(structure.english, part.english);
    assert.equal(muscle.side, side);
    assert.equal(muscle.role, part.role);
    assert.ok(muscle.partIds.includes(part.id));
    assert.equal(evidence.getStructureAnatomyEvidence(id).name, muscle.name);
  }
  assert.equal(motionMuscle(FEMUR), null);
  assert.equal(changeOf("flexor", "flex"), "shorter");
  assert.equal(changeOf("extensor", "flex"), "longer");
  assert.equal(changeOf("extensor", "extend"), "shorter");
});
test("the movement eases, and playing starts from where the arm is", () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  close(cycle(0, 1), 0); close(cycle(2, 1), 1); close(cycle(4, 1), 0); close(cycle(4, 0.5), 1);
  assert.ok(cycle(0.1, 1) < 0.02);
  for (const speed of [1, 0.5]) for (const t of [0, 0.3, 0.7, 1]) for (const direction of ["flex", "extend"]) close(cycle(cycleTime(t, direction, speed), speed), t);
  assert.equal(cycleTime(0, "extend", 1), 4);
});

function stage(side = "left") {
  const listeners = new Set(), frames = new Map(), studio = { renders: 0, shadows: 0 };
  let ids = 0;
  const target = name => ({ addEventListener: (type, f) => listeners.add(`${name} ${type} ${f}`), removeEventListener: (type, f) => listeners.delete(`${name} ${type} ${f}`) });
  const canvas = { style: {}, dataset: {}, setAttribute() {}, remove() { canvas.removed = true; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }), handlers: {}, ...target("canvas") };
  const add = canvas.addEventListener;
  canvas.addEventListener = (type, f) => { canvas.handlers[type] = f; add(type, f); };
  class Renderer { domElement = canvas; dispose() { this.gone = true; studio.released = true; } forceContextLoss() { studio.lost = true; } }
  class Studio {
    setPresentation() {} setBounds() {} configure() {} resize() {} setSelection(meshes) { studio.selected = meshes; }
    invalidateShadows() { studio.shadows++; } render() { studio.renders++; } dispose() { studio.disposed = true; }
  }
  class Controls { target = new THREE.Vector3(); handlers = {};
    constructor() { Object.assign(this, target("controls")); const add = this.addEventListener; this.addEventListener = (type, f) => { this.handlers[type] = f; add(type, f); }; }
    emit(type) { this.handlers[type](); } update() {} listenToKeyEvents() {} dispose() { studio.controls = true; } }
  const observer = { on: false };
  const load = createAppLoader({
    mocks: {
      three: { ...THREE, WebGLRenderer: Renderer },
      "three/addons/controls/OrbitControls.js": { OrbitControls: Controls },
      "./tissue-study-surface.mjs": surface,
      "../studio-renderer": { StudioRenderer: Studio },
      "../scroll-friendly-canvas": { scrollFriendlyCanvas() {} },
    },
    globals: {
      performance, requestAnimationFrame: f => { frames.set(++ids, f); return ids; }, cancelAnimationFrame: id => frames.delete(id),
      ResizeObserver: class { observe() { observer.on = true; } disconnect() { observer.on = false; } },
      window: { innerWidth: 1200, matchMedia: () => ({ matches: false }) },
    },
  });
  const picks = [];
  const { MotionStage, CHANGE_COLORS } = load("src/components/atlas3d/motion/motion-stage.ts");
  const made = new MotionStage({ appendChild() {}, getBoundingClientRect: () => ({ width: 400, height: 400 }) }, { side, onPick: id => picks.push(id) });
  made.show(motion);
  const draw = () => { const due = [...frames.values()]; frames.clear(); due.forEach(f => f()); };
  return { made, frames, draw, studio, canvas, listeners, observer, picks, CHANGE_COLORS };
}
test("the scene draws once per change and lets go of everything when closed", () => {
  const s = stage();
  s.draw();
  s.made.seek(0.2); s.made.seek(0.4); s.made.seek(0.5);
  assert.equal(s.frames.size, 1);
  const before = s.studio.renders;
  s.draw();
  assert.equal(s.studio.renders, before + 1);
  assert.equal(s.frames.size, 0, "still means still");
  const things = [];
  s.made.arm.traverse(object => { if (object.isMesh) things.push(object.geometry, ...object.material); });
  let gone = 0;
  const all = new Set(things);
  all.forEach(thing => thing.addEventListener("dispose", () => gone++));
  s.made.seek(0.9);
  s.made.dispose();
  assert.equal(s.frames.size, 0);
  assert.equal(gone, all.size);
  assert.deepEqual([...s.listeners], []);
  assert.ok(!s.observer.on && s.canvas.removed && s.studio.disposed && s.studio.released && s.studio.lost && s.studio.controls);
  s.made.seek(0.1);
  assert.equal(s.frames.size, 0);
});
test("colours follow the direction, and give nothing away before the answer", () => {
  const s = stage(), biceps = motionMuscle(LEFT_BICEPS), triceps = motionMuscle(LEFT_TRICEPS);
  const colour = id => s.made.muscles.find(({ part }) => part.id === id).belly.color.getHex();
  s.made.paint([...biceps.partIds, ...triceps.partIds], null);
  assert.equal(colour(LEFT_BICEPS), colour(LEFT_TRICEPS));
  s.made.paint([...biceps.partIds, ...triceps.partIds], "flex");
  assert.deepEqual([colour(LEFT_BICEPS), colour(LEFT_TRICEPS)], [s.CHANGE_COLORS.shorter, s.CHANGE_COLORS.longer]);
  s.made.paint([...biceps.partIds, ...triceps.partIds], "extend");
  assert.deepEqual([colour(LEFT_BICEPS), colour(LEFT_TRICEPS)], [s.CHANGE_COLORS.longer, s.CHANGE_COLORS.shorter]);
  assert.equal(s.studio.selected.length, 5);
});
test("the whole movement fits the view on both sides, and a tap finds the muscle under it", () => {
  for (const side of ["left", "right"]) {
    const s = stage(side), { camera, extent } = s.made;
    camera.updateMatrixWorld(true);
    for (const point of extent) { const p = point.clone().project(camera); assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, `${side} ${p.x} ${p.y}`); }
    assert.equal(s.made.arm.matrixWorld.determinant() < 0, side === "right");
    s.made.seek(0.5); s.draw();
    const { mesh } = s.made.muscles.find(({ part }) => part.id === LEFT_BICEPS);
    const p = mesh.geometry.boundingSphere.center.clone().applyMatrix4(mesh.matrixWorld).project(camera);
    const at = { clientX: (p.x + 1) * 200, clientY: (1 - p.y) * 200, isPrimary: true, button: 0 };
    s.canvas.handlers.pointerdown(at); s.canvas.handlers.pointerup(at);
    assert.ok(motionMuscle(LEFT_BICEPS).partIds.includes(s.picks[0]), side);
    s.canvas.handlers.pointerdown(at); s.canvas.handlers.pointerup({ ...at, clientX: at.clientX + 30 });
    assert.equal(s.picks.length, 1, "a drag picks nothing");
  }
});

test("taps reach a muscle wherever the bend has taken it", () => {
  const s = stage(), wrap = s.made.muscles.find(({ part }) => part.english === "Brachioradialis muscle");
  const ray = new THREE.Raycaster();
  for (const t of [0, 0.5, 0.75, 1]) {
    s.made.seek(t); s.draw();
    s.made.arm.updateMatrixWorld(true);
    const { position } = wrap.mesh.geometry.attributes, eye = s.made.camera.position;
    let aimed = 0;
    for (let i = 0; i < position.count; i += 40) {
      const at = new THREE.Vector3().fromBufferAttribute(position, i);
      ray.set(eye, at.clone().sub(eye).normalize());
      if (ray.intersectObject(wrap.mesh).length) aimed++;
    }
    assert.ok(aimed / Math.ceil(position.count / 40) > 0.9, `${t}: ${aimed} of ${Math.ceil(position.count / 40)}`);
  }
});
test("a tap leaves the view free to refit; turning or zooming it does not", () => {
  const s = stage(), { made } = s;
  made.controls.emit("start"); made.controls.emit("end");
  assert.equal(made.moved, false);
  made.controls.emit("start"); made.controls.emit("change"); made.controls.emit("end");
  assert.equal(made.moved, true);
  made.reframe();
  assert.equal(made.moved, false);
  const press = (key, more) => { const event = { key, stopped: false, prevented: false, stopImmediatePropagation() { this.stopped = true; }, preventDefault() { this.prevented = true; }, ...more }; s.canvas.handlers.keydown(event); return event; };
  assert.ok(press("ArrowDown").stopped, "the page scrolls");
  assert.ok(!press("ArrowDown", { shiftKey: true }).stopped);
  const far = made.camera.position.distanceTo(made.controls.target);
  press("+");
  assert.ok(made.camera.position.distanceTo(made.controls.target) < far);
  assert.ok(!press("-", { metaKey: true }).prevented, "browser zoom stays the browser's");
});

const network = async path => ({ ok: true, json: async () => info, arrayBuffer: async () => bytes, path });
const slider = tree => tree.find(node => node.type === "input");
test("the panel: ask, play once, then the learner drives", async () => {
  const m = elbowMotion({ structure: LEFT_BICEPS, load: network });
  assert.ok(m.render().some(node => text(node) === "Đang tải chuyển động…" || node.type === "LoadingIndicator"));
  let tree = await m.settle();
  assert.deepEqual(m.stages[0].calls.filter(([name]) => name === "paint").at(-1)[2], null);
  assert.ok(!slider(tree) && !tree.some(node => text(node).startsWith("Ngắn lại:")));
  m.stages[0].options.onPick(LEFT_TRICEPS);
  assert.deepEqual(m.picked, [], "no switching while the question is open");
  button(tree, "Dài ra").props.onClick();
  tree = m.render();
  assert.ok(tree.some(node => node.type === "p" && text(node) === "Chưa đúng: cơ nhị đầu cánh tay ngắn lại khi gập khuỷu."));
  let peak = 0;
  for (let i = 0; i < 60 && m.frames.size; i++) { tree = m.frame(100); peak = Math.max(peak, slider(tree).props.value); }
  assert.ok(peak >= 99);
  assert.equal(m.frames.size, 0, "one bend, then still");
  assert.equal(slider(tree).props.value, 0);
  assert.ok(tree.some(node => text(node) === "Khi gập khuỷu:"), "the legend agrees with the answer above it");
  button(tree, "Chạy").props.onClick(); m.render();
  for (let i = 0; i < 10; i++) tree = m.frame(100);
  const reached = slider(tree).props.value;
  assert.ok(reached > 20);
  slider(tree).props.onChange({ target: { value: String(reached - 10) } });
  tree = m.render(); tree = m.render();
  assert.equal(m.frames.size, 0);
  assert.equal(slider(tree).props.value, reached - 10);
  assert.match(slider(tree).props["aria-valuetext"], /cơ nhị đầu cánh tay dài ra$/);
  m.stages[0].options.onPick(LEFT_TRICEPS);
  assert.deepEqual(m.picked, [LEFT_TRICEPS]);
});
test("the panel: a right-hand muscle shows and picks the right arm", async () => {
  const m = elbowMotion({ structure: RIGHT_BICEPS, load: network });
  button(await m.settle(), "Xem luôn").props.onClick();
  m.render();
  assert.equal(m.stages[0].options.side, "right");
  m.stages[0].options.onPick(LEFT_TRICEPS);
  assert.deepEqual(m.picked, [RIGHT_TRICEPS]);
});
test("the panel: a failed or broken download says so, and trying again downloads again", async () => {
  let calls = 0, mode = "offline";
  const m = elbowMotion({ structure: LEFT_BICEPS, load: async path => {
    calls++;
    if (mode === "offline") throw new Error("offline");
    return mode === "short" ? { ...(await network(path)), arrayBuffer: async () => bytes.slice(0, 5000) } : network(path);
  } });
  m.render();
  for (const next of ["short", "fine"]) {
    const tree = await m.settle(), before = calls;
    assert.ok(tree.some(node => text(node) === "Không tải được chuyển động."));
    button(tree, "Về Atlas").props.onClick();
    mode = next;
    button(tree, "Thử lại").props.onClick();
    m.render();
    assert.ok(calls > before);
  }
  assert.ok(!button(await m.settle(), "Thử lại"));
  assert.equal(m.closed(), 2);
});
test("the panel: closing or running out of time ends the download and shows nothing late", async () => {
  for (const end of ["unmount", "expire"]) {
    const signals = [], waiting = [];
    const m = elbowMotion({ structure: LEFT_BICEPS, load: (path, { signal }) => { signals.push(signal); return new Promise(resolve => waiting.push(() => resolve(network(path)))); } });
    await m.settle();
    m[end]();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(signals.length === 2 && signals.every(signal => signal.aborted), end);
    waiting.forEach(go => go());
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(m.stages.length, 0, end);
    if (end === "expire") assert.ok(button(m.render(), "Thử lại"));
  }
  const m = elbowMotion({ structure: LEFT_BICEPS, load: network });
  await m.settle();
  m.unmount();
  assert.ok(m.stages[0].disposed);
});
test("the panel: reduced motion does not play by itself but still can", async () => {
  const m = elbowMotion({ structure: LEFT_BICEPS, load: network, reduced: true });
  button(await m.settle(), "Ngắn lại").props.onClick();
  const tree = m.render();
  assert.equal(m.frames.size, 0);
  button(tree, "Chạy").props.onClick(); m.render();
  assert.equal(m.frames.size, 1);
});

test("in the Atlas: offered only for these muscles and never during a question", async () => {
  const panel = tree => nodes(tree.find(node => node.type === "AtlasLearningInspector").props.knowledge);
  const storage = { "atlas-recall-ask": "off" };
  const offered = tree => button(panel(tree), "Xem chuyển động");
  assert.ok(!offered((await atlasExplorer({ area: "lower", structure: FEMUR, storage: { ...storage } })).render()));
  const atlas = await atlasExplorer({ area: "upper", structure: LEFT_BICEPS, storage });
  let tree = atlas.render();
  assert.ok(!has(tree, "ElbowMotion"));
  offered(tree).props.onClick();
  tree = atlas.render();
  assert.ok(has(tree, "ElbowMotion") && has(tree, "Atlas3DCanvas"));
  assert.equal(tree.find(node => node.props.id === "atlas-3d-stage").props.hidden, true);
  assert.ok(!offered(tree));
  const kept = JSON.stringify(storage);
  tree.find(node => node.type === "ElbowMotion").props.onSelect(LEFT_TRICEPS);
  tree = atlas.render();
  assert.equal(tree.find(node => node.type === "ElbowMotion").props.structureId, LEFT_TRICEPS);
  tree.find(node => node.type === "ElbowMotion").props.onClose();
  tree = atlas.render();
  assert.ok(!has(tree, "ElbowMotion") && offered(tree));
  assert.equal(tree.find(node => node.props.id === "atlas-3d-stage").props.hidden, false);
  assert.equal(JSON.stringify(storage), kept);
  // The other arm is a new panel, with its own loading and question.
  offered(tree).props.onClick();
  const shown = () => atlas.render().find(node => node.type === "ElbowMotion");
  assert.equal(shown().key, "left");
  shown().props.onSelect(RIGHT_BICEPS);
  assert.equal(shown().key, "right");
  shown().props.onClose();
  tree = atlas.render();
  // Leaving by picking something else closes it for good.
  offered(tree).props.onClick();
  const canvas = () => atlas.render().find(node => node.type === "Atlas3DCanvas").props;
  canvas().onSelect("za-392caa1c00b1");
  assert.ok(!has(atlas.render(), "ElbowMotion"));
  canvas().onSelect(LEFT_BICEPS);
  assert.ok(!has(atlas.render(), "ElbowMotion"));
});
test("in the Atlas: a question that opens closes the motion", async () => {
  const atlas = await atlasExplorer({ area: "upper", structure: LEFT_BICEPS });
  let tree = atlas.render();
  const panel = tree => nodes(tree.find(node => node.type === "AtlasLearningInspector").props.knowledge);
  button(panel(tree), "Xem chuyển động").props.onClick();
  assert.ok(has(atlas.render(), "ElbowMotion"));
  atlas.clock.now += 1000;
  atlas.render().find(node => node.type === "Atlas3DCanvas").props.onSelect(LEFT_TRICEPS);
  tree = atlas.render();
  assert.ok(!has(tree, "ElbowMotion"));
  assert.ok(!button(panel(tree), "Xem chuyển động"));
});
