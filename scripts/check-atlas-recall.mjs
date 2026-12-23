// Software and data checks for the Atlas recall questions. They do not establish medical accuracy.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { atlasExplorer, NATIVE, nodes, recallHook } from "./lib/atlas-explorer-harness.mjs";
import { createAppLoader } from "./lib/load-app-module.mjs";

const plain = (value) => JSON.parse(JSON.stringify(value));
const load = createAppLoader({ globals: { URLSearchParams }, mocks: NATIVE });
const { recordAnswer, dueDate, isDue, dueIds, mergeProgress, parseProgress } = load("src/lib/learning/recall.ts");
const day = (d, h = 9) => new Date(2026, 0, d, h);

test("correct answers space out 1, 3, 7, 14, 30, 30 days; a wrong one comes back tomorrow", () => {
  let all = {};
  let now = day(1);
  const gaps = [];
  for (let i = 0; i < 6; i++) {
    all = recordAnswer(all, "soleus", "action", true, now);
    const due = dueDate(all.soleus);
    gaps.push(Math.round((due - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5));
    now = new Date(+due + 9 * 36e5);
  }
  assert.deepEqual(gaps, [1, 3, 7, 14, 30, 30]);
  all = recordAnswer(all, "soleus", "action", false, day(1));
  assert.equal(all.soleus.streak, 0);
  assert.equal(+dueDate(all.soleus), +day(2, 0));
});

test("due by calendar day: answered at 22:00, due at 07:00 the next morning and not before", () => {
  const all = recordAnswer({}, "soleus", "insertion", true, day(1, 22));
  assert.equal(isDue(all.soleus, day(1, 23)), false);
  assert.equal(isDue(all.soleus, day(2, 7)), true);
  assert.equal(all.soleus.next, "action");
});

test("the longest overdue muscle comes first, and one that is not due is left out", () => {
  let all = recordAnswer({}, "deltoid", "action", true, day(3));
  all = recordAnswer(all, "soleus", "action", true, day(1));
  all = recordAnswer(all, "trapezius", "action", true, day(9));
  assert.deepEqual(plain(dueIds(all, day(9, 20))), ["soleus", "deltoid"]);
});

test("merging keeps the later answer whichever way round it is done", () => {
  const old = recordAnswer({}, "soleus", "action", true, day(1));
  const both = recordAnswer(recordAnswer(old, "soleus", "find", false, day(2)), "deltoid", "action", true, day(1));
  assert.deepEqual(plain(mergeProgress(old, both)), plain(both));
  assert.deepEqual(plain(mergeProgress(both, old)), plain(both));
});

test("damaged progress is refused", () => {
  const ok = { streak: 1, at: day(1).toISOString(), next: "find" };
  assert.deepEqual(plain(parseProgress({ soleus: { ...ok, extra: 1 } })), { soleus: ok });
  const tooMany = Object.fromEntries(Array.from({ length: 101 }, (_, i) => [`k${"abcdefghij"[i % 10]}${"abcdefghijk"[Math.floor(i / 10)]}`, ok]));
  assert.equal(Object.keys(tooMany).length, 101);
  for (const bad of [null, [], "x", { "A b": ok }, { soleus: null }, { soleus: { ...ok, streak: -1 } }, { soleus: { ...ok, at: "hôm qua" } }, { soleus: { ...ok, next: "nerve" } }, tooMany])
    assert.equal(parseProgress(bad), null);
});

const manifest = JSON.parse(readFileSync(new URL("../public/anatomy/3d/manifest.json", import.meta.url)));
const { structures } = load("src/lib/clinical/atlas-catalog.ts").resolveAtlasManifest(manifest);
const recall = load("src/lib/clinical/atlas-recall.ts");
const { recallMuscle, availableKinds, chooseKind, reviewArea, judgePick, recallView, teachingNotes } = recall;
const one = (english, side = "left") => {
  const found = structures.find((s) => s.english === english && (s.side === side || s.side === null));
  assert.ok(found, english);
  return found;
};
const ask = (id, kind, mode = "open") => ({ item: recallMuscle(id), kind, mode, phase: "ask", correct: null, pickedId: null });
const base = {
  layers: { bone: true, muscle: true, joint: true }, hiddenIds: new Set(["x"]), isolatedId: null,
  selectedId: one("Gluteus medius muscle").id, searchTargetIds: new Set(), muscleOpacity: 0.5, hideNames: false,
};

test("every item points at real muscles, bones, sources, coaching text and video", () => {
  const { VIDEO_LIBRARY } = load("src/lib/video-library.ts");
  const videos = new Set(VIDEO_LIBRARY.flatMap((group) => group.videos.map((video) => video.id)));
  const { MUSCLE_GROUP_ATLAS } = load("src/lib/clinical/muscle-hypertrophy-atlas.ts");
  const parts = new Set(MUSCLE_GROUP_ATLAS.flatMap((group) => group.subdivisions.map((part) => part.id)));
  const seen = new Set();
  assert.equal(new Set(recall.RECALL_ITEMS.map((item) => item.id)).size, recall.RECALL_ITEMS.length);
  for (const { id } of recall.RECALL_ITEMS) {
    const item = recallMuscle(id);
    assert.ok(item, `${id}: has a sourced record`);
    for (const structureId of item.record.structureIds) {
      assert.equal(structures.find((s) => s.id === structureId)?.layer, "muscle", `${id}: ${structureId}`);
      assert.ok(!seen.has(structureId), `${structureId} belongs to one item`);
      seen.add(structureId);
    }
    for (const bone of item.bones) assert.ok(structures.some((s) => s.layer === "bone" && s.english === bone), `${id}: ${bone}`);
    for (const claimId of ["insertion", "action"]) {
      const claim = item.record.claims.find((entry) => entry.id === claimId);
      assert.ok(claim?.text && claim.sourceIds.length, `${id}: sourced ${claimId}`);
    }
    for (const part of item.subdivisionIds) assert.ok(parts.has(part), `${id}: ${part}`);
    if (item.videoId) assert.ok(videos.has(item.videoId), `${id}: ${item.videoId}`);
  }
});

test("an insertion answer is marked by bone, on either side", () => {
  const q = ask("gluteus-medius", "insertion");
  assert.equal(judgePick(q, one("Femur")), "correct");
  assert.equal(judgePick(q, one("Femur", "right")), "correct");
  assert.equal(judgePick(q, one("Tibia")), "wrong");
  assert.equal(judgePick(q, one("Gluteus medius muscle")), "ignore");
  assert.equal(judgePick(q, one("Soleus muscle")), "leave");
});

test("finding a muscle is marked by muscle, and a bone is not an answer", () => {
  const q = ask("infraspinatus", "find", "review");
  assert.equal(judgePick(q, one("Infraspinatus muscle", "right")), "correct");
  assert.equal(judgePick(q, one("Acromial part of deltoid muscle")), "wrong");
  assert.equal(judgePick(q, one("Humerus")), "leave");
});

test("a bone question is not asked where that bone is not loaded, and review opens a region that has it", () => {
  const real = recallMuscle("infraspinatus");
  const lats = { ...real, record: { ...real.record, structureIds: [one("Latissimus dorsi muscle").id] } };
  assert.ok(!availableKinds(lats, structures, "trunk", "open").includes("insertion"));
  assert.ok(availableKinds(lats, structures, "full", "open").includes("insertion"));
  assert.equal(reviewArea(lats, structures, "trunk"), "full");
  assert.equal(reviewArea(real, structures, "full"), "full");
  assert.equal(reviewArea(real, structures, "lower"), "upper");
  assert.equal(reviewArea(recallMuscle("erector-spinae"), structures, "lower"), "trunk", "the neck only holds its top");
});

test("a muscle the learner just picked is never asked for by name", () => {
  const item = recallMuscle("infraspinatus");
  assert.deepEqual(plain(availableKinds(item, structures, "upper", "open")), ["insertion", "action"]);
  assert.deepEqual(plain(availableKinds(item, structures, "upper", "review")), ["insertion", "action", "find"]);
  assert.equal(chooseKind("find", ["insertion", "action"]), "insertion");
  assert.equal(chooseKind("insertion", ["action"]), "action");
  assert.equal(chooseKind(undefined, ["insertion", "action"]), "insertion");
});

test("a bone question uncovers the bones and hides names, and the learner's layers come back with the result", () => {
  const q = ask("gluteus-medius", "insertion");
  const asking = recallView(q, base, structures);
  const shown = structures.filter((s) => s.layer === "muscle" && !asking.hiddenIds.has(s.id)).map((s) => s.id);
  assert.deepEqual(shown.sort(), [...q.item.record.structureIds].sort());
  assert.equal(asking.hideNames, true);
  assert.equal(asking.muscleOpacity, 1);
  const done = recallView({ ...q, phase: "result", correct: false }, base, structures);
  assert.equal(done.hiddenIds, base.hiddenIds);
  assert.equal(done.hideNames, false);
  assert.deepEqual([...done.searchTargetIds].sort(), [base.selectedId, one("Femur").id].sort());
  const recalling = recallView(ask("gluteus-medius", "action"), base, structures);
  assert.equal(recalling.hiddenIds, base.hiddenIds);
  assert.deepEqual([...recalling.searchTargetIds], [base.selectedId], "shown through what covers it");
  const finding = recallView(ask("infraspinatus", "find", "review"), base, structures);
  assert.equal(finding.selectedId, null);
  assert.equal(finding.hiddenIds.size, 0);
  assert.equal(recallView(null, base, structures), base);
});

test("every muscle has its record, bones the model knows, words for the answer, real notes and a real video", () => {
  const { RECALL_ITEMS } = load("src/lib/clinical/atlas-recall.ts");
  const { VIDEO_LIBRARY } = load("src/lib/video-library.ts");
  const { MUSCLE_GROUP_ATLAS } = load("src/lib/clinical/muscle-hypertrophy-atlas.ts");
  const videos = new Set(VIDEO_LIBRARY.flatMap((group) => group.videos.map((video) => video.id)));
  const parts = new Set(MUSCLE_GROUP_ATLAS.flatMap((group) => group.subdivisions.map((part) => part.id)));
  assert.equal(new Set(RECALL_ITEMS.map((item) => item.id)).size, RECALL_ITEMS.length);
  for (const item of RECALL_ITEMS) {
    const muscle = recallMuscle(item.id);
    assert.ok(muscle, `${item.id}: no record`);
    assert.ok(muscle.record.claims.some((claim) => claim.id === "action" && claim.text), item.id);
    for (const bone of item.bones) assert.ok(structures.some((s) => s.layer === "bone" && s.english === bone), `${item.id}: ${bone}`);
    assert.equal(!!item.answer, item.bones.length > 0, item.id);
    for (const part of item.subdivisionIds) assert.ok(parts.has(part), `${item.id}: ${part}`);
    if (item.videoId) assert.ok(videos.has(item.videoId), `${item.id}: ${item.videoId}`);
  }
});

test("coaching notes come from the muscle's own group, and the rotator cuff has none", () => {
  assert.equal(teachingNotes(recallMuscle("infraspinatus")), null);
  const notes = teachingNotes(recallMuscle("gluteus-medius"));
  assert.equal(notes.cues.length, 1);
  assert.match(notes.groupName, /Mông/);
  assert.ok(notes.fixes.length);
});

/** The sync route with an in-memory bucket in place of Supabase. */
function vault({ file, downloadError } = {}) {
  const store = { file, uploads: 0 };
  const code = "ma-rieng-thu-nghiem-Đ";
  const bucket = {
    download: async () => downloadError ? { data: null, error: { message: downloadError } }
      : store.file === undefined ? { data: null, error: { message: "Object not found" } } : { data: store.file, error: null },
    upload: async (_name, body) => { store.uploads++; store.file = body; return { error: null }; },
  };
  const route = createAppLoader({
    globals: { process: { env: { VIETSUB_CODE: code } }, setTimeout: (fn) => setTimeout(fn, 0) },
    mocks: { "@/lib/supabase/server": { hasSupabase: () => true, supabase: () => ({ storage: { from: () => bucket } }) } },
  })("src/app/api/atlas-recall/route.ts");
  const post = (body, given = code) => route.POST({
    headers: new Headers(given === null ? {} : { "x-vietsub-code": encodeURIComponent(given) }),
    json: async () => { if (body === undefined) throw new Error("no body"); return body; },
  });
  return { store, post };
}
const answered = (id, d) => plain(recordAnswer({}, id, "action", true, day(d)));

test("two devices end up with the same answers, and a late older one undoes nothing", async () => {
  const { store, post } = vault();
  assert.equal((await post(answered("soleus", 2))).status, 200);
  const res = await post({ ...answered("soleus", 1), ...answered("deltoid", 1) });
  assert.match(res.headers.get("cache-control"), /no-store/);
  const both = { ...answered("soleus", 2), ...answered("deltoid", 1) };
  assert.deepEqual(await res.json(), both);
  assert.deepEqual(JSON.parse(store.file), both);
  await post({});
  assert.equal(store.uploads, 2, "nothing new, nothing written");
});

test("a clock running ahead is brought back to the server's time", async () => {
  const { post } = vault();
  const ahead = { soleus: { streak: 1, at: "2099-01-01T00:00:00.000Z", next: "find" } };
  const { soleus } = await (await post(ahead)).json();
  assert.ok(Date.parse(soleus.at) <= Date.now());
});

test("a wrong code, damaged answers or a damaged store never change what is kept", async () => {
  const kept = JSON.stringify(answered("soleus", 2));
  const { store, post } = vault({ file: kept });
  for (const wrong of ["", "sai-ma-roi-nhe", null]) assert.equal((await post(answered("deltoid", 3), wrong)).status, 401);
  for (const bad of [undefined, [], { soleus: { streak: "1" } }]) assert.equal((await post(bad)).status, 400);
  assert.equal(store.file, kept);
  for (const options of [{ file: "{hỏng" }, { file: "[]" }, { file: kept, downloadError: "timeout" }]) {
    const broken = vault(options);
    assert.equal((await broken.post(answered("deltoid", 3))).status, 502);
    assert.equal(broken.store.uploads, 0);
  }
});

const medius = one("Gluteus medius muscle").id;
const femur = one("Femur").id;
const saved = (storage) => JSON.parse(storage["atlas-recall"] ?? "{}");
const settle = () => new Promise((resolve) => setImmediate(resolve));
/** Answered `ago` days before now. */
const past = (id, ago, next = "action") => ({ [id]: { streak: 1, at: new Date(Date.now() - ago * 864e5).toISOString(), next } });

test("the first tap on a muscle asks, the bone answers, and a double tap keeps the result up", () => {
  const { hook, storage, clock } = recallHook();
  assert.equal(hook().pick(medius, true), "open");
  assert.equal(hook().question.kind, "insertion");
  assert.equal(hook().pick(femur, true), "handled");
  const result = hook().question;
  assert.equal(result.phase, "result");
  assert.equal(result.correct, true);
  assert.equal(saved(storage)["gluteus-medius"].streak, 1);
  assert.equal(hook().needsCode, true);
  assert.equal(hook().pick(femur, true), "handled");
  assert.equal(hook().question, result);
  clock.now += 1000;
  assert.equal(hook().pick(medius, true), "open");
  assert.equal(hook().question, null, "not asked twice on one day");
  clock.now += 864e5;
  hook().pick(medius, true);
  assert.equal(hook().question.kind, "action", "a different question the next day");
});

test("recalling what it does: see the answer, then mark yourself", () => {
  const { hook, storage } = recallHook({ storage: { "atlas-recall": JSON.stringify(past("gluteus-medius", 5)) } });
  hook().pick(medius, true);
  hook().grade(true);
  assert.equal(hook().question.phase, "ask", "no mark before the answer is shown");
  hook().reveal();
  hook().grade(false);
  assert.equal(hook().question.correct, false);
  assert.equal(saved(storage)["gluteus-medius"].streak, 0);
});

test("nothing is asked on a lookup, after a skip, or when switched off", () => {
  const { hook, storage } = recallHook();
  hook().pick(medius, false);
  assert.equal(hook().question, null);
  hook().pick(medius, true);
  hook().skip();
  assert.equal(hook().question, null);
  hook().pick(medius, true);
  assert.equal(hook().question, null);
  assert.equal(storage["atlas-recall"], undefined);
  const off = recallHook({ storage: { "atlas-recall": JSON.stringify(past("infraspinatus", 5)) } });
  assert.equal(off.hook().due.length, 1);
  off.hook().setEnabled(false);
  off.hook().pick(medius, true);
  assert.equal(off.hook().question, null);
  assert.equal(off.hook().due.length, 0);
});

test("moving on to another muscle drops the question unrecorded", () => {
  const { hook, storage } = recallHook();
  hook().pick(medius, true);
  assert.equal(hook().pick(one("Soleus muscle").id, true), "open");
  assert.notEqual(hook().question?.item.id, "gluteus-medius");
  assert.equal(storage["atlas-recall"], undefined);
});

test("blocked or damaged browser storage never gets in the way", () => {
  const blocked = recallHook({ storage: "blocked" });
  assert.equal(blocked.hook().pick(medius, true), "open");
  assert.equal(blocked.hook().pick(femur, true), "handled");
  blocked.clock.now += 1000;
  blocked.hook().pick(medius, true);
  assert.equal(blocked.hook().question, null, "remembered until the page is reloaded");
  const damaged = recallHook({ storage: { "atlas-recall": "{hỏng" } });
  assert.equal(damaged.hook().pick(medius, true), "open");
  assert.equal(damaged.hook().question.kind, "insertion");
});

test("a review takes the three longest overdue, one after another", () => {
  const all = { ...past("gluteus-medius", 9), ...past("infraspinatus", 8, "find"), ...past("supraspinatus", 7), ...past("teres-minor", 6) };
  const { hook, shown, clock } = recallHook({ storage: { "atlas-recall": JSON.stringify(all) } });
  assert.deepEqual(plain(hook().due.map((item) => item.id)), ["gluteus-medius", "infraspinatus", "supraspinatus"]);
  hook().startReview();
  assert.equal(hook().question.mode, "review");
  assert.equal(hook().due.length, 0);
  assert.deepEqual(shown.at(-1), [recallMuscle("gluteus-medius").record.structureIds[0], "full"]);
  hook().next();
  assert.equal(hook().question.kind, "find");
  assert.deepEqual(shown.at(-1), [null, "full"]);
  const right = one("Infraspinatus muscle", "right").id;
  assert.equal(hook().pick(right, true), "handled");
  assert.deepEqual(shown.at(-1), [right, "full"]);
  clock.now += 1000;
  hook().next();
  assert.equal(hook().hasNext, false);
  hook().skip();
  assert.equal(hook().question.correct, null);
  hook().stop();
  assert.equal(hook().question, null);
  assert.equal(hook().due.length, 0, "put off until the page is reloaded");
});

test("sync sends the code encoded, merges with newer local answers, and survives failure", async () => {
  const code = "ma-rieng-thu-nghiem-Đ";
  const calls = [];
  let release;
  const reply = new Promise((resolve) => { release = resolve; });
  const { hook, storage } = recallHook({
    storage: { "vietsub-code": code },
    fetchRecall: async (url, init) => { calls.push({ url, ...init }); await reply; return Response.json(past("infraspinatus", 5)); },
  });
  hook();
  assert.equal(calls[0].url, "/api/atlas-recall");
  assert.equal(calls[0].headers["x-vietsub-code"], encodeURIComponent(code));
  hook().pick(medius, true);
  hook().pick(femur, true);
  release();
  await settle();
  await settle();
  assert.deepEqual(Object.keys(saved(storage)).sort(), ["gluteus-medius", "infraspinatus"]);
  for (const fetchRecall of [async () => { throw new Error("offline"); }, async () => new Response("{}", { status: 401 })]) {
    const failed = recallHook({ storage: { "vietsub-code": code }, fetchRecall });
    failed.hook().pick(medius, true);
    failed.hook().pick(femur, true);
    await settle();
    assert.equal(saved(failed.storage)["gluteus-medius"].streak, 1);
    assert.equal(failed.storage["vietsub-code"], code);
  }
});

const canvas = (tree) => tree.find((node) => node.type === "Atlas3DCanvas").props;
const has = (tree, type) => tree.some((node) => node.type === type);
const texts = (tree) => tree.flatMap((node) => [node.props.children].flat()).filter((child) => typeof child === "string").join(" ");
/** Panels are passed as props, not children. */
const panel = (tree) => nodes(tree.find((node) => node.type === "AtlasLearningInspector").props.knowledge);

test("tapping a muscle in Atlas asks before the panel tells", async () => {
  const { render } = await atlasExplorer();
  canvas(render()).onSelect(medius);
  let tree = render();
  assert.equal(canvas(tree).selectedId, medius);
  assert.equal(canvas(tree).hideNames, true);
  assert.ok(canvas(tree).hiddenIds.size > 100);
  assert.ok(!has(panel(tree), "MuscleStudyCard"));
  assert.match(texts(panel(tree)), /Trả lời câu hỏi trên mô hình/);
  canvas(tree).onClear(false);
  assert.equal(canvas(render()).hideNames, true, "a tap beside the bone changes nothing");
  canvas(render()).onSelect(femur);
  tree = render();
  assert.equal(canvas(tree).selectedId, medius);
  assert.equal(canvas(tree).hiddenIds.size, 0);
  assert.ok(canvas(tree).searchTargetIds.has(femur));
  assert.equal(canvas(tree).pickBeyondTargets, true);
  assert.ok(has(panel(tree), "RecallResult") && has(panel(tree), "MuscleStudyCard"));
});

test("moving on in any way ends the question and gives the whole model back", async () => {
  const ways = {
    search: (tree) => tree.find((node) => node.props.id === "atlas-structure-search").props.onChange({ target: { value: "deltoid" } }),
    area: (tree) => tree.find((node) => node.props.id === "atlas-learning-area").props.onChange({ target: { value: "upper" } }),
    step: (tree) => tree.find((node) => node.type === "button" && /tab-button/.test(node.props.className ?? "")).props.onClick(),
    escape: (tree) => canvas(tree).onClear(true),
  };
  for (const [name, leave] of Object.entries(ways)) {
    const { render, storage } = await atlasExplorer();
    canvas(render()).onSelect(medius);
    assert.equal(canvas(render()).hideNames, true, name);
    leave(render());
    const after = canvas(render());
    assert.equal(after.hideNames, false, name);
    assert.equal(after.hiddenIds.size, 0, name);
    assert.equal(storage["atlas-recall"], undefined, name);
  }
});

test("a link to a muscle or a search suggestion opens it without asking", async () => {
  const linked = await atlasExplorer({ structure: medius });
  assert.equal(canvas(linked.render()).selectedId, medius);
  canvas(linked.render()).onSelect(medius);
  assert.equal(canvas(linked.render()).hideNames, false, "its details are already on screen");
  const { render } = await atlasExplorer();
  render().find((node) => node.props.id === "atlas-structure-search").props.onChange({ target: { value: "Oblique" } });
  nodes(render().find((node) => node.props["aria-label"] === "Gợi ý tìm kiếm cấu trúc"))
    .find((node) => node.type === "button" && node.props["aria-pressed"] === false).props.onClick();
  assert.ok(canvas(render()).selectedId);
  assert.equal(canvas(render()).hideNames, false);
});

test("reviewing where a muscle is opens the right region with nothing selected, and a right tap selects it", async () => {
  const { render, location } = await atlasExplorer({ storage: { "atlas-recall": JSON.stringify(past("infraspinatus", 3, "find")) } });
  render().find((node) => node.type === "RecallDueBar").props.recall.startReview();
  let tree = render();
  assert.equal(location.searchParams.get("area"), "upper");
  assert.equal(canvas(tree).selectedId, null);
  assert.equal(canvas(tree).hideNames, true);
  const id = one("Infraspinatus muscle").id;
  canvas(tree).onSelect(id);
  tree = render();
  assert.equal(canvas(tree).selectedId, id);
  assert.equal(canvas(tree).hideNames, false);
  assert.ok(has(panel(tree), "RecallResult"));
});
