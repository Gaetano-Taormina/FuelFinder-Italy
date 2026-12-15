import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorBoundary } from '../../../client/src/components/ErrorBoundary';

// Mocks to prevent issues with complex contexts or third party libraries during basic render tests
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

describe('ErrorBoundary Component', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders an innocuous child without crashing', () => {
    render(
      <ErrorBoundary>
        <div>Contenuto figlio innocuo</div>
      </ErrorBoundary>
    );

    expect(screen.getByText('Contenuto figlio innocuo')).toBeInTheDocument();
  });

  it('renders the fallback UI when a child throws', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenChild() {
      throw new Error('Boom');
    }

    render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>
    );

    expect(screen.getByText('Qualcosa è andato storto! (Errore Frontend)')).toBeInTheDocument();
    expect(screen.getByText('Torna alla Home')).toBeInTheDocument();
    expect(consoleSpy).toHaveBeenCalled();

    const originalLocation = window.location;
    delete window.location;
    window.location = { href: '' };
    fireEvent.click(screen.getByRole('button', { name: 'Torna alla Home' }));
    expect(window.location.href).toBe('/');
    window.location = originalLocation;
  });
});
