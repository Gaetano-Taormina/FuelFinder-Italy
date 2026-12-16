/* oxlint-disable no-console */
import { describe, it, expect, beforeAll, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { ApiController, nextTwelveHourBoundary } from '../../server/controllers/apiController.js';

let app;

beforeAll(() => {
    app = express();
    app.use(express.json());
    
    const controller = new ApiController({});

    app.get('/api/cities', controller.getCities);
    app.get('/api/cities/validate', controller.validateCity);
    app.get('/api/cities/nearest', controller.getNearestCity);
});

describe('Backend Server API - Cities', () => {
    it('returns list of cities and supports ETag 304 caching', async () => {
        const res = await request(app).get('/api/cities');
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThan(0);
        
        const etag = res.headers['etag'];
        expect(etag).toBeDefined();

        const res304 = await request(app).get('/api/cities').set('If-None-Match', etag);
        expect(res304.status).toBe(304);
    });

    it('returns 400 if slug parameter is missing on /api/cities/validate', async () => {
        const res = await request(app).get('/api/cities/validate');
        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Missing slug parameter');
    });

    it('handles internal errors in getCities and validateCity via next()', async () => {
        const { ApiController } = await import('../../server/controllers/apiController.js');
        const controller = new ApiController({});
        
        const req = { query: { slug: 'roma' } };
        const res = { setHeader: vi.fn(), json: () => { throw new Error('Simulated error'); } };
        const next1 = vi.fn();
        const next2 = vi.fn();
        
        controller.getCities({}, res, next1);
        expect(next1).toHaveBeenCalled();

        controller.validateCity(req, res, next2);
        expect(next2).toHaveBeenCalled();
    });

    it('validates an existing city successfully', async () => {
        const res = await request(app).get('/api/cities/validate?slug=roma');
        expect(res.status).toBe(200);
        expect(res.body.valid).toBe(true);
        expect(res.body.city.name).toBe('Roma');
    });

    it('correctly handles case variations for city slugs', async () => {
        const res = await request(app).get('/api/cities/validate?slug=RoMa');
        expect(res.status).toBe(200);
        expect(res.body.valid).toBe(true);
        expect(res.body.city.name).toBe('Roma');
    });

    it('returns valid=false for non-existent city slug', async () => {
        const res = await request(app).get('/api/cities/validate?slug=cittainventata123');
        expect(res.status).toBe(200);
        expect(res.body.valid).toBe(false);
    });

    it('supports direct query via /api/cities?slug=roma', async () => {
        const res = await request(app).get('/api/cities?slug=roma');
        expect(res.status).toBe(200);
        expect(res.body.valid).toBe(true);
        expect(res.body.city.name).toBe('Roma');

        const resInvalid = await request(app).get('/api/cities?slug=invalid-city');
        expect(resInvalid.status).toBe(200);
        expect(resInvalid.body.valid).toBe(false);

        const controller = new ApiController({});
        const resMock = { status: vi.fn().mockReturnThis(), json: vi.fn() };
        controller.validateCity({}, resMock, vi.fn());
        expect(resMock.status).toHaveBeenCalledWith(400);
    });

    it('serves /api/cities with an Expires header on a 12h boundary (00:00/12:00 Europe/Rome)', async () => {
        const res = await request(app).get('/api/cities');
        expect(res.headers['expires']).toBeDefined();
        const expires = new Date(res.headers['expires']);
        const expiresRomeHour = Number(
            new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: 'numeric', hour12: false })
                .formatToParts(expires).find(p => p.type === 'hour').value
        );
        expect([0, 12]).toContain(expiresRomeHour % 24);
    });
});

describe('GET /api/cities/nearest', () => {
    const fakeDb = {
        execute: async () => ({
            rows: [
                { name: 'LUCCA', province: 'LUCCA', lat: 43.8438, lng: 10.5027, stations: 12 },
                { name: 'PISA', province: 'PISA', lat: 43.7167, lng: 10.4000, stations: 8 }
            ]
        })
    };

    it('returns 400 when lat/lng are missing or invalid', async () => {
        const nearestApp = express();
        const controller = new ApiController(fakeDb);
        nearestApp.get('/api/cities/nearest', controller.getNearestCity);

        const missing = await request(nearestApp).get('/api/cities/nearest');
        expect(missing.status).toBe(400);

        const invalid = await request(nearestApp).get('/api/cities/nearest?lat=abc&lng=10');
        expect(invalid.status).toBe(400);

        const outOfRange = await request(nearestApp).get('/api/cities/nearest?lat=999&lng=10');
        expect(outOfRange.status).toBe(400);
    });

    it('returns the real comune closest to the clicked point', async () => {
        const nearestApp = express();
        const controller = new ApiController(fakeDb);
        nearestApp.get('/api/cities/nearest', controller.getNearestCity);

        // Click just outside Lucca's centre: much closer to Lucca than Pisa
        const res = await request(nearestApp).get('/api/cities/nearest?lat=43.85&lng=10.51');
        expect(res.status).toBe(200);
        expect(res.body.name).toBe('Lucca');
        expect(res.body.province).toBe('Lucca');
        expect(res.body.distanceKm).toBeLessThan(2);
    });

    it('returns 503 when the DB is unavailable', async () => {
        const nearestApp = express();
        const controller = new ApiController({});
        nearestApp.get('/api/cities/nearest', controller.getNearestCity);

        const res = await request(nearestApp).get('/api/cities/nearest?lat=43.85&lng=10.51');
        expect(res.status).toBe(503);
    });
});

describe('nextTwelveHourBoundary', () => {
    it('returns 12:00 Europe/Rome for a morning instant (summer, UTC+2)', () => {
        // 2025-07-15T09:00:00Z = 11:00 a Roma → scade alle 12:00 locali = 10:00Z
        const boundary = nextTwelveHourBoundary(new Date('2025-07-15T09:00:00Z'));
        expect(boundary.toISOString()).toBe('2025-07-15T10:00:00.000Z');
    });

    it('returns next 00:00 Europe/Rome for an afternoon instant (summer, UTC+2)', () => {
        // 2025-07-15T13:00:00Z = 15:00 a Roma → scade a mezzanotte locali = 22:00Z
        const boundary = nextTwelveHourBoundary(new Date('2025-07-15T13:00:00Z'));
        expect(boundary.toISOString()).toBe('2025-07-15T22:00:00.000Z');
    });

    it('handles the winter offset (UTC+1)', () => {
        // 2025-01-15T10:00:00Z = 11:00 a Roma → scade alle 12:00 locali = 11:00Z
        const boundary = nextTwelveHourBoundary(new Date('2025-01-15T10:00:00Z'));
        expect(boundary.toISOString()).toBe('2025-01-15T11:00:00.000Z');
    });
});
