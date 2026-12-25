import { clamp, smooth } from '../../engine/opening';

/**
 * A traffic light for cars and walkers, worked by a drum of cam discs as it was done before computers.
 * Seconds, turns of the drum, centimetres of the model road.
 */
/** One turn of the drum takes so long. */
export const ROUND = 24;
export type Lamp = 'autoRot' | 'autoGelb' | 'autoGruen' | 'fussRot' | 'fussGruen';
export const LAMPS: Lamp[] = ['autoRot', 'autoGelb', 'autoGruen', 'fussRot', 'fussGruen'];
/** When each disc is raised, in seconds of the round. A round begins and ends at rest: cars go, walkers wait. */
export const CAMS: Record<Lamp, [number, number][]> = {
  autoGruen: [[22, ROUND + 2]],
  autoGelb: [[2, 5], [21, 22]],
  autoRot: [[5, 22]],
  fussRot: [[15, ROUND + 7]],
  fussGruen: [[7, 15]],
};
/** Radius of a disc, how much higher the raised part is, and how long the slope between them (seconds of the round). */
export const DISC = { r: 10.4, high: 1.7, slope: 0.3 };
/** The disc of the drum that keeps the motor running until it is home again: raised everywhere but at rest. */
export const HOME: [number, number][] = [[0.35, ROUND - 0.05]];

/** How high the disc stands under the lever at this second of the round, 0 to 1. Half way up the contact closes. */
export function height(raised: [number, number][], second: number): number {
  const half = DISC.slope / 2;
  let best = 0;
  for (const [from, to] of raised)
    for (const s of [second - ROUND, second, second + ROUND]) best = Math.max(best, smooth(from - half, from + half, s) * (1 - smooth(to - half, to + half, s)));
  return best;
}
export const closed = (raised: [number, number][], second: number): boolean => height(raised, second) > 0.5;

/** The motor turns this much faster than the drum. Its shaft has a star with four points that makes the yellow light flash. */
export const TEETH = { motor: 12, drum: 72 };
export const STAR = 4;
export const motorTurn = (round: number): number => (-round * TEETH.drum) / TEETH.motor;
/** In the experiment the disc for the walkers' green has slipped by so many seconds. */
export const SLIP = 6;

// --- road ----------------------------------------------------------------------------------------------------------------------------------------------------------------
/** Middle of the lane: a ring with round corners. The cars go away from the viewer on the left side of the picture. */
export const RING = { x0: -100, x1: 50, z0: -50, z1: 52, r: 26 };
const STRAIGHT = { z: RING.z1 - RING.z0 - 2 * RING.r, x: RING.x1 - RING.x0 - 2 * RING.r };
const BEND = (Math.PI / 2) * RING.r;
export const LAP = 2 * (STRAIGHT.z + STRAIGHT.x) + 4 * BEND;
/** Place and direction on the ring, `s` from the beginning of the left straight. */
export function lane(s: number): { x: number; z: number; way: number } {
  const { x0, x1, z0, z1, r } = RING;
  let rest = ((s % LAP) + LAP) % LAP;
  const legs: [number, (t: number) => { x: number; z: number; way: number }][] = [
    [STRAIGHT.z, (t) => ({ x: x1, z: z0 + r + t, way: Math.PI / 2 })],
    [BEND, (t) => ((a) => ({ x: x1 - r + r * Math.cos(a), z: z1 - r + r * Math.sin(a), way: Math.PI / 2 + a }))(t / r)],
    [STRAIGHT.x, (t) => ({ x: x1 - r - t, z: z1, way: Math.PI })],
    [BEND, (t) => ((a) => ({ x: x0 + r - r * Math.sin(a), z: z1 - r + r * Math.cos(a), way: Math.PI + a }))(t / r)],
    [STRAIGHT.z, (t) => ({ x: x0, z: z1 - r - t, way: 1.5 * Math.PI })],
    [BEND, (t) => ((a) => ({ x: x0 + r - r * Math.cos(a), z: z0 + r - r * Math.sin(a), way: 1.5 * Math.PI + a }))(t / r)],
    [STRAIGHT.x, (t) => ({ x: x0 + r + t, z: z0, way: 2 * Math.PI })],
    [BEND, (t) => ((a) => ({ x: x1 - r + r * Math.sin(a), z: z0 + r - r * Math.cos(a), way: 2 * Math.PI + a }))(t / r)],
  ];
  for (const [long, at] of legs) {
    if (rest <= long) return at(rest);
    rest -= long;
  }
  return legs[0][1](0);
}
/** On the lane: the line where cars stop, and the crossing. */
export const LINE = 12;
export const CROSSING = { from: 20, to: 40 };
export const CAR = { long: 22, gap: 6, fast: 44, careful: 17, pull: 40, brake: 70 };
/** The figure walks from one side to the other. */
export const WALK = { from: 86, to: 20, speed: 11, wait: 0.7 };
const WIDTH = 13;

