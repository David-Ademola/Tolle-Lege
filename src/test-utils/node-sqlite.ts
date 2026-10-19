import { DatabaseSync } from 'node:sqlite';

type Params = unknown[];
type Txn = { runAsync(sql: string, ...p: Params): Promise<unknown> };

/** expo-sqlite accepts either variadic params or a single array. */
const flat = (p: Params) => (p.length === 1 && Array.isArray(p[0]) ? (p[0] as Params) : p) as never[];

/**
 * An in-memory database exposing the slice of expo-sqlite's synchronous API
 * the app uses, backed by Node's built-in SQLite. Lets tests run the real
 * migrations and queries.
 */
export function openNodeDatabase() {
  const db = new DatabaseSync(':memory:');
  const sync = {
    execSync: (sql: string) => db.exec(sql),
    runSync: (sql: string, ...p: Params) => db.prepare(sql).run(...flat(p)),
    getFirstSync: (sql: string, ...p: Params) => db.prepare(sql).get(...flat(p)) ?? null,
    getAllSync: (sql: string, ...p: Params) => db.prepare(sql).all(...flat(p)),
    prepareSync: (sql: string) => {
      const statement = db.prepare(sql);
      return { executeSync: (...p: Params) => statement.run(...flat(p)), finalizeSync: () => {} };
    },
    withTransactionSync: (task: () => void) => {
      db.exec('BEGIN');
      try {
        task();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  const api = {
    ...sync,
    runAsync: async (sql: string, ...p: Params) => sync.runSync(sql, ...p),
    getAllAsync: async (sql: string, ...p: Params) => sync.getAllSync(sql, ...p),
    withExclusiveTransactionAsync: async (task: (txn: Txn) => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await task(api);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return api;
}
