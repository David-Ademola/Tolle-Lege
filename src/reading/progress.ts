import { getBook, paragraphsForWords, setPosition, type Book } from '@/books/books';
import { getDb } from '@/db/database';
import { addDays, dayKey, type DayKey } from '@/lib/dates';
import { chunkEnd, segmentsFor, type Segment } from '@/reading/chunk';
import { projectedFinish, wordsPerDay } from '@/reading/stats';
import { afterCompletion, displayedStreak, type Streak } from '@/reading/streak';
import { bumpData, getState, setState } from '@/state/data';
import { getSettings } from '@/state/settings';
import { WORDS_PER_MINUTE } from '@/text/words';

export type TodayChunk = {
  startWord: number;
  endWord: number;
  segments: Segment[];
  /** Already marked complete today. */
  done: boolean;
};

type LogRow = { startWord: number; endWord: number };

function todaysLog(bookId: string, day: DayKey): LogRow | null {
  return getDb().getFirstSync<LogRow>(
    'SELECT start_word AS startWord, end_word AS endWord FROM reading_log WHERE day = ? AND book_id = ?',
    day,
    bookId,
  );
}

/**
 * Today's reading for a book: what was read if it is already marked
 * complete, otherwise `goalMinutes x 200` words from the saved position,
 * rounded up to the end of a sentence. Null once the book is finished.
 */
export function todayChunk(book: Book, goalMinutes: number, day: DayKey = dayKey()): TodayChunk | null {
  const logged = todaysLog(book.id, day);
  if (logged) {
    const paras = paragraphsForWords(book.id, logged.startWord, logged.endWord);
    return { ...logged, segments: segmentsFor(paras, logged.startWord, logged.endWord), done: true };
  }
  const start = book.position;
  if (start >= book.wordCount) return null;
  const target = goalMinutes * WORDS_PER_MINUTE;
  const end = chunkEnd(paragraphsForWords(book.id, start, start + target), start, target, book.wordCount);
  const paras = paragraphsForWords(book.id, start, end);
  return { startWord: start, endWord: end, segments: segmentsFor(paras, start, end), done: false };
}

/** Records today's chunk as read: advances the book, logs the words, updates the streak. */
export function markComplete(bookId: string, day: DayKey = dayKey()) {
  const book = getBook(bookId);
  const { goalMinutes, restDays } = getSettings();
  if (!book) return;
  const chunk = todayChunk(book, goalMinutes, day);
  if (!chunk || chunk.done) return;
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO reading_log (day, book_id, start_word, end_word, words, completed_at) VALUES (?, ?, ?, ?, ?, ?)`,
      day,
      bookId,
      chunk.startWord,
      chunk.endWord,
      chunk.endWord - chunk.startWord,
      Date.now(),
    );
    setPosition(bookId, chunk.endWord);
    setState('streak', afterCompletion(getStreak(), day, restDays));
  });
  bumpData();
}

export function getStreak(): Streak {
  return getState<Streak>('streak', { count: 0, date: null });
}

export function currentStreak(restDays: boolean[], day: DayKey = dayKey()): number {
  return displayedStreak(getStreak(), day, restDays);
}

export function isDoneToday(bookId: string, day: DayKey = dayKey()): boolean {
  return todaysLog(bookId, day) !== null;
}

/** Whether any book's reading was marked complete on a day; the reminder skips such days. */
export function readOnDay(day: DayKey = dayKey()): boolean {
  return getDb().getFirstSync('SELECT 1 AS done FROM reading_log WHERE day = ? LIMIT 1', day) !== null;
}

export function progressFraction(book: Book): number {
  return book.wordCount === 0 ? 0 : Math.min(1, book.position / book.wordCount);
}

export type ReadingStats = {
  totalWords: number;
  pace: number;
  /** Projected finish of the given book, or null if finished or unknown. */
  finish: DayKey | null;
};

export function readingStats(
  book: Book | null,
  goalMinutes: number,
  restDays: boolean[],
  day: DayKey = dayKey(),
): ReadingStats {
  const daily = getDb().getAllSync<{ day: string; words: number }>(
    'SELECT day, SUM(words) AS words FROM reading_log GROUP BY day',
  );
  const totalWords = daily.reduce((sum, d) => sum + d.words, 0);
  const pace = wordsPerDay(daily, goalMinutes);
  let finish: DayKey | null = null;
  if (book) {
    const remaining = book.wordCount - book.position;
    const firstDay = isDoneToday(book.id, day) ? addDays(day, 1) : day;
    finish = projectedFinish(remaining, pace, firstDay, restDays);
  }
  return { totalWords, pace, finish };
}
