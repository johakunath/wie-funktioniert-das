import { Vector3 } from 'three';
import { clamp } from '../../engine/opening';

/**
 * A small roller coaster with one loop. Metres, seconds, radians.
 * The far lane runs to the right (-x): station and lift. The near lane comes back to the left (+x): drop, loop, bump, brakes.
 * `s` is the length along the track, from the middle of the station.
 */
export const G = 9.81;
/** Height of the rails in the station, and everywhere low. */
export const LOW = 1.7;
/** Distance of the cars, and of the two axles of one car. */
export const CAR = { apart: 1.9, axle: 0.36, count: 3 };
/** The head of a rider above the rails, and the middle of the body. */
export const HEART = 0.7;
/** Rolling resistance, and drag of the air for each metre. */
const ROLL = 0.018;
const DRAG = 0.0011;
export const CHAIN = 2.6;
const BRAKE = 8.5;
export const CREEP = 1.7;
/** How low the first hill can be made: share of its height. */
export const HILL = { low: 0.5 };
/** Heap of hay where the loose teddy comes down after the bump. */
export const HAY = { x: 10.1, z: -6.7, r: 1.7, wide: 1.2, high: 0.6 };
export const softness = (x: number, z: number): number => HAY.high * Math.sqrt(Math.max(0, 1 - ((x - HAY.x) / HAY.r) ** 2 - ((z - HAY.z) / HAY.wide) ** 2));

interface Part {
  name: string;
  long: number;
  /** Change of pitch and of heading over this part. */
  pitch?: number;
  turn?: number;
  /** How far it leans into the bend. */
  bank?: number;
  /** Sideways shift, so that the loop comes down beside itself. */
  aside?: number;
  /** Share of the length in which the bend begins and ends. */
  ease?: number;
}
const DEG = Math.PI / 180;
/** Share of the whole bend at this place, per length: begins and ends softly. */
const bend = (u: number, ease: number): number => Math.min(1, u / ease, (1 - u) / ease) / (1 - ease);
/** The loop is no circle: wide where the train is fast, tight at the top where it is slow. */
const LOOP = { tight: 2.1, ease: 0.07 };
const loopBend = (u: number): number => (Math.min(1, u / LOOP.ease, (1 - u) / LOOP.ease) * (1 + LOOP.tight * Math.sin(Math.PI * u) ** 2)) / (1 + LOOP.tight / 2 - LOOP.ease);

const parts = (drop: number, home: number, wide: number): Part[] => [
  { name: 'station', long: 7.4 },
  { name: 'pull', long: 3.8, pitch: 45 * DEG, ease: 0.4 },
  { name: 'lift', long: 8.4 },
  { name: 'crest', long: 4.4, pitch: -50 * DEG, ease: 0.4 },
  { name: 'top', long: Math.PI * 2.5, turn: Math.PI, bank: -0.22, ease: 0.25 },
  { name: 'edge', long: 4.8, pitch: -52 * DEG, ease: 0.3 },
  { name: 'drop', long: drop },
  { name: 'out', long: 5.6, pitch: 57 * DEG, ease: 0.4 },
  { name: 'loop', long: 20.5, pitch: 2 * Math.PI, aside: -1.5 },
  { name: 'up', long: 1.9, pitch: 14 * DEG, ease: 0.4 },
  { name: 'bump', long: 5.4, pitch: -28 * DEG, ease: 0.4 },
  { name: 'down', long: 1.9, pitch: 14 * DEG, ease: 0.4 },
  { name: 'brake', long: 6 },
  { name: 'back', long: Math.PI * wide, turn: Math.PI, bank: -0.4, ease: 0.25 },
  { name: 'home', long: home },
];

