import { describe, expect, it } from 'vitest';
import { CATCH, DRIVE, G, GRIP, MASS, PEOPLE, RISE, TEST, aboard, effort, parked, ropeLine, slips, step, type Lift } from '../src/things/aufzug/motion';

const run = (lift: Lift, seconds: number, hand = 0, wanted = aboard(lift), weight = true, watch?: (l: Lift) => void): Lift => {
  let s = lift;
  for (let i = 0; i < seconds * 60; i++) {
    s = step(s, 1 / 60, hand, wanted, weight);
    watch?.(s);
  }
  return s;
};

describe('rope and balance', () => {
  it('the rope keeps its length: the car up means the counterweight down', () => {
    const length = (y: number): number => ropeLine(y).reduce((sum, p, i, all) => (i ? sum + Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) : 0), 0);
    for (let y = 0; y <= RISE; y += 0.2) expect(length(y)).toBeCloseTo(length(0), 9);
  });
  it('runs smoothly over both wheels', () => {
    const line = ropeLine(1);
    for (let i = 2; i < line.length; i++) {
      const [a, b, c] = [line[i - 2], line[i - 1], line[i]];
      const bend = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
      expect(Math.abs(Math.atan2(Math.sin(bend), Math.cos(bend)))).toBeLessThan(0.16);
    }
  });
  it('the motor has least to do with four people, and an empty car wants to go up', () => {
    const pull = Array.from({ length: PEOPLE + 1 }, (_, n) => Math.abs(effort(n, 0)));
    expect(pull.indexOf(Math.min(...pull))).toBe(4);
    expect(effort(0, 0)).toBeLessThan(0);
    expect(effort(PEOPLE, 0)).toBeGreaterThan(0);
    // Without a counterweight a full car would need about four times the force.
    expect(((MASS.car + MASS.load) * G) / effort(8, 0)).toBeGreaterThan(4);
  });
  it('the rope never slips in normal use, and always without the counterweight', () => {
    for (let n = 0; n <= PEOPLE; n++) {
      for (const a of [-DRIVE.pull, 0, DRIVE.pull]) expect(slips(n, a, true)).toBe(false);
      expect(slips(n, 0, false)).toBe(true);
    }
    expect(GRIP).toBeGreaterThan(1.5);
  });
});

describe('ride', () => {
  it('goes to the other floor, opens the doors there and never drives with open doors', () => {
    let fastest = 0;
    const s = run(run(parked(), 0.3, 1), 9, 0, 2, true, (l) => {
      fastest = Math.max(fastest, Math.abs(l.v));
      if (l.v !== 0) expect(l.doors).toBe(0);
      if (l.v !== 0) expect(l.brake).toBe(1);
    });
    expect(s.y).toBe(RISE);
    expect(s.doors).toBe(1);
    expect(s.brake).toBe(0);
    expect(fastest).toBeCloseTo(DRIVE.speed, 2);
    expect(s.wheel).toBeCloseTo(RISE);
  });
  it('people walk one after the other, and nobody is left in the doorway', () => {
    const full = run(parked(0), 12, 0, PEOPLE, true, (l) => {
      for (let i = 1; i < PEOPLE; i++) expect(l.people[i]).toBeLessThanOrEqual(l.people[i - 1]);
    });
    expect(aboard(full)).toBe(PEOPLE);
    // Called away in the middle of getting in.
    const hurried = run(run(parked(0), 2.4, 0, 5), 14, 1, 5, true, (l) => {
      if (l.v !== 0) for (const p of l.people) expect([0, 1]).toContain(p);
    });
    expect(hurried.y).toBe(RISE);
    expect(aboard(hurried)).toBe(5);
    expect(aboard(run(hurried, 12, 0, 0))).toBe(0);
  });
});

describe('without the counterweight', () => {
  for (const people of [0, 2, PEOPLE])
    it(`the clamps catch the car after a few centimetres, with ${people} people`, () => {
      let fastest = 0;
      const s = run(parked(people), 14, 0, people, false, (l) => (fastest = Math.max(fastest, -l.v)));
      expect(s.mode).toBe('caught');
      expect(fastest).toBeGreaterThan(CATCH.speed);
      expect(TEST - s.y).toBeGreaterThan(0.1);
      expect(TEST - s.y).toBeLessThan(0.4);
      // The motor turns, the car stays.
      const later = run(s, 2, 1, people, false);
      expect(later.y).toBe(s.y);
      expect(later.wheel).toBeGreaterThan(s.wheel + 1);
      // With the counterweight back, going up frees the clamps.
      const free = run(later, 9, 0, people, true);
      expect(free).toMatchObject({ mode: 'run', y: RISE, clamps: 0, weight: true, doors: 1 });
    });
  it('comes to rest when the experiment is cancelled while the car waits', () => {
    let s = parked(2);
    for (let i = 0; i < 3000 && !s.wait; i++) s = run(s, 1 / 60, 0, 2, false);
    expect(s.wait).toBeGreaterThan(0);
    const after = run(s, 20, 0, 2);
    expect(after).toMatchObject({ mode: 'run', y: RISE, doors: 1, v: 0, wait: 0 });
    expect(run(after, 1 / 60, 0, 2)).toEqual(after);
  });
});
