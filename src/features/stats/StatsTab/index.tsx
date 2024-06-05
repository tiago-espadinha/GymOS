import { useId, useMemo, useState } from "react";
import { ChipGroup, EmptyState, Icon, SegmentedControl, Button } from "@/shared/ui";
import { TrainingPlan, WorkoutSession, Exercise } from "@/domain/types";
import { formatClock } from "@/shared/hooks/useTimer";
import { fill } from "@/i18n/dictionary";
import { countNoun, countText, formatLocales, getDictionary, localDecimal } from "@/i18n/lang";
import { formatDateStat, formatDayMonth, today } from "@/shared/lib/date";
import {
  MetricKind,
  DEFAULT_METRIC,
  metricLabel,
  ExerciseMeta,
  getExerciseMeta,
  withUnits,
  resolveBranch,
  availableMetrics,
  higherIsBetterFor,
  formatMetricNumber,
  metricInfo,
} from "@/domain/metrics";
import { useUnitPrefs } from "@/prefs/unitPrefs";
import {
  timeRanges,
  TimeRange,
  StatsPoint,
  analyseStats,
  filterRange,
  lastAndBest,
  markPRs,
  newPR,
  statsSeries,
  splitLabel,
} from "@/domain/stats";
import { useMediaQuery, PHONE_QUERY, WIDE_QUERY } from "@/shared/hooks/useMediaQuery";
import { ExercisePicker, ExerciseSearch } from "@/features/stats/ExercisePicker";
import { MetricInfo } from "./MetricInfo";
import { StatsChart } from "./StatsChart";
import { useLevelUnits } from "./useLevelUnits";
import "./StatsTab.css";

interface StatsTabProps {
  plans: TrainingPlan[];
  sessions: WorkoutSession[];
  selectedExName: string;
  setSelectedExName: (name: string) => void;
  /** The empty states' way to log a session. */
  onGoToLog: () => void;
  /** The empty state's way to make a first plan. */
  onNewPlan: () => void;
  /** Opens Settings to import a CSV; passed only while the device holds no data. */
  onImport?: () => void;
}

