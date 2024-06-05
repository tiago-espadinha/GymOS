import { useId } from "react";
import { fill } from "@/i18n/dictionary";
import { getDictionary } from "@/i18n/lang";
import { Icon, Sheet, SheetHead, SheetRow, SheetRows, Button } from "@/shared/ui";
import { CSVImport } from "@/data/csv";
import { splitFileName } from "./fileName";
import { foundText } from "./importSummary";
import { ImportStep } from "./readImport";

interface ImportSheetProps {
  step: ImportStep;
  /** What Replace deletes, or null when the device holds nothing. */
  deletes: string | null;
  onAdd: (data: CSVImport) => void;
  onReplace: (data: CSVImport) => void;
  onChooseFile: () => void;
  onSeeStats: () => void;
  /** Cancel import, Close, Done, Escape or a tap outside. Nothing is written. */
  onClose: () => void;
}

/** A long name breaks anywhere, but its ending stays whole so no letter is left on its own line. */
function FileName({ name }: { name: string }) {
  const [start, end] = splitFileName(name);
  return (
    <p className="importFile">
      {start}
      <span className="importFile__end">{end}</span>
    </p>
  );
}

/** The heading takes focus on each step, so a stray tap or Enter never lands on a choice. */
export function ImportSheet({ step, deletes, onAdd, onReplace, onChooseFile, onSeeStats, onClose }: ImportSheetProps) {
  const d = getDictionary();
  const s = d.settings;
  const titleId = useId();
  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      {step.kind === "ready" && (
        <>
          <SheetHead
            titleId={titleId}
            tone="accent-kicker"
            kicker={s.importFileReady}
            title={s.restoreBackup}
            focusTitle
          />
          <FileName name={step.fileName} />
          <p className="sheet__text">{foundText(step.data)}</p>
          <SheetRows>
            <SheetRow
              tone="accent"
              title={s.addToMine}
              hint={s.addToMineHint}
              hintUnder
              onClick={() => onAdd(step.data)}
            />
            <SheetRow
              tone="danger"
              title={s.replaceMine}
              hint={deletes ? fill(s.replaceMineHint, { what: deletes }) : s.nothingToDelete}
              hintUnder
              onClick={() => onReplace(step.data)}
            />
          </SheetRows>
          <Button kind="secondary" onClick={onClose}>
            {s.cancelImport}
          </Button>
        </>
      )}
      {step.kind === "error" && (
        <>
          {/* An error is an icon and words, never colour alone. */}
          <SheetHead
            titleId={titleId}
            tone="danger"
            kicker={
              <>
                <Icon name="warning" />
                {s.importKicker}
              </>
            }
            title={s.cantImport}
            focusTitle
          />
          <FileName name={step.fileName} />
          <p className="sheet__text">{step.message}</p>
          <p className="sheet__text">{s.nothingChanged}</p>
          <Button kind="secondary" onClick={onChooseFile}>
            {s.chooseAnother}
          </Button>
          <Button kind="secondary" onClick={onClose}>
            {d.common.close}
          </Button>
        </>
      )}
      {step.kind === "done" && (
        <>
          <SheetHead
            titleId={titleId}
            tone="accent-kicker"
            kicker={
              <>
                <Icon name="check" />
                {s.imported}
              </>
            }
            title={s.backupRestored}
            focusTitle
          />
          <p className="sheet__text">{step.message}</p>
          <Button kind="primary" tone="accent" onClick={onSeeStats}>
            {s.seeStats}
          </Button>
          <Button kind="secondary" onClick={onClose}>
            {d.common.done}
          </Button>
        </>
      )}
    </Sheet>
  );
}
