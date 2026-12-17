import type { AccountCategory } from '@/data/categories';
import type { Game } from '@/data/games';
import type { SkippedSite } from '@/data/refresh-all';
import { formatDay, formatMonth } from '@/domain/dates';
import type { BacklogAction } from '@/domain/games/backlog';
import type { EditRefusal } from '@/domain/games/edit-game';
import { genreName, isGenreKey } from '@/domain/games/genres';
import type { LockableField } from '@/domain/games/locks';
import { formatHours } from '@/domain/games/playtime';
import type { GameChange, RefreshFailure } from '@/domain/games/refresh';
import {
  SUBSCRIPTION_SERVICES,
  WATCH_YEAR_AHEAD,
  WATCH_YEAR_MIN,
} from '@/domain/games/new-game';
import type { OwnershipRefusal } from '@/domain/games/ownership';
import {
  formatRelease,
  RELEASE_YEAR_AHEAD,
  RELEASE_YEAR_MIN,
} from '@/domain/games/release';

/** Texts of the detail (S1, S5, S8, S9), derived from the game. */

export const FIELD_NAMES: Record<LockableField, string> = {
  release: 'Lançamento',
  cover: 'Capa',
  category: 'Categoria',
  score: 'Nota da crítica',
  playtime: 'Tempo de jogo',
};

export const ACTION_NAMES: Record<BacklogAction, string> = {
  queue: 'Pôr na fila',
  start: 'Começar a jogar',
  complete: 'Zerei',
  abandon: 'Abandonei',
  remove: 'Tirar do backlog',
  replay: 'Jogar de novo',
  'undo-completion': 'Desfazer Zerei',
};

function serviceName(game: Game): string | null {
  if (game.subscriptionService === 'OUTRO') return game.subscriptionServiceName;
  return (
    SUBSCRIPTION_SERVICES.find((item) => item.key === game.subscriptionService)
      ?.name ?? null
  );
}

/** S1: "De olho · lista de 2027", "Comprado · 02/11/2026 · planejada"... */
export function ownershipText(game: Game): string {
  switch (game.ownership) {
    case 'DE_OLHO':
      return game.watchYear === null
        ? 'De olho'
        : `De olho · lista de ${String(game.watchYear)}`;
    case 'COMPRADO': {
      const parts = ['Comprado'];
      if (game.purchasedOn !== null) parts.push(formatDay(game.purchasedOn));
      parts.push(game.purchasePlanned === true ? 'planejada' : 'fora da lista');
      return parts.join(' · ');
    }
    case 'ASSINATURA': {
      const parts = ['Assinatura'];
      const service = serviceName(game);
      if (service !== null) parts.push(service);
      if (game.subscriptionEndsOn !== null) {
        parts.push(`sai em ${formatDay(game.subscriptionEndsOn)}`);
      }
      return parts.join(' · ');
    }
    case 'NAO_TENHO':
      return 'Não tenho';
  }
}

/** S1: "Fora do backlog", "Na fila", "Jogando desde 01/12/2026", "Zerado", "Abandonado em nov/2026". */
export function backlogText(game: Game): string {
  switch (game.backlogStatus) {
    case null:
      return 'Fora do backlog';
    case 'NA_FILA':
      return 'Na fila';
    case 'JOGANDO':
      return game.startedOn === null
        ? 'Jogando'
        : `Jogando desde ${formatDay(game.startedOn)}`;
    case 'ZERADO':
      return 'Zerado';
    case 'ABANDONADO':
      return game.abandonedMonth === null
        ? 'Abandonado'
        : `Abandonado em ${formatMonth(game.abandonedMonth)}`;
  }
}

export function categoryText(
  game: Pick<Game, 'categoryGenre' | 'accountCategoryId'>,
  categories: readonly AccountCategory[],
): string {
  if (game.categoryGenre !== null && isGenreKey(game.categoryGenre)) {
    return genreName(game.categoryGenre);
  }
  const own = categories.find((item) => item.id === game.accountCategoryId);
  return own?.name ?? 'Sem categoria';
}

