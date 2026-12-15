import { createContext, useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import { useSearchParams, useParams, useNavigate } from 'react-router-dom';
import useSWR from 'swr';
import { registerWebMcpTools } from '../services/webMcpService';
import { getApiUrl } from '../config/api';
import { isMaintenanceActive } from '../config/maintenance';
import { getStationPath } from '../config/routes';
import { slugify, translateFuel } from '../utils/formatters';

const StationsContext = createContext();

// oxlint-disable-next-line react/only-export-components
export const useStations = () => useContext(StationsContext);

const fetcher = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Network response was not ok');
  if (res.headers && typeof res.headers.get === 'function') {
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.includes('application/json')) {
      throw new Error('Expected JSON response but received: ' + contentType);
    }
  }
  return res.json();
};

export const StationsProvider = ({ children }) => {
  const [searchParams] = useSearchParams();
  const { fuel, city } = useParams();
  const navigate = useNavigate();



  // Fallback to query params just in case old links are used
  const rawFuel = fuel || searchParams.get('fuel') || searchParams.get('carburante');
  const initialFuel = rawFuel
    ? translateFuel(rawFuel, 'it').replace(/^./, (firstLetter) => firstLetter.toUpperCase())
    : 'Benzina';

  // Filters State
  const [locationStr, setLocationStr] = useState('');
  const [radius, setRadius] = useState(5);
  const [fuelType, setFuelTypeInternal] = useState(initialFuel);
  const [serviceType, setServiceType] = useState('1'); // '1' = self, '0' = served, 'entrambi' = both

  // Sync state if URL changes (e.g. back button)
  if (initialFuel !== fuelType) {
    setFuelTypeInternal(initialFuel);
  }

  const setFuelType = useCallback((type) => {
    setFuelTypeInternal(type);
    
    // Check current language from pathname
    const isEn = window.location.pathname.startsWith('/en');
    const urlFuel = isEn ? translateFuel(type, 'en') : type;
    const currentLang = isEn ? 'en' : 'it';
    
    // Reconstruct the path with the new fuel
    let newPath = `/${currentLang}`;
    if (city) {
       newPath += `/${isEn ? 'city' : 'citta'}/${city}`;
    }
    
    // Clean old query params if any
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('carburante');
    newParams.delete('fuel');
    
    // the new route structure includes fuel at the end
    navigate(`${newPath}/${urlFuel.toLowerCase()}?${newParams.toString()}`, { replace: true });
  }, [navigate, searchParams, city]);

  // Map and user location state
  const [userPos, setUserPos] = useState(null); // { lat, lng }
  
  // Selected Station State
  const [selectedStation, setSelectedStationInternal] = useState(null);
  const [routeData, setRouteData] = useState(null);

  // Id of the station the user selected by clicking its map marker (or list
  // row). Used to distinguish a live click from a direct URL load, so the
  // page never yanks the map away from the user after a click.
  const clickedStationIdRef = useRef(null);

  const setSelectedStation = useCallback((station, fromClick = false) => {
    if (fromClick && station?.id != null) {
      clickedStationIdRef.current = station.id;
    }
    setSelectedStationInternal(station);
    if (!station) setRouteData(null);

    // Reflect the selection in the address bar so every station has a
    // shareable URL (deselect keeps the current page URL untouched).
    // Falls back to the station's comune when no city is in the URL
    // (e.g. home or GPS mode without a resolved city yet).
    if (station?.id) {
      const citySlug = city || slugify(station.comune || '');
      if (citySlug) {
        const lang = window.location.pathname.startsWith('/en') ? 'en' : 'it';
        const urlFuel = lang === 'en' ? translateFuel(fuelType, 'en') : fuelType;
        navigate(getStationPath(lang, citySlug, station.id, urlFuel), { replace: true });
      }
    }
  }, [city, fuelType, navigate]);

  // SWR Fetch for Stations (Caching & Optimistic UI, disabilitato in manutenzione)
  const stationsUrl = (userPos && !isMaintenanceActive()) 
    ? getApiUrl(`/api/stations?lat=${userPos.lat}&lng=${userPos.lng}&radius=${radius}&fuelType=${encodeURIComponent(fuelType)}&serviceType=${serviceType}`)
    : null;

  const { data: stationsData, error, isLoading, isValidating, mutate: refreshStations } = useSWR(stationsUrl, fetcher, {
    keepPreviousData: true, // Optimistic UI
    revalidateOnFocus: false,
    dedupingInterval: 10000,
    errorRetryCount: 5,
    errorRetryInterval: 4000
  });

  const stations = useMemo(() => stationsData?.stations || (Array.isArray(stationsData) ? stationsData : []), [stationsData]);
  const totalStations = stationsData?.totalCount || stations.length || 0;
  
  // Utilizza isValidating per skeleton non distruttivo in background
  const loading = isLoading;
  const isFetchingBackground = isValidating && !isLoading;

  // Fetch route when a station is selected
  useEffect(() => {
    if (!selectedStation || !userPos || (Math.abs(userPos.lat - selectedStation.lat) < 0.0001 && Math.abs(userPos.lng - selectedStation.lng) < 0.0001)) {
        // oxlint-disable-next-line react/set-state-in-effect
        setRouteData(null);
        return;
    }

    const abortController = new AbortController();
    let cancelled = false;
    let didTimeout = false;
    const timeout = (() => {
      let timeoutId;
      const promise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          didTimeout = true;
          abortController.abort();
          reject(new Error('OSRM_TIMEOUT'));
        }, 3500);
      });
      return { id: timeoutId, promise };
    })();

    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${userPos.lng},${userPos.lat};${selectedStation.lng},${selectedStation.lat}?overview=full&geometries=geojson`;
        
        const data = await Promise.race([
          (async () => {
            const res = await fetch(url, { signal: abortController.signal });
            return res && res.ok ? res.json() : null;
          })(),
          timeout.promise
        ]);

        if (data && data.routes && data.routes.length > 0) {
          if (cancelled) return;
          setRouteData({
            geometry: data.routes[0].geometry,
            distance: data.routes[0].distance,
            duration: data.routes[0].duration,
            isFallback: false
          });
          return;
        }
      } catch (err) {
        if (cancelled || (err.name === 'AbortError' && !didTimeout)) {
          return;
        }
        // oxlint-disable-next-line no-console
        console.error('OSRM Fetch Error:', err);
      } finally {
        clearTimeout(timeout.id);
      }

      if (cancelled) return;

      // Graceful fallback: calculate straight-line Haversine route
      const R = 6371000;
      const dLat = (selectedStation.lat - userPos.lat) * (Math.PI / 180);
      const dLng = (selectedStation.lng - userPos.lng) * (Math.PI / 180);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(userPos.lat * Math.PI / 180) * Math.cos(selectedStation.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      const distMeters = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const durationSec = Math.round((distMeters / 1000 / 45) * 3600);
      setRouteData({
        geometry: {
          type: 'LineString',
          coordinates: [
            [userPos.lng, userPos.lat],
            [selectedStation.lng, selectedStation.lat]
          ]
        },
        distance: distMeters,
        duration: durationSec,
        isFallback: true
      });
    };
    fetchRoute();

    return () => {
      cancelled = true;
      clearTimeout(timeout.id);
      abortController.abort();
    };
  }, [selectedStation, userPos]);


  const handleNavigation = useCallback((station) => {
    if (!station || typeof station.lat !== 'number' || typeof station.lng !== 'number') return;
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isAndroid = /Android/.test(navigator.userAgent);
    const stationName = encodeURIComponent(station.brand || station.name || 'Distributore');

    // Avoid passing origin if userPos is identical to station (e.g. opened directly from station URL)
    const isDifferentOrigin = userPos && 
      (Math.abs(userPos.lat - station.lat) > 0.0001 || Math.abs(userPos.lng - station.lng) > 0.0001) &&
      userPos.type !== 'station';

    if (isAndroid) {
      // Trigger native Android App Chooser (Google Maps, Waze, etc.)
      window.location.href = `geo:${station.lat},${station.lng}?q=${station.lat},${station.lng}(${stationName})`;
    } else if (isIOS) {
      // Trigger native Apple Maps navigation on iOS with start (saddr) only if distinct origin
      const saddr = isDifferentOrigin ? `&saddr=${userPos.lat},${userPos.lng}` : '';
      window.location.href = `maps://?daddr=${station.lat},${station.lng}${saddr}&q=${stationName}`;
    } else {
      // Desktop / Web: open Google Maps Directions (omit origin if same location so Maps uses device GPS)
      const originParam = isDifferentOrigin ? `&origin=${userPos.lat},${userPos.lng}` : '';
      window.open(`https://www.google.com/maps/dir/?api=1${originParam}&destination=${station.lat},${station.lng}`, '_blank');
    }
  }, [userPos]);

  // Registrazione strumenti WebMCP per agenti AI nativi (Chrome 146+)
  useEffect(() => {
    registerWebMcpTools({
      onSearchLocation: async (loc) => {
        setLocationStr(loc);
        return { location: loc };
      },
      onSetFuel: (f) => setFuelType(f),
      onSetRadius: (r) => setRadius(r),
      onSetService: (s) => setServiceType(s),
      onNavigateStation: (st) => handleNavigation(st)
    });
  }, [setFuelType, handleNavigation, setRadius, setServiceType, setLocationStr]);

  const contextValue = useMemo(() => ({
      stations, totalStations,
      loading, isFetchingBackground, error, refreshStations,
      locationStr, setLocationStr,
      radius, setRadius,
      fuelType, setFuelType,
      serviceType, setServiceType,
      userPos, setUserPos,
      selectedStation, setSelectedStation,
      clickedStationIdRef,
      routeData,
      handleNavigation
  }), [
      stations, totalStations, loading, isFetchingBackground, error, refreshStations,
      locationStr, radius, fuelType, serviceType, userPos, selectedStation, routeData,
      setFuelType, handleNavigation, setSelectedStation
  ]);

  return (
    <StationsContext.Provider value={contextValue}>
      {children}
    </StationsContext.Provider>
  );
};
