import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/pendeluhr/model';
import * as M from '../src/things/pendeluhr/motion';

const HAND: M.Hand = { held: false, length: M.LENGTH.right, missing: false };
const run = (s: M.Clock, seconds: number, hand: Partial<M.Hand> = {}, watch: (s: M.Clock) => void = () => {}, rate = 60): M.Clock => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, { ...HAND, ...hand });
    watch(s);
  }
  return s;
};
const going = (length: number = M.LENGTH.right): M.Clock => run(M.nudge({ ...M.parked(), length }), 30, { length });

describe('time', () => {
  it('is right: one hour for the minute hand', () => {
    // 60 ticks are one turn of the escape wheel, two ticks one swing there and back.
    const hour = M.TEETH.escape * M.period(M.LENGTH.right) * M.DOWN;
    expect(hour).toBeCloseTo(3600, -1);
    expect(M.DAY).toBe(12);
    expect((M.TEETH.minute / M.TEETH.cannon) * (M.TEETH.hour / M.TEETH.pinion)).toBe(12);
    // Both pairs behind the dial have to fit between the same two axles.
    expect(M.TEETH.minute + M.TEETH.cannon).toBe(M.TEETH.hour + M.TEETH.pinion);
  });
  it.each([M.LENGTH.short, M.LENGTH.right, M.LENGTH.long])('ticks twice for each swing of a pendulum of %f m', (length) => {
    const start = going(length);
    const end = run(start, 60, { length });
    expect(end.ticks - start.ticks).toBeGreaterThanOrEqual(Math.floor(120 / M.period(length)) - 2);
    expect(end.ticks - start.ticks).toBeLessThanOrEqual(Math.ceil(120 / M.period(length)) + 2);
  });
  it('shows a sixtieth of a turn after a minute', () => {
    const start = going();
    expect((M.minutes(run(start, 60)) - M.minutes(start)) / (2 * Math.PI)).toBeCloseTo(1 / 60, 3);
  });
});

describe('anchor', () => {
  it('lets nothing through while the pendulum hangs still, or swings only a little', () => {
    expect(run(M.parked(), 20).ticks).toBe(0);
    expect(run(M.nudge(M.parked(), 0.01), 20).ticks).toBe(0);
  });
  it('keeps the pendulum swinging, always about as far', () => {
    const start = going();
    let [least, most] = [9, 0];
    run(start, 60, {}, (s) => {
      least = Math.min(least, M.swing(s));
      most = Math.max(most, M.swing(s));
    });
    expect(least).toBeGreaterThan(0.08);
    expect(most).toBeLessThan(0.125);
  });
  it('never turns the wheel back by more than the slope of a pallet', () => {
    let last = 0;
    run(going(), 20, {}, (s) => {
      expect(s.wheel).toBeGreaterThanOrEqual(last - 1e-9);
      last = s.wheel;
    });
  });
  it('has faces that lie exactly on the way of the tooth', () => {
    let touched = 0;
    run(going(), 10, {}, (s) => {
      const u = M.slid(s.angle, s.ticks);
      if (u < 0 || u > 1) return;
      touched++;
      const side = (s.ticks % 2) as 0 | 1;
      // Which tooth is at the pallet? The one that rested there when this tick began.
      const k = side ? 7 - (s.ticks - 1) / 2 : -s.ticks / 2;
      const [x, y] = M.toothAt(s.wheel, k);
      const [c, n] = [Math.cos(-s.angle), Math.sin(-s.angle)];
      const [px, py] = [x * c - y * n, x * n + y * c];
      const line = M.face(side, 200);
      expect(Math.min(...line.map(([a, b]) => Math.hypot(a - px, b - py)))).toBeLessThan(0.00006);
    });
    expect(touched).toBeGreaterThan(20);
  });
  it('holds the wheel still while the tooth rests: the pallet is round there', () => {
    // Both teeth rest at the distance from the pivot at which the slope begins.
    for (const side of [0, 1] as const) {
      const [x, y] = M.toothAt(side * M.TICK, side ? 7 : 0);
      const [a, b] = M.face(side)[0];
      expect(Math.hypot(x, y)).toBeCloseTo(Math.hypot(a, b), 9);
    }
  });
});

