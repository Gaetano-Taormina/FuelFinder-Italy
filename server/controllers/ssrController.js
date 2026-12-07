/* oxlint-disable no-console */
import path from 'path';
import fs from 'fs';
import crypto from 'node:crypto';
import { trackStaticVisit } from '../middlewares/analytics.js';
import { StationRepository } from '../repositories/stationRepository.js';
import { seoService } from '../services/seoService.js';
import { 
    citySlugMap,
    itToEnCities, 
    enToItCities, 
    fuelToEn, 
    slugify, 
    getSafeHost,
    REGEX_EXPLORE,
    REGEX_CITY,
    REGEX_STATION,
    REGEX_HOME_LANG
} from '../services/seo/helpers.js';


function generateETag(content) {
    return `"${crypto.createHash('sha1').update(content).digest('base64url').slice(0, 16)}"`;
}

export class SsrController {
    constructor(dbProvider, stationRepoFactory = (db) => new StationRepository(db)) {
        this.dbProvider = dbProvider;
        this.stationRepoFactory = stationRepoFactory;
        // One repository per resolved db instance: survives db re-initialization
        // (healthcheck recovery) without rebuilding the repo on every request.
        this.stationRepos = new Map();
        this.htmlCache = new Map();
    }

    getIndexPath() {
        const clientDist = path.join(process.cwd(), 'client', 'dist', 'index.html');
        if (fs.existsSync(clientDist)) return clientDist;
        return path.join(process.cwd(), 'dist', 'index.html');
    }

    getDb() {
        return typeof this.dbProvider === 'function' ? this.dbProvider() : this.dbProvider;
    }

    getStationRepo() {
        const db = this.getDb();
        if (!db) return null;
        if (!this.stationRepos.has(db)) {
            this.stationRepos.set(db, this.stationRepoFactory(db));
        }
        return this.stationRepos.get(db);
    }

    clearCache() {
        this.htmlCache.clear();
    }

