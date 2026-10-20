import { describe, expect, it } from '@jest/globals';
import { DatabaseSync } from 'node:sqlite';

import { formatRange, lookupPassages, superscript, toDouayRheims, type BibleSource } from '@/scripture/passage';
import { findScriptureRefs, type ScriptureRef } from '@/scripture/refs';

/** Each ref as "<cited text> => <DR book> <range>". */
function cite(text: string): string[] {
  return findScriptureRefs(text).map((r) => `${text.slice(r.start, r.end)} => ${r.book} ${formatRange(r.from, r.to)}`);
}

describe('findScriptureRefs', () => {
  it('finds single citations with or without periods and parentheses', () => {
    expect(cite('He who sees me sees the Father (John 14:9).')).toEqual(['John 14:9 => John 14:9']);
    expect(cite('made known to all nations (see Rom. 16:26)')).toEqual(['Rom. 16:26 => Romans 16:26']);
    expect(cite('Take heed lest he fall (1 Cor 10:12-14).')).toEqual(['1 Cor 10:12-14 => 1 Corinthians 10:12-14']);
    expect(cite('Gen 1:1–2:3 tells it')).toEqual(['Gen 1:1–2:3 => Genesis 1:1-2:3']);
  });

  it('continues a list after a semicolon only before a full chapter:verse', () => {
    expect(cite('access in one Spirit (Eph. 2:18; 2 Peter 1:4)')).toEqual([
      'Eph. 2:18 => Ephesians 2:18',
      '2 Peter 1:4 => 2 Peter 1:4',
    ]);
    expect(cite('(Ps. 21:29; 95:1-3)')).toEqual(['Ps. 21:29 => Psalms 21:29', '95:1-3 => Psalms 95:1-3']);
  });

  it('continues a list after a comma only before a bare verse not followed by a capital', () => {
    expect(cite('kept all these words (Luke 2:19, 51).')).toEqual(['Luke 2:19 => Luke 2:19', '51 => Luke 2:51']);
    expect(cite('(Luke 2:19, 51-52, 3:1)')).toEqual(['Luke 2:19 => Luke 2:19', '51-52 => Luke 2:51-52']);
    expect(cite('(Eph. 2:18, 2 Peter 1:4)')).toEqual(['Eph. 2:18 => Ephesians 2:18', '2 Peter 1:4 => 2 Peter 1:4']);
  });

  it('maps modern and abbreviated names to Douay-Rheims books', () => {
    const books = (text: string) => findScriptureRefs(text).map((r) => r.book);
    expect(books('1 Sam 3:10; 2 Samuel 7:12; 1 Kgs 19:12; 2 Kings 2:11')).toEqual([
      '1 Kings',
      '2 Kings',
      '3 Kings',
      '4 Kings',
    ]);
    expect(books('1 Chr 16:34, Ezra 3:11, Neh 8:10, Tob 12:8, Sir 2:1, Song 2:4')).toEqual([
      '1 Paralipomenon',
      '1 Esdras',
      '2 Esdras',
      'Tobias',
      'Ecclesiasticus',
      'Canticles',
    ]);
    expect(books('Is 7:14. Jer 1:5. Ezek 36:26. Hos 6:6. Obad 1:15. Jonah 2:1. Mic 6:8.')).toEqual([
      'Isaias',
      'Jeremias',
      'Ezechiel',
      'Osee',
      'Abdias',
      'Jonas',
      'Micheas',
    ]);
    expect(books('Hab 2:4. Zeph 3:17. Hag 2:9. Zech 9:9. Mal 1:11. 2 Macc 12:46. Josh 24:15. Rev 21:5.')).toEqual([
      'Habacuc',
      'Sophonias',
      'Aggeus',
      'Zacharias',
      'Malachias',
      '2 Machabees',
      'Josue',
      'Apocalypse',
    ]);
    expect(books('Song of Songs 8:6; II Cor 12:9; 1 Jn 4:8; Mt 5:3')).toEqual([
      'Canticles',
      '2 Corinthians',
      '1 John',
      'Matthew',
    ]);
  });

  it('ignores unknown books, times and lowercase words', () => {
    expect(cite('Meet at 10:30. Hezekiah 3:4 is no book. This 3:4 is not either.')).toEqual([]);
    expect(cite('See 4 Peter 1:2 and Book 2:3.')).toEqual([]);
  });

  it('reads chapter.verse with a period, as in numbered footnotes', () => {
    expect(cite('1. Jn 5.39. 2. Col 2.3. 3. Prv 2.4-5. 4. Ps 119.105')).toEqual([
      'Jn 5.39 => John 5:39',
      'Col 2.3 => Colossians 2:3',
      'Prv 2.4-5 => Proverbs 2:4-5',
      'Ps 119.105 => Psalms 119:105',
    ]);
    expect(cite('Gn 1.1-2.3; 3.15, 17. Mi 5.2; Ti 2.13')).toEqual([
      'Gn 1.1-2.3 => Genesis 1:1-2:3',
      '3.15 => Genesis 3:15',
      '17 => Genesis 3:17',
      'Mi 5.2 => Micheas 5:2',
      'Ti 2.13 => Titus 2:13',
    ]);
    // A period followed by a space ends a sentence, not a chapter.
    expect(cite('As in Mark 5. Then 3 more came.')).toEqual([]);
    expect(cite('(Luke 2.19, 3.5)')).toEqual(['Luke 2.19 => Luke 2:19']);
  });
});

