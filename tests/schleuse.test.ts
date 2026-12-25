import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { BOAT, CHAMBER, EDGE, GATES, HALF, HIGH, LOW, LEAF, LIFT, MITRE, PLACES, RAPID, STEP, calm, even, fallAt, flowAt, fresh, inTheWay, placeAt, press, push, slideAt, step, under, wayIn, wayOut, wish, type Lock, type Wish } from '../src/things/schleuse/motion';
import { create } from '../src/things/schleuse/model';

/** A lock that somebody works. */
class Play {
  lock: Lock = fresh();
  wish: Wish = wish();
  seen: Lock[] = [];
  run(seconds: number): this {
    for (let i = 0; i < seconds * 60; i++) {
      this.lock = step(this.lock, this.wish, 1 / 60);
      this.seen.push(this.lock);
    }
    return this;
  }
  boat(place: number): this { this.wish = { ...this.wish, boat: PLACES[place] }; return this; }
  lever(v: number): this { this.wish = { ...this.wish, lever: v }; return this; }
  gate(): this { ({ lock: this.lock, wish: this.wish } = press(this.lock, this.wish)); return this; }
  up(): this { return this.boat(1).run(12).gate().run(4).lever(1).run(12).lever(0).run(2).gate().run(4).boat(2).run(12); }
}

