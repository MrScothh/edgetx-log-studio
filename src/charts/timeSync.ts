/** Time range (zoom) and cursor shared by every chart and the map of one log. */
import { useSyncExternalStore } from 'react';

type Range = [number, number] | null;

function keyed<T>(initial: T) {
  const vals = new Map<string, T>();
  const subs = new Map<string, Set<() => void>>();
  const src = new Map<string, 'chart' | 'ext'>();
  return {
    get: (k: string) => (vals.has(k) ? vals.get(k)! : initial),
    set(k: string, v: T, from: 'chart' | 'ext' = 'chart') { vals.set(k, v); src.set(k, from); subs.get(k)?.forEach((f) => f()); },
    source: (k: string) => src.get(k) ?? 'chart',
    subscribe(k: string, f: () => void) {
      if (!subs.has(k)) subs.set(k, new Set());
      subs.get(k)!.add(f);
      return () => { subs.get(k)?.delete(f); };
    },
  };
}

export const timeSync = keyed<Range>(null);
export const cursorSync = keyed<number | null>(null);

export function useTimeRange(k: string): Range {
  return useSyncExternalStore((f) => timeSync.subscribe(k, f), () => timeSync.get(k));
}
export function useCursorT(k: string): number | null {
  return useSyncExternalStore((f) => cursorSync.subscribe(k, f), () => cursorSync.get(k));
}
