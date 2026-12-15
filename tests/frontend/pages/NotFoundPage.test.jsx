import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from '../../../client/src/pages/NotFoundPage';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

let mockLang = 'it';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { resolvedLanguage: mockLang } })
}));

describe('NotFoundPage Component', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    localStorage.clear();
  });

  it('renders the 404 page, applies theme, and handles search in IT and EN', () => {
    localStorage.setItem('theme', 'light');
    mockLang = 'it';
    const { rerender } = render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );

    expect(screen.getByText('404')).toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    const input = screen.getByRole('textbox');
    const form = input.closest('form');
    fireEvent.submit(form);
    expect(mockNavigate).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Roma' } });
    fireEvent.submit(form);
    expect(mockNavigate).toHaveBeenCalledWith('/it/citta/Roma');

    mockLang = 'en-US';
    rerender(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    fireEvent.change(input, { target: { value: 'Milan' } });
    fireEvent.submit(form);
    expect(mockNavigate).toHaveBeenCalledWith('/en/city/Milan');

    fireEvent.click(screen.getByText('Torna alla Home'));
    expect(mockNavigate).toHaveBeenCalledWith('/it');
  });

  it('applies dark theme by default', () => {
    mockLang = undefined;
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Napoli' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));
    expect(mockNavigate).toHaveBeenCalledWith('/it/citta/Napoli');
  });
});