const STEP = 0.05;
export interface Track {
  length: number;
  /** Where each part begins. */
  at: Record<string, number>;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  pitch: Float32Array;
  turn: Float32Array;
  bank: Float32Array;
}
function lay(drop: number, home: number, wide: number): Track {
  const list = parts(drop, home, wide);
  const length = list.reduce((sum, p) => sum + p.long, 0);
  const n = Math.ceil(length / STEP) + 1;
  const [x, y, z, pitch, turn, bank] = Array.from({ length: 6 }, () => new Float32Array(n + 1));
  const at: Record<string, number> = {};
  const h = length / (n - 1);
  let [px, py, pz, theta, phi] = [0, LOW, 0, 0, Math.PI];
  let [k, from] = [0, 0];
  at[list[0].name] = 0;
  for (let i = 0; i < n; i++) {
    const s = i * h;
    while (k < list.length - 1 && s >= from + list[k].long) {
      from += list[k].long;
      k++;
      at[list[k].name] = from;
    }
    const p = list[k];
    const u = clamp((s - from + h / 2) / p.long);
    [x[i], y[i], z[i], pitch[i], turn[i]] = [px, py, pz, theta, phi];
    bank[i] = (p.bank ?? 0) * Math.min(1, u / 0.3, (1 - u) / 0.3);
    const w = p.name === 'loop' ? loopBend(u) : bend(u, p.ease ?? 0.3);
    const [half, side] = [((p.pitch ?? 0) * w * h) / p.long / 2, ((p.turn ?? 0) * w * h) / p.long / 2];
    theta += half;
    phi += side;
    px += Math.cos(theta) * Math.cos(phi) * h;
    py += Math.sin(theta) * h;
    pz += Math.cos(theta) * Math.sin(phi) * h + ((p.aside ?? 0) * bend(u, 0.4) * h) / p.long;
    theta += half;
    phi += side;
  }
  return { length, at, x: x.subarray(0, n), y: y.subarray(0, n), z: z.subarray(0, n), pitch: pitch.subarray(0, n), turn: turn.subarray(0, n), bank: bank.subarray(0, n) };
}

/** The three lengths that nobody chooses: they follow because the track has to meet itself again. */
function close(): Track {
  const p = [6, 16, 3.7];
  const miss = (q: number[]): number[] => {
    const t = lay(q[0], q[1], q[2]);
    const e = t.x.length - 1;
    return [t.x[e] - t.x[0], t.y[e] - t.y[0], t.z[e] - t.z[0]];
  };
  for (let round = 0; round < 12; round++) {
    const m = miss(p);
    if (Math.hypot(...m) < 1e-3) break;
    const J = p.map((_, i) => {
      const q = [...p];
      q[i] += 0.2;
      return miss(q).map((v, k) => (v - m[k]) / 0.2);
    });
    // Cramer's rule for three unknowns.
    const det = (a: number[], b: number[], c: number[]): number => a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);
    const d = det(J[0], J[1], J[2]);
    const r = m.map((v) => -v);
    p[0] += det(r, J[1], J[2]) / d;
    p[1] += det(J[0], r, J[2]) / d;
    p[2] += det(J[0], J[1], r) / d;
  }
  // The last millimetres, spread over the whole length.
  const t = lay(p[0], p[1], p[2]);
  const e = t.x.length - 1;
  for (const a of [t.x, t.y, t.z]) {
    const rest = a[e] - a[0];
    for (let i = 0; i <= e; i++) a[i] -= (rest * i) / e;
  }
  return t;
}
export const TRACK = close();
export const LENGTH = TRACK.length;
const { at } = TRACK;
/** Everything between these two places grows and shrinks with the first hill. */
export const HILLSIDE = { from: at.pull, to: at.loop };
/** Where the chain pulls, and where the brakes grip. */
export const LIFT = { from: at.pull - 0.6, to: at.top - 0.5 };
export const BRAKES = { from: at.brake + 0.3, to: at.back - 0.3 };
export const wrap = (s: number): number => ((s % LENGTH) + LENGTH) % LENGTH;

