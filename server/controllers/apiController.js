/* oxlint-disable no-console */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { getDailyStats } from '../middlewares/analytics.js';
import { validateStationsInput } from '../middlewares/apiValidator.js';
import { StationService } from '../services/stationService.js';
import { slugify } from '../services/seo/helpers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let cityDataCache = null;
let cityDataEtag = null;
let citySlugMap = null;
const getCityData = () => {
    if (!cityDataCache) {
        const citiesPath = path.join(__dirname, '..', 'data', 'cities.json');
        cityDataCache = JSON.parse(fs.readFileSync(citiesPath, 'utf8'));
        cityDataEtag = `"${crypto.createHash('md5').update(JSON.stringify(cityDataCache)).digest('hex')}"`;
        
        citySlugMap = new Map();
        for (const city of cityDataCache) {
            citySlugMap.set(slugify(city.name), city);
        }
    }
    return cityDataCache;
};

const CACHE_TTL = 15 * 60 * 1000; // 15 minuti
const MAX_CACHE_SIZE = 1000;
const apiCache = new Map();

// Finestra cache di 12 ore ancorata agli orologi: 00:00 e 12:00 ora italiana.
// Il contenuto pubblicato alle ~09:00 diventa stale al massimo entro 3 ore.
function getRomeOffsetMs(date) {
    const tzName = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Rome', timeZoneName: 'longOffset' })
        .formatToParts(date)
        .find(p => p.type === 'timeZoneName').value; // "GMT+01:00" | "GMT+02:00"
    const m = tzName.match(/GMT([+-])(\d{2}):(\d{2})/);
    /* v8 ignore next */
    const sign = m[1] === '-' ? -1 : 1;
    return sign * (Number(m[2]) * 60 + Number(m[3])) * 60000;
}

export function nextTwelveHourBoundary(now = new Date()) {
    const offsetMs = getRomeOffsetMs(now);
    const local = new Date(now.getTime() + offsetMs);
    const boundary = new Date(local);
    if (local.getUTCHours() < 12) {
        boundary.setUTCHours(12, 0, 0, 0);
    } else {
        boundary.setUTCHours(24, 0, 0, 0); // mezzanotte del giorno successivo
    }
    return new Date(boundary.getTime() - offsetMs);
}

// Helper per generare ETag deterministico e leggero
function generateETag(data) {
    const raw = JSON.stringify(data);
    return `"${crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16)}"`;
}

export class ApiController {
    constructor(db) {
        this.stationService = new StationService(db);
    }

    /* v8 ignore start */
    getStats = (req, res, next) => {
        try {
            const clientPasskey = req.headers ? req.headers['x-admin-passkey'] : undefined;
            const adminPasskey = process.env.ADMIN_PASSKEY;

            if (!clientPasskey || !adminPasskey || clientPasskey.length !== adminPasskey.length) {
                const err = new Error('Accesso Negato: Passkey mancante o di lunghezza non valida.');
                err.status = 403;
                err.expose = true;
                throw err;
            }

            if (!crypto.timingSafeEqual(Buffer.from(clientPasskey), Buffer.from(adminPasskey))) {
                const err = new Error('Accesso Negato: Passkey non valida.');
                err.status = 403;
                err.expose = true;
                throw err;
            }

            const dailyStats = getDailyStats();
            const report = {};
            for (const [date, data] of Object.entries(dailyStats)) {
                report[date] = {
                    visits: data.visits,
                    searches: data.searches,
                    uniqueUsers: data.uniqueIps ? data.uniqueIps.length : 0
                };
            }

            if (typeof res.setHeader === 'function') {
                res.setHeader('Cache-Control', 'no-store');
            }
            res.json(report);
        } catch (error) {
            next(error);
        }
    }
    /* v8 ignore stop */

    getStations = async (req, res, next) => {
        try {
            const validatedInput = validateStationsInput(req.query);
            const cacheKey = JSON.stringify(validatedInput);

            res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=900');

            if (apiCache.has(cacheKey)) {
                const cached = apiCache.get(cacheKey);
                if (Date.now() - cached.timestamp < CACHE_TTL) {
                    // Sposta in fondo per comportamento LRU
                    apiCache.delete(cacheKey);
                    apiCache.set(cacheKey, cached);

                    res.setHeader('ETag', cached.etag);
                    if (req.headers && req.headers['if-none-match'] === cached.etag) {
                        return res.status(304).end();
                    }
                    return res.json(cached.data);
                }
                apiCache.delete(cacheKey);
            }

            const results = await this.stationService.getStationsNearby(validatedInput);
            const etag = generateETag(results);

            if (apiCache.size >= MAX_CACHE_SIZE) {
                // Svuota metà della cache più vecchia quando si supera la soglia
                const keys = Array.from(apiCache.keys());
                for (let i = 0; i < Math.floor(keys.length / 2); i++) {
                    apiCache.delete(keys[i]);
                }
            }

            apiCache.set(cacheKey, { data: results, etag, timestamp: Date.now() });
            res.setHeader('ETag', etag);
            res.json(results);
        } catch (error) {
            next(error);
        }
    }

    getCities = (req, res, next) => {
        try {
            getCityData();
            const slug = req.query?.slug;

            if (slug) {
                const normalizedSlug = slugify(slug);
                const realCityObj = citySlugMap.get(normalizedSlug);
                res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
                if (realCityObj) {
                    return res.json({ valid: true, city: realCityObj });
                }
                return res.json({ valid: false });
            }


            res.setHeader('Cache-Control', 'public');
            res.setHeader('Expires', nextTwelveHourBoundary().toUTCString());
            /* v8 ignore next 3 */
            if (cityDataEtag) {
                res.setHeader('ETag', cityDataEtag);
            }
            if (req.headers && cityDataEtag && req.headers['if-none-match'] === cityDataEtag) {
                return res.status(304).end();
            }
            res.json(cityDataCache);
        } catch (error) {
            next(error);
        }
    }

    validateCity = (req, res, next) => {
        const slug = req.query?.slug;
        if (!slug) {
            return res.status(400).json({ error: 'Missing slug parameter' });
        }
        return this.getCities(req, res, next);
    }

    getStationById = async (req, res, next) => {
        try {
            const { id } = req.params;
            const parsedId = parseInt(id, 10);
            if (isNaN(parsedId) || parsedId <= 0) {
                return res.status(400).json({ error: 'ID stazione non valido' });
            }

            const station = await this.stationService.getStationById(parsedId);
            if (!station) {
                return res.status(404).json({ error: 'Stazione non trovata' });
            }

            res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=900');
            const etag = generateETag(station);
            res.setHeader('ETag', etag);

            if (req.headers && req.headers['if-none-match'] === etag) {
                return res.status(304).end();
            }

            res.json({ success: true, station });
        } catch (error) {
            next(error);
        }
    }
}
