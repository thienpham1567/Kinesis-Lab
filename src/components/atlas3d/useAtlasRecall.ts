"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AtlasArea, AtlasStructure } from "@/lib/clinical/atlas-3d";
import {
  availableKinds,
  chooseKind,
  judgePick,
  partIn,
  recallMuscle,
  recallMuscleFor,
  reviewArea,
  type RecallMode,
  type RecallMuscle,
  type RecallQuestion,
} from "@/lib/clinical/atlas-recall";
import { adoptReply, DEVICE_TIME, dueDate, dueIds, isDue, parseProgress, recordAnswer, type RecallProgress } from "@/lib/learning/recall";
import { CODE_KEY, codeHeader } from "@/lib/owner-code-client";

const PROGRESS_KEY = "atlas-recall";
const ASK_KEY = "atlas-recall-ask";
const REVIEW_SIZE = 3;
/** The second half of a double tap must not answer, mark or close what the first half brought up. */
const SETTLE_MS = 600;

/** Lasts until the page is reloaded: skipped muscles, a put-off review, and whatever storage would not take. */
const memory: Record<string, string | undefined> = {};
const SKIPPED = "skipped";
const POSTPONED = "postponed";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};
function read(key: string): string {
  try {
    return memory[key] ?? localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    delete memory[key];
  } catch {
    // storage blocked or full: it still counts until the page is reloaded
    memory[key] = value;
  }
  listeners.forEach((listener) => listener());
}
function remember(key: string, value: string) {
  memory[key] = value;
  listeners.forEach((listener) => listener());
}
function parse(raw: string): RecallProgress {
  try {
    return parseProgress(JSON.parse(raw)) ?? {};
  } catch {
    return {};
  }
}
const skippedIds = () => (memory[SKIPPED] ?? "").split(" ");

/** Best effort: without a code, a connection or a working store, the answers simply stay on this device. */
async function sync() {
  const code = read(CODE_KEY);
  if (!code) return;
  const sent = parse(read(PROGRESS_KEY));
  try {
    const res = await fetch("/api/atlas-recall", {
      method: "POST",
      headers: { ...codeHeader(code), "Content-Type": "application/json", [DEVICE_TIME]: new Date().toISOString() },
      body: JSON.stringify(sent),
      keepalive: true,
    });
    const theirs = res.ok ? parseProgress(await res.json()) : null;
    // Merged with what is here now, not with what was sent: another answer may have come in meanwhile.
    if (theirs) write(PROGRESS_KEY, JSON.stringify(adoptReply(parse(read(PROGRESS_KEY)), sent, theirs)));
  } catch {
    // the next visit or answer tries again
  }
}

