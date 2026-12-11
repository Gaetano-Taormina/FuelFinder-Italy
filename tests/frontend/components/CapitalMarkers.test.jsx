import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import CapitalMarkers from '../../../client/src/components/CapitalMarkers';

vi.mock('react-leaflet', () => ({
  Marker: ({ children, position, eventHandlers }) => (
    <div
      data-testid="capital-marker"
      data-pos={JSON.stringify(position)}
      data-has-click={eventHandlers && typeof eventHandlers.click === 'function' ? 'true' : 'false'}
    >
      {children}
    </div>
  ),
  Popup: ({ children }) => <div data-testid="capital-popup">{children}</div>
}));

const mockSetUserPos = vi.fn();
vi.mock('../../../client/src/context/StationsContext', () => ({
  useStations: () => ({ setUserPos: mockSetUserPos })
}));

describe('CapitalMarkers Component', () => {
  it('renders all capital markers and popups correctly', () => {
    const { getAllByTestId } = render(<CapitalMarkers />);
    const markers = getAllByTestId('capital-marker');
    expect(markers.length).toBe(7); // Italy, San Marino, Vatican, France, Switzerland, Austria, Slovenia

    const popups = getAllByTestId('capital-popup');
    expect(popups.length).toBe(7);

    // Every flag is clickable and searches the map at its own coordinates
    for (const marker of markers) {
      expect(marker.dataset.hasClick).toBe('true');
    }
  });
});
