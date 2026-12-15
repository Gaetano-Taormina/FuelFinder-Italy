import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Resolves the directory that hosts the local SQLite snapshot.
 *
 * Priority:
 *  1. DATA_DIR environment variable (explicit, e.g. /app/data on Render)
 *  2. baseDir (the app directory), when it is actually writable
 *  3. a dedicated subdirectory of the OS temp folder as last resort
 *
 * The fallback exists because containers commonly run as a non-root user
 * with a root-owned WORKDIR (e.g. Render Docker services): writing the
 * downloaded database next to the app bundle then fails with EACCES.
 * @param {string} baseDir - Default directory (usually the server directory).
 * @returns {string} A directory guaranteed to be usable for the database file.
 */
export function resolveDbDir(baseDir) {
    const configured = process.env.DATA_DIR;
    if (configured && configured.trim() !== '') {
        return configured;
    }
    try {
        fs.accessSync(baseDir, fs.constants.W_OK);
        return baseDir;
    } catch {
        const tempDir = path.join(os.tmpdir(), 'fuelfinder-data');
        fs.mkdirSync(tempDir, { recursive: true });
        return tempDir;
    }
}
