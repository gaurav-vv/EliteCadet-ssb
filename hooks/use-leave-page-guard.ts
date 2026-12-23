"use client";

import { useEffect, useRef } from "react";

export const LEAVE_PAGE_MESSAGE = "Leave this page? Your answers are saved on this device, but the timer keeps running.";
export const UNSENT_MESSAGE = "Leave this page? Your answers haven't been sent yet. They're kept on this device, so you can send them when you come back.";

// True when a click on this anchor would take the student to another page
// inside the app (the bottom tab bar, the top menu, a back link). New tabs,
// downloads, modified clicks and same-page hash links are left alone.
export function isInAppNavigation(anchor: HTMLAnchorElement, event: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">, location: Pick<Location, "origin" | "pathname" | "search">): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  const href = anchor.getAttribute("href");
  if (!href || href.startsWith("#")) return false;
  let url: URL;
  try {
    url = new URL(href, `${location.origin}${location.pathname}${location.search}`);
  } catch {
    return false;
  }
  if (url.origin !== location.origin) return false;
  return !(url.pathname === location.pathname && url.search === location.search);
}

// One shared "are you sure you want to leave?" guard for timed tests and
// unsaved answers (audit item 4). It covers a reload or closed tab
// (beforeunload) and a tap on any in-app link, including the shared bottom tab
// bar, without changing those components: a capture-phase listener asks first
// and cancels the click if the student chooses to stay.
export function useLeavePageGuard(active: boolean, message: string = LEAVE_PAGE_MESSAGE) {
  const messageRef = useRef(message);
  useEffect(() => {
    messageRef.current = message;
  });

  useEffect(() => {
    if (!active) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      // Older browsers need returnValue set to show the prompt.
      event.returnValue = "";
    }
    function handleClick(event: MouseEvent) {
      if (event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement)) return;
      if (!isInAppNavigation(target, event, window.location)) return;
      if (window.confirm(messageRef.current)) return;
      event.preventDefault();
      event.stopPropagation();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleClick, true);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleClick, true);
    };
  }, [active]);
}
