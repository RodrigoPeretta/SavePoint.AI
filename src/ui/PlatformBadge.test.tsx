import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlatformBadge } from './PlatformBadge';
import { PlatformLogo } from './PlatformLogo';

const ALL = [
  { key: 'switch', name: 'Switch', sigla: 'SW' },
  { key: 'switch2', name: 'Switch 2', sigla: 'SW2' },
  { key: 'ps5', name: 'PS5', sigla: 'PS5' },
  { key: 'ps4', name: 'PS4', sigla: 'PS4' },
  { key: 'xbox-series', name: 'Xbox Series', sigla: 'Series' },
  { key: 'xbox-one', name: 'Xbox One', sigla: 'One' },
  { key: 'pc', name: 'PC', sigla: null },
  { key: 'steam-deck', name: 'Steam Deck', sigla: null },
  { key: '3ds', name: '3DS', sigla: '3DS' },
  { key: 'mobile', name: 'Celular', sigla: null },
] as const;

type Key = (typeof ALL)[number]['key'];

/** The badge inside a button, so the browser's rule for the accessible name applies. */
function inButton(key: Key, name: string, short?: boolean): HTMLElement {
  const { container } = render(
    <button type="button">
      <PlatformBadge platform={key} name={name} short={short} />
    </button>,
  );
  return container;
}

function hiddenText(container: HTMLElement): string {
  return Array.from(container.querySelectorAll('[aria-hidden="true"]'))
    .map((element) => element.textContent)
    .join('');
}

// covers UI-PLAT-04 (S14)
describe('PlatformBadge completo', () => {
  it.each(ALL.filter((item) => item.key !== '3ds'))(
    'UI-PLAT-04: $name mostra um símbolo de uma cor só e o nome, anunciado uma vez',
    ({ key, name }) => {
      const container = inButton(key, name);

      expect(container.querySelector('svg')).not.toBeNull();
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
      expect(container.textContent).toContain(name);
    },
  );

  it('UI-PLAT-04: o 3DS mostra "3DS" uma vez, sem símbolo', () => {
    const container = inButton('3ds', '3DS');

    expect(container.querySelector('svg')).toBeNull();
    expect(screen.getByRole('button', { name: '3DS' })).toBeInTheDocument();
    expect(container.textContent.split('3DS').length - 1).toBe(1);
  });

  it('UI-PLAT-04: o símbolo é decorativo (fora da leitura de tela)', () => {
    const container = inButton('switch2', 'Switch 2');

    const symbol = container.querySelector('svg');
    expect(symbol?.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

// covers UI-PLAT-05 (S15)
describe('PlatformBadge curto', () => {
  it.each(ALL.filter((item) => item.sigla !== null && item.key !== '3ds'))(
    'UI-PLAT-05: $name mostra o símbolo e a sigla $sigla, e o leitor de tela recebe só o nome completo',
    ({ key, name, sigla }) => {
      const container = inButton(key, name, true);

      expect(container.querySelector('svg')).not.toBeNull();
      expect(hiddenText(container)).toContain(sigla);
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    },
  );

  it.each(ALL.filter((item) => item.sigla === null))(
    'UI-PLAT-05: $name mostra só o símbolo, com o nome completo para o leitor de tela',
    ({ key, name }) => {
      const container = inButton(key, name, true);

      expect(container.querySelector('svg')).not.toBeNull();
      expect(hiddenText(container).replaceAll(/\s/g, '')).toBe('');
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    },
  );

  it('UI-PLAT-05: o 3DS mostra "3DS" e o nome completo é "3DS"', () => {
    const container = inButton('3ds', '3DS', true);

    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toContain('3DS');
    expect(screen.getByRole('button', { name: '3DS' })).toBeInTheDocument();
  });

  it('UI-PLAT-05: a sigla nunca entra no nome acessível', () => {
    inButton('switch', 'Switch', true);

    expect(
      screen.queryByRole('button', { name: /SW/ }),
    ).not.toBeInTheDocument();
  });
});

// covers UI-PLAT-04 (S14): one symbol per family
describe('PlatformLogo', () => {
  function symbolOf(key: Key): string {
    const { container, unmount } = render(<PlatformLogo platform={key} />);
    const html = container.querySelector('svg')?.innerHTML ?? '';
    unmount();
    return html;
  }

  it('UI-PLAT-04: o símbolo é decorativo e as famílias dividem o desenho', () => {
    const { container } = render(<PlatformLogo platform="ps5" />);
    expect(
      container.querySelector('svg')?.closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    expect(symbolOf('switch')).toBe(symbolOf('switch2'));
    expect(symbolOf('ps5')).toBe(symbolOf('ps4'));
    expect(symbolOf('xbox-series')).toBe(symbolOf('xbox-one'));
    const families = new Set(
      (
        ['switch', 'ps5', 'xbox-series', 'pc', 'steam-deck', 'mobile'] as const
      ).map(symbolOf),
    );
    expect(families.size).toBe(6);
    expect(symbolOf('switch')).not.toBe('');
  });

  it('UI-PLAT-04: o 3DS é a sigla, sem símbolo', () => {
    const { container } = render(<PlatformLogo platform="3ds" />);

    expect(container.querySelector('svg')).toBeNull();
    expect(container.textContent).toBe('3DS');
  });
});
