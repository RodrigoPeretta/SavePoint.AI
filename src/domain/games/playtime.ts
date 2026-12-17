import type { GameState } from './game.js';

/** The two play times of a source, in hours; zero and `null` are no time (R36). */
export interface SourceTimes {
  readonly main: number | null;
  readonly mainExtra: number | null;
}

/** What HowLongToBeat said: its times, that it has none, or nothing (failed or not asked). */
export type HltbTimes = SourceTimes | 'none' | 'no-answer';

export type PlaytimeState = Pick<
  GameState,
  'playtimeMain' | 'playtimeMainExtra' | 'playtimeOrigin'
>;

/** The largest time the app holds (R38; `numeric(5,1)`). */
export const HOURS_MAX = 9999.9;

/** Hours with one decimal place from the seconds of a source; `null` for no time. */
export function hoursFromSeconds(
  seconds: number | null | undefined,
): number | null {
  const hours = Math.round((seconds ?? 0) / 360) / 10;
  return hours > 0 && hours <= HOURS_MAX ? hours : null;
}

function known(hours: number | null): number | null {
  return hours === null || hours <= 0 ? null : hours;
}

function hasTime(times: SourceTimes): boolean {
  return known(times.main) !== null || known(times.mainExtra) !== null;
}

/**
 * Both times from one source. The stored ones only fill what the source lacks
 * when they came from it too (R26).
 */
function fromSource(
  game: Readonly<PlaytimeState>,
  origin: 'hltb' | 'igdb',
  times: SourceTimes,
): PlaytimeState {
  const same = game.playtimeOrigin === origin;
  return {
    playtimeMain: known(times.main) ?? (same ? game.playtimeMain : null),
    playtimeMainExtra:
      known(times.mainExtra) ?? (same ? game.playtimeMainExtra : null),
    playtimeOrigin: origin,
  };
}

/**
 * R36: whether the IGDB time is the one to use: HowLongToBeat said it has none
 * and no time of its own is stored, or it did not answer and the game has no
 * time at all.
 */
export function usesIgdbTime(
  game: Readonly<PlaytimeState>,
  hltb: HltbTimes,
): boolean {
  if (hltb === 'no-answer') {
    return game.playtimeMain === null && game.playtimeMainExtra === null;
  }
  return (hltb === 'none' || !hasTime(hltb)) && game.playtimeOrigin !== 'hltb';
}

/**
 * R36: the play time the game has after the sources answered. `igdb` is `null`
 * when IGDB did not say its time.
 */
export function nextPlaytime(
  game: Readonly<PlaytimeState>,
  hltb: HltbTimes,
  igdb: SourceTimes | null,
): PlaytimeState {
  if (typeof hltb === 'object' && hasTime(hltb)) {
    return fromSource(game, 'hltb', hltb);
  }
  if (igdb !== null && hasTime(igdb) && usesIgdbTime(game, hltb)) {
    return fromSource(game, 'igdb', igdb);
  }
  return {
    playtimeMain: game.playtimeMain,
    playtimeMainExtra: game.playtimeMainExtra,
    playtimeOrigin: game.playtimeOrigin,
  };
}

function tenths(hours: number | null): number {
  return Math.round((hours ?? 0) * 10);
}

/** S8: one of the times is new, the source is another, or a time moved 1 h or more. */
export function playtimeChanged(
  from: Readonly<PlaytimeState>,
  to: Readonly<PlaytimeState>,
): boolean {
  const moved = (before: number | null, after: number | null): boolean =>
    before === null
      ? after !== null
      : Math.abs(tenths(after) - tenths(before)) >= 10;
  return (
    from.playtimeOrigin !== to.playtimeOrigin ||
    moved(from.playtimeMain, to.playtimeMain) ||
    moved(from.playtimeMainExtra, to.playtimeMainExtra)
  );
}

/** `48.7` as "48,7". */
export function hoursText(hours: number): string {
  return String(hours).replace('.', ',');
}

/** `48.7` as "48,7 h". */
export function formatHours(hours: number): string {
  return `${hoursText(hours)} h`;
}
