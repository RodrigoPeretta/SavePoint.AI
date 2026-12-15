import { useState } from 'react';
import type { MainTab } from './BottomNav';

interface CoverBackdropProps {
  /** The game's own cover link (nothing is copied, architecture/TD-09), or `null`. */
  coverUrl: string | null;
  /** Origin tab: its gradient shows while there is no cover to show (S21). */
  tab: MainTab['key'];
}

/**
 * Background of the detail's top on the phone (S20, S21): the cover enlarged and
 * blurred, dissolving into the background, dark enough for the text over it to
 * read on any cover. Without a cover, while it loads or if it fails, the gradient
 * of the origin tab. Fills the nearest positioned ancestor, behind its content.
 */
export function CoverBackdrop({
  coverUrl,
  tab,
}: CoverBackdropProps): React.JSX.Element {
  // Kept with the link it is about, so a new cover starts over as loading.
  const [result, setResult] = useState<{ url: string; ok: boolean } | null>(
    null,
  );
  const known = result !== null && result.url === coverUrl ? result.ok : null;
  return (
    <div
      aria-hidden="true"
      data-tab={known === true ? undefined : tab}
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-bg lg:hidden"
    >
      {coverUrl === null || known === false ? null : (
        <div className="cover-fade absolute inset-x-0 top-0 h-120 overflow-hidden">
          <img
            src={coverUrl}
            alt=""
            onLoad={() => {
              setResult({ url: coverUrl, ok: true });
            }}
            onError={() => {
              setResult({ url: coverUrl, ok: false });
            }}
            className={`absolute -inset-20 h-[calc(100%+10rem)] w-[calc(100%+10rem)] max-w-none object-cover blur-2xl ${known === true ? 'opacity-36' : 'opacity-0'}`}
          />
        </div>
      )}
    </div>
  );
}
