// The motion controls, on their own and in the Atlas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { atlasExplorer, jointPanel, NATIVE, nodes } from "./lib/atlas-explorer-harness.mjs";
import { structures } from "./lib/atlas-bundle.mjs";
import { createAppLoader } from "./lib/load-app-module.mjs";

// A lazy panel would replace the page with an error when its code cannot be fetched.
assert.match(readFileSync(new URL("../src/components/atlas3d/Atlas3DExplorer.tsx", import.meta.url), "utf8"), /^import JointMotionPanel/m);
const { changeOf, cycle, cycleTime, JOINTS, jointsIn, motionOf } = createAppLoader()("src/components/atlas3d/motion/joint-motion.ts");
const file = joint => new URL(`../public${JOINTS.find(({ id }) => id === joint).file}`, import.meta.url).pathname;
const buffer = path => { const b = readFileSync(path); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const network = async path => ({ ok: true, json: async () => JSON.parse(readFileSync(`public${path}`)), arrayBuffer: async () => buffer(`public${path}`) });

const LEFT_BICEPS = "za-e51b14c43b3f", RIGHT_BICEPS = "za-9c0235353a40", LEFT_TRICEPS = "za-13175c41cad9";
const LEFT_RECTUS = "za-1ad68c891597", RIGHT_RECTUS = "za-fc1ad71e9ef5";
const FEMUR = [...structures.values()].find(s => s.english === "Femur" && s.side === "left").id;
const text = node => Array.isArray(node) ? node.map(text).join("") : node?.props ? text(node.props.children) : typeof node === "string" || typeof node === "number" ? String(node) : "";
const button = (tree, label) => tree.find(node => node.type === "button" && text(node).trim() === label);
const slider = tree => tree.find(node => node.type === "input");
const has = (tree, type) => tree.some(node => node.type === type);

test("the listed muscles are the ones in the files, on the right side, with the role the file and the evidence give", () => {
  const evidence = createAppLoader({ mocks: NATIVE })("src/lib/clinical/structure-anatomy-evidence.ts");
  for (const joint of JOINTS) {
    const info = JSON.parse(readFileSync(`${file(joint.id)}.json`));
    const listed = joint.muscles.flatMap(({ role, heads }) => heads.map(ids => ({ ids, role })));
    for (const { ids, role } of listed) {
      const part = info.parts.find(({ ids: [left] }) => left === ids[0]);
      assert.deepEqual([...part.ids, part.role], [...ids, role]);
      ids.forEach((id, i) => {
        assert.equal(structures.get(id).side, i ? "right" : "left");
        assert.equal(motionOf(id).joint, joint.id);
      });
    }
    const unnamed = info.parts.filter(({ role, ids }) => role && !listed.some(entry => entry.ids[0] === ids[0])).map(({ english }) => english);
    assert.deepEqual(unnamed, joint.id === "elbow" ? ["Anconeus muscle"] : []);
    for (const { name, heads } of joint.muscles) {
      const known = evidence.getStructureAnatomyEvidence(heads[0][0]);
      // The three vasti share one record.
      if (known) assert.ok(known.name.toLowerCase().includes(name.toLowerCase()) || /^Cơ rộng/.test(name) && known.name.startsWith("Nhóm cơ rộng"), `${known.name} | ${name}`);
    }
  }
  assert.equal(motionOf(FEMUR), null);
  assert.deepEqual([...jointsIn("hip")], []);
  assert.equal(changeOf("flexor", "flex"), "shorter");
  assert.equal(changeOf("extensor", "flex"), "longer");
  assert.equal(changeOf("extensor", "extend"), "shorter");
});
test("the movement eases, and playing starts from where the limb is", () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  close(cycle(0, 1), 0); close(cycle(2, 1), 1); close(cycle(4, 1), 0); close(cycle(4, 0.5), 1);
  for (const speed of [1, 0.5]) for (const t of [0, 0.3, 0.7, 1]) for (const direction of ["flex", "extend"]) close(cycle(cycleTime(t, direction, speed), speed), t);
});

