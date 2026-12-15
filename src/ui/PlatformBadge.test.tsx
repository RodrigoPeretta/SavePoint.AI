import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlatformBadge } from './PlatformBadge';

const ALL = [
  { key: 'switch', name: 'Switch' },
  { key: 'switch2', name: 'Switch 2' },
  { key: 'ps5', name: 'PS5' },
  { key: 'ps4', name: 'PS4' },
  { key: 'xbox-series', name: 'Xbox Series' },
  { key: 'xbox-one', name: 'Xbox One' },
  { key: 'pc', name: 'PC' },
  { key: 'steam-deck', name: 'Steam Deck' },
  { key: '3ds', name: '3DS' },
  { key: 'mobile', name: 'Celular' },
] as const;

// covers UI-PLAT-04 (S14, S15): the colors are measured by the e2e, because
// jsdom has no CSS tokens
describe('PlatformBadge', () => {
  it.each(ALL)(
    'UI-PLAT-04: $name mostra só o nome completo, uma vez, sem símbolo nem sigla',
    ({ key, name }) => {
      // inside a button, so the browser's rule for the accessible name applies
      const { container } = render(
        <button type="button">
          <PlatformBadge platform={key} name={name} />
        </button>,
      );

      expect(screen.getByRole('button', { name })).toBeInTheDocument();
      expect(container.textContent).toBe(name);
      expect(container.querySelector('svg')).toBeNull();
      expect(container.querySelector('img')).toBeNull();
      expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    },
  );

  it('UI-PLAT-04: o selo tem uma forma só: só o nome, sem sigla de Switch', () => {
    const { container } = render(
      <PlatformBadge platform="switch" name="Switch" />,
    );

    expect(container.textContent).toBe('Switch');
    expect(screen.getAllByText('Switch')).toHaveLength(1);
  });
});
