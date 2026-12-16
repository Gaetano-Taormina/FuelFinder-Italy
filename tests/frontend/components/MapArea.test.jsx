import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import MapArea, { RouteLayer } from '../../../client/src/components/MapArea';

let mockStationsState = {};

// Cattura handler e icone costruite dai componenti mockati (osservabili nei test)
const captured = vi.hoisted(() => ({
  tileHandler: null,
  clusterIcons: null,
  maps: []
}));

vi.mock('../../../client/src/context/StationsContext', () => ({
  useStations: () => mockStationsState
}));

vi.mock('../../../client/src/hooks/useDistance', () => ({
  useDistanceLogic: () => mockStationsState.stations || []
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="map-container">{children}</div>,
  TileLayer: ({ eventHandlers }) => {
    // Cattura l'handler tileloadstart per asserzioni osservabili nei test
    if (eventHandlers && eventHandlers.tileloadstart) {
      captured.tileHandler = eventHandlers.tileloadstart;
    }
    return <div data-testid="tile-layer" />;
  },
  Marker: ({ children, position, eventHandlers }) => (
    <button 
      type="button"
      data-testid="marker" 
      data-pos={JSON.stringify(position)}
      onClick={() => eventHandlers && eventHandlers.click && eventHandlers.click()}
    >
      {children}
    </button>
  ),
  Popup: ({ children }) => <div data-testid="popup">{children}</div>,
  Circle: ({ radius }) => <div data-testid="circle" data-radius={radius} />,
  GeoJSON: ({ data, style }) => (
    <div data-testid="geojson-layer" data-style={JSON.stringify(style)}>
      {JSON.stringify(data)}
    </div>
  ),
  useMap: () => {
    const mapInstance = {
      flyTo: vi.fn(),
      invalidateSize: vi.fn()
    };
    captured.maps.push(mapInstance);
    return mapInstance;
  },
  useMapEvents: (handlers) => {
    // Simulate click event
    if (handlers && handlers.click) {
      setTimeout(() => {
        handlers.click({ latlng: { lat: 41.9, lng: 12.5 } });
      }, 0);
    }
  }
}));

