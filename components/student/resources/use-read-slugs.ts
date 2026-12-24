"use client";

import { useSyncExternalStore } from "react";
import { READ_RESOURCES_KEY, readCompletedSlugs } from "@/lib/student/resource-completion";

// The guides this browser has marked as read (lib/student/resource-completion.ts,
// per-browser until account-scoped progress exists). Read through
// useSyncExternalStore so the server's "nothing read yet" render reconciles
// cleanly with a browser that already has entries, and every badge, count and
// "Next unread guide" button on the page updates together when the student
// marks a guide as read.

const CHANGE_EVENT = "ssb-resources-read-change";
const EMPTY: string[] = [];
let cachedRaw: string | null | undefined;
let cached: string[] = EMPTY;

function snapshot(): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(READ_RESOURCES_KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  cached = readCompletedSlugs();
  return cached;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function useReadSlugs(): string[] {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

/** Tell every reader on this page that the read list changed (the storage event only fires in other tabs). */
export function announceReadChange() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