/** Place and direction of the track. `hill` is the share of the height of the first hill. */
export interface Spot {
  at: Vector3;
  /** Forwards, up out of the track. */
  ahead: Vector3;
  up: Vector3;
  /** Metres of rail for each metre of `s`: less where the hill has been made lower. */
  dense: number;
}
export const spot = (): Spot => ({ at: new Vector3(), ahead: new Vector3(), up: new Vector3(), dense: 1 });
export function where(s: number, hill: number, out: Spot): Spot {
  const n = TRACK.x.length - 1;
  const f = (wrap(s) / LENGTH) * n;
  const i = Math.min(n - 1, Math.floor(f));
  const u = f - i;
  const get = (a: Float32Array): number => a[i] + (a[i + 1] - a[i]) * u;
  const on = wrap(s) > HILLSIDE.from && wrap(s) < HILLSIDE.to;
  let theta = get(TRACK.pitch);
  out.dense = 1;
  out.at.set(get(TRACK.x), get(TRACK.y), get(TRACK.z));
  if (on && hill < 1) {
    out.at.y = LOW + (out.at.y - LOW) * hill;
    out.dense = Math.hypot(Math.cos(theta), hill * Math.sin(theta));
    theta = Math.atan2(hill * Math.sin(theta), Math.cos(theta));
  }
  const [phi, beta] = [get(TRACK.turn), get(TRACK.bank)];
  out.ahead.set(Math.cos(theta) * Math.cos(phi), Math.sin(theta), Math.cos(theta) * Math.sin(phi));
  // Up is the same turned by a quarter, so it keeps its side all the way round the loop. In a bend it leans inwards.
  const [ux, uy, uz] = [-Math.sin(theta) * Math.cos(phi), Math.cos(theta), -Math.sin(theta) * Math.sin(phi)];
  const [cx, cy, cz] = [out.ahead.y * uz - out.ahead.z * uy, out.ahead.z * ux - out.ahead.x * uz, out.ahead.x * uy - out.ahead.y * ux];
  const [c, d] = [Math.cos(beta), Math.sin(beta)];
  out.up.set(ux * c - cx * d, uy * c - cy * d, uz * c - cz * d);
  return out;
}

const a0 = spot();
const a1 = spot();
/** How strongly a rider is pressed into the seat, as a share of the own weight. Below 0 only the bar holds. */
export function press(s: number, v: number, hill: number, high = HEART): number {
  const e = 0.12;
  where(s - e, hill, a0);
  where(s + e, hill, a1);
  // Bend of the way of the rider, who sits above the rails and so has a shorter way on the inside.
  const [ax, ay, az] = [a1.ahead.x - a0.ahead.x, a1.ahead.y - a0.ahead.y, a1.ahead.z - a0.ahead.z];
  const long = e * (a0.dense + a1.dense);
  where(s, hill, a0);
  const inward = (ax * a0.up.x + ay * a0.up.y + az * a0.up.z) / long;
  return (v * v * inward * (1 - inward * high)) / G + a0.up.y;
}

export type Doing = 'waits' | 'runs' | 'fetched';
const spotFor = spot();
const away = new Vector3();
/** How high the edge of a car is above the seat, and how fast the teddy drifts aside once he is over it. */
export const RIM = 0.45;
const ASIDE = 1.6;

export class Coaster {
  /** Middle of the train. */
  s = 0;
  v = 0;
  doing: Doing = 'waits';
  hill = 1;
  wantHill = 1;
  belted = true;
  /** The bars over the laps: 0 open, 1 closed. */
  bars = 0;
  /** Metres the chain has run. */
  chain = 0;
  chainOn = 0;
  braking = false;
  /** The teddy: `at` is the place of his seat, seen from the rails, once he has left it. `high` is how far he floats above it. */
  readonly bear = { state: 'sits' as 'sits' | 'floats' | 'flies' | 'lies', high: 0, at: new Vector3(), speed: new Vector3(), turned: 0 };
  /** Rides that have been asked for and not begun. */
  private asked = false;
  rounds = 0;
  time = 0;

  get calm(): boolean {
    return this.doing !== 'fetched' && this.v === 0 && !this.asked && this.hill === this.wantHill && (this.bars === 0 || this.s !== 0) && this.bear.state !== 'flies' && this.bear.state !== 'floats' && this.chainOn === 0;
  }
  get stuck(): boolean {
    return this.doing === 'runs' && this.v === 0 && this.s > 0.01;
  }
  /** Teddy sits in the first car. */
  get front(): number {
    return this.s + CAR.apart;
  }

