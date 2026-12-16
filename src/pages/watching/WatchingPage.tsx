import { EmptyState } from '@/ui/EmptyState';

/** De olho tab (`/de-olho`). Empty in F02; F09 fills the list. */
export function WatchingPage(): React.JSX.Element {
  return (
    <EmptyState
      title="Nenhum jogo de olho."
      hint="Toque em + e escolha De olho para acompanhar um lançamento."
      desktopHint="Clique em Adicionar jogo e escolha De olho para acompanhar um lançamento."
    />
  );
}
