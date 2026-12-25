import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A tap with one lever for a washbasin. Centimetres, seconds, millilitres, degrees Celsius.
 * x points along the spout, z away from the viewer. The person washing hands stands in front of the spout: warm is on their left, at z above 0.
 * The top of the basin is at height 0.
 */
export const HEIGHT = { chamber: 2.6, spout: 5.4, seat: 7.3, base: 8.0, fixed: 8.55, hollow: 8.95, moving: 9.2, pivot: 10.8 };
export const SPOUT = { x: 11.1, y: 3.9 };

// --- the two discs --------------------------------------------------------------------------------------------------------------------------------------------
/** Openings in the lower disc: cold and warm are pieces of a ring, in the middle is the way out. */
export const PORT = { inner: 0.7, outer: 1.25, from: (7 * Math.PI) / 180, to: (60 * Math.PI) / 180 };
export const OUTLET = 0.42;
/** Hollow in the bottom of the upper disc: round, and drawn out towards the back. */
export const HOLLOW = { r: 0.62, back: 0.5 };
export const DISC = { fixed: 1.95, moving: 1.63 };
/** The lever pushes the upper disc so far, and turns it so far to each side. */
export const SHIFT = 0.6;
export const SWING = (55 * Math.PI) / 180;
export const ARM = HEIGHT.pivot - 9.4;

export const inPort = (x: number, z: number, side: number): boolean => {
  const r = Math.hypot(x, z);
  const a = side * Math.atan2(z, x);
  return r > PORT.inner && r < PORT.outer && a > PORT.from && a < PORT.to;
};
/** Is this place of the lower disc under the hollow? The upper disc is pushed by `s` in direction `turn` and turned along with it. */
export function inHollow(x: number, z: number, s: number, turn: number): boolean {
  const [c, k] = [Math.cos(turn), Math.sin(turn)];
  const along = x * c + z * k - s;
  const across = -x * k + z * c;
  return Math.hypot(along - clamp(along, -HOLLOW.back, 0), across) < HOLLOW.r;
}
const CELLS: { x: number; z: number; side: number; area: number }[] = [];
for (const side of [-1, 1])
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 40; j++) {
      const [r, a] = [mix(PORT.inner, PORT.outer, (i + 0.5) / 26), side * mix(PORT.from, PORT.to, (j + 0.5) / 40)];
      CELLS.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, side, area: (r * (PORT.outer - PORT.inner) * (PORT.to - PORT.from)) / 26 / 40 });
    }
/** How much of the cold and of the warm opening is free, in square centimetres. */
export function openings(lift: number, swing: number): { cold: number; warm: number } {
  const free = { cold: 0, warm: 0 };
  for (const c of CELLS) if (inHollow(c.x, c.z, lift * SHIFT, swing * SWING)) free[c.side > 0 ? 'warm' : 'cold'] += c.area;
  return free;
}

// --- water ----------------------------------------------------------------------------------------------------------------------------------------------------------
export const COLD = 12;
export const WARM = 55;
/** Pressure in the pipe, bar. */
export const PRESSURE = 3;
/** What gets through at one bar, millilitres per second: per square centimetre of opening, through a hose, through the sieve at the end. */
const THROUGH = { opening: 0.65 * 1414, hose: 130, sieve: 80 };
const both = (a: number, b: number): number => (a > 0 ? 1 / Math.sqrt(1 / a ** 2 + 1 / b ** 2) : 0);
export interface Flow {
  cold: number;
  warm: number;
  all: number;
  degrees: number;
}
export function flowAt(lift: number, swing: number): Flow {
  const free = openings(lift, swing);
  const [c, w] = [both(free.cold * THROUGH.opening, THROUGH.hose), both(free.warm * THROUGH.opening, THROUGH.hose)];
  const sum = c + w;
  if (!sum) return { cold: 0, warm: 0, all: 0, degrees: mix(COLD, WARM, 0.5) };
  // What comes in goes out: that decides about the pressure between the discs and the sieve.
  const inside = (PRESSURE * sum ** 2) / (sum ** 2 + THROUGH.sieve ** 2);
  const push = Math.sqrt(PRESSURE - inside);
  return { cold: c * push, warm: w * push, all: sum * push, degrees: (c * COLD + w * WARM) / sum };
}
/** In the pipes everything is shown so much slower, or one would see nothing. */
export const SLOW = 14;
export const BORE = { tube: 0.38, chamber: 2.0, spout: 0.9 };

/** The falling stream gets faster and thinner: at `down` below the sieve it is so wide. */
const G = 981;
export const NOZZLE = 0.85;
export function streamRadius(flow: number, down: number): number {
  const start = Math.max(flow / (Math.PI * NOZZLE ** 2), 12);
  return Math.sqrt(flow / (Math.PI * Math.sqrt(start ** 2 + 2 * G * down)));
}

// --- the glass --------------------------------------------------------------------------------------------------------------------------------------------------------
export const GLASS = { r: 2.2, high: 8.0, floor: -8.25 };
export const FULL = Math.PI * GLASS.r ** 2 * (GLASS.high - 0.15);
export const levelOf = (ml: number): number => GLASS.floor + ml / (Math.PI * GLASS.r ** 2);

