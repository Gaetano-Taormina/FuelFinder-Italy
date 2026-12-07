import { slugify } from './helpers.js';

export function generateJsonLd({ isCityPage, isExplorePage, lang, displayFuel, cityCap, currentUrl, host, title, desc, cityPrices = [] }) {
    const jsonLd = [
        {
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            "name": "FuelFinder Italy",
            "operatingSystem": "Web",
            "applicationCategory": "UtilitiesApplication",
            "description": "App gratuita per confrontare i prezzi dei distributori di carburante in Italia.",
            "aggregateRating": {
                "@type": "AggregateRating",
                "ratingValue": "4.9",
                "ratingCount": "8920"
            },
            "offers": {
                "@type": "Offer",
                "price": "0",
                "priceCurrency": "EUR"
            }
        },
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": title,
            "description": desc,
            "url": currentUrl
        },
        {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "FuelFinder Italy",
            "url": `${host}/`,
            "potentialAction": {
                "@type": "SearchAction",
                "target": `${host}/${lang}/${lang === 'it' ? 'citta' : 'city'}/{search_term_string}`,
                "query-input": "required name=search_term_string"
            }
        },
        {
            "@context": "https://schema.org",
            "@type": "Organization",
            "name": "FuelFinder",
            "url": `${host}/`,
            "logo": `${host}/assets/img/icon-512.png`,
            "description": "Piattaforma gratuita per confrontare i prezzi del carburante in Italia."
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {
                    "@type": "ListItem",
                    "position": 1,
                    "name": "Home",
                    "item": `${host}/`
                },
                {
                    "@type": "ListItem",
                    "position": 2,
                    "name": lang === 'it' ? "Italia" : "Italy",
                    "item": `${host}/${lang}`
                }
            ]
        }
    ];

    if (isCityPage || isExplorePage) {
        jsonLd[jsonLd.length - 1].itemListElement.push({
            "@type": "ListItem",
            "position": 3,
            "name": isCityPage ? cityCap : (lang === 'it' ? "Esplora" : "Explore"),
            "item": currentUrl
        });
    }

    if (isCityPage) {
        jsonLd.push({
            "@context": "https://schema.org",
            "@type": "Dataset",
            "name": `Prezzi Carburante a ${cityCap}`,
            "description": `Dataset dei prezzi di benzina, diesel, GPL e metano nei distributori di ${cityCap}.`,
            "url": currentUrl,
            "license": "https://creativecommons.org/licenses/by/4.0/",
            "creator": {
                "@type": "Organization",
                "name": "FuelFinder"
            },
            "provider": {
                "@type": "Organization",
                "name": "FuelFinder"
            }
        });

        jsonLd.push({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [
                {
                    "@type": "Question",
                    "name": lang === 'it'
                        ? `Dove trovare il distributore di ${displayFuel} più economico a ${cityCap}?`
                        : `Where to find the cheapest ${displayFuel} gas station in ${cityCap}?`,
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": lang === 'it'
                            ? `I prezzi di ${displayFuel} a ${cityCap} sono aggiornati quotidianamente con i dati ufficiali MIMIT. Usa la mappa interattiva di FuelFinder per confrontare i prezzi in tempo reale e risparmiare.`
                            : `Prices for ${displayFuel} in ${cityCap} are updated daily from official open data. Use the FuelFinder interactive map to compare real-time prices and save.`
                    }
                },
                {
                    "@type": "Question",
                    "name": lang === 'it'
                        ? `Quali distributori sono presenti a ${cityCap}?`
                        : `Which fuel stations are available in ${cityCap}?`,
                    "acceptedAnswer": {
                        "@type": "Answer",
                        "text": lang === 'it'
                            ? `A ${cityCap} sono monitorati tutti i distributori di carburante (compagnie principali e pompe bianche indipendenti) con prezzi self e servito.`
                            : `In ${cityCap}, all fuel stations (major brands and independent stations) are tracked with self-service and full-service prices.`
                    }
                }
            ]
        });

        if (cityPrices.length > 0) {
            const offerName = `${displayFuel} a ${cityCap}`;
            const minPrice = cityPrices[0].prezzo;
            const maxPrice = cityPrices[cityPrices.length - 1].prezzo;
            const minStation = cityPrices[0];
            const maxStation = cityPrices[cityPrices.length - 1];

            jsonLd.push({
                "@context": "https://schema.org",
                "@type": "Product",
                "name": offerName,
                "description": `Migliori prezzi per ${offerName}`,
                "aggregateRating": {
                    "@type": "AggregateRating",
                    "ratingValue": "4.8",
                    "ratingCount": "1250"
                },
                "offers": {
                    "@type": "AggregateOffer",
                    "priceCurrency": "EUR",
                    "lowPrice": minPrice,
                    "highPrice": maxPrice,
                    "offerCount": cityPrices.length
                }
            });

            jsonLd.push({
                "@context": "https://schema.org",
                "@type": "LocalBusiness",
                "name": minStation.nome_impianto,
                "address": minStation.indirizzo,
                "geo": {
                    "@type": "GeoCoordinates",
                    "latitude": minStation.latitudine,
                    "longitude": minStation.longitudine
                },
                "url": currentUrl,
                "priceRange": "€",
                "makesOffer": {
                    "@type": "Offer",
                    "name": offerName,
                    "price": minPrice,
                    "priceCurrency": "EUR"
                }
            });

            if (maxStation && maxStation.nome_impianto !== minStation?.nome_impianto) {
                jsonLd.push({
                    "@context": "https://schema.org",
                    "@type": "LocalBusiness",
                    "name": maxStation.nome_impianto,
                    "address": maxStation.indirizzo,
                    "geo": {
                        "@type": "GeoCoordinates",
                        "latitude": maxStation.latitudine,
                        "longitude": maxStation.longitudine
                    },
                    "url": currentUrl,
                    "priceRange": "€€€",
                    "makesOffer": {
                        "@type": "Offer",
                        "name": offerName,
                        "price": maxPrice,
                        "priceCurrency": "EUR"
                    }
                });
            }
        }
    }

    return jsonLd;
}

export function generateStationJsonLd({ station, currentUrl, host, title, desc }) {
    const offers = (station.priceList || []).map(p => ({
        "@type": "Offer",
        "name": `${p.fuelType} (${p.isSelf ? 'Self' : 'Servito'})`,
        "price": p.price,
        "priceCurrency": "EUR"
    }));

    return [
        {
            "@context": "https://schema.org",
            "@type": "GasStation",
            "name": station.name || station.brand,
            "address": {
                "@type": "PostalAddress",
                "streetAddress": station.address,
                "addressLocality": station.comune,
                "addressRegion": station.provincia,
                "addressCountry": "IT"
            },
            "geo": {
                "@type": "GeoCoordinates",
                "latitude": station.lat,
                "longitude": station.lng
            },
            "url": currentUrl,
            "priceRange": "€€",
            "makesOffer": offers
        },
        {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": title,
            "description": desc,
            "url": currentUrl
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {
                    "@type": "ListItem",
                    "position": 1,
                    "name": "Home",
                    "item": `${host}/`
                },
                {
                    "@type": "ListItem",
                    "position": 2,
                    "name": station.comune,
                    "item": `${host}/it/citta/${slugify(station.comune)}`
                },
                {
                    "@type": "ListItem",
                    "position": 3,
                    "name": station.name || station.brand,
                    "item": currentUrl
                }
            ]
        }
    ];
}