    async handleSsrRequest(req, res) {
        trackStaticVisit(req);

        const stationMatch = req.path.match(REGEX_STATION);
        const exploreMatch = !stationMatch && req.path.match(REGEX_EXPLORE);
        const cityMatch = !stationMatch && req.path.match(REGEX_CITY);
        const homeMatch = req.path === '/' ? null : (!stationMatch && req.path.match(REGEX_HOME_LANG));
        
        let candidate = '';
        if (stationMatch && stationMatch[6]) {
            candidate = stationMatch[6];
        } else if (cityMatch && cityMatch[4]) {
            candidate = cityMatch[4];
        } else if (homeMatch && homeMatch[2] && !exploreMatch && !cityMatch) {
            candidate = homeMatch[2];
        }
        
        const fuelKey = String(candidate).toLowerCase();
        const FUEL_ALIAS_MAP = {
            gasolio: 'Gasolio', diesel: 'Gasolio',
            gpl: 'GPL', lpg: 'GPL',
            metano: 'Metano', cng: 'Metano', methane: 'Metano',
            hvo: 'HVO',
            gnl: 'GNL', lng: 'GNL'
        };
        const rawFuel = FUEL_ALIAS_MAP[fuelKey] || 'Benzina';
        
        const lang = req.path.startsWith('/en') ? 'en' : 'it';
        const displayFuel = lang === 'en' ? fuelToEn[rawFuel] : rawFuel;
        
        const isHomePage = req.path === '/' || Boolean(homeMatch && !exploreMatch && !cityMatch && !stationMatch);

        if ((stationMatch || cityMatch || exploreMatch || isHomePage) && fs.existsSync(this.getIndexPath())) {
            let cacheKey = '';
            let cityCap = '';
            let station = null;

            if (stationMatch) {
                const stationId = parseInt(stationMatch[5], 10);
                const stationRepo = this.getStationRepo();
                if (stationRepo) {
                    station = await stationRepo.findStationById(stationId);
                }
                if (!station) {
                    return res.status(404).sendFile(this.getIndexPath());
                }
                cacheKey = `${lang}_station_${station.id}_${stationMatch[6] ? slugify(rawFuel) : 'all'}`;
            } else if (cityMatch) {
                const rawOriginalSlug = cityMatch[3];
                let originalSlug = rawOriginalSlug.toLowerCase();
                let citySlug = originalSlug;
                
                // Fallback ITA per ricerca in EN
                if (lang === 'en') {
                    citySlug = enToItCities[citySlug] || citySlug; 
                }
                
                const normalizedSlug = slugify(citySlug);
                const realCityObj = citySlugMap.get(normalizedSlug);
                
                if (!realCityObj) {
                    return res.status(404).sendFile(this.getIndexPath());
                }

                const canonicalItalianSlug = slugify(realCityObj);
                const expectedOriginalSlug = lang === 'en'
                    ? slugify(itToEnCities[canonicalItalianSlug] || canonicalItalianSlug)
                    : canonicalItalianSlug;
                if (decodeURIComponent(rawOriginalSlug) !== expectedOriginalSlug) {
                    const safeLang = lang === 'en' ? 'en' : 'it';
                    const safePrefix = safeLang === 'it' ? 'citta' : 'city';
                    return res.redirect(301, `/${safeLang}/${safePrefix}/${expectedOriginalSlug}`);
                }
                
                cityCap = realCityObj;
                cacheKey = `${lang}_${slugify(cityCap)}_${slugify(rawFuel)}`;
            } else if (exploreMatch) {
                cacheKey = `${lang}_esplora`;
            } else {
                cacheKey = `${lang}_home_${slugify(rawFuel)}`;
            }
            
            if (this.htmlCache.has(cacheKey)) {
                const cached = this.htmlCache.get(cacheKey);
                res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
                res.setHeader('ETag', cached.etag);

                if (req.headers && req.headers['if-none-match'] === cached.etag) {
                    return res.status(304).end();
                }
                return res.send(cached.html);
            }
            
            try {
                const indexPath = this.getIndexPath();
                const templateHtml = await fs.promises.readFile(indexPath, 'utf-8');
                const host = getSafeHost(req);

                let renderedHtml = '';

                if (station) {
                    const safeCitySlug = encodeURIComponent(slugify(station.comune));
                    const stationPrefix = lang === 'it' ? 'stazione' : 'station';
                    const cityPrefix = lang === 'it' ? 'citta' : 'city';
                    const fuelSegment = stationMatch[6] ? `/${encodeURIComponent(slugify(rawFuel))}` : '';
                    const safeStationPath = `/${lang}/${cityPrefix}/${safeCitySlug}/${stationPrefix}/${station.id}${fuelSegment}`;

                    const metadata = seoService.generateStationMetadata({
                        station,
                        lang,
                        displayFuel: stationMatch[6] ? displayFuel : null,
                        host,
                        pathSegment: safeStationPath
                    });

                    const crawlerHtml = seoService.generateStationCrawlerHtml({
                        station,
                        safeTitle: metadata.safeTitle,
                        safeDesc: metadata.safeDesc
                    });

                    const jsonLd = seoService.generateStationJsonLd({
                        station,
                        currentUrl: metadata.currentUrl,
                        host,
                        title: metadata.title,
                        desc: metadata.desc
                    });

                    renderedHtml = seoService.injectSeoIntoHtml(templateHtml, {
                        metadata,
                        crawlerHtml,
                        jsonLd
                    });
                } else {
                    let safePath = `/${lang}`;
                    if (cityMatch) {
                        safePath = `/${lang}/${lang === 'it' ? 'citta' : 'city'}/${encodeURIComponent(slugify(cityCap))}`;
                    } else if (exploreMatch) {
                        safePath = `/${lang}/${lang === 'it' ? 'esplora' : 'explore'}`;
                    }

                    let cityPrices = [];
                    const stationRepo = this.getStationRepo();
                    if (cityMatch && stationRepo) {
                        const enToItFuel = { 'petrol': 'Benzina', 'diesel': 'Gasolio', 'lpg': 'GPL', 'cng': 'Metano' };
                        const dbFuelQuery = enToItFuel[rawFuel.toLowerCase()] || rawFuel;
                        cityPrices = await stationRepo.findCityPricesForSeo(cityCap, dbFuelQuery);
                    }

                    const metadata = seoService.generateMetadata({
                        isCityPage: Boolean(cityMatch),
                        isExplorePage: Boolean(exploreMatch),
                        isHomePage,
                        lang,
                        displayFuel,
                        cityCap,
                        host,
                        pathSegment: safePath,
                        noIndex: Boolean(cityMatch && cityPrices.length === 0)
                    });

                    const crawlerHtml = seoService.generateCrawlerHtml({
                        isExplorePage: Boolean(exploreMatch),
                        isHomePage,
                        safeTitle: metadata.safeTitle,
                        safeDesc: metadata.safeDesc,
                        safeHost: metadata.safeHost,
                        lang
                    });

                    const jsonLd = seoService.generateJsonLd({
                        isCityPage: Boolean(cityMatch),
                        isExplorePage: Boolean(exploreMatch),
                        lang,
                        displayFuel,
                        cityCap,
                        currentUrl: metadata.currentUrl,
                        host,
                        title: metadata.title,
                        desc: metadata.desc,
                        cityPrices
                    });

                    renderedHtml = seoService.injectSeoIntoHtml(templateHtml, {
                        metadata,
                        crawlerHtml,
                        jsonLd
                    });
                }

                const etag = generateETag(renderedHtml);

                /* v8 ignore next 4 */
                if (this.htmlCache.size > 2000) {
                    const keys = Array.from(this.htmlCache.keys());
                    for (let i = 0; i < 1000; i++) this.htmlCache.delete(keys[i]);
                }
                this.htmlCache.set(cacheKey, { html: renderedHtml, etag });

                res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
                res.setHeader('ETag', etag);

                if (req.headers && req.headers['if-none-match'] === etag) {
                    return res.status(304).end();
                }

                return res.send(renderedHtml);
            /* v8 ignore start */
            } catch (e) {
                console.error("Errore durante l'iniezione SEO:", e);
            }
            /* v8 ignore stop */
        }

        // Fallback per tutte le rotte non gestite o 404
        const indexPath = this.getIndexPath();
        /* v8 ignore next */
        if (!fs.existsSync(indexPath)) return res.status(404).json({ error: 'Not Found' });
        return res.status(404).sendFile(indexPath);
    }
}
