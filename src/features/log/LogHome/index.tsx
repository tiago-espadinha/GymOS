import { useRef, useState } from "react";
import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { EmptyState, Icon, Button } from "@/shared/ui";
import { formatDateMeta, today } from "@/shared/lib/date";
import { defaultPlan, planPreview, planTrainedSummary } from "@/domain/plans";
import { TrainingPlan, WorkoutSession } from "@/domain/types";
import { useFitLines } from "@/shared/hooks/useFitLines";
import DateSheet from "@/features/log/DateSheet";
import PlanPicker from "@/features/log/PlanPicker";
import RecentSessions from "./RecentSessions";
import "./LogHome.css";

interface LogHomeProps {
  plans: TrainingPlan[];
  sessions: WorkoutSession[];
  date: string;
  onDateChange: (date: string) => void;
  onStart: (plan: TrainingPlan) => void;
  onEdit: (session: WorkoutSession) => void;
  /** The session just saved or updated, marked in Recent. */
  justSaved: { id: string; label: string } | null;
  onNewPlan: () => void;
  /** Opens Settings to import a CSV; passed only while the device holds no data. */
  onImport?: () => void;
}

// Two lines at hero size, else three lines of a size that takes the same height (LogHome.css).
function PlanName({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFitLines(ref, name, 2, 3);
  return (
    <span ref={ref} className="logHomeHeadline">
      {name}
    </span>
  );
}

// Wide only: the plan's first exercises and how many more follow.
function PlanPreview({ plan }: { plan: TrainingPlan }) {
  const d = getDictionary().logHome;
  const { names, more } = planPreview(plan);
  if (names.length === 0) return null;
  return (
    <>
      <ol className="logHomeExercises" role="list" aria-label={fill(d.exercisesAria, { plan: plan.name })}>
        {names.map((name, i) => (
          <li key={i}>{name}</li>
        ))}
      </ol>
      <p className="logHomeMore">{more > 0 && fill(d.moreExercises, { n: more })}</p>
    </>
  );
}

export function LogHome({
  plans,
  sessions,
  date,
  onDateChange,
  onStart,
  onEdit,
  justSaved,
  onNewPlan,
  onImport,
}: LogHomeProps) {
  const dict = getDictionary();
  const d = dict.logHome;
  const [planId, setPlanId] = useState("");
  const [open, setOpen] = useState<"plan" | "date" | null>(null);
  const activePlans = plans.filter((p) => !p.isArchived);
  // A chosen plan that was archived or deleted meanwhile falls back to the default.
  const plan = activePlans.find((p) => p.id === planId) ?? defaultPlan(activePlans, sessions);

  const emptyRecent = <p className="logHomeEmptyText">{d.emptyRecent}</p>;
  const hasContent = Boolean(plan) || sessions.length > 0;

  return (
    <div className={hasContent ? "logHome" : "logHome logHome--empty"}>
      {plan ? (
        <section className="logHomeBlock" aria-label={d.newSession}>
          <div className="logHomeBlockTop">
            <span className="logHomeKicker" aria-hidden="true">
              {d.newSession}
            </span>
            <button type="button" className="logHomeChoice" aria-haspopup="dialog" onClick={() => setOpen("date")}>
              <span className="visuallyHidden">{d.sessionDate}</span>
              {formatDateMeta(date)}
              <Icon name="chevron-down" />
            </button>
          </div>
          <button type="button" className="logHomePlan" aria-haspopup="dialog" onClick={() => setOpen("plan")}>
            <span className="visuallyHidden">{d.trainingPlan}</span>
            <PlanName name={plan.name} />
            <Icon name="chevron-down" size="xl" />
          </button>
          <span className="logHomeLead">{planTrainedSummary(plan, sessions, today())}</span>
          <PlanPreview plan={plan} />
          <Button kind="primary" tone="dark" onClick={() => onStart(plan)}>
            {dict.common.start}
          </Button>
        </section>
      ) : (
        <EmptyState
          kicker={d.newSession}
          title={sessions.length ? d.noPlansTitle : d.noSessionsTitle}
          text={sessions.length ? d.noPlansText : d.noSessionsText}
          action={
            <>
              <Icon name="plus" />
              {d.newPlan}
            </>
          }
          onAction={onNewPlan}
          onImport={onImport}
        />
      )}

      {hasContent && <RecentSessions sessions={sessions} onEdit={onEdit} justSaved={justSaved} empty={emptyRecent} />}

      {open === "plan" && plan && (
        <PlanPicker
          plans={activePlans}
          sessions={sessions}
          selectedId={plan.id}
          hasArchived={activePlans.length < plans.length}
          onPick={(p) => {
            setPlanId(p.id);
            setOpen(null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === "date" && <DateSheet value={date} onChange={onDateChange} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default LogHome;
