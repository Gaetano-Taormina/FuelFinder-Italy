import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useStations } from '../context/StationsContext';
import { ROUTES } from '../config/routes.js';
import { slugify, translateFuel } from '../utils/formatters';
import { findNearestTrackedCity } from '../services/geocoding';

// When the user clicks the map or shares the GPS position, snaps to the
// tracked provincial capital closest to that point and navigates to its
// canonical city route, preserving query params (serviceType). No external
// geocoding request is needed: the tracked city list with coordinates comes
// from /api/cities and is cached client-side.
export function useReverseGeocode(currLang, fuelType) {
    const { userPos } = useStations();
    const navigate = useNavigate();
    const location = useLocation();
    const lastGeocodedPos = useRef(null);

    useEffect(() => {
        if (userPos && (userPos.type === 'click' || userPos.type === 'gps')) {
            const posKey = `${userPos.lat},${userPos.lng}`;
            if (lastGeocodedPos.current === posKey) return;

            let cancelled = false;

            (async () => {
                const nearest = await findNearestTrackedCity(userPos.lat, userPos.lng);
                if (!nearest || cancelled) return;

                const pathSegment = ROUTES[currLang]?.cityPrefix || ROUTES.it.cityPrefix;

                let urlFuel = currLang === 'en' ? translateFuel(fuelType, 'en') : fuelType;
                if (!urlFuel) urlFuel = currLang === 'en' ? 'petrol' : 'benzina';

                const newPath = `/${currLang}/${pathSegment}/${slugify(nearest.name)}/${urlFuel.toLowerCase()}`;

                const searchParams = new URLSearchParams(location.search);
                searchParams.delete('fuel');
                searchParams.delete('carburante');
                const finalSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';

                if (location.pathname !== newPath) {
                    lastGeocodedPos.current = posKey; // set before navigate to avoid double trigger
                    navigate(`${newPath}${finalSearch}`, { state: { preventRecenter: true } });
                } else {
                    lastGeocodedPos.current = posKey;
                }
            })();

            return () => { cancelled = true; };
        }
    }, [userPos, currLang, location.pathname, location.search, navigate, fuelType]);
}