const biceps = { target: { joint: "elbow", side: "left" }, selected: LEFT_BICEPS, askFirst: true, load: network };
test("from a muscle's card: ask, bend once, then the learner drives", async () => {
  const m = jointPanel(biceps);
  assert.ok(has(m.render(), "LoadingIndicator"));
  let tree = await m.settle();
  const first = m.shown.at(-1), rest = first.track.t;
  assert.equal(first.direction, null, "no colours before the answer");
  assert.ok(!slider(tree) && !tree.some(node => text(node).startsWith("Ngắn lại:")));
  button(tree, "Dài ra").props.onClick();
  m.render();
  tree = m.render();
  assert.ok(tree.some(node => node.type === "p" && text(node) === "Chưa đúng: cơ nhị đầu cánh tay ngắn lại khi gập khuỷu."));
  assert.equal(m.shown.at(-1).direction, "flex");
  let moved = 0, peak = 0;
  first.track.moved = () => { moved++; };
  for (let i = 0; i < 60 && m.frames.size; i++) { tree = m.frame(100); peak = Math.max(peak, first.track.t); }
  assert.ok(peak >= 0.99 && moved > 20);
  assert.equal(m.frames.size, 0, "one bend, then still");
  assert.equal(first.track.t, rest, "back in the source pose");
  tree = m.render();
  assert.ok(tree.some(node => text(node) === "Khi gập khuỷu:"), "the legend agrees with the answer above it");
  button(tree, "Chạy").props.onClick(); m.render();
  for (let i = 0; i < 12; i++) tree = m.frame(100);
  const reached = slider(tree).props.value;
  assert.ok(reached > 20);
  slider(tree).props.onChange({ target: { value: String(reached - 10) } });
  tree = m.render(); tree = m.render();
  assert.equal(m.frames.size, 0);
  assert.equal(first.track.t, (reached - 10) / 100);
  assert.match(slider(tree).props["aria-valuetext"], /cơ nhị đầu cánh tay dài ra$/);
  assert.equal(m.shown.at(-1).direction, "extend");
});
test("from the toolbar: no question, any structure, and the level is said", async () => {
  const m = jointPanel({ target: { joint: "knee", side: "right" }, selected: null, load: network });
  const tree = await m.settle();
  assert.ok(slider(tree) && !button(tree, "Xem luôn"));
  assert.equal(m.shown.at(-1).side, "right");
  assert.ok(tree.some(node => text(node) === "Mức nhẹ: cơ đi theo xương và phình ước lượng, chưa mô phỏng cơ trượt và tì lên nhau."));
  assert.equal(slider(tree).props["aria-valuetext"], "Duỗi");
  assert.equal(m.frames.size, 0, "it waits to be played");
});
test("another joint or side starts anew, and nothing late appears from the one before", async () => {
  const waiting = [];
  const m = jointPanel({ target: { joint: "knee", side: "left" }, load: (path, { signal }) => new Promise(resolve => waiting.push({ path, signal, go: () => resolve(network(path)) })) });
  await m.settle();
  const tree = m.render();
  button(tree, "Khuỷu").props.onClick();
  button(tree, "Phải").props.onClick();
  assert.deepEqual(m.targets.map(({ joint, side }) => [joint, side]), [["elbow", "left"], ["knee", "right"]]);
  m.props.target = { joint: "elbow", side: "left" };
  await m.settle();
  assert.ok(waiting.slice(0, 2).every(({ path, signal }) => path.includes("knee") && signal.aborted));
  waiting.forEach(({ go }) => go());
  await m.settle();
  assert.deepEqual([...new Set(m.shown.filter(Boolean).map(({ data }) => data.joint))], ["elbow"]);
});
test("a failed or broken download says so, and trying again downloads again", async () => {
  let calls = 0, mode = "offline";
  const m = jointPanel({ ...biceps, askFirst: false, load: async path => {
    calls++;
    if (mode === "offline") throw new Error("offline");
    return mode === "short" ? { ...(await network(path)), arrayBuffer: async () => buffer(`${file("elbow")}.bin`).slice(0, 5000) } : network(path);
  } });
  for (const next of ["short", "fine"]) {
    const tree = await m.settle(), before = calls;
    assert.ok(tree.some(node => node.props.role === "alert") && !slider(tree));
    button(tree, "Đóng").props.onClick();
    mode = next;
    button(tree, "Thử lại").props.onClick();
    m.render(); m.render();
    assert.ok(calls > before);
  }
  assert.ok(slider(await m.settle()));
  m.props.refused = true;
  const tree = m.render();
  assert.ok(button(tree, "Thử lại") && !slider(tree), "a model that does not fit is reported too");
  assert.equal(m.closed(), 2);
});
test("closing or running out of time ends the download and shows nothing late", async () => {
  for (const end of ["unmount", "expire"]) {
    const signals = [], waiting = [];
    const m = jointPanel({ ...biceps, load: (path, { signal }) => { signals.push(signal); return new Promise(resolve => waiting.push(() => resolve(network(path)))); } });
    await m.settle();
    m[end]();
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(signals.length === 2 && signals.every(signal => signal.aborted), end);
    waiting.forEach(go => go());
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(m.shown.every(motion => motion === null), end);
    if (end === "expire") assert.ok(button(m.render(), "Thử lại"));
  }
  const m = jointPanel(biceps);
  await m.settle();
  assert.ok(m.shown.at(-1));
  m.unmount();
  assert.equal(m.shown.at(-1), null, "the model goes back");
});
test("reduced motion does not play by itself but still can", async () => {
  const m = jointPanel({ ...biceps, reduced: true });
  button(await m.settle(), "Ngắn lại").props.onClick();
  m.render();
  assert.equal(m.frames.size, 0);
  button(m.render(), "Chạy").props.onClick(); m.render();
  assert.equal(m.frames.size, 1);
});

