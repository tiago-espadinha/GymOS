import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { Icon, IconButton, Button } from "@/shared/ui";
import { describeExercise } from "@/features/plans/CreatePlanForm/describeExercise";
import { planDetailKicker, planSummary } from "@/domain/plans";
import { TrainingPlan, WorkoutSession } from "@/domain/types";
import "./PlanDetail.css";
import { useUnitPrefs } from "@/prefs/unitPrefs";

interface PlanDetailProps {
  id: string;
  plan: TrainingPlan;
  sessions: WorkoutSession[];
  today: string;
  /** Just saved, as a new plan or as changes: the kicker confirms it, and on its own screen DONE leads back. */
  saved?: "new" | "edited" | null;
  /** Given on the phone, where the overview is its own screen under a back link. */
  onBack?: () => void;
  onStart: (plan: TrainingPlan) => void;
  onMore: (plan: TrainingPlan) => void;
}

/** A plan's overview: the wide Plans' right pane, or a screen of its own on the phone. */
export function PlanDetail({ id, plan, sessions, today, saved = null, onBack, onStart, onMore }: PlanDetailProps) {
  const d = getDictionary();
  const titleId = `${id}-title`;
  const savedId = `${id}-saved`;
  const { distance } = useUnitPrefs();
  const Title = onBack ? "h1" : "h2";
  const Label = onBack ? "h2" : "h3";
  return (
    <section id={id} className={`planDetail${onBack ? " planDetail--screen" : ""}`} aria-labelledby={titleId}>
      {onBack && (
        <div className="planDetail__top">
          <button type="button" className="planDetail__back" aria-label={d.plans.backToPlans} onClick={onBack}>
            <Icon name="chevron-left" />
            {d.common.plans}
          </button>
          {saved && (
            <Button kind="pill" tone="white" onClick={onBack}>
              {d.common.done}
            </Button>
          )}
        </div>
      )}
      {saved ? (
        <p id={savedId} className="planDetail__kicker planDetail__kicker--saved">
          {saved === "edited" ? d.plans.changesSaved : d.plans.planSaved}
        </p>
      ) : (
        <p className="planDetail__kicker">{planDetailKicker(plan, sessions, today)}</p>
      )}
      <Title id={titleId} className="planDetail__name" tabIndex={-1} aria-describedby={saved ? savedId : undefined}>
        {plan.name}
      </Title>
      <p className="planDetail__meta">{planSummary(plan)}</p>
      {plan.desc && <p className="planDetail__desc">{plan.desc}</p>}
      <div className="planDetail__actions">
        <Button
          kind="primary"
          tone="accent"
          onClick={() => onStart(plan)}
          aria-label={fill(d.plans.startAria, { name: plan.name })}
        >
          {d.common.start}
        </Button>
        <IconButton
          icon="more"
          size="large"
          data-plan-actions={plan.id}
          aria-label={fill(d.plans.moreActions, { name: plan.name })}
          aria-haspopup="dialog"
          onClick={() => onMore(plan)}
        />
      </div>
      <Label className="planDetail__label">{d.plans.exercises}</Label>
      <ol className="planDetail__exercises">
        {plan.exercises.map((ex, i) => (
          <li key={ex.id} className="planDetail__exercise">
            <span className="planDetail__number" aria-hidden="true">
              {i + 1}
            </span>
            <span className="planDetail__exerciseName">{ex.name}</span>
            <span className="planDetail__exerciseMeta">{describeExercise(ex, distance)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default PlanDetail;
