import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useCategories } from '@/data/categories';
import { useDeleteGame, useGame, type Game } from '@/data/games';
import { useMyPlatforms } from '@/data/preferences';
import type { PlatformKey } from '@/domain/platforms/catalog';
import { useContentFocus } from '@/lib/use-content-focus';
import { BackLink, originTab } from '@/ui/BackLink';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CoverBackdrop } from '@/ui/CoverBackdrop';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { TextLink } from '@/ui/TextLink';
import { BacklogActions } from './BacklogActions';
import { Completions } from './Completions';
import { DeleteGameDialog } from './DeleteGameDialog';
import { ExternalLinks } from './ExternalLinks';
import { GameEditForm } from './GameEditForm';
import { GameView } from './GameView';
import { LinkIgdbDialog } from './LinkIgdbDialog';
import { OwnershipDialog } from './OwnershipDialog';
import { RefreshPanel } from './RefreshPanel';
import { ReleaseTimeline } from './ReleaseTimeline';

type OpenDialog = 'ownership' | 'link' | 'delete' | null;

interface GameDetailProps {
  game: Game;
  myPlatforms: readonly PlatformKey[];
  /** The delete lives in the page: it stays mounted after the game is gone (R24). */
  remove: ReturnType<typeof useDeleteGame>;
  onDelete: () => void;
}

function GameDetail({
  game,
  myPlatforms,
  remove,
  onDelete,
}: GameDetailProps): React.JSX.Element {
  const categories = useCategories();
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  useContentFocus(editing ? 'edit' : 'read');
  const close = (): void => {
    setDialog(null);
  };

  if (editing) {
    return (
      <GameEditForm
        game={game}
        myPlatforms={myPlatforms}
        onDone={() => {
          setEditing(false);
        }}
      />
    );
  }

  return (
    <>
      {/* Two columns on the desktop; the phone stacks them in the same order. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <GameView game={game} categories={categories.data ?? []} />
          <RefreshPanel game={game} categories={categories.data ?? []} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(true);
              }}
            >
              Editar
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setDialog('ownership');
              }}
            >
              Mudar posse
            </Button>
            {game.igdbId === null ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setDialog('link');
                }}
              >
                Ligar ao IGDB
              </Button>
            ) : null}
          </div>
          <BacklogActions game={game} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Completions completions={game.completions} />
          <ReleaseTimeline history={game.releaseHistory} />
          <ExternalLinks title={game.title} platform={game.platform} />
          <Button
            variant="danger"
            className="self-start"
            onClick={() => {
              remove.reset();
              setDialog('delete');
            }}
          >
            Excluir jogo
          </Button>
        </div>
      </div>
      <OwnershipDialog
        game={game}
        open={dialog === 'ownership'}
        onClose={close}
      />
      <LinkIgdbDialog
        game={game}
        myPlatforms={myPlatforms}
        open={dialog === 'link'}
        onClose={close}
      />
      <DeleteGameDialog
        title={game.title}
        open={dialog === 'delete'}
        pending={remove.isPending}
        failed={remove.isError}
        onClose={close}
        onConfirm={onDelete}
      />
    </>
  );
}

/**
 * Game detail (`/jogos/:id`, F04): the game read from the collection
 * (architecture/TD-15), its edition with locks, ownership, backlog actions,
 * completions, release history, external links and deletion. A game that does
 * not exist or belongs to another account (RLS hides it) is "Jogo não
 * encontrado.".
 */
export function GamePage(): React.JSX.Element {
  const { id = '' } = useParams();
  const game = useGame(id);
  const myPlatforms = useMyPlatforms();
  const navigate = useNavigate();
  const location = useLocation();
  const remove = useDeleteGame();
  const loadFailed = game.isError || myPlatforms.isError;

  let title = 'Jogo';
  let content: React.JSX.Element;
  if (game.data === null) {
    content = (
      <Card>
        <Message>Jogo não encontrado.</Message>
        <TextLink to="/">Backlog</TextLink>
      </Card>
    );
  } else if (game.data === undefined || myPlatforms.data === undefined) {
    content = loadFailed ? (
      <>
        <Message tone="error">Não foi possível carregar o jogo.</Message>
        <Button
          variant="secondary"
          onClick={() => {
            void game.refetch();
            void myPlatforms.refetch();
          }}
          className="self-start"
        >
          Tentar de novo
        </Button>
      </>
    ) : (
      <Message>Carregando…</Message>
    );
  } else {
    title = game.data.title;
    content = (
      <GameDetail
        key={game.data.id}
        game={game.data}
        myPlatforms={myPlatforms.data}
        remove={remove}
        onDelete={() => {
          remove.mutate(id, {
            onSuccess: () => {
              void navigate('/', { replace: true });
            },
          });
        }}
      />
    );
  }

  return (
    <div className="relative isolate">
      <CoverBackdrop
        coverUrl={game.data?.coverUrl ?? null}
        tab={originTab(location.state).key}
      />
      <PageShell title={title} titleFont="display" top={<BackLink overCover />}>
        {content}
      </PageShell>
    </div>
  );
}
