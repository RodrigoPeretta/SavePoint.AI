import type { GameSearchResult } from '@shared/games-search';
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useBackgroundRefresh } from '@/data/game-refresh';
import { useAddGame, type DuplicateGame } from '@/data/games';
import { localToday, yearOf } from '@/domain/dates';
import {
  defaultWatchYear,
  newGameRefusals,
  buildNewGame,
  type BacklogOwnership,
  type Destination,
  type NewGameInput,
  type NewGameRefusal,
  type SubscriptionService,
} from '@/domain/games/new-game';
import {
  formatRelease,
  releaseFromFields,
  type ReleaseFields as Fields,
  type ReleasePrecision,
} from '@/domain/games/release';
import {
  initialPlatform,
  releaseOnPlatform,
  suggestedGenre,
} from '@/domain/games/search-choice';
import { platformByKey, type PlatformKey } from '@/domain/platforms/catalog';
import { useOnline } from '@/lib/use-online';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';
import { CategoryField, categoryChoice } from './CategoryField';
import { DestinationFields } from './DestinationFields';
import { refusalMessage, SAVE_FAILED } from './messages';
import { ReleaseFields } from './ReleaseFields';

export type FormSource =
  { kind: 'igdb'; result: GameSearchResult } | { kind: 'manual' };

interface GameFormProps {
  source: FormSource;
  myPlatforms: readonly PlatformKey[];
  /** The search filter, used to fill in the platform (S7). */
  filter: PlatformKey | null;
  onBack: () => void;
}

const NO_FIELDS: Fields = { date: '', month: '', quarter: '', year: '' };

/**
 * Form of a game picked from IGDB (S7) or typed by hand (S10): platform,
 * release, category (S9) and destination (S8). "Salvar" checks the domain rules
 * (R7 to R10), then the duplicate (R16, S13), saves and opens the game (S12).
 */
