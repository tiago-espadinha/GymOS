import type { Page } from "@playwright/test";

interface FakeAudio {
  contexts: number;
  /** The frequency of every tone started, in order. */
  tones: number[];
  cuts: number;
}

// Records what would be heard: headless browsers cannot be listened to.
export const fakeAudio = (page: Page) =>
  page.addInitScript(() => {
    const audio = { contexts: 0, tones: [] as number[], cuts: 0 };
    const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
    class FakeContext {
      state = "running";
      currentTime = 0;
      destination = {};
      constructor() {
        audio.contexts += 1;
      }
      resume() {
        return Promise.resolve();
      }
      createGain() {
        return { gain: param(), connect() {}, disconnect: () => void (audio.cuts += 1) };
      }
      createOscillator() {
        let f = 0;
        return {
          type: "",
          frequency: { setValueAtTime: (value: number) => void (f = value) },
          connect() {},
          start: () => void audio.tones.push(f),
          stop() {},
        };
      }
    }
    Object.assign(window, { audio, AudioContext: FakeContext, webkitAudioContext: FakeContext });
  });

const read = (page: Page) => page.evaluate(() => (window as unknown as { audio: FakeAudio }).audio);
export const tones = async (page: Page) => (await read(page)).tones;
export const cuts = async (page: Page) => (await read(page)).cuts;
