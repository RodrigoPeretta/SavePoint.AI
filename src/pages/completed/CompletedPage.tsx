import { EmptyState } from '@/ui/EmptyState';

/** Zerados tab (`/zerados`). Empty in F02; F10 fills the list. */
export function CompletedPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Nenhum jogo zerado ainda."
      hint="Quando você zerar um jogo, ele aparece aqui. Comece adicionando jogos com o +."
      desktopHint="Quando você zerar um jogo, ele aparece aqui. Comece por Adicionar jogo."
    />
  );
}