vi.mock('react-leaflet-cluster', () => ({
  default: ({ children, iconCreateFunction }) => {
    if (iconCreateFunction) {
      // Cattura le icone cluster (best-price e normale) per asserzioni osservabili
      const dummyClusterBest = {
        getAllChildMarkers: () => [{ options: { icon: { options: { isBestPrice: true } } } }],
        getChildCount: () => 5
      };
      const dummyClusterNormal = {
        getAllChildMarkers: () => [{ options: { icon: { options: { isBestPrice: false } } } }],
        getChildCount: () => 3
      };
      captured.clusterIcons = {
        best: iconCreateFunction(dummyClusterBest),
        normal: iconCreateFunction(dummyClusterNormal)
      };
    }
    return <div data-testid="cluster-group">{children}</div>;
  }
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

describe('MapArea Component & RouteLayer', () => {
  beforeEach(() => {
    mockStationsState = {
      userPos: null,
      radius: 10,
      routeData: null,
      loading: false,
      selectedStation: null,
      stations: [],
      setUserPos: vi.fn(),
      setLocationStr: vi.fn(),
      setSelectedStation: vi.fn(),
      clickedStationIdRef: { current: null }
    };
    captured.tileHandler = null;
    captured.clusterIcons = null;
    captured.maps = [];
  });

  it('renders prompt overlay when userPos is null', () => {
    const { getByText } = render(<MapArea />);
    expect(getByText('map_prompt')).toBeDefined();
  });

  it('renders the loading overlay when loading is true and userPos is present', () => {
    mockStationsState.userPos = { lat: 41.9, lng: 12.5, type: 'gps' };
    mockStationsState.loading = true;
    const { container, getByTestId, queryByText } = render(<MapArea />);
    expect(getByTestId('map-container')).toBeDefined();

    // Nel ramo loading (userPos presente) è presente l'svg animate-pulse del loader
    const loaderSvgPath = container.querySelector('svg path[d^="M9 20l-5.447"]');
    expect(loaderSvgPath).not.toBeNull();
    // e NON il prompt per la posizione mancante
    expect(queryByText('map_prompt')).toBeNull();
  });

  it('renders station markers without blocking popups and handles station clicks', () => {
    mockStationsState.userPos = { lat: 41.9, lng: 12.5, type: 'manual' };
    mockStationsState.selectedStation = { id: 1, lat: 41.91, lng: 12.51, name: 'ENI' };
    mockStationsState.stations = [
      { id: 1, lat: 41.91, lng: 12.51, currentPrice: 1.75, name: 'ENI ROMA', address: 'Via Roma 1' },
      { id: 2, lat: 41.92, lng: 12.52, currentPrice: 1.85, brand: 'Q8', address: 'Via Milano 2' }
    ];
    mockStationsState.routeData = {
      geometry: { type: 'LineString', coordinates: [[12.5, 41.9], [12.51, 41.91]] },
      isFallback: false
    };

    const { getAllByTestId, getByTestId, queryByText } = render(<MapArea />);
    expect(getByTestId('circle')).toBeDefined();

    const markers = getAllByTestId('marker');
    // Station markers must NOT open popups (they would cover and block
    // clicks on nearby markers): the station address must appear nowhere.
    expect(queryByText('Via Roma 1')).toBeNull();
    // Click on a station marker (after LocationMarker and CapitalMarkers)
    fireEvent.click(markers[markers.length - 1]);
    expect(mockStationsState.setSelectedStation).toHaveBeenCalledWith(mockStationsState.stations[1], true);
  });

  it('sets fetchpriority high on tiles at tileloadstart', () => {
    render(<MapArea />);
    expect(captured.tileHandler).toBeTypeOf('function');

    const dummyTile = { setAttribute: vi.fn() };
    captured.tileHandler({ tile: dummyTile });
    expect(dummyTile.setAttribute).toHaveBeenCalledWith('fetchpriority', 'high');

    // Un evento senza tile non deve lanciare errori
    expect(() => captured.tileHandler({})).not.toThrow();
  });

  it('builds the best-price cluster icon with amber highlight and correct count', () => {
    render(<MapArea />);
    expect(captured.clusterIcons).not.toBeNull();

    // Cluster con stazione best-price: evidenza ambra e numero figli
    expect(captured.clusterIcons.best.options.className).toBe('custom-cluster-icon');
    expect(captured.clusterIcons.best.options.html).toContain('bg-amber-500/90');
    expect(captured.clusterIcons.best.options.html).toContain('>5</span>');

    // Cluster normale: colore blu di default
    expect(captured.clusterIcons.normal.options.className).toBe('custom-cluster-icon');
    expect(captured.clusterIcons.normal.options.html).toContain('bg-blue-600/90');
    expect(captured.clusterIcons.normal.options.html).toContain('>3</span>');
  });

  describe('RouteLayer Subcomponent', () => {
    it('returns null if geometry is null', () => {
      const { container } = render(<RouteLayer geometry={null} isFallback={false} />);
      expect(container.firstChild).toBeNull();
    });

    it('renders normal style for standard geometry', () => {
      const geom = { type: 'LineString', coordinates: [[12.5, 41.9], [12.6, 42.0]] };
      const { getAllByTestId } = render(<RouteLayer geometry={geom} isFallback={false} />);
      const layers = getAllByTestId('geojson-layer');
      expect(layers).toHaveLength(2);
      expect(layers[0].getAttribute('data-style')).not.toContain('dashArray');
    });

    it('calls map.invalidateSize after the fix timer and cleans it up on unmount', () => {
      vi.useFakeTimers();
      const { unmount } = render(<MapArea />);
      const mapInstance = captured.maps[0];
      expect(mapInstance).toBeDefined();

      // Prima del timer la mappa non è ancora stata fixata
      expect(mapInstance.invalidateSize).not.toHaveBeenCalled();

      vi.advanceTimersByTime(350);
      expect(mapInstance.invalidateSize).toHaveBeenCalledTimes(1);

      // Dopo l'unmount il timer è ripulito: nessuna chiamata aggiuntiva
      unmount();
      vi.advanceTimersByTime(1000);
      expect(mapInstance.invalidateSize).toHaveBeenCalledTimes(1);

      vi.useRealTimers();
    });
  });
});
