import { useSyncExternalStore } from "react";

// A clock for "5 minutes ago" texts: the current time in ms, updated every 30 seconds
// (null during server rendering and hydration).
let now = 0;
const listeners = new Set();
let timer = null;

function tick() {
  now = Date.now();
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(tick, 30000);
    // Start from the real time, not the time of the last subscription.
    queueMicrotask(tick);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  return now || null;
}

export default function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
