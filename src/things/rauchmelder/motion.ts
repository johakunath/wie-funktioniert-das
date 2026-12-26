import type { P2, P3 } from '../../engine/kit';

/** A smoke alarm that listens with light. Centimetres; the ceiling lies at 0, everything hangs below it. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => clamp(t) ** 2 * (3 - 2 * clamp(t));

/** Dark chamber in the middle: its radius, roof and floor. */
export const ROOM = { r: 5.2, roof: -2.9, floor: -7.4 };
/** Two rows of baffles, each turned against the way in: radius of the row and turn out of the straight way in. */
export const BAFFLES = { count: 36, long: 1.55, rows: [[6.75, 0.95], [5.75, -0.95]] };
/** Can one look from outside to the point (x, z) in the chamber, along a straight line in direction `a`? */
export function through(x: number, z: number, a: number): boolean {
  const [dx, dz] = [Math.cos(a), Math.sin(a)];
  for (const [r, tilt] of BAFFLES.rows)
    for (let i = 0; i < BAFFLES.count; i++) {
      const w = ((i + 0.5) / BAFFLES.count) * 2 * Math.PI;
      const [ux, uz] = [Math.cos(w - tilt), Math.sin(w - tilt)];
      const [cx, cz] = [r * Math.cos(w) - x, r * Math.sin(w) - z];
      const det = dx * uz - dz * ux;
      if (Math.abs(det) < 1e-9) continue;
      const far = (cx * uz - cz * ux) / det;
      const along = (cx * dz - cz * dx) / det;
      if (far > 0 && Math.abs(along) <= BAFFLES.long / 2) return false;
    }
  return true;
}
/** Outer radius of the housing. */
export const CASE = 8;
export const LAMP: P2 = [-4.3, -3.9];
export const EYE: P2 = [4.3, -3.9];
/** Here the line of the lamp and the line of the eye meet. */
export const MEET: P2 = [0, -5.4];
/** Lower edge of the wall between the lamp and the eye. */
export const WALL = -4.35;
/** Half width of the beam at the lamp and where it meets the line of the eye. */
export const BEAM = { from: 0.35, to: 0.75 };
export const PAN = -19.6;

/** Does a straight line from a to b run into the wall in the middle? */
export function blocked(a: P2, b: P2): boolean {
  const y = a[1] + ((b[1] - a[1]) * (0 - a[0])) / (b[0] - a[0]);
  return y > WALL;
}
/** By how much light must turn to get from the lamp by way of the middle into the eye. */
export const TURN = Math.PI - Math.acos(((LAMP[0] - MEET[0]) * (EYE[0] - MEET[0]) + (LAMP[1] - MEET[1]) * (EYE[1] - MEET[1])) / (Math.hypot(LAMP[0] - MEET[0], LAMP[1] - MEET[1]) * Math.hypot(EYE[0] - MEET[0], EYE[1] - MEET[1])));
/** Where the beam ends if nothing is in its way. */
export const END: P2 = [ROOM.r, LAMP[1] + ((MEET[1] - LAMP[1]) * (ROOM.r - LAMP[0])) / (MEET[0] - LAMP[0])];

/** Is a grain at this place in the light? */
export function inBeam([x, y, z]: P3): boolean {
  const [dx, dy] = [MEET[0] - LAMP[0], MEET[1] - LAMP[1]];
  const long = Math.hypot(dx, dy);
  const along = ((x - LAMP[0]) * dx + (y - LAMP[1]) * dy) / long;
  if (along < 0 || x > ROOM.r) return false;
  const off = Math.hypot(((x - LAMP[0]) * dy - (y - LAMP[1]) * dx) / long, z);
  return off < mix(BEAM.from, BEAM.to, along / long);
}

export const GRAINS = 340;
/** One in so many goes into the chamber, the others pass by. */
const INSIDE = 0.45;
/** Seconds: up to the alarm, round its edge, and then either slowly through the chamber or along the ceiling. */
export const WAY = { up: 1.7, round: 1, rest: 7 };
export const LIFE = WAY.up + WAY.round + WAY.rest;
/** One burnt pancake smokes for so long, with so many grains a second. */
export const PUFF = { long: 4.5, rate: 60 };
/** The lamp flashes once in this time. In reality it waits longer in between. */
export const FLASH = { every: 0.9, long: 0.45 };
/** Light that reaches the eye: a little always, from the walls, and more with every grain in the chamber. */
export const SEEN = { dark: 0.08, each: 0.018, alarm: 0.5, quiet: 0.3 };
export const HORN = { hz: 3100, on: 0.32, every: 0.6, test: 1.7 };
export const FAN = { swing: 0.5, quick: 3.5 };

