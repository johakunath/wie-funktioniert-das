import { describe, expect, it } from 'vitest';
import * as M from '../src/things/waschmaschine/motion';

const run = (s: M.Washer, seconds: number, slide: number, holes = true, each?: (s: M.Washer) => void): M.Washer => {
  for (let i = 0; i < seconds * 60; i++) {
    s = M.step(s, 1 / 60, slide, holes);
    each?.(s);
  }
  return s;
};
const filled = (holes = true): M.Washer => run({ ...M.parked(), tap: M.FILL.litres }, 20, 0, holes);
const all = (s: M.Washer): number => s.tap + s.tub + s.wet + s.drum + s.gone;

describe('Waschmaschine', () => {
  it('presses the laundry with about 500 times its weight at full speed', () => {
    expect(M.press(1400)).toBeGreaterThan(500);
    expect(M.press(1400)).toBeLessThan(550);
    expect(M.sticks(M.DRUM.r)).toBeCloseTo(61, 0);
  });
  it('loses no water', () => {
    let s = run({ ...M.parked(), tap: M.FILL.litres }, 12, 0.45, true, (x) => expect(all(x)).toBeCloseTo(M.FILL.litres, 6));
    s = run(s, 25, 1, true, (x) => expect(all(x)).toBeCloseTo(M.FILL.litres, 6));
    run(s, 5, 0, false, (x) => expect(all(x)).toBeCloseTo(M.FILL.litres, 6));
  });
  it('knows how high the water stands', () => {
    for (const l of [1, 5, 12, 30]) expect(M.litres(M.level(l, M.TUB.r, M.TUB.deep), M.TUB.r, M.TUB.deep)).toBeCloseTo(l, 4);
    expect(M.litres(2 * M.TUB.r, M.TUB.r, M.TUB.deep)).toBeCloseTo(Math.PI * M.TUB.r ** 2 * M.TUB.deep * 1000, 6);
    // The water reaches into the drum, but not to the edge of the door.
    const h = M.level(M.FILL.litres - M.LAUNDRY.dry * M.LAUNDRY.soak, M.TUB.r, M.TUB.deep);
    expect(h).toBeGreaterThan(M.TUB.r - M.DRUM.r + 0.04);
    expect(h).toBeLessThan(M.TUB.r - 0.15);
  });
  it('lets the laundry tumble when it washes: up with the drum, and down in a bow', () => {
    let falls = 0;
    let highest = -1;
    let flying: boolean[] = [];
    run(filled(), 12, 0.45, true, (s) => {
      s.pieces.forEach((p, i) => {
        expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(M.PLACE[i].r + 1e-6);
        if (!p.held && flying[i] === false) falls++;
        highest = Math.max(highest, p.y);
      });
      flying = s.pieces.map((p) => !p.held);
    });
    expect(falls).toBeGreaterThan(30);
    expect(highest).toBeGreaterThan(0.05);
  });
  it('lets nothing fall any more when it spins', () => {
    const fast = run(filled(), 20, 1);
    expect(fast.rpm).toBeCloseTo(M.SPIN.most, 3);
    run(fast, 3, 1, true, (s) => s.pieces.forEach((p) => expect(p.held).toBe(true)));
  });
  it('pumps before it spins', () => {
    run(filled(), 25, 1, true, (s) => {
      if (s.tub > M.LOW + 0.1 && s.out < 0.5) expect(s.rpm).toBeLessThan(M.SPIN.wash + 30);
    });
  });
  it('gets the laundry drier the faster it spins', () => {
    const left = (slide: number): number => run(filled(), 45, slide).wet / M.LAUNDRY.dry;
    const [slow, middle, fast] = [left(0.7), left(0.9), left(1)];
    expect(slow).toBeGreaterThan(middle);
    expect(middle).toBeGreaterThan(fast);
    expect(fast).toBeGreaterThan(0.45);
    expect(fast).toBeLessThan(0.55);
    expect(M.rest(1000)).toBeCloseTo(0.6, 1);
  });
  it('without holes the water stays in the drum, and the laundry stays wet', () => {
    const s = run(filled(false), 25, 1, false, (x) => expect(x.pumping).toBe(false));
    expect(s.gone + s.tub).toBe(0);
    expect(s.drum).toBeGreaterThan(5);
    // Still soaked at full speed, while the drum with holes has spun its laundry half dry.
    expect(s.wet / M.LAUNDRY.dry).toBeGreaterThan(1.95);
    expect(run(filled(), 25, 1).wet / M.LAUNDRY.dry).toBeLessThan(0.55);
    expect(M.ring(s.drum)).toBeGreaterThan(0.01);
    const after = run(s, 20, 0, false);
    expect(after.wet / M.LAUNDRY.dry).toBeGreaterThan(1.9);
    // With holes again it drains as usual.
    expect(run(after, 40, 1).wet / M.LAUNDRY.dry).toBeLessThan(0.55);
  });
  it('comes to rest', () => {
    const s = run(run(filled(), 9, 0.4), 30, 0);
    expect(M.step(s, 1 / 60, 0, true)).toMatchObject({ rpm: 0, angle: s.angle, tub: s.tub, wet: s.wet, pieces: s.pieces });
  });
});
