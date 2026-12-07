import escapeHtml from 'escape-html';
import { cities, itToEnCities, slugify } from './helpers.js';

export function generateCrawlerHtml({ isExplorePage, isHomePage, safeTitle, safeDesc, safeHost, lang }) {
    let staticHtml = `<div style="display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 100vh; font-family: sans-serif; padding: 20px; text-align: center; background-color: #f9fafb;">
        <h1 style="font-size: 1.8rem; font-weight: bold; color: #111827; margin-bottom: 10px;">${safeTitle}</h1>
        <p style="font-size: 1rem; color: #4b5563; max-width: 600px; line-height: 1.5;">${safeDesc}</p>`;

    if (isExplorePage) {
        const cityBaseUrl = `${safeHost}/${lang}/${lang === 'it' ? 'citta' : 'city'}/`;
        let linksHtml = `<nav aria-label="Elenco Città" style="margin-top: 20px; max-width: 800px; text-align: left;"><ul style="list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px;">`;
        for (const city of cities) {
            const enName = itToEnCities[city.toLowerCase()] || city.toLowerCase();
            const slug = slugify(lang === 'it' ? city.toLowerCase() : enName);
            linksHtml += `<li><a href="${cityBaseUrl}${encodeURIComponent(slug)}" style="color: #2563eb; text-decoration: none;">${escapeHtml(city)}</a></li>`;
        }
        linksHtml += '</ul></nav>';
        staticHtml += linksHtml;
    } else if (isHomePage) {
        staticHtml += `<nav aria-label="Esplora" style="margin-top: 15px;"><a href="${safeHost}/${lang}/${lang === 'it' ? 'esplora' : 'explore'}" style="color: #2563eb; text-decoration: underline;">${lang === 'it' ? 'Esplora Città' : 'Explore Cities'}</a></nav>`;
    }

    staticHtml += `</div>`;
    return staticHtml;
}

export function generateStationCrawlerHtml({ station, safeTitle, safeDesc }) {
    const pricesList = (station.priceList || []).map(p =>
        `<li><strong>${escapeHtml(p.fuelType)}</strong> (${p.isSelf ? 'Self' : 'Servito'}): €${Number(p.price).toFixed(3)}/L</li>`
    ).join('');

    return `<div style="display: flex; flex-direction: column; justify-content: center; align-items: center; min-height: 100vh; font-family: sans-serif; padding: 20px; text-align: center; background-color: #f9fafb;">
        <h1 style="font-size: 1.8rem; font-weight: bold; color: #111827; margin-bottom: 10px;">${safeTitle}</h1>
        <p style="font-size: 1rem; color: #4b5563; max-width: 600px; line-height: 1.5;">${safeDesc}</p>
        ${pricesList ? `<ul style="margin-top: 15px; list-style: none; padding: 0;">${pricesList}</ul>` : ''}
    </div>`;
}
