import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadTimerPrefs } from "../utils/timerPrefs";
import { playSound, stopSound } from "../utils/timerSound";

interface PersistedTimerState {
  isRunning: boolean;
  startedAt: number | null; // Date.now() when the current run began
  accumulatedMs: number; // elapsed time banked from previous runs
  targetMs: number;
  savedAt: number;
  /** The end-of-timer cue has played for this run. */
  cued?: boolean;
}

export interface TimerControls {
  isRunning: boolean;
  isComplete: boolean;
  elapsedMs: number;
  targetMs: number;
  overtimeMs: number;
  progress: number; // 0..1, clamped (use isComplete/overtimeMs for the rest)
  formattedElapsed: string;
  formattedTarget: string;
  start: () => void;
  pause: () => void;
  reset: () => void;
  setTargetSec: (seconds: number) => void;
  adjustTargetSec: (deltaSeconds: number) => void;
}

const MAX_RESUME_AGE_MS = 3 * 60 * 60 * 1000; // ignore stale persisted timers after 3h

// A target passed before this load gets no sound: it would only come late, on a tap.
const pageStartedAt = Date.now();

function loadPersisted(timerId: string): PersistedTimerState | null {
  try {
    const raw = localStorage.getItem(`gym:timer:${timerId}`);
    if (!raw) return null;
    const parsed: PersistedTimerState = JSON.parse(raw);
    if (Date.now() - parsed.savedAt > MAX_RESUME_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function savePersisted(timerId: string, state: PersistedTimerState) {
  try {
    localStorage.setItem(`gym:timer:${timerId}`, JSON.stringify(state));
  } catch {
    // Silently fail
  }
}

function clearPersisted(timerId: string) {
  try {
    localStorage.removeItem(`gym:timer:${timerId}`);
  } catch {
    // Silently fail
  }
}

// Read-only view of a timer another component owns, so a display elsewhere can
// show it without running a second timer.
export function readRunningTimer(
  timerId: string,
  now: number,
): { startedAt: number; remainingMs: number; overtimeMs: number } | null {
  const state = loadPersisted(timerId);
  if (!state?.isRunning || state.startedAt === null) return null;
  const elapsedMs = state.accumulatedMs + Math.max(0, now - state.startedAt);
  return {
    startedAt: state.startedAt,
    remainingMs: Math.max(0, state.targetMs - elapsedMs),
    overtimeMs: Math.max(0, elapsedMs - state.targetMs),
  };
}

// Time a timer another component owns has run so far, paused or not; 0 when there is none.
export function readElapsedMs(timerId: string, now: number): number {
  const state = loadPersisted(timerId);
  if (!state) return 0;
  return state.accumulatedMs + (state.isRunning && state.startedAt !== null ? Math.max(0, now - state.startedAt) : 0);
}

// Forgets a timer another component owned, e.g. when its session has ended.
export function clearTimer(timerId: string) {
  clearPersisted(timerId);
  stopSound(timerId);
}

// Only one timer at a time. Starting one asks every other to end; null asks all.
// Each owner ends its own, since only it knows what ending records.
const stopListeners = new Set<(startedId: string | null) => void>();

export function stopTimers(startedId: string | null = null) {
  // A copy: ending a timer can re-render its owner, which registers anew.
  [...stopListeners].forEach((listener) => listener(startedId));
}

/** Calls `stop` when another timer starts, or all are stopped, while this one is running or paused. */
export function useStopSignal(timerId: string, stop: () => void) {
  useLayoutEffect(() => {
    const listener = (startedId: string | null) => {
      // Read from storage, which reset and clearTimer empty at once, so nothing ends twice.
      const state = startedId === timerId ? null : loadPersisted(timerId);
      if (state && (state.isRunning || state.accumulatedMs > 0)) stop();
    };
    stopListeners.add(listener);
    return () => void stopListeners.delete(listener);
  });
}

export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

// A rest clock: the time left, then "+m:ss" from the moment the rest is over.
export function formatRestClock(remainingMs: number, overtimeMs: number): string {
  if (remainingMs > 0) return formatClock(remainingMs);
  return `+${formatClock(overtimeMs).replace(/^0(?=\d:)/, "")}`;
}

/**
 * A single countdown/count-up timer, identified by `timerId`, that persists
 * across reloads (so a plank hold or a rest countdown survives an accidental
 * tab switch). Counts *up* from zero towards `initialTargetSec`, and keeps
 * counting into "overtime" past that point rather than stopping, since many
 * holds/cardio efforts are "at least this long" rather than a hard cutoff.
 */
export function useTimer(timerId: string, initialTargetSec: number): TimerControls {
  const initial = loadPersisted(timerId);

  const [isRunning, setIsRunning] = useState(initial?.isRunning ?? false);
  const [startedAt, setStartedAt] = useState<number | null>(
    initial?.isRunning ? initial.startedAt : null,
  );
  const [accumulatedMs, setAccumulatedMs] = useState(initial?.accumulatedMs ?? 0);
  const [targetMs, setTargetMsState] = useState(
    initial ? initial.targetMs : Math.max(0, initialTargetSec) * 1000,
  );
  // Held in state (not read during render) so the displayed clock stays a pure function of state.
  const [now, setNow] = useState(() => Date.now());

  // Restored with the timer, so a screen coming back does not cue a second time.
  const cuedRef = useRef(initial?.cued ?? false);
  // The target went by while the app was not loaded.
  const missedRef = useRef(
    initial?.isRunning === true && initial.startedAt !== null &&
      initial.startedAt + initial.targetMs - initial.accumulatedMs < pageStartedAt,
  );
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Persist on every meaningful change.
  useEffect(() => {
    savePersisted(timerId, {
      isRunning,
      startedAt,
      accumulatedMs,
      targetMs,
      savedAt: Date.now(),
      cued: cuedRef.current,
    });
  }, [timerId, isRunning, startedAt, accumulatedMs, targetMs]);

  // Re-render every 250ms while running so the displayed clock/ring animate.
  useEffect(() => {
    if (!isRunning) return;
    intervalRef.current = setInterval(() => setNow(Date.now()), 250);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
  }, [isRunning]);

  const elapsedMs = isRunning && startedAt !== null
    ? accumulatedMs + Math.max(0, now - startedAt)
    : accumulatedMs;

  const overtimeMs = Math.max(0, elapsedMs - targetMs);
  const isComplete = targetMs > 0 && elapsedMs >= targetMs;
  const progress = targetMs > 0 ? Math.min(1, elapsedMs / targetMs) : 0;

  // Fire the completion cue exactly once per run.
  useEffect(() => {
    if (isComplete && !cuedRef.current) {
      cuedRef.current = true;
      const saved = loadPersisted(timerId);
      if (saved) savePersisted(timerId, { ...saved, cued: true });
      const prefs = loadTimerPrefs();
      if (prefs.vibrationEnabled && "vibrate" in navigator) {
        navigator.vibrate([120, 60, 120]);
      }
      if (prefs.soundEnabled && !missedRef.current) playSound(timerId, prefs.sound, prefs.repeatSound);
    }
    if (!isComplete) {
      if (cuedRef.current) {
        cuedRef.current = false;
        // The save above ran with the old flag; a reload before the next one must not read it.
        const saved = loadPersisted(timerId);
        if (saved) savePersisted(timerId, { ...saved, cued: false });
      }
      missedRef.current = false;
      stopSound(timerId);
    }
  }, [isComplete, timerId]);

  const start = useCallback(() => {
    stopTimers(timerId);
    const t = Date.now();
    setNow(t);
    setIsRunning(true);
    setStartedAt(t);
  }, [timerId]);

  const pause = useCallback(() => {
    stopSound(timerId);
    setIsRunning((running) => {
      if (!running) return running;
      setStartedAt((prevStarted) => {
        setAccumulatedMs((prevAcc) => prevAcc + (Date.now() - (prevStarted ?? Date.now())));
        return null;
      });
      return false;
    });
  }, [timerId]);

  const reset = useCallback(() => {
    setIsRunning(false);
    setStartedAt(null);
    setAccumulatedMs(0);
    cuedRef.current = false;
    missedRef.current = false;
    clearPersisted(timerId);
    stopSound(timerId);
  }, [timerId]);

  const setTargetSec = useCallback((seconds: number) => {
    setTargetMsState(Math.max(0, seconds) * 1000);
  }, []);

  const adjustTargetSec = useCallback((deltaSeconds: number) => {
    setTargetMsState((prev) => Math.max(0, prev + deltaSeconds * 1000));
  }, []);

  return {
    isRunning,
    isComplete,
    elapsedMs,
    targetMs,
    overtimeMs,
    progress,
    formattedElapsed: formatClock(elapsedMs),
    formattedTarget: formatClock(targetMs),
    start,
    pause,
    reset,
    setTargetSec,
    adjustTargetSec,
  };
}
