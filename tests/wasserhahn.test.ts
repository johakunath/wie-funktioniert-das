import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/wasserhahn/model';
import * as M from '../src/things/wasserhahn/motion';

const run = (t: M.Tap, seconds: number, each?: () => void): void => {
  for (let i = 0; i < seconds * 60; i++) {
    t.step(1 / 60);
    each?.();
  }
};

describe('wasserhahn', () => {
  it('is tight when the lever is down, wherever it points', () => {
    for (let swing = -1; swing <= 1; swing += 0.1) expect(M.openings(0, swing)).toEqual({ cold: 0, warm: 0 });
  });

  it('never lets water past the upper disc', () => {
    // Every opening stays covered by the upper disc, and the way out always stays under the hollow.
    for (const lift of [0, 0.5, 1])
      for (let swing = -1; swing <= 1; swing += 0.25) {
        const [x, z] = [Math.cos(swing * M.SWING) * lift * M.SHIFT, Math.sin(swing * M.SWING) * lift * M.SHIFT];
        for (let a = M.PORT.from; a <= M.PORT.to; a += 0.05) for (const side of [-1, 1]) expect(Math.hypot(Math.cos(a) * M.PORT.outer - x, side * Math.sin(a) * M.PORT.outer - z)).toBeLessThan(M.DISC.moving);
        for (let a = 0; a < 6.3; a += 0.2) expect(M.inHollow(Math.cos(a) * M.OUTLET, Math.sin(a) * M.OUTLET, lift * M.SHIFT, swing * M.SWING)).toBe(true);
      }
  });

  it('gives more water the higher the lever, and only cold or only warm at the ends', () => {
    let last = -1;
    for (const lift of [0.1, 0.2, 0.3, 0.5, 0.75, 1]) {
      const { all } = M.flowAt(lift, 0);
      expect(all).toBeGreaterThanOrEqual(last);
      last = all;
    }
    // 5 to 12 litres a minute is what washbasin taps give.
    expect((last * 60) / 1000).toBeGreaterThan(5);
    expect((last * 60) / 1000).toBeLessThan(12);
    const [cold, warm] = [M.flowAt(1, -1), M.flowAt(1, 1)];
    expect([cold.warm, warm.cold]).toEqual([0, 0]);
    expect([cold.degrees, warm.degrees]).toEqual([M.COLD, M.WARM]);
  });

  it('mixes: the warmth of both, by how much comes from each side', () => {
    expect(M.flowAt(0.8, 0).degrees).toBeCloseTo((M.COLD + M.WARM) / 2, 1);
    let last = 0;
    for (let swing = -1; swing <= 1; swing += 0.1) {
      const f = M.flowAt(0.8, swing);
      expect(f.degrees).toBeGreaterThanOrEqual(last - 1e-6);
      expect(f.cold * M.COLD + f.warm * M.WARM).toBeCloseTo(f.all * f.degrees, 3);
      last = f.degrees;
    }
  });

  it('lets the stream get thinner as it falls, with the same water everywhere', () => {
    expect(M.streamRadius(100, 0)).toBeCloseTo(M.NOZZLE, 1);
    expect(M.streamRadius(100, 10)).toBeLessThan(0.75 * M.streamRadius(100, 0));
  });

  it('fills the glass by the water that comes out, then runs over', () => {
    const t = new M.Tap();
    t.switch(true);
    let out = 0;
    run(t, 1, () => (out += t.flow.all / 60));
    expect(t.ml).toBeGreaterThan(0.6 * out);
    expect(t.ml).toBeLessThanOrEqual(out + 1e-6);
    run(t, 4);
    expect(t.ml).toBeCloseTo(M.FULL, 3);
    expect(t.spill).toBeCloseTo(t.flow.all, 0);
    t.switch(false);
    run(t, 4);
    expect([t.calm, t.flow.all]).toEqual([true, 0]);
  });

  it('gets warm when the lever swings over', () => {
    const t = new M.Tap();
    t.wishSwing = 1;
    t.switch(true);
    run(t, 6);
    expect(t.degrees).toBeGreaterThan(45);
    t.wishSwing = -1;
    run(t, 6);
    expect(t.degrees).toBeLessThan(20);
  });

  it('drips once a second with sand between the discs, also when it is shut', () => {
    const t = new M.Tap();
    t.trouble(true);
    t.switch(true);
    run(t, 10);
    expect(t.flow.all).toBe(0);
    expect(t.drops).toBeGreaterThan(7);
    expect(t.drops).toBeLessThan(11);
    // A day has 86400 seconds: that makes more than four litres.
    expect((86400 * M.LEAK) / 1000).toBeCloseTo(4.3, 1);
    t.trouble(false);
    t.switch(false);
    run(t, 4);
    const before = t.drops;
    run(t, 4);
    expect([t.drops, t.calm]).toEqual([before, true]);
  });
});

describe('wasserhahn, what is drawn', () => {
  it('leaves no drop hanging in the air when it comes to rest', () => {
    // Stop at different moments, so that at least once a drop is on its way.
    for (let wait = 60; wait < 130; wait += 7) {
      const model = create(new Kit());
      const seen = (): string => {
        const all: string[] = [];
        model.root.traverse((o) => all.push([o.visible, ...o.position.toArray(), ...o.scale.toArray()].map((v) => (typeof v === 'number' ? v.toFixed(4) : v)).join(' ')));
        return all.join('\n');
      };
      model.setRunning(true);
      model.setExperiment(true);
      for (let i = 0; i < 300 + wait; i++) model.step(1 / 60);
      model.setRunning(false);
      model.setExperiment(false);
      for (let i = 0; i < 1200 && model.step(1 / 60); i++);
      expect(model.step(1 / 60)).toBe(false);
      const atRest = seen();
      model.setPhases({ cut: 0, glass: 0, apart: 0 });
      expect(seen()).toBe(atRest);
    }
  });
});
