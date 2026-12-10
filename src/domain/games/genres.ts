/**
 * Translated IGDB genre catalog (adicionar-jogo/TD-02, spec 4.1): the genres
 * every account can use as a category. A game stores the key; the name is shown.
 */
export type GenreKey =
  | 'point-and-click'
  | 'fighting'
  | 'shooter'
  | 'music'
  | 'platform'
  | 'puzzle'
  | 'racing'
  | 'rts'
  | 'rpg'
  | 'simulator'
  | 'sport'
  | 'strategy'
  | 'turn-based-strategy'
  | 'tactical'
  | 'hack-and-slash'
  | 'quiz'
  | 'pinball'
  | 'adventure'
  | 'indie'
  | 'arcade'
  | 'visual-novel'
  | 'card-board'
  | 'moba';

export interface Genre {
  readonly key: GenreKey;
  readonly igdbId: number;
  readonly name: string;
}

export const GENRE_CATALOG: readonly Genre[] = [
  { key: 'point-and-click', igdbId: 2, name: 'Point-and-click' },
  { key: 'fighting', igdbId: 4, name: 'Luta' },
  { key: 'shooter', igdbId: 5, name: 'Tiro' },
  { key: 'music', igdbId: 7, name: 'Música' },
  { key: 'platform', igdbId: 8, name: 'Plataforma' },
  { key: 'puzzle', igdbId: 9, name: 'Quebra-cabeça' },
  { key: 'racing', igdbId: 10, name: 'Corrida' },
  { key: 'rts', igdbId: 11, name: 'Estratégia em tempo real' },
  { key: 'rpg', igdbId: 12, name: 'RPG' },
  { key: 'simulator', igdbId: 13, name: 'Simulação' },
  { key: 'sport', igdbId: 14, name: 'Esporte' },
  { key: 'strategy', igdbId: 15, name: 'Estratégia' },
  { key: 'turn-based-strategy', igdbId: 16, name: 'Estratégia por turnos' },
  { key: 'tactical', igdbId: 24, name: 'Tático' },
  { key: 'hack-and-slash', igdbId: 25, name: 'Hack and slash' },
  { key: 'quiz', igdbId: 26, name: 'Quiz' },
  { key: 'pinball', igdbId: 30, name: 'Pinball' },
  { key: 'adventure', igdbId: 31, name: 'Aventura' },
  { key: 'indie', igdbId: 32, name: 'Indie' },
  { key: 'arcade', igdbId: 33, name: 'Arcade' },
  { key: 'visual-novel', igdbId: 34, name: 'Visual novel' },
  { key: 'card-board', igdbId: 35, name: 'Cartas e tabuleiro' },
  { key: 'moba', igdbId: 36, name: 'MOBA' },
];

const BY_IGDB_ID = new Map(GENRE_CATALOG.map((genre) => [genre.igdbId, genre]));
const BY_KEY = new Map<string, Genre>(
  GENRE_CATALOG.map((genre) => [genre.key, genre]),
);

/** The catalog keys of IGDB genre ids, in IGDB order; unknown ids are skipped. */
export function genreKeysFromIgdb(igdbIds: readonly number[]): GenreKey[] {
  return igdbIds.flatMap((id) => {
    const genre = BY_IGDB_ID.get(id);
    return genre === undefined ? [] : [genre.key];
  });
}

/** True when `value` is a key of the catalog. */
export function isGenreKey(value: string): value is GenreKey {
  return BY_KEY.has(value);
}

/** The pt-BR name of a genre key. */
export function genreName(key: GenreKey): string {
  const genre = BY_KEY.get(key);
  if (genre === undefined) throw new Error(`unknown genre ${key}`);
  return genre.name;
}
