// Software and data checks for the Atlas recall questions. They do not establish medical accuracy.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createAppLoader } from "./lib/load-app-module.mjs";

const plain = (value) => JSON.parse(JSON.stringify(value));
const load = createAppLoader({ globals: { URLSearchParams } });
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
