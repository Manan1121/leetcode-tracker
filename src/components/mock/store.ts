import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { MockState } from "./session";

const listeners = new Set<() => void>();
/** Used when the browser refuses sessionStorage. */
const fallback = new Map<string, string>();

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return fallback.get(key) ?? null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    if (value === null) fallback.delete(key);
    else fallback.set(key, value);
  }
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

function parse(raw: string | null): MockState | null {
  if (!raw) return null;
  try {
    const state = JSON.parse(raw) as MockState;
    return Array.isArray(state?.problems) && typeof state.endsAt === "number" ? state : null;
  } catch {
    return null;
  }
}

/** The running interview, kept in sessionStorage. `undefined` until the browser has read it. */
export function useMockState(key: string) {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => undefined);
  const state = useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
  /** Updates from the latest stored value, so it is safe to call after an await. */
  const update = useCallback(
    (change: (current: MockState | null) => MockState | null) => {
      const next = change(parse(read(key)));
      write(key, next && JSON.stringify(next));
    },
    [key]
  );
  return [state, update] as const;
}
