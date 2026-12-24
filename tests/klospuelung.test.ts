import { describe, expect, it } from 'vitest';
import { BOWL, FILL_SPEED, TANK, calm, floatAngle, opening, step, type Water } from '../src/things/klospuelung/motion';

const DT = 1 / 60;
function run(water: Water, seconds: number, floatWorks = true, each: (w: Water) => void = () => {}): Water {
  let now = water;
  for (let t = 0; t < seconds; t += DT) {
    now = step(now, DT, floatWorks);
    each(now);
  }
  return now;
}

describe('cistern', () => {
  it('stands still when it is full', () => {
    const after = run(calm(), 30);
    expect(after.tank).toBeCloseTo(TANK.full, 4);
    expect(after.bowl).toBeCloseTo(BOWL.weir, 6);
  });
  it('gives about nine litres in four to eight seconds', () => {
    let seconds = 0;
    let litres = 0;
    run({ ...calm(), flushing: true }, 12, true, (w) => {
      if (w.flushing) seconds += DT;
      litres += w.falling * DT * 1000;
    });
    expect(seconds).toBeGreaterThan(4);
    expect(seconds).toBeLessThan(8);
    expect(litres).toBeGreaterThan(8);
    expect(litres).toBeLessThan(10.5);
  });
  it('fills up again and the float shuts the valve', () => {
    const after = run({ ...calm(), flushing: true }, 60);
    expect(after.tank).toBeGreaterThan(TANK.full - 0.012);
    expect(after.tank).toBeLessThanOrEqual(TANK.full + 1e-6);
    expect(opening(floatAngle(TANK.full))).toBe(0);
    expect(opening(floatAngle(0.05))).toBe(1);
  });
  it('without the float the water runs for ever, but only into the bowl', () => {
    const after = run(calm(), 120, false);
    expect(after.tank).toBeGreaterThan(TANK.overflow);
    expect(after.tank).toBeLessThan(TANK.overflow + 0.02);
    expect(after.falling).toBeCloseTo(TANK.supply * FILL_SPEED, 5);
  });
});

describe('bowl', () => {
  it('has the 50 mm water seal that keeps the smell out', () => {
    expect(BOWL.weir - BOWL.tongue).toBeGreaterThanOrEqual(0.05);
  });
  it('rises while flushing, never reaches the rim, and settles at the weir', () => {
    let highest = 0;
    const after = run({ ...calm(), flushing: true }, 40, true, (w) => (highest = Math.max(highest, w.bowl)));
    expect(highest).toBeGreaterThan(BOWL.weir + 0.03);
    expect(highest).toBeLessThan(BOWL.rim - 0.05);
    expect(after.bowl).toBeCloseTo(BOWL.weir, 2);
  });
});
