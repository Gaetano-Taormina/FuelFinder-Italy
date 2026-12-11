import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Tooltip from '../../../client/src/components/Tooltip';

// Mocks to prevent issues with complex contexts or third party libraries during basic render tests
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key })
}));

describe('Tooltip Component', () => {
  it('renders its children', () => {
    render(
      <Tooltip content="Testo tooltip">
        <button type="button">Trigger</button>
      </Tooltip>
    );

    expect(screen.getByText('Trigger')).toBeInTheDocument();
  });

  it('shows and hides the content on hover', () => {
    render(
      <Tooltip content="Testo tooltip">
        <button type="button">Trigger</button>
      </Tooltip>
    );

    // Il contenuto non è visibile prima dell'hover
    expect(screen.queryByText('Testo tooltip')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByText('Trigger'));
    expect(screen.getByText('Testo tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByText('Trigger'));
    expect(screen.queryByText('Testo tooltip')).not.toBeInTheDocument();
  });
});
