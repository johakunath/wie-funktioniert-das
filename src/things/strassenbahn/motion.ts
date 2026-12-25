import type { P2, P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { meshed } from '../../engine/teeth';

/** Small tram with two axles, in metres, seconds and kilograms. It drives towards +x (left on the screen). The top of the rails is at 0. */
export const CAR = { back: -3.3, front: 3.3, half: 1.1, skirt: 0.36, floor: 0.82, sill: 1.42, lintel: 2.36, roof: 3.02 };
export const AXLES = [1.3, -1.3]; // the motor drives the first one
export const WHEEL = 0.34;
export const TRACK = 0.512; // half the distance between the rails, to their middle

// --- gear -----------------------------------------------------------------------------------------------------------------------------------------------------
export const TEETH = { wheel: 60, pinion: 12 };
export const RATIO = TEETH.wheel / TEETH.pinion;
const MODULE = 0.0076;
export const TALL = 0.0057;
export const radius = (n: number): number => (n * MODULE) / 2;
/** The motor lies beside the axle, a little higher. */
export const LEAN = Math.PI - 0.2;
const APART = radius(TEETH.wheel) + radius(TEETH.pinion);
export const MOTOR: P2 = [AXLES[0] + APART * Math.cos(LEAN), WHEEL + APART * Math.sin(LEAN)];
/** Angles against the clock, seen in the plane x to the right, y up (so from behind). Driving to +x turns the wheels the other way. */
export const wheelTurn = (pos: number): number => -pos / WHEEL;
export const motorTurn = (pos: number): number => meshed(LEAN, TEETH.wheel, wheelTurn(pos), TEETH.pinion);

// --- the street that passes by -----------------------------------------------------------------------------------------------------------------------------------
/** After this way everything comes again: masts, trees, and the small house that gives the current. */
export const LOOP = 24;
export const SPAN = 6; // from mast to mast
export const EDGE = 4.1; // the street ends here
/** Where something that stands at `at` in the street is seen from the tram. */
export const passes = (at: number, pos: number): number => ((((at - pos + LOOP / 2) % LOOP) + LOOP) % LOOP) - LOOP / 2;
export const MASTS = [0, 1, 2, 3].map((k) => 2.75 + k * SPAN);
export const HOUSE = -2.2;
export const WIRE = { y: 4.46, sag: 0.07, side: 0.24 };
/** Height and side of the wire above a point x of the tram. It runs in a zigzag from mast to mast. */
export function wireAt(x: number, pos: number): P2 {
  const s = (((x + pos - MASTS[0]) % (2 * SPAN)) + 2 * SPAN) % (2 * SPAN);
  const u = (s % SPAN) / SPAN;
  const sign = s < SPAN ? 1 : -1;
  return [WIRE.y - WIRE.sag * 4 * u * (1 - u), sign * WIRE.side * (1 - 2 * u)];
}

// --- pantograph: a lower and an upper arm, both of length ARM, and a thin rod that holds them at the same angle -------------------------------------------------------
export const PANTO = { x: 0.55, y: 3.2, arm: 1.02, tail: 0.13, strip: 0.05 };
/** How high the strip is above the foot when both arms stand at this angle. */
export const DOWN = 0.16;
type Circle = { at: P2; r: number };
/** End of the upper arm behind the knee, if both arms stood at exactly the same angle. */
const tailAt = (a: number): P2 => [-(PANTO.arm + PANTO.tail) * Math.cos(a), (PANTO.arm - PANTO.tail) * Math.sin(a)];
/** The foot of the rod: the middle of the circle on which that end moves, through three points of its way. */
export const ROD: Circle = (() => {
  const [[ax, ay], [bx, by], [cx, cy]] = [0.09, 0.42, 0.7].map(tailAt);
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  const [a, b, c] = [ax * ax + ay * ay, bx * bx + by * by, cx * cx + cy * cy];
  const at: P2 = [(a * (by - cy) + b * (cy - ay) + c * (ay - by)) / d, (a * (cx - bx) + b * (ax - cx) + c * (bx - ax)) / d];
  return { at, r: Math.hypot(ax - at[0], ay - at[1]) };
})();
export interface Reach { lower: number; upper: number; knee: P2; tail: P2; head: P2 }
/** Everything that follows from the angle of the lower arm. The rod has a fixed length, that gives the angle of the upper arm. */
export function reach(lower: number): Reach {
  const { arm, tail } = PANTO;
  const knee: P2 = [-arm * Math.cos(lower), arm * Math.sin(lower)];
  const miss = (upper: number): number => Math.hypot(knee[0] - tail * Math.cos(upper) - ROD.at[0], knee[1] - tail * Math.sin(upper) - ROD.at[1]) - ROD.r;
  let [a, b] = [lower - 0.25, lower + 0.25];
  const rises = miss(b) > miss(a);
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (miss(m) > 0 === rises) b = m;
    else a = m;
  }
  const upper = (a + b) / 2;
  return { lower, upper, knee, tail: [knee[0] - tail * Math.cos(upper), knee[1] - tail * Math.sin(upper)], head: [knee[0] + arm * Math.cos(upper), knee[1] + arm * Math.sin(upper)] };
}
/** The angle at which the strip is at this height above the foot. */
export function reachFor(high: number): Reach {
  let [a, b] = [0.02, 0.95];
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (reach(m).head[1] + PANTO.strip > high) b = m;
    else a = m;
  }
  return reach((a + b) / 2);
}