export interface Car {
  /** Front of the car, centimetres driven. */
  s: number;
  v: number;
}
const glowing = (now: number, wish: number, dt: number): number => (Math.abs(wish - now) < 0.004 ? wish : wish + (now - wish) * Math.exp(-dt / 0.07));

export class Crossing {
  on = false;
  /** Second of the round, and all turns of the drum so far. */
  round = 0;
  turns = 0;
  /** Somebody has pressed. The lamp in the button shines until green comes. */
  asked = false;
  /** Longer than this at rest, so that the cars get their turn. */
  rest = 9;
  /** Second by which the walkers' green disc has slipped. */
  slip = 0;
  /** Guard: 0 up, 1 pulled down. Once down it stays there. */
  bar = 0;
  caught = false;
  light: Record<Lamp, number> = { autoRot: 0, autoGelb: 0, autoGruen: 0, fussRot: 0, fussGruen: 0 };
  cars: Car[] = [{ s: LINE - 6, v: 0 }, { s: LINE - 6 - 130, v: 0 }, { s: LINE - 6 - 265, v: 0 }];
  /** The figure: 0 on the left side, 1 at the mast. */
  walker = { at: 0, to: 0, waits: 0, steps: 0 };
  flash = 0;
  /** Set while a hand turns the drum: where it should go. */
  hand: number | null = null;

  /** Is this contact closed right now? */
  contact(lamp: Lamp): boolean {
    return closed(CAMS[lamp], this.round + (lamp === 'fussGruen' ? this.slip : 0));
  }
  get flashing(): boolean {
    return Math.cos(2 * Math.PI * STAR * motorTurn(this.turns)) > 0;
  }
  /** Does current flow through this lamp? */
  burns(lamp: Lamp): boolean {
    if (!this.on) return false;
    if (this.caught) return lamp === 'autoGelb' && this.flashing;
    return this.contact(lamp);
  }
  get running(): boolean {
    // The last bit it coasts into the notch.
    return this.on && this.hand === null && (this.caught || closed(HOME, this.round) || this.round > ROUND - 0.4 || (this.asked && this.rest > 3));
  }
  get crossing(): boolean {
    return this.walker.at !== this.walker.to;
  }
  get calm(): boolean {
    return !this.on && this.hand === null && LAMPS.every((l) => this.light[l] === 0) && this.cars.every((c) => c.v === 0) && (this.bar === 0 || this.bar === 1);
  }

