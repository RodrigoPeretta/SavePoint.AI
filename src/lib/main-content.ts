/** Id of the page's only `<main>` (PageShell). */
export const MAIN_CONTENT_ID = 'conteudo';

/**
 * Moves the focus to the content of the screen: "Pular para o conteúdo", and the
 * fallback when the control that had the focus is gone (F17 S27).
 */
export function focusMainContent(): void {
  document.getElementById(MAIN_CONTENT_ID)?.focus();
}
