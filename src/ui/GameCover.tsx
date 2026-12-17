import { useState } from 'react';

type GameCoverSize = 'small' | 'card' | 'large';

interface GameCoverProps {
  title: string;
  /** The game's own cover link (nothing is copied, architecture/TD-09), or `null`. */
  coverUrl: string | null;
  /**
   * `small` in a search result; `large` in the detail; `card` in a game card:
   * beside the text on the phone, the whole width of the card on the desktop.
   */
  size: GameCoverSize;
}

interface SizeLook {
  readonly box: string;
  /** Text size of the initial. */
  readonly initial: string;
  readonly width: number;
  readonly height: number;
  /** In a list: loads when it gets near the window. */
  readonly lazy: boolean;
}

const SIZES: Record<GameCoverSize, SizeLook> = {
  small: {
    box: 'h-16 w-12 shrink-0',
    initial: 'text-xl',
    width: 48,
    height: 64,
    lazy: true,
  },
  card: {
    box: 'h-24 w-18 shrink-0 lg:aspect-3/4 lg:h-auto lg:w-full',
    initial: 'text-3xl lg:text-5xl',
    width: 72,
    height: 96,
    lazy: true,
  },
  large: {
    box: 'h-32 w-24 lg:h-48 lg:w-36',
    initial: 'text-3xl',
    width: 96,
    height: 128,
    lazy: false,
  },
};

/**
 * Cover of a game, or the title's initial when there is none or it does not
 * load (F17 S21, F10 S11).
 */
export function GameCover({
  title,
  coverUrl,
  size,
}: GameCoverProps): React.JSX.Element {
  // Kept with the link that failed, so a new cover is tried again.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const { box, initial, width, height, lazy } = SIZES[size];
  if (coverUrl === null || coverUrl === failedUrl) {
    return (
      <span
        aria-hidden="true"
        className={`flex items-center justify-center rounded-sm border border-border bg-surface-raised font-display font-bold text-text-muted ${box} ${initial}`}
      >
        {title.charAt(0).toLocaleUpperCase('pt-BR')}
      </span>
    );
  }
  return (
    <img
      src={coverUrl}
      alt={`Capa de ${title}`}
      width={width}
      height={height}
      loading={lazy ? 'lazy' : undefined}
      onError={() => {
        setFailedUrl(coverUrl);
      }}
      className={`rounded-sm object-cover ${box}`}
    />
  );
}
