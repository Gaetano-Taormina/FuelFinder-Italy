import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StationsProvider, useStations } from './context/StationsContext';
import Header from './components/Header';
import Footer from './components/Footer';
import SearchPanel from './components/SearchPanel';
import Loader from './components/Loader';
import Tooltip from './components/Tooltip';
import { Suspense, lazy } from 'react';

import RoutePanel from './components/RoutePanel';
import StationTable from './components/StationTable';
import Maintenance from './components/Maintenance';
import { ROUTES } from './config/routes.js';
import { getApiUrl } from './config/api';
import { isMaintenanceActive } from './config/maintenance';
import { translateFuel } from './utils/formatters';
import { getRealCityName, enToItCities } from './services/geocoding';
import { useUrlSync } from './hooks/useUrlSync';
import { useCityFromUrl } from './hooks/useCityFromUrl';
import { useReverseGeocode } from './hooks/useReverseGeocode';
const MapArea = lazy(() => import('./components/MapArea'));

const MapLoadingSkeleton = () => (
    <div className="w-full h-[55vh] md:h-150 rounded-[30px] border-4 border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-800 animate-pulse mb-8 md:mb-0"></div>
);

const MapWaitingSkeleton = () => (
    <div className="w-full h-[55vh] md:h-150 rounded-[30px] border-4 border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-800 mb-8 md:mb-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-400 border-t-blue-500 rounded-full animate-spin"></div>
    </div>
);

