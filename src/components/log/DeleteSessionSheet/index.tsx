import { getDictionary } from "../../../i18n/lang";
import { fill } from "../../../i18n/dictionary";
import { ConfirmSheet } from "../../shared";
import { formatDateMeta } from "../../../utils/date";

interface DeleteSessionSheetProps {
  planName: string;
  /** The session's date, shown as the session screens show it. */
  date: string;
  onDelete: () => void;
  onClose: () => void;
}

/** Delete is never undoable, so it always asks first. */
export function DeleteSessionSheet({ planName, date, onDelete, onClose }: DeleteSessionSheetProps) {
  const d = getDictionary().logSheets;
  return (
    <ConfirmSheet
      kicker={d.deleteKicker}
      title={fill(d.deleteTitle, { plan: planName, date: formatDateMeta(date) })}
      text={d.deleteText}
      confirmLabel={d.deleteConfirm}
      onConfirm={onDelete}
      onClose={onClose}
    />
  );
}

export default DeleteSessionSheet;
