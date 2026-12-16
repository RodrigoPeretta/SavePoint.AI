import { EmptyState } from '@/ui/EmptyState';

/**
 * Backlog tab (`/`): where the app opens after the login. The title, the
 * settings gear, the bottom navigation and the "+" belong to the tabs layout.
 * Empty in F02 (there is no games table yet); F07 fills the list.
 */
export function HomePage(): React.JSX.Element {
  return (
    <EmptyState
      title="Nenhum jogo ainda."
      hint="Toque em + e escolha Backlog para colocar um jogo na fila."
      desktopHint="Clique em Adicionar jogo e escolha Backlog para colocar um jogo na fila."
    />
  );
}
