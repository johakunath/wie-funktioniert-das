import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { phasesAt } from '../src/engine/opening';
import { create } from '../src/things/martinshorn/model';
import * as M from '../src/things/martinshorn/motion';

const run = (s: M.Horn, seconds: number, held = false, watch: (s: M.Horn) => void = () => {}): M.Horn => {
  for (let i = 0; i < seconds * 60; i++) {
    s = M.step(s, 1 / 60, held);
    watch(s);
  }
  return s;
};
/** How often the disc touches its seat. */
const beats = (which: M.Which, seconds: number): number => {
  let [count, down] = [0, false];
  let s: M.Horn = M.play(M.parked(), Array<M.Which>(99).fill(which));
  s = run(s, 1);
  run(s, seconds, false, (x) => {
    const low = M.lift(x, which) < 0.25;
    if (low && !down) count++;
    down = low;
  });
  return count;
};

describe('tones', () => {
  it('are a pure fourth, inside the range the rule allows', () => {
    const [low, high] = M.TONES;
    expect(high.hz / low.hz).toBeCloseTo(4 / 3, 6);
    expect(high.twin / low.twin).toBeCloseTo(4 / 3, 6);
    for (const { hz, twin } of M.TONES)
      for (const f of [hz, twin]) {
        expect(f).toBeGreaterThan(360);
        expect(f).toBeLessThan(630);
      }
  });
  it('need a longer trumpet the lower they are', () => {
    expect(M.long(440)).toBeCloseTo(0.353, 2);
    expect(M.long(440) - M.long(M.TONES[1].hz)).toBeCloseTo(0.097, 2);
  });
  it('lie as far apart in the picture as the pitch says', () => {
    expect(M.apart(440) / M.apart(M.TONES[1].hz)).toBeCloseTo(4 / 3, 6);
    expect(M.apart(440) * M.CLOSER).toBeCloseTo(0.78, 2);
  });
  it('make the disc of the short trumpet beat four times while the long one beats three times', () => {
    expect(beats(0, 10)).toBeGreaterThanOrEqual(43);
    expect(beats(0, 10)).toBeLessThanOrEqual(45);
    expect(beats(1, 10)).toBeGreaterThanOrEqual(58);
    expect(beats(1, 10)).toBeLessThanOrEqual(60);
  });
});

describe('horn', () => {
  it('is silent until somebody presses, and again after the last tone', () => {
    let s = run(M.parked(), 2);
    expect(s).toEqual(M.parked());
    s = run(M.play(s, [0, 1, 0, 1]), 5);
    expect(s.notes).toEqual([]);
    expect([s.motor, ...s.valve, ...s.air, ...s.swing]).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it('plays Ta Tü Ta Tü, one after the other, each for three quarters of a second', () => {
    const heard: M.Which[] = [];
    let time = 0;
    run(M.play(M.parked(), [0, 1, 0, 1]), 5, false, (s) => {
      if (Math.max(...s.swing) > 0.6) time += 1 / 60;
      for (const i of [0, 1] as const) if (s.swing[i] > 0.6 && s.swing[1 - i] < 0.3 && heard.at(-1) !== i) heard.push(i);
    });
    expect(heard).toEqual([0, 1, 0, 1]);
    expect(time).toBeGreaterThan(3 * M.TONE);
    expect(time).toBeLessThan(4 * M.TONE + 0.1);
  });
  it('starts again with the button that was pressed last', () => {
    let s = run(M.play(M.parked(), [0, 1, 0, 1]), 0.3);
    s = run(M.play(s, [1]), 0.4);
    expect(s.swing[1]).toBeGreaterThan(0.8);
    expect(s.swing[0]).toBe(0);
  });
  it('opens the way for one pair of trumpets only', () => {
    const s = run(M.play(M.parked(), [1]), 0.6);
    expect(s.valve).toEqual([0, 1]);
    expect(s.air[0]).toBe(0);
  });
  it('closes the gap once in every swing', () => {
    let [least, most] = [1, 0];
    let s = run(M.play(M.parked(), [0, 0, 0, 0]), 0.5);
    s = run(s, 1, false, (x) => {
      least = Math.min(least, M.lift(x, 0));
      most = Math.max(most, M.lift(x, 0));
    });
    expect(least).toBeLessThan(0.05);
    expect(most).toBeGreaterThan(0.95);
  });
  it('only hisses when the discs are held, and sounds again without the clamp', () => {
    let s = run(M.parked(), 1, true);
    s = run(M.play(s, [0]), 0.5, true);
    expect(s.swing).toEqual([0, 0]);
    expect(M.hiss(s)).toBeGreaterThan(0.9);
    expect(M.lift(s, 0)).toBeCloseTo(M.HELD, 2);
    s = run(M.play(s, [0, 0, 0]), 1.5, false);
    expect(s.swing[0]).toBeGreaterThan(0.9);
    expect(M.hiss(s)).toBe(0);
  });
  it('is the same with few or many pictures a second', () => {
    const at = (rate: number): M.Horn => {
      let s = M.play(M.parked(), [0, 1]);
      for (let i = 0; i < rate; i++) s = M.step(s, 1 / rate);
      return s;
    };
    expect(at(20).notes).toEqual(at(60).notes);
    expect(Math.abs(at(20).air[1] - at(60).air[1])).toBeLessThan(0.05);
  });
});

describe('pump', () => {
  it('keeps the rod as long as it is, and the piston in its cylinder', () => {
    for (let a = 0; a < 6.3; a += 0.1) {
      const [x, y] = M.crankAt(a);
      expect(Math.hypot(x, M.pistonAt(a) - y)).toBeCloseTo(M.PUMP.rod, 9);
    }
    expect(M.pistonAt(0) - M.pistonAt(Math.PI)).toBeCloseTo(2 * M.PUMP.crank, 9);
  });
});

describe('echo', () => {
  it('brings a tone to every place as late as the way is long', () => {
    const echo = new M.Echo();
    for (let i = 0; i < 60; i++) echo.add(i === 0 ? 1 : 0, 1 / 60);
    // The first picture lies 59/60 of a second back.
    expect(echo.ago(59 / 60)).toBeGreaterThan(0.4);
    expect(echo.ago(0.5)).toBe(0);
    expect(echo.quiet).toBeCloseTo(59 / 60, 6);
  });
});

describe('model', () => {
  it('is heard only after a tap, and never on the ride', () => {
    const model = create(new Kit());
    const loud = (): number => Math.max(model.sound!().hiss, ...model.sound!().tones.map((t) => t.power));
    model.setPhases(phasesAt(0));
    model.setRunning(true);
    for (let i = 0; i < 60; i++) model.step(1 / 60);
    expect(loud()).toBe(0);
    model.input('signal', 1);
    for (let i = 0; i < 30; i++) model.step(1 / 60);
    expect(loud()).toBeGreaterThan(0.8);
    model.setRunning(false);
    model.ride(0.5);
    for (let i = 0; i < 60; i++) model.step(1 / 60);
    expect(loud()).toBe(0);
    model.ride(null);
    for (let i = 0; i < 300; i++) model.step(1 / 60);
    expect(loud()).toBe(0);
  });
});
