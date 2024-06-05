import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { IconButton, Button } from "@/shared/ui";
import { planSummary } from "@/domain/plans";
import { TrainingPlan } from "@/domain/types";
import "./PlanCard.css";

interface PlanCardProps {
  plan: TrainingPlan;
  onOpen: (plan: TrainingPlan) => void;
  onStart: (plan: TrainingPlan) => void;
  onMore: (plan: TrainingPlan) => void;
}

/** An active plan: name and mix (which open its overview), Start, and ⋯ for the plan's actions. */
export function PlanCard({ plan, onOpen, onStart, onMore }: PlanCardProps) {
  const d = getDictionary();
  return (
    <li className="planRow">
      <button
        type="button"
        className="planRow__text planRow__open"
        data-plan-open={plan.id}
        onClick={() => onOpen(plan)}
      >
        <span className="planRow__name">{plan.name}</span>
        <span className="planRow__meta">{planSummary(plan)}</span>
      </button>
      <Button
        kind="pill"
        tone="accent"
        onClick={() => onStart(plan)}
        aria-label={fill(d.plans.startAria, { name: plan.name })}
      >
        {d.common.start}
      </Button>
      <IconButton
        icon="more"
        data-plan-actions={plan.id}
        aria-label={fill(d.plans.moreActions, { name: plan.name })}
        aria-haspopup="dialog"
        onClick={() => onMore(plan)}
      />
    </li>
  );
}

export default PlanCard;
