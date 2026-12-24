import { InstancedMesh, Matrix4, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/muellauto/model';
import * as M from '../src/things/muellauto/motion';

const run = (s: M.Truck, seconds: number, unpressed = false, watch: (s: M.Truck) => void = () => {}, rate = 60): M.Truck => {
  for (let i = 0; i < seconds * rate; i++) {
    s = M.step(s, 1 / rate, unpressed);
    watch(s);
  }
  return s;
};
/** Empties one container and waits until the lift is down again. */
const bin = (s: M.Truck, unpressed = false): M.Truck => run(M.order(s, 'tonne'), M.TIPS + 0.1, unpressed);
const pressed = (s: M.Truck, unpressed = false): M.Truck => run(M.order(s, 'pressen'), M.STROKES + 0.1, unpressed);
const all = (from: number, to: number, n = 200): number[] => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

describe('press', () => {
  it('moves without a jump and ends where it began', () => {
    expect(M.press(0)).toEqual(M.press(M.STROKES));
    for (const t of all(0, M.STROKES, 1000)) {
      const [a, b] = [M.press(t), M.press(t + M.STROKES / 1000)];
      expect(Math.abs(b.s - a.s)).toBeLessThan(0.01);
      expect(Math.abs(b.turn - a.turn)).toBeLessThan(0.03);
    }
  });
  it('opens the plate at the top, goes down over the rubbish and shuts it at the bottom', () => {
    const { open, down, shut } = M.STROKE;
    expect(M.press(open)).toEqual({ s: M.RAIL.way, turn: M.PLATE.open });
    for (const [t, turn] of [[open + down, M.PLATE.open], [open + down + shut, M.PLATE.shut]]) {
      expect(M.press(t).s).toBeCloseTo(0, 9);
      expect(M.press(t).turn).toBeCloseTo(turn, 9);
    }
    // On the way down the edge stays above the rim, where the rubbish lies.
    for (const t of all(open, open + down)) expect(M.edge(M.press(t).s, M.press(t).turn)[1]).toBeGreaterThan(1.35);
  });
  it('sweeps the floor of the hopper with the same narrow gap everywhere', () => {
    for (const w of all(M.PLATE.open, M.PUSH.to)) {
      const [plate, floor] = [M.lane(M.PLATE.long, w), M.lane(M.PLATE.long + M.GAP, w)];
      expect(Math.hypot(plate[0] - floor[0], plate[1] - floor[1])).toBeCloseTo(M.GAP, 9);
    }
  });
  it('ends its way at the opening of the body', () => {
    const [x, y] = M.edge(M.RAIL.way, M.PLATE.shut);
    expect(x).toBeLessThan(M.BODY.back);
    expect(M.BODY.back - x).toBeLessThan(0.25);
    expect(y).toBeGreaterThan(M.BODY.floor);
  });
  it('only ever pushes the rubbish forward', () => {
    let last = -Infinity;
    for (const t of all(0, M.STROKES)) {
      expect(M.pushed(t)).toBeGreaterThanOrEqual(last);
      last = M.pushed(t);
    }
    expect(M.entered(0)).toBe(0);
    expect(M.entered(M.STROKES)).toBe(1);
  });
  it('has cylinders whose rods are long enough and still fit into their barrels', () => {
    // Barrel and rod as they are drawn.
    for (const [tube, rod, length] of [
      [1.32, 1.22, (t: number): number => M.liftLength(M.press(t).s)],
      [0.59, 0.56, (t: number): number => M.swingLength(M.press(t).turn)],
    ] as const)
      for (const t of all(0, M.STROKES)) {
        expect(length(t)).toBeGreaterThan(tube);
        expect(length(t)).toBeLessThan(tube + rod);
      }
  });
  it('pushes with the whole piston of the long cylinder while it packs', () => {
    expect(M.liftLength(M.RAIL.way)).toBeGreaterThan(M.liftLength(0));
  });
});

describe('dustcart', () => {
  it('loses nothing: what was tipped is in the hopper or in the body', () => {
    let s = M.parked();
    for (let i = 0; i < 9; i++) {
      s = M.order(M.order(s, 'tonne'), i % 3 ? 'tonne' : 'pressen');
      s = run(s, 7, false, (now) => {
        expect(now.body + now.hopper).toBe(M.START + now.tips);
        expect(now.hopper).toBeLessThanOrEqual(M.ROOM);
      });
    }
    expect(s.tips).toBeGreaterThan(5);
  });
  it('makes the rubbish smaller by the factor of the press, not less', () => {
    const [flat, loose] = [M.thick(0), M.thick(1)];
    expect(loose / flat).toBeCloseTo(M.SQUEEZE, 9);
    expect(loose * M.AREA).toBeCloseTo(M.BIN, 9);
  });
  it('presses first when the hopper is full and another container comes', () => {
    let s = bin(bin(M.parked()));
    expect(s.hopper).toBe(2);
    s = M.order(s, 'tonne');
    s = run(s, 0.5);
    expect(s.press).toBeGreaterThan(0);
    expect(s.tip).toBe(0);
    s = run(s, M.STROKES + M.TIPS);
    expect(s).toMatchObject({ body: M.START + 2, hopper: 1, tips: 3, press: 0, tip: 0 });
  });
  it('takes as many containers as fit, and then no more', () => {
    let s: M.Truck = { ...M.parked(), body: M.MOST - 1 };
    s = pressed(bin(s));
    expect(s.body).toBe(M.MOST);
    expect(M.filled(s)).toBeLessThanOrEqual(M.LONG);
    s = bin(bin(s));
    expect(s.hopper).toBe(2);
    // The plate meets something hard and goes back.
    let back = false;
    s = run(M.order(s, 'pressen'), 9, false, (now) => (back ||= now.back));
    expect(back).toBe(true);
    expect(s).toMatchObject({ body: M.MOST, hopper: 2, press: 0, back: false });
    // A further container is not taken, and nothing hangs.
    s = run(M.order(s, 'tonne'), 9);
    expect(M.busy(s)).toBe(false);
  });
  it('is full with the load from the start when nothing is pressed', () => {
    let s = run(M.parked(), 2, true);
    expect(M.filled(s)).toBeGreaterThan(0.93 * M.LONG);
    expect(M.fits({ ...s, hopper: 1 })).toBe(false);
    s = run(M.order(bin(s, true), 'pressen'), 9, true);
    expect(s).toMatchObject({ body: M.START, hopper: 1, press: 0 });
    s = pressed(run(s, 2));
    expect(s.body).toBe(M.START + 1);
  });
  it('presses what is left before it is unloaded, and is empty afterwards', () => {
    let s = M.order(bin(M.parked()), 'leeren');
    s = run(s, 1);
    expect(s.press).toBeGreaterThan(0);
    s = run(s, M.STROKES + M.EMPTIES);
    expect(s).toMatchObject({ body: 0, hopper: 0, empty: 0, dump: false });
    s = pressed(bin(s));
    expect(s.body).toBe(1);
  });
  it('does not depend on how many pictures are drawn', () => {
    const ends = [60, 30, 20].map((rate) => {
      let s = run(M.order(M.parked(), 'tonne'), 7, false, () => {}, rate);
      s = run(M.order(s, 'pressen'), 9, false, () => {}, rate);
      return run(M.order(s, 'leeren'), 3.2, false, () => {}, rate);
    });
    for (const s of ends) {
      expect(s.body).toBe(M.START + 1);
      expect(Math.abs(s.empty - ends[0].empty)).toBeLessThan(0.1);
    }
  });
});

describe('model', () => {
  const setup = (): { model: ReturnType<typeof create>; wait: (seconds: number) => boolean; places: () => number[] } => {
    const model = create(new Kit());
    return {
      model,
      wait: (seconds) => {
        let moves = true;
        for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
        return moves;
      },
      places: () => {
        const found: number[] = [];
        const m = new Matrix4();
        model.root.traverse((o) => {
          if (!(o instanceof InstancedMesh)) return;
          expect(o.count).toBeLessThanOrEqual(o.instanceMatrix.count);
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, m);
            found.push(...m.elements);
          }
        });
        return found;
      },
    };
  };
  const real = (all: number[]): void => expect(all.every(Number.isFinite)).toBe(true);
  it('stands still until somebody presses a button, and again when it is done', () => {
    const { model, wait } = setup();
    expect(wait(0.1)).toBe(false);
    model.input('tonne', 1);
    expect(wait(0.1)).toBe(false);
    model.setRunning(true);
    model.input('tonne', 1);
    expect(wait(1)).toBe(true);
    expect(wait(6)).toBe(false);
    model.input('leeren', 1);
    model.setRunning(false);
    expect(wait(1)).toBe(false);
  });
  it('finishes a stroke that has begun when it is switched off', () => {
    const { model, wait } = setup();
    model.setRunning(true);
    model.input('pressen', 1);
    wait(3);
    model.setRunning(false);
    expect(wait(0.1)).toBe(true);
    expect(wait(M.STROKES)).toBe(false);
  });
  it('gives every piece of rubbish a real place, whatever is going on', () => {
    const { model, wait, places } = setup();
    model.setRunning(true);
    for (const [control, seconds] of [['tonne', 2.6], ['tonne', 6], ['pressen', 4], ['pressen', 3.6], ['leeren', 3], ['leeren', 4], ['tonne', 9]] as const) {
      model.input(control, 1);
      wait(seconds);
      real(places());
    }
    model.setExperiment(true);
    wait(1);
    real(places());
  });
  it('keeps the rubbish of the parked cart inside its walls', () => {
    const { places } = setup();
    const p = places();
    let inside = 0;
    for (let i = 12; i < p.length; i += 16) {
      if (p[i] < M.BODY.back) continue;
      inside++;
      expect(p[i]).toBeLessThan(M.BODY.front);
      expect(p[i + 1]).toBeGreaterThan(M.BODY.floor);
      expect(p[i + 1]).toBeLessThan(M.BODY.roof);
      expect(Math.abs(p[i + 2])).toBeLessThan(M.BODY.half);
    }
    expect(inside).toBe(M.START * 24);
  });
  it('rides forwards and backwards through the same places, and starts afresh afterwards', () => {
    const { model, wait, places } = setup();
    model.setRunning(true);
    model.input('tonne', 1);
    wait(2);
    const seen = all(0, 1, 40).map((t) => {
      model.ride(t);
      real(places());
      return places().slice(0, 64);
    });
    for (let i = 40; i >= 0; i--) {
      model.ride(i / 40);
      expect(places().slice(0, 64)).toEqual(seen[i]);
    }
    model.ride(null);
    expect(wait(0.1)).toBe(false);
  });
  it('draws the same piece all along the ride without a jump', () => {
    const { model } = setup();
    const at = all(0, 1, 2000).map((t) => model.pathAt(t, (model.root as unknown as Mesh).position.clone()));
    for (let i = 1; i < at.length; i++) expect(at[i].distanceTo(at[i - 1])).toBeLessThan(0.06);
  });
});
