import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/naehmaschine/model';
import * as M from '../src/things/naehmaschine/motion';
import texts from '../src/things/naehmaschine/texts.json';

const RAD = Math.PI / 180;
const round = (deg: number): number => ((deg % 360) + 360) % 360;
const wish = (more: Partial<M.Wish> = {}): M.Wish => ({ rate: 0, hand: null, stitch: M.STITCH, bare: false, ...more });
const start = (): M.Sewing => M.sewn(3 + 60 / 360);
function go(from: M.Sewing, w: M.Wish, seconds: number, dt = 1 / 60): M.Sewing {
  let s = from;
  for (let t = 0; t < seconds; t += dt) s = M.run(s, w, dt);
  return s;
}

describe('Nähmaschine: needle and hook', () => {
  it('has a rod that never changes its length, and a needle that goes twice the crank', () => {
    for (let d = 0; d < 360; d += 3) {
      const [x, y] = M.knuckle(d);
      expect(Math.hypot(x, y - M.pin(d))).toBeCloseTo(M.ROD, 9);
    }
    expect(M.eye(0) - M.eye(180)).toBeCloseTo(2 * M.CRANK, 9);
    // At the top the point is above the cloth, at the bottom the eye is well below the plate.
    expect(M.eye(0) - M.POINT).toBeGreaterThan(M.TOP + 1);
    expect(M.eye(180)).toBeLessThan(M.UNDER - 1);
  });
  it('lets the beak come by just when the needle has risen a little, close above its eye', () => {
    expect(M.eye(M.CATCH) - M.LOWEST).toBeCloseTo(M.RISE, 6);
    expect(round(M.hook(M.CATCH))).toBeCloseTo(0, 6);
    const above = M.HOOK[1] + M.TIP - M.eye(M.CATCH);
    expect(above).toBeGreaterThan(0.1);
    expect(above).toBeLessThan(0.5);
  });
  it('turns the hook twice for a stitch, the other way round, with the teeth in the gaps', () => {
    expect((M.hookTurn(361) - M.hookTurn(360)) / (M.turnOf(361) - M.turnOf(360))).toBeCloseTo(-2, 6);
    expect(M.RADII[0] / M.RADII[1]).toBeCloseTo(2, 9);
    for (let d = 0; d < 800; d += 7) {
      const big = M.GEARS.big * (M.LINE - M.turnOf(d));
      const small = M.GEARS.small * (M.LINE + Math.PI - M.pinionTurn(d));
      // Seen along the line between both, one has a tooth where the other has a gap.
      expect(Math.cos(big + small)).toBeCloseTo(-1, 6);
      expect(M.pinionTurn(d) - M.pinionTurn(0)).toBeCloseTo(M.hookTurn(d) - M.hookTurn(0), 6);
    }
  });
  it('moves the cloth only while the needle is out of it', () => {
    for (let d = M.START; d < M.START + 360; d += 1) {
      if (M.fed(d) > 0.001 && M.fed(d) < 0.999) expect(M.eye(d) - M.POINT).toBeGreaterThan(M.PLATE);
      // The teeth go back below the plate.
      const [a, b] = [M.teeth(d), M.teeth(d + 1)];
      if (b.way < a.way - 1e-6) expect(a.up).toBeLessThan(0);
      if (M.fed(d + 1) - M.fed(d) > 0.004) expect(a.up).toBeGreaterThan(0);
    }
  });
});

describe('Nähmaschine: thread', () => {
  it('leads the loop all the way round the bobbin case', () => {
    let swept = 0;
    let before = Math.atan2(M.loop(M.CATCH, 0)[0] - M.HOOK[0], M.loop(M.CATCH, 0)[1] - M.HOOK[1]);
    for (let d = M.CATCH; d < M.CATCH + 150; d += 1) {
      const [x, y] = M.loop(d, 0);
      const a = Math.atan2(x - M.HOOK[0], y - M.HOOK[1]);
      swept += Math.atan2(Math.sin(a - before), Math.cos(a - before));
      before = a;
      expect(Math.hypot(x - M.HOOK[0], y - M.HOOK[1])).toBeGreaterThan(M.CASE);
    }
    expect(swept / RAD).toBeGreaterThan(300);
  });
  it('passes in front of the case and behind it, never through it', () => {
    for (let d = M.CATCH; d < M.TIGHT; d += 2)
      for (const [x, y, z] of M.under(d, M.STITCH).points)
        if (Math.hypot(x - M.HOOK[0], y - M.HOOK[1]) < M.CASE - 0.1) expect(Math.abs(z)).toBeGreaterThan(M.DEEP);
  });
  it('has a lever that gives and takes just the thread that needle and hook need', () => {
    const [tension, edge] = [M.TENSION, M.EDGE];
    const total = (d: number): number => {
      const [x, y] = M.lever(M.tilt(d));
      const over = Math.hypot(x - tension[0], y - tension[1]) + Math.hypot(x - edge[0], y - edge[1]);
      return over + M.long([edge, M.guide(d), [0, M.eye(d), -0.1]]) + M.long(M.under(d, M.STITCH).points);
    };
    const all = Array.from({ length: M.TIGHT - M.START }, (_, i) => total(M.START + i));
    // Until the stitch is tight the same thread is in the machine: at most one part in thirty more or less.
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(Math.max(...all) / 30);
    // Then the lever goes on and fetches from the reel what the stitch has used up.
    expect(total(M.START + 358) - total(M.TIGHT - 10)).toBeGreaterThan(0.8 * M.used(M.STITCH));
  });
  it('keeps the lever high while the needle goes in and low while the loop is widest', () => {
    const lowest = Array.from({ length: 360 }, (_, d) => d).reduce((a, d) => (M.tilt(d) < M.tilt(a) ? d : a), 0);
    expect(lowest).toBeGreaterThan(M.CATCH + 60);
    expect(lowest).toBeLessThan(M.SLIP + 20);
    expect(M.tilt(80)).toBeGreaterThan(M.tilt(lowest) + 1);
  });
  it('has a groove in which the roller always sits', () => {
    const path = M.camPath(360);
    for (let d = 0; d < 360; d += 5) {
      const [x, y] = M.roller(d);
      expect(Math.hypot(x - M.PIVOT[0], y - M.PIVOT[1])).toBeCloseTo(M.ROLLER.arm, 6);
      // The point of the groove, turned with the shaft, is where the roller is.
      const [px, py] = path[d];
      const a = M.turnOf(d);
      expect(M.SHAFT[0] + px * Math.cos(a) - py * Math.sin(a)).toBeCloseTo(x, 6);
      expect(M.SHAFT[1] + px * Math.sin(a) + py * Math.cos(a)).toBeCloseTo(y, 6);
    }
    expect(Math.min(...path.map(([x, y]) => Math.hypot(x, y)))).toBeGreaterThan(M.ROLLER.r + 0.6);
  });
});