// --- driving -------------------------------------------------------------------------------------------------------------------------------------------------------------
export const MASS = 12000;
export const VOLT = 750;
/** Speed-up with the lever all the way, brake of the motor, brake that grips the rail, rolling without anything (metres per second, each second). */
export const PUSH = 1.1;
export const SLOW = 1.2;
export const GRIP = 2.7;
export const ROLL = 0.1;
export const FULL = 8.4; // about 30 kilometres an hour
export const STROLL = 4.2; // when it was only switched on
const GOOD = 0.85; // share of the electricity that becomes motion, and the other way round when it brakes
const WARM = 9000; // watts that only warm the wires when the motor pushes with full strength
/** Current in the wire, in amperes. Below zero it flows back into the wire. */
export function currentAt(push: number, v: number): number {
  const work = push * MASS * v;
  return (push === 0 ? 0 : (work > 0 ? work / GOOD : work * GOOD) + WARM * (push / PUSH) ** 2) / VOLT;
}
/** How far the drawn grains of current move in one second at one ampere. */
export const GRAIN = 0.0135;

export class Tram {
  /** Way so far, and speed. */
  pos = 0;
  v = 0;
  /** Lever of the driver, -1 to 1. */
  lever = 0;
  /** Drives by itself until somebody takes the lever. */
  alone = false;
  /** Switched off: it stops and folds the pantograph. */
  parked = true;
  /** The pantograph is wanted up; height of its strip above the foot. */
  up = false;
  high = DOWN;
  /** Wheels made of rubber. */
  rubber = false;
  /** Current in amperes, and how far the grains have moved. */
  amps = 0;
  phase = 0;
  /** Where the magnet of the emergency brake is: 1 is on the rail. */
  magnet = 0;
  /** A spark where the strip meets or leaves the wire. */
  spark = 0;
  /** Strokes on the bell, time since the last one, strokes still to come. */
  strokes = 0;
  since = 9;
  due = 0;
  /** Doors: 1 is open. */
  open = false;
  door = 0;
  time = 0;

