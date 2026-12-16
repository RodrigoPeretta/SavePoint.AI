import { useOnline } from '@/lib/use-online';

/**
 * "No connection" strip at the top of every screen, the entry screen included
 * (S16). It does not block the screen: the content stays visible.
 * Its height is a token, so the side navigation fits below it (F17 S8).
 */
export function OfflineBanner(): React.JSX.Element | null {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="alert"
      data-offline-notice=""
      className="sticky top-0 z-30 flex min-h-(--offline-notice-height) items-center justify-center border-b border-warning bg-surface-raised px-4 text-center text-sm font-semibold text-warning"
    >
      Sem conexão. O SavePoint precisa de internet para funcionar.
    </div>
  );
}