export function GameForm({
  source,
  myPlatforms,
  filter,
  onBack,
}: GameFormProps): React.JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const online = useOnline();
  const refresh = useBackgroundRefresh();
  // S8: a game saved from IGDB refreshes itself.
  const addGame = useAddGame((id, { igdbId }) => {
    if (igdbId !== null) refresh({ id, igdbId });
  });
  const saveRef = useRef<HTMLButtonElement>(null);
  const igdb = source.kind === 'igdb' ? source.result : null;
  // The tab "+" was opened from, kept for the game's "Voltar" (BackLink).
  const backState: unknown = location.state;

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<PlatformKey | null>(() =>
    igdb === null ? null : initialPlatform(myPlatforms, filter, igdb.platforms),
  );
  const [precision, setPrecision] = useState<ReleasePrecision | null>(null);
  const [fields, setFields] = useState<Fields>(NO_FIELDS);
  const [category, setCategory] = useState<string>(
    () => (igdb === null ? null : suggestedGenre(igdb.genres)) ?? '',
  );
  const [destination, setDestination] = useState<Destination | null>(null);
  /** The typed watch-list year; `null` follows the R7 default. */
  const [watchYear, setWatchYear] = useState<string | null>(null);
  const [service, setService] = useState<SubscriptionService | null>(null);
  const [serviceName, setServiceName] = useState('');
  const [backlogOwnership, setBacklogOwnership] =
    useState<BacklogOwnership>('COMPRADO');
  const [submitted, setSubmitted] = useState(false);
  const [duplicate, setDuplicate] = useState<DuplicateGame | null>(null);

  const today = localToday();
  const currentYear = yearOf(today);
  const manualRelease =
    igdb === null ? releaseFromFields(precision, fields, today) : null;
  const picked =
    igdb === null ? null : releaseOnPlatform(igdb.releases, platform);
  const release =
    picked?.release ??
    (manualRelease?.ok === true ? manualRelease.value : null);
  const suggested = igdb === null ? null : suggestedGenre(igdb.genres);
  const shownWatchYear = watchYear ?? String(defaultWatchYear(release, today));

  const input: NewGameInput = {
    title: igdb === null ? title : igdb.title,
    platform,
    igdbId: igdb?.igdbId ?? null,
    coverUrl: igdb?.coverUrl ?? null,
    release,
    releaseOrigin: picked?.origin ?? null,
    ...categoryChoice(category),
    suggestedGenre: suggested,
    destination,
    watchYear: /^\d+$/.test(shownWatchYear.trim())
      ? Number(shownWatchYear.trim())
      : Number.NaN,
    service,
    serviceName,
    backlogOwnership,
  };

  const refusals = submitted ? newGameRefusals(input, today) : [];
  const error = (reason: NewGameRefusal): string | undefined =>
    refusals.includes(reason) ? refusalMessage(reason, currentYear) : undefined;
  const releaseError =
    submitted && manualRelease !== null && !manualRelease.ok
      ? refusalMessage(manualRelease.reason, currentYear)
      : undefined;

  const save = (ignoreDuplicate: boolean): void => {
    setSubmitted(true);
    if (addGame.isPending) return;
    const built = buildNewGame(input, today);
    if (!built.ok) return;
    addGame.mutate(
      { game: built.value, ignoreDuplicate },
      {
        onSuccess: (outcome) => {
          if (outcome.kind === 'duplicate') {
            setDuplicate(outcome.existing);
            return;
          }
          void navigate(`/jogos/${outcome.id}`, {
            replace: true,
            state: backState,
          });
        },
      },
    );
  };

  const openExisting = (existing: DuplicateGame): void => {
    void navigate(`/jogos/${existing.id}`, {
      replace: true,
      state: backState,
    });
  };

  return (
    <>
      <Button variant="secondary" onClick={onBack} className="self-start">
        Voltar à busca
      </Button>
      <Card>
        {igdb === null ? (
          <TextField
            label="Título"
            value={title}
            maxLength={250}
            error={error('title-required') ?? error('title-too-long')}
            onChange={(event) => {
              setTitle(event.target.value);
            }}
            className="w-full"
          />
        ) : (
          <div className="flex w-full min-w-0 items-start gap-3">
            {igdb.coverUrl === null ? null : (
              <img
                src={igdb.coverUrl}
                alt={`Capa de ${igdb.title}`}
                width={72}
                height={96}
                className="h-24 w-18 shrink-0 rounded-sm object-cover"
              />
            )}
            <h2 className="min-w-0 font-display text-xl font-semibold wrap-anywhere text-text">
              {igdb.title}
            </h2>
          </div>
        )}
        <div className="grid w-full items-start gap-3 lg:grid-cols-2 lg:gap-x-6">
          <Select
            label="Plataforma"
            value={platform ?? ''}
            error={error('platform-required')}
            onChange={(next) => {
              setPlatform(myPlatforms.find((key) => key === next) ?? null);
              setWatchYear(null);
            }}
          >
            <option value="" />
            {myPlatforms.map((key) => (
              <option key={key} value={key}>
                {platformByKey(key).name}
              </option>
            ))}
          </Select>
          {igdb === null ? (
            <ReleaseFields
              precision={precision}
              fields={fields}
              error={releaseError}
              onPrecision={(next) => {
                setPrecision(next);
                setWatchYear(null);
              }}
              onFields={(next) => {
                setFields(next);
                setWatchYear(null);
              }}
            />
          ) : (
            <dl className="flex flex-col gap-1">
              <dt className="text-sm font-semibold text-text">Lançamento</dt>
              <dd className="text-text">
                {formatRelease(release ?? { precision: 'tbd', date: null })}
              </dd>
            </dl>
          )}
          <CategoryField
            value={category}
            onChange={setCategory}
            error={error('category-required')}
          />
          <DestinationFields
            values={{
              destination,
              watchYear: shownWatchYear,
              service,
              serviceName,
              backlogOwnership,
            }}
            errors={{
              destination: error('destination-required'),
              watchYear: error('watch-year-out-of-range'),
              service: error('service-required'),
              serviceName: error('service-name-required'),
            }}
            onDestination={setDestination}
            onWatchYear={setWatchYear}
            onService={setService}
            onServiceName={setServiceName}
            onBacklogOwnership={setBacklogOwnership}
          />
        </div>
        {addGame.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
        <Button
          ref={saveRef}
          onClick={() => {
            save(false);
          }}
          disabled={!online}
          className="w-full lg:w-60"
        >
          Salvar
        </Button>
      </Card>
      <Dialog
        open={duplicate !== null}
        onOpenChange={(open) => {
          if (!open) setDuplicate(null);
        }}
        title="Jogo já cadastrado"
        description={
          duplicate === null
            ? ''
            : `Você já cadastrou ${duplicate.title} em ${platformByKey(duplicate.platform).name}.`
        }
        returnFocusTo={saveRef}
      >
        <Button
          onClick={() => {
            if (duplicate !== null) openExisting(duplicate);
          }}
        >
          Abrir o existente
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setDuplicate(null);
            save(true);
          }}
        >
          Cadastrar mesmo assim
        </Button>
      </Dialog>
    </>
  );
}
