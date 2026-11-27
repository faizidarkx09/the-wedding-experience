import { useSyncExternalStore } from "react";

/**
 * Reactive `matchMedia` hook — SSR-safe by construction.
 *
 * Uses `useSyncExternalStore`, so the server render and the first
 * client render agree (both use `defaultValue`), and React re-renders
 * the moment the query result changes. No `window` access happens
 * during render: `getServerSnapshot` runs on the server and
 * `getSnapshot`/`subscribe` only run in the browser.
 *
 * @param query — any valid media query, e.g. `"(min-width: 1024px)"`.
 * @param defaultValue — value used for the server render and before
 *   the first client measurement (defaults to `false`).
 */

function getMatches(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(query).matches;
}

function subscribe(query: string, onStoreChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia(query);
  // `addEventListener("change")` is standard; Safari < 14 only has
  // the legacy `addListener` API, so fall back to it.
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", onStoreChange);
    return () => mq.removeEventListener("change", onStoreChange);
  }
  mq.addListener(onStoreChange);
  return () => mq.removeListener(onStoreChange);
}

export function useMediaQuery(query: string, defaultValue = false): boolean {
  return useSyncExternalStore(
    (onStoreChange) => subscribe(query, onStoreChange),
    () => getMatches(query),
    () => defaultValue,
  );
}
