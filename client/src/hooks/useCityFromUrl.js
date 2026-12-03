import { useEffect } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useStations } from '../context/StationsContext';
import { getRealCityName, geocodeCity } from '../services/geocoding';

// When a city route is open (and no station is selected), resolves the city
// name through the validation API, fills the search field and centers the map
// on the geocoded coordinates, unless navigation asked to skip recentering.
export function useCityFromUrl(currLang) {
    const { city, stationId } = useParams();
    const { setLocationStr, setUserPos } = useStations();
    const location = useLocation();

    useEffect(() => {
        if (city && !stationId) {
            let cancelled = false;
            getRealCityName(city, currLang).then(cityName => {
                if (cancelled) return;
                setLocationStr(cityName);

                if (location.state && location.state.preventRecenter) {
                    return;
                }

                geocodeCity(cityName).then(coords => {
                    if (!cancelled && coords) {
                        setUserPos(coords);
                    }
                });
            });
            return () => { cancelled = true; };
        }
    }, [city, stationId, setLocationStr, setUserPos, location.state, currLang]);
}
