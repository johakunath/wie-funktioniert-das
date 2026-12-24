import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Speaker } from '../src/engine/sound';
import type { Sound } from '../src/engine/types';

/** Stands in for the browser's sound: only notes which tones are started. */
const started: number[] = [];
const level = { cancelScheduledValues() {}, setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
class Node {
  gain = level;
  constructor(_: unknown, readonly options: { frequency?: number } = {}) {}
  connect<T>(next: T): T { return next; }
  start(): void {}
  stop(): void {}
}
class Tone extends Node {
  override start(): void { started.push(Math.round(this.options.frequency!)); }
}
class Context {
  currentTime = 0;
  sampleRate = 100;
  destination = {};
  resume(): Promise<void> { return Promise.resolve(); }
}
class Buffer {
  getChannelData(): Float32Array { return new Float32Array(200); }
}

const silence: Sound = { tones: [], hiss: 0 };
const note = (hz: number, count: number) => ({ hz, count, power: 1, level: 1 });
/** The keynotes that sounded: the overtones of a string belong to the lowest one. */
const heard = (speaker: Speaker, sound: Partial<Sound>): number[] => {
  started.length = 0;
  speaker.play({ ...silence, ...sound });
  return started.filter((hz) => [440, 660, 880].includes(hz) && !started.some((low) => low < hz && Math.abs(hz / low - Math.round(hz / low)) < 0.01));
};

describe('Speaker', () => {
  beforeEach(() => {
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('OscillatorNode', Tone);
    vi.stubGlobal('AudioBuffer', Buffer);
    for (const name of ['GainNode', 'BiquadFilterNode', 'AnalyserNode', 'DynamicsCompressorNode', 'AudioBufferSourceNode']) vi.stubGlobal(name, Node);
  });
  afterEach(() => void vi.unstubAllGlobals());
  const awake = (): Speaker => {
    const speaker = new Speaker();
    speaker.wake();
    return speaker;
  };

  it('strikes the new string when a lower one joins the list, and not the old one again', () => {
    const speaker = awake();
    expect(heard(speaker, { strings: [note(660, 1)] })).toEqual([660]);
    expect(heard(speaker, { strings: [note(440, 1), note(660, 1)] })).toEqual([440]);
    expect(heard(speaker, { strings: [note(440, 1), note(660, 2)] })).toEqual([660]);
    expect(heard(speaker, { strings: [note(440, 1), note(660, 2)] })).toEqual([]);
  });
  it('plucks two tongues of the same pitch one after the other', () => {
    const speaker = awake();
    expect(heard(speaker, { tongues: [note(660, 1), note(660, 0)] })).toEqual([660]);
    expect(heard(speaker, { tongues: [note(660, 1), note(660, 1)] })).toEqual([660]);
    expect(heard(speaker, { tongues: [note(660, 1), note(660, 1)] })).toEqual([]);
  });
});
