/* oxlint-disable no-console */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import { securityHeaders, shouldSkipRateLimit } from '../../server/middlewares/security.js';

describe('Security Middlewares', () => {
    beforeEach(() => {
        delete process.env.RATE_LIMIT_MAX;
        delete process.env.RATE_LIMIT_WINDOW_MS;
    });

    afterEach(() => {
        delete process.env.RATE_LIMIT_MAX;
        delete process.env.RATE_LIMIT_WINDOW_MS;
        vi.resetModules();
    });

    it('sets all security headers on response', () => {
        const headers = {};
        const req = {};
        const res = {
            setHeader: vi.fn((key, value) => { headers[key] = value; }),
            removeHeader: vi.fn()
        };
        const next = vi.fn();

        securityHeaders(req, res, next);

        expect(res.setHeader).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
        expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
        expect(res.setHeader).toHaveBeenCalledWith('Strict-Transport-Security', expect.stringContaining('max-age'));
        expect(res.removeHeader).toHaveBeenCalledWith('X-Powered-By');
        expect(next).toHaveBeenCalled();
    });

    it('shouldSkipRateLimit skips verified search engine bots', () => {
        const reqBot = { headers: { 'user-agent': 'Googlebot/2.1' } };
        expect(shouldSkipRateLimit(reqBot)).toBe(true);

        const reqBing = { headers: { 'user-agent': 'Mozilla/5.0 (compatible; bingbot/2.0)' } };
        expect(shouldSkipRateLimit(reqBing)).toBe(true);

        const reqUser = { headers: { 'user-agent': 'Mozilla/5.0 Chrome/120' } };
        expect(shouldSkipRateLimit(reqUser)).toBe(false);

        const reqNoAgent = { headers: {} };
        expect(shouldSkipRateLimit(reqNoAgent)).toBe(false);
    });

    it('rateLimiter returns 429 with RateLimit headers after limit and skips Googlebot', async () => {
        process.env.RATE_LIMIT_MAX = '2';
        process.env.RATE_LIMIT_WINDOW_MS = '60000';
        vi.resetModules();
        const { rateLimiter: freshRateLimiter } = await import('../../server/middlewares/security.js');

        const app = express();
        app.use(freshRateLimiter);
        app.get('/', (_req, res) => {
            res.status(200).json({ ok: true });
        });

        await supertest(app).get('/').set('User-Agent', 'Mozilla/5.0 TestRunner').expect(200);
        await supertest(app).get('/').set('User-Agent', 'Mozilla/5.0 TestRunner').expect(200);

        const limited = await supertest(app).get('/').set('User-Agent', 'Mozilla/5.0 TestRunner');
        expect(limited.status).toBe(429);
        expect(Object.keys(limited.headers).some((header) => header.startsWith('ratelimit-'))).toBe(true);

        const botRes = await supertest(app)
            .get('/')
            .set('User-Agent', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
            .expect(200);
        expect(botRes.body).toEqual({ ok: true });
    });
});
