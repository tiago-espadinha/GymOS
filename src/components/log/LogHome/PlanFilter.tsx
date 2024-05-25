import { useState } from "react";
import { Icon, ListboxSheet } from "../../shared";
import { countNoun, getDictionary } from "../../../i18n/lang";
import { fill } from "../../../i18n/dictionary";

export const ALL = "all";

interface PlanOption {
  key: string;
  name: string;
  /** Sessions saved under this plan. */
  count: number;
}

interface PlanFilterProps {
  /** Plans with saved sessions, archived, deleted and imported ones included. */
  plans: PlanOption[];
  total: number;
  /** A plan key, or ALL. */
  value: string;
  onChange: (key: string) => void;
}

/**
 * The Recent filter: an icon button that opens a full-screen listbox of plans, the
 * same pattern as Pick a plan. "All plans" heads the list and clears the filter.
 * With a filter on, the button fills with the accent and names the plan.
 */
export function PlanFilter({ plans, total, value, onChange }: PlanFilterProps) {
  const d = getDictionary();
  const [open, setOpen] = useState(false);
  const active = plans.find((p) => p.key === value);
  const options = [{ key: ALL, name: d.logSheets.allPlans, count: total }, ...plans].map((p) => ({
    key: p.key,
    name: p.name,
    meta: countNoun(p.count, d.count.session),
  }));

  const pick = (key: string) => {
    onChange(key);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className={active ? "logHomeFilterButton logHomeFilterButton--active" : "logHomeFilterButton"}
        aria-label={active ? fill(d.logSheets.filterByPlanNamed, { name: active.name }) : d.logSheets.filterByPlan}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <Icon name="filter" size="md" />
        {active && (
          <span className="logHomeFilterName">{active.name}</span>
        )}
      </button>
      {open && (
        <ListboxSheet
          title={d.logSheets.filterByPlan}
          options={options}
          selectedKey={value}
          onPick={pick}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export default PlanFilter;
