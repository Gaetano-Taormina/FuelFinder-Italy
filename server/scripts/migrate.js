/* oxlint-disable no-console */
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { openLocalDb } from '../db/sqliteClient.js';
import { initSchema } from '../services/sync/database.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });
dotenv.config();

async function migrate() {
    console.log('[INFO] Inizio migrazione schema database locale...');
    const client = openLocalDb(path.join(__dirname, '..'));

    try {
        await initSchema(client);
        console.log('[INFO] Migrazione completata con successo!');
    } catch (error) {
        console.error('[ERROR] Errore durante la migrazione:', error);
        process.exit(1);
    } finally {
        client.close();
    }
}

migrate();
