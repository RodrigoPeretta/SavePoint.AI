import fullLogo from './assets/logo-completo.svg';

/**
 * Full logo (card, crystal and the pixelated name) for the entry screen (S12).
 * It goes inside the page heading: the drawing is decorative and the name comes
 * from the text.
 */
export function FullLogo(): React.JSX.Element {
  return (
    <>
      <img
        src={fullLogo}
        alt=""
        width={1138}
        height={1000}
        className="mx-auto h-auto w-full max-w-64"
      />
      <span className="sr-only">SavePoint</span>
    </>
  );
}
