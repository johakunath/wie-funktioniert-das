import type { P3 } from '../../engine/kit';

/** A level crossing that the train works by itself. Units: 1 is about 30 cm in reality for the track, the electric parts are drawn much bigger. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const DEG = Math.PI / 180;

/** Rails: distance from the middle, height of the top. The piece between the two joints is the switch. */
export const RAIL = { z: 1.6, top: 0.15 };
export const JOINT = 23;
export const ROAD = 5;
/** Railbus: half its length, axles from the middle, wheel. It starts outside the joints. */
export const TRAIN = { half: 5.6, axle: 3.4, wheel: 1.05, start: 28.6, fast: 3.8, push: 7 };
/** Where the tin foil lies. */
export const FOIL = 14;

/** Battery, and the resistors in the circle: wire, coil of the relay, axle with its wheels. Volt and ohm. */
export const POWER = { volt: 2, wire: 1, coil: 4, axle: 0.06 };
/** Currents through the coil and through the axle. */
export function currents(axle: boolean, plug: boolean): { coil: number; axle: number; all: number } {
  if (!plug) return { coil: 0, axle: 0, all: 0 };
  const { volt, wire, coil, axle: a } = POWER;
  const both = axle ? (coil * a) / (coil + a) : coil;
  const all = volt / (wire + both);
  const drop = all * both;
  return { coil: drop / coil, axle: axle ? drop / a : 0, all };
}
/** With so much current the magnet lifts the arm, with less than that it lets go. Ampere. */
export const MAGNET = { lifts: 0.28, drops: 0.15 };

/** Barrier: open angle, seconds for the way down and up, and first so long only light and bell. */
export const GATE = { open: 84 * DEG, down: 1.3, up: 2, warn: 0.7 };
export const GEAR = { big: 36, small: 9, r: 2.2, tall: 0.1, at: -55 * DEG };
export const BELL = { hz: 1250, every: 0.42 };

export const LEAD = 21.6;
/** The way of the current outside the rails: from the battery to the far rail, from there to the coil, and back. */
export const WAYS: Record<'out' | 'toCoil' | 'fromCoil' | 'back', P3[]> = {
  out: [[24, -5.2, -7], [24, -2.6, -7], [24, -2.4, -4.2], [23.2, -1.5, -3.6], [LEAD, -1.05, -2.6], [LEAD, -1.05, 1], [LEAD, -0.3, RAIL.z]],
  toCoil: [[-LEAD, -0.3, RAIL.z], [-LEAD, -1.05, 1], [-LEAD, -1.05, -2.6], [-20.4, -1.6, -3.7], [-19.2, -2.4, -4.4], [-19.2, -2.6, -6.6], [-19.2, -3.4, -7]],
  fromCoil: [[-21.2, -3.4, -7], [-21.6, -2.6, -6.6], [-23, -2.4, -4.4], [-23.4, -1.5, -3.6], [-LEAD - 0.6, -1, -2.6], [-LEAD, -0.3, -RAIL.z]],
  back: [[LEAD, -0.3, -RAIL.z], [LEAD - 0.6, -1, -2.6], [20.4, -1.6, -3.6], [20, -2.4, -4.2], [20, -2.6, -7], [20, -5.2, -7]],
};
/** Height at which the current is drawn along a rail. */
const ON_RAIL = RAIL.top + 0.12;
/** The whole circle, from one pole of the battery to the other. `short`: where an axle joins the rails. */
export function circle(short: number | null): P3[] {
  const { out, toCoil, fromCoil, back } = WAYS;
  const z = RAIL.z;
  if (short !== null) return [...out, [LEAD, ON_RAIL, z], [short, ON_RAIL, z], [short, RAIL.top + TRAIN.wheel, z * 0.8], [short, RAIL.top + TRAIN.wheel, -z * 0.8], [short, ON_RAIL, -z], [LEAD, ON_RAIL, -z], ...back];
  return [...out, [LEAD, ON_RAIL, z], [-LEAD, ON_RAIL, z], ...toCoil, [-19.2, -3.8, -9.3], [-19.2, -5.8, -9.3], [-21.2, -5.8, -9.3], [-21.2, -3.8, -9.3], ...fromCoil, [-LEAD, ON_RAIL, -z], [LEAD, ON_RAIL, -z], ...back];
}
export const lengthOf = (line: P3[]): number => line.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1], p[2] - line[i - 1][2]) : 0), 0);
/** The point after `d` along a line. */
export function along(line: P3[], d: number): P3 {
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (d <= l || i === line.length - 1) {
      const u = l ? clamp(d / l) : 0;
      return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
    }
    d -= l;
  }
  return line[0];
}