export function useAtlasRecall({
  structures,
  area,
  onShow,
}: {
  structures: readonly AtlasStructure[];
  area: AtlasArea;
  /** Opens a muscle under review; null when the question is where it is. */
  onShow: (structureId: string | null, area: AtlasArea) => void;
}) {
  const raw = useSyncExternalStore(subscribe, () => read(PROGRESS_KEY), () => "");
  const enabled = useSyncExternalStore(subscribe, () => read(ASK_KEY) !== "off", () => true);
  const hasCode = useSyncExternalStore(subscribe, () => read(CODE_KEY) !== "", () => true);
  const skipped = useSyncExternalStore(subscribe, () => memory[SKIPPED] ?? "", () => "");
  const postponed = useSyncExternalStore(subscribe, () => memory[POSTPONED] === "yes", () => false);
  const today = useSyncExternalStore(subscribe, () => new Date().toDateString(), () => "");
  const progress = useMemo(() => parse(raw), [raw]);
  const [question, setQuestion] = useState<RecallQuestion | null>(null);
  const [queue, setQueue] = useState<readonly string[]>([]);
  // Not the time of day: that can be set back while the page is open.
  const changedAt = useRef(-Infinity);
  const settled = () => performance.now() - changedAt.current >= SETTLE_MS;

  useEffect(() => {
    void sync();
    // A tab left open: another device may have answered since, and the day may have changed.
    const comeBack = () => {
      if (document.visibilityState !== "visible") return;
      listeners.forEach((listener) => listener());
      void sync();
    };
    document.addEventListener("visibilitychange", comeBack);
    return () => document.removeEventListener("visibilitychange", comeBack);
  }, []);

  const due = useMemo(() => {
    if (!enabled || postponed || !today) return [];
    const left = skipped.split(" ");
    return dueIds(progress, new Date(today))
      .filter((id) => !left.includes(id))
      .map(recallMuscle)
      .filter((item): item is RecallMuscle => item !== null)
      .slice(0, REVIEW_SIZE);
  }, [enabled, postponed, today, skipped, progress]);

  function begin(item: RecallMuscle, mode: RecallMode, where: AtlasArea) {
    changedAt.current = performance.now();
    const kind = chooseKind(progress[item.id]?.next, availableKinds(item, structures, where, mode));
    setQuestion({ item, kind, mode, phase: "ask", correct: null, pickedId: null });
    return kind;
  }
  function review(id: string | undefined, rest: readonly string[]) {
    const item = id ? recallMuscle(id) : null;
    if (!item) return cancel();
    const where = reviewArea(item, structures, area);
    const kind = begin(item, "review", where);
    setQueue(rest);
    onShow(kind === "find" ? null : partIn(item, structures, where), where);
  }
  function answer(asked: RecallQuestion, correct: boolean, pickedId: string | null) {
    changedAt.current = performance.now();
    write(PROGRESS_KEY, JSON.stringify(recordAnswer(parse(read(PROGRESS_KEY)), asked.item.id, asked.kind, correct, new Date())));
    void sync();
    setQuestion({ ...asked, phase: "result", correct, pickedId });
    if (asked.kind === "find") onShow(correct && pickedId ? pickedId : partIn(asked.item, structures, area), area);
  }
  function cancel() {
    setQuestion(null);
    setQueue([]);
  }
  function postpone() {
    remember(POSTPONED, "yes");
    cancel();
  }

  return {
    question,
    due: question?.mode === "review" ? [] : due,
    hasNext: queue.length > 0,
    nextDue: question?.phase === "result" && question.correct !== null && progress[question.item.id]
      ? dueDate(progress[question.item.id])
      : null,
    enabled,
    /** Said once, after the very first answer. */
    needsCode: !hasCode && Object.keys(progress).length === 1,
    setEnabled(on: boolean) {
      write(ASK_KEY, on ? "" : "off");
      if (!on) cancel();
    },
    settled,
    /** For the buttons on the model: another one, or the model itself, may take the place of the one just pressed. */
    press(act: () => void) {
      if (!settled()) return;
      changedAt.current = performance.now();
      act();
    },
    /** Every choice of a structure comes here first. "handled": it was an answer, so nothing else should happen. */
    pick(structureId: string, asks: boolean): "handled" | "open" {
      if (!settled()) return "handled";
      const structure = structures.find((entry) => entry.id === structureId);
      if (!structure) return "open";
      if (question && question.phase !== "result") {
        const verdict = judgePick(question, structure);
        if (verdict === "ignore") return "handled";
        if (verdict !== "leave") {
          answer(question, verdict === "correct", structureId);
          return "handled";
        }
      }
      if (question) cancel();
      const item = recallMuscleFor(structureId);
      const known = item && progress[item.id];
      if (asks && enabled && item && !skippedIds().includes(item.id) && (!known || isDue(known, new Date())))
        begin(item, "open", area);
      return "open";
    },
    reveal() {
      if (question?.kind === "action") setQuestion({ ...question, phase: "answer" });
    },
    grade(correct: boolean) {
      if (question?.phase === "answer") answer(question, correct, null);
    },
    /** Straight to the information. Nothing is recorded, and the muscle is not asked about again on this visit. */
    skip() {
      if (!question || question.phase === "result") return;
      remember(SKIPPED, `${memory[SKIPPED] ?? ""} ${question.item.id}`.trim());
      if (question.kind === "find") onShow(partIn(question.item, structures, area), area);
      setQuestion(question.mode === "review" ? { ...question, phase: "result", correct: null } : null);
    },
    cancel,
    startReview: () => review(due[0]?.id, due.slice(1).map((item) => item.id)),
    next: () => review(queue[0], queue.slice(1)),
    stop: postpone,
    postpone,
  };
}
export type AtlasRecall = ReturnType<typeof useAtlasRecall>;
