import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useCategories } from '@/data/categories';
import { useDeleteGame, useGame, type Game } from '@/data/games';
import { useMyPlatforms } from '@/data/preferences';
import type { PlatformKey } from '@/domain/platforms/catalog';
import { BackLink } from '@/ui/BackLink';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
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
      <GameView game={game} categories={categories.data ?? []} />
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
      <Completions completions={game.completions} />
      <ReleaseTimeline gameId={game.id} />
      <ExternalLinks title={game.title} platform={game.platform} />
      <Button
        variant="secondary"
        className="self-start"
        onClick={() => {
          remove.reset();
          setDialog('delete');
        }}
      >
        Excluir jogo
      </Button>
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
    <PageShell title={title} headerAction={<BackLink />}>
      {content}
    </PageShell>
  );
}
