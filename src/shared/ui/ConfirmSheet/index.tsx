import { getDictionary } from "@/i18n/lang";
import { useId, type ReactNode } from "react";
import { Button } from "@/shared/ui/Button";
import { Sheet } from "@/shared/ui/Sheet";
import { SheetHead } from "@/shared/ui/Sheet/frame";

interface ConfirmSheetProps {
  /** The tracked danger label over the title, e.g. "Delete for good". */
  kicker: string;
  title: ReactNode;
  text: ReactNode;
  /** The destructive choice, e.g. "Delete plan". */
  confirmLabel: string;
  onConfirm: () => void;
  /** The safe choice, which only closes the sheet. */
  keepLabel?: string;
  /** The keep button, Escape or a tap outside. */
  onClose: () => void;
}

/**
 * The app's confirm for a choice that can't be undone, in place of a browser
 * dialog. Keep it gets focus, even when the text holds a link; the destructive
 * choice is the danger outline below it.
 */
export function ConfirmSheet({
  kicker,
  title,
  text,
  confirmLabel,
  onConfirm,
  keepLabel = getDictionary().common.keepIt,
  onClose,
}: ConfirmSheetProps) {
  const titleId = useId();
  const bodyId = useId();
  return (
    <Sheet role="alertdialog" labelledBy={titleId} describedBy={bodyId} onClose={onClose}>
      <SheetHead titleId={titleId} tone="danger" kicker={kicker} title={title} />
      <p id={bodyId} className="sheet__text">
        {text}
      </p>
      <Button kind="primary" tone="light" onClick={onClose} data-autofocus>
        {keepLabel}
      </Button>
      <Button kind="secondary" tone="danger" onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </Sheet>
  );
}

export default ConfirmSheet;