/** S4: "Lançamento: 15/03/2027 → 20/05/2027 (adiado)", "Capa nova"... */
export function changeText(
  change: GameChange,
  categories: readonly AccountCategory[],
): string {
  switch (change.kind) {
    case 'release':
      return `Lançamento: ${formatRelease(change.from)} → ${formatRelease(change.to)}${change.delay ? ' (adiado)' : ''}`;
    case 'watch-year':
      return `Lista De olho: ${String(change.from)} → ${String(change.to)}`;
    case 'cover':
      return 'Capa nova';
    case 'category': {
      const from = categoryText(
        {
          categoryGenre: change.from,
          accountCategoryId: change.fromAccountCategoryId,
        },
        categories,
      );
      const to = categoryText(
        { categoryGenre: change.to, accountCategoryId: null },
        categories,
      );
      return `Categoria: ${from} → ${to}`;
    }
    case 'score': {
      const { from, fromOverall, to, overall } = change;
      const after = scoreText(to, overall);
      if (from === null) return `Nota da crítica: ${after}`;
      // Said once when both scores are the overall one.
      return `Nota da crítica: ${scoreText(from, fromOverall && !overall)} → ${after}`;
    }
    case 'playtime': {
      const times = [
        timeText(change.mainExtra, 'Main + Extra'),
        timeText(change.main, 'Main'),
      ].filter((text) => text !== null);
      return `Tempo: ${times.join(' · ')}${change.origin === 'igdb' ? ' (IGDB)' : ''}`;
    }
    case 'source-page':
      return `O ${SITE_NAMES[change.source]} mudou de página: confira o link em Editar.`;
  }
}

/** R35: "93", or "82 (nota geral)" for the overall score of the page. */
function scoreText(score: number, overall: boolean): string {
  return overall ? `${String(score)} (nota geral)` : String(score);
}

function timeText(hours: number | null, name: string): string | null {
  return hours === null ? null : `${formatHours(hours)} (${name})`;
}

const SITE_NAMES = {
  metacritic: 'Metacritic',
  hltb: 'HowLongToBeat',
} as const;

const IGDB_FAILURES = {
  'source-down':
    'O IGDB não respondeu. Data, capa e categoria ficaram como estavam.',
  'not-found': 'O IGDB não tem mais este jogo.',
  'no-playtime': 'O IGDB não informou o tempo de jogo.',
} as const;

/** F06 S7: what a source did not give. */
export function failureText(failure: RefreshFailure): string {
  if (failure.source === 'igdb') return IGDB_FAILURES[failure.reason];
  const site = SITE_NAMES[failure.source];
  return failure.reason === 'source-down'
    ? `O ${site} não respondeu.`
    : `A página do ${site} não existe mais. Troque o link em Editar.`;
}

/** F06 S10: the site the Atualizar tudo stopped asking. */
export function skippedText({ site, games }: SkippedSite): string {
  return `O ${SITE_NAMES[site]} parou de responder e foi pulado em ${String(games)} ${games === 1 ? 'jogo' : 'jogos'}.`;
}

/** S7: "Atualizado hoje", "Atualizado há 12 dias", "Nunca atualizado". */
export function ageText(days: number | null): string {
  if (days === null) return 'Nunca atualizado';
  if (days <= 0) return 'Atualizado hoje';
  return days === 1
    ? 'Atualizado há 1 dia'
    : `Atualizado há ${String(days)} dias`;
}

/** S5: the message of each refusal of the "Editar" form. */
export function editMessage(reason: EditRefusal, currentYear: number): string {
  switch (reason) {
    case 'title-required':
      return 'Informe o título.';
    case 'title-too-long':
      return 'Título com até 200 caracteres.';
    case 'release-required':
      return 'Informe o lançamento.';
    case 'release-year-out-of-range':
      return `Ano entre ${String(RELEASE_YEAR_MIN)} e ${String(currentYear + RELEASE_YEAR_AHEAD)}.`;
    case 'cover-invalid':
      return 'Use um link https:// de até 500 caracteres.';
    case 'platform-not-allowed':
      return 'Escolha uma das suas plataformas.';
    case 'started-on-future':
      return 'A data não pode ser futura.';
    case 'category-required':
      return 'Escolha a categoria.';
    case 'month-out-of-range':
      return MONTH_OUT_OF_RANGE;
    case 'score-invalid':
      return 'Nota de 0 a 100, sem casas decimais.';
    case 'playtime-main-extra-invalid':
    case 'playtime-main-invalid':
      return 'Horas de 0,1 a 9999,9, com uma casa decimal.';
    case 'metacritic-link-invalid':
      return 'Use o link da página do jogo no Metacritic.';
    case 'hltb-link-invalid':
      return 'Use o link da página do jogo no HowLongToBeat.';
  }
}

/** S8: the message of each refusal of "Mudar posse". */
export function ownershipMessage(
  reason: OwnershipRefusal,
  currentYear: number,
): string {
  switch (reason) {
    case 'watch-year-out-of-range':
      return `Ano entre ${String(WATCH_YEAR_MIN)} e ${String(currentYear + WATCH_YEAR_AHEAD)}.`;
    case 'date-invalid':
      return 'Data inválida.';
    case 'purchase-date-future':
      return 'A data não pode ser futura.';
    case 'service-required':
      return 'Escolha o serviço.';
    case 'service-name-required':
      return 'Informe o nome do serviço (até 40 caracteres).';
  }
}

export const MONTH_OUT_OF_RANGE = 'Mês entre jan/1970 e o mês atual.';
export const COMMENT_TOO_LONG = 'Comentário com até 140 caracteres.';