  go(): void {
    if (this.doing === 'waits') {
      this.asked = true;
      this.bear.state = 'sits';
    } else if (this.s > HILLSIDE.to - 12 && Math.abs(this.v) < 6 && this.s < at.up) this.doing = 'fetched';
  }
  trouble(on: boolean): void {
    this.belted = !on;
    this.bear.state = 'sits';
    if (on) this.go();
  }
  /** Back in the station, as at the start. */
  again(): void {
    this.s = this.v = this.bars = this.chainOn = 0;
    this.doing = 'waits';
    this.asked = this.braking = false;
    this.bear.state = 'sits';
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }

  /** Pull of the weight along the track, for all axles together. */
  pull(): number {
    let sum = 0;
    for (let c = 0; c < CAR.count; c++) for (const a of [-1, 1]) sum += where(this.s + (1 - c) * CAR.apart + a * CAR.axle, this.hill, spotFor).ahead.y;
    return (-G * sum) / (2 * CAR.count);
  }

  private tick(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) <= speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    this.time += dt;
    const onHill = this.s + 3.5 > HILLSIDE.from && this.s - 3.5 < HILLSIDE.to;
    if (!onHill) this.hill = go(this.hill, this.wantHill, 0.35);
    this.bars = go(this.bars, this.doing === 'waits' && !this.asked ? 0 : 1, 1.6);
    if (this.doing === 'waits') {
      if (this.asked && this.bars === 1 && this.hill === this.wantHill) {
        this.asked = false;
        this.doing = 'runs';
      }
    } else if (this.doing === 'fetched') this.fetch(dt);
    else this.roll(dt);
    const lifting = this.doing === 'runs' && this.s < LIFT.to && this.v >= 0;
    this.chainOn = go(this.chainOn, lifting ? 1 : 0, 1.5);
    this.chain += CHAIN * this.chainOn * dt;
    this.fall(dt);
  }

  private roll(dt: number): void {
    const { dense } = where(this.s, this.hill, spotFor);
    const force = this.pull();
    const hold = ROLL * G + DRAG * this.v ** 2;
    if (this.v === 0 && Math.abs(force) <= ROLL * G && this.s > LIFT.to && this.s < BRAKES.from) return;
    const before = this.v;
    this.v += (force - Math.sign(this.v || force) * hold) * dt;
    // Rolling resistance stops, it never drives.
    if (before * this.v < 0 && Math.abs(force) <= ROLL * G) this.v = 0;
    // Wheels in the station and the chain on the hill see to it that it is never slower than this, and never runs back.
    if (this.s < LIFT.to) this.v = Math.max(this.v, Math.min(CHAIN, before + 2.5 * dt));
    this.braking = this.s > BRAKES.from && this.v > CREEP;
    if (this.braking) this.v = Math.max(CREEP, this.v - BRAKE * dt);
    if (this.s > BRAKES.from) {
      // The last bit is driven by wheels, and it stops where it began.
      const left = LENGTH - this.s;
      const stop = Math.sqrt(2 * 1.2 * Math.max(0, left)) + 0.05;
      this.v = Math.max(this.v, Math.min(CREEP, stop));
      if (left < 2) this.v = Math.min(this.v, stop);
    }
    this.s += (this.v * dt) / dense;
    if (this.s >= LENGTH - 0.003) {
      this.s = 0;
      this.v = 0;
      this.braking = false;
      this.doing = 'waits';
      this.rounds++;
    }
  }

  /** It is stuck between the hill and the loop: pull it back to the station. */
  private fetch(dt: number): void {
    const { dense } = where(this.s, this.hill, spotFor);
    const want = -Math.min(9, 0.3 + Math.sqrt(2 * 3 * this.s));
    this.v += Math.max(-5 * dt, Math.min(5 * dt, want - this.v));
    this.s += (this.v * dt) / dense;
    if (this.s <= 0.02) this.again();
  }

  /**
   * Teddy: he leaves the seat as soon as nothing presses him into it and nothing holds him. Then only his weight acts on him.
   * As long as he is not above the edge of the car, its walls take him along, and he may come down into his seat again.
   */
  private fall(dt: number): void {
    const { bear } = this;
    if (bear.state === 'sits') {
      if (this.belted || this.doing === 'waits' || press(this.front, this.v, this.hill) >= 0) return;
      where(this.front, this.hill, spotFor);
      bear.state = 'floats';
      bear.turned = 0;
      bear.at.copy(spotFor.at);
      bear.speed.copy(spotFor.ahead).multiplyScalar(this.v);
    }
    if (bear.state !== 'floats' && bear.state !== 'flies') return;
    bear.speed.y -= G * dt;
    bear.at.addScaledVector(bear.speed, dt);
    if (bear.state === 'floats') {
      where(this.front, this.hill, spotFor);
      const high = away.copy(bear.at).sub(spotFor.at).dot(spotFor.up);
      bear.high = high;
      if (high > RIM) {
        bear.state = 'flies';
        // Nobody flies exactly straight on. A little push from the edge brings him down beside the track.
        bear.speed.z -= ASIDE;
        bear.at.copy(spotFor.at).addScaledVector(spotFor.up, high);
        bear.turned = Math.atan2(spotFor.ahead.y, 1);
      } else {
        const along = this.v - bear.speed.dot(spotFor.ahead);
        bear.speed.addScaledVector(spotFor.ahead, along);
        bear.at.copy(spotFor.at).addScaledVector(spotFor.up, high);
        if (high < -0.01) bear.state = 'sits';
      }
      return;
    }
    bear.turned += 2.4 * dt;
    // The place of his seat, not of the teddy himself: he lies a little lower than he sits.
    const ground = 0.8 * softness(bear.at.x, bear.at.z) - 0.35;
    if (bear.at.y < ground) {
      bear.at.y = ground;
      bear.state = 'lies';
    }
  }

  /** Energy of height and of speed for each kilogram, above the lowest place. */
  get energy(): { height: number; speed: number } {
    let sum = 0;
    for (let c = 0; c < CAR.count; c++) sum += where(this.s + (1 - c) * CAR.apart, this.hill, spotFor).at.y - LOW;
    return { height: (G * sum) / CAR.count, speed: this.v ** 2 / 2 };
  }
}
export const highest = (): number => Math.max(...TRACK.y);

