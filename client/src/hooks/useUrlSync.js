import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../config/routes.js';
import { translateFuel } from '../utils/formatters';

// Keeps the i18n language in sync with the URL: reads the language from the
// route params (falling back to the pathname prefix), applies it to i18n and
// normalizes the URL when the route language is missing or invalid.
export function useUrlSync() {
    const { i18n } = useTranslation();
    const { lang, city, stationId, fuel } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const pathLang = location.pathname.startsWith('/en') ? 'en' : (location.pathname.startsWith('/it') ? 'it' : null);
        const currentRouteLang = lang || pathLang;

        const resolvedLang = (i18n.resolvedLanguage || 'it').split('-')[0]; // force 'it' instead of 'it-IT'
        const validLang = currentRouteLang && ['it', 'en'].includes(currentRouteLang) ? currentRouteLang : resolvedLang;

        if (validLang !== (i18n.resolvedLanguage || '').split('-')[0]) {
            i18n.changeLanguage(validLang);
        }

        if (currentRouteLang !== validLang) {
            let redirectPath = `/${validLang}`;
            if (city && stationId) {
                const citySegment = ROUTES[validLang]?.cityPrefix || ROUTES.it.cityPrefix;
                const stationSegment = ROUTES[validLang]?.stationPrefix || ROUTES.it.stationPrefix;
                redirectPath += `/${citySegment}/${city}/${stationSegment}/${stationId}`;
            } else if (city) {
                const pathSegment = ROUTES[validLang]?.cityPrefix || ROUTES.it.cityPrefix;
                redirectPath += `/${pathSegment}/${city}`;
            }
            if (fuel) {
                const translatedFuel = translateFuel(fuel.toLowerCase(), validLang).toLowerCase();
                redirectPath += `/${translatedFuel}`;
            }

            navigate(`${redirectPath}${location.search}`, { replace: true });
        }
    }, [lang, city, stationId, fuel, i18n.resolvedLanguage, navigate, i18n, location.pathname, location.search]);
}
