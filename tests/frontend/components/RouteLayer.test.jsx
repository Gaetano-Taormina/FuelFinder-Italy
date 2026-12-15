import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render } from '@testing-library/react';
import { RouteLayer } from '../../../client/src/components/MapArea';

// Tracks how many times each GeoJSON layer MOUNTS: react-leaflet ignores data
// updates on existing layers, so the fix must remount them (new mount id)
// whenever the geometry changes.
const geoState = vi.hoisted(() => ({ mountCounter: 0 }));

vi.mock('react-leaflet', () => ({
  GeoJSON: ({ data }) => {
    const [mountId] = useState(() => ++geoState.mountCounter);
    return <div data-testid="route-geojson" data-mount={mountId} data-points={data.coordinates.length} />;
  }
}));

vi.mock('leaflet', () => ({
  default: {
    Icon: { Default: { prototype: {}, mergeOptions: () => {} } },
    divIcon: () => ({}),
    point: () => ({})
  }
}));

const routeA = { type: 'LineString', coordinates: [[12.49, 41.9], [12.5, 41.91]] };
const routeB = { type: 'LineString', coordinates: [[12.49, 41.9], [12.5, 41.91], [12.51, 41.92]] };

describe('RouteLayer', () => {
  it('renders both outline and inner layers for a route', () => {
    const { getAllByTestId, rerender } = render(<RouteLayer geometry={routeA} isFallback={false} />);
    const layers = getAllByTestId('route-geojson');
    expect(layers.length).toBe(2);
    expect(layers[0].dataset.points).toBe('2');

    rerender(<RouteLayer geometry={routeA} isFallback={true} />);
    expect(getAllByTestId('route-geojson').length).toBe(2);
  });

  it('renders nothing without geometry', () => {
    const { container } = render(<RouteLayer geometry={null} isFallback={false} />);
    expect(container.querySelector('[data-testid="route-geojson"]')).toBeNull();
  });

  it('remounts the layers when the geometry changes, so the old trace is removed', () => {
    const { getAllByTestId, rerender } = render(<RouteLayer geometry={routeA} isFallback={false} />);
    const firstMounts = getAllByTestId('route-geojson').map((el) => Number(el.dataset.mount));

    rerender(<RouteLayer geometry={routeB} isFallback={false} />);
    const secondMounts = getAllByTestId('route-geojson').map((el) => Number(el.dataset.mount));

    // Every layer must be a brand-new mount (remount), not the old frozen one
    expect(secondMounts[0]).not.toBe(firstMounts[0]);
    expect(secondMounts[1]).not.toBe(firstMounts[1]);
    // And the new geometry is the one rendered
    expect(getAllByTestId('route-geojson')[0].dataset.points).toBe('3');
  });

  it('does not remount when the geometry stays the same', () => {
    const { getAllByTestId, rerender } = render(<RouteLayer geometry={routeA} isFallback={false} />);
    const firstMounts = getAllByTestId('route-geojson').map((el) => Number(el.dataset.mount));

    rerender(<RouteLayer geometry={routeA} isFallback={false} />);
    const secondMounts = getAllByTestId('route-geojson').map((el) => Number(el.dataset.mount));

    expect(secondMounts[0]).toBe(firstMounts[0]);
    expect(secondMounts[1]).toBe(firstMounts[1]);
  });
});
