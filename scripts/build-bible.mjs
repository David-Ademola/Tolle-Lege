// Builds assets/bible/douay-rheims.db, the hidden Douay-Rheims lookup table
// behind Scripture reference cards, and src/scripture/bible-version.ts, a hash
// of its contents that names the installed copy (so a rebuilt table replaces
// the old one on devices). Both outputs are committed; rerun only when the
// source changes.
//
// Source: Project Gutenberg eBook #1581, The Holy Bible, Douay-Rheims
// (Challoner revision), plain text: https://www.gutenberg.org/ebooks/1581
//
//   node scripts/build-bible.mjs path/to/pg1581.txt
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets/bible/douay-rheims.db');
const versionFile = join(root, 'src/scripture/bible-version.ts');
const src = process.argv[2];
if (!src) {
  console.error('usage: node scripts/build-bible.mjs path/to/pg1581.txt');
  process.exit(1);
}

/** The 73 books with their chapter counts, in canonical order, as headed in the source. */
const BOOKS = [
  ['Genesis', 50],
  ['Exodus', 40],
  ['Leviticus', 27],
  ['Numbers', 36],
  ['Deuteronomy', 34],
  ['Josue', 24],
  ['Judges', 21],
  ['Ruth', 4],
  ['1 Kings', 31],
  ['2 Kings', 24],
  ['3 Kings', 22],
  ['4 Kings', 25],
  ['1 Paralipomenon', 29],
  ['2 Paralipomenon', 36],
  ['1 Esdras', 10],
  ['2 Esdras', 13],
  ['Tobias', 14],
  ['Judith', 16],
  ['Esther', 16],
  ['Job', 42],
  ['Psalms', 150],
  ['Proverbs', 31],
  ['Ecclesiastes', 12],
  ['Canticle of Canticles', 8],
  ['Wisdom', 19],
  ['Ecclesiasticus', 51],
  ['Isaias', 66],
  ['Jeremias', 52],
  ['Lamentations', 5],
  ['Baruch', 6],
  ['Ezechiel', 48],
  ['Daniel', 14],
  ['Osee', 14],
  ['Joel', 3],
  ['Amos', 9],
  ['Abdias', 1],
  ['Jonas', 4],
  ['Micheas', 7],
  ['Nahum', 3],
  ['Habacuc', 3],
  ['Sophonias', 3],
  ['Aggeus', 2],
  ['Zacharias', 14],
  ['Malachias', 4],
  ['1 Machabees', 16],
  ['2 Machabees', 15],
  ['Matthew', 28],
  ['Mark', 16],
  ['Luke', 24],
  ['John', 21],
  ['Acts', 28],
  ['Romans', 16],
  ['1 Corinthians', 16],
  ['2 Corinthians', 13],
  ['Galatians', 6],
  ['Ephesians', 6],
  ['Philippians', 4],
  ['Colossians', 4],
  ['1 Thessalonians', 5],
  ['2 Thessalonians', 3],
  ['1 Timothy', 6],
  ['2 Timothy', 4],
  ['Titus', 3],
  ['Philemon', 1],
  ['Hebrews', 13],
  ['James', 5],
  ['1 Peter', 5],
  ['2 Peter', 3],
  ['1 John', 5],
  ['2 John', 1],
  ['3 John', 1],
  ['Jude', 1],
  ['Apocalypse', 22],
];
/** Lookup names that differ from the source's headings. */
const RENAME = { 'Canticle of Canticles': 'Canticles' };

/**
 * Parses the Gutenberg text. A chapter opens with "<Book> Chapter <n>"; a
 * verse is a paragraph opening "<chapter>:<verse>." (sometimes with no space
 * after the period). Chapter summaries and the annotations between verses
 * are paragraphs without that prefix, and are skipped.
 */
