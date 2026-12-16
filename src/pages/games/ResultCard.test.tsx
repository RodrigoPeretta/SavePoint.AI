import type { GameSearchResult } from '@shared/games-search';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResultCard } from './ResultCard';

const COVER = 'https://images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg';

function result(extra: Partial<GameSearchResult> = {}): GameSearchResult {
  return {
    igdbId: 1,
    title: 'Hades II',
    coverUrl: COVER,
    year: 2025,
    platforms: ['pc'],
    genres: [],
    releases: {},
    ...extra,
  };
}

// covers UI-COVER-01 (S11: a capa do resultado da busca que não carrega vira a inicial)
describe('ResultCard: capa', () => {
  it('S11: com a capa carregando mostra a imagem "Capa de <título>"', () => {
    render(<ResultCard result={result()} onPick={vi.fn()} />);

    expect(
      screen.getByRole('img', { name: 'Capa de Hades II' }),
    ).toHaveAttribute('src', COVER);
  });

  it('S11: com a capa que falha mostra a inicial do título e nenhuma imagem', () => {
    render(<ResultCard result={result()} onPick={vi.fn()} />);

    fireEvent.error(screen.getByRole('img', { name: 'Capa de Hades II' }));

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('button')).toHaveTextContent('H');
  });

  it('S11: sem capa mostra a inicial do título', () => {
    render(
      <ResultCard
        result={result({ coverUrl: null, title: 'ori' })}
        onPick={vi.fn()}
      />,
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('button')).toHaveTextContent('O');
  });
});
