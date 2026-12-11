import { describe, it, expect, vi, beforeEach } from 'vitest';

const citiesFixture = [
    { name: 'Roma', lat: 41.9028, lng: 12.4964 },
    { name: 'Napoli', lat: 40.8518, lng: 14.2681 },
    { name: 'Cagliari', lat: 39.2234, lng: 9.1217 },
    { name: 'Milano', lat: 45.4642, lng: 9.19 }
];

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

describe('findNearestTrackedCity', () => {
    beforeEach(() => {
        mockFetch.mockReset();
        // Reset the module-level cache between tests
        vi.resetModules();
    });

    it('snaps a click inside Rome to Roma, not to other capitals', async () => {
        mockFetch.mockResolvedValue({ ok: true, json: async () => citiesFixture });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.8931, 12.4828); // Trastevere
        expect(nearest.name).toBe('Roma');
        expect(nearest.distanceKm).toBeLessThan(5);
    });

    it('snaps a sea click off Sardinia to Cagliari', async () => {
        mockFetch.mockResolvedValue({ ok: true, json: async () => citiesFixture });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(39.1, 9.6);
        expect(nearest.name).toBe('Cagliari');
    });

    it('caches the city list and fetches it only once', async () => {
        mockFetch.mockResolvedValue({ ok: true, json: async () => citiesFixture });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        await findNearestTrackedCity(41.9, 12.5);
        await findNearestTrackedCity(40.8, 14.2);
        expect(mockFetch).toHaveBeenCalledTimes(1);
    });

    it('returns null when the city list request fails', async () => {
        mockFetch.mockRejectedValue(new Error('network down'));
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.9, 12.5);
        expect(nearest).toBeNull();
    });

    it('returns null when the server response has no coordinates yet', async () => {
        mockFetch.mockResolvedValue({
            ok: true,
            json: async () => [{ name: 'Roma' }] // old format without lat/lng
        });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.9, 12.5);
        expect(nearest).toBeNull();
    });
});
