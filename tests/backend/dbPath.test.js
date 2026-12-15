import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { resolveDbDir } from '../../server/db/dbPath.js';

describe('resolveDbDir', () => {
    const prevDataDir = process.env.DATA_DIR;

    afterEach(() => {
        if (prevDataDir === undefined) delete process.env.DATA_DIR;
        else process.env.DATA_DIR = prevDataDir;
    });

    it('returns DATA_DIR verbatim when configured', () => {
        process.env.DATA_DIR = '/custom/data/dir';
        expect(resolveDbDir('/somewhere/else')).toBe('/custom/data/dir');
    });

    it('ignores blank DATA_DIR values', () => {
        process.env.DATA_DIR = '   ';
        const dir = resolveDbDir(os.tmpdir());
        expect(dir).toBe(os.tmpdir());
    });

    it('returns baseDir when it is writable', () => {
        delete process.env.DATA_DIR;
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dbpath-'));
        expect(resolveDbDir(tmp)).toBe(tmp);
        fs.rmSync(tmp, { recursive: true, force: true });
    });

    it('falls back to a temp directory when baseDir is not accessible', () => {
        delete process.env.DATA_DIR;
        // A path nested under a regular file can never be a usable directory,
        // on any platform (Windows ignores POSIX directory permissions).
        const blocker = path.join(os.tmpdir(), `dbpath-blocker-${Date.now()}`);
        fs.writeFileSync(blocker, 'not a directory');
        const unusable = path.join(blocker, 'data');
        try {
            const resolved = resolveDbDir(unusable);
            expect(resolved).not.toBe(unusable);
            expect(resolved).toContain('fuelfinder-data');
            expect(fs.existsSync(resolved)).toBe(true);
        } finally {
            fs.rmSync(blocker, { recursive: true, force: true });
        }
    });
});
