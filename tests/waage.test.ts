import { describe, expect, it } from 'vitest';
import * as M from '../src/things/waage/motion';

const run = (s: M.Scale, seconds: number, dt = 1 / 60): void => {
  for (let i = 0; i < Math.round(seconds / dt); i++) s.step(dt);
};

describe('Waage: levers and a spring', () => {
  it('makes a twelfth out of every weight, in all four corners', () => {
    expect(M.ratio.back).toBeCloseTo(1 / 12, 9);
    expect(M.ratio.front).toBeCloseTo(1 / 12, 9);
  });
  it('shows the same wherever one stands', () => {
    for (const x of [-9, -3, 0, 5, 9]) for (const z of [-9, 0, 8]) expect(M.onPlate(40, x, z)).toBeCloseTo((40 * 9.81) / 12, 6);
    expect(M.shares(6, 5).reduce((a, b) => a + b)).toBeCloseTo(1, 9);
    expect(Math.min(...M.shares(9, 8))).toBeGreaterThanOrEqual(0);
  });
  it('shows ten kilograms more for every disc', () => {
    const s = new M.Scale();
    for (let i = 1; i <= M.MOST; i++) {
      s.add();
      run(s, 6);
      expect(s.calm).toBe(true);
      expect(s.discs).toBe(i);
      expect(M.reading(s.sink)).toBeCloseTo(10 * i, 6);
    }
    s.add();
    run(s, 1);
    expect(s.discs).toBe(M.MOST);
    s.take();
    run(s, 6);
    expect(M.reading(s.sink)).toBeCloseTo(70, 6);
  });
  it('turns the pointer once for a full dial, and the arms of the angle lever stay as long as they are', () => {
    expect(M.pointerAt(M.SINK.full)).toBeCloseTo(2 * Math.PI, 9);
    for (const s of [0, 0.7, 1.9]) expect(M.rackAt(s) / s || 4 / 3).toBeCloseTo(4 / 3, 9);
  });
  it('swings a little before it stands still', () => {
    const s = new M.Scale();
    s.add();
    let most = 0;
    for (let i = 0; i < 180; i++) {
      s.step(1 / 60);
      most = Math.max(most, s.sink);
    }
    expect(most).toBeGreaterThan(s.goal * 1.1);
    expect(most).toBeLessThan(M.SINK.stop);
  });
  it('knows nothing without the spring: it falls right down, with one disc or with five', () => {
    const ends = [1, 5].map((n) => {
      const s = new M.Scale();
      s.discs = n;
      s.loose = true;
      run(s, 5);
      expect(s.calm).toBe(true);
      return s.sink;
    });
    expect(ends).toEqual([M.SINK.stop, M.SINK.stop]);
  });
  it('runs the same at 20 pictures a second', () => {
    const ends = [1 / 60, 1 / 20].map((dt) => {
      const s = new M.Scale();
      s.add();
      run(s, 0.8, dt);
      return s.sink;
    });
    expect(ends[0]).toBeCloseTo(ends[1], 1);
  });
});
