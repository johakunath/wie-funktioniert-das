import { describe, expect, it } from 'vitest';
import * as M from '../src/things/automotor/motion';

const run = (e: M.Engine, seconds: number, gas = 0, spark = true): M.Engine => {
  for (let i = 0; i < seconds * 60; i++) e = M.step(e, 1 / 60, gas, spark, null);
  return e;
};
const started = (): M.Engine => run({ ...M.parked(), on: true, starter: 4 }, 12);

describe('Automotor', () => {
  it('has the size of the real engine', () => {
    expect(M.DISPLACEMENT).toBeCloseTo(1368, 0);
    expect(M.volume(180) / M.volume(0)).toBeCloseTo(M.SQUEEZE, 6);
    expect(M.piston(0) - M.piston(180)).toBeCloseTo(M.STROKE, 9);
  });
  it('keeps the length of the rods', () => {
    for (let a = 0; a < 360; a += 7) {
      const [u, v] = M.pin(a);
      expect(Math.hypot(u, M.piston(a) - v)).toBeCloseTo(M.ROD, 9);
      expect(Math.sin(M.lean(a)) * M.ROD).toBeCloseTo(u, 9);
    }
  });
  it('fires 1, 3, 4, 2, half a turn apart, with pistons 1 and 4 side by side', () => {
    const fired: number[] = [];
    let e: M.Engine = { ...M.parked(), angle: 350, charges: M.OFFSET.map((_, i) => ({ fill: 1, burnt: M.phase(350, i) >= M.SPARK })) };
    let hand = 0;
    for (let i = 0; i < 720 * 2 + 20; i++) {
      hand += 0.5;
      const next = M.step(e, 1 / 60, 0, true, hand);
      next.charges.forEach((c, k) => c.burnt && !e.charges[k].burnt && fired.push(k + 1));
      e = next;
    }
    expect(fired.join('')).toBe('3421');
    for (let a = 0; a < 720; a += 11) {
      expect(M.piston(M.phase(a, 0))).toBeCloseTo(M.piston(M.phase(a, 3)), 9);
      expect(M.piston(M.phase(a, 1))).toBeCloseTo(M.piston(M.phase(a, 2)), 9);
    }
  });
  it('closes the valves for squeezing and pushing, and they never touch the piston', () => {
    for (let a = 0; a < 720; a += 1) {
      const [i, o] = [M.valve('inlet', a), M.valve('outlet', a)];
      if (a > 220 && a < 500) expect(i + o).toBe(0);
      expect(M.ROOF - Math.max(i, o) - (M.piston(a) + M.CROWN)).toBeGreaterThan(0.1);
    }
    expect(M.valve('inlet', 105)).toBeCloseTo(M.VALVES.lift, 9);
    expect(M.valve('outlet', 615)).toBeCloseTo(M.VALVES.lift, 9);
  });
  it('has cams that lift the tappets exactly like that', () => {
    for (const kind of ['inlet', 'outlet'] as const) {
      const outline = M.camOutline(kind, 1440);
      for (let a = 0; a < 720; a += 13) {
        // Lowest point of the turned cam, with cylinder 3 as the example.
        const turn = ((a - M.camPeak(kind, 2) * 2) / 2) * (Math.PI / 180);
        const low = Math.max(...outline.map(([x, y]) => -(y * Math.cos(turn) - x * Math.sin(turn))));
        expect(low - M.CAM.base).toBeCloseTo(M.valve(kind, M.phase(a, 2)), 3);
      }
      // No hollow nose: the outline always turns the same way.
      outline.forEach((p, i) => {
        const [b, c] = [outline[(i + 1) % 1440], outline[(i + 2) % 1440]];
        expect((b[0] - p[0]) * (c[1] - b[1]) - (b[1] - p[1]) * (c[0] - b[0])).toBeGreaterThan(-1e-9);
      });
    }
  });
  it('has a closed belt whose teeth fit both wheels', () => {
    expect(M.BELT_LENGTH / M.BELT.pitch).toBeCloseTo(M.BELT.count, 1);
    for (let s = 0; s < M.BELT_LENGTH; s += 0.5) {
      const [a, b] = [M.belt(s).p, M.belt(s + 0.1).p];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.099);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.1001);
    }
  });
  it('is pushed hard after the spark and hardly without', () => {
    const peak = (burnt: boolean): number => Math.max(...Array.from({ length: 180 }, (_, a) => M.pressure(360 + a, { fill: 1, burnt })));
    expect(peak(true)).toBeGreaterThan(40);
    expect(peak(true)).toBeLessThan(65);
    expect(peak(false)).toBeLessThan(23);
    const work = (burnt: boolean): number => {
      let sum = 0;
      for (let a = 0; a < 720; a++) sum += M.torque(a, { fill: 1, burnt }) * (Math.PI / 180);
      return sum;
    };
    expect(work(true)).toBeGreaterThan(300);
    expect(work(false)).toBeLessThan(5);
  });
  it('starts, idles, and runs faster with gas', () => {
    const idle = started();
    expect(idle.starter).toBe(0);
    expect(idle.rpm).toBeGreaterThan(650);
    expect(idle.rpm).toBeLessThan(1000);
    const half = run(idle, 15, 0.4);
    const full = run(half, 15, 1);
    expect(half.rpm).toBeGreaterThan(idle.rpm + 500);
    expect(full.rpm).toBeGreaterThan(half.rpm + 500);
    expect(run(full, 25, 0).rpm).toBeLessThan(1100);
  });
  it('runs down without a spark and does not start again', () => {
    const off = run(started(), 15, 0, false);
    expect(off.rpm).toBe(0);
    const tried = run({ ...off, starter: 3 }, 2, 0, false);
    expect(tried.angle).toBeGreaterThan(off.angle + 90);
    expect(run(tried, 12, 0, false).rpm).toBe(0);
  });
  it('can be turned by hand, slowly without running away, fast to start it, never backwards', () => {
    let slow = M.parked();
    for (let i = 0; i < 1200; i++) slow = M.step(slow, 1 / 60, 0, true, i * 1.5);
    expect(slow.rpm).toBe(0);
    expect(slow.angle).toBeGreaterThan(1500);
    expect(M.step(slow, 1 / 60, 0, true, slow.handle - 90).angle).toBe(slow.angle);
    let fast = M.parked();
    for (let i = 0; i < 120 && !fast.rpm; i++) fast = M.step(fast, 1 / 60, 0, true, i * 8);
    expect(run(fast, 12).rpm).toBeGreaterThan(650);
  });
  it('starts with the button even if the crank was never let go', () => {
    // The arrow keys turn the crank, but do not send a release.
    let e = M.parked();
    for (let i = 0; i < 60; i++) e = M.step(e, 1 / 60, 0, true, 18);
    expect(e.handle).toBeCloseTo(18, 6);
    e = { ...e, on: true, starter: 5 };
    for (let i = 0; i < 12 * 60; i++) e = M.step(e, 1 / 60, 0, true, 18);
    expect(e.rpm).toBeGreaterThan(650);
  });
});
