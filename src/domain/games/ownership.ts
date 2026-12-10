import type { Result } from '../result';
import type { GameState } from './game';
import {
  defaultWatchYear,
  subscription,
  watchYearInRange,
  type Ownership,
  type SubscriptionService,
} from './new-game';

/**
 * Change of ownership on the detail (R23, with R7 and R9). Purchase and
 * subscription fields leave when the ownership changes; the De olho year stays
 * (F07 counts it); the backlog never changes here.
 */

export interface OwnershipInput {
  readonly ownership: Ownership;
  /** De olho: the typed year; the stored one, then R7, when absent. */
  readonly watchYear?: number | null;
  /** Comprado: `YYYY-MM-DD`; today when absent. */
  readonly purchasedOn?: string | null;
  readonly service?: SubscriptionService | null;
  readonly serviceName?: string | null;
  /** Assinatura: "Sai do catálogo em", optional `YYYY-MM-DD`. */
  readonly endsOn?: string | null;
}

export interface OwnershipPatch {
  readonly ownership: Ownership;
  readonly watchYear: number | null;
  readonly purchasePlanned: boolean | null;
  readonly purchasedOn: string | null;
  readonly subscriptionService: SubscriptionService | null;
  readonly subscriptionServiceName: string | null;
  readonly subscriptionEndsOn: string | null;
}

export type OwnershipRefusal =
  | 'purchase-date-future'
  | 'service-required'
  | 'service-name-required'
  | 'watch-year-out-of-range';

type OwnershipState = Pick<
  GameState,
  'ownership' | 'watchYear' | 'purchasePlanned' | 'release'
>;

/** R23: the purchase counts as planned when it was De olho; Comprado keeps its flag. */
function plannedPurchase(game: Readonly<OwnershipState>): boolean {
  if (game.ownership === 'DE_OLHO') return true;
  if (game.ownership === 'COMPRADO') return game.purchasePlanned ?? false;
  return false;
}

/** R23: the fields to write for the new ownership, or why it cannot be saved. */
export function changeOwnership(
  game: Readonly<OwnershipState>,
  input: Readonly<OwnershipInput>,
  today: string,
): Result<OwnershipPatch, OwnershipRefusal> {
  const none = {
    watchYear: game.watchYear,
    purchasePlanned: null,
    purchasedOn: null,
    subscriptionService: null,
    subscriptionServiceName: null,
    subscriptionEndsOn: null,
  } as const;
  switch (input.ownership) {
    case 'DE_OLHO': {
      const year =
        input.watchYear ??
        game.watchYear ??
        defaultWatchYear(game.release, today);
      if (!watchYearInRange(year, today)) {
        return { ok: false, reason: 'watch-year-out-of-range' };
      }
      return {
        ok: true,
        value: { ...none, ownership: 'DE_OLHO', watchYear: year },
      };
    }
    case 'COMPRADO': {
      const purchasedOn = input.purchasedOn ?? today;
      if (purchasedOn > today) {
        return { ok: false, reason: 'purchase-date-future' };
      }
      return {
        ok: true,
        value: {
          ...none,
          ownership: 'COMPRADO',
          purchasePlanned: plannedPurchase(game),
          purchasedOn,
        },
      };
    }
    case 'ASSINATURA': {
      const service = subscription(input);
      if (!service.ok) return service;
      return {
        ok: true,
        value: {
          ...none,
          ownership: 'ASSINATURA',
          ...service.value,
          subscriptionEndsOn: input.endsOn ?? null,
        },
      };
    }
    case 'NAO_TENHO':
      return { ok: true, value: { ...none, ownership: 'NAO_TENHO' } };
  }
}
