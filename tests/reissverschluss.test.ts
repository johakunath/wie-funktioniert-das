import { describe, expect, it } from 'vitest';
import type { P2 } from '../src/engine/kit';
import { BASE, BEND, HIGH, LOW, TIP, TOOTH, ZIP, beside, seat, step, tape, toothOutline, type Zip } from '../src/things/reissverschluss/motion';

const inside = ([x, y]: P2, shape: P2[]): boolean => {
  let hit = false;
  shape.forEach(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  });
  return hit;
};
const distance = ([x, y]: P2, shape: P2[]): number =>
  Math.min(
    ...shape.map(([ax, ay], i) => {
      const [bx, by] = shape[(i + 1) % shape.length];
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(x - ax - t * dx, y - ay - t * dy);
    }),
  );
const dense = (shape: P2[]): P2[] =>
  shape.flatMap(([ax, ay], i) => {
    const [bx, by] = shape[(i + 1) % shape.length];
    return Array.from({ length: 8 }, (_, k): P2 => [ax + ((bx - ax) * k) / 8, ay + ((by - ay) * k) / 8]);
  });
/** How deep two teeth would sit in each other anywhere on the zip, mm. */
const clash = (part: number, gap = 0): number => {
  let worst = 0;
  for (let i = 0; i < ZIP.teeth; i++)
    for (const j of [i - 1, i]) {
      if (j < 0) continue;
      const [a, b] = [toothOutline(i, 1, part, gap), toothOutline(j, -1, part, gap)];
      for (const [one, other] of [[a, b], [b, a]]) for (const p of dense(one)) if (inside(p, other)) worst = Math.max(worst, distance(p, other));
    }
  return worst;
};

describe('teeth', () => {
  it('fit together when closed, and neighbours leave no more room than a hair', () => {
    expect(clash(99)).toBe(0);
    for (const [h, w] of TOOTH) if (h > 1.6 && h < 4.6) expect(w).toBeLessThan(ZIP.pitch / 2);
  });
  it('cannot be pulled apart straight, because the heads are wider than the gaps', () => {
    const head = Math.max(...TOOTH.filter(([h]) => h > 3).map(([, w]) => w));
    expect(4 * head).toBeGreaterThan(ZIP.pitch);
    expect(clash(99, 1.2)).toBeGreaterThan(0.2);
    // The play that the jerk at the jacket uses does not hurt anything.
    expect(clash(99, 0.4)).toBeLessThan(0.03);
  });
  it('pass each other in the bend of the slider without touching', () => {
    for (let part = LOW; part <= HIGH; part += 0.5) expect(clash(part)).toBeLessThan(0.01);
  });
  it('sit in turns and are 10 mm wide together', () => {
    expect(seat(3, -1) - seat(3, 1)).toBe(ZIP.pitch / 2);
    expect(2 * (ZIP.edge + BASE)).toBeCloseTo(10);
    expect(TIP).toBeGreaterThan(ZIP.edge);
  });
});

describe('tape', () => {
  it('keeps its length and has no kinks', () => {
    for (const part of [LOW, 30, HIGH])
      for (let u = 0.5; u <= ZIP.length; u += 0.5) {
        const [a, b] = [tape(u - 0.5, part), tape(u, part)];
        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(0.5, 2);
        expect(Math.abs(b.lean - a.lean)).toBeLessThan(0.04);
      }
  });
  it('spreads the heads like a fan in the bend, by its radius', () => {
    const head = (u: number): P2 => beside(u, 0, -4);
    const [a, b] = [head(1), head(1 + ZIP.pitch)];
    expect(Math.hypot(b[0] - a[0], b[1] - a[1]) / ZIP.pitch).toBeCloseTo(1 + 4 / BEND.radius, 1);
  });
});

describe('slider', () => {
  const run = (zip: Zip, target: number, wedge: boolean): Zip => {
    let z = zip;
    for (let i = 0; i < 180; i++) z = step(z, 1 / 60, target, wedge);
    return z;
  };
  it('joins on the way up and parts on the way down', () => {
    const shut = run({ slider: LOW, joined: LOW }, HIGH, true);
    expect(shut).toEqual({ slider: HIGH, joined: HIGH });
    expect(run(shut, LOW, true)).toEqual({ slider: LOW, joined: LOW });
  });
  it('without the wedge goes down and leaves the zip closed, but still closes', () => {
    expect(run({ slider: 36, joined: 36 }, LOW, false)).toEqual({ slider: LOW, joined: 36 });
    expect(run({ slider: LOW, joined: LOW }, 50, false).joined).toBe(50);
  });
  it('stops at both ends', () => {
    expect(run({ slider: 30, joined: 30 }, 500, true).slider).toBe(HIGH);
    expect(run({ slider: 30, joined: 30 }, -500, true).slider).toBe(LOW);
  });
});