  copy(): Tram {
    return Object.assign(new Tram(), this);
  }
  /** What the strip can reach before the wire stops it. */
  get wire(): number {
    return wireAt(PANTO.x, this.pos)[0] - PANTO.y;
  }
  get touches(): boolean {
    return this.high >= this.wire - 0.015;
  }
  /** Current can go round: from the wire through the motor into the rail. */
  get closed(): boolean {
    return this.touches && !this.rubber;
  }
  get idle(): boolean {
    return this.v === 0 && this.high === (this.up ? this.wire : DOWN) && this.since > 1.4 && this.due === 0 && this.door === (this.open ? 1 : 0) && this.magnet === 0 && this.spark === 0;
  }
  ring(): void {
    this.due = 2;
  }
  step(dt: number): void {
    this.time += dt;
    // Pantograph: springs push it up, a small motor pulls it down.
    const before = this.touches;
    const wanted = this.up ? this.wire : DOWN;
    this.high = this.high < wanted ? Math.min(wanted, this.high + 0.55 * dt) : Math.max(wanted, this.high - (this.up ? 9 : 0.8) * dt);
    if (this.up && this.touches) this.high = this.wire;
    if (before !== this.touches) this.spark = 1;
    this.spark = Math.max(0, this.spark - dt / 0.35);

    let want = this.alone ? (this.v < STROLL ? 0.62 : 0) : this.lever;
    if (this.open && want > 0) this.open = false;
    if (this.door > 0 && want > 0) want = 0;
    // The motor pushes only when the current can go round. Fast enough, it is switched off.
    let push = want > 0 && this.closed ? want * PUSH * clamp((FULL - this.v) / 0.6) : 0;
    let brake = 0;
    if (this.parked) brake = SLOW;
    else if (want < 0) {
      // The motor brakes and gives current back; without a way for it, and at the very end, brake pads do it.
      const share = this.closed ? smooth(0.4, 1.2, this.v) : 0;
      push = this.v > 0 ? want * SLOW * share : 0;
      brake = -want * SLOW * (1 - share);
    }
    const hard = want < -0.92 && this.v > 0.05;
    this.magnet = hard ? Math.min(1, this.magnet + dt / 0.12) : Math.max(0, this.magnet - dt / 0.3);
    brake += this.magnet * GRIP + (this.v > 0 ? ROLL : 0);
    const v = Math.max(0, this.v + (push - brake) * dt);
    this.amps = this.closed ? currentAt(push, (v + this.v) / 2) : 0;
    this.pos += ((v + this.v) / 2) * dt;
    this.v = v;
    this.phase += this.amps * GRAIN * dt;

    this.since += dt;
    if (this.due > 0 && this.since > 0.32) {
      this.due--;
      this.strokes++;
      this.since = 0;
    }
    this.door = this.open ? Math.min(1, this.door + dt / 0.9) : Math.max(0, this.door - dt / 0.9);
    if (this.parked && this.v === 0) this.up = false;
  }
}

// --- the way of the current ------------------------------------------------------------------------------------------------------------------------------------------------
/** Inside the tram: from the foot of the pantograph through the box to the motor, once round in it, over the axle into the wheel and the rail. */
const [MX, MY] = MOTOR;
export const CABLE: P3[] = [[PANTO.x, PANTO.y, 0], [PANTO.x, 3.12, 0], [-0.1, 3.12, 0], [-0.42, 3.12, 0.05], [-0.42, 2.95, 0.14], [-0.42, 0.95, 0.14], [-0.42, 0.72, 0.1], [-0.3, 0.6, 0.02], [-0.05, 0.55, -0.02], [0.3, 0.55, 0], [0.55, 0.5, 0.02], [0.84, 0.46, 0]];
export const COILS: P3[] = Array.from({ length: 25 }, (_, i): P3 => {
  const a = Math.PI * 0.86 - (i / 24) * 1.72 * Math.PI;
  return [MX + 0.158 * Math.cos(a), MY + 0.158 * Math.sin(a), -0.06];
});
export const HOMEWARD: P3[] = [[MX + 0.02, MY - 0.03, -0.12], [AXLES[0] - 0.02, WHEEL + 0.06, -0.1], [AXLES[0], WHEEL + 0.055, -0.2], [AXLES[0], WHEEL + 0.05, -TRACK], [AXLES[0], WHEEL - 0.1, -TRACK], [AXLES[0], 0.02, -TRACK]];
/** Places of the first bend of these in the way through the tram: cable, coils, way home. */
export const AT = { cable: 3, coils: 3 + CABLE.length, home: 3 + CABLE.length + COILS.length };
/** Upper end of the cable on the small house, and the way back into it from the rail. */
export const FEED: P3[] = [[0, 1.1, 1.95], [0, 1.9, 1.95], [0, 4.62, 1.95]];
export const BACK: P3[] = [[0, -0.03, -TRACK], [0, -0.1, -0.35], [0, -0.1, 1.2], [0, -0.08, 1.8], [0, 0.5, 1.95]];

