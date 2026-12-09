import { generateMetadata, generateStationMetadata } from './seo/metadata.js';
import { generateCrawlerHtml, generateStationCrawlerHtml } from './seo/crawlerHtml.js';
import { generateJsonLd, generateStationJsonLd } from './seo/jsonLd.js';
import { injectSeoIntoHtml } from './seo/injectSeo.js';

/**
 * Facade over the `seo/` modules: keeps the single public API used by
 * SsrController and the test suite while each concern lives in its own module.
 */
export class SeoService {
    generateMetadata(options) {
        return generateMetadata(options);
    }

    generateStationMetadata(options) {
        return generateStationMetadata(options);
    }

    generateCrawlerHtml(options) {
        return generateCrawlerHtml(options);
    }

    generateStationCrawlerHtml(options) {
        return generateStationCrawlerHtml(options);
    }

    generateJsonLd(options) {
        return generateJsonLd(options);
    }

    generateStationJsonLd(options) {
        return generateStationJsonLd(options);
    }

    injectSeoIntoHtml(templateHtml, payload) {
        return injectSeoIntoHtml(templateHtml, payload);
    }
}

export const seoService = new SeoService();