describe('Schleuse', () => {
  it('lifts the boat to the upper canal by water alone, and lets it down again', () => {
    const p = new Play().up();
    expect(p.lock.boat).toBeCloseTo(PLACES[2], 3);
    expect(under(p.lock)).toBe(HIGH);
    p.boat(1).run(12);
    expect(p.lock.boat).toBeCloseTo(PLACES[1], 3);
    p.gate().run(4).lever(-1).run(12).lever(0).run(2);
    expect(p.lock.level).toBe(LOW);
    p.gate().run(4).boat(0).run(12);
    expect(p.lock.boat).toBeCloseTo(PLACES[0], 3);
    expect(under(p.lock)).toBe(LOW);
  });
  it('never has both gates open, and never lets the water jump', () => {
    const p = new Play().up().boat(1).run(12).gate().run(4).lever(-1).run(12).lever(0).run(2).gate().run(4);
    let last = fresh();
    for (const l of p.seen) {
      expect(Math.min(...l.gates)).toBe(0);
      if (l.out > 0 || l.in > 0) expect(Math.max(...l.gates)).toBe(0);
      expect(Math.min(l.in, l.out)).toBe(0);
      expect(Math.abs(l.level - last.level)).toBeLessThan(0.02);
      expect(Math.abs(under(l) - under(last))).toBeLessThan(0.02);
      expect(l.level).toBeGreaterThanOrEqual(LOW);
      expect(l.level).toBeLessThanOrEqual(HIGH);
      last = l;
    }
  });
  it('opens a gate only when the water stands equally high on both sides', () => {
    const p = new Play().gate().run(4).lever(1).run(3).lever(0).run(2);
    expect(p.lock.level).toBeGreaterThan(LOW + 0.3);
    expect(p.lock.level).toBeLessThan(HIGH - 0.3);
    p.gate();
    expect(p.lock.jam).toBe(1);
    p.run(4);
    expect(p.lock.gates).toEqual([0, 0]);
    expect(even(p.lock, 0) || even(p.lock, 1)).toBe(false);
  });
  it('fills fast at first and slowly at the end, as the difference gets smaller', () => {
    const p = new Play().gate().run(4).lever(1).run(1.5);
    const first = p.lock.level;
    p.run(1);
    const early = p.lock.level - first;
    p.run(4);
    const later = p.lock.level;
    p.run(1);
    expect(early).toBeGreaterThan(1.5 * (p.lock.level - later));
    // Torricelli: twice the height gives the root of two times the flow.
    expect(flowAt(2, 1) / flowAt(1, 1)).toBeCloseTo(Math.SQRT2, 6);
    expect(flowAt(0, 1)).toBe(0);
    expect(flowAt(-1, 1)).toBe(0);
  });
  it('needs a chamber of water per trip, as the text for adults says', () => {
    expect(CHAMBER * LIFT * 1000).toBeGreaterThan(113_000);
    expect(CHAMBER * LIFT * 1000).toBeLessThan(115_000);
    const p = new Play().gate().run(4).lever(1).run(14);
    expect(p.lock.level).toBe(HIGH);
    // Six times as fast as in reality: a sixth of the volume is counted for the drops one sees.
    expect(p.lock.filled * 6).toBeCloseTo(CHAMBER * LIFT, -1);
  });
  it('presses about 33 tonnes against the full lower gate, and nothing when both sides are equal', () => {
    const full = { ...fresh(), level: HIGH };
    expect(push(full, 0) / 9810).toBeGreaterThan(32);
    expect(push(full, 0) / 9810).toBeLessThan(34);
    expect(push(fresh(), 0)).toBe(0);
    expect(push(full, 1)).toBe(0);
    expect(push(fresh(), 1)).toBeLessThan(push(full, 0) / 4);
  });
  it('has gates that meet in the middle and point uphill', () => {
    expect(LEAF * Math.cos(MITRE)).toBeCloseTo(HALF, 6);
    expect(LEAF * Math.sin(MITRE)).toBeGreaterThan(0.5);
  });
  it('keeps the boat out of closed gates and does not close a gate on it', () => {
    const p = new Play().boat(2).run(20);
    expect(p.lock.boat).toBeCloseTo(PLACES[1], 3);
    for (const l of p.seen) if (l.gates[1] < 1) expect(l.boat + BOAT.long / 2).toBeLessThan(GATES[1]);
    const q = new Play().boat(1).run(2.5);
    expect(inTheWay(q.lock, 0)).toBe(true);
    q.gate().run(0.5);
    expect(q.lock.gates[0]).toBe(1);
    // The lever does not close it on the boat either.
    q.lever(1).run(0.5);
    expect(q.lock.gates[0]).toBe(1);
    expect(q.lock.level).toBe(LOW);
  });
  it('shuts the gates before water may run', () => {
    const p = new Play().lever(1).run(2);
    expect(p.lock.gates[0]).toBeGreaterThan(0);
    expect(p.lock.in).toBe(0);
    expect(p.lock.level).toBe(LOW);
  });
  it('translates the slider into places and back', () => {
    for (const v of [0, 0.25, 0.5, 0.8, 1]) expect(slideAt(placeAt(v))).toBeCloseTo(v, 6);
  });
  it('lets the water shoot down the step when the gates are missing, and the boat stays below', () => {
    const p = new Play();
    p.wish = { ...p.wish, gone: true, gates: [false, false], boat: PLACES[2] };
    p.run(10);
    expect(p.lock.level).toBeCloseTo(RAPID, 2);
    expect(p.lock.boat + BOAT.long / 2).toBeLessThan(GATES[0]);
    // The jet leaves the edge level and falls like a stone.
    expect(fallAt(0)).toEqual([EDGE, STEP]);
    expect(STEP - fallAt(0.4)[1]).toBeCloseTo(0.5 * 9.81 * 0.16, 6);
    p.wish = { ...p.wish, gone: false, boat: PLACES[0] };
    p.run(12);
    expect(p.lock.gone).toBe(0);
    expect(p.lock.level).toBe(LOW);
    expect(calm(p.lock, p.wish)).toBe(true);
  });
  it('does not drop the boat when the gates vanish while it leaves the chamber', () => {
    const p = new Play().boat(1).run(12).gate().run(4).lever(1).run(12).lever(0).run(2).gate().run(4).boat(2);
    for (let i = 0; i < 40; i++) {
      p.run(0.2);
      const q = new Play();
      [q.lock, q.wish] = [p.lock, { ...p.wish, gone: true, gates: [false, false] }];
      q.run(12);
      const nose = (l: Lock): number => l.boat + BOAT.long / 2;
      for (const l of q.seen) if (l.boat <= GATES[1] - 0.5 && nose(l) > EDGE) expect(l.level).toBeGreaterThan(STEP + BOAT.draught - 0.05);
    }
  });
  it('brings the gates back only where no boat lies, whenever the experiment ends', () => {
    const p = new Play().boat(1).run(12).gate().run(4).lever(1).run(12).lever(0).run(2).gate().run(4).boat(2);
    for (let i = 0; i < 20; i++) {
      p.run(0.35);
      for (const after of [0.3, 1.5, 3, 6]) {
        const q = new Play();
        [q.lock, q.wish] = [p.lock, { ...p.wish, gone: true, gates: [false, false] }];
        q.run(after);
        q.wish = { ...q.wish, gone: false };
        q.seen = [];
        q.run(20);
        expect(q.lock.gone).toBe(0);
        for (const l of q.seen) if (l.gone < 1 && l.gates[0] + l.gates[1] === 0 && l.level === LOW) for (const g of [0, 1] as const) expect(inTheWay(l, g)).toBe(false);
      }
    }
  });
  it('recovers from the experiment wherever a boat was left lying', () => {
    const full = new Play().boat(1).run(12).gate().run(4).lever(1).run(12).lever(0).run(2).gate().run(4);
    for (const [start, from, to] of [[new Play(), PLACES[0], PLACES[1]], [full, PLACES[1], PLACES[2]]] as const)
      for (let i = 0; i <= 12; i++) for (const after of [0.1, 0.3, 0.9, 1.3, 4]) {
        const q = new Play();
        [q.lock, q.wish] = [start.lock, { ...start.wish, boat: from + (i / 12) * (to - from) }];
        q.run(9);
        expect(q.lock.speed).toBe(0);
        q.wish = { ...q.wish, gone: true, gates: [false, false] };
        q.run(after);
        q.wish = { ...q.wish, gone: false };
        q.run(22);
        expect(q.lock.gone).toBe(0);
        expect(calm(q.lock, q.wish)).toBe(true);
        // The controls work again.
        q.gate().run(4);
        expect(q.lock.gates[0]).toBe(1);
        // And the water never jumps.
        q.seen.forEach((l, k) => k && expect(Math.abs(l.level - q.seen[k - 1].level)).toBeLessThan(0.09));
      }
  });
  it('leads the drop through the tunnel under the gates, both ways downhill in the end', () => {
    for (let port = 0; port < 4; port++) {
      const [a, b] = [wayIn(port), wayOut(port)];
      expect(Math.min(...a.map((p) => p[1]))).toBeLessThan(0);
      expect(a[0][0]).toBeGreaterThan(GATES[1]);
      expect(b[b.length - 1][0]).toBeLessThan(GATES[0]);
    }
  });
});

describe('Schleuse, model', () => {
  const model = create(new Kit());
  it('runs from "Anmachen" and rests again', () => {
    model.setRunning(true);
    for (let i = 0; i < 60 * 12; i++) model.step(1 / 60);
    expect(model.value('schiff')).toBeCloseTo(0.5, 6);
    expect(model.step(1 / 60)).toBe(false);
  });
  it('keeps the experiment when it is switched off and on', () => {
    model.setExperiment(true);
    model.setRunning(false);
    model.setRunning(true);
    for (let i = 0; i < 300; i++) model.step(1 / 60);
    expect(model.step(1 / 60)).toBe(true);
    model.setExperiment(false);
    let n = 0;
    while (model.step(1 / 60) && n < 3000) n++;
    expect(n).toBeLessThan(1800);
  });
  it('rides along a path without gaps', () => {
    const [a, b] = [new Vector3(), new Vector3()];
    model.pathAt(0, a);
    for (let i = 1; i <= 400; i++) {
      model.pathAt(i / 400, b);
      expect(a.distanceTo(b)).toBeLessThan(0.12);
      a.copy(b);
    }
  });
});
