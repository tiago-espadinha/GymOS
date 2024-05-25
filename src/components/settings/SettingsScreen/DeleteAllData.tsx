import { useState } from "react";
import { fill } from "../../../i18n/dictionary";
import { getDictionary } from "../../../i18n/lang";
import { ConfirmSheet, SecondaryButton } from "../../shared";

interface DeleteAllDataProps {
  /** "1 plan and 2 sessions": what goes. */
  onDevice: string;
  onExport: () => void;
  onDelete: () => void;
}

/** "Delete all data" under the backup card, and the sheet that confirms it. */
export function DeleteAllData({ onDevice, onExport, onDelete }: DeleteAllDataProps) {
  const d = getDictionary().settings;
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <SecondaryButton tone="danger" onClick={() => setConfirming(true)}>
        {d.deleteAll}
      </SecondaryButton>
      {confirming && (
        <ConfirmSheet
          kicker={d.deleteKicker}
          title={d.deleteTitle}
          text={
            <>
              {fill(d.deleteText, { what: onDevice })}{" "}
              <button type="button" className="textLink dataExportFirst" onClick={onExport}>
                {d.exportFirst}
              </button>
            </>
          }
          confirmLabel={d.deleteConfirm}
          onConfirm={onDelete}
          onClose={() => setConfirming(false)}
        />
      )}
    </>
  );
}
