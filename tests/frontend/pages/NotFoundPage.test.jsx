import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from '../../../client/src/pages/NotFoundPage';

// Mocks to prevent issues with complex contexts or third party libraries during basic render tests
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: {} })
}));

describe('NotFoundPage Component', () => {
  it('renders the 404 page content', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText('Fuel Not Found!')).toBeInTheDocument();
    expect(screen.getByText('Torna alla Home')).toBeInTheDocument();
  });
});
