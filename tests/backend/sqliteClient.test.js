import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { createClient, openLocalDb } from '../../server/db/sqliteClient.js';

describe('sqliteClient', () => {
    it('supports in-memory defaults, multi-statement scripts, and batch commit/rollback', async () => {
        const db = createClient({ url: '' });
        await db.execute('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO items (name) VALUES (\'a\');');

        const rowsRes = await db.execute({ sql: 'SELECT name FROM items' });
        expect(rowsRes.rows).toEqual([{ name: 'a' }]);

        const batchRes = await db.batch([
            { sql: 'INSERT INTO items (name) VALUES (?)', args: ['b'] },
            'SELECT COUNT(*) AS cnt FROM items'
        ]);
        expect(batchRes[0].rowsAffected).toBe(1);
        expect(batchRes[1].rows[0].cnt).toBe(2);

        await expect(
            db.batch([
                { sql: 'INSERT INTO items (name) VALUES (?)', args: ['c'] },
                'INSERT INTO nonexistent_table VALUES (1)'
            ])
        ).rejects.toThrow();

        const afterRollback = await db.execute('SELECT COUNT(*) AS cnt FROM items');
        expect(afterRollback.rows[0].cnt).toBe(2);
        db.close();
    });

    it('opens local database file via file: prefix and openLocalDb', async () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-sqlite-'));
        const fileDb = createClient({ url: `file:${path.join(tmpDir, 'custom.sqlite')}` });
        await fileDb.execute('CREATE TABLE t (id INTEGER PRIMARY KEY)');
        fileDb.close();

        const prevDataDir = process.env.DATA_DIR;
        process.env.DATA_DIR = tmpDir;
        try {
            const localDb = openLocalDb(tmpDir);
            await localDb.execute('CREATE TABLE t2 (id INTEGER PRIMARY KEY)');
            localDb.close();

            delete process.env.DATA_DIR;
            const fallbackDb = openLocalDb(tmpDir);
            await fallbackDb.execute('SELECT 1');
            fallbackDb.close();
        } finally {
            if (prevDataDir === undefined) delete process.env.DATA_DIR;
            else process.env.DATA_DIR = prevDataDir;
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
