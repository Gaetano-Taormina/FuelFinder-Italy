import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import StationTable from '../../../client/src/components/StationTable';

let mockStationsState = {};

// Mocks to prevent issues with complex contexts or third party libraries during basic render tests
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

vi.mock('../../../client/src/context/StationsContext', () => ({
  useStations: () => mockStationsState
}));

vi.mock('../../../client/src/hooks/useDistance', () => ({
  useDistanceLogic: () => mockStationsState.filteredStations || []
}));

describe('StationTable Component', () => {
  beforeEach(() => {
    mockStationsState = {
      setSelectedStation: vi.fn(),
      handleNavigation: vi.fn(),
      loading: false,
      isFetchingBackground: false,
      filteredStations: []
    };
  });

  it('renders station names and values in the table', () => {
    mockStationsState.filteredStations = [
      { id: 1, brand: 'ENI', name: 'ENI', address: 'Via Roma 1', dist: 1.234, currentPrice: 1.859 },
      { id: 2, brand: '', name: 'Q8', address: 'Via Milano 2', dist: 2.5, currentPrice: 1.799 }
    ];
    mockStationsState.isFetchingBackground = true;

    const { container, rerender } = render(<StationTable />);
    expect(container.querySelector('section').className).toContain('grayscale');

    mockStationsState.isFetchingBackground = false;
    rerender(<StationTable />);
    expect(container.querySelector('section').className).not.toContain('grayscale');

    fireEvent.click(screen.getByText('Via Roma 1').closest('tr'));
    expect(mockStationsState.setSelectedStation).toHaveBeenCalledWith(mockStationsState.filteredStations[0], true);

    // Nome marca della prima stazione
    expect(screen.getByText('ENI')).toBeInTheDocument();
    expect(screen.getByText('Q8')).toBeInTheDocument();

    // Indirizzi
    expect(screen.getByText('Via Roma 1')).toBeInTheDocument();
    expect(screen.getByText('Via Milano 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'ENI' }));
    expect(mockStationsState.handleNavigation).toHaveBeenCalledWith(mockStationsState.filteredStations[0]);

    // Distanza formattata
    expect(screen.getByText('1.23 km')).toBeInTheDocument();
    expect(screen.getByText('2.50 km')).toBeInTheDocument();

    // Prezzi correnti
    expect(screen.getByText('1.859 €')).toBeInTheDocument();
    expect(screen.getByText('1.799 €')).toBeInTheDocument();

    // Contatore risultati
    expect(screen.getByText(/dyn_results/)).toBeInTheDocument();
  });

  it('renders skeleton loader when loading is true and null when empty', () => {
    mockStationsState.loading = true;
    const { container, rerender } = render(<StationTable />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();

    mockStationsState.loading = false;
    mockStationsState.filteredStations = [];
    rerender(<StationTable />);
    expect(container.firstChild).toBeNull();
  });
});
