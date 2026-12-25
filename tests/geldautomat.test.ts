import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/geldautomat/model';
import * as M from '../src/things/geldautomat/motion';

const DT = 1 / 60;
const all = (m: M.Machine): number => m.stock[0] + m.stock[1] + m.stock[2];
/** Runs until the condition holds, and gives back every state on the way. */
function until(from: M.Machine, done: (m: M.Machine) => boolean, sticky = false, seconds = 40): M.Machine[] {
  const states = [from];
  while (!done(states[states.length - 1]) && states.length < seconds * 60) states.push(M.advance(states[states.length - 1], DT, sticky));
  expect(done(states[states.length - 1])).toBe(true);
  return states;
}
const last = <T>(list: T[]): T => list[list.length - 1];

describe('the way of the notes', () => {
  it('is one line without a jump, from each box to the pile and to the bin', () => {
    for (const kind of [0, 1, 2] as M.Kind[])
      for (const good of [true, false]) {
        const w = M.way(kind, good);
        let [x, y] = M.placeOn(w, 0);
        expect([x, y]).toEqual([M.FACE, M.FLOORS[kind] + 6]);
        for (let s = 0.1; s <= w.long; s += 0.1) {
          const [a, b] = M.placeOn(w, s);
          expect(Math.hypot(a - x, b - y)).toBeLessThan(0.13);
          [x, y] = [a, b];
        }
        const [ex, ey] = good ? M.TRAY : M.BIN;
        expect(Math.hypot(x - ex, y - ey)).toBeLessThan(0.4);
      }
  });

  it('parts only at the gate, and the note has been measured before', () => {
    for (const kind of [0, 1, 2] as M.Kind[]) {
      const [up, off] = [M.way(kind, true), M.way(kind, false)];
      for (let s = 0; s < up.gate - 0.3; s += 0.5) expect(M.placeOn(up, s)[0]).toBeCloseTo(M.placeOn(off, s)[0], 1);
      // Half of it has passed the feeler before its front reaches the gate.
      expect(up.gate - up.feeler).toBeGreaterThan(M.NOTE.high / 2 + 1);
    }
  });
});

describe('fetching', () => {
  it('brings exactly the notes that were asked for', () => {
    let m = M.machine();
    for (const k of [0, 2, 2, 1] as M.Kind[]) m = M.order(m, k);
    m = last(until(m, (s) => s.phase === 'wait'));
    expect(m.pile).toEqual([0, 2, 2, 1]);
    expect(m.bin).toEqual([]);
    expect(m.stock).toEqual([M.STOCK - 1, M.STOCK - 1, M.STOCK - 2]);
    m = last(until(M.take(m), (s) => s.phase === 'fetch'));
    expect(m.given).toBe(55);
  });

  it('keeps the notes apart from each other all the way', () => {
    let m = M.machine();
    for (const k of [0, 2, 1, 2, 0, 1] as M.Kind[]) m = M.order(m, k);
    for (const s of until(m, (x) => x.phase === 'wait')) {
      const places = s.running.map((n) => n.s - M.way(n.kind, true).gate);
      for (let i = 1; i < places.length; i++) expect(places[i - 1] - places[i]).toBeGreaterThan(M.NOTE.high + 2);
    }
  });

  it('never loses a note, whatever happens', () => {
    let m = M.machine();
    const start = M.count(m);
    for (const [k, sticky] of [[0, false], [1, true], [2, false], [1, true]] as [M.Kind, boolean][]) {
      m = M.order(m, k);
      for (let i = 0; i < 400; i++) {
        m = M.advance(m, DT, sticky);
        expect(M.count(m)).toBeLessThanOrEqual(start);
      }
    }
    m = last(until(m, (s) => s.phase === 'wait'));
    const gone = start - M.count(m);
    m = last(until(m, (s) => s.phase === 'fetch' && s.lost.length > 0, false, 60));
    expect(start - M.count(m)).toBe(gone);
    expect(m.speed === 0 || M.advance(m, 1, false).speed === 0).toBe(true);
  });
});

describe('two that stick together', () => {
  it('lift the feeler twice as high, go into the bin, and a new one is fetched', () => {
    const states = until(M.order(M.machine(), 1), (s) => s.phase === 'wait', true);
    expect(Math.max(...states.map((s) => s.feeler))).toBeCloseTo(2, 5);
    const end = last(states);
    expect(end.bin).toEqual([{ kind: 1, double: true }]);
    expect(end.pile).toEqual([1]);
    expect(all(M.machine()) - all(end)).toBe(3);
    expect(M.count(end)).toBe(M.count(M.machine()));
  });

  it('stick again with every new order', () => {
    let m = M.machine();
    for (let round = 1; round <= 3; round++) {
      m = last(until(M.order(m, 1), (s) => s.phase === 'wait', true));
      expect(m.bin.length).toBe(round);
      m = last(until(M.take(m), (s) => s.phase === 'fetch', true));
    }
    expect(m.given).toBe(30);
  });

  it('find the gate turned before they get there', () => {
    for (const s of until(M.order(M.machine(), 1), (x) => x.phase === 'wait', true))
      for (const n of s.running) {
        const front = n.s + M.NOTE.high / 2 - M.way(n.kind, true).gate;
        if (front > 0.6 && n.s < M.way(n.kind, true).gate + 4) expect(s.gate).toBeCloseTo(n.double ? 1 : 0, 1);
      }
  });
});

describe('the slot', () => {
  it('is open only while money is in it', () => {
    let m = M.order(M.machine(), 0);
    for (let i = 0; i < 1200; i++) {
      m = M.advance(m, DT, false);
      if (m.phase === 'fetch' && m.bundle === 0 && m.running.length) expect(m.shutter).toBe(0);
      if (m.bundle > 0.3 && m.bundle <= 1) expect(m.shutter).toBeGreaterThan(0.8);
    }
  });

  it('takes forgotten money back into its own box', () => {
    const states = until(M.order(M.machine(), 2), (s) => s.lost.length > 0, false, 60);
    const m = last(states);
    // The rollers pull it back in: they turn the other way round.
    for (let i = 1; i < states.length; i++) if (states[i].bundle < states[i - 1].bundle && states[i].phase === 'back') expect(states[i].run).toBeLessThan(states[i - 1].run);
    expect(m.lost).toEqual([2]);
    expect(m.given).toBe(0);
  });
});

describe('the model', () => {
  it('comes to rest, and a tap takes the money', () => {
    const model = create(new Kit());
    expect(model.step(DT)).toBe(false);
    model.input('zwanzig', 1);
    for (let i = 0; i < 600; i++) model.step(DT);
    expect(model.step(DT)).toBe(false);
    expect(model.tap!('geld')).toBe(true);
    expect(model.tap!('geld')).toBe(false);
    expect(model.tap!('weiche')).toBe(false);
  });

  it('is still while money waits, but goes on waiting', () => {
    const model = create(new Kit());
    model.input('fuenf', 1);
    let moving = 0;
    for (let i = 0; i < 60 * 45; i++) if (model.step(DT)) moving++;
    // Out, a pause, and back.
    expect(moving).toBeGreaterThan(200);
    expect(moving).toBeLessThan(60 * 20);
    expect(model.tap!('geld')).toBe(false);
  });
});