describe('weight', () => {
  it('sinks about eight millimetres an hour', () => {
    const s = going();
    const later = run(s, 60);
    expect((s.rope - later.rope) * 60).toBeCloseTo(0.0084, 3);
  });
  it('comes up again when somebody pulls, but not further than the top', () => {
    let s = going();
    const before = s.rope;
    s = run(M.pull(s), 2);
    expect(s.rope - before).toBeCloseTo(M.PULL, 3);
    for (let i = 0; i < 9; i++) s = run(M.pull(s), 1);
    expect(s.rope).toBeCloseTo(M.ROPE, 4);
  });
  it('at the bottom: the clock stops', () => {
    const s = run({ ...going(), rope: 0 }, 90);
    expect(M.swing(s)).toBeLessThan(0.01);
    expect(s.ticks).toBe(going().ticks);
  });
});

describe('without the anchor', () => {
  it('everything races until the weight is down', () => {
    const start = going();
    const soon = run(start, 10, { missing: true });
    expect((M.minutes(soon) - M.minutes(start)) / (2 * Math.PI)).toBeGreaterThan(1.5);
    const end = run(soon, 80, { missing: true });
    expect(end.rope).toBe(0);
    expect(end.race).toBe(0);
  });
  it('catches the next tooth when the anchor is back, whenever that is', () => {
    for (const seconds of [0.1, 0.7, 2.3, 6.1]) {
      const out = run(going(), seconds, { missing: true });
      let last = out.wheel;
      const s = run(out, 5, {}, (now) => {
        expect(now.wheel).toBeGreaterThanOrEqual(last - M.TICK * M.SLIDES);
        last = now.wheel;
      });
      expect(s.race).toBe(0);
      expect(s.ticks).toBe(Math.floor(s.wheel / M.TICK + 1e-9));
    }
  });
});

it('meshes: a tooth of one wheel meets a gap of the other, however they stand', () => {
  for (const a of [0, 0.3, 2, 40]) {
    const to = 0.9;
    const b = M.mesh(8, a, to, 80);
    const phase = (8 * (to - a)) / (2 * Math.PI) + (80 * (to + Math.PI - b)) / (2 * Math.PI);
    expect(Math.abs((((phase % 1) + 1) % 1) - 0.5)).toBeLessThan(1e-6);
    // And it turns the other way, ten times slower.
    expect(M.mesh(8, a + 0.1, to, 80) - b).toBeCloseTo(-0.01, 9);
  }
});

it('ends up the same with few or many pictures a second, and comes to rest when held', () => {
  const at = (rate: number): M.Clock => run(M.nudge(M.parked()), 20, {}, undefined, rate);
  expect(Math.abs(at(20).ticks - at(60).ticks)).toBeLessThanOrEqual(1);
  const s = run(going(), 8, { held: true });
  expect(M.calm(s, M.step(s, 1 / 60, { ...HAND, held: true }))).toBe(true);
});

it('is heard only after a tap, gets quiet by itself, and is silent on the ride', () => {
  const model = create(new Kit());
  const loud = (): number => model.sound!().knock!.power + model.sound!().hiss;
  const wait = (seconds: number): void => {
    for (let i = 0; i < seconds * 60; i++) model.step(1 / 60);
  };
  expect(loud()).toBe(0);
  model.setRunning(true);
  wait(1);
  expect(loud()).toBe(0);
  model.input('pendel', 1);
  wait(3);
  expect(loud()).toBe(1);
  wait(14);
  expect(loud()).toBe(0);
  model.input('kette', 1);
  expect(loud()).toBe(1);
  model.ride(0.5);
  wait(1);
  expect(loud()).toBe(0);
});

it('catches the racing wheel when the ride starts in the middle of the experiment, and can still come to rest', () => {
  const model = create(new Kit());
  const wait = (seconds: number): boolean => {
    let moves = true;
    for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
    return moves;
  };
  model.setRunning(true);
  model.setExperiment(true);
  wait(6);
  expect(model.sound!().hiss).toBeGreaterThan(0);
  model.setExperiment(false);
  model.ride(0);
  wait(2);
  model.ride(null);
  model.input('kette', 1);
  expect(model.sound!().hiss).toBe(0);
  expect(model.sound!().knock!.power).toBe(1);
  model.setRunning(false);
  expect(wait(12)).toBe(false);
});
