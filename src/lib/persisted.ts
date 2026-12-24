import { useSyncExternalStore } from "react";

/** A small store kept in localStorage. Works, without memory, when storage is blocked. */
export function createPersisted<T>(key: string, initial: T, parse: (raw: string | null) => T) {
  let value: T | undefined;
  const listeners = new Set<() => void>();
  const get = () => {
    if (value === undefined) {
      try {
        value = parse(localStorage.getItem(key));
      } catch {
        value = initial;
      }
    }
    return value;
  };
  const set = (next: T) => {
    value = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => initial) };
}
