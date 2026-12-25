import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/** Ballpoint pen that clicks. Lengths in units of the model: 1 is about 1.5 mm of a real pen, which is thinner and has a smaller ball. `u` runs up the pen, 0 is the ball when it is out. */
export const TILT = 0.2;
export const BALL = 0.9;
/** The magnifier shows the ball this many times bigger. */
export const LENS = 11 / BALL;

// --- the clicker: a star that turns by an eighth with every click ---------------------------------------------------------------------------------------------
/** Teeth in the sleeve: 8 slanted ones, and every second notch is a deep slot. */
export const PITCH = Math.PI / 4;
/** Half a step along the slant lifts the star by this much. */
export const RISE = 1.8;
/** The ribs of the star are this wide (half, as an angle). */
export const RIB = (7 * Math.PI) / 180;
/** The tip is out when the star hangs this far down. */
export const OUT = 6;
/** Here the ribs are free of the teeth, and here the button stops. */
export const FREE = OUT + 2 * RISE + 0.1;
export const DEEP = FREE + RISE;
const STEEP = 20;
const SLANT = RISE / (PITCH / 2);
/** Lower edge of the sleeve at an angle, measured downwards like the star. The deep slots are at 0, 90, 180 and 270 degrees. */
export function edge(angle: number): number {
  const a = ((((angle - RIB) % PITCH) + PITCH) % PITCH) + RIB;
  return OUT - SLANT * (a - PITCH);
}
export const inSlot = (angle: number): boolean => {
  const a = ((angle % (2 * PITCH)) + 2 * PITCH) % (2 * PITCH);
  return Math.min(a, 2 * PITCH - a) <= RIB + 0.02;
};
/** Top of a rib, `d` away from its middle: slanted like the teeth. */
export const ribTop = (star: number, d: number): number => star - SLANT * d;

/** Lower edge of the button, measured from its middle position: slanted teeth that push the star down and round, and a steep way back. */
export function teeth(angle: number): number {
  const a = ((((angle + RIB) % PITCH) + PITCH) % PITCH) - RIB;
  return Math.max(-SLANT * a, STEEP * (a - PITCH / 2 - RIB) - RISE - SLANT * RIB);
}

/** The thumb presses the button in by `d`: how far down the star hangs, and how far it has turned in this click. */
export const pressed = (d: number): { down: number; turned: number } => ({ down: Math.min(d, FREE), turned: (Math.max(0, d - FREE) / RISE) * (PITCH / 2) });

/** The spring pushes the star back up to `down`: its ribs slide along the sleeve. Where is the button now? */
export function released(down: number): { press: number; turned: number } {
  if (down >= OUT + RISE) return { press: down + RISE, turned: PITCH / 2 };
  if (down <= OUT) return { press: down, turned: PITCH };
  const on = (OUT + RISE - down) / SLANT;
  return { press: Math.max(OUT, down + RISE - STEEP * on), turned: PITCH / 2 + on };
}

// --- what is written ----------------------------------------------------------------------------------------------------------------------------------------------
const LOOPS = 5;
const course = (t: number): P2 => {
  const a = t * LOOPS * 2 * Math.PI;
  return [66 - 50 * t - 7 * Math.sin(a), -13 + 12 * (1 - Math.cos(a)) * 0.5 * 1.9 - 8];
};
const TABLE = ((): { x: number; z: number; s: number }[] => {
  const n = 1500;
  let s = 0;
  return Array.from({ length: n + 1 }, (_, i) => {
    const [x, z] = course(i / n);
    if (i) {
      const [a, b] = course((i - 1) / n);
      s += Math.hypot(x - a, z - b);
    }
    return { x, z, s };
  });
})();
/** Length of the whole line. */
export const LONG = TABLE[TABLE.length - 1].s;
export function penAt(s: number): P2 {
  let [a, b] = [0, TABLE.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (TABLE[m].s > s) b = m;
    else a = m;
  }
  const t = clamp((s - TABLE[a].s) / (TABLE[b].s - TABLE[a].s));
  return [mix(TABLE[a].x, TABLE[b].x, t), mix(TABLE[a].z, TABLE[b].z, t)];
}

