import { useEffect, useState } from 'react';
import { useCategories } from '@/data/categories';
import {
  cancelRefreshAll,
  closeRefreshAll,
  dropRefreshAll,
  useRefreshAll,
  type RefreshAllState,
} from '@/data/refresh-all';
import { summarize, type RefreshResult } from '@/domain/games/refresh-summary';
import { MAIN_CONTENT_ID } from '@/lib/main-content';
import { useContentFocus } from '@/lib/use-content-focus';
import {
  changeText,
  failureText,
  skippedText,
} from '@/pages/games/detail-texts';
import { Button } from '@/ui/Button';
import { Dialog } from '@/ui/Dialog';
import { Message } from '@/ui/Message';
import { ProgressBar } from '@/ui/ProgressBar';
import { TextLink } from '@/ui/TextLink';

const BAR_ID = 'atualizar-tudo';

function barText(state: RefreshAllState): string | null {
  switch (state.status) {
    case 'idle':
      return null;
    case 'starting':
      return 'Buscando os jogos…';
    case 'running': {
      const progress = `Atualizando ${String(state.current)} de ${String(state.total)}`;
      return state.cancelling
        ? `${progress} · para depois deste jogo`
        : progress;
    }
    case 'failed':
      return 'Não foi possível ler os jogos. Tente de novo.';
    case 'empty':
      return 'Nenhum jogo para atualizar.';
    case 'done': {
      const { end, done, total, results } = state;
      if (end === 'offline') {
        return `Sem conexão: parou em ${String(done)} de ${String(total)}.`;
      }
      return summarize(results, end === 'cancelled' ? { done, total } : null);
    }
  }
}

/** One game of the list: its link and what happened to it. */
function ResultItem({
  result,
  onOpen,
}: {
  result: RefreshResult;
  onOpen: () => void;
}): React.JSX.Element {
  const categories = useCategories();
  let lines: string[];
  switch (result.status) {
    case 'refreshed':
      lines = [
        ...result.changes.map((change) =>
          changeText(change, categories.data ?? []),
        ),
        ...result.failures.map(failureText),
      ];
      break;
    case 'failed':
      lines = ['Não foi possível atualizar.'];
      break;
    case 'no-igdb':
      lines = ['Sem IGDB'];
      break;
  }
  return (
    <li className="flex flex-col gap-1 border-l-2 border-border pl-3">
      <TextLink to={`/jogos/${result.gameId}`} onClick={onOpen}>
        {result.title}
      </TextLink>
      <ul className="flex flex-col gap-0.5 text-sm text-text">
        {lines.map((line) => (
          <li key={line} className="wrap-anywhere">
            {line}
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * Strip of the Atualizar tudo on every screen with a session (S14 to S18): the
 * progress with "Cancelar", then the summary with "Ver mudanças" and "Fechar".
 * Leaving the session takes this layout away, which stops the sequence (S15).
 */
export function RefreshAllBar(): React.JSX.Element {
  const state = useRefreshAll();
  const [listing, setListing] = useState(false);
  useEffect(() => dropRefreshAll, []);
  // The button that had the focus goes away when the strip changes (S21).
  useContentFocus(
    state.status,
    state.status === 'idle' ? MAIN_CONTENT_ID : BAR_ID,
  );

  const results = state.status === 'done' ? state.results : [];
  const listed = results.filter(
    (result) =>
      result.status !== 'refreshed' ||
      result.changes.length > 0 ||
      result.failures.length > 0,
  );
  const close = (): void => {
    setListing(false);
  };

  let actions: React.JSX.Element | null = null;
  if (state.status === 'running') {
    actions = (
      <Button
        variant="secondary"
        aria-disabled={state.cancelling}
        onClick={cancelRefreshAll}
      >
        Cancelar
      </Button>
    );
  } else if (state.status !== 'starting') {
    actions = (
      <>
        {state.status === 'done' ? (
          <Button
            variant="secondary"
            onClick={() => {
              setListing(true);
            }}
          >
            Ver mudanças
          </Button>
        ) : null}
        <Button variant="secondary" onClick={closeRefreshAll}>
          Fechar
        </Button>
      </>
    );
  }

  return (
    <>
      <ProgressBar
        id={BAR_ID}
        label="Atualização dos jogos"
        text={barText(state)}
        notes={
          state.status === 'done' ? state.skipped?.map(skippedText) : undefined
        }
        progress={
          state.status === 'running' ? (state.current - 1) / state.total : null
        }
      >
        {actions}
      </ProgressBar>
      <Dialog
        open={listing && state.status === 'done'}
        onOpenChange={setListing}
        title="Mudanças"
        description="O que o Atualizar mudou em cada jogo."
      >
        {listed.length === 0 ? (
          <Message>Nenhum jogo mudou.</Message>
        ) : (
          <ul className="flex flex-col gap-3">
            {listed.map((result) => (
              <ResultItem key={result.gameId} result={result} onOpen={close} />
            ))}
          </ul>
        )}
        <Button variant="secondary" onClick={close}>
          Voltar
        </Button>
      </Dialog>
    </>
  );
}
