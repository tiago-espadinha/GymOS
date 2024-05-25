import { fill } from "../../../i18n/dictionary";
import { countNoun, countText, getDictionary } from "../../../i18n/lang";
import { CSVImport } from "../../../utils/csv";

export const count = (n: number, noun: "plan" | "session" | "row") => {
  const d = getDictionary();
  return countNoun(n, noun === "row" ? d.count.row : noun === "plan" ? d.count.planNoun : d.count.session);
};

export const plansAndSessions = (plans: number, sessions: number) =>
  fill(getDictionary().importText.plansAndSessions, { plans: count(plans, "plan"), sessions: count(sessions, "session") });

/** "17 plans and 168 sessions found", plus the rows the parser left out. */
export function foundText(data: CSVImport): string {
  const t = getDictionary().importText;
  const found = fill(t.found, { counts: plansAndSessions(data.plans.length, data.sessions.length) });
  if (!data.skippedRows) return found;
  return fill(t.foundSkipped, { found, rows: count(data.skippedRows, "row") });
}

export function nothingFoundText(skippedRows: number): string {
  const t = getDictionary().importText;
  if (!skippedRows) return t.nothingFound;
  return fill(t.nothingFoundSkipped, { rows: count(skippedRows, "row") });
}

/** "Added 3 plans and 41 sessions. 127 sessions already here were skipped." */
export function addedText(addedPlans: number, addedSessions: number, sessionsAlreadyHere = 0): string {
  const d = getDictionary();
  const t = d.importText;
  if (!addedPlans && !addedSessions) return t.nothingNew;
  const added = fill(t.added, { counts: plansAndSessions(addedPlans, addedSessions) });
  if (!sessionsAlreadyHere) return added;
  return fill(t.addedWithSkipped, { added, skipped: countText(sessionsAlreadyHere, d.count.sessionAlreadyHere) });
}
