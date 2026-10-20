import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

export const DB_NAME = 'formation.db';

/**
 * Schema migrations, applied in order. `PRAGMA user_version` records how many
 * have run. Never edit a shipped migration; append a new one instead.
 */
const migrations: string[] = [
  `CREATE TABLE settings (
     id INTEGER PRIMARY KEY CHECK (id = 1),
     json TEXT NOT NULL
   );`,
  `CREATE TABLE app_state (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL
   );
   CREATE TABLE books (
     id TEXT PRIMARY KEY,
     title TEXT NOT NULL,
     author TEXT,
     builtin INTEGER NOT NULL DEFAULT 0,
     has_articles INTEGER NOT NULL DEFAULT 0,
     section_count INTEGER NOT NULL,
     paragraph_count INTEGER NOT NULL,
     word_count INTEGER NOT NULL,
     position INTEGER NOT NULL DEFAULT 0,
     added_at INTEGER NOT NULL
   );
   CREATE TABLE sections (
     book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
     idx INTEGER NOT NULL,
     chapter_title TEXT,
     article_number INTEGER,
     first_para INTEGER NOT NULL,
     PRIMARY KEY (book_id, idx)
   ) WITHOUT ROWID;
   CREATE TABLE paragraphs (
     book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
     idx INTEGER NOT NULL,
     section_idx INTEGER NOT NULL,
     para_idx INTEGER NOT NULL,
     word_start INTEGER NOT NULL,
     word_count INTEGER NOT NULL,
     text TEXT NOT NULL,
     PRIMARY KEY (book_id, idx)
   ) WITHOUT ROWID;
   CREATE INDEX paragraphs_by_word ON paragraphs (book_id, word_start);
   CREATE TABLE reading_log (
     day TEXT NOT NULL,
     book_id TEXT NOT NULL,
     start_word INTEGER NOT NULL,
     end_word INTEGER NOT NULL,
     words INTEGER NOT NULL,
     completed_at INTEGER NOT NULL,
     PRIMARY KEY (day, book_id)
   );`,
  // num: a stable integer per book, used to key full-text rows (rowid isn't
  // stable across VACUUM). ready: 0 while an import is still being written.
  `ALTER TABLE books ADD COLUMN num INTEGER;
   UPDATE books SET num = rowid;
   CREATE UNIQUE INDEX books_num ON books (num);
   ALTER TABLE books ADD COLUMN ready INTEGER NOT NULL DEFAULT 1;
   CREATE VIRTUAL TABLE paragraphs_fts USING fts5(text, content='', contentless_delete=1, tokenize='trigram');
   INSERT INTO paragraphs_fts (rowid, text)
     SELECT b.num * ${2 ** 24} + p.idx, p.text FROM paragraphs p JOIN books b ON b.id = p.book_id;`,
  `CREATE TABLE bookmarks (
     id INTEGER PRIMARY KEY,
     book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
     para INTEGER NOT NULL,
     section_idx INTEGER NOT NULL,
     para_idx INTEGER NOT NULL,
     char_start INTEGER NOT NULL,
     text TEXT NOT NULL,
     created_at INTEGER NOT NULL
   );
   CREATE INDEX bookmarks_by_book ON bookmarks (book_id);`,
  // A highlight runs from (start_para, start_char) up to (end_para, end_char),
  // so it can span sentences and paragraphs. section_idx and para_idx locate
  // its start within the book's sections.
  `CREATE TABLE highlights (
     id INTEGER PRIMARY KEY,
     book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
     section_idx INTEGER NOT NULL,
     para_idx INTEGER NOT NULL,
     start_para INTEGER NOT NULL,
     start_char INTEGER NOT NULL,
     end_para INTEGER NOT NULL,
     end_char INTEGER NOT NULL,
     text TEXT NOT NULL,
     color INTEGER NOT NULL,
     home INTEGER NOT NULL DEFAULT 0,
     note TEXT NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL
   );
   CREATE INDEX highlights_by_book ON highlights (book_id, start_para);`,
  // sort_order: the user's arrangement of the library (and of Today's book
  // chips), starting from the order books were listed in before.
  `ALTER TABLE books ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
   UPDATE books SET sort_order = (
     SELECT r FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY builtin DESC, added_at, num) AS r FROM books) o
     WHERE o.id = books.id
   );`,
];

/** Full-text rows are keyed by book number and paragraph index. */
export const FTS_BOOK_SPAN = 2 ** 24;
export const ftsRowid = (bookNum: number, paraIdx: number) => bookNum * FTS_BOOK_SPAN + paraIdx;

let db: SQLiteDatabase | null = null;

export function getDb(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync(DB_NAME);
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(db);
  return db;
}

function migrate(database: SQLiteDatabase) {
  const row = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < migrations.length; v++) {
    database.withTransactionSync(() => {
      database.execSync(migrations[v]);
      database.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
