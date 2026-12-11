import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SWRConfig } from 'swr';
import SearchPanel from '../../client/src/components/SearchPanel';
import { StationsProvider } from '../../client/src/context/StationsContext';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => {
      const translations = {
        dyn_found: 'Trovati',
        dyn_stations: 'distributori.',
        status_ready: 'I dati sono pronti.',
        ph_location: 'Cerca per comune, CAP o indirizzo...',
        lbl_location: 'Posizione o Comune',
        lbl_radius: 'Raggio',
        lbl_fuel: 'Carburante',
        lbl_service: 'Servizio',
        btn_search: 'Cerca',
        title_gps: 'Usa GPS',
        fuel_gasoline: 'Benzina',
        fuel_diesel: 'Diesel',
        fuel_lpg: 'GPL',
        fuel_methane: 'Metano',
        fuel_hvo: 'HVO',
        fuel_gnl: 'GNL',
        service_self: 'Self',
        service_served: 'Servito',
        service_both: 'Entrambi',
      };
      return translations[key] || key;
    },
    i18n: { language: 'it' }
  })
}));

describe('Integration Flow: SearchPanel + Filters + StationsProvider', () => {
  beforeEach(() => {
    global.fetch = vi.fn(async (url) => {
      if (url.includes('/api/stations')) {
        return {
          ok: true,
          json: async () => ({
            stations: [
              { id: 1, name: 'Eni Roma', lat: 41.9, lng: 12.5, price: 1.75 },
              { id: 2, name: 'Q8 Roma', lat: 41.91, lng: 12.51, price: 1.78 }
            ],
            totalCount: 2
          })
        };
      }
      return {
        ok: true,
        json: async () => ([])
      };
    });
  });

  it('aggiorna i filtri e comunica correttamente lo stato attraverso il Context', async () => {
    // Simula il GPS del browser: la ricerca delle stazioni parte solo con una userPos
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success) => success({ coords: { latitude: 41.9, longitude: 12.5 } })
      }
    });

    render(
      <MemoryRouter initialEntries={['/it/benzina']}>
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <Routes>
            <Route path="/:lang/:fuel?" element={<StationsProvider><SearchPanel /></StationsProvider>} />
          </Routes>
        </SWRConfig>
      </MemoryRouter>
    );

    // Verifica che l'input di ricerca e i filtri siano renderizzati nel DOM reale
    const searchInput = screen.getByPlaceholderText('Cerca per comune, CAP o indirizzo...');
    expect(searchInput).toBeInTheDocument();

    // Simula digitazione di un comune
    fireEvent.change(searchInput, { target: { value: 'Roma' } });
    expect(searchInput.value).toBe('Roma');

    // Clicca sul filtro Benzina/Diesel
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);

    // Completa il flusso: fissa la posizione via GPS -> parte la ricerca stazioni
    fireEvent.click(screen.getByLabelText('Usa GPS'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/stations?lat=41.9&lng=12.5&radius=5&fuelType=Benzina&serviceType=1')
      );
    });

    // Lo stato aggiornato comunica il numero di risultati
    const status = await screen.findByText(/Trovati/);
    expect(status.textContent).toContain('2');

    // Cambia il filtro carburante nella UI -> nuova chiamata con il filtro applicato
    const fuelSelect = screen.getByLabelText('Carburante');
    fireEvent.change(fuelSelect, { target: { value: 'Gasolio' } });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('fuelType=Gasolio')
      );
    });
    expect(screen.getByText(/Trovati/).textContent).toContain('2');

    delete navigator.geolocation;
  });
});
