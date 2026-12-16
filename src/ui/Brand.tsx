/** Simplified logo (the same file of the favicon and the PWA icons) with the name (S13). */
export function Brand(): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/icon.svg" alt="" width={32} height={32} className="h-8 w-8" />
      <span className="font-pixel text-pixel-brand font-normal text-text">
        SavePoint
      </span>
    </span>
  );
}
