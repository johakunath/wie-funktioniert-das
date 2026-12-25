import { describe, expect, it } from 'vitest';
import * as M from '../src/things/rasenmaeher/motion';

const run = (m: M.Mower, seconds: number, dt = 1 / 60): void => {
  for (let t = 0; t < seconds; t += dt) m.step(dt);
};
/** Leaves in the path the blade has gone over. */
const path = (m: M.Mower): number[] => Array.from({ length: M.LEAVES }, (_, i) => i).filter((i) => Math.abs(m.z[i]) < M.BLADE.r - 1.5 && m.x[i] > M.WAY.to + 2 && m.x[i] < M.LAWN.x1 - 2);
const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
const spread = (list: number[]): number => Math.sqrt(mean(list.map((x) => (x - mean(list)) ** 2)));
const mown = (change: (m: M.Mower) => void = () => {}, dt = 1 / 60): M.Mower => {
  const m = new M.Mower();
  m.on = true;
  change(m);
  run(m, 2, dt);
  m.goal = M.WAY.to;
  run(m, 9, dt);
  return m;
};

describe('rasenmaeher', () => {
  it('cuts the lawn to one height where the blade has been, and nowhere else', () => {
    const m = mown();
    const here = path(m);
    expect(here.length).toBeGreaterThan(1200);
    const heights = here.map((i) => m.tip(i));
    expect(Math.max(...heights)).toBeLessThan(m.height + 0.2);
    expect(mean(heights)).toBeGreaterThan(m.height - 0.6);
    for (let i = 0; i < M.LEAVES; i++) if (Math.abs(m.z[i]) > M.BLADE.r + 0.1) expect(m.long[i]).toBe(m.full[i]);
  });

  it('does the same at 20 pictures a second', () => {
    const m = mown(undefined, 1 / 20);
    const missed = path(m).filter((i) => m.tip(i) > m.height + 0.3).length;
    expect(missed / path(m).length).toBeLessThan(0.01);
  });

  it('only bends the grass when the blade stands still', () => {
    const m = new M.Mower();
    m.goal = M.WAY.to;
    run(m, 9);
    expect(m.at).toBe(M.WAY.to);
    for (let i = 0; i < M.LEAVES; i++) expect(m.long[i]).toBe(m.full[i]);
    expect(m.bag).toBe(0);
  });

  it('follows the height that is set', () => {
    const low = mown((m) => (m.wantHeight = M.CUT.low));
    const high = mown((m) => (m.wantHeight = M.CUT.high));
    expect(mean(path(low).map((i) => low.tip(i)))).toBeLessThan(3.2);
    expect(mean(path(high).map((i) => high.tip(i)))).toBeGreaterThan(6);
    expect(low.bag).toBeGreaterThan(high.bag * 1.3);
  });

  it('leaves the lawn uneven and the cut grass lying without the wings', () => {
    const good = mown();
    const bad = mown((m) => (m.wings = false));
    run(good, 3);
    run(bad, 3);
    expect(spread(path(bad).map((i) => bad.tip(i)))).toBeGreaterThan(4 * spread(path(good).map((i) => good.tip(i))));
    expect(bad.bag).toBe(0);
    expect(bad.lying.length).toBeGreaterThan(200);
    expect(good.lying.length).toBe(0);
    expect(good.bag).toBeGreaterThan(0.2 * M.ROOM);
  });

  it('leaves the grass lying when the bag is full, until it is emptied', () => {
    const m = new M.Mower();
    m.on = true;
    m.bag = M.ROOM;
    run(m, 2);
    m.goal = -10;
    run(m, 4);
    expect(m.lying.length).toBeGreaterThan(30);
    m.empty();
    run(m, 2);
    expect(m.bag).toBe(0);
    const before = m.lying.length;
    m.goal = -30;
    run(m, 3);
    expect(m.lying.length).toBe(before);
    expect(m.bag).toBeGreaterThan(0);
  });

  it('has no wind when the bag is full', () => {
    const m = new M.Mower();
    m.on = true;
    run(m, 3);
    expect(m.lift).toBeCloseTo(1);
    m.bag = M.ROOM;
    expect(m.lift).toBe(0);
    m.empty();
    run(m, 1);
    expect(m.lift).toBeCloseTo(1);
  });

  it('comes to rest when it is switched off in the middle of the experiment', () => {
    const m = new M.Mower();
    m.on = true;
    m.trouble(true);
    run(m, 3);
    m.on = false;
    run(m, 20);
    expect(m.calm).toBe(true);
  });

  it('grows again and comes to rest', () => {
    const m = mown();
    m.grow();
    m.on = false;
    run(m, 6);
    for (let i = 0; i < M.LEAVES; i++) expect(m.long[i]).toBe(m.full[i]);
    expect(m.calm).toBe(true);
  });

  it('piles up as many litres as came in', () => {
    for (const litres of [5, 20, 40]) {
      let sum = 0;
      const [n, k] = [92, 84];
      for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) sum += M.heapAt(M.BAG.x0 + ((i + 0.5) / n) * (M.BAG.x1 - M.BAG.x0), -M.BAG.z + ((j + 0.5) / k) * 2 * M.BAG.z, litres) - M.BAG.y0 - 0.4;
      expect(Math.abs(((sum / n / k) * (M.BAG.x1 - M.BAG.x0) * 2 * M.BAG.z) / 1000 - litres)).toBeLessThan(0.04 * litres + 0.3);
    }
  });

  it('has a blade that would be as fast as a racing car', () => {
    expect(M.tipSpeed(M.BLADE.real) * 3.6).toBeGreaterThan(200);
    expect(M.tipSpeed(M.BLADE.real)).toBeLessThan(96);
  });
});
