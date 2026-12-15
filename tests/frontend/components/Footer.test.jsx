import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Footer from '../../../client/src/components/Footer';

let mockLang = 'it';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => (key === 'footer_text' ? 'Mocked Footer Text <a href="#">Link</a>' : key),
    i18n: { language: mockLang }
  }),
}));

describe('Footer Component', () => {
  it('should render the footer and open/close the GDPR modal in IT and EN', () => {
    mockLang = 'it';
    const { rerender } = render(<Footer />);
    const footerElement = screen.getByRole('contentinfo');
    expect(footerElement).toBeInTheDocument();
    expect(footerElement).toHaveTextContent(/Mocked Footer Text/i);

    fireEvent.click(screen.getByRole('button', { name: 'Privacy Policy' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Informativa Privacy (GDPR)');

    fireEvent.click(screen.getByText('Informativa Privacy (GDPR)'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    mockLang = 'en';
    rerender(<Footer />);
    fireEvent.click(screen.getByRole('button', { name: 'Privacy Policy' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Privacy Policy (GDPR)');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Privacy Policy' }));
    fireEvent.click(screen.getByRole('dialog'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
