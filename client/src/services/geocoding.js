import { getApiUrl } from '../config/api';

export const enToItCities = {
    'rome': 'roma', 'milan': 'milano', 'naples': 'napoli', 'venice': 'venezia',
    'florence': 'firenze', 'turin': 'torino', 'genoa': 'genova', 'padua': 'padova',
    'syracuse': 'siracusa', 'mantua': 'mantova'
};

export async function getRealCityName(slug, lang) {
    let searchSlug = slug.toLowerCase();
    if (lang === 'en' && enToItCities[searchSlug]) {
        searchSlug = enToItCities[searchSlug];
    }
    try {
        const res = await fetch(getApiUrl(`/api/cities/validate?slug=${encodeURIComponent(searchSlug)}`));
        const data = await res.json();
        if (data.valid) {
            return data.city.name;
        }
    } catch {
        // Error ignored to keep console clean
    }
    return (slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase());
}

export async function geocodeCity(cityName) {
    try {
        const geocodeUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityName + ', Italia')}&email=contact@fuelfinder.it`;
        const res = await fetch(geocodeUrl);
        if (res && res.ok !== false) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
                const { lat, lon } = data[0];
                return { lat: parseFloat(lat), lng: parseFloat(lon) };
            }
        }
    } catch (err) {
        console.warn('[Geocoding] City search failed:', err?.message || err);
    }
    return null;
}

// The tracked city list comes from /api/cities (server-side cities.json,
// cached with ETag + Cache-Control), so every client can snap any map click
// to the closest tracked city without further network calls.
let trackedCitiesCache = null;

export async function getTrackedCities() {
    if (trackedCitiesCache) return trackedCitiesCache;
    try {
        const res = await fetch(getApiUrl('/api/cities'));
        if (res && res.ok !== false) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0 && typeof data[0].lat === 'number') {
                trackedCitiesCache = data;
                return data;
            }
        }
    } catch (err) {
        console.warn('[Geocoding] City list fetch failed:', err?.message || err);
    }
    return null;
}

const haversineKm = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Resolves the tracked provincial capital closest to the given point.
export async function findNearestTrackedCity(lat, lng) {
    const cities = await getTrackedCities();
    if (!cities) return null;

    let nearest = null;
    let bestDistance = Infinity;
    for (const city of cities) {
        const distance = haversineKm(lat, lng, city.lat, city.lng);
        if (distance < bestDistance) {
            bestDistance = distance;
            nearest = city;
        }
    }
    return nearest ? { ...nearest, distanceKm: bestDistance } : null;
}
