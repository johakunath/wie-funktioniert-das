import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/kaugummiautomat/model';
import * as M from '../src/things/kaugummiautomat/motion';

const DT = 1 / 60;
/** Turn the handle by hand to this many turns, at `pace` turns a second, and wait a little. */
function crank(b: M.Balls, from: M.Handle, to: number, pace = 0.8, roof = true): M.Handle {
  let h = from;
  let hand = h.turns + h.deg / 360;
  for (let i = 0; i < 60 * 12 && (hand < to || i < 60 || !b.asleep); i++) {
    hand = Math.min(to, hand + pace * DT);
    const before = M.wheelTurn(h);
    h = M.turn(h, hand, DT);
    if (M.wheelTurn(h) !== before) b.wake();
    b.step(DT, M.wheelTurn(h), roof);
  }
  return h;
}
const paid = (h: M.Handle, coin: M.Coin): M.Handle => ({ ...h, coin, put: 1 });

describe('the wheel with the pockets', () => {
  it('has room for exactly one ball in a pocket', () => {
    expect(M.POCKET).toBeGreaterThan(M.BALL);
    expect(M.POCKET).toBeLessThan(1.5 * M.BALL);
    expect(M.FLOOR - M.PLATE).toBeCloseTo(2 * M.BALL, 6);
  });

  it('moves on by exactly one pocket with every turn of the handle', () => {
    const one = M.wheelTurn({ ...M.handle(), turns: 1 }) - M.wheelTurn(M.handle());
    expect(one).toBeCloseTo((2 * Math.PI) / M.POCKETS, 9);
  });

  it('gives one ball for one coin, twenty times, slowly and quickly', () => {
    const b = new M.Balls();
    let h = M.handle();
    for (let k = 1; k <= 20; k++) {
      const before = b.drops;
      h = crank(b, paid(h, 'good'), k, k % 2 ? 0.8 : 2.2);
      expect(h.turns).toBe(k);
      expect(b.drops - before, `coin ${k}`).toBe(1);
      b.eat();
    }
  }, 30000);

  it('lets several balls through without the roof', () => {
    const b = new M.Balls();
    let h = M.handle();
    for (let k = 1; k <= 3; k++) h = crank(b, paid(h, 'good'), k, 0.7, false);
    expect(b.drops).toBeGreaterThan(6);
  }, 20000);
});

describe('the coin', () => {
  it('fills the gap, so that the dog glides over it', () => {
    for (let d = 0; d < 90; d++) expect(M.sink(d, 'good')).toBeLessThan(M.HOOKED);
  });

  it('keeps the handle from turning when it is missing or too small', () => {
    for (const coin of ['none', 'small'] as const) {
      let h = paid(M.handle(), coin);
      for (let i = 0; i < 120; i++) h = M.turn(h, 1, DT);
      expect(h.deg).toBeCloseTo(M.STOP, 6);
      expect(M.sink(h.deg - 8, coin)).toBeGreaterThan(M.HOOKED);
    }
  });

  it('stops the handle before the wheel has brought a ball to the outlet', () => {
    const b = new M.Balls();
    let h = M.handle();
    for (let i = 0; i < 300; i++) {
      h = M.turn(h, 1, DT);
      b.wake();
      b.step(DT, M.wheelTurn(h), true);
    }
    expect(b.drops).toBe(0);
  });

  it('gives a small coin back and keeps a good one', () => {
    let h = paid(M.handle(), 'small');
    for (let i = 0; i < 60; i++) h = M.turn(h, 0.5, DT);
    for (let i = 0; i < 120; i++) h = M.turn(h, null, DT);
    expect([h.coin, h.box, h.deg]).toEqual(['none', M.handle().box, 0]);
    h = paid(h, 'good');
    for (let i = 0; i < 200; i++) h = M.turn(h, 1, DT);
    expect([h.coin, h.box, h.turns]).toEqual(['none', M.handle().box + 1, 1]);
  });

  it('does not let the handle go back once the dog is over the coin', () => {
    let h = paid(M.handle(), 'good');
    for (let i = 0; i < 60; i++) h = M.turn(h, 0.4, DT);
    const far = h.deg;
    expect(far).toBeGreaterThan(M.RATCHET.from);
    for (let i = 0; i < 120; i++) h = M.turn(h, 0, DT);
    expect(far - h.deg).toBeLessThan(M.CLICK);
    expect(h.deg).toBeGreaterThanOrEqual(M.RATCHET.from);
  });
});

describe('the balls', () => {
  it('lie still, inside the glass and not inside each other', () => {
    const b = new M.Balls();
    for (let i = 0; i < 600 && b.step(DT, 0, true); i++);
    expect(b.asleep).toBe(true);
    for (let i = 0; i < M.COUNT; i++) {
      const [x, y, z] = b.at.subarray(i * 3, i * 3 + 3);
      if (y > M.FLOOR + M.BALL) expect(Math.hypot(x, y - M.GLOBE.y, z)).toBeLessThan(M.GLOBE.r - M.BALL + 0.05);
      for (let j = 0; j < i; j++) expect(Math.hypot(x - b.at[j * 3], y - b.at[j * 3 + 1], z - b.at[j * 3 + 2])).toBeGreaterThan(2 * M.BALL - 0.08);
    }
  });

  it('stay on the board, even when many come out', () => {
    const b = new M.Balls();
    let h = M.handle();
    for (let k = 1; k <= 6; k++) h = crank(b, paid(h, 'good'), k, 0.7, false);
    for (const i of b.out) {
      expect(Math.abs(b.at[i * 3])).toBeLessThan(M.BOARD.x);
      expect(b.at[i * 3 + 1]).toBeGreaterThan(M.BOARD.top + M.BALL - 0.1);
      expect(b.at[i * 3 + 2]).toBeGreaterThan(M.BOARD.front);
      expect(b.at[i * 3 + 2]).toBeLessThan(M.BOARD.back);
    }
  }, 30000);

  it('come back into the glass after they were eaten', () => {
    const b = new M.Balls();
    let h = M.handle();
    for (let k = 1; k <= 3; k++) h = crank(b, paid(h, 'good'), k);
    expect(b.out.length).toBe(3);
    b.eat();
    for (let i = 0; i < 1200 && b.step(DT, M.wheelTurn(h), true); i++);
    expect([...b.zone].every((z) => z === M.IN)).toBe(true);
    expect(b.asleep).toBe(true);
  }, 20000);
});

describe('the model', () => {
  const run = (model: ReturnType<typeof create>, seconds: number): number => {
    let n = 0;
    while (n < seconds * 60 && model.step(DT)) n++;
    return n / 60;
  };

  it('pays for one ball with one coin, and comes to rest', () => {
    const model = create(new Kit());
    run(model, 20);
    model.setRunning(true);
    model.input('muenze', 1);
    run(model, 1);
    for (let i = 1; i <= 90; i++) {
      model.input('griff', i / 90);
      model.step(DT);
    }
    model.input('griff', Number.NaN);
    expect(model.value('griff')).toBeCloseTo(1, 2);
    expect(run(model, 20)).toBeLessThan(15);
  }, 20000);

  it('turns by itself in the experiment and cleans up afterwards', () => {
    const model = create(new Kit());
    model.setExperiment(true);
    expect(run(model, 60)).toBeLessThan(40);
    expect(model.value('griff')).toBeCloseTo(3, 1);
    model.setExperiment(false);
    expect(run(model, 60)).toBeLessThan(40);
  }, 30000);
});
