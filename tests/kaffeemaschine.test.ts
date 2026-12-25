import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/kaffeemaschine/model';
import * as M from '../src/things/kaffeemaschine/motion';

const DT = 1 / 60;
function run(set: Partial<M.Wish>, seconds: number, from = M.fresh(), each: (b: M.Brew, at: number) => void = () => {}): M.Brew {
  const w = { ...M.wish(), on: true, ...set };
  let b = from;
  for (let i = 0; i < seconds * 60; i++) {
    b = M.step(b, w, DT);
    if (b.can > 0) w.water = false;
    if (b.swap > 0) w.powder = false;
    each(b, i * DT);
  }
  return b;
}

describe('Kaffeemaschine', () => {
  it('has one unbroken line for the water, from the tank up to the shower', () => {
    for (let i = 1; i < M.LINE.length; i++) expect(Math.hypot(...[0, 1, 2].map((k) => M.LINE[i][k] - M.LINE[i - 1][k]))).toBeLessThan(22);
    expect(M.HOT[0]).toBeGreaterThan(8);
    expect(M.HOT[1] - M.HOT[0]).toBeCloseTo(2 * (M.JUG_X + 1.6) + Math.PI * M.BEND, 1);
    expect(M.pointAt(M.LONG)[1]).toBeGreaterThan(M.FILTER.high);
  });

  it('stands as high in the pipe as in the tank, and does nothing while it is off', () => {
    const b = M.fresh();
    expect(M.pointAt(b.low)[1]).toBeCloseTo(M.levelOf(b.tank), 1);
    const later = run({ on: false }, 20);
    expect(later.tank).toBeCloseTo(b.tank, 0);
    expect(later.jug + later.basket).toBe(0);
    // Without steam it would never reach the filter.
    expect(M.levelOf(M.TANK.most)).toBeLessThan(M.pointAt(M.LONG)[1] - 10);
  });

  it('loses no water on the way', () => {
    const all = M.water(M.fresh());
    run({}, 100, M.fresh(), (b) => expect(M.water(b)).toBeCloseTo(all, 4));
    run({ lost: true }, 40, M.fresh(), (b) => expect(M.water(b)).toBeCloseTo(all, 4));
  });

  it('sends the water up in bursts, and the ball shuts for each of them', () => {
    let bursts = 0;
    let was = false;
    run({}, 40, M.fresh(), (b) => {
      if (b.push && !was) bursts++;
      was = b.push;
      if (b.push && b.speed > 45) expect(b.ball).toBe(1);
    });
    expect(bursts).toBeGreaterThan(15);
    expect(bursts).toBeLessThan(40);
  });

  it('brews the whole tank in one go, and only then the thermostat clicks', () => {
    let empty = 0;
    let clicked = 0;
    const b = run({}, 110, M.fresh(), (x, at) => {
      if (!empty && x.tank < 1) empty = at;
      if (!clicked && x.clicks) clicked = at;
      expect(x.block).toBeLessThan(200); // the fuse never has to melt
    });
    expect(empty).toBeGreaterThan(40);
    expect(empty).toBeLessThan(80);
    expect(clicked).toBeGreaterThan(empty);
    expect(b.jug).toBeGreaterThan(330);
    // The powder keeps twice its weight.
    expect(b.basket).toBeGreaterThan(M.GROUNDS.keeps - 1);
    expect(b.basket).toBeLessThan(M.GROUNDS.keeps + 3);
    // Normal filter coffee: about one and a half percent.
    expect(M.strength(b)).toBeGreaterThan(1.2);
    expect(M.strength(b)).toBeLessThan(1.7);
  });

  it('uses about as much energy as the water needs', () => {
    let joules = 0;
    const b = run({}, 55, M.fresh(), (x) => void (joules += M.heating(x, { ...M.wish(), on: true }) ? M.WATT * M.HURRY * DT : 0));
    const up = b.basket + b.jug;
    expect(joules).toBeGreaterThan(up * 4.19 * 75);
    // The rest warms the pipe and the plate and leaves as steam.
    expect(joules).toBeLessThan(up * 4.19 * 75 * 1.8);
  });

  it('keeps everything in the filter while the jug is away, without running over', () => {
    let most = 0;
    const b = run({ jug: 1 }, 110, M.fresh(), (x) => void (most = Math.max(most, x.basket)));
    expect(b.jug).toBe(0);
    expect(most + M.GROUNDS.solid).toBeLessThan(M.FILTER_ROOM);
    // Pouring in more is not possible then.
    expect(M.room(b)).toBeLessThan(15);
    // Jug back: it runs out.
    expect(run({}, 60, b).jug).toBeGreaterThan(300);
  });

  it('brings no coffee when the ball is missing: the bubbles go back into the tank', () => {
    let burps = 0;
    let was = 0;
    const b = run({ lost: true }, 60, M.fresh(), (x) => {
      if (x.burp > was) burps++;
      was = x.burp;
    });
    expect(b.jug + b.basket).toBe(0);
    expect(burps).toBeGreaterThan(8);
    expect(b.warm).toBeGreaterThan(0.3);
  });

  it('makes thin coffee when the same powder is used twice, and strong coffee again with new powder', () => {
    const first = run({}, 110);
    const emptied = { ...first, jug: 0, strong: 0 };
    const twice = run({ water: true }, 110, emptied);
    expect(twice.jug).toBeGreaterThan(300);
    expect(M.strength(twice)).toBeLessThan(0.2);
    const clean = run({ powder: true }, 4, twice);
    expect(clean.jug).toBe(0);
    expect(M.strength(run({ water: true }, 110, clean))).toBeGreaterThan(1.2);
  });

  it('empties a full jug before new water is poured in', () => {
    const machine = create(new Kit());
    machine.setRunning(true);
    const wait = (s: number): void => {
      // Eight minutes in all: thirty pictures a second are enough.
      for (let i = 0; i < s * 30; i++) machine.step(1 / 30);
    };
    for (let i = 0; i < 4; i++) {
      wait(95);
      machine.input('wasser', 1);
      machine.input('wasser', 0);
    }
    wait(120);
    for (const [x, y] of machine.keepInView!().map(([a, b]) => [a, b])) expect(Number.isFinite(x + y)).toBe(true);
  });

  it('rests again after it has been switched off', () => {
    const machine = create(new Kit());
    machine.setRunning(true);
    for (let i = 0; i < 600; i++) machine.step(DT);
    machine.setRunning(false);
    let moving = true;
    for (let i = 0; i < 60 * 90 && moving; i++) moving = machine.step(DT);
    expect(moving).toBe(false);
  });

  it('rests after every kind of brew, also when the tank is dry', () => {
    for (const [on, wish] of [[20, {}], [70, {}], [75, {}], [110, {}], [110, { jug: 1 }], [40, { lost: true }], [130, { lost: true }]] as [number, Partial<M.Wish>][]) {
      const after = run({ ...wish, on: false }, 60, run(wish, on));
      expect(M.calm(after, { ...M.wish(), ...wish, on: false }), `${on} s with ${JSON.stringify(wish)}`).toBe(true);
    }
  });

  it('carries the drop all the way in the ride, always above the bubble', () => {
    let last = -1;
    for (let r = 0; r <= 1; r += 0.01) {
      const s = M.pipeAt(r);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
      const b = M.rideAt(r);
      if (b.plug) {
        expect(b.plug[0]).toBeLessThan(s);
        expect(b.plug[1]).toBeGreaterThanOrEqual(s);
        expect(b.low).toBeLessThan(b.plug[0]);
      }
    }
  });
});
