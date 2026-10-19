import { useMemo, useSyncExternalStore } from 'react';

import { getDb } from '@/db/database';

/**
 * A counter bumped after every write to books or reading data. Screens read
 * the database synchronously during render and use this to know when to
 * re-read.
 */
let version = 0;
const listeners = new Set<() => void>();

export function bumpData() {
  version++;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDataVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/**
 * Runs a synchronous database read, again after any data write or when the
 * values `read` closes over change. Passing the data version into `read`
 * keeps the React Compiler from caching a read past a write.
 */
export function useQuery<T>(read: (dataVersion: number) => T): T {
  const v = useDataVersion();
  return useMemo(() => read(v), [read, v]);
}

export function getState<T>(key: string, fallback: T): T {
  const row = getDb().getFirstSync<{ value: string }>('SELECT value FROM app_state WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}

export function setState(key: string, value: unknown) {
  getDb().runSync(
    'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    JSON.stringify(value),
  );
}
