/** Share of a highlight shown before the card is revealed. */
const PROMPT_SHARE = 0.55;

/** The first 55% of the text, cut back to a word boundary, then an ellipsis. */
export function promptFor(text: string): string {
  const cut = Math.floor(text.length * PROMPT_SHARE);
  const space = text.lastIndexOf(' ', cut);
  return `${text.slice(0, space > cut * 0.5 ? space : cut).trimEnd()}…`;
}

/** Fisher–Yates shuffle into a new array. */
export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "Got it": the card leaves the deck. */
export const gotIt = <T>(deck: T[]): T[] => deck.slice(1);

/** "Again": the card goes to the back of the deck. */
export const again = <T>(deck: T[]): T[] => (deck.length ? [...deck.slice(1), deck[0]] : deck);
