import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { resolveDbDir } from './dbPath.js';

/**
 * Normalizes a libsql-style URL (`file:...` or `:memory:`) to a `node:sqlite` path.
 * @param {string} url
 * @returns {string}
 */
function resolveDbPath(url) {
    if (!url || url === 'file::memory:' || url === ':memory:') {
        return ':memory:';
    }
    return url.startsWith('file:') ? url.slice(5) : url;
}

/**
 * Executes a single SQL statement or multi-statement script against `DatabaseSync`.
 * @param {DatabaseSync} db
 * @param {string | { sql: string, args?: unknown[] }} query
 */
function runQuery(db, query) {
    const sql = typeof query === 'string' ? query : query.sql;
    const args = typeof query === 'string' ? [] : (query.args ?? []);

    if (args.length === 0 && sql.includes(';')) {
        const trimmed = sql.trim();
        const firstSemi = trimmed.indexOf(';');
        if (firstSemi !== -1 && firstSemi < trimmed.length - 1) {
            db.exec(sql);
            return { rows: [], rowsAffected: 0, lastInsertRowid: undefined };
        }
    }

    const stmt = db.prepare(sql);
    const isReader = /^(SELECT|PRAGMA|WITH|EXPLAIN|RETURNING)\b/i.test(sql.trimStart());
    if (isReader) {
        const rows = stmt.all(...args);
        return { rows, rowsAffected: 0, lastInsertRowid: undefined };
    }

    const info = stmt.run(...args);
    return {
        rows: [],
        rowsAffected: Number(info.changes),
        lastInsertRowid: info.lastInsertRowid
    };
}

/**
 * Creates a `node:sqlite` client with a `@libsql/client`-compatible async interface.
 * @param {{ url: string }} config
 */
export function createClient({ url }) {
    const db = new DatabaseSync(resolveDbPath(url));

    return {
        async execute(query) {
            return runQuery(db, query);
        },
        async batch(queries) {
            db.exec('BEGIN');
            try {
                const results = queries.map((q) => runQuery(db, q));
                db.exec('COMMIT');
                return results;
            } catch (err) {
                db.exec('ROLLBACK');
                throw err;
            }
        },
        close() {
            db.close();
        }
    };
}

/**
 * Opens the local `database.sqlite` file using `DATA_DIR` or `baseDir`.
 * @param {string} baseDir
 */
export function openLocalDb(baseDir) {
    const dbPath = path.join(resolveDbDir(baseDir), 'database.sqlite');
    return createClient({ url: dbPath });
}
