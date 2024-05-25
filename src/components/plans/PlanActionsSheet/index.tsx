import { getDictionary } from "../../../i18n/lang";
import { useId } from "react";
import { SecondaryButton, Sheet, SheetHead, SheetRow, SheetRows } from "../../shared";
import { planActionsSummary } from "../../../utils/plans";
import { TrainingPlan, WorkoutSession } from "../../../types";

interface PlanActionsSheetProps {
  plan: TrainingPlan;
  sessions: WorkoutSession[];
  today: string;
  onEdit: (plan: TrainingPlan) => void;
  onArchive: (plan: TrainingPlan) => void;
  onClose: () => void;
}

/** The ⋯ sheet of an active plan: edit or archive it. Delete lives in Archived. */
export function PlanActionsSheet({ plan, sessions, today, onEdit, onArchive, onClose }: PlanActionsSheetProps) {
  const titleId = useId();
  const d = getDictionary();
  return (
    <Sheet labelledBy={titleId} onClose={onClose}>
      <SheetHead titleId={titleId} tone="accent" kicker={d.plans.planWord} title={plan.name}
        meta={planActionsSummary(plan, sessions, today)} />
      <SheetRows>
        <SheetRow title={d.plans.editPlan} hint={d.plans.editHint} hintUnder onClick={() => onEdit(plan)} />
        <SheetRow title={d.plans.archivePlan} hint={d.plans.archiveHint} hintUnder
          tone="danger" onClick={() => onArchive(plan)} />
      </SheetRows>
      <SecondaryButton onClick={onClose}>{d.common.close}</SecondaryButton>
    </Sheet>
  );
}

export default PlanActionsSheet;
