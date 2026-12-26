import { describe, expect, it } from 'vitest';
import * as M from '../src/things/zapfsaeule/motion';

const run = (s: M.Station, seconds: number, each?: () => void, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    s.step(dt);
    each?.();
  }
};

describe('Zapfsäule: the nozzle feels when the tank is full', () => {
  it('shuts by itself, with the lever still pulled', () => {
    for (const hand of [0.25, 0.5, 1]) {
      const s = new M.Station();
      s.tank = 48;
      s.hand = hand;
      run(s, 14);
      expect(s.clicks).toBe(1);
      expect(s.flow).toBe(0);
      expect(s.hand).toBe(hand);
      expect(s.tank).toBeGreaterThan(M.TANK.hole);
      expect(s.tank).toBeLessThan(M.TANK.brim - 0.5);
    }
  });
  it('does not shut while the hole breathes', () => {
    const s = new M.Station();
    s.tank = 10;
    s.hand = 1;
    run(s, 40, () => expect(s.clicks).toBe(0));
    expect(s.tank).toBeGreaterThan(35);
  });
  it('has enough suction for the smallest flow and little enough with a free hole for the biggest', () => {
    expect(M.suction(M.FLOW.least)).toBeGreaterThan(M.SPRING * 1.2);
    expect(M.suction(M.FLOW.full) * M.LEAK).toBeLessThan(M.SPRING * 0.8);
  });
  it('closes the valve when the pin in front drops, wherever the hand is', () => {
    for (const hand of [0.2, 0.6, 1]) expect(M.valveLift(hand, 1)).toBe(0);
    expect(M.valveLift(1, 0)).toBeGreaterThan(0.6);
    expect(M.valveLift(0, 0)).toBe(0);
  });
  it('works again after letting go', () => {
    const s = new M.Station();
    s.clogged = true;
    s.hand = 1;
    run(s, 2);
    expect(s.clicks).toBe(1);
    expect(s.tank).toBeLessThan(38.2);
    s.clogged = false;
    run(s, 2);
    expect(s.flow).toBe(0);
    s.hand = 0;
    run(s, 1);
    expect(s.held).toBe(true);
    s.hand = 1;
    run(s, 3);
    expect(s.flow).toBeCloseTo(M.FLOW.full, 5);
  });
  it('counts what runs into the car', () => {
    const s = new M.Station();
    s.tank = 5;
    s.hand = 1;
    run(s, 20, () => expect(s.tank + s.spout - 5).toBeCloseTo(s.litres, 6));
    // Short tugs at the lever count too.
    for (let i = 0; i < 20; i++) {
      s.hand = 1;
      run(s, 0.12);
      s.hand = 0;
      run(s, i % 2 ? 0.06 : 0.3);
      expect(s.tank + s.spout - 5).toBeCloseTo(s.litres, 6);
    }
    run(s, 1);
    expect(s.spout).toBeCloseTo(0, 9);
    expect(s.tank - 5).toBeCloseTo(s.litres, 6);
    expect(M.reading(1.239)).toBe(' 1.23');
    expect(M.reading(41.5)).toBe('41.50');
    expect(M.PER_TURN / M.SLITS).toBeCloseTo(0.01, 9);
  });
  it('comes to rest, with the lever pulled and without, and runs the same at 20 pictures a second', () => {
    const ends = [1 / 60, 1 / 20].map((dt) => {
      const s = new M.Station();
      s.tank = 49;
      s.hand = 1;
      run(s, 12, undefined, dt);
      expect(s.calm).toBe(true);
      s.hand = 0;
      run(s, 5, undefined, dt);
      expect(s.calm).toBe(true);
      return s.tank;
    });
    expect(ends[0]).toBeCloseTo(ends[1], 2);
  });
});