/** Exercises from active plans and from logged sessions, by name. */
function exercisesOf(plans: TrainingPlan[], sessions: WorkoutSession[]): Exercise[] {
  const byName = new Map<string, Exercise>();
  const add = (ex: Exercise) => {
    if (!byName.has(ex.name)) byName.set(ex.name, ex);
  };
  plans.filter((p) => !p.isArchived).forEach((p) => p.exercises.forEach(add));
  sessions.forEach((s) => s.exercises.forEach(add));
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/** A summary template split around its {figure}, which takes the accent colour. */
function splitFigure(template: string, figure: string, values: Record<string, string | number> = {}): AnalysisLine {
  const [before, after] = fill(template, values).split("{figure}");
  return after === undefined ? [before, "", ""] : [before, figure, after];
}

const monthYear = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString(formatLocales().date, { month: "short", year: "numeric" });

/**
 * A stat figure's estimated width in em, which its font size is shrunk by. Display digits are about
 * 0.51em. On a phone, where figures fill their columns, 0.55 stops them short of the edge so the two
 * stay apart, and each . , or : counts as half a digit.
 */
function figureEms(figure: string, phone: boolean): number {
  if (!phone) return figure.length * 0.5;
  const narrow = figure.split(/[.,:]/).length - 1;
  return (figure.length - narrow / 2) * 0.55;
}

interface StatProps {
  kicker: string;
  point: StatsPoint;
  /** Every point whose figure shows beside this one: the longest sets the size for all. */
  shown: StatsPoint[];
  todayStr: string;
  best?: boolean;
}

function Stat({ kicker, point, shown, todayStr, best }: StatProps) {
  const { figure, unit } = splitLabel(point.label);
  const phone = useMediaQuery(PHONE_QUERY);
  const ems = Math.max(...shown.map((p) => figureEms(splitLabel(p.label).figure, phone)));
  return (
    <div className={`statsStat${best ? " statsStat--best" : ""}`}>
      <span className="statsStatKicker">
        {kicker} · {formatDateStat(point.date, todayStr)}
      </span>
      <span className="statsStatValue">
        {/* 112px, shrunk so long figures such as a five-digit total fit their column. */}
        <span className="statsStatFigure" style={{ fontSize: `min(var(--text-stat), calc(100cqi / ${ems}))` }}>
          {figure}
        </span>
        {unit && <span className="statsStatUnit">{unit}</span>}
      </span>
    </div>
  );
}

/** Replaces Best when the latest session is a PR: what it beat, and by how much. */
function NewPRStat({ gain, previous, todayStr }: { gain: string; previous: StatsPoint; todayStr: string }) {
  const s = getDictionary().stats;
  return (
    <div className="statsStat">
      <span className="statsStatKicker">{s.newPR}</span>
      <span className="statsNewPR">
        {fill(s.beatsPrevious, {
          gain,
          figure: splitLabel(previous.label).figure,
          date: formatDayMonth(previous.date, todayStr),
        })}
      </span>
    </div>
  );
}

function EmptyExercise({
  name,
  planCount,
  onGoToLog,
  subheading,
}: {
  name: string;
  planCount: number;
  onGoToLog: () => void;
  /** Under the wide layout's exercise heading it is one level down. */
  subheading?: boolean;
}) {
  const titleId = useId();
  const s = getDictionary().stats;
  const Heading = subheading ? "h3" : "h2";
  const where = planCount > 0 ? fill(countText(planCount, s.inPlans), { name }) : fill(s.noSavedSets, { name });
  return (
    <section className="statsNoSessions" aria-labelledby={titleId}>
      <Heading id={titleId} className="statsNoSessionsTitle">
        {s.nothingLoggedTitle}
      </Heading>
      <p className="statsNoSessionsText">
        {where} {s.nothingLoggedHint}
      </p>
      <Button kind="primary" tone="accent" onClick={onGoToLog}>
        {s.goToLog}
      </Button>
    </section>
  );
}

/** A summary sentence split around its figure, so the figure can carry the accent. */
type AnalysisLine = [before: string, figure: string, after: string];

function analysisLines(
  name: string,
  points: StatsPoint[],
  higherIsBetter: boolean,
  describe: (n: number) => string,
): AnalysisLine[] {
  const d = getDictionary();
  const s = d.stats;
  const { total, improvements, stagnations, delta } = analyseStats(points, higherIsBetter);
  const lines: AnalysisLine[] = [splitFigure(s.tracked, countNoun(total, d.count.session), { name })];
  if (improvements > 0) lines.push(splitFigure(s.recordsAchieved, countText(improvements, d.count.personalRecord)));
  if (stagnations > 0) lines.push(splitFigure(s.stagnationsDetected, countText(stagnations, d.count.stagnationPoint)));
  const gained = higherIsBetter ? delta > 0 : delta < 0;
  if (delta === 0) lines.push(splitFigure(s.stable, ""));
  else if (gained) lines.push(splitFigure(s.overallGain, describe(Math.abs(delta))));
  else lines.push(splitFigure(s.overallDecline, describe(Math.abs(delta))));
  return lines;
}

function chartDescription(metricLabel: string, name: string, points: StatsPoint[], prCount: number) {
  const d = getDictionary();
  const first = points[0].label;
  const last = points[points.length - 1];
  const records = countText(prCount, d.count.personalRecord);
  const prs = prCount === 0 ? "" : fill(last.pr ? d.stats.chartRecordsLatest : d.stats.chartRecords, { records });
  return fill(d.stats.chartDescription, {
    metric: metricLabel,
    name,
    sessions: countNoun(points.length, d.count.session),
    first,
    last: last.label,
    records: prs,
  });
}

const tickFormatter = (meta: ExerciseMeta) => (v: number) =>
  resolveBranch(meta) === "time" ? formatClock(v * 1000) : localDecimal(`${Math.round(v * 10) / 10}`);

export function StatsTab({
  plans,
  sessions,
  selectedExName: storedExName,
  setSelectedExName,
  onGoToLog,
  onNewPlan,
  onImport,
}: StatsTabProps) {
  const d = getDictionary();
  const s = d.stats;
  const [metricChoice, setMetric] = useState<MetricKind>(DEFAULT_METRIC);
  const [rangeChoice, setRange] = useState<TimeRange>("all");
  const [picking, setPicking] = useState(false);
  const detailId = useId();
  const statsRef = useLevelUnits();
  const wide = useMediaQuery(WIDE_QUERY);

  const exercises = useMemo(() => exercisesOf(plans, sessions), [plans, sessions]);
  // Fall back to the first exercise when the stored selection no longer exists.
  const selected = exercises.find((ex) => ex.name === storedExName) ?? exercises[0];
  const units = useUnitPrefs();
  const meta = useMemo(() => (selected ? withUnits(getExerciseMeta(selected), units) : null), [selected, units]);
  const metricOptions = meta ? availableMetrics(resolveBranch(meta)) : [];
  // Fall back to the default when the chosen metric doesn't apply to this exercise.
  const metric = metricOptions.includes(metricChoice) ? metricChoice : DEFAULT_METRIC;

  const higherIsBetter = meta ? higherIsBetterFor(resolveBranch(meta), metric, meta.timeGoal) : true;
  const series = useMemo(
    () => (selected && meta ? markPRs(statsSeries(sessions, selected.name, meta, metric), higherIsBetter) : []),
    [sessions, selected, meta, metric, higherIsBetter],
  );
  const todayStr = today();
  const ranges = timeRanges().map((r) => ({ ...r, disabled: filterRange(series, r.value, todayStr).length === 0 }));
  const range = ranges.find((r) => r.value === rangeChoice)?.disabled ? "all" : rangeChoice;
  const points = useMemo(() => filterRange(series, range, todayStr), [series, range, todayStr]);
  const figures = lastAndBest(series, higherIsBetter);
  const latestPR = newPR(series, higherIsBetter);
  const formatTick = useMemo(() => (meta ? tickFormatter(meta) : null), [meta]);
  const prCount = points.filter((p) => p.pr).length;
  // The sheet is phone-only: a window that turns wide closes it, so it does not reopen when it narrows again.
  if (wide && picking) setPicking(false);

  const header = (
    <header className="statsHeader">
      <h1 className="statsTitle">{s.title}</h1>
    </header>
  );

  // Nothing to chart yet: the block's kicker names the tab, so the title is for screen readers only.
  if (sessions.length === 0 || !selected || !meta) {
    const hasPlans = plans.some((p) => !p.isArchived);
    return (
      <div className="statsTab">
        <h1 className="statsTitle visuallyHidden">{s.title}</h1>
        <EmptyState
          kicker={s.title}
          title={s.emptyTitle}
          text={hasPlans ? s.emptyWithPlans : s.emptyNoPlans}
          action={
            hasPlans ? (
              s.goToLog
            ) : (
              <>
                <Icon name="plus" />
                {s.newPlan}
              </>
            )
          }
          onAction={hasPlans ? onGoToLog : onNewPlan}
          onImport={onImport}
        />
      </div>
    );
  }

  const detail = (
    <>
      {figures && (
        <MetricInfo
          key={selected.name}
          label={metricLabel(metric)}
          text={metricInfo(resolveBranch(meta), metric, meta.timeGoal)}
        >
          <SegmentedControl
            label={s.metric}
            options={metricOptions.map((m) => ({ value: m, label: metricLabel(m) }))}
            value={metric}
            onChange={setMetric}
          />
        </MetricInfo>
      )}

      {!figures ? (
        <EmptyExercise
          name={selected.name}
          planCount={plans.filter((p) => !p.isArchived && p.exercises.some((ex) => ex.name === selected.name)).length}
          onGoToLog={onGoToLog}
          subheading={wide}
        />
      ) : (
        <>
          <div className="statsRow" ref={statsRef}>
            <Stat
              kicker={s.last}
              point={figures.last}
              shown={latestPR ? [figures.last] : [figures.last, figures.best]}
              todayStr={todayStr}
            />
            {latestPR ? (
              <NewPRStat
                gain={fill(higherIsBetter ? s.up : s.down, {
                  amount: formatMetricNumber(Math.abs(latestPR.last.value - latestPR.previous.value), meta, metric),
                })}
                previous={latestPR.previous}
                todayStr={todayStr}
              />
            ) : (
              <Stat
                kicker={s.best}
                point={figures.best}
                shown={[figures.last, figures.best]}
                todayStr={todayStr}
                best
              />
            )}
          </div>

          <figure className="statsFigure">
            <StatsChart
              points={points}
              drawKey={`${selected.name}|${range}`}
              formatTick={formatTick ?? String}
              description={chartDescription(metricLabel(metric), selected.name, points, prCount)}
            />
            <figcaption className="statsCaption">
              <span className="statsCaptionRow">
                <span>{monthYear(points[0].date)}</span>
                <span className="statsCount">
                  {points.length === series.length
                    ? countNoun(series.length, d.count.session)
                    : fill(s.lastOf, { n: points.length, total: series.length })}
                </span>
                <span>{monthYear(points[points.length - 1].date)}</span>
              </span>
              {/* Its own line, so a partial range's longer count still fits a phone row. */}
              <span className="statsKey">
                <span className="statsLegendSession">
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                    <circle cx="7" cy="7" r="4" fill="var(--color-text)" />
                  </svg>
                  {s.legendSession}
                </span>
                {prCount > 0 && (
                  <span className="statsLegend">
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                      <circle cx="7" cy="7" r="5" fill="var(--color-bg)" stroke="var(--color-accent)" strokeWidth="3" />
                    </svg>
                    {s.pr}
                  </span>
                )}
              </span>
            </figcaption>
          </figure>

          <div className="statsRanges">
            <ChipGroup label={s.timeRange} options={ranges} value={range} onChange={setRange} />
          </div>

          {points.length > 1 && (
            <div className="statsAnalysis">
              {analysisLines(selected.name, points, higherIsBetter, (n) => formatMetricNumber(n, meta, metric)).map(
                ([before, figure, after]) => (
                  <p key={before + figure}>
                    {before}
                    {figure && <span className="statsAnalysisFigure">{figure}</span>}
                    {after}
                  </p>
                ),
              )}
            </div>
          )}
        </>
      )}
    </>
  );

  // Wide: the search and list sit in a left pane beside the chart, instead of a sheet.
  if (wide) {
    return (
      <div className="statsTab statsTab--wide">
        <div className="statsPane">
          {header}
          <ExerciseSearch
            exercises={exercises}
            sessions={sessions}
            selected={selected.name}
            onPick={setSelectedExName}
            listLabel={s.exercises}
            placeholder={s.searchExercises}
          />
        </div>
        <section className="statsDetail" aria-labelledby={detailId}>
          <h2 id={detailId} className="statsName">
            {selected.name}
          </h2>
          {detail}
        </section>
      </div>
    );
  }

  return (
    <div className="statsTab">
      {header}
      <button
        type="button"
        className="statsPicker"
        aria-haspopup="dialog"
        aria-label={fill(s.exerciseChange, { name: selected.name })}
        onClick={() => setPicking(true)}
      >
        <span className="statsPickerName">{selected.name}</span>
        <Icon name="chevron-down" className="statsPickerChevron" />
      </button>
      {picking && (
        <ExercisePicker
          exercises={exercises}
          sessions={sessions}
          selected={selected.name}
          onPick={(name) => {
            setSelectedExName(name);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
      {detail}
    </div>
  );
}

export default StatsTab;
