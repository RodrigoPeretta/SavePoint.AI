import { describe, expect, it } from 'vitest';
import { makeGame, type GameFixture } from '../../../tests/factories/game';
import {
  completedList,
  completionPlatforms,
  completionYears,
} from './completed-list';

type CompletionFixture = GameFixture['completions'][number];

let counter = 0;

/** One completion of a game; `createdAt` defaults to a growing instant. */
function done(
  month: string,
  rating: number | null = null,
  createdAt?: string,
  comment: string | null = null,
): CompletionFixture {
  counter += 1;
  return {
    id: `completion-${String(counter)}`,
    completedMonth: month,
    rating,
    comment,
    createdAt:
      createdAt ??
      `2026-01-01T00:00:${String(counter % 60).padStart(2, '0')}.000Z`,
  };
}

function game(id: string, extra: Partial<GameFixture> = {}): GameFixture {
  return makeGame({ id, title: `Jogo ${id}`, ...extra });
}

function titles(list: ReturnType<typeof completedList>): string[] {
  return list.months.flatMap((month) =>
    month.entries.map((entry) => `${month.month} ${entry.game.id}`),
  );
}

// covers SVC-LIST-01
describe('completedList: uma linha por zerada', () => {
  it('R33: o jogo rejogado aparece uma vez por zerada; abandono sem zerada não gera linha; o total conta as zeradas', () => {
    const replayed = game('rejogado', {
      backlogStatus: 'JOGANDO',
      completions: [done('2026-03-01', 8), done('2024-09-01', 7)],
    });
    const abandonedAfter = game('largou-depois', {
      backlogStatus: 'ABANDONADO',
      abandonedMonth: '2026-04-01',
      completions: [done('2025-05-01', 6)],
    });
    const abandonedOnly = game('so-abandonado', {
      backlogStatus: 'ABANDONADO',
      abandonedMonth: '2026-02-01',
    });
    const finished = game('zerado', {
      backlogStatus: 'ZERADO',
      completions: [done('2026-01-01', 9)],
    });

    const list = completedList(
      [replayed, abandonedAfter, abandonedOnly, finished],
      { year: null, platform: null },
    );

    expect(list.count).toBe(4);
    const lines = titles(list);
    expect(lines).toHaveLength(4);
    expect(lines.filter((line) => line.endsWith('rejogado'))).toEqual([
      '2026-03-01 rejogado',
      '2024-09-01 rejogado',
    ]);
    expect(lines).toContain('2025-05-01 largou-depois');
    expect(lines).toContain('2026-01-01 zerado');
    expect(lines.some((line) => line.endsWith('so-abandonado'))).toBe(false);
  });

  it('R33: a entrada leva o jogo e a zerada daquela linha', () => {
    const replayed = game('rejogado', {
      completions: [
        done('2026-03-01', 8, undefined, 'de novo'),
        done('2024-09-01', 7),
      ],
    });

    const list = completedList([replayed], { year: 2024, platform: null });

    const entry = list.months[0]?.entries[0];
    expect(entry?.game.id).toBe('rejogado');
    expect(entry?.completion.completedMonth).toBe('2024-09-01');
    expect(entry?.completion.rating).toBe(7);
  });

  it('R33: sem nenhuma zerada a lista é vazia, sem média', () => {
    const list = completedList(
      [game('a'), game('b', { backlogStatus: 'NA_FILA' })],
      {
        year: null,
        platform: null,
      },
    );

    expect(list).toEqual({ count: 0, averageRating: null, months: [] });
  });
});

// covers SVC-LIST-02
describe('completedList: ano e plataforma combinados', () => {
  const games = [
    game('sw-dez', {
      platform: 'switch',
      completions: [done('2025-12-01', 4)],
    }),
    game('sw-jan', {
      platform: 'switch',
      completions: [done('2026-01-01', 8)],
    }),
    game('pc-dez', { platform: 'pc', completions: [done('2025-12-01', 6)] }),
    game('pc-jan', { platform: 'pc', completions: [done('2026-01-01', 10)] }),
  ];

  it('R33: só entram as zeradas daquele ano e daquela plataforma, e o total é o delas', () => {
    const list = completedList(games, { year: 2026, platform: 'switch' });

    expect(titles(list)).toEqual(['2026-01-01 sw-jan']);
    expect(list.count).toBe(1);
  });

  it('R33: dezembro e janeiro vizinhos ficam cada um no seu ano', () => {
    const december = completedList(games, { year: 2025, platform: null });
    const january = completedList(games, { year: 2026, platform: null });

    expect(december.months.map((month) => month.month)).toEqual(['2025-12-01']);
    expect(december.count).toBe(2);
    expect(january.months.map((month) => month.month)).toEqual(['2026-01-01']);
    expect(january.count).toBe(2);
  });

  it('R33: só a plataforma, com todos os anos, e só o ano, com todas as plataformas', () => {
    expect(completedList(games, { year: null, platform: 'pc' }).count).toBe(2);
    expect(completedList(games, { year: null, platform: null }).count).toBe(4);
    expect(completedList(games, { year: 2026, platform: null }).count).toBe(2);
  });

  it('R34: a média obedece aos mesmos dois filtros', () => {
    expect(
      completedList(games, { year: 2026, platform: 'pc' }).averageRating,
    ).toBe(10);
    expect(
      completedList(games, { year: null, platform: 'switch' }).averageRating,
    ).toBe(6);
    expect(
      completedList(games, { year: null, platform: null }).averageRating,
    ).toBe(7);
  });
});

