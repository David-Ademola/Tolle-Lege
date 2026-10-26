import { useSyncExternalStore } from 'react';

import { getState, setState } from '@/state/data';

export type LastRead = { bookId: string; para: number };

/**
 * The last place read: the first paragraph on screen in the reader. Kept
 * apart from the main data version so saving it while scrolling does not
 * make every screen re-read the database.
 */
let last: LastRead | null | undefined;
const listeners = new Set<() => void>();

export function getLastRead(): LastRead | null {
  if (last === undefined) last = getState<LastRead | null>('lastRead', null);
  return last;
}

/** Where the reader was last left in a given book. */
export function lastReadIn(bookId: string): number | null {
  return getState<number | null>(`lastRead:${bookId}`, null);
}

export function saveLastRead(bookId: string, para: number) {
  last = { bookId, para };
  setState('lastRead', last);
  setState(`lastRead:${bookId}`, para);
  listeners.forEach((l) => l());
}

/** Re-reads the last place after progress is reset or a backup restored. */
export function reloadLastRead() {
  last = undefined;
  listeners.forEach((l) => l());
}

export function useLastRead(): LastRead | null {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getLastRead);
}
