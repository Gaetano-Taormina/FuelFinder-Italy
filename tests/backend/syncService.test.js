/* oxlint-disable no-console */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createTestDb } from '../helpers/testDbFactory.js';
import { sync } from '../../server/services/sync/index.js';
import * as network from '../../server/services/sync/network.js';

describe('MIMIT Sync Service Integration', () => {
    let db;

    beforeEach(async () => {
        db = await createTestDb({ includeSyncMeta: true, seedDefault: false });
    });

    it('gracefully skips sync when MAINTENANCE_MODE is active', async () => {
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const checkUpdatesSpy = vi.spyOn(network, 'checkUpdates');
        process.env.MAINTENANCE_MODE = 'true';

        await sync(db);

        expect(checkUpdatesSpy).not.toHaveBeenCalled();
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Maintenance'));
        delete process.env.MAINTENANCE_MODE;
        warnSpy.mockRestore();
    });

    it('skips sync when MIMIT headers show data is already up to date', async () => {
        vi.spyOn(network, 'checkUpdates').mockResolvedValue({
            shouldUpdate: false,
            newLastModified: 'Wed, 28 Sep 2026 12:00:00 GMT'
        });
        const downloadFileSpy = vi.spyOn(network, 'downloadFile');

        const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
        await sync(db, 0, { showProgress: false, retryDelayMs: 10 });

        expect(network.checkUpdates).toHaveBeenCalled();
        expect(downloadFileSpy).not.toHaveBeenCalled();
        logSpy.mockRestore();
        vi.restoreAllMocks();
    });

    it('retries on failure up to configured attempts and throws when exhausted', async () => {
        vi.spyOn(network, 'checkUpdates').mockRejectedValue(new Error('MIMIT Server 503 Service Unavailable'));
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

        await expect(sync(db, 1, { retryDelayMs: 10 })).rejects.toThrow('MIMIT Server 503 Service Unavailable');

        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Retrying in'));
        warnSpy.mockRestore();
        errSpy.mockRestore();
        vi.restoreAllMocks();
    });
});
