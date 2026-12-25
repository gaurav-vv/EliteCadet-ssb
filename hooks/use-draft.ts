"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

// Drafts of answers in progress, kept on the device so a reload, a dropped
// Android tab or a stray tap does not lose a timed test (audit item 4).
//
// - "local" (localStorage) is used when the key carries the signed-in user's
//   id, so a shared phone never shows one student's draft to another.
// - "session" (sessionStorage, this tab only) is the fallback when the page
//   cannot pass the user id: it still survives a reload and a restored tab.
//
// Everything here fails quietly: private mode, a full disk or a blocked
// storage API just means no draft, never a broken test.

export type DraftStorage = "local" | "session";

const PREFIX = "ec-draft:v1";

export function draftKey(...parts: (string | number | null | undefined)[]): string {
  return [PREFIX, ...parts.map((p) => (p === null || p === undefined || p === "" ? "-" : String(p)))].join(":");
}

/** Seconds still on a clock that started at `startedAt` (ms) and runs for `totalSeconds`, at time `now` (ms). Never negative. */
export function secondsLeftFrom(startedAt: number, totalSeconds: number, now: number): number {
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));
  return Math.max(0, totalSeconds - elapsed);
}

export interface PhaseClock {
  /** Index of the phase running at `now`, or `durations.length` when every phase has ended. */
  index: number;
  /** When that phase started (ms). */
  startedAt: number;
  secondsLeft: number;
  finished: boolean;
}

/**
 * Walks a fixed sequence of timed phases (seconds each) forward to `now`,
 * starting from phase `index` which began at `startedAt`. Time keeps running
 * while the student is away, so a reload never buys extra time.
 */
export function advancePhases(durations: number[], index: number, startedAt: number, now: number): PhaseClock {
  let i = Math.max(0, index);
  let start = startedAt;
  while (i < durations.length) {
    const left = secondsLeftFrom(start, durations[i], now);
    if (left > 0) return { index: i, startedAt: start, secondsLeft: left, finished: false };
    start += durations[i] * 1000;
    i += 1;
  }
  return { index: durations.length, startedAt: start, secondsLeft: 0, finished: true };
}

function storageFor(kind: DraftStorage): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
function notify() {
  for (const listener of listeners) listener();
}

function readRaw(key: string, kind: DraftStorage): string | null {
  try {
    return storageFor(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function readDraft<T>(key: string, kind: DraftStorage): T | null {
  const raw = readRaw(key, kind);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, value: T, kind: DraftStorage): void {
  try {
    storageFor(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the test still works, it just can't be resumed.
  }
}

export function clearDraft(key: string, kind: DraftStorage): void {
  try {
    storageFor(kind)?.removeItem(key);
  } catch {
    // ignore
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The draft saved under `key`, read after hydration (the server never sees
 * device storage). `ready` is false during the server render and the first
 * client render. Updates when the draft is cleared.
 */
export function useStoredDraft<T>(key: string | null, kind: DraftStorage, isValid?: (value: unknown) => value is T): { ready: boolean; draft: T | null } {
  const raw = useSyncExternalStore(
    subscribe,
    () => (key ? readRaw(key, kind) : null),
    () => undefined,
  );
  // The first validator is kept: callers usually pass an inline function.
  const [check] = useState(() => isValid);
  return useMemo(() => {
    if (raw === undefined) return { ready: false, draft: null };
    if (!raw) return { ready: true, draft: null };
    try {
      const parsed: unknown = JSON.parse(raw);
      return { ready: true, draft: check && !check(parsed) ? null : (parsed as T) };
    } catch {
      return { ready: true, draft: null };
    }
  }, [raw, check]);
}

/**
 * Saves a draft a short moment after each change, and straight away when the
 * tab is hidden (Android may drop it from there) or the page is left.
 */
export function useDraftWriter<T>(key: string | null, kind: DraftStorage, delayMs = 400) {
  const pending = useRef<{ key: string; value: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const p = pending.current;
    pending.current = null;
    if (p) writeDraft(p.key, p.value, kind);
  }, [kind]);

  const save = useCallback(
    (value: T) => {
      if (!key) return;
      pending.current = { key, value };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, delayMs);
    },
    [key, delayMs, flush],
  );

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    if (key) clearDraft(key, kind);
  }, [key, kind]);

  useEffect(() => {
    function onHide() {
      if (document.visibilityState === "hidden") flush();
    }
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return useMemo(() => ({ save, flush, clear }), [save, flush, clear]);
}

/** The current time (ms). A named helper so event handlers built inside render-time view code read as handlers. */
export function nowMs(): number {
  return Date.now();
}

export function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
