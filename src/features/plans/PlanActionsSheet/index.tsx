import { getDictionary } from "@/i18n/lang";
import { useId } from "react";
import { Sheet, SheetHead, SheetRow, SheetRows, Button } from "@/shared/ui";
import { planActionsSummary } from "@/domain/plans";
import { TrainingPlan, WorkoutSession } from "@/domain/types";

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
      <SheetHead
        titleId={titleId}
        tone="accent"
        kicker={d.plans.planWord}
        title={plan.name}
        meta={planActionsSummary(plan, sessions, today)}
      />
      <SheetRows>
        <SheetRow title={d.plans.editPlan} hint={d.plans.editHint} hintUnder onClick={() => onEdit(plan)} />
        <SheetRow
          title={d.plans.archivePlan}
          hint={d.plans.archiveHint}
          hintUnder
          tone="danger"
          onClick={() => onArchive(plan)}
        />
      </SheetRows>
      <Button kind="secondary" onClick={onClose}>
        {d.common.close}
      </Button>
    </Sheet>
  );
}

export default PlanActionsSheet;
