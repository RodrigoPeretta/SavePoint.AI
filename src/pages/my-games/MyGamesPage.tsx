import { EmptyState } from '@/ui/EmptyState';

/** Meus jogos tab (`/meus-jogos`). Empty in F02; F08 fills the list. */
export function MyGamesPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Nenhum jogo na sua biblioteca."
      hint="Toque em + e escolha Meus jogos ou Assinatura para registrar um jogo que você tem."
      desktopHint="Clique em Adicionar jogo e escolha Meus jogos ou Assinatura para registrar um jogo que você tem."
    />
  );
}