const between = (a: P3, b: P3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** A way through points, walked by length. Points outside the way are at its ends. */
export class Way {
  readonly ends: number[] = [0];
  constructor(readonly points: P3[]) {
    for (let i = 1; i < points.length; i++) this.ends.push(this.ends[i - 1] + between(points[i - 1], points[i]));
  }
  get long(): number {
    return this.ends[this.ends.length - 1];
  }
  at(s: number): P3 {
    const { points, ends } = this;
    let i = 1;
    while (i < ends.length - 1 && s > ends[i]) i++;
    const t = clamp((s - ends[i - 1]) / (ends[i] - ends[i - 1] || 1));
    return [0, 1, 2].map((c) => mix(points[i - 1][c], points[i][c], t)) as P3;
  }
}
/** The whole way round as it is now, in two parts: `there` ends in the strip of the pantograph, `through` begins there. */
export function ways(t: Tram): { there: Way; through: Way; house: number } {
  const house = passes(HOUSE, t.pos);
  const { knee, head } = reachFor(t.high);
  const from = clamp(house, -EDGE, EDGE);
  const steps = Math.max(1, Math.ceil(Math.abs(PANTO.x - from) / 0.5));
  const wire = Array.from({ length: steps + 1 }, (_, i): P3 => {
    const x = mix(from, PANTO.x, i / steps);
    const [y, z] = wireAt(x, t.pos);
    return [x, y + 0.01, z];
  });
  const seen = Math.abs(house) < EDGE;
  const strip: P3 = [PANTO.x + head[0], PANTO.y + t.high - 0.01, 0];
  const there = new Way([...(seen ? FEED.map(([x, y, z]): P3 => [x + house, y, z]) : []), ...wire]);
  const through = new Way([
    wire[wire.length - 1], strip, [PANTO.x + knee[0], PANTO.y + knee[1], 0], ...CABLE, ...COILS, ...HOMEWARD, [from, 0.02, -TRACK],
    ...(seen ? BACK.map(([x, y, z]): P3 => [x + house, y, z]) : []),
  ]);
  return { there, through, house };
}
/** The ride goes this way, slower where there is more to see: share of the ride, and how far along the way that is. */
export const STOPS = { feed: 0.12, strip: 0.28, box: 0.4, motor: 0.55, round: 0.72, axle: 0.78, rail: 0.86 };
export function rideAt(s: number): { tram: Tram; at: P3; way: number } {
  const tram = new Tram();
  tram.up = true;
  // The tram only just begins to move when the current has reached the motor.
  tram.pos = 1.1 * clamp((s - STOPS.motor) / (1 - STOPS.motor)) ** 2;
  tram.high = tram.wire;
  const { there, through } = ways(tram);
  const { ends } = through;
  const { cable, coils, home } = AT;
  const marks = [[0, -there.long], [STOPS.feed, there.ends[FEED.length] - there.long], [STOPS.strip, 0], [STOPS.box, ends[cable + 3]], [STOPS.motor, ends[coils]], [STOPS.round, ends[home]], [STOPS.axle, ends[home + 1]], [STOPS.rail, ends[home + HOMEWARD.length - 1]], [1, through.long]];
  let i = 1;
  while (i < marks.length - 1 && s > marks[i][0]) i++;
  const way = mix(marks[i - 1][1], marks[i][1], clamp((s - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])));
  return { tram, way, at: way < 0 ? there.at(there.long + way) : through.at(way) };
}
