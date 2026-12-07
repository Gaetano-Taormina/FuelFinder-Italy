import escapeHtml from 'escape-html';

export function generateMetadata({ isCityPage, isExplorePage, isHomePage, lang, displayFuel, cityCap, host, pathSegment, noIndex = false }) {
    let title = '';
    let desc = '';

    if (isCityPage) {
        title = lang === 'it'
            ? `FuelFinder Italia - Prezzi ${displayFuel} a ${cityCap}`
            : `FuelFinder Italy - Prices for ${displayFuel} in ${cityCap}`;

        desc = lang === 'it'
            ? `Trova i prezzi più bassi per ${displayFuel} a ${cityCap}. Mappa aggiornata in tempo reale con tutti i distributori.`
            : `Find the lowest prices for ${displayFuel} in ${cityCap}. Real-time map with all gas stations.`;
    } else if (isExplorePage) {
        title = lang === 'it'
            ? `FuelFinder Italia - Esplora Prezzi Benzina per Città`
            : `FuelFinder Italy - Explore Gas Prices by City`;

        desc = lang === 'it'
            ? `Elenco alfabetico di tutti i comuni italiani per scoprire le stazioni di servizio e i prezzi del carburante aggiornati in tempo reale.`
            : `Alphabetical list of all Italian municipalities to discover service stations and fuel prices updated in real time.`;
    } else if (isHomePage) {
        title = lang === 'it'
            ? `FuelFinder Italy - Prezzi ${displayFuel} in Tempo Reale`
            : `FuelFinder Italy - Real-time ${displayFuel} Prices`;

        desc = lang === 'it'
            ? `Trova i distributori di carburante più economici in Italia. Mappa interattiva con prezzi di ${displayFuel} aggiornati.`
            : `Find the cheapest fuel stations in Italy. Interactive map with updated ${displayFuel} prices.`;
    }

    const currentUrl = `${host}${pathSegment}`;
    return {
        title,
        desc,
        currentUrl,
        noIndex: Boolean(noIndex),
        safeTitle: escapeHtml(title),
        safeDesc: escapeHtml(desc),
        safeCurrentUrl: escapeHtml(currentUrl),
        safeHost: escapeHtml(host)
    };
}

export function generateStationMetadata({ station, lang, displayFuel, host, pathSegment }) {
    const stationName = station.name || station.brand || 'Distributore';
    const city = station.comune || '';
    const address = station.address || '';

    let title = '';
    let desc = '';

    if (displayFuel) {
        title = lang === 'it'
            ? `Prezzi ${displayFuel} - ${stationName} (${city})`
            : `Prices for ${displayFuel} - ${stationName} (${city})`;
    } else {
        title = lang === 'it'
            ? `${stationName} - ${address}, ${city} | Prezzi Carburante`
            : `${stationName} - ${address}, ${city} | Fuel Prices`;
    }

    desc = lang === 'it'
        ? `Prezzi carburante in tempo reale presso ${stationName} a ${city} (${address}). Confronta tariffe self e servito.`
        : `Real-time fuel prices at ${stationName} in ${city} (${address}). Compare self and full service rates.`;

    const currentUrl = `${host}${pathSegment}`;
    return {
        title,
        desc,
        currentUrl,
        noIndex: true, // Protezione crawl budget
        safeTitle: escapeHtml(title),
        safeDesc: escapeHtml(desc),
        safeCurrentUrl: escapeHtml(currentUrl),
        safeHost: escapeHtml(host)
    };
}