describe('Nähmaschine: sewing', () => {
  it('makes one stitch for each turn, as long as the knob says', () => {
    const s = go(start(), wish({ rate: 2, stitch: 0.5 }), 6);
    const gaps = s.holes.slice(1).map((h, i) => s.holes[i].at - h.at);
    expect(gaps[1]).toBeCloseTo(0.5, 3);
    expect(gaps[4]).toBeCloseTo(0.5, 3);
    expect(gaps[gaps.length - 1]).toBeCloseTo(M.STITCH, 3);
  });
  it('gives the same seam with big and small steps', () => {
    const [a, b] = [M.sew(start(), 7.3, wish()), Array.from({ length: 730 }).reduce<M.Sewing>((s) => M.sew(s, 0.01, wish()), start())];
    expect(a.cloth).toBeCloseTo(b.cloth, 6);
    expect(a.holes[3].at).toBeCloseTo(b.holes[3].at, 6);
    expect(M.sewn(a.turn).cloth).toBeCloseTo(a.cloth, 4);
  });
  it('switched off, goes on until the needle is out of the cloth, then stands still', () => {
    for (const seconds of [3, 3.1, 3.2, 3.3, 3.4, 3.5]) {
      const s = go(go(start(), wish({ rate: 3 }), seconds), wish(), 4);
      expect(M.calm(s, wish())).toBe(true);
      expect(M.eye((s.turn % 1) * 360) - M.POINT).toBeGreaterThan(M.TOP);
    }
  });
  it('follows the hand on the wheel, but only forwards', () => {
    const s = start();
    expect(go(s, wish({ hand: s.turn + 0.4 }), 1).turn).toBeCloseTo(s.turn + 0.4, 6);
    expect(go(s, wish({ hand: s.turn - 0.4 }), 1).turn).toBe(s.turn);
  });
  it('holds the layers together, and lets them come apart without the lower thread', () => {
    const good = go(start(), wish({ rate: 2 }), 5);
    for (let x = 0; x < 14; x += 0.5) expect(M.gape(x, good)).toBe(0);
    const bad = go(good, wish({ rate: 2, bare: true }), 6);
    expect(Math.max(...Array.from({ length: 28 }, (_, i) => M.gape(i / 2, bad)))).toBeGreaterThan(1);
    // Under the foot they still lie flat.
    expect(M.gape(1.5, bad)).toBe(0);
    const again = go(bad, wish({ rate: 2 }), 16);
    expect(again.holes.some((h) => h.bare)).toBe(false);
  });
});

describe('Nähmaschine: model', () => {
  const model = create(new Kit());
  const settle = (seconds: number): boolean => {
    let moved = true;
    for (let i = 0; i < seconds * 60 && moved; i++) moved = model.step(1 / 60);
    return moved;
  };
  it('sews by itself without a lower thread during the experiment, and repairs the seam afterwards', () => {
    const before = model.value('rad');
    model.setExperiment(true);
    expect(settle(40)).toBe(false);
    expect(model.value('rad')).toBeGreaterThan(before + 12);
    model.setExperiment(false);
    expect(settle(50)).toBe(false);
  });
  it('rides along a path without gaps, the same way back', () => {
    const [a, b] = [new Vector3(), new Vector3()];
    const there: Vector3[] = [];
    for (let i = 0; i <= 600; i++) {
      model.ride(i / 600);
      model.pathAt(i / 600, b);
      if (i) expect(a.distanceTo(b)).toBeLessThan(0.12);
      there.push(b.clone());
      a.copy(b);
    }
    for (let i = 600; i >= 0; i -= 50) {
      model.ride(i / 600);
      expect(model.pathAt(i / 600, b).distanceTo(there[i])).toBeLessThan(1e-9);
    }
    model.ride(null);
    expect(texts.stations[0].at).toBe(0);
  });
});
