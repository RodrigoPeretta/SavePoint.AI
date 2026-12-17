import type {
  BacklogStatus,
  Ownership,
  SubscriptionService,
} from '../../src/domain/games/new-game';
import type { Release } from '../../src/domain/games/release';

/**
 * A game as the domain functions of F04 read it: the camelCase shape of the
 * collection (`Game` of `src/data/games.ts`, spec 4.3) without importing the
 * data layer. Every field has a neutral default; tests override what they need.
 */
export interface GameFixture {
  id: string;
  title: string;
  platform: string;
  igdbId: number | null;
  coverUrl: string | null;
  release: Release;
  ownership: Ownership;
  subscriptionService: SubscriptionService | null;
  subscriptionServiceName: string | null;
  subscriptionEndsOn: string | null;
  watchYear: number | null;
  purchasePlanned: boolean | null;
  purchasedOn: string | null;
  backlogStatus: BacklogStatus | null;
  backlogAddedAt: string | null;
  categoryGenre: string | null;
  accountCategoryId: string | null;
  lockedFields: ('release' | 'cover' | 'category' | 'score' | 'playtime')[];
  startedOn: string | null;
  abandonedMonth: string | null;
  preCompletionStatus: 'FORA' | 'NA_FILA' | 'JOGANDO' | 'ABANDONADO' | null;
  completions: {
    id: string;
    completedMonth: string;
    rating: number | null;
    comment: string | null;
    createdAt: string;
  }[];
  createdAt: string;
  refreshedAt: string | null;
  failedSources: string[];
  releaseOrigin: string | null;
  /** F06 (spec 4.2): the critic score, where it came from, and the Metacritic page. */
  criticScore: number | null;
  criticScoreOrigin: 'platform' | 'overall' | null;
  metacriticSlug: string | null;
  /** F06: the two times in hours, where they came from, and the HowLongToBeat page. */
  playtimeMain: number | null;
  playtimeMainExtra: number | null;
  playtimeOrigin: 'hltb' | 'igdb' | null;
  hltbId: number | null;
  /** Oldest first (F05, spec 4.2). */
  releaseHistory: {
    id: string;
    release: Release;
    recordedAt: string;
    countsAsDelay: boolean;
  }[];
}

export function makeGame(extra: Partial<GameFixture> = {}): GameFixture {
  return {
    id: '11111111-2222-4333-8444-555555555555',
    title: 'Jogo de Teste',
    platform: 'switch',
    igdbId: null,
    coverUrl: null,
    release: { precision: 'tbd', date: null },
    ownership: 'NAO_TENHO',
    subscriptionService: null,
    subscriptionServiceName: null,
    subscriptionEndsOn: null,
    watchYear: null,
    purchasePlanned: null,
    purchasedOn: null,
    backlogStatus: null,
    backlogAddedAt: null,
    categoryGenre: 'adventure',
    accountCategoryId: null,
    lockedFields: [],
    startedOn: null,
    abandonedMonth: null,
    preCompletionStatus: null,
    completions: [],
    createdAt: '2026-12-01T12:00:00.000Z',
    refreshedAt: null,
    failedSources: [],
    releaseOrigin: null,
    criticScore: null,
    criticScoreOrigin: null,
    metacriticSlug: null,
    playtimeMain: null,
    playtimeMainExtra: null,
    playtimeOrigin: null,
    hltbId: null,
    releaseHistory: [],
    ...extra,
  };
}