/** The same dice on every tablet. */
const dice = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export class Smoke {
  /** Age of every grain in seconds, below 0: not there. */
  readonly age = new Float32Array(GRAINS).fill(-1);
  /** How far the wind has carried it. */
  readonly blown = new Float32Array(GRAINS);
  private readonly roll = new Uint32Array(GRAINS);
  private next = 0;
  private due = 0;
  private born = 0;

  enters = (i: number): boolean => dice(this.roll[i], 1) < INSIDE;

  /** Where grain i is. */
  at(i: number): P3 {
    const [n, a] = [this.roll[i], this.age[i]];
    const turn = dice(n, 2) * 2 * Math.PI;
    const wide = Math.sqrt(dice(n, 3));
    let r: number;
    let y: number;
    if (a < WAY.up) {
      const u = a / WAY.up;
      r = wide * mix(3.6, 5.5, u);
      y = mix(PAN, -10.8, u);
    } else if (a < WAY.up + WAY.round) {
      const u = (a - WAY.up) / WAY.round;
      r = mix(wide * 5.5, 9.2, ease(u * 1.3));
      y = mix(-10.8, this.enters(i) ? mix(-7, -3.4, dice(n, 4)) : -7, ease(u * 1.3 - 0.3));
    } else {
      const u = (a - WAY.up - WAY.round) / WAY.rest;
      if (this.enters(i)) {
        // Slowly between the baffles and right through the chamber.
        const across = mix(9.2, -9.2, clamp(u));
        const side = (dice(n, 5) - 0.5) * 4;
        const h = mix(-7, -3.4, dice(n, 4)) + 0.35 * Math.sin(a * 1.3 + n);
        return [across * Math.cos(turn) - side * Math.sin(turn) + this.blown[i], h, across * Math.sin(turn) + side * Math.cos(turn)];
      }
      r = 9.2 + 1.2 * ease(u * 3) + 5 * ease(u * 1.6 - 0.5);
      y = mix(-7, -0.7 - 1.2 * dice(n, 6), ease(u * 2.6));
    }
    const sway = 0.35 * Math.sin(a * 2.1 + n);
    return [r * Math.cos(turn) + sway + this.blown[i], y, r * Math.sin(turn) + sway];
  }

  /** Is it in the dark chamber? */
  inside(i: number): boolean {
    if (this.age[i] < 0) return false;
    const [x, y, z] = this.at(i);
    return Math.hypot(x, z) < ROOM.r && y < ROOM.roof && y > ROOM.floor;
  }

  /** How well it can be seen: it comes and goes softly. */
  strength(i: number): number {
    const a = this.age[i];
    return a < 0 ? 0 : clamp(a / 0.5) * clamp((LIFE - a) / 2) * clamp((13 - Math.abs(this.blown[i])) / 5);
  }

  get within(): number {
    let n = 0;
    for (let i = 0; i < GRAINS; i++) if (this.inside(i)) n += this.strength(i);
    return n;
  }
  get empty(): boolean {
    return this.age.every((a) => a < 0);
  }

  step(dt: number, rate: number, wind: number): void {
    for (let i = 0; i < GRAINS; i++) {
      if (this.age[i] < 0) continue;
      this.age[i] += dt;
      this.blown[i] -= wind * dt * (this.age[i] > WAY.up ? 1 : 0.7);
      if (this.age[i] > LIFE || this.blown[i] < -13) this.age[i] = -1;
    }
    this.due += rate * dt;
    while (this.due >= 1) {
      this.due--;
      const i = this.next;
      this.next = (i + 1) % GRAINS;
      if (this.age[i] >= 0) continue;
      this.age[i] = 0;
      this.blown[i] = 0;
      this.roll[i] = ++this.born;
    }
    if (!rate) this.due = 0;
  }
}

export class Alarm {
  readonly smoke = new Smoke();
  /** Battery in, so it looks out for smoke. */
  on = false;
  /** Seconds the pan goes on smoking. */
  puff = 0;
  /** Only water in the pan: it steams. For the light that is the same. */
  steam = false;
  /** The fan of cardboard: where the hand wants it, and where it is. */
  goal = 0.5;
  fan = 0.5;
  /** Speed of the air, centimetres in a second. */
  wind = 0;
  clock = 0;
  /** Light that fell into the eye at the last flash. */
  seen = SEEN.dark;
  alarm = false;
  /** Seconds since the alarm began. */
  loud = 0;
  /** Seconds the test still lasts. */
  test = 0;
  private hits = 0;

  get lit(): boolean {
    return this.on && this.clock < FLASH.long;
  }
  /** What the eye would see now. */
  get light(): number {
    return SEEN.dark + SEEN.each * this.smoke.within;
  }
  get calls(): boolean {
    return this.on && (this.alarm || this.test > 0);
  }
  get beeps(): boolean {
    return this.calls && this.loud % HORN.every < HORN.on;
  }
  get calm(): boolean {
    return !this.on && this.puff <= 0 && this.smoke.empty && Math.abs(this.fan - this.goal) < 1e-3 && this.wind < 0.05;
  }

  burn(): void {
    this.puff = PUFF.long;
  }
  press(): void {
    if (!this.on) return;
    if (!this.calls) this.loud = 0;
    this.test = HORN.test;
  }
  off(): void {
    this.on = this.alarm = false;
    this.test = this.puff = this.clock = this.hits = 0;
    this.seen = SEEN.dark;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.02));
    for (let i = 0; i < n; i++) this.small(dt / n);
  }
  private small(dt: number): void {
    const was = this.fan;
    this.fan += clamp(this.goal - this.fan, -4 * dt, 4 * dt);
    const push = (Math.abs(this.fan - was) / dt) * FAN.quick;
    this.wind += (push - this.wind) * clamp(dt * (push > this.wind ? 8 : 1.2));
    this.smoke.step(dt, this.puff > 0 ? PUFF.rate : 0, this.wind);
    this.puff = Math.max(0, this.puff - dt);
    if (!this.on) return;
    if (this.calls) this.loud += dt;
    this.test = Math.max(0, this.test - dt);
    const before = this.clock;
    this.clock = (this.clock + dt) % FLASH.every;
    if (before < FLASH.long && this.clock >= FLASH.long) this.read();
  }

  /** At the end of a flash. One speck of dust must not wake the house: two flashes in a row have to say the same. */
  private read(): void {
    this.seen = this.light;
    const other = this.alarm ? this.seen < SEEN.quiet : this.seen > SEEN.alarm;
    this.hits = other ? this.hits + 1 : 0;
    if (this.hits < 2) return;
    this.hits = 0;
    this.alarm = !this.alarm;
    if (this.alarm && this.test <= 0) this.loud = 0;
  }
}