function parse(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('*** START OF'));
  const end = lines.findIndex((l) => l.startsWith('*** END OF'));
  const known = new Set(BOOKS.map(([name]) => name));
  const bible = new Map();
  let chapter = null; // Map of verse -> text for the current chapter
  let chapterNum = 0;
  let verse = null;
  for (const line of lines.slice(start, end)) {
    const head = /^(.+) Chapter (\d+)$/.exec(line);
    if (head && known.has(head[1])) {
      const book = bible.get(head[1]) ?? new Map();
      bible.set(head[1], book);
      chapterNum = Number(head[2]);
      chapter = new Map();
      book.set(chapterNum, chapter);
      verse = null;
      continue;
    }
    const v = /^(\d+):(\d+)\.\s*(.*)$/.exec(line);
    if (v && chapter) {
      if (Number(v[1]) !== chapterNum) throw new Error(`verse ${v[1]}:${v[2]} under chapter ${chapterNum}`);
      verse = Number(v[2]);
      chapter.set(verse, v[3].trim());
    } else if (!line.trim()) {
      verse = null;
    } else if (verse !== null) {
      chapter.set(verse, `${chapter.get(verse)} ${line.trim()}`);
    }
  }
  return bible;
}

/**
 * The source keeps Vulgate continuation numbers for Psalms 115 (10-19) and
 * 147 (12-20); number them from 1, as the Psalm mapping in
 * src/scripture/passage.ts expects (modern 147:12 is DR 147:1).
 */
function renumberFromOne(chapter) {
  const first = Math.min(...chapter.keys());
  return new Map([...chapter].map(([v, t]) => [v - first + 1, t]));
}

const bible = parse(readFileSync(src, 'utf8'));
const psalms = bible.get('Psalms');
for (const n of [115, 147]) psalms.set(n, renumberFromOne(psalms.get(n)));

// Every book, every chapter and an unbroken run of verses, or nothing is written.
for (const [name, chapters] of BOOKS) {
  const book = bible.get(name);
  if (book?.size !== chapters) throw new Error(`${name}: ${book?.size ?? 0} chapters, expected ${chapters}`);
  for (const [c, verses] of book) {
    const nums = [...verses.keys()];
    if (nums.some((v, i) => v !== i + 1)) throw new Error(`${name} ${c}: verses not numbered 1-${nums.length}`);
  }
}

mkdirSync(dirname(out), { recursive: true });
if (existsSync(out)) rmSync(out);
const db = new DatabaseSync(out);
db.exec(`
  PRAGMA page_size = 4096;
  CREATE TABLE books (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
  CREATE TABLE verses (
    book INTEGER NOT NULL,
    chapter INTEGER NOT NULL,
    verse INTEGER NOT NULL,
    text TEXT NOT NULL,
    PRIMARY KEY (book, chapter, verse)
  ) WITHOUT ROWID;
`);

const addBook = db.prepare('INSERT INTO books (id, name) VALUES (?, ?)');
const addVerse = db.prepare('INSERT INTO verses (book, chapter, verse, text) VALUES (?, ?, ?, ?)');
const hash = createHash('sha256');
let count = 0;
db.exec('BEGIN');
BOOKS.forEach(([name], i) => {
  const lookupName = RENAME[name] ?? name;
  addBook.run(i + 1, lookupName);
  for (const [chapter, verses] of bible.get(name)) {
    for (const [verse, text] of verses) {
      const clean = text.replace(/\s{2,}/g, ' ');
      addVerse.run(i + 1, chapter, verse, clean);
      hash.update(`${lookupName}\t${chapter}\t${verse}\t${clean}\n`);
      count++;
    }
  }
});
db.exec('COMMIT');
db.exec('VACUUM');
db.close();

const version = hash.digest('hex').slice(0, 12);
writeFileSync(
  versionFile,
  `// Generated by scripts/build-bible.mjs. Do not edit.\n/** Content hash of assets/bible/douay-rheims.db. */\nexport const BIBLE_VERSION = '${version}';\n`,
);
console.log(
  `bible: ${BOOKS.length} books, ${count} verses, ${(statSync(out).size / 1024 / 1024).toFixed(1)} MB, version ${version}`,
);
