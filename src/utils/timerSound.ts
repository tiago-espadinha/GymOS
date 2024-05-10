export type TimerSound = "beep" | "triple" | "bell" | "chime";

interface Tone {
  at: number;
  f: number;
  dur: number;
  peak: number;
  type?: OscillatorType;
  attack?: number;
}

// One pass of each sound, synthesized so there are no audio files. `len` is the pass in seconds.
export const TIMER_SOUNDS: Record<TimerSound, { name: string; len: number; tones: Tone[] }> = {
  beep: { name: "Beep", len: 0.35, tones: [{ at: 0, f: 880, dur: 0.35, peak: 0.4 }] },
  triple: {
    name: "Triple",
    len: 0.55,
    tones: [0, 0.18, 0.36].map((at) => ({ at, f: 1047, dur: 0.12, peak: 0.22, type: "square" })),
  },
  // Struck twice, each strike four partials with a long tail.
  bell: {
    name: "Bell",
    len: 1.9,
    tones: [0, 0.28].flatMap((at) =>
      [[1, 0.28], [2.0, 0.14], [2.76, 0.1], [5.4, 0.05]].map(([m, peak]) => (
        { at, f: 620 * m, peak, dur: 1.6 / Math.sqrt(m), attack: 0.003 }
      )),
    ),
  },
  chime: {
    name: "Chime",
    len: 1.1,
    tones: [523, 659, 784, 1047].map((f, i) => ({ at: i * 0.13, f, dur: 0.6, peak: 0.35, type: "triangle" })),
  },
};

const MIN_PERIOD_SEC = 1.2;
/** No repeat starts after this long. */
const REPEAT_FOR_MS = 30_000;

// One context for the app, opened on a tap: browsers refuse audio that no tap asked for.
let context: AudioContext | null = null;

// The sound now on, if any: who asked for it, where its tones go and the next repeat.
let current: { id: string; out: GainNode; next?: ReturnType<typeof setTimeout> } | null = null;

export function unlockAudio() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    context ??= new Ctx();
    // iOS also reports "interrupted" after a call or a spell in the background.
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    // Audio not available - ignore
  }
}

function playPass(ctx: AudioContext, out: GainNode, sound: TimerSound) {
  const start = ctx.currentTime;
  for (const { at, f, dur, peak, type = "sine", attack = 0.01 } of TIMER_SOUNDS[sound].tones) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = start + at;
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(peak, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur);
  }
}

/** Plays a sound for `id`, over again while `repeat`. Silent until a tap has opened the audio. */
export function playSound(id: string, sound: TimerSound, repeat: boolean) {
  silence();
  const ctx = context;
  if (!ctx) return;
  try {
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
    const out = ctx.createGain();
    out.connect(ctx.destination);
    const playing: NonNullable<typeof current> = { id, out };
    current = playing;
    const startedAt = Date.now();
    const periodMs = Math.max(TIMER_SOUNDS[sound].len, MIN_PERIOD_SEC) * 1000;
    const scheduleRepeat = () => {
      if (!repeat || Date.now() + periodMs - startedAt >= REPEAT_FOR_MS) return;
      playing.next = setTimeout(() => {
        // Checked against the clock, as a background tab runs timers late.
        if (Date.now() - startedAt >= REPEAT_FOR_MS) return;
        // Passes queued on an interrupted context would all play at once when it resumes.
        if (ctx.state === "running") playPass(ctx, out, sound);
        scheduleRepeat();
      }, periodMs);
    };
    playPass(ctx, out, sound);
    scheduleRepeat();
  } catch {
    // Audio not available - ignore
  }
}

/** The timer is no longer over: no more repeats for it. A pass already playing finishes. */
export function stopSound(id: string) {
  if (current?.id === id) clearTimeout(current.next);
}

/** Cuts whatever is playing. */
export function silence() {
  if (!current) return;
  clearTimeout(current.next);
  current.out.disconnect();
  current = null;
}

/**
 * Any touch or key press silences the sound, and does its normal job too. The audio is
 * opened by the events browsers count as a tap, and only while `soundOn`.
 */
export function listenForTaps(target: Window, soundOn: () => boolean): () => void {
  const open = () => {
    if (soundOn()) unlockAudio();
  };
  const listeners: [string, () => void][] = [
    ["pointerdown", silence],
    ["keydown", silence],
    ["keydown", open],
    ["touchend", open],
    ["click", open],
  ];
  // Capture, so a handler that stops the event cannot keep the sound going.
  listeners.forEach(([type, listener]) => target.addEventListener(type, listener, true));
  return () => listeners.forEach(([type, listener]) => target.removeEventListener(type, listener, true));
}