export class Crossing {
  /** Where the hand wants the train (0 left, 1 right on the screen), its middle, and its speed. */
  goal = 0;
  x = TRAIN.start;
  v = 0;
  plug = true;
  /** Tin foil on the rails: wanted, and 1 when it lies there. */
  foil = false;
  lies = 0;
  /** 1: the magnet holds the arm. 0: it has fallen. */
  arm = 1;
  held = true;
  /** Angle of the barrier. */
  gate = GATE.open;
  /** Seconds since the arm fell. */
  warned = 0;
  /** How far the current has run. */
  flow = 0;
  hits = 0;
  private ring = 0;

  /** Where an axle or the foil joins the rails, the one nearest to the battery. */
  get short(): number | null {
    const at = [this.x + TRAIN.axle, this.x - TRAIN.axle].filter((a) => Math.abs(a) < JOINT);
    if (this.lies >= 1) at.push(FOIL);
    return at.length ? Math.max(...at) : null;
  }
  get amps(): ReturnType<typeof currents> {
    return currents(this.short !== null, this.plug);
  }
  get shut(): boolean {
    return this.gate <= 0;
  }
  get motor(): -1 | 0 | 1 {
    if (this.held) return this.arm >= 1 && this.gate < GATE.open ? 1 : 0;
    return this.warned > GATE.warn && this.gate > 0 ? -1 : 0;
  }
  /** Light at the road: 0 off, 1 yellow, 2 red. */
  get light(): 0 | 1 | 2 {
    if (this.held) return this.gate < GATE.open ? 2 : 0;
    return this.arm > 0 ? 0 : this.warned < GATE.warn ? 1 : 2;
  }
  get calm(): boolean {
    return Math.abs(this.v) < 1e-3 && Math.abs(this.aim - this.x) < 1e-3 && this.motor === 0 && (this.held ? this.arm >= 1 : this.arm <= 0 && this.shut) && this.lies === (this.foil ? 1 : 0);
  }
  private get aim(): number {
    return TRAIN.start * (1 - 2 * this.goal);
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.01));
    for (let i = 0; i < n; i++) this.small(dt / n);
  }
  private small(dt: number): void {
    // Train: softly off, softly to a stop.
    const way = this.aim - this.x;
    const want = Math.sign(way) * Math.min(TRAIN.fast, Math.sqrt(2 * TRAIN.push * 0.8 * Math.abs(way)));
    this.v += clamp(want - this.v, -TRAIN.push * dt, TRAIN.push * dt);
    if (Math.abs(way) < 0.02 && Math.abs(this.v) < 0.6) [this.x, this.v] = [this.aim, 0];
    else this.x += this.v * dt;
    this.lies = clamp(this.lies + (this.foil ? dt / 0.7 : -dt / 0.4));

    // The magnet needs current to hold the arm. Without it the arm falls by its own weight.
    const { coil, all } = this.amps;
    if (this.held && coil < MAGNET.drops) this.held = false;
    else if (!this.held && coil > MAGNET.lifts) this.held = true;
    this.arm = clamp(this.arm + (this.held ? dt : -dt) / 0.18);
    this.warned = this.held || this.arm > 0 ? 0 : this.warned + dt;
    this.flow += 5 * Math.sqrt(all / 0.4) * dt;

    const { motor } = this;
    if (motor < 0) this.gate = Math.max(0, this.gate - (GATE.open / GATE.down) * dt);
    if (motor > 0) this.gate = Math.min(GATE.open, this.gate + (GATE.open / GATE.up) * dt);
    // The bell rings before the barrier comes down and until it is down.
    if (!this.held && this.arm <= 0 && !this.shut) {
      this.ring -= dt;
      if (this.ring <= 0) {
        this.ring += BELL.every;
        this.hits++;
      }
    } else this.ring = 0;
  }
}