describe('Douay-Rheims lookup', () => {
  // Jest runs from the project root.
  const file = new DatabaseSync('assets/bible/douay-rheims.db', { readOnly: true });
  const db: BibleSource = {
    getAllSync: <T>(sql: string, ...params: (string | number)[]) => file.prepare(sql).all(...params) as T[],
  };
  const passages = (text: string) => lookupPassages(db, findScriptureRefs(text)[0] as ScriptureRef);
  /** The single passage for a citation the Psalm mapping leaves alone. */
  const passage = (text: string) => {
    const found = passages(text);
    expect(found).toHaveLength(1);
    return found[0];
  };
  const titles = (text: string) => passages(text).map((p) => p.title);

  it('renumbers Psalms', () => {
    expect(toDouayRheims('Psalms', { chapter: 9, verse: 3 })).toEqual({ chapter: 9, verse: 3 });
    expect(toDouayRheims('Psalms', { chapter: 23, verse: 1 })).toEqual({ chapter: 22, verse: 1 });
    expect(toDouayRheims('Psalms', { chapter: 147, verse: 11 })).toEqual({ chapter: 146, verse: 11 });
    expect(toDouayRheims('Psalms', { chapter: 147, verse: 12 })).toEqual({ chapter: 147, verse: 1 });
    expect(toDouayRheims('Psalms', { chapter: 150, verse: 6 })).toEqual({ chapter: 150, verse: 6 });
    expect(toDouayRheims('Proverbs', { chapter: 23, verse: 1 })).toEqual({ chapter: 23, verse: 1 });
  });

  it('quotes a renumbered Psalm both converted and as cited', () => {
    const [converted, asCited] = passages('Ps 95:1-3');
    expect(converted.title).toBe('Psalms 94:1-3 (Douay-Rheims numbering)');
    expect(converted.verses[0].text).toMatch(/^Come let us praise the Lord with joy/);
    expect(asCited.title).toBe('Psalms 95:1-3 (as cited)');
    expect(asCited.verses.map((v) => v.verse)).toEqual([1, 2, 3]);
    expect(passage('Ps 3:2').title).toBe('Psalms 3:2 (Douay-Rheims)');
  });

  it('leaves out a Psalm reading that does not exist', () => {
    // DR 20 has 14 verses, so only the citation as written is found.
    expect(titles('Ps. 21:29')).toEqual(['Psalms 21:29 (as cited)']);
    // DR 119 has 7 verses, so only the conversion to DR 118 is found.
    expect(titles('Ps 119.105')).toEqual(['Psalms 118:105 (Douay-Rheims numbering)']);
    expect(titles('Psalm 147:10-13')).toEqual(['Psalms 146:10-147:2 (Douay-Rheims numbering)']);
    const none = passages('Ps 140:40');
    expect(none.map((p) => [p.title, p.verses.length])).toEqual([['Psalms 139:40 (Douay-Rheims numbering)', 0]]);
  });

  it('has every chapter, correctly numbered', () => {
    expect(passage('Gen 1:1').verses[0].text).toBe('In the beginning God created heaven, and earth.');
    expect(passage('Deut 34:1').verses[0].text).toMatch(/^Then Moses went up from the plains of Moab/);
    expect(passage('Deut 34:12').verses[0].text).toMatch(/^And all the mighty hand/);
    expect(passage('Heb 1:1').verses[0].text).toMatch(/^God, who, at sundry times and in divers manners/);
    expect(passage('1 Cor 13:13').verses[0].text).toMatch(/the greatest of these is charity\.$/);
    expect(passage('Gen 40:9').verses[0].text).toMatch(/^The chief butler first told his dream/);
  });

  it('shows six verses of a long range, then more', () => {
    const p = passage('Matt 5:3-12');
    expect(p.verses).toHaveLength(6);
    expect(p.more).toBe(true);
    expect(p.title).toBe('Matthew 5:3-12 (Douay-Rheims)');
  });

  it('titles a range running past its chapter by the verses found', () => {
    expect(passage('John 21:24-30').title).toBe('John 21:24-25 (Douay-Rheims)');
  });

  it('finds nothing for a verse missing under DR numbering', () => {
    expect(passage('John 22:1').verses).toEqual([]);
  });

  it('writes verse numbers as superscripts', () => {
    expect(superscript(147)).toBe('¹⁴⁷');
  });
});