function LayoutContent() {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { stations, fuelType, setUserPos, userPos, setSelectedStation, clickedStationIdRef } = useStations();
    const [viewMode, setViewMode] = useState('map');
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark');
    const [mapInteractive, setMapInteractive] = useState(false);

    const { city, stationId } = useParams();
    const currLang = (i18n.resolvedLanguage || 'it').split('-')[0];

    useCityFromUrl(currLang);
    useReverseGeocode(currLang, fuelType);

    useEffect(() => {
        const handleInteraction = () => setMapInteractive(true);
        window.addEventListener('scroll', handleInteraction, { once: true, passive: true });
        window.addEventListener('mousemove', handleInteraction, { once: true, passive: true });
        window.addEventListener('touchstart', handleInteraction, { once: true, passive: true });
        window.addEventListener('click', handleInteraction, { once: true, passive: true });
        window.addEventListener('keydown', handleInteraction, { once: true, passive: true });
        
        return () => {
            window.removeEventListener('scroll', handleInteraction);
            window.removeEventListener('mousemove', handleInteraction);
            window.removeEventListener('touchstart', handleInteraction);
            window.removeEventListener('click', handleInteraction);
            window.removeEventListener('keydown', handleInteraction);
        };
    }, []);

    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const itFuel = translateFuel(fuelType || 'Benzina', 'it');
        const displayEnFuel = translateFuel(itFuel, 'en');

        if (stationId) {
            getRealCityName(city || '', currLang).then(cityName => {
                document.title = currLang === 'it'
                    ? `FuelFinder Italia - Distributore ${cityName} (${itFuel})`
                    : `FuelFinder Italy - Gas Station in ${cityName} (${displayEnFuel})`;
            });
        } else if (city) {
            getRealCityName(city, currLang).then(cityName => {
                document.title = currLang === 'it'
                    ? `FuelFinder Italia - Prezzi ${itFuel} a ${cityName}`
                    : `FuelFinder Italy - Prices for ${displayEnFuel} in ${cityName}`;
            });
        } else {
            document.title = currLang === 'it'
                ? `FuelFinder Italia - Prezzi ${itFuel}`
                : `FuelFinder Italy - Prices for ${displayEnFuel}`;
        }
    }, [city, stationId, currLang, fuelType]);

    // Traccia la visita al caricamento dell'app
    useEffect(() => {
        fetch(getApiUrl('/api/visit')).catch((err) => console.warn('[Analytics] Visit tracking failed:', err?.message || err));
    }, []);

    // Load single station directly if stationId param is present.
    // When the selection comes from a click on a marker (clickedStationIdRef
    // matches), the map and the user position are left untouched: only a
    // direct/shared station URL recenters the map on the station.
    useEffect(() => {
        if (stationId) {
            const parsedId = parseInt(stationId, 10);
            const fromClick = clickedStationIdRef.current === parsedId;
            const found = stations && stations.find(s => s.id === parsedId);
            if (found) {
                // Keep selection synced with the URL (no-op when already set).
                setSelectedStation(found);
                // Only a direct/shared station URL moves the user position:
                // after a click the map stays exactly where the user left it.
                if (!fromClick) {
                    setUserPos({ lat: found.lat, lng: found.lng, type: 'station' });
                }
            } else if (!fromClick) {
                fetch(getApiUrl(`/api/stations/${parsedId}`))
                    .then(res => res.json())
                    .then(data => {
                        if (data && data.success && data.station) {
                            setSelectedStation(data.station);
                            setUserPos({ lat: data.station.lat, lng: data.station.lng, type: 'station' });
                        }
                    })
                    .catch((err) => console.warn('[Stations] Direct station load failed:', err?.message || err));
            }
        }
    }, [stationId, stations, setSelectedStation, setUserPos, clickedStationIdRef]);

    // Auto-select cheapest station when data loads for a city, or when fuel changes (only if no specific stationId requested)
    useEffect(() => {
        if (city && !stationId && stations && stations.length > 0) {
            setSelectedStation(prev => {
                if (!prev || !stations.find(s => s.id === prev.id)) {
                    return stations[0];
                }
                return prev;
            });
        }
    }, [city, stationId, stations, setSelectedStation]);

    const toggleTheme = useCallback(() => setTheme(prev => prev === 'light' ? 'dark' : 'light'), []);
    
    const toggleLanguage = useCallback(() => {
        const nextLang = currLang === 'it' ? 'en' : 'it';
        let newPath = `/${nextLang}`;
        
        if (city) {
            let targetCitySlug = city.toLowerCase();
            if (currLang === 'en' && enToItCities[targetCitySlug]) {
                targetCitySlug = enToItCities[targetCitySlug];
            }
            if (nextLang === 'en') {
                const enEntry = Object.entries(enToItCities).find(([, it]) => it === targetCitySlug);
                if (enEntry) targetCitySlug = enEntry[0];
            }
            const cityPrefix = ROUTES[nextLang]?.cityPrefix || ROUTES.it.cityPrefix;
            if (stationId) {
                const stationPrefix = ROUTES[nextLang]?.stationPrefix || ROUTES.it.stationPrefix;
                newPath = `/${nextLang}/${cityPrefix}/${targetCitySlug}/${stationPrefix}/${stationId}`;
            } else {
                newPath = `/${nextLang}/${cityPrefix}/${targetCitySlug}`;
            }
        } else if (Object.values(ROUTES).some(r => location.pathname.includes('/' + r.explore))) {
            const exploreSegment = ROUTES[nextLang]?.explore || ROUTES.it.explore;
            newPath = `/${nextLang}/${exploreSegment}`;
        }

        const searchParams = new URLSearchParams(location.search);
        let newFuelUrl = null;
        if (fuelType) {
            newFuelUrl = nextLang === 'en' ? translateFuel(fuelType, 'en') : fuelType;
            
            searchParams.delete('fuel');
            searchParams.delete('carburante');
        }
        
        const finalPath = newFuelUrl ? `${newPath}/${newFuelUrl.toLowerCase()}` : newPath;
        const finalSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
        navigate(`${finalPath}${finalSearch}`);
    }, [currLang, city, stationId, location.pathname, location.search, fuelType, navigate]);

    const showViewToggles = (stations && stations.length > 0) || userPos != null;

    const setViewMap = useCallback(() => setViewMode('map'), []);
    const setViewList = useCallback(() => setViewMode('list'), []);
    const setViewBoth = useCallback(() => setViewMode('both'), []);

    return (
        <div className="bg-slate-50 dark:bg-slate-900 transition-colors duration-300 flex flex-col min-h-screen font-sans">
            <Loader />
            <Header />
            <SearchPanel />
            
            <div className="max-w-7xl mx-auto w-full grid grid-cols-3 items-center px-2 sm:px-4 mt-4 mb-2 z-10 relative">
                {/* Left: Theme (justify-self-start) */}
                <div className="justify-self-start">
                    <Tooltip content={t('title_theme')}>
                        <button onClick={toggleTheme} aria-label="Cambia Tema" className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white dark:bg-slate-800 shadow-md border-2 border-slate-300 dark:border-slate-500 text-slate-700 dark:text-slate-300 hover:scale-105 hover:shadow-lg transition-transform flex items-center justify-center">
                            {theme === 'light' ? (
                                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                            ) : (
                                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>
                            )}
                        </button>
                    </Tooltip>
                </div>

                {/* Center: View Toggles (justify-self-center) */}
                <div className={`justify-self-center bg-white dark:bg-slate-800 p-1 rounded-xl shadow-sm border-2 border-slate-300 dark:border-slate-600 inline-flex scale-90 sm:scale-100 transition-all duration-500 ${showViewToggles ? 'opacity-100 translate-y-0' : 'opacity-0 pointer-events-none translate-y-1'}`}>
                    <Tooltip content={t('view_map')}>
                        <button 
                            onClick={setViewMap}
                            aria-label={t('view_map')}
                            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-transform duration-200 flex items-center gap-2 ${viewMode === 'map' ? 'bg-blue-700 text-white shadow-md' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                        >
                            <svg className="w-4 h-4 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>
                            <span className="sm:hidden">{t('view_map')}</span>
                        </button>
                    </Tooltip>
                    <Tooltip content={t('view_list')}>
                        <button 
                            onClick={setViewList}
                            aria-label={t('view_list')}
                            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-transform duration-200 flex items-center gap-2 ${viewMode === 'list' ? 'bg-blue-700 text-white shadow-md' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                        >
                            <svg className="w-4 h-4 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg>
                            <span className="sm:hidden">{t('view_list')}</span>
                        </button>
                    </Tooltip>
                    <Tooltip content={t('view_both')}>
                        <button 
                            onClick={setViewBoth}
                            aria-label={t('view_both')}
                            className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold transition-transform duration-200 flex items-center gap-2 ${viewMode === 'both' ? 'bg-blue-700 text-white shadow-md' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                        >
                            <svg className="w-4 h-4 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" /></svg>
                            <span className="sm:hidden">{t('view_both')}</span>
                        </button>
                    </Tooltip>
                </div>

                {/* Right: Language (justify-self-end) */}
                <div className="justify-self-end">
                    <Tooltip content="Cambia Lingua / Change Language">
                        <button onClick={toggleLanguage} aria-label="Cambia Lingua" className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white dark:bg-slate-800 shadow-md border-2 border-slate-300 dark:border-slate-500 text-blue-700 dark:text-blue-400 hover:scale-105 hover:shadow-lg transition-transform flex items-center justify-center font-extrabold text-xs sm:text-sm">
                            <span aria-hidden="true">{currLang === 'it' ? 'ITA' : 'ENG'}</span>
                        </button>
                    </Tooltip>
                </div>
            </div>
            
            {(viewMode === 'map' || viewMode === 'both') && (
                <main className="p-0 sm:p-4 relative flex flex-col max-w-7xl mx-auto w-full grow">
                    {/* oxlint-disable-next-line react-perf/jsx-no-jsx-as-prop */}
                    <Suspense fallback={<MapLoadingSkeleton />}>
                        {mapInteractive ? <MapArea /> : <MapWaitingSkeleton />}
                        <RoutePanel />
                    </Suspense>
                </main>
            )}
            
            {(viewMode === 'list' || viewMode === 'both') && (
                <div className="max-w-7xl mx-auto w-full grow p-0 sm:p-4 mt-4">
                        <StationTable />
                </div>
            )}

            <Footer />
        </div>
    );
}

function MainContent() {
    // Sync URL language with i18n
    useUrlSync();

    return (
        <StationsProvider>
            <LayoutContent />
        </StationsProvider>
    );
}

function MainApp() {
    if (isMaintenanceActive()) {
        return <Maintenance />;
    }
    return <MainContent />;
}

export default MainApp;