  press(): void {
    if (this.on) this.asked = true;
  }
  /** `turns` of the drum, as the hand wants it; NaN lets go. */
  turn(turns: number): void {
    this.hand = Number.isNaN(turns) ? null : turns;
  }
  trouble(on: boolean): void {
    this.slip = on ? SLIP : 0;
    this.caught = false;
    this.bar = 0;
    this.rest = 1.5;
    this.asked = on;
    // Afterwards it begins with red for everybody.
    this.set(on ? 0 : 15.6);
  }
  private set(second: number): void {
    this.turns += second / ROUND - this.round / ROUND;
    this.round = second;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }
  private tick(dt: number): void {
    let by = this.running ? dt / ROUND : 0;
    if (this.hand !== null) by = clamp(this.hand - this.turns, -0.25 * dt, 0.25 * dt);
    const before = this.round;
    this.turns += by;
    this.round = (((before + by * ROUND) % ROUND) + ROUND) % ROUND;
    // Home again: the notch in the last disc stops the motor.
    if (by > 0 && this.hand === null && !this.caught && this.round < before) {
      this.set(0);
      this.rest = 0;
    }
    if (by === 0) this.rest += dt;

    // Each green pulls at the bar with one magnet. Only both together are stronger than the spring.
    const both = this.on && !this.caught && this.contact('autoGruen') && this.contact('fussGruen');
    this.bar = clamp(this.bar + (this.caught || both ? 1 : -1) * (dt / 0.14));
    if (this.bar === 1) this.caught = true;

    for (const l of LAMPS) this.light[l] = glowing(this.light[l], this.burns(l) ? 1 : 0, dt);
    if (this.burns('fussGruen')) this.asked = false;
    this.walk(dt);
    this.drive(dt);
  }
  private walk(dt: number): void {
    const w = this.walker;
    if (!this.on) return;
    if (this.crossing) {
      const step = (WALK.speed * dt) / (WALK.from - WALK.to);
      w.at = Math.abs(w.to - w.at) <= step ? w.to : w.at + Math.sign(w.to - w.at) * step;
      w.steps += dt;
      if (w.at === w.to) w.waits = -20;
      return;
    }
    // One crossing for each green.
    if (!this.burns('fussGruen')) w.waits = 0;
    else if (w.waits >= 0) {
      w.waits += dt;
      if (w.waits > WALK.wait) w.to = 1 - w.to;
    }
  }
  /** Where the figure is, across the lane. */
  get place(): number {
    return WALK.from + (WALK.to - WALK.from) * this.walker.at;
  }
  private drive(dt: number): void {
    const { long, gap, fast, careful, pull, brake } = CAR;
    const free = this.on && !this.caught && this.burns('autoGruen');
    const inTheWay = this.crossing && Math.abs(this.place - RING.x1) < WIDTH + 16;
    this.cars.forEach((car, i) => {
      const ahead = this.cars[(i + this.cars.length - 1) % this.cars.length];
      let way = (((ahead.s - long - gap - car.s) % LAP) + LAP) % LAP;
      const stops = (car.v * car.v) / 2 / brake;
      const line = (((LINE - car.s) % LAP) + LAP) % LAP;
      // Too close to stop when yellow comes: go on. Everybody else waits at the line.
      const must = this.caught ? inTheWay : !free;
      if (must && line >= stops - 0.5 && line < LAP - 1) way = Math.min(way, line);
      const near = line < 60 || line > LAP - 40;
      const most = !this.on ? 0 : this.caught && near ? careful : fast;
      const wish = Math.min(most, Math.sqrt(2 * brake * Math.max(0, way - 0.4) * 0.8));
      car.v = car.v < wish ? Math.min(wish, car.v + pull * dt) : Math.max(wish, car.v - brake * 1.3 * dt);
      if (car.v < 0.25 && wish < 0.3) car.v = 0;
      car.s += car.v * dt;
    });
  }
  /** Is a car on the crossing? */
  get carsOnCrossing(): number {
    return this.cars.filter((c) => {
      const s = ((c.s % LAP) + LAP) % LAP;
      return s > CROSSING.from && s - CAR.long < CROSSING.to;
    }).length;
  }
}

// --- the ride: the current, from the button to the green lamp -----------------------------------------------------------------------------------------------------------
export const RIDE = { motor: 0.2, disc: 0.42, mast: 0.68, bulb: 0.86 };
/** Second of the round that belongs to a place on the way: the drum turns until green for walkers is up. */
export const rideRound = (s: number): number => 9.5 * smooth(RIDE.motor - 0.02, RIDE.disc - 0.03, s);
