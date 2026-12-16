import { useEffect, useRef } from 'react';
import { MAIN_CONTENT_ID } from './main-content';

/**
 * When `view` changes and the control that had the focus went away with the old
 * view, moves the focus to the content (or to `targetId`), so the next Tab
 * starts there instead of past the end of the page (F17 S27). A focus that is
 * still somewhere stays.
 */
export function useContentFocus(
  view: string,
  targetId = MAIN_CONTENT_ID,
): void {
  const shown = useRef(view);
  useEffect(() => {
    if (shown.current === view) return;
    shown.current = view;
    if (document.activeElement === document.body) {
      document.getElementById(targetId)?.focus({ preventScroll: true });
    }
  }, [view, targetId]);
}
