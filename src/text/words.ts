/** Reading pace used for goals and estimates. */
export const WORDS_PER_MINUTE = 200;

const WORD = /\S+/g;

export function countWords(text: string): number {
  return text.match(WORD)?.length ?? 0;
}

/** Character index where the nth (0-based) word starts, or text.length if past the end. */
export function charOfWord(text: string, n: number): number {
  if (n <= 0) {
    const first = text.search(/\S/);
    return first < 0 ? text.length : first;
  }
  WORD.lastIndex = 0;
  let i = 0;
  for (let m = WORD.exec(text); m; m = WORD.exec(text)) {
    if (i === n) return m.index;
    i++;
  }
  return text.length;
}

/** Number of words that start before character index `char`. */
export function wordsBefore(text: string, char: number): number {
  return countWords(text.slice(0, char));
}
