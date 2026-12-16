/** Id of the page's only `<main>` (PageShell). */
export const MAIN_CONTENT_ID = 'conteudo';

/**
 * Id of the area every screen with a session is shown in (AppLayout). It stays
 * from one screen to the next, also while a screen loads.
 */
export const SCREEN_AREA_ID = 'tela';

/**
 * Moves the focus to the content of the screen: "Pular para o conteúdo", and the
 * fallback when the control that had the focus is gone (F17 S27).
 */
export function focusMainContent(options?: FocusOptions): void {
  document.getElementById(MAIN_CONTENT_ID)?.focus(options);
}