// --- ball, ink and paper --------------------------------------------------------------------------------------------------------------------------------------------
/** The line is kept in pieces this long. */
export const GRAIN = 0.05;
export const GRAINS = Math.ceil(LONG / GRAIN) + 1;
export const BINS = 72;
/** The socket holds the ball down to this angle, measured from the top. */
export const LIP = (118 * Math.PI) / 180;
const SPEED = 26;
const HOVER = 6;

export class Pen {
  on = false;
  /** Finished clicks. Odd: the tip is out. */
  clicks = 0;
  /** How far the button is pressed in, how far down the star hangs, and what the thumb does right now. */
  press = 0;
  down = 0;
  thumb: 'rest' | 'down' | 'hold' | 'up' = 'rest';
  held = 0;
  waiting = false;
  /** Heard twice with every click. */
  knocks = 0;
  /** How high the hand holds the pen above the paper. */
  lift = HOVER;
  /** Place on the line, and where the hand wants to be. */
  s = 0;
  want = 0;
  /** Turn of the ball. */
  roll = 0;
  stuck = false;
  /** The old sheet on its way off the pad, 0 to 1. 0 means that nothing moves. */
  sheet = 0;
  /** Ink on the paper, scratches of a stuck ball, and ink round the ball, 0 to 1. */
  readonly line = new Float32Array(GRAINS);
  readonly scratch = new Float32Array(GRAINS);
  readonly film = new Float32Array(BINS).fill(1);

  /** Turn of the star. */
  get angle(): number {
    return this.clicks * PITCH + (this.thumb === 'rest' ? 0 : this.thumb === 'up' ? released(this.down).turned : pressed(this.press).turned);
  }
  get out(): boolean {
    return this.clicks % 2 === 1;
  }
  get writes(): boolean {
    return this.lift === 0;
  }
  get calm(): boolean {
    return this.thumb === 'rest' && !this.waiting && !this.sheet && this.lift === this.height && this.s === this.want;
  }
  private get height(): number {
    return this.on && this.out && this.thumb === 'rest' && !this.waiting && !this.sheet ? 0 : HOVER;
  }
  click(): void {
    this.waiting = true;
  }
  /** Bring the tip out or in. A click that is still on its way counts. */
  aim(out: boolean): void {
    const clicks = this.clicks + (this.thumb === 'rest' ? 0 : 1) + (this.waiting ? 1 : 0);
    if ((clicks % 2 === 1) !== out) this.waiting = !this.waiting;
  }
  /** A new sheet: the hand lifts the pen, goes back to the start, and the old sheet is pulled away. */
  blank(): void {
    if (!this.sheet) this.sheet = 1e-6;
    this.want = 0;
  }
  /** The place on the ball that points to `angle` (0 is up, and it counts towards the side where the pen goes). */
  binAt(angle: number): number {
    const a = (angle - this.roll) / (2 * Math.PI);
    return Math.floor((a - Math.floor(a)) * BINS) % BINS;
  }

  step(dt: number): void {
    this.lift += clamp(this.height - this.lift, -45 * dt, 45 * dt);
    if (Math.abs(this.lift - this.height) < 1e-6) this.lift = this.height;
    if (this.thumb === 'rest' && this.waiting && this.lift >= HOVER * 0.75) {
      this.waiting = false;
      this.thumb = 'down';
    }
    if (this.thumb === 'down') {
      const before = this.press;
      this.press = Math.min(DEEP, this.press + 42 * dt);
      this.down = pressed(this.press).down;
      if (before <= FREE && this.press > FREE) this.knocks++;
      if (this.press === DEEP) [this.thumb, this.held] = ['hold', 0.14];
    } else if (this.thumb === 'hold') {
      this.held -= dt;
      if (this.held <= 0) this.thumb = 'up';
    } else if (this.thumb === 'up') {
      // The spring pushes it back.
      const end = this.clicks % 2 ? 0 : OUT;
      this.down = Math.max(end, this.down - 30 * dt);
      this.press = released(this.down).press;
      if (this.down === end) {
        this.thumb = 'rest';
        this.clicks++;
        this.knocks++;
      }
    }
    if (this.sheet && this.lift > HOVER * 0.5) {
      this.sheet = Math.min(1, this.sheet + 0.9 * dt);
      if (this.sheet === 1 && this.s === 0) {
        this.sheet = 0;
        this.line.fill(0);
        this.scratch.fill(0);
      }
    }
    // Hovering, the hand moves the pen as well, but nothing is written.
    const fast = this.sheet ? 8 * SPEED : SPEED;
    if (this.lift === this.height || !this.out) this.move(clamp(this.want - this.s, -fast * dt, fast * dt));
  }

