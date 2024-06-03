import { useId, useState } from "react";
import { ConfirmSheet, Icon, Sheet, SheetHead, SheetRow, SheetRows, Button } from "@/shared/ui";
import { formatDateMeta } from "@/shared/lib/date";
import { ActiveSession, hasLoggedSets } from "@/domain/activeSession";
import { sessionTotals } from "@/domain/sessionList";
import { useUnitPrefs } from "@/prefs/unitPrefs";
import { kgTo, weightLabel } from "@/domain/units";
import { countNoun, formatNumber, getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import DateSheet from "@/features/log/DateSheet";
import DeleteSessionSheet from "@/features/log/DeleteSessionSheet";

interface SessionSheetProps {
  session: ActiveSession;
  /** Changes the date of the saved session being edited. */
  onDate: (date: string) => void;
  /** Ends the session without saving, after any confirm. */
  onDiscard: () => void;
  /** Deletes the saved session being edited, after its confirm. */
  onDelete: () => void;
  onClose: () => void;
}

/**
 * The session list's ⋯ sheet: an accent block naming the session, then what ends
 * or changes it without Finish. A new session can only be discarded; an edited
 * one can change date, drop its changes or be deleted. The confirms open on top
 * of this sheet, so backing out of one returns to its row.
 */
export function SessionSheet({ session, onDate, onDiscard, onDelete, onClose }: SessionSheetProps) {
  const d = getDictionary();
  const L = d.logSheets;
  const titleId = useId();
  const units = useUnitPrefs();
  const [open, setOpen] = useState<"date" | "discard" | "delete" | null>(null);
  const editing = Boolean(session.editingId);
  const date = formatDateMeta(session.date);
  const { sets, volume } = sessionTotals(session.exercises);
  const setCount = countNoun(sets, d.count.set);
  const summary = editing
    ? [setCount, volume > 0 && `${formatNumber(Math.round(kgTo(volume, units.weight)))} ${weightLabel(units.weight)}`]
        .filter(Boolean)
        .join(" · ")
    : sets > 0
      ? fill(L.setsLogged, { count: setCount })
      : L.noSetsLogged;

  // With nothing logged there is nothing to lose, so a new session ends at once.
  const asksFirst = editing || hasLoggedSets(session);
  const discard = () => (asksFirst ? setOpen("discard") : onDiscard());

  return (
    <>
      <Sheet labelledBy={titleId} onClose={onClose}>
        <SheetHead
          titleId={titleId}
          tone="accent"
          kicker={fill(editing ? L.editingKicker : L.sessionKicker, { date })}
          title={session.planName}
          meta={summary}
        />
        <SheetRows>
          {editing && (
            <SheetRow
              title={L.changeDate}
              hint={
                <>
                  {date}
                  <Icon name="chevron-right" />
                </>
              }
              aria-haspopup="dialog"
              onClick={() => setOpen("date")}
            />
          )}
          <SheetRow
            title={editing ? L.discardChanges : L.discardSession}
            hint={editing ? L.savedStays : L.nothingSaved}
            tone={editing ? "default" : "danger"}
            aria-haspopup={asksFirst ? "dialog" : undefined}
            onClick={discard}
          />
          {editing && (
            <SheetRow
              title={L.deleteSession}
              hint={L.forGood}
              tone="danger"
              aria-haspopup="dialog"
              onClick={() => setOpen("delete")}
            />
          )}
        </SheetRows>
        <Button kind="secondary" onClick={onClose}>
          {d.common.close}
        </Button>
      </Sheet>

      {open === "date" && <DateSheet value={session.date} onChange={onDate} onClose={() => setOpen(null)} />}
      {open === "discard" && (
        <ConfirmSheet
          kicker={L.discardKicker}
          title={editing ? L.discardChangesTitle : L.discardSessionTitle}
          text={editing ? L.discardChangesText : L.discardSessionText}
          confirmLabel={editing ? L.discardChanges : L.discardSession}
          onConfirm={onDiscard}
          onClose={() => setOpen(null)}
        />
      )}
      {open === "delete" && (
        <DeleteSessionSheet
          planName={session.planName}
          date={session.date}
          onDelete={onDelete}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

export default SessionSheet;
