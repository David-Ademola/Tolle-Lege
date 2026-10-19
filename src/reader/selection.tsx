import { createContext, useContext, useMemo, useState } from 'react';

import { highlightsForBook, type Highlight, type SelectedSentence } from '@/books/highlights';
import { useQuery } from '@/state/data';

export type Interaction = {
  /** Keys `${para}:${start}` of selected sentences. */
  selectedKeys: Set<string>;
  toggle: (s: SelectedSentence) => void;
  /** Highlights touching each paragraph. */
  highlightsByPara: Map<number, Highlight[]>;
};

export const sentenceKey = (para: number, start: number) => `${para}:${start}`;

const InteractionContext = createContext<Interaction | null>(null);
export const InteractionProvider = InteractionContext.Provider;

/** Tap-to-select and highlights, for paragraphs rendered inside a provider. */
export function useInteraction(): Interaction | null {
  return useContext(InteractionContext);
}

/** Selection state and highlights for one book, shared by Today and the reader. */
export function useReadingSelection(bookId: string) {
  const [state, setState] = useState<{ bookId: string; items: SelectedSentence[] }>({ bookId, items: [] });
  // A selection belongs to one book; switching books starts afresh.
  const selected = useMemo(() => (state.bookId === bookId ? state.items : []), [state, bookId]);
  const highlights = useQuery(() => highlightsForBook(bookId));

  const highlightsByPara = useMemo(() => {
    const map = new Map<number, Highlight[]>();
    for (const h of highlights) {
      for (let p = h.startPara; p <= h.endPara; p++) map.set(p, [...(map.get(p) ?? []), h]);
    }
    return map;
  }, [highlights]);

  const selectedKeys = useMemo(() => new Set(selected.map((s) => sentenceKey(s.para, s.start))), [selected]);

  const interaction: Interaction = useMemo(
    () => ({
      selectedKeys,
      highlightsByPara,
      toggle: (s: SelectedSentence) =>
        setState((prev) => {
          const items = prev.bookId === bookId ? prev.items : [];
          const key = sentenceKey(s.para, s.start);
          if (items.some((p) => sentenceKey(p.para, p.start) === key)) {
            return { bookId, items: items.filter((p) => sentenceKey(p.para, p.start) !== key) };
          }
          return { bookId, items: [...items, s].sort((a, b) => a.para - b.para || a.start - b.start) };
        }),
    }),
    [selectedKeys, highlightsByPara, bookId],
  );

  return { selected, clear: () => setState({ bookId, items: [] }), highlights, interaction };
}
