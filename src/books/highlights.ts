import { getDb } from '@/db/database';
import { mergeSpans, spansOverlap, type Span } from '@/reading/spans';
import { bumpData } from '@/state/data';

export type Highlight = {
  id: number;
  bookId: string;
  bookTitle: string;
  sectionIdx: number;
  paraIdx: number;
  startPara: number;
  startChar: number;
  endPara: number;
  endChar: number;
  text: string;
  color: number;
  home: boolean;
  note: string;
  createdAt: number;
};

/** A tapped sentence, in character offsets of its paragraph's full text. */
export type SelectedSentence = {
  para: number;
  sectionIdx: number;
  paraIdx: number;
  start: number;
  end: number;
  text: string;
};

const TEXT_LIMIT = 400;

const COLUMNS = `h.id, h.book_id AS bookId, b.title AS bookTitle, h.section_idx AS sectionIdx, h.para_idx AS paraIdx,
  h.start_para AS startPara, h.start_char AS startChar, h.end_para AS endPara, h.end_char AS endChar,
  h.text, h.color, h.home, h.note, h.created_at AS createdAt`;

type Row = Omit<Highlight, 'home'> & { home: number };
const toHighlight = (r: Row): Highlight => ({ ...r, home: !!r.home });

export const highlightSpan = (h: Highlight): Span => ({
  start: { para: h.startPara, char: h.startChar },
  end: { para: h.endPara, char: h.endChar },
});

export const sentenceSpan = (s: SelectedSentence): Span => ({
  start: { para: s.para, char: s.start },
  end: { para: s.para, char: s.end },
});

export function highlightsForBook(bookId: string): Highlight[] {
  return getDb()
    .getAllSync<Row>(
      `SELECT ${COLUMNS} FROM highlights h JOIN books b ON b.id = h.book_id WHERE h.book_id = ? ORDER BY h.start_para, h.start_char`,
      bookId,
    )
    .map(toHighlight);
}

/** All highlights in ready books, newest first. */
export function listHighlights(): Highlight[] {
  return getDb()
    .getAllSync<Row>(
      `SELECT ${COLUMNS} FROM highlights h JOIN books b ON b.id = h.book_id AND b.ready = 1
       ORDER BY h.created_at DESC, h.id DESC`,
    )
    .map(toHighlight);
}

export function overlapping(highlights: Highlight[], sentences: SelectedSentence[]): Highlight[] {
  return highlights.filter((h) => sentences.some((s) => spansOverlap(highlightSpan(h), sentenceSpan(s))));
}

/**
 * Highlights the selected sentences in one colour. Selected sentences that
 * touch each other, and any highlights they overlap, merge into contiguous
 * highlights (so recolouring a highlight replaces it, keeping its note and
 * home flag). `home` applies to newly highlighted text.
 */
export function applyHighlight(bookId: string, sentences: SelectedSentence[], color: number, home: boolean) {
  if (sentences.length === 0) return;
  const db = getDb();
  const existing = overlapping(highlightsForBook(bookId), sentences);
  const spans = [...sentences.map(sentenceSpan), ...existing.map(highlightSpan)];
  const from = Math.min(...spans.map((s) => s.start.para));
  const to = Math.max(...spans.map((s) => s.end.para)) + 1;
  const paras = new Map(
    db
      .getAllSync<{ idx: number; sectionIdx: number; paraIdx: number; text: string }>(
        `SELECT idx, section_idx AS sectionIdx, para_idx AS paraIdx, text FROM paragraphs
         WHERE book_id = ? AND idx >= ? AND idx <= ?`,
        bookId,
        from,
        to,
      )
      .map((p) => [p.idx, p]),
  );
  const len = (p: number) => paras.get(p)?.text.length ?? 0;
  const keepHome = home || existing.some((h) => h.home);
  const note = existing
    .map((h) => h.note.trim())
    .filter(Boolean)
    .join('\n');

  db.withTransactionSync(() => {
    for (const h of existing) db.runSync('DELETE FROM highlights WHERE id = ?', h.id);
    for (const s of mergeSpans(spans, len)) {
      const parts: string[] = [];
      for (let p = s.start.para; p <= s.end.para; p++) {
        const text = paras.get(p)?.text ?? '';
        parts.push(
          text.slice(p === s.start.para ? s.start.char : 0, p === s.end.para ? s.end.char : text.length).trim(),
        );
      }
      const first = paras.get(s.start.para);
      db.runSync(
        `INSERT INTO highlights (book_id, section_idx, para_idx, start_para, start_char, end_para, end_char,
           text, color, home, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bookId,
        first?.sectionIdx ?? 0,
        first?.paraIdx ?? 0,
        s.start.para,
        s.start.char,
        s.end.para,
        s.end.char,
        parts.filter(Boolean).join(' ').slice(0, TEXT_LIMIT),
        color,
        keepHome ? 1 : 0,
        note,
        Date.now(),
      );
    }
  });
  bumpData();
}

export function removeHighlights(ids: number[]) {
  const db = getDb();
  db.withTransactionSync(() => ids.forEach((id) => db.runSync('DELETE FROM highlights WHERE id = ?', id)));
  bumpData();
}

export function setHighlightsHome(ids: number[], home: boolean) {
  const db = getDb();
  db.withTransactionSync(() =>
    ids.forEach((id) => db.runSync('UPDATE highlights SET home = ? WHERE id = ?', home ? 1 : 0, id)),
  );
  bumpData();
}

export function setHighlightNote(id: number, note: string) {
  getDb().runSync('UPDATE highlights SET note = ? WHERE id = ?', note, id);
  bumpData();
}

/** Highlights flagged "add to home", for the quote of the day. */
export function homeHighlights(): Highlight[] {
  return listHighlights().filter((h) => h.home);
}
