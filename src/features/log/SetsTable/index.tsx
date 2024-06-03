import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { Icon } from "@/shared/ui";
import { foldAway } from "@/shared/ui/Fold/fold";
import { Set } from "@/domain/types";
import { isLoggedSet } from "@/domain/activeSession";
import { NO_VALUES } from "@/domain/sessionList";
import "./SetsTable.css";

interface SetsTableProps {
  sets: Set[];
  /** The set being entered; equal to sets.length when it is the virtual next set, -1 for none. */
  currentIndex: number;
  /** The draft's values, shown on the current row. */
  draftLabel: string;
  /** The set being edited and its new values. */
  editing: { index: number; label: string } | null;
  format: (set: Set) => string;
  /** Last time's values for the set at this position; null hides the column. */
  lastTime: ((index: number) => string) | null;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
}

// Set, last time and today side by side: logged sets with Edit, the current one
// inverted with NOW, sets still to come with ✕.
export function SetsTable({
  sets,
  currentIndex,
  draftLabel,
  editing,
  format,
  lastTime,
  onEdit,
  onRemove,
}: SetsTableProps) {
  const d = getDictionary();
  const L = d.logSets;
  const rows = currentIndex === sets.length ? [...sets, null] : sets;

  return (
    <ol className={`setsTable${lastTime ? " setsTable--last" : ""}`} aria-label={L.sets} tabIndex={-1}>
      {lastTime && (
        <li className="setsTableHead" aria-hidden="true">
          <span>{L.set.trim()}</span>
          <span>{L.last}</span>
          <span>{L.today}</span>
        </li>
      )}
      {rows.map((set, i) => {
        const n = i + 1;
        const lead = (
          <>
            <span className="setsTableLabel">
              <span className="visuallyHidden">{L.set}</span>
              {n}
            </span>
            {lastTime && (
              <span className="setsTableLast">
                <span className="visuallyHidden">{L.lastTime}</span>
                {lastTime(i)}
              </span>
            )}
          </>
        );
        const today = lastTime && <span className="visuallyHidden">{L.todayHidden}</span>;
        if (editing?.index === i && set) {
          return (
            <li key={set.id} className="setsTableRow setsTableRow--inverted" aria-current="step">
              {lead}
              <span className="setsTableValues">
                {today}→ {editing.label}
              </span>
              <span className="setsTableTag">{L.editing}</span>
            </li>
          );
        }
        if (set && isLoggedSet(set)) {
          return (
            <li key={set.id} className="setsTableRow">
              {lead}
              <span className="setsTableValues setsTableValues--done">
                {today}
                {format(set)}
                <Icon name="check" />
              </span>
              <button
                type="button"
                className="setsTableEdit"
                aria-label={fill(L.editSetAria, { n })}
                onClick={() => onEdit(i)}
              >
                {d.common.edit}
              </button>
            </li>
          );
        }
        if (i === currentIndex && !editing) {
          return (
            <li key={set?.id ?? "next"} className="setsTableRow setsTableRow--inverted" aria-current="step">
              {lead}
              <span className="setsTableValues">
                {today}
                {draftLabel}
              </span>
              <span className="setsTableTag">{L.now}</span>
            </li>
          );
        }
        return (
          <li key={set?.id ?? "next"} className="setsTableRow setsTableRow--pending">
            {lead}
            <span className="setsTableValues">
              {today}
              {NO_VALUES}
            </span>
            {set && !editing && (
              <button
                type="button"
                className="setsTableRemove"
                aria-label={fill(L.removeSetAria, { n })}
                onClick={(e) => {
                  foldAway(e.currentTarget.closest("li"));
                  onRemove(i);
                }}
              >
                <Icon name="close" />
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export default SetsTable;
