import type { GameSearchResult } from '@shared/games-search';
import { useState } from 'react';
import { useBackgroundRefresh } from '@/data/game-refresh';
import { useLinkIgdb, type Game } from '@/data/games';
import { genreName, isGenreKey } from '@/domain/games/genres';
import { linkToIgdb, type IgdbLinkPatch } from '@/domain/games/link-igdb';
import { formatRelease } from '@/domain/games/release';
import { isPlatformKey, type PlatformKey } from '@/domain/platforms/catalog';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { SAVE_FAILED } from './messages';
import { SearchPanel } from './SearchPanel';

interface LinkIgdbDialogProps {
  game: Game;
  myPlatforms: readonly PlatformKey[];
  open: boolean;
  onClose: () => void;
}

/** S7: what the link changes, one line per lockable field. */
function summary(game: Game, patch: IgdbLinkPatch): string[] {
  const cover =
    game.coverUrl !== null
      ? 'Capa: mantida com cadeado'
      : patch.coverUrl === null
        ? 'Capa: o IGDB não tem capa'
        : 'Capa: do IGDB';
  const release =
    game.release.precision !== 'tbd'
      ? 'Lançamento: mantido com cadeado'
      : `Lançamento: ${formatRelease(patch.release)} do IGDB`;
  const hasCategory =
    game.categoryGenre !== null || game.accountCategoryId !== null;
  const suggested =
    patch.categoryGenre !== null && isGenreKey(patch.categoryGenre)
      ? genreName(patch.categoryGenre)
      : null;
  const category = hasCategory
    ? 'Categoria: mantida com cadeado'
    : suggested === null
      ? 'Categoria: o IGDB não sugere uma'
      : `Categoria: ${suggested} do IGDB`;
  return [cover, release, category];
}

function LinkForm({
  game,
  myPlatforms,
  onClose,
}: {
  game: Game;
  myPlatforms: readonly PlatformKey[];
  onClose: () => void;
}): React.JSX.Element {
  const refresh = useBackgroundRefresh();
  // S8: a game just linked refreshes itself.
  const link = useLinkIgdb(({ id, patch }) => {
    refresh({ id, igdbId: patch.igdbId });
  });
  const own = isPlatformKey(game.platform) ? game.platform : null;
  // The game's platform is always a filter option, even if no longer in Minhas plataformas (R5).
  const platforms =
    own === null || myPlatforms.includes(own)
      ? myPlatforms
      : [...myPlatforms, own];
  const [text, setText] = useState(game.title);
  const [filter, setFilter] = useState<PlatformKey | null>(own);
  const [picked, setPicked] = useState<{
    result: GameSearchResult;
    patch: IgdbLinkPatch;
  } | null>(null);
  const [refused, setRefused] = useState(false);

  const pick = (result: GameSearchResult): void => {
    const outcome = linkToIgdb(game, result, game.platform);
    if (!outcome.ok) {
      setRefused(true);
      return;
    }
    setPicked({ result, patch: outcome.value });
  };

  if (refused) {
    return (
      <>
        <Message tone="error">Este jogo já está ligado ao IGDB.</Message>
        <Button variant="secondary" onClick={onClose}>
          Fechar
        </Button>
      </>
    );
  }

  if (picked === null) {
    return (
      <>
        <SearchPanel
          text={text}
          onText={setText}
          filter={filter}
          onFilter={setFilter}
          myPlatforms={platforms}
          onPick={pick}
        />
        <Button variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
      </>
    );
  }

  return (
    <>
      <p className="text-sm font-semibold text-text">{picked.result.title}</p>
      <ul className="flex flex-col gap-1 text-sm text-text">
        {summary(game, picked.patch).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {link.isError ? <Message tone="error">{SAVE_FAILED}</Message> : null}
      <Button
        disabled={link.isPending}
        onClick={() => {
          link.mutate(
            { id: game.id, patch: picked.patch },
            { onSuccess: onClose },
          );
        }}
      >
        {link.isPending ? 'Salvando…' : 'Ligar'}
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setPicked(null);
        }}
      >
        Voltar à busca
      </Button>
    </>
  );
}

/**
 * "Ligar ao IGDB" (R18, S7): the F03 search, opened with the game's title and
 * platform; picking a result shows what changes and "Ligar" saves it.
 */
export function LinkIgdbDialog({
  game,
  myPlatforms,
  open,
  onClose,
}: LinkIgdbDialogProps): React.JSX.Element {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="Ligar ao IGDB"
      description="Busque o jogo no IGDB. O título fica como está."
    >
      {open ? (
        <LinkForm game={game} myPlatforms={myPlatforms} onClose={onClose} />
      ) : null}
    </Dialog>
  );
}
