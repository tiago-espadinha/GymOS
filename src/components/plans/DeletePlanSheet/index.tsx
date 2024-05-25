import { getDictionary } from "../../../i18n/lang";
import { fill } from "../../../i18n/dictionary";
import { ConfirmSheet } from "../../shared";
import { exerciseCount } from "../../../utils/plans";
import { TrainingPlan } from "../../../types";

interface DeletePlanSheetProps {
  plan: TrainingPlan;
  onDelete: (plan: TrainingPlan) => void;
  onClose: () => void;
}

/** Delete is never undoable, so it always asks first. */
export function DeletePlanSheet({ plan, onDelete, onClose }: DeletePlanSheetProps) {
  const d = getDictionary().plans;
  return (
    <ConfirmSheet
      kicker={d.deleteKicker}
      title={fill(d.deleteTitle, { name: plan.name })}
      text={fill(d.deleteText, { count: exerciseCount(plan) })}
      confirmLabel={d.deleteConfirm}
      onConfirm={() => onDelete(plan)}
      onClose={onClose}
    />
  );
}

export default DeletePlanSheet;
