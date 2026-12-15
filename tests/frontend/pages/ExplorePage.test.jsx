import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ExplorePage from '../../../client/src/pages/ExplorePage';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, opts) => opts?.defaultValue || key, i18n: {} })
}));

vi.mock('../../../client/src/components/Header', () => ({
  default: () => null
}));

describe('ExplorePage Component', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('groups the same cities alphabetically and by region with capitals first', async () => {
    const cities = [
      { name: 'Pavia, PV', province: 'PV', region: 'Lombardia', isProvincialCapital: false, isRegionalCapital: false },
      { name: 'Como', province: 'CO', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: false },
      { name: 'Bergamo, BG', province: 'BG', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: false },
      { name: 'Milano, MI', province: 'MI', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: true }
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue(cities)
    }));

    render(
      <MemoryRouter initialEntries={['/en/explore']}>
        <Routes>
          <Route path="/:lang/:page" element={<ExplorePage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'M', level: 3 });
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
      .toEqual(['B', 'C', 'M', 'P']);

    fireEvent.click(screen.getByRole('button', { name: '⬆️ Z-A' }));
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
      .toEqual(['P', 'M', 'C', 'B']);

    fireEvent.click(screen.getByRole('button', { name: 'Per Regione' }));
    fireEvent.click(screen.getByRole('button', { name: '⬇️ A-Z' }));
    const regionHeading = await screen.findByRole('heading', { name: 'Lombardia', level: 3 });
    const cityNames = within(regionHeading.parentElement)
      .getAllByRole('link')
      .map((link) => link.textContent.trim());

    expect(cityNames).toEqual(['Milano', 'Bergamo', 'Como', 'Pavia']);

    fireEvent.click(screen.getByRole('button', { name: /Alfabetico/i }));
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent))
      .toEqual(['B', 'C', 'M', 'P']);
  });

  it('handles fetch failure gracefully in Italian route', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    render(
      <MemoryRouter initialEntries={['/it/esplora']}>
        <Routes>
          <Route path="/:lang/:page" element={<ExplorePage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'Esplora le Città' });
  });

  it('falls back to i18n language when :lang param is omitted and sorts mixed capitals', async () => {
    const cities = [
      { name: 'Pavia, PV', province: 'PV', region: 'Lombardia', isProvincialCapital: false, isRegionalCapital: false },
      { name: 'Como, CO', province: 'CO', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: false },
      { name: 'Milano, MI', province: 'MI', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: true },
      { name: 'Crema, CR', province: 'CR', region: 'Lombardia', isProvincialCapital: false, isRegionalCapital: false },
      { name: 'Brescia, BS', province: 'BS', region: 'Lombardia', isProvincialCapital: true, isRegionalCapital: true }
    ];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      json: vi.fn().mockResolvedValue(cities)
    }));

    render(
      <MemoryRouter initialEntries={['/esplora']}>
        <Routes>
          <Route path="/esplora" element={<ExplorePage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: 'M', level: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Per Regione' }));
    const lombardia = await screen.findByRole('heading', { name: 'Lombardia', level: 3 });
    expect(within(lombardia.parentElement).getAllByRole('link').map((l) => l.textContent.trim()))
      .toEqual(['Brescia', 'Milano', 'Como', 'Crema', 'Pavia']);
  });
});