const card = tree => nodes(tree.find(node => node.type === "AtlasLearningInspector").props.knowledge);
const offered = tree => button(card(tree), "Xem chuyển động");
const panel = tree => tree.find(node => node.type === "JointMotionPanel")?.props;
const canvas = tree => tree.find(node => node.type === "Atlas3DCanvas").props;
const quiet = { storage: { "atlas-recall-ask": "off" } };
test("in the Atlas: where it is offered, what it opens with, and that it leaves nothing behind", async () => {
  const hip = (await atlasExplorer({ area: "hip", ...quiet })).render();
  assert.ok(!button(hip, "Chuyển động"));
  const bone = await atlasExplorer({ area: "lower", structure: FEMUR, ...quiet });
  assert.ok(!offered(bone.render()));
  button(bone.render(), "Chuyển động").props.onClick();
  assert.deepEqual([panel(bone.render()).target.joint, panel(bone.render()).target.side, panel(bone.render()).askFirst], ["knee", "left", false]);

  const atlas = await atlasExplorer({ area: "full", structure: RIGHT_RECTUS, storage: { ...quiet.storage } });
  const kept = JSON.stringify(atlas.storage);
  offered(atlas.render()).props.onClick();
  let tree = atlas.render();
  assert.deepEqual([panel(tree).target.joint, panel(tree).target.side, panel(tree).askFirst], ["knee", "right", true]);
  assert.ok(!offered(tree) && canvas(tree).motion === null);
  const motion = { data: {}, side: "right", track: { t: 0 }, direction: null };
  panel(tree).onShow(motion);
  tree = atlas.render();
  assert.equal(canvas(tree).motion, motion);
  assert.equal(canvas(tree).command.type, "joint", "the joint comes to the middle");
  const { revision } = canvas(tree).command;
  panel(tree).onShow({ ...motion, direction: "flex" });
  canvas(atlas.render()).onSelect(LEFT_RECTUS);
  tree = atlas.render();
  assert.equal(canvas(tree).command.revision, revision, "neither colours nor a tap move the view");
  assert.equal(panel(tree).selectedId, LEFT_RECTUS);
  panel(tree).onTarget({ joint: "elbow", side: "left" });
  tree = atlas.render();
  assert.deepEqual([panel(tree).target.joint, panel(tree).askFirst], ["elbow", false]);
  panel(tree).onClose();
  tree = atlas.render();
  assert.ok(!panel(tree) && canvas(tree).motion === null && offered(tree));
  assert.equal(canvas(tree).command.type, "focus");
  assert.equal(JSON.stringify(atlas.storage), kept);
});
test("in the Atlas: layers, isolation and see-through muscles stay as they were", async () => {
  const atlas = await atlasExplorer({ area: "lower", structure: LEFT_RECTUS, ...quiet });
  const opacity = () => atlas.render().find(node => node.props.id === "atlas-muscle-opacity").props;
  opacity().onChange({ target: { value: "40" } });
  const before = canvas(atlas.render());
  button(atlas.render(), "Chuyển động").props.onClick();
  const now = canvas(atlas.render());
  for (const key of ["layers", "hiddenIds", "isolatedId", "selectedId", "muscleOpacity"]) assert.deepEqual(now[key], before[key], key);
});
test("in the Atlas: another region starts at rest", async () => {
  const atlas = await atlasExplorer({ area: "full", structure: LEFT_BICEPS, ...quiet });
  button(atlas.render(), "Chuyển động").props.onClick();
  panel(atlas.render()).onShow({ data: {}, side: "left", track: { t: 0.6 }, direction: "flex" });
  atlas.render().find(node => node.props.id === "atlas-learning-area").props.onChange({ target: { value: "upper" } });
  atlas.render();
  const tree = atlas.render();
  assert.ok(!panel(tree) && canvas(tree).motion === null);
});
test("in the Atlas: a tap on another muscle does not start a question, and an open question keeps motion shut", async () => {
  const atlas = await atlasExplorer({ area: "upper", structure: LEFT_BICEPS });
  button(atlas.render(), "Chuyển động").props.onClick();
  atlas.clock.now += 1000;
  canvas(atlas.render()).onSelect(LEFT_TRICEPS);
  assert.equal(panel(atlas.render()).selectedId, LEFT_TRICEPS);
  panel(atlas.render()).onClose();
  atlas.render();
  atlas.clock.now += 1000;
  canvas(atlas.render()).onSelect(RIGHT_BICEPS);
  const tree = atlas.render();
  assert.ok(!panel(tree) && !offered(tree));
  assert.equal(button(tree, "Chuyển động").props.disabled, true);
});
