import { describe, it, expect, vi, beforeEach } from 'vitest';

const citiesFixture = [
    { name: 'Roma', lat: 41.9028, lng: 12.4964 },
    { name: 'Napoli', lat: 40.8518, lng: 14.2681 },
    { name: 'Cagliari', lat: 39.2234, lng: 9.1217 },
    { name: 'Milano', lat: 45.4642, lng: 9.19 }
];

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

const isNearestUrl = (url) => String(url).includes('/api/cities/nearest');

describe('findNearestTrackedCity', () => {
    beforeEach(() => {
        mockFetch.mockReset();
        // Reset the module-level cache between tests
        vi.resetModules();
    });

    it('resolves the comune via the /api/cities/nearest endpoint', async () => {
        mockFetch.mockImplementation(async (url) => ({
            ok: true,
            json: async () => (isNearestUrl(url)
                ? { name: 'Roma', lat: 41.9028, lng: 12.4964, distanceKm: 1.2 }
                : citiesFixture)
        }));
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.8931, 12.4828); // Trastevere
        expect(nearest.name).toBe('Roma');
        expect(nearest.distanceKm).toBe(1.2);
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/api/cities/nearest?lat=41.8931&lng=12.4828'));
    });

    it('falls back to the provincial capitals list when the nearest endpoint is unavailable', async () => {
        mockFetch.mockImplementation(async (url) => {
            if (isNearestUrl(url)) return { ok: false };
            return { ok: true, json: async () => citiesFixture };
        });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.8931, 12.4828); // Trastevere
        expect(nearest.name).toBe('Roma');
        expect(nearest.distanceKm).toBeLessThan(5);

        const seaClick = await findNearestTrackedCity(39.1, 9.6);
        expect(seaClick.name).toBe('Cagliari');
    });

    it('caches the fallback city list and fetches it only once', async () => {
        mockFetch.mockImplementation(async (url) => {
            if (isNearestUrl(url)) return { ok: false };
            return { ok: true, json: async () => citiesFixture };
        });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        await findNearestTrackedCity(41.9, 12.5);
        await findNearestTrackedCity(40.8, 14.2);
        const listFetches = mockFetch.mock.calls.filter(([url]) => !isNearestUrl(url));
        expect(listFetches).toHaveLength(1);
    });

    it('returns null when both the endpoint and the city list fail', async () => {
        mockFetch.mockRejectedValue(new Error('network down'));
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        const nearest = await findNearestTrackedCity(41.9, 12.5);
        expect(nearest).toBeNull();
    });

    it('returns null when the fallback list response has no coordinates yet', async () => {
        mockFetch.mockImplementation(async (url) => {
            if (isNearestUrl(url)) return { ok: false };
            return { ok: true, json: async () => [{ name: 'Roma' }] }; // old format without lat/lng
        });
        const { findNearestTrackedCity } = await import('../../../client/src/services/geocoding');

        mockFetch.mockImplementation(async (url) => {
            if (isNearestUrl(url)) return { ok: false };
            return { ok: true, json: async () => [] };
        });
        expect(await findNearestTrackedCity(41.9, 12.5)).toBeNull();

        mockFetch.mockImplementation(async (url) => {
            if (isNearestUrl(url)) return { ok: false };
            return { ok: false };
        });
        expect(await findNearestTrackedCity(41.9, 12.5)).toBeNull();

        mockFetch.mockRejectedValueOnce('raw-err');
        expect(await findNearestTrackedCity(41.9, 12.5)).toBeNull();
    });
});

describe('getRealCityName and geocodeCity', () => {
    beforeEach(() => {
        mockFetch.mockReset();
        vi.resetModules();
    });

    it('resolves valid city names with EN-to-IT mapping and falls back on error/invalid', async () => {
        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ valid: true, city: { name: 'Roma' } }) });
        const { getRealCityName } = await import('../../../client/src/services/geocoding');
        expect(await getRealCityName('rome', 'en')).toBe('Roma');
        expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('slug=roma'));

        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => ({ valid: false }) });
        expect(await getRealCityName('verona', 'it')).toBe('Verona');

        mockFetch.mockRejectedValueOnce(new Error('timeout'));
        expect(await getRealCityName('torino', 'it')).toBe('Torino');
    });

    it('geocodes city via Nominatim and handles empty or failed responses', async () => {
        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [{ lat: '41.9', lon: '12.5' }] });
        const { geocodeCity } = await import('../../../client/src/services/geocoding');
        expect(await geocodeCity('Roma')).toEqual({ lat: 41.9, lng: 12.5 });

        mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [] });
        expect(await geocodeCity('Nowhere')).toBeNull();

        mockFetch.mockResolvedValueOnce({ ok: false });
        expect(await geocodeCity('Roma')).toBeNull();

        mockFetch.mockRejectedValueOnce('raw-err');
        expect(await geocodeCity('Roma')).toBeNull();
    });
});
