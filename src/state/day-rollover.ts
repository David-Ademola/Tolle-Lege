import { useEffect } from 'react';
import { AppState } from 'react-native';

import { dayKey } from '@/lib/dates';
import { applyScheduleOnce } from '@/reading/schedule';
import { bumpData } from '@/state/data';

/**
 * Re-reads data when the calendar day changes, at midnight or on returning
 * to the app, so "done today" and the streak never show yesterday's state,
 * and opens the new day's scheduled book.
 */
export function useDayRollover() {
  useEffect(() => {
    let day = dayKey();
    let timer: ReturnType<typeof setTimeout>;

    const check = () => {
      const now = dayKey();
      if (now !== day) {
        day = now;
        applyScheduleOnce(now);
        bumpData();
      }
    };
    const scheduleMidnight = () => {
      const next = new Date();
      next.setHours(24, 0, 1, 0);
      timer = setTimeout(() => {
        check();
        scheduleMidnight();
      }, next.getTime() - Date.now());
    };

    scheduleMidnight();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []);
}
