import { getDictionary } from "@/i18n/lang";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { PlansTab } from "@/features/plans";
import { LogTab } from "@/features/log";
import { StatsTab } from "@/features/stats";
import { SettingsScreen } from "@/features/settings";
import { BrandMark, TabBar } from "@/shared/ui";
import { fadeIn } from "@/shared/ui/TabBar/fade";
import { useActiveSession } from "@/shared/hooks/useActiveSession";
import { fromPlan } from "@/domain/activeSession";
import { today } from "@/shared/lib/date";
import { TrainingPlan, WorkoutSession } from "@/domain/types";
import { getFromStorage, saveToStorage } from "@/data/storage";
import { carryRenames, updatePlan } from "@/domain/plans";
import "./AppShell.css";

const TAB_IDS = ["plans", "log", "stats", "settings"] as const;

type TabId = (typeof TAB_IDS)[number];

const isTabId = (v: unknown): v is TabId => TAB_IDS.some((id) => id === v);

export default function AppShell() {
  const [tab, setTab] = useState<TabId>("plans");
  const [plans, setPlans] = useState<TrainingPlan[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loaded, setLoaded] = useState(false);
  const activeSession = useActiveSession();
  const [selectedExName, setSelectedExName] = useState<string>("");
  // Set by the empty-state import link: Settings opens the file picker once it shows.
  const [pickImport, setPickImport] = useState(false);
  // New plan and Edit plan are modal-like: the tab bar hides and Cancel is the exit.
  const [planFormOpen, setPlanFormOpen] = useState(false);

  useEffect(() => {
    (async () => {
      const p = await getFromStorage<TrainingPlan[]>("gym:plans");
      const s = await getFromStorage<WorkoutSession[]>("gym:sessions");
      const t = await getFromStorage<string>("gym:tab");
      const ex = await getFromStorage<string>("gym:selectedExName");
      setPlans(p || []);
      setSessions(s || []);
      // Stats was called "progress" before; keep a tab saved under the old id.
      if (t === "progress") setTab("stats");
      else if (isTabId(t)) setTab(t);
      if (ex) setSelectedExName(ex);
      setLoaded(true);
    })();
  }, []);

  // The screen fades in when the tab on show changes: not on first load, not on a repeat tap, and
  // a newer switch cancels the fade still running.
  const mainRef = useRef<HTMLDivElement>(null);
  const shownRef = useRef<TabId | null>(null);
  const fadeRef = useRef<Animation | null>(null);
  // An active session takes over the screen: it shows the log and no tab bar.
  const visibleTab: TabId = activeSession.session ? "log" : tab;
  useLayoutEffect(() => {
    if (!loaded) return;
    const before = shownRef.current;
    shownRef.current = visibleTab;
    if (before === null || before === visibleTab) return;
    fadeRef.current?.cancel();
    fadeRef.current = fadeIn(mainRef.current);
  }, [visibleTab, loaded]);

  useEffect(() => {
    if (loaded) {
      saveToStorage("gym:tab", tab);
    }
  }, [tab, loaded]);

  useEffect(() => {
    if (loaded) {
      saveToStorage("gym:selectedExName", selectedExName);
    }
  }, [selectedExName, loaded]);

  // Plans and sessions are written as they change, not after render, so a
  // save can tell whether the browser kept it. storePlans/storeSessions keep
  // the earlier behaviour: the screen updates even if the write is refused.
  const storePlans = (next: TrainingPlan[]) => {
    saveToStorage("gym:plans", next);
    setPlans(next);
  };

  const storeSessions = (next: WorkoutSession[]) => {
    saveToStorage("gym:sessions", next);
    setSessions(next);
  };

  // A save the user waits on: nothing changes unless the write is kept, so a
  // refused write leaves the screen open and storage as it was.
  const commitPlans = (next: TrainingPlan[]) => {
    if (!saveToStorage("gym:plans", next)) return false;
    setPlans(next);
    return true;
  };

  const commitSessions = (next: WorkoutSession[]) => {
    if (!saveToStorage("gym:sessions", next)) return false;
    setSessions(next);
    return true;
  };

  // Saving an edited plan also renames it in its past sessions. Sessions go first; if the
  // plans write is then refused, the old sessions go back, so nothing is half saved.
  const commitPlanEdit = (edited: TrainingPlan) => {
    const before = plans.find((p) => p.id === edited.id);
    if (!before) return false;
    const nextPlans = updatePlan(plans, edited);
    const { sessions: nextSessions, changed } = carryRenames(sessions, before, edited);
    if (changed && !saveToStorage("gym:sessions", nextSessions)) return false;
    if (!saveToStorage("gym:plans", nextPlans)) {
      if (changed) saveToStorage("gym:sessions", sessions);
      return false;
    }
    setPlans(nextPlans);
    if (changed) setSessions(nextSessions);
    // Stats keeps showing a renamed exercise under its new name.
    const renamed = before.exercises.find((e) => e.name === selectedExName);
    const now = renamed && edited.exercises.find((e) => e.id === renamed.id);
    if (now) setSelectedExName(now.name);
    return true;
  };

  const handleStartPlan = (plan: TrainingPlan) => {
    activeSession.begin(fromPlan(plan, today()));
  };

  const names = getDictionary().tabs;
  const tabs = [
    { id: "plans", label: names.plans },
    { id: "log", label: names.log },
    { id: "stats", label: names.stats },
    { id: "settings", label: names.settings },
  ] as const;

  if (!loaded) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "var(--color-bg)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--color-accent)",
          fontSize: "12px",
          fontFamily: "var(--font-body)",
          letterSpacing: "0.2em",
          textTransform: "uppercase",
        }}
      >
        Loading...
      </div>
    );
  }

  const { session } = activeSession;
  // The plan form hides the tab bar, so no tab change can happen while it is open.
  const showTabs = !session && !planFormOpen;

  const changeTab = (next: TabId) => {
    setPickImport(false);
    setTab(next);
  };

  const openImport = () => {
    setTab("settings");
    setPickImport(true);
  };

  const newPlan = () => {
    changeTab("plans");
    setPlanFormOpen(true);
  };

  // Import is offered on an empty tab only while the device holds no plans and no sessions.
  const importOffer = plans.length === 0 && sessions.length === 0 ? openImport : undefined;

  const endSession = () => {
    activeSession.end();
    setTab("log");
  };

  return (
    <div className="gymOS">
      {/* Bottom tab bar below 1024; the wordmark and top bar at wide widths. */}
      {showTabs && (
        <header className="shellBar">
          <div className="shellBar__brand">
            <BrandMark className="shellBar__mark" />
            <p className="shellBar__wordmark">GymOS</p>
          </div>
          <TabBar tabs={tabs} active={tab} onChange={changeTab} />
        </header>
      )}
      <div ref={mainRef} className={`mainContent ${showTabs ? "withTabs" : ""}`}>
        {visibleTab === "plans" && (
          <PlansTab
            plans={plans}
            sessions={sessions}
            setPlans={storePlans}
            commitPlans={commitPlans}
            commitPlanEdit={commitPlanEdit}
            onStartPlan={handleStartPlan}
            onImport={importOffer}
            formOpen={planFormOpen}
            onFormOpenChange={setPlanFormOpen}
          />
        )}
        {visibleTab === "log" && (
          <LogTab
            plans={plans}
            sessions={sessions}
            setSessions={storeSessions}
            commitSessions={commitSessions}
            session={session}
            onBegin={activeSession.begin}
            onUpdate={activeSession.update}
            onUpdateExercise={activeSession.updateExercise}
            onEnd={endSession}
            onNewPlan={newPlan}
            onImport={importOffer}
          />
        )}
        {visibleTab === "stats" && (
          <StatsTab
            plans={plans}
            sessions={sessions}
            selectedExName={selectedExName}
            setSelectedExName={setSelectedExName}
            onGoToLog={() => changeTab("log")}
            onNewPlan={newPlan}
            onImport={importOffer}
          />
        )}
        {visibleTab === "settings" && (
          <SettingsScreen
            plans={plans}
            sessions={sessions}
            setPlans={storePlans}
            setSessions={storeSessions}
            pickImport={pickImport}
            onPickImportHandled={() => setPickImport(false)}
            onSeeStats={() => changeTab("stats")}
          />
        )}
      </div>

    </div>
  );
}
