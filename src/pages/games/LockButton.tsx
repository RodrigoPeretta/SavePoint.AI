import { useUnlockField, type Game } from '@/data/games';
import type { LockableField } from '@/domain/games/locks';
import { FIELD_NAMES } from './detail-texts';

interface LockButtonProps {
  game: Game;
  field: LockableField;
}

/**
 * Lock of a field edited by hand (S6, R17): "Destravar <campo>" removes the
 * mark and keeps the value; the button goes away once saved.
 */
export function LockButton({
  game,
  field,
}: LockButtonProps): React.JSX.Element | null {
  const unlock = useUnlockField();
  if (!game.lockedFields.includes(field)) return null;
  const hint = 'Editado à mão. Toque para voltar ao automático.';
  return (
    <button
      type="button"
      aria-label={`Destravar ${FIELD_NAMES[field]}`}
      title={hint}
      disabled={unlock.isPending}
      onClick={() => {
        unlock.mutate({ game, field });
      }}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-warning text-warning transition-colors hover:bg-surface-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
    </button>
  );
}
