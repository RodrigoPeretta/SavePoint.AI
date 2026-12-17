import { useState } from 'react';
import { useBackgroundRefresh } from '@/data/game-refresh';
import { useUpdateGame, type Game } from '@/data/games';
import { localToday, monthStart, yearOf } from '@/domain/dates';
import {
  changesSources,
  validateGameEdit,
  type DelayAnswer,
  type EditRefusal,
} from '@/domain/games/edit-game';
import { hoursText } from '@/domain/games/playtime';
import type {
  Release,
  ReleaseFields as Fields,
  ReleasePrecision,
} from '@/domain/games/release';
import { hltbUrl, metacriticUrl } from '@/domain/games/source-links';
import { platformName, type PlatformKey } from '@/domain/platforms/catalog';
import { useOnline } from '@/lib/use-online';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Message } from '@/ui/Message';
import { Select } from '@/ui/Select';
import { TextField } from '@/ui/TextField';
import { CategoryField, categoryChoice } from './CategoryField';
import { DelayQuestionDialog } from './DelayQuestionDialog';
import { editMessage } from './detail-texts';
import { SAVE_FAILED } from './messages';
import { MonthYearFields, monthYearOf, typedMonth } from './MonthYearFields';
import { ReleaseFields } from './ReleaseFields';

interface GameEditFormProps {
  game: Game;
  myPlatforms: readonly PlatformKey[];
  onDone: () => void;
}

interface ReleaseDraft {
  readonly precision: ReleasePrecision | null;
  readonly fields: Fields;
}

/** The stored release as the manual release controls hold it (F03 S10). */
function fieldsOf(release: Release): Fields {
  const date = release.date ?? '';
  const month = Number(date.slice(5, 7));
  return {
    date: release.precision === 'day' ? date : '',
    month: release.precision === 'month' ? String(month) : '',
    quarter:
      release.precision === 'quarter'
        ? String(Math.floor((month - 1) / 3) + 1)
        : '',
    year: date.slice(0, 4),
  };
}

function categoryValue(game: Game): string {
  if (game.categoryGenre !== null) return game.categoryGenre;
  if (game.accountCategoryId !== null) {
    return `account:${game.accountCategoryId}`;
  }
  return '';
}

interface SourceDraft {
  readonly criticScore: string;
  readonly playtimeMainExtra: string;
  readonly playtimeMain: string;
  readonly metacriticLink: string;
  readonly hltbLink: string;
}

/** The stored score, times and pages as the fields show them (F06 S14). */
function sourceFieldsOf(game: Game): SourceDraft {
  const { criticScore, playtimeMain, playtimeMainExtra } = game;
  return {
    criticScore: criticScore === null ? '' : String(criticScore),
    playtimeMainExtra:
      playtimeMainExtra === null ? '' : hoursText(playtimeMainExtra),
    playtimeMain: playtimeMain === null ? '' : hoursText(playtimeMain),
    metacriticLink:
      game.metacriticSlug === null ? '' : metacriticUrl(game.metacriticSlug),
    hltbLink: game.hltbId === null ? '' : hltbUrl(game.hltbId),
  };
}

/**
 * "Editar" (S4, S5, R17): every field of the game at once, in place of the read
 * view. "Salvar" checks the domain rules, writes the fields with the new locks
 * and goes back; "Cancelar" goes back without saving. A date that would count as
 * a delay is asked about first (R29). What a source fills follows the game until
 * it is touched: a background refresh may change it while the form is open, and an
 * untouched field must not be saved as a change by hand. A new page or platform
 * refreshes the game once saved (F06 S15).
 */
