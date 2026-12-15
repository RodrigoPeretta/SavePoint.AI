import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoverBackdrop } from './CoverBackdrop';

const COVER = 'https://images.igdb.com/igdb/image/upload/t_cover_big/c.jpg';

/**
 * Convention for the developer: the blurred cover is an `<img alt="">` inside an
 * `aria-hidden` wrapper (so the browser tells us when it fails to load); the
 * gradient of the origin tab is what remains when there is no image.
 */

// covers UI-HERO-01, UI-HERO-03, UI-HERO-04 (S20, S21)
describe('CoverBackdrop', () => {
  it('UI-HERO-03: sem capa não tem imagem de fundo', () => {
    const { container } = render(
      <CoverBackdrop coverUrl={null} tab="zerados" />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.innerHTML).not.toContain('http');
  });

  it('UI-HERO-01: com capa usa a imagem como fundo, fora da leitura de tela', () => {
    const { container } = render(
      <CoverBackdrop coverUrl={COVER} tab="de-olho" />,
    );

    const image = container.querySelector('img');
    expect(image).not.toBeNull();
    expect(image).toHaveAttribute('src', COVER);
    expect(image).toHaveAttribute('alt', '');
    expect(image?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('UI-HERO-04: se a capa falha, a imagem sai e fica o degradê, sem imagem quebrada', () => {
    const { container } = render(
      <CoverBackdrop coverUrl={COVER} tab="de-olho" />,
    );

    const image = container.querySelector('img');
    if (image !== null) fireEvent.error(image);

    expect(container.querySelector('img')).toBeNull();
    expect(container.innerHTML).not.toContain(COVER);
  });
});
