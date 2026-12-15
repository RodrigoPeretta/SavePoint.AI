import { useState } from 'react';

interface AvatarProps {
  name: string;
  /** Already checked `https:` link, or `null` (data layer, layout-visual/TD-02). */
  photoUrl: string | null;
}

/**
 * Account photo, or the first letter of the name when there is no photo or it
 * does not load (S10). Decorative: the name is shown next to it.
 */
export function Avatar({ name, photoUrl }: AvatarProps): React.JSX.Element {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [initial = ''] = name.trim();
  return (
    <span
      aria-hidden="true"
      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-raised font-display font-bold text-text"
    >
      {photoUrl === null || photoUrl === failedUrl ? (
        initial.toLocaleUpperCase('pt-BR')
      ) : (
        <img
          src={photoUrl}
          alt=""
          // Google refuses some requests that carry the app's address.
          referrerPolicy="no-referrer"
          onError={() => {
            setFailedUrl(photoUrl);
          }}
          className="h-full w-full object-cover"
        />
      )}
    </span>
  );
}