export function GameEditForm({
  game,
  myPlatforms,
  onDone,
}: GameEditFormProps): React.JSX.Element {
  const online = useOnline();
  const refreshGame = useBackgroundRefresh();
  const update = useUpdateGame(({ id, refresh }) => {
    if (refresh) refreshGame({ id });
  });
  const today = localToday();
  const currentYear = yearOf(today);

  const [title, setTitle] = useState(game.title);
  const [platform, setPlatform] = useState(game.platform);
  const [typedRelease, setTypedRelease] = useState<ReleaseDraft | null>(null);
  const { precision, fields } = typedRelease ?? {
    precision: game.release.precision,
    fields: fieldsOf(game.release),
  };
  const [typedCover, setCoverUrl] = useState<string | null>(null);
  const coverUrl = typedCover ?? game.coverUrl ?? '';
  const [typedCategory, setCategory] = useState<string | null>(null);
  const category = typedCategory ?? categoryValue(game);
  const [typedSources, setTypedSources] = useState<Partial<SourceDraft>>({});
  const sources: SourceDraft = { ...sourceFieldsOf(game), ...typedSources };
  const sourceField = (
    name: keyof SourceDraft,
  ): Pick<React.ComponentProps<typeof TextField>, 'value' | 'onChange'> => ({
    value: sources[name],
    onChange: ({ target }) => {
      setTypedSources((typed) => ({ ...typed, [name]: target.value }));
    },
  });
  const [startedOn, setStartedOn] = useState(game.startedOn ?? '');
  const [abandoned, setAbandoned] = useState(() =>
    monthYearOf(game.abandonedMonth ?? monthStart(today)),
  );
  const [refusals, setRefusals] = useState<readonly EditRefusal[]>([]);
  /** The new release while "Foi adiado ou é correção?" is open. */
  const [asking, setAsking] = useState<Release | null>(null);

  // R5: the game's platform stays available even if no longer in Minhas plataformas.
  const platforms: readonly string[] = myPlatforms.some(
    (key) => key === game.platform,
  )
    ? myPlatforms
    : [...myPlatforms, game.platform];
  const isAbandoned = game.backlogStatus === 'ABANDONADO';
  const error = (...reasons: EditRefusal[]): string | undefined => {
    const found = reasons.find((reason) => refusals.includes(reason));
    return found === undefined ? undefined : editMessage(found, currentYear);
  };

  const save = (answer?: DelayAnswer): void => {
    setAsking(null);
    if (update.isPending) return;
    const outcome = validateGameEdit(
      game,
      {
        title,
        platform,
        precision,
        releaseFields: fields,
        coverUrl,
        ...categoryChoice(category),
        startedOn:
          game.startedOn === null || startedOn === '' ? null : startedOn,
        abandonedMonth: isAbandoned ? typedMonth(abandoned) : null,
        ...sources,
      },
      myPlatforms,
      today,
      answer,
    );
    if (!outcome.ok) {
      setRefusals(outcome.reason);
      return;
    }
    setRefusals([]);
    if (outcome.value.needsDelayAnswer) {
      setAsking(outcome.value.release);
      return;
    }
    const edit = outcome.value;
    update.mutate(
      {
        id: game.id,
        edit,
        refresh: game.igdbId !== null && changesSources(game, edit),
      },
      { onSuccess: onDone },
    );
  };

  return (
    <Card title="Editar">
      <div className="grid w-full items-start gap-3 lg:grid-cols-2 lg:gap-x-6">
        <TextField
          label="Título"
          value={title}
          maxLength={250}
          error={error('title-required', 'title-too-long')}
          onChange={(event) => {
            setTitle(event.target.value);
          }}
        />
        <Select
          label="Plataforma"
          value={platform}
          error={error('platform-not-allowed')}
          onChange={setPlatform}
        >
          {platforms.map((key) => (
            <option key={key} value={key}>
              {platformName(key)}
            </option>
          ))}
        </Select>
        <ReleaseFields
          precision={precision}
          fields={fields}
          error={error('release-required', 'release-year-out-of-range')}
          onPrecision={(next) => {
            setTypedRelease({ precision: next, fields });
          }}
          onFields={(next) => {
            setTypedRelease({ precision, fields: next });
          }}
        />
        <TextField
          label="Capa"
          type="url"
          inputMode="url"
          placeholder="https://"
          value={coverUrl}
          maxLength={600}
          error={error('cover-invalid')}
          onChange={(event) => {
            setCoverUrl(event.target.value);
          }}
        />
        <CategoryField
          value={category}
          onChange={setCategory}
          error={error('category-required')}
        />
        <TextField
          label="Nota da crítica (0 a 100)"
          inputMode="numeric"
          maxLength={10}
          error={error('score-invalid')}
          {...sourceField('criticScore')}
        />
        <TextField
          label="Main + Extra (horas)"
          inputMode="decimal"
          maxLength={10}
          error={error('playtime-main-extra-invalid')}
          {...sourceField('playtimeMainExtra')}
        />
        <TextField
          label="Main (horas)"
          inputMode="decimal"
          maxLength={10}
          error={error('playtime-main-invalid')}
          {...sourceField('playtimeMain')}
        />
        <TextField
          label="Link do Metacritic"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={600}
          error={error('metacritic-link-invalid')}
          {...sourceField('metacriticLink')}
        />
        <TextField
          label="Link do HowLongToBeat"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={600}
          error={error('hltb-link-invalid')}
          {...sourceField('hltbLink')}
        />
        {game.startedOn === null ? null : (
          <TextField
            label="Data de início"
            type="date"
            value={startedOn}
            max={today}
            error={error('started-on-future')}
            onChange={(event) => {
              setStartedOn(event.target.value);
            }}
          />
        )}
        {isAbandoned ? (
          <MonthYearFields
            value={abandoned}
            onChange={setAbandoned}
            currentYear={currentYear}
            monthLabel="Mês do abandono"
            yearLabel="Ano do abandono"
            error={error('month-out-of-range')}
          />
        ) : null}
      </div>
      {update.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <div className="flex w-full flex-wrap gap-2">
        <Button
          onClick={() => {
            save();
          }}
          disabled={!online || update.isPending}
        >
          {update.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancelar
        </Button>
      </div>
      <DelayQuestionDialog
        from={game.release}
        to={asking}
        onAnswer={save}
        onBack={() => {
          setAsking(null);
        }}
      />
    </Card>
  );
}
