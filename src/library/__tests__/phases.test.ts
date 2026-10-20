import { describe, expect, it } from '@jest/globals';

import type { Book } from '@/books/books';
import { phases } from '@/data/phases';
import { checklist, matchBook, titleWords } from '@/library/phases';

const book = (id: string, title: string, author: string | null = null, read = 0): Book => ({
  id,
  title,
  author,
  builtin: false,
  hasArticles: false,
  sectionCount: 1,
  paragraphCount: 1,
  wordCount: 1000,
  position: Math.round(read * 1000),
  addedAt: 0,
});

const text = (id: string) => phases.flatMap((p) => p.texts).find((t) => t.id === id)!;

describe('phase checklist', () => {
  it('reduces titles to their significant words', () => {
    expect(titleWords('St. Cyril’s Glaphyra on the Pentateuch, Volume 1')).toEqual([
      'cyril',
      'glaphyra',
      'pentateuch',
      'volume',
      '1',
    ]);
    expect(titleWords('Teresa of Ávila')).toEqual(['teresa', 'avila']);
  });

  it('links a text to a library book by its title words', () => {
    const glaphyra = book('g', 'St. Cyril’s Glaphyra on the Pentateuch Volume 1');
    const summa = book('s', 'Summa Theologica, Prima Pars');
    expect(matchBook(text('glaphyra'), [summa, glaphyra])?.id).toBe('g');
    expect(matchBook(text('summa-ia'), [summa, glaphyra])?.id).toBe('s');
    expect(matchBook(text('dei-verbum'), [summa, glaphyra])).toBeNull();
  });

  it('uses the author too, so a bare title still finds its work', () => {
    const dialogue = book('d', 'The Dialogue', 'Catherine of Siena');
    const trypho = book('t', 'Dialogue with Trypho', 'Justin Martyr');
    expect(matchBook(text('dialogue'), [trypho, dialogue])?.id).toBe('d');
  });

  it('picks the first matching book in library order', () => {
    const a = book('a', 'Dei Verbum (annotated)');
    const b = book('b', 'Dei Verbum');
    expect(matchBook(text('dei-verbum'), [a, b])?.id).toBe('a');
  });

  it('ticks a text whose book is read to 99%, or that was ticked by hand', () => {
    const books = [book('dv', 'Dei Verbum', null, 0.99), book('rn', 'Rerum Novarum', null, 0.5)];
    const items = checklist(phases, books, ['laudato-si']).flatMap((p) => p.items);
    const item = (id: string) => items.find((i) => i.id === id)!;
    expect(item('dei-verbum')).toMatchObject({ read: true, ticked: true });
    expect(item('rerum-novarum')).toMatchObject({ read: false, ticked: false });
    expect(item('rerum-novarum').book?.id).toBe('rn');
    expect(item('laudato-si')).toMatchObject({ book: null, read: false, ticked: true });
  });

  it('has the six phases, each with texts and unique ids', () => {
    expect(phases).toHaveLength(6);
    const ids = phases.flatMap((p) => p.texts.map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
    phases.forEach((p) => expect(p.texts.length).toBeGreaterThan(0));
  });
});
