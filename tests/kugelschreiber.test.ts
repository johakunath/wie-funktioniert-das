import { describe, expect, it } from 'vitest';
import * as M from '../src/things/kugelschreiber/motion';

const DT = 1 / 60;
const run = (pen: M.Pen, seconds: number, each: () => void = () => {}): M.Pen => {
  for (let i = 0; i < seconds * 60; i++) {
    pen.step(DT);
    each();
  }
  return pen;
};
const clicked = (times: number, set: Partial<M.Pen> = {}): M.Pen => {
  const pen = Object.assign(new M.Pen(), { on: true }, set);
  for (let i = 0; i < times; i++) {
    pen.click();
    run(pen, 2);
  }
  return pen;
};
const written = (pen: M.Pen, from = 0, to = M.LONG): number => {
  const part = pen.line.slice(Math.round(from / M.GRAIN), Math.round(to / M.GRAIN));
  return part.reduce((n, v) => n + (v > 0.5 ? 1 : 0), 0) / part.length;
};

describe('Kugelschreiber', () => {
  it('brings the tip out with one click and in again with the next', () => {
    expect(clicked(0).down).toBe(0);
    expect(clicked(1).down).toBeCloseTo(M.OUT);
    expect(clicked(2).down).toBeCloseTo(0);
    expect(clicked(3).down).toBeCloseTo(M.OUT);
    expect(clicked(8).angle).toBeCloseTo(2 * Math.PI);
  });

  it('never lets the ribs of the star run through the sleeve or the button', () => {
    const pen = clicked(0);
    const seen = new Set<string>();
    for (let click = 0; click < 4; click++) {
      pen.click();
      run(pen, 2, () => {
        for (let d = -0.98; d <= 0.98; d += 0.14) {
          const a = pen.angle + d * M.RIB;
          const top = M.ribTop(pen.down, d * M.RIB);
          expect(top).toBeGreaterThan(pen.press + M.teeth(a) - 0.05);
          if (M.inSlot(a) && M.inSlot(pen.angle)) continue; // in a deep slot it can go all the way up
          expect(top).toBeGreaterThan(M.edge(a) - 0.05);
          seen.add(pen.thumb);
        }
      });
    }
    expect([...seen].sort()).toEqual(['down', 'hold', 'rest', 'up']);
  });

  it('turns the star half a step while pressing and half a step while the spring pushes back', () => {
    expect(M.pressed(M.FREE).turned).toBe(0);
    expect(M.pressed(M.DEEP).turned).toBeCloseTo(M.PITCH / 2);
    expect(M.released(M.FREE).press).toBeCloseTo(M.DEEP);
    expect(M.released(M.OUT)).toEqual({ press: M.OUT, turned: M.PITCH });
    expect(M.released(0)).toEqual({ press: 0, turned: M.PITCH });
    for (let down = 0; down < M.FREE - 0.01; down += 0.01) expect(Math.abs(M.released(down + 0.01).press - M.released(down).press)).toBeLessThan(0.07);
  });

  it('writes only while the tip is out', () => {
    const shut = clicked(0);
    shut.want = M.LONG;
    run(shut, 20);
    expect(shut.s).toBe(M.LONG);
    expect(written(shut)).toBe(0);
    const open = clicked(1);
    open.want = M.LONG;
    run(open, 20);
    expect(written(open, 1, M.LONG - 1)).toBeGreaterThan(0.98);
  });

  it('rolls without slipping', () => {
    const pen = clicked(1);
    pen.want = 40;
    run(pen, 5);
    expect(pen.roll).toBeCloseTo(40 / M.BALL, 4);
    pen.want = 10;
    run(pen, 5);
    expect(pen.roll).toBeCloseTo(10 / M.BALL, 4);
  });

  it('is full of ink in front of the paper and nearly clean behind it', () => {
    const pen = clicked(1);
    pen.want = 60;
    run(pen, 1.5);
    const front = pen.film[pen.binAt(Math.PI * 0.8)];
    const behind = pen.film[pen.binAt(Math.PI * 1.2)];
    expect(front).toBeGreaterThan(0.9);
    expect(behind).toBeLessThan(0.3);
  });

  it('only scratches when the ball is stuck', () => {
    const pen = clicked(1, { stuck: true });
    pen.want = M.LONG;
    run(pen, 20);
    expect(pen.roll).toBe(0);
    expect(written(pen)).toBeLessThan(0.01);
    expect(pen.scratch.reduce((n, v) => n + v, 0) / M.GRAINS).toBeGreaterThan(0.98);
    pen.stuck = false;
    pen.want = 0;
    run(pen, 20);
    expect(written(pen, 1, M.LONG - 5)).toBeGreaterThan(0.95);
  });

  it('gives a clean sheet and starts again at the beginning', () => {
    const pen = clicked(1);
    pen.want = M.LONG;
    run(pen, 20);
    pen.blank();
    run(pen, 6);
    expect(pen.calm).toBe(true);
    expect([pen.s, pen.sheet, pen.writes]).toEqual([0, 0, true]);
    expect(written(pen, 1)).toBe(0);
  });

  it('lifts the pen for a click and comes to rest', () => {
    const pen = clicked(1);
    expect(pen.writes).toBe(true);
    pen.click();
    run(pen, 2, () => {
      if (pen.thumb !== 'rest') expect(pen.lift).toBeGreaterThan(M.FREE - M.OUT); // or the tip would hit the paper
    });
    expect(pen.calm).toBe(true);
    expect(pen.knocks).toBe(4);
  });

  it('still writes after a ride: switched off and on again before the click has begun, or in the middle of it', () => {
    for (const wait of [0, 0.02, 0.2, 0.35, 0.6, 3]) {
      const pen = clicked(1);
      pen.aim(false);
      pen.on = false;
      run(pen, wait);
      pen.aim(true);
      pen.on = true;
      run(pen, 3);
      expect([pen.out, pen.writes, pen.calm], `after ${wait} s`).toEqual([true, true, true]);
    }
  });

  it('rides the drop all the way without a jump inside each part', () => {
    let last = M.rideAt(0).s;
    for (let t = 0; t <= 1; t += 0.01) {
      const pen = M.rideAt(t);
      expect(pen.s).toBeGreaterThanOrEqual(last - 1e-9);
      last = pen.s;
      expect(pen.writes).toBe(true);
    }
    expect(M.dropAt(1)).toEqual({ in: 'paper', way: 15 });
  });
});