// --- the ride: the teddy, once round -----------------------------------------------------------------------------------------------------------------------------------------------------------------
/** Where the front car is at which point of the ride. More time for the loop than for the way there. */
const STOPS: [number, number][] = [
  [0, CAR.apart],
  [0.16, at.lift + 2],
  [0.34, at.top + 0.6],
  [0.5, at.drop + 1.6],
  [0.62, at.loop + 3],
  [0.7, (at.loop + at.up) / 2],
  [0.78, at.up - 3],
  [0.86, (at.bump + at.down) / 2],
  [1, at.back - 0.6],
];
/** Smooth through all these points, and never backwards (Fritsch and Carlson). */
export function frontAt(t: number): number {
  let i = 0;
  while (i < STOPS.length - 2 && t > STOPS[i + 1][0]) i++;
  const slope = (k: number): number => (STOPS[k + 1][1] - STOPS[k][1]) / (STOPS[k + 1][0] - STOPS[k][0]);
  const tangent = (k: number): number => {
    if (k === 0 || k === STOPS.length - 1) return 0;
    const [a, b] = [slope(k - 1), slope(k)];
    return (2 * a * b) / (a + b);
  };
  const h = STOPS[i + 1][0] - STOPS[i][0];
  const u = clamp((t - STOPS[i][0]) / h);
  return (1 + 2 * u) * (1 - u) ** 2 * STOPS[i][1] + u * (1 - u) ** 2 * h * tangent(i) + u * u * (3 - 2 * u) * STOPS[i + 1][1] + u * u * (u - 1) * h * tangent(i + 1);
}
/** Speed the train really has at this place on a usual round. */
const SPEEDS: Float32Array = (() => {
  const c = new Coaster();
  c.doing = 'runs';
  const v = new Float32Array(Math.ceil(LENGTH * 4) + 2);
  for (let i = 0; i < 60 * 90 && c.doing === 'runs'; i++) {
    c.step(1 / 60);
    v[Math.round(c.s * 4)] = c.v;
  }
  for (let i = 1; i < v.length; i++) if (!v[i]) v[i] = v[i - 1];
  return v;
})();
export const usual = (s: number): number => SPEEDS[Math.round(Math.max(0, Math.min(LENGTH, s)) * 4)];
