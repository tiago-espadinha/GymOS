import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let starts: number[];
let cuts: number;
let contexts: number;
let contextState: string;
let sound: typeof import("./timerSound");
let soundOn: boolean;

const param = () => ({
  setValueAtTime: () => {},
  linearRampToValueAtTime: () => {},
  exponentialRampToValueAtTime: () => {},
});

class FakeContext {
  get state() {
    return contextState;
  }
  currentTime = 0;
  destination = {};
  constructor() {
    contexts += 1;
  }
  resume = () => Promise.resolve();
  createGain = () => ({ gain: param(), connect: () => {}, disconnect: () => void (cuts += 1) });
  createOscillator = () => {
    const frequency = { value: 0 };
    return {
      type: "",
      frequency: { setValueAtTime: (f: number) => void (frequency.value = f) },
      connect: () => {},
      start: () => void starts.push(frequency.value),
      stop: () => {},
    };
  };
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  starts = [];
  cuts = 0;
  contexts = 0;
  contextState = "running";
  soundOn = true;
  vi.stubGlobal("window", { AudioContext: FakeContext });
  sound = await import("./timerSound");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const passes = () => starts.length;

describe("playSound", () => {
  it("is silent until the audio has been opened, and opens it once", () => {
    sound.playSound("a", "beep", false);
    expect(passes()).toBe(0);
    sound.unlockAudio();
    sound.unlockAudio();
    sound.playSound("a", "beep", false);
    expect(starts).toEqual([880]);
    expect(contexts).toBe(1);
  });

  it.each([
    ["beep", [880]],
    ["triple", [1047, 1047, 1047]],
    ["chime", [523, 659, 784, 1047]],
  ] as const)("plays %s as on the board", (name, frequencies) => {
    sound.unlockAudio();
    sound.playSound("a", name, false);
    vi.advanceTimersByTime(60_000);
    expect(starts).toEqual(frequencies);
  });

  it("repeats a short sound every 1.2 s and starts none after 30 s", () => {
    sound.unlockAudio();
    sound.playSound("a", "beep", true);
    vi.advanceTimersByTime(1_199);
    expect(passes()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(passes()).toBe(2);
    vi.advanceTimersByTime(60_000);
    // 0, 1.2 ... 28.8 s
    expect(passes()).toBe(25);
  });

  it("spaces a long sound by its own length", () => {
    sound.unlockAudio();
    sound.playSound("a", "bell", true);
    const one = passes();
    vi.advanceTimersByTime(1_899);
    expect(passes()).toBe(one);
    vi.advanceTimersByTime(1);
    expect(passes()).toBe(one * 2);
  });

  it("queues no repeat while the audio is interrupted, and carries on when it is back", () => {
    sound.unlockAudio();
    sound.playSound("a", "beep", true);
    contextState = "interrupted";
    vi.advanceTimersByTime(6_000);
    expect(passes()).toBe(1);
    contextState = "running";
    vi.advanceTimersByTime(1_200);
    expect(passes()).toBe(2);
  });

  it("stops repeating for its own timer only, without cutting the pass", () => {
    sound.unlockAudio();
    sound.playSound("a", "beep", true);
    sound.stopSound("b");
    vi.advanceTimersByTime(1_200);
    expect(passes()).toBe(2);
    sound.stopSound("a");
    vi.advanceTimersByTime(10_000);
    expect(passes()).toBe(2);
    expect(cuts).toBe(0);
    // The pass left playing can still be cut by a tap.
    sound.silence();
    expect(cuts).toBe(1);
  });

  it("is cut and not repeated once silenced", () => {
    sound.unlockAudio();
    sound.playSound("a", "beep", true);
    sound.silence();
    vi.advanceTimersByTime(10_000);
    expect(passes()).toBe(1);
    expect(cuts).toBe(1);
  });
});

describe("listenForTaps", () => {
  const taps = () => {
    const target = new EventTarget();
    sound.listenForTaps(target as unknown as Window, () => soundOn);
    return (type: string) => void target.dispatchEvent(new Event(type));
  };

  it("opens the audio on a click, and not while Sound is off", () => {
    const fire = taps();
    soundOn = false;
    fire("click");
    expect(contexts).toBe(0);
    soundOn = true;
    fire("pointerdown");
    expect(contexts).toBe(0);
    fire("click");
    expect(contexts).toBe(1);
  });

  it.each(["pointerdown", "keydown"])("silences on %s", (type) => {
    const fire = taps();
    fire("click");
    sound.playSound("a", "beep", true);
    fire(type);
    vi.advanceTimersByTime(10_000);
    expect(passes()).toBe(1);
  });
});
