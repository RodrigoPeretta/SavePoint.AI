import * as RadixDialog from '@radix-ui/react-dialog';
import { focusMainContent } from '@/lib/main-content';
import { useRef, type ReactNode, type RefObject } from 'react';

interface DialogProps {
  open: boolean;
  /** Called with `false` on Esc, on a click outside, or by the page. */
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** The actions (buttons) of the dialog. */
  children: ReactNode;
  /** Element to focus when the dialog closes (by default, the one focused before). */
  returnFocusTo?: RefObject<HTMLElement | null>;
}

/**
 * Modal dialog over the Radix primitive (S20): focus trapped inside, Esc and a
 * click outside close it, focus goes back when it closes. Pages never import
 * Radix directly. Radix only gives focus back to its own Trigger, which the
 * pages do not use, so the element focused when the dialog opened is kept here;
 * when that one is gone, the focus goes to the content of the page.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  returnFocusTo,
}: DialogProps): React.JSX.Element {
  const opener = useRef<HTMLElement | null>(null);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-bg/80" />
        <RadixDialog.Content
          onOpenAutoFocus={() => {
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
          }}
          onCloseAutoFocus={(event) => {
            const target = returnFocusTo?.current ?? opener.current;
            opener.current = null;
            event.preventDefault();
            if (target?.isConnected === true) target.focus();
            // The opener may be gone (Zerei, after the game is completed) or
            // disabled: the focus stays in the content, not lost (F17 S27).
            if (target === null || document.activeElement !== target) {
              focusMainContent({ preventScroll: true });
            }
          }}
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-lg border border-border bg-surface-raised p-5 shadow-card focus-visible:outline-none"
        >
          <RadixDialog.Title className="font-display text-xl font-semibold wrap-anywhere text-text">
            {title}
          </RadixDialog.Title>
          <RadixDialog.Description className="text-sm wrap-anywhere text-text">
            {description}
          </RadixDialog.Description>
          <div className="flex flex-col gap-2">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
