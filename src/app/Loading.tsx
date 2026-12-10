import { Message } from '@/ui/Message';

/** Shown while a page (lazy route) or the stored session is loading. */
export function Loading(): React.JSX.Element {
  return <Message>Carregando…</Message>;
}
