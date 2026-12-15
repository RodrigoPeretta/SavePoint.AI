import type { GameSearchResult } from '@shared/games-search';
import { useState } from 'react';
import { useMyPlatforms } from '@/data/preferences';
import type { PlatformKey } from '@/domain/platforms/catalog';
import { useContentFocus } from '@/lib/use-content-focus';
import { BackLink } from '@/ui/BackLink';
import { Button } from '@/ui/Button';
import { Message } from '@/ui/Message';
import { PageShell } from '@/ui/PageShell';
import { GameForm, type FormSource } from './GameForm';
import { SearchPanel } from './SearchPanel';

/**
 * "Adicionar jogo" (`/adicionar`, F03 S5 to S13), opened by the "+": the IGDB
 * search, the form of the picked game and "Cadastrar sem IGDB". The search
 * text and filter live here, so "Voltar à busca" finds them as they were.
 */
export function AddGamePage(): React.JSX.Element {
  const myPlatforms = useMyPlatforms();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<PlatformKey | null>(null);
  const [form, setForm] = useState<FormSource | null>(null);
  useContentFocus(form === null ? 'search' : 'form');

  let content: React.JSX.Element;
  if (myPlatforms.data === undefined) {
    content = myPlatforms.isError ? (
      <>
        <Message tone="error">
          Não foi possível carregar suas plataformas.
        </Message>
        <Button
          variant="secondary"
          onClick={() => {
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
  } else if (form === null) {
    content = (
      <SearchPanel
        text={text}
        onText={setText}
        filter={filter}
        onFilter={setFilter}
        myPlatforms={myPlatforms.data}
        onPick={(result: GameSearchResult) => {
          setForm({ kind: 'igdb', result });
        }}
        onManual={() => {
          setForm({ kind: 'manual' });
        }}
      />
    );
  } else {
    content = (
      <GameForm
        key={form.kind === 'igdb' ? String(form.result.igdbId) : 'manual'}
        source={form}
        myPlatforms={myPlatforms.data}
        filter={filter}
        onBack={() => {
          setForm(null);
        }}
      />
    );
  }

  return (
    <PageShell title="Adicionar jogo" top={<BackLink />}>
      {content}
    </PageShell>
  );
}