// covers SVC-LIST-03
describe('completedList: ordem dos meses e das zeradas', () => {
  it('os meses vão do mais recente ao mais antigo', () => {
    const list = completedList(
      [
        game('a', { completions: [done('2024-03-01')] }),
        game('b', { completions: [done('2024-09-01')] }),
        game('c', { completions: [done('2025-01-01')] }),
        game('d', { completions: [done('2023-12-01')] }),
      ],
      { year: null, platform: null },
    );

    expect(list.months.map((month) => month.month)).toEqual([
      '2025-01-01',
      '2024-09-01',
      '2024-03-01',
      '2023-12-01',
    ]);
  });

  it('no mesmo mês, a registrada por último vem primeiro', () => {
    const list = completedList(
      [
        game('antiga', {
          completions: [done('2024-09-01', null, '2024-09-02T10:00:00.000Z')],
        }),
        game('nova', {
          completions: [done('2024-09-01', null, '2024-09-20T10:00:00.000Z')],
        }),
        game('meio', {
          completions: [done('2024-09-01', null, '2024-09-10T10:00:00.000Z')],
        }),
      ],
      { year: null, platform: null },
    );

    expect(list.months).toHaveLength(1);
    expect(list.months[0]?.entries.map((entry) => entry.game.id)).toEqual([
      'nova',
      'meio',
      'antiga',
    ]);
  });

  it('a ordem não depende da ordem dos jogos recebidos e a entrada não é alterada', () => {
    const a = game('a', { completions: [done('2024-03-01')] });
    const b = game('b', { completions: [done('2024-09-01')] });
    const input = [a, b];

    const list = completedList(input, { year: null, platform: null });

    expect(list.months.map((month) => month.month)).toEqual([
      '2024-09-01',
      '2024-03-01',
    ]);
    expect(input).toEqual([a, b]);
  });
});

// covers SVC-LIST-04
describe('opções dos filtros', () => {
  const games = [
    game('a', { platform: 'pc', completions: [done('2022-05-01')] }),
    game('b', { platform: 'switch', completions: [done('2024-05-01')] }),
    game('c', {
      platform: 'dreamcast',
      completions: [done('2024-06-01'), done('2022-06-01')],
    }),
    game('d', { platform: 'ps5', backlogStatus: 'JOGANDO' }),
  ];

  it('S1: os anos são o atual e cada ano com zerada, do mais recente ao mais antigo, sem repetir', () => {
    expect(completionYears(games, 2026)).toEqual([2026, 2024, 2022]);
  });

  it('S1: o ano atual aparece mesmo sem nenhuma zerada nele, e uma zerada no ano atual não o repete', () => {
    expect(completionYears([], 2026)).toEqual([2026]);
    expect(
      completionYears([game('x', { completions: [done('2026-02-01')] })], 2026),
    ).toEqual([2026]);
  });

  it('S2: as plataformas são as com zerada, na ordem do catálogo, e a de fora do catálogo no fim', () => {
    expect(completionPlatforms(games)).toEqual(['switch', 'pc', 'dreamcast']);
  });

  it('S2: jogo sem zerada não traz a plataforma dele; sem zeradas não há plataforma', () => {
    expect(completionPlatforms([game('d', { platform: 'ps5' })])).toEqual([]);
  });
});

// covers SVC-AVG-01
describe('completedList: a média só usa as notas', () => {
  const average = (ratings: (number | null)[]): number | null =>
    completedList(
      [
        game('a', {
          completions: ratings.map((rating) => done('2026-01-01', rating)),
        }),
      ],
      { year: null, platform: null },
    ).averageRating;

  it('R34: a zerada sem nota não conta (8, 10 e sem nota dão 9)', () => {
    expect(average([8, 10, null])).toBe(9);
  });

  it('R34: a nota 0 conta como nota (0 e 10 dão 5)', () => {
    expect(average([0, 10])).toBe(5);
  });

  it('R34: o jogo rejogado conta cada nota (6 e 7 dão 6,5)', () => {
    const list = completedList(
      [
        game('celeste', {
          completions: [done('2025-09-01', 7), done('2025-03-01', 6)],
        }),
      ],
      { year: null, platform: null },
    );

    expect(list.averageRating).toBe(6.5);
  });
});

// covers SVC-AVG-02
describe('completedList: arredondamento e ausência da média', () => {
  const average = (ratings: (number | null)[]): number | null =>
    completedList(
      [
        game('a', {
          completions: ratings.map((rating) => done('2026-01-01', rating)),
        }),
      ],
      { year: null, platform: null },
    ).averageRating;

  it('R34: 33 em 4 zeradas dão 8,3 (meio arredondado para cima)', () => {
    expect(average([8, 8, 8, 9])).toBe(8.3);
  });

  it('R34: 25 em 3 zeradas dão 8,3', () => {
    expect(average([8, 8, 9])).toBe(8.3);
  });

  it('R34: uma casa decimal só: 8,04 vira 8', () => {
    expect(average([...Array.from({ length: 24 }, () => 8), 9])).toBe(8);
  });

  it('R34: sem nenhuma nota não há média, mesmo com zeradas', () => {
    expect(average([null, null, null])).toBeNull();
    expect(average([])).toBeNull();
  });
});