/** A grain of sand between the discs: one drop every second. A drop is a twentieth of a millilitre. */
export const DROP = 0.05;
export const LEAK = 0.05;
/** The glass fills so much faster than that, because nobody wants to wait an hour. */
export const HOUR = 60;

export class Tap {
  on = false;
  lift = 0;
  /** -1 cold, 1 warm. */
  swing = 0;
  wishLift = 0;
  wishSwing = 0;
  sand = false;
  flow: Flow = flowAt(0, 0);
  ml = 0;
  degrees = COLD;
  /** Runs over the rim, millilitres per second. */
  spill = 0;
  /** Water in the mixing chamber and in the spout keeps its warmth. */
  chamber = mix(COLD, WARM, 0.5);
  /** The stream between the sieve and the water below: how far its end and its beginning have fallen, and how fast. */
  head = { y: 0, v: 0 };
  tail = { y: 0, v: 0 };
  /** Drops: one that grows, and one that falls. */
  grows = 0;
  falls: { y: number; v: number } | null = null;
  drops = 0;
  /** Ways of the water in the pipes, for whatever swims along: cold, warm and mixed, in millilitres. */
  gone = { cold: 0, warm: 0, all: 0 };

  switch(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    if (!on) this.wishLift = 0;
    else {
      // A fresh glass each time.
      this.ml = 0;
      if (!this.sand) this.wishLift = 0.75;
    }
  }
  trouble(on: boolean): void {
    this.sand = on;
    this.wishLift = on ? 0 : this.on ? 0.75 : 0;
    this.grows = 0;
  }
  get room(): number {
    return SPOUT.y - Math.max(levelOf(this.ml), GLASS.floor);
  }
  get streams(): boolean {
    return this.head.y > this.tail.y + 0.01;
  }
  get calm(): boolean {
    return this.lift === this.wishLift && this.swing === this.wishSwing && this.flow.all === 0 && !this.streams && this.spill === 0 && !this.sand && !this.falls;
  }

  step(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) <= speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    const [lift, swing] = [this.lift, this.swing];
    this.lift = go(lift, this.wishLift, 1.5);
    this.swing = go(swing, this.wishSwing, 2.4);
    if (lift !== this.lift || swing !== this.swing) this.flow = flowAt(this.lift, this.swing);
    const { cold, warm, all, degrees } = this.flow;
    this.gone.cold += cold * dt;
    this.gone.warm += warm * dt;
    this.gone.all += all * dt;
    // What stands in the chamber is pushed on by what comes in.
    this.chamber += (degrees - this.chamber) * (1 - Math.exp((-all * dt) / 30));

    // The stream falls: its end and its beginning each like a stone.
    const room = this.room;
    const start = Math.max(all / (Math.PI * NOZZLE ** 2), 12);
    const drop = (p: { y: number; v: number }): void => {
      p.v += G * dt;
      p.y = Math.min(room, p.y + p.v * dt);
    };
    if (all > 0) {
      if (this.tail.y > 0) [this.head, this.tail] = [{ y: 0, v: start }, { y: 0, v: 0 }];
      if (this.head.y < room) drop(this.head);
      else this.head.y = room;
      this.tail = { y: 0, v: start };
    } else if (this.streams) {
      this.tail.y = Math.max(this.tail.y, 1e-3);
      drop(this.head);
      drop(this.tail);
    } else {
      this.head = { y: 0, v: 12 };
      this.tail = { y: 0, v: 0 };
    }
    const arrives = this.streams && this.head.y >= room ? Math.max(all, 20) : 0;
    this.pour(all > 0 && arrives ? all : 0, this.chamber, dt);

    // A drop hangs at the sieve until it is heavy enough.
    if (this.sand && all === 0 && !this.streams) {
      this.grows += (LEAK / DROP) * dt;
      if (this.grows >= 1) {
        this.grows -= 1;
        this.falls = { y: 0, v: 0 };
      }
    } else this.grows = 0;
    if (this.falls) {
      drop(this.falls);
      if (this.falls.y >= room) {
        this.falls = null;
        this.drops++;
        // In one go what comes in an hour's share of waiting.
        this.pour(DROP * HOUR, this.chamber, 1);
      }
    }
  }
  private pour(rate: number, degrees: number, dt: number): void {
    const more = rate * dt;
    if (more > 0) this.degrees += (degrees - this.degrees) * (more / (this.ml + more));
    this.ml += more;
    const over = Math.max(0, this.ml - FULL);
    this.ml -= over;
    this.spill = Math.abs(this.spill - over / dt) < 0.4 && !over ? 0 : mix(this.spill, over / dt, Math.min(1, dt * 5));
  }
}

// --- the ride: one drop of cold water ------------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { port: 0.26, hollow: 0.42, chamber: 0.58, sieve: 0.84 };
/** Way of the water: up the tube, over the edge between the discs, down the middle, round the tubes and out through the spout. */
export const TUBE: P2 = [Math.cos((PORT.from + PORT.to) / 2) * 0.97, Math.sin((PORT.from + PORT.to) / 2) * 0.97];
export const SPOUTWAY: P2[] = [[2.0, 5.4], [5.6, 6.15], [8.8, 6.4], [10.6, 5.85], [11.1, 4.75], [11.1, 4.2]];
export const rideLift = (s: number): number => 0.9 * smooth(-0.2, 0.1, s);
