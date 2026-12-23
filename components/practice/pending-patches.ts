import type { AnswerPatch } from "@/types/practice";

// Unsaved answer changes, one entry per question (audit item 5). A change is
// never merged into another question's entry, and when a save fails the
// failed change goes back *under* anything typed since, so newer text wins.

export type PendingPatches = Readonly<Record<string, AnswerPatch>>;

/** Adds a newer change for `key` on top of what is already waiting for it. */
export function addPatch(pending: PendingPatches, key: string, patch: AnswerPatch): PendingPatches {
  return { ...pending, [key]: { ...pending[key], ...patch } };
}

/** Puts a change whose save failed back in the queue; anything newer for the same question wins. */
export function restoreFailed(pending: PendingPatches, key: string, failed: AnswerPatch): PendingPatches {
  return { ...pending, [key]: { ...failed, ...pending[key] } };
}

/** Removes and returns what is waiting for `key`. */
export function takePatch(pending: PendingPatches, key: string): { patch: AnswerPatch | undefined; rest: PendingPatches } {
  if (!(key in pending)) return { patch: undefined, rest: pending };
  const rest = { ...pending };
  const patch = rest[key];
  delete rest[key];
  return { patch, rest };
}

export function hasPending(pending: PendingPatches): boolean {
  return Object.keys(pending).length > 0;
}
