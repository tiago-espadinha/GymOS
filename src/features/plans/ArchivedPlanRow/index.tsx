import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { Button } from "@/shared/ui";
import { archivedSummary } from "@/domain/plans";
import { TrainingPlan } from "@/domain/types";
import "@/features/plans/PlanCard/PlanCard.css";

interface ArchivedPlanRowProps {
  plan: TrainingPlan;
  today: string;
  onRestore: (plan: TrainingPlan) => void;
  onDelete: (plan: TrainingPlan) => void;
}

// No-break spaces: a wrapped line splits neither "12 Oct" nor "1 exercise", nor starts on the dot.
const keepTogether = (summary: string) => summary.replace(/(\d) | (?=·)/g, "$1\u00a0");

/** An archived plan: no Start; Restore, or Delete after a confirmation. */
export function ArchivedPlanRow({ plan, today, onRestore, onDelete }: ArchivedPlanRowProps) {
  const d = getDictionary().plans;
  return (
    <li className="planRow planRow--archived">
      <span className="planRow__text">
        <span className="planRow__name">{plan.name}</span>
        <span className="planRow__meta">{keepTogether(archivedSummary(plan, today))}</span>
      </span>
      <span className="planRow__actions">
        <Button
          kind="pill"
          tone="outline-white"
          onClick={() => onRestore(plan)}
          aria-label={fill(d.restoreAria, { name: plan.name })}
        >
          {d.restore}
        </Button>
        <Button
          kind="pill"
          tone="outline-danger"
          onClick={() => onDelete(plan)}
          aria-label={fill(d.deleteAria, { name: plan.name })}
        >
          {d.delete}
        </Button>
      </span>
    </li>
  );
}

export default ArchivedPlanRow;
