import { nextReviewAt } from "./schedule";

/** What a learner last answered about each Atlas muscle, and when it comes back. */
export const RECALL_KINDS = ["insertion", "action", "find"] as const;
export type RecallKind = (typeof RECALL_KINDS)[number];
/** streak: correct answers in a row, this one included. next: the kind of question to try first next time. */
export type RecallEntry = { streak: number; at: string; next: RecallKind };
export type RecallProgress = Readonly<Record<string, RecallEntry>>;

const MAX_ENTRIES = 100;

export function recordAnswer(all: RecallProgress, id: string, kind: RecallKind, correct: boolean, now: Date): RecallProgress {
  const next = RECALL_KINDS[(RECALL_KINDS.indexOf(kind) + 1) % RECALL_KINDS.length];
  return { ...all, [id]: { streak: correct ? (all[id]?.streak ?? 0) + 1 : 0, at: now.toISOString(), next } };
}

/** Local midnight of the day it comes back: answered tonight, it can be reviewed tomorrow morning. */
export function dueDate(entry: RecallEntry): Date {
  const due = new Date(nextReviewAt(entry.at, entry.streak - 1, entry.streak > 0));
  due.setHours(0, 0, 0, 0);
  return due;
}

export const isDue = (entry: RecallEntry, now: Date) => dueDate(entry) <= now;

/** Longest overdue first. */
export function dueIds(all: RecallProgress, now: Date): string[] {
  return Object.keys(all)
    .filter((id) => isDue(all[id], now))
    .sort((a, b) => +dueDate(all[a]) - +dueDate(all[b]) || a.localeCompare(b));
}

/** Per muscle, the later answer wins, so neither device can undo the other's. */
export function mergeProgress(a: RecallProgress, b: RecallProgress): RecallProgress {
  const merged: Record<string, RecallEntry> = { ...a };
  for (const [id, entry] of Object.entries(b)) if (!merged[id] || entry.at > merged[id].at) merged[id] = entry;
  return merged;
}

/**
 * The server's reply already holds what was sent, with times ahead of its clock corrected: taking those over keeps an
 * old answer from looking new on every sync. Only what was answered while waiting is still ours to merge.
 */
export function adoptReply(local: RecallProgress, sent: RecallProgress, reply: RecallProgress): RecallProgress {
  const since = Object.fromEntries(Object.entries(local).filter(([id, entry]) => entry.at !== sent[id]?.at));
  return mergeProgress({ ...local, ...reply }, since);
}

/** Null when anything in it is not a progress entry. */
export function parseProgress(value: unknown): RecallProgress | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entries = Object.entries(value as Record<string, Partial<RecallEntry> | null>);
  if (entries.length > MAX_ENTRIES) return null;
  const clean: [string, RecallEntry][] = [];
  for (const [id, entry] of entries) {
    const { streak, at, next } = entry ?? {};
    if (!/^[a-z-]{1,40}$/.test(id)) return null;
    if (typeof streak !== "number" || !Number.isInteger(streak) || streak < 0 || streak > 1000) return null;
    if (typeof at !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at) || Number.isNaN(Date.parse(at))) return null;
    if (!RECALL_KINDS.includes(next as RecallKind)) return null;
    clean.push([id, { streak, at, next: next as RecallKind }]);
  }
  return Object.fromEntries(clean);
}
