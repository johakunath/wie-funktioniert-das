import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { rim } from '../src/engine/teeth';
import { create } from '../src/things/strassenbahn/model';
import * as M from '../src/things/strassenbahn/motion';

const DT = 1 / 60;
/** A tram with its pantograph on the wire, standing. */
const ready = (change: Partial<M.Tram> = {}): M.Tram => {
  const t = Object.assign(new M.Tram(), { parked: false, up: true });
  run(t, 4);
  return Object.assign(t, change);
};
function run(t: M.Tram, seconds: number, look: (t: M.Tram) => void = () => {}): M.Tram {
  for (let i = 0; i < seconds / DT; i++) {
    t.step(DT);
    look(t);
  }
  return t;
}

describe('Straßenbahn', () => {
  it('has a pantograph whose arms and thin rod keep their length, and whose head goes nearly straight up', () => {
    for (let high = M.DOWN; high < 1.35; high += 0.05) {
      const { knee, tail, head } = M.reachFor(high);
      expect(Math.hypot(...knee)).toBeCloseTo(M.PANTO.arm, 6);
      expect(Math.hypot(head[0] - knee[0], head[1] - knee[1])).toBeCloseTo(M.PANTO.arm, 6);
      expect(Math.hypot(tail[0] - M.ROD.at[0], tail[1] - M.ROD.at[1])).toBeCloseTo(M.ROD.r, 6);
      expect(head[1] + M.PANTO.strip).toBeCloseTo(high, 5);
      expect(Math.abs(head[0])).toBeLessThan(0.01);
    }
  });

  it('presses the strip against the wire all the time, and the wire wanders over it in a zigzag', () => {
    const t = ready({ lever: 1 });
    let [least, most] = [9, -9];
    run(t, 25, () => {
      expect(t.touches).toBe(true);
      const [y, z] = M.wireAt(M.PANTO.x, t.pos);
      expect(Math.abs(M.PANTO.y + t.high - y)).toBeLessThan(0.015);
      [least, most] = [Math.min(least, z), Math.max(most, z)];
    });
    expect(least).toBeLessThan(-0.2);
    expect(most).toBeGreaterThan(0.2);
    expect(most).toBeLessThan(0.46); // the strip is 0.92 wide
  });

  it('hangs the wire on every mast and sends the same street past again and again', () => {
    for (const at of M.MASTS) for (const pos of [0, 7.3, M.LOOP + 7.3]) expect(M.wireAt(at - pos, pos)[0]).toBeCloseTo(M.WIRE.y, 6);
    for (const x of [-3, 0, 2]) expect(M.wireAt(x, 5)[1]).toBeCloseTo(M.wireAt(x, 5 + M.LOOP)[1], 6);
    expect(M.passes(M.HOUSE, 0)).toBeCloseTo(M.HOUSE, 6);
    expect(M.passes(M.HOUSE, M.LOOP)).toBeCloseTo(M.HOUSE, 6);
  });

  it('rolls without sliding, and the motor turns five times for one turn of the wheel', () => {
    const round = 2 * Math.PI * M.WHEEL;
    expect(M.wheelTurn(round) - M.wheelTurn(0)).toBeCloseTo(-2 * Math.PI, 6);
    expect(M.motorTurn(round) - M.motorTurn(0)).toBeCloseTo(5 * 2 * Math.PI, 6);
  });

  it('has teeth that never cut into each other', () => {
    const apart = Math.hypot(M.MOTOR[0] - M.AXLES[0], M.MOTOR[1] - M.WHEEL);
    for (let pos = 0; pos < 0.05; pos += 0.0013) {
      const [wheel, pinion] = [M.wheelTurn(pos), M.motorTurn(pos)];
      let closest = 1;
      for (let a = -0.25; a < 0.25; a += 0.0015) {
        const q = rim(M.TEETH.wheel, M.radius(M.TEETH.wheel), M.TALL, M.LEAN + a - wheel);
        const [x, y] = [q * Math.cos(M.LEAN + a) - apart * Math.cos(M.LEAN), q * Math.sin(M.LEAN + a) - apart * Math.sin(M.LEAN)];
        closest = Math.min(closest, Math.hypot(x, y) - rim(M.TEETH.pinion, M.radius(M.TEETH.pinion), M.TALL, Math.atan2(y, x) - pinion));
      }
      expect(closest).toBeGreaterThan(-0.0015);
      expect(closest).toBeLessThan(0.003);
    }
  });

  it('only drives when the current can go round', () => {
    expect(run(ready({ lever: 1 }), 4).v).toBeGreaterThan(3);
    const down = Object.assign(new M.Tram(), { parked: false, lever: 1 });
    run(down, 4, (t) => expect(t.amps).toBe(0));
    expect(down.v).toBe(0);
  });

  it('rolls to a stop when the pantograph goes down', () => {
    const t = run(ready({ alone: true }), 12);
    expect(t.v).toBeGreaterThan(3.5);
    t.up = false;
    run(t, 1);
    const v = t.v;
    run(t, 10, () => expect(t.amps).toBe(0));
    expect(t.v).toBeLessThan(v);
    run(t, 45);
    expect(t.v).toBe(0);
  });

  it('gives current back while the motor brakes, but less than it took', () => {
    const t = ready({ lever: 1 });
    let [took, gave] = [0, 0];
    const count = (): void => void (t.amps > 0 ? (took += t.amps * DT) : (gave -= t.amps * DT));
    run(t, 6, count);
    t.lever = -0.8;
    run(t, 12, count);
    expect(t.v).toBe(0);
    expect(gave).toBeGreaterThan(took * 0.25);
    expect(gave).toBeLessThan(took * 0.8);
  });

  it('takes more electricity from the wire than ends up as motion', () => {
    const t = ready({ lever: 1 });
    let work = 0;
    run(t, 5, () => (work += t.amps * M.VOLT * DT));
    const motion = 0.5 * M.MASS * t.v ** 2;
    expect(work).toBeGreaterThan(motion);
    expect(work).toBeLessThan(motion * 1.7);
  });

  it('stops much shorter with the magnet on the rail', () => {
    const way = (lever: number): number => {
      const t = ready({ v: 8 });
      t.lever = lever;
      const from = t.pos;
      let magnet = 0;
      run(t, 15, () => (magnet = Math.max(magnet, t.magnet)));
      expect(magnet).toBe(lever === -1 ? 1 : 0);
      expect(t.v).toBe(0);
      return t.pos - from;
    };
    expect(way(-1)).toBeLessThan(way(-0.9) * 0.55);
  });

  it('stands still on wheels of rubber, even with the lever all the way and the pantograph on the wire', () => {
    const t = ready({ rubber: true, lever: 1 });
    run(t, 8, () => expect(t.amps).toBe(0));
    expect(t.touches).toBe(true);
    expect(t.v).toBe(0);
    expect(t.phase).toBe(0);
    t.rubber = false;
    expect(run(t, 3).v).toBeGreaterThan(1);
  });

  it('starts only when the doors are shut', () => {
    const t = ready({ open: true });
    run(t, 2);
    expect(t.door).toBe(1);
    t.lever = 1;
    run(t, 3, () => t.door > 0 && expect(t.v).toBe(0));
    expect(t.door).toBe(0);
    expect(t.v).toBeGreaterThan(1);
  });

  it('comes to rest when it is switched off, with the pantograph folded', () => {
    const t = run(ready({ alone: true }), 10);
    Object.assign(t, { parked: true, alone: false });
    run(t, 20);
    expect(t.idle).toBe(true);
    expect(t.high).toBe(M.DOWN);
  });

  it('carries the current in one closed way from the house back to the house', () => {
    let last = M.rideAt(0).at;
    let turned = 0;
    for (let s = 0; s <= 1; s += 0.001) {
      const { at, tram } = M.rideAt(s);
      expect(Math.hypot(at[0] - last[0], at[1] - last[1], at[2] - last[2])).toBeLessThan(0.08);
      expect(tram.pos).toBeGreaterThanOrEqual(turned);
      [last, turned] = [at, tram.pos];
    }
    const house = M.passes(M.HOUSE, turned);
    expect(Math.abs(M.rideAt(0).at[0] - M.HOUSE)).toBeLessThan(0.01);
    expect(Math.abs(last[0] - house)).toBeLessThan(0.01);
    expect(house - 0.6).toBeGreaterThan(-M.EDGE);
    expect(M.rideAt(M.STOPS.motor).tram.pos).toBe(0);
  });

  it('does not ring by itself after a ride', () => {
    const tram = create(new Kit());
    const strokes = (): number => tram.sound!().tongues![0].count;
    tram.setRunning(true);
    tram.tap!('glocke');
    for (let i = 0; i < 120; i++) tram.step(1 / 60);
    const rung = strokes();
    expect(rung).toBeGreaterThan(0);
    for (const s of [0, 0.4, 1]) {
      tram.ride(s);
      expect(strokes()).toBe(rung);
    }
    tram.ride(null);
    expect(strokes()).toBe(rung);
  });
});