  /** Moves the pen along its line. On the paper the ball rolls, takes ink from the socket and leaves it on the paper. */
  move(way: number): void {
    const parts = Math.max(1, Math.ceil(Math.abs(way) / (GRAIN / 2)));
    for (let i = 0; i < parts; i++) {
      this.s = clamp(this.s + way / parts, 0, LONG);
      if (!this.writes || way === 0) continue;
      if (!this.stuck) this.roll += way / parts / BALL;
      const below = this.binAt(Math.PI);
      const gives = this.film[below] * (1 - Math.exp(-Math.abs(way / parts) / 0.05));
      this.film[below] -= gives;
      const place = Math.round(this.s / GRAIN);
      this.line[place] = Math.max(this.line[place], clamp(gives * 7));
      if (this.stuck) this.scratch[place] = 1;
      if (!this.stuck) for (let k = 0; k < BINS; k += 4) this.refill(k + (i % 4));
    }
    if (Math.abs(this.want - this.s) < 1e-6) this.s = this.want;
  }
  private refill(bin: number): void {
    const a = ((bin + 0.5) / BINS) * 2 * Math.PI + this.roll;
    const from = Math.abs(a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI); // from the top, 0 to pi
    if (from < LIP) this.film[bin] = Math.min(1, this.film[bin] + 0.5);
  }
}

// --- the ride: a drop of ink ----------------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { tip: 0.3, lens: 0.42, ball: 0.62, paper: 0.82 };
const RIDE_S = LONG * 0.42;
/** So far the drop is carried away on the paper of the magnifier. */
const DRY = 15;
/** State of the pen for a place on the ride. */
export function rideAt(t: number, knocks = 0): Pen {
  const pen = new Pen();
  Object.assign(pen, { on: true, clicks: 1, press: OUT, down: OUT, lift: 0, knocks });
  const rolled = clamp((t - RIDE.ball) / (RIDE.paper - RIDE.ball)) * Math.PI * BALL + clamp((t - RIDE.paper) / (1 - RIDE.paper)) * (DRY / LENS);
  pen.s = pen.want = RIDE_S + rolled;
  pen.roll = pen.s / BALL;
  for (let i = 0; i * GRAIN <= pen.s; i++) pen.line[i] = 1;
  for (let k = 0; k < BINS; k++) {
    const a = ((k + 0.5) / BINS) * 2 * Math.PI + pen.roll;
    const turn = a / (2 * Math.PI);
    pen.film[k] = turn - Math.floor(turn) < 0.5 || (turn - Math.floor(turn)) * 2 * Math.PI > 2 * Math.PI - LIP ? 1 : 0.1;
  }
  return pen;
}
/** Where the drop is: up the pen, above the paper in the big tip, round the ball, or along the paper in the magnifier. */
export type Place = { in: 'pen'; u: number } | { in: 'air'; t: number } | { in: 'tip'; v: number } | { in: 'ball'; angle: number } | { in: 'paper'; way: number };
export function dropAt(t: number): Place {
  if (t < RIDE.tip) return { in: 'pen', u: mix(47, 5, smooth(0, RIDE.tip, t)) };
  if (t < RIDE.lens) return { in: 'air', t: smooth(RIDE.tip, RIDE.lens, t) };
  if (t < RIDE.ball) return { in: 'tip', v: mix(34, 23, (t - RIDE.lens) / (RIDE.ball - RIDE.lens)) };
  if (t < RIDE.paper) return { in: 'ball', angle: ((t - RIDE.ball) / (RIDE.paper - RIDE.ball)) * Math.PI };
  return { in: 'paper', way: ((t - RIDE.paper) / (1 - RIDE.paper)) * DRY };
}
