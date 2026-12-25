import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';

/**
 * A lawn mower with a battery, and a piece of lawn. Centimetres, seconds, angles in radians.
 * It drives towards -x. Angles on the blade: 0 is behind (+x), a quarter turn is the far side (+z), half a turn is in front.
 */
/** Middle of the blade: where it starts, on the paving, and how far it gets. */
export const WAY = { from: 48, to: -54 };
/** The lawn. A strip on the near side has been mown before, so that nothing hides the new one. */
export const LAWN = { x0: -88, x1: 21, near: -31, far: 39, done: -20.4 };
/** Blade: reach, where its sharpened part starts, turns a second as drawn. In reality it is 50. */
export const BLADE = { r: 20, sharp: 11, turns: 2, real: 50 };
/** Height of the cut, lowest and highest. */
export const CUT = { low: 3, high: 7 };
/** Housing seen from above: inner radius, and between which angles it opens into the channel. */
export const DECK = { r: 23, exit: 1.05, front: 27 };
/** Channel and bag, seen from the middle of the blade. The heights go up and down with the housing. */
export const BAG = { x0: 36, x1: 82, y0: 10, y1: 40, z: 21 };
const PUSH = 17;
export const LEAVES = 4200;
export const FLYING = 150;
export const LYING = 420;
/** Litres of the bag, and how many each drawn leaf brings for every centimetre. A drawn leaf stands for very many real ones. */
export const ROOM = ((BAG.x1 - BAG.x0) * (BAG.y1 - BAG.y0) * 2 * BAG.z) / 1000;
const PER_CM = 0.0024;

const chance = (i: number, k: number): number => Math.abs((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1);

/** Tip speed of a real blade, metres a second. */
export const tipSpeed = (turns: number): number => (2 * Math.PI * BLADE.r * turns) / 100;

/** A cut piece on its way: place seen from the middle of the blade, and how long it is. */
export interface Bit {
  /** 0 not there, 1 whirls round, 2 in the channel, 3 falls into the bag. */
  state: 0 | 1 | 2 | 3;
  a: number;
  r: number;
  y: number;
  t: number;
  long: number;
  x: number;
  z: number;
  seed: number;
}

/** The way through the channel, from the edge of the housing to where the bag begins. */
export function channel(t: number, wide: number, target: { x: number; y: number; z: number }): void {
  const [x0, z0] = [DECK.r * 0.86 * Math.cos(DECK.exit), DECK.r * 0.86 * Math.sin(DECK.exit)];
  target.x = mix(x0, BAG.x0 + 1, t);
  target.y = mix(8, 24, t ** 1.3) + 2 * wide * t;
  target.z = mix(z0, 12 + 6 * wide, t);
}

export class Mower {
  readonly x = new Float32Array(LEAVES);
  readonly z = new Float32Array(LEAVES);
  /** Full length, length now, how far it leans by itself, how far it leans now, and to which side. */
  readonly full = new Float32Array(LEAVES);
  readonly long = new Float32Array(LEAVES);
  readonly droop = new Float32Array(LEAVES);
  readonly lean = new Float32Array(LEAVES);
  readonly side = new Float32Array(LEAVES);
  readonly bits: Bit[] = Array.from({ length: FLYING }, (_, i) => ({ state: 0, a: 0, r: 0, y: 0, t: 0, long: 0, x: 0, z: 0, seed: chance(i, 9) }));
  /** Pieces that stayed on the lawn: x, z, length. */
  readonly lying: [number, number, number][] = [];
  on = false;
  at = WAY.from;
  goal = WAY.from;
  /** Share of full speed, and angle of the blade. */
  speed = 0;
  angle = 0;
  wings = true;
  height = 4.4;
  wantHeight = 4.4;
  /** Litres in the bag. */
  bag = 0;
  emptying = false;
  growing = false;
  time = 0;
  /** Leaves that changed since the last picture. */
  touched = true;
  private quiet = true;
  private next = 0;

  constructor() {
    const rows = Math.round(Math.sqrt((LEAVES * (LAWN.x1 - LAWN.x0)) / (LAWN.far - LAWN.near)));
    const across = LEAVES / rows;
    for (let i = 0; i < LEAVES; i++) {
      const row = Math.floor(i / across);
      this.x[i] = mix(LAWN.x0, LAWN.x1, (row + 0.15 + 0.7 * chance(i, 1)) / rows);
      this.z[i] = mix(LAWN.near, LAWN.far, ((i % across) + 0.1 + 0.8 * chance(i, 2)) / across);
      this.full[i] = this.z[i] < LAWN.done ? mix(3.6, 4.6, chance(i, 3)) : mix(9.5, 14, chance(i, 3));
      this.droop[i] = mix(0.3, 1.32, chance(i, 4) ** 1.2);
      this.side[i] = chance(i, 5) * 2 * Math.PI;
      this.long[i] = this.full[i];
      this.lean[i] = this.own(i);
    }
  }

  /** How strongly the air is drawn up under the housing: with the square of the speed, and only if the blade has wings. A full bag lets no air through. */
  get lift(): number {
    return this.wings ? this.speed ** 2 * (1 - smooth(0.92, 1, this.full01)) : 0;
  }
  get full01(): number {
    return clamp(this.bag / ROOM);
  }
  get calm(): boolean {
    return !this.on && this.speed === 0 && this.at === this.goal && this.height === this.wantHeight && !this.growing && !this.emptying && this.quiet && this.bits.every((b) => b.state === 0);
  }
  /** Tip of a leaf above the ground. */
  tip(i: number): number {
    return this.long[i] * Math.cos(this.lean[i]);
  }

  grow(): void {
    this.growing = true;
  }
  empty(): void {
    this.emptying = true;
  }
  /** New lawn, empty bag, back on the paving. */
  again(): void {
    for (let i = 0; i < LEAVES; i++) {
      this.long[i] = this.full[i];
      this.lean[i] = this.own(i);
    }
    for (const b of this.bits) b.state = 0;
    this.lying.length = 0;
    this.bag = 0;
    this.growing = this.emptying = false;
    this.at = this.goal = WAY.from;
    this.touched = true;
  }
  trouble(on: boolean): void {
    this.again();
    this.wings = !on;
    if (on) this.goal = WAY.to;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.017));
    for (let i = 0; i < n; i++) this.tick(dt / n);
  }

  private tick(dt: number): void {
    const go = (from: number, to: number, speed: number): number => (Math.abs(to - from) <= speed * dt ? to : from + Math.sign(to - from) * speed * dt);
    this.time += dt;
    // The brake stops it in two seconds when the bar is let go.
    this.speed = go(this.speed, this.on ? 1 : 0, this.on ? 0.8 : 0.5);
    this.height = go(this.height, this.wantHeight, 5);
    // In the experiment nobody pushes before the blade has its speed.
    this.at = go(this.at, this.goal, this.wings || !this.on || this.speed > 0.95 ? PUSH : 0);
    const turned = 2 * Math.PI * BLADE.turns * this.speed * dt;
    const before = this.angle;
    this.angle -= turned;
    if (this.emptying) {
      this.bag = Math.max(0, this.bag - ROOM * 1.4 * dt);
      if (this.bag === 0) this.emptying = false;
    }
    if (this.growing) {
      let still = true;
      for (let i = 0; i < LEAVES; i++)
        if (this.long[i] < this.full[i]) {
          this.long[i] = Math.min(this.full[i], this.long[i] + 5 * dt);
          still = false;
        }
      // What lies on the ground disappears between the leaves.
      this.lying.length = Math.max(0, this.lying.length - Math.ceil(300 * dt));
      this.touched = true;
      if (still && this.lying.length === 0) this.growing = false;
    }
    this.mow(dt, before, turned);
    for (const b of this.bits) if (b.state) this.fly(b, dt);
  }

  /** How far a leaf leans by itself. Short ones are stiff and stand. */
  private own(i: number): number {
    return this.droop[i] * mix(0.1, 1, clamp((this.long[i] - 4) / 8));
  }
  /** How far a leaf wants to lean at this place. */
  wants(i: number): number {
    const [dx, dz] = [this.x[i] - this.at, this.z[i]];
    let lean = this.own(i);
    const r = Math.hypot(dx, dz);
    // The front edge of the housing pushes long leaves forwards and down.
    if (dx < -DECK.r + 1 && dx > -DECK.front - 1 && Math.abs(dz) < 24 && this.long[i] > this.height + 1.5) lean = Math.max(lean, 1.05);
    if (r < DECK.r) lean *= 1 - this.lift;
    // The wheels roll over it.
    for (const wx of [-30, 34]) if (Math.abs(Math.abs(dz) - 27) < 2.6 && Math.abs(dx - wx) < 4) lean = Math.max(lean, 1.35);
    return lean;
  }

  private mow(dt: number, before: number, turned: number): void {
    this.quiet = true;
    const fast = this.speed > 0.4;
    const swept = turned + 1e-4;
    for (let i = 0; i < LEAVES; i++) {
      const dx = this.x[i] - this.at;
      if (Math.abs(dx) > 48 && this.lean[i] === this.own(i)) continue;
      const want = this.wants(i);
      const was = this.lean[i];
      const rate = want > was ? 9 : this.lift > 0.2 && Math.abs(dx) < DECK.r ? 14 : 2.5;
      this.lean[i] = Math.abs(want - was) < 0.003 ? want : was + (want - was) * (1 - Math.exp(-rate * dt));
      if (this.lean[i] !== was) {
        this.touched = true;
        this.quiet = false;
      }
      if (!fast) continue;
      const r = Math.hypot(dx, this.z[i]);
      if (r > BLADE.r || r < BLADE.sharp || this.tip(i) <= this.height + 0.15) continue;
      // Does one of the two edges pass here just now?
      const a = Math.atan2(this.z[i], dx);
      const ahead = (((before - a) % Math.PI) + Math.PI) % Math.PI;
      if (ahead > swept) continue;
      const left = this.height / Math.cos(this.lean[i]);
      this.release(a, r, this.long[i] - left, i);
      this.long[i] = left;
      this.touched = true;
    }
  }

  private release(a: number, r: number, long: number, i: number): void {
    // Without the wind it just falls down. It also does when the bag is full.
    if (this.lift < 0.3) {
      this.drop(this.at + r * Math.cos(a), r * Math.sin(a), long);
      return;
    }
    this.bag = Math.min(ROOM, this.bag + long * PER_CM);
    // Only some of them are shown on their way.
    if (i % 3) return;
    const b = this.bits[this.next];
    this.next = (this.next + 1) % FLYING;
    Object.assign(b, { state: 1, a, r, y: this.height + 0.5, t: 0, long: Math.max(2, long) });
  }
  private drop(x: number, z: number, long: number): void {
    if (this.lying.length >= LYING) this.lying.shift();
    this.lying.push([x, z, Math.max(1.5, long)]);
  }

  private fly(b: Bit, dt: number): void {
    if (b.state === 1) {
      const before = b.a;
      // Slower than the blade, and pressed outwards. The wings lift it.
      b.a -= 2 * Math.PI * BLADE.turns * 0.55 * Math.max(0.25, this.speed) * dt;
      b.r += (DECK.r - 2.4 - 3 * b.seed - b.r) * (1 - Math.exp(-3 * dt));
      b.y += (mix(7, 12, b.seed) - b.y) * (1 - Math.exp(-4 * dt));
      const over = (a: number): number => Math.floor((a - DECK.exit) / (2 * Math.PI));
      if (over(before) !== over(b.a)) Object.assign(b, { state: 2, t: 0 });
      b.x = b.r * Math.cos(b.a);
      b.z = b.r * Math.sin(b.a);
    } else if (b.state === 2) {
      b.t = Math.min(1, b.t + dt * 2.6);
      channel(b.t, b.seed - 0.5, b);
      if (b.t === 1) Object.assign(b, { state: 3, t: 0 });
    } else {
      b.t += dt * 1.6;
      const far = mix(BAG.x0 + 10, BAG.x1 - 6, b.seed);
      b.x = mix(BAG.x0 + 1, far, Math.min(1, b.t));
      b.y = 24 + 7 * b.t - 26 * b.t ** 2;
      if (b.t >= 1 || b.y < heapAt(b.x, b.z, this.bag) + 0.5) b.state = 0;
    }
  }

  /** Brings the lawn into the state that belongs to this place of the mower, without any history. For the ride. */
  settle(at: number): void {
    this.at = this.goal = at;
    this.speed = 1;
    for (let i = 0; i < LEAVES; i++) {
      const z = this.z[i];
      const passed = Math.abs(z) < BLADE.r - 0.3 && this.x[i] > at - Math.sqrt(BLADE.r ** 2 - z ** 2) + 3;
      this.long[i] = passed ? this.height : this.full[i];
      this.lean[i] = this.wants(i);
    }
    this.touched = true;
  }
}

// --- the heap in the bag ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
const SLOPE = 0.55;
/** Highest point of the heap for so many litres. It lies below the end of the channel and slopes away on all sides. */
const TOPS: P2[] = [];
function heap(x: number, z: number, top: number): number {
  const h = top - SLOPE * Math.hypot(x - (BAG.x0 + 20), z * 0.8);
  return Math.min(BAG.y1 - 1, Math.max(BAG.y0 + 0.4, h));
}
for (let top = BAG.y0 + 0.4; top < BAG.y1 + 28; top += 1) {
  let sum = 0;
  for (let i = 0; i < 24; i++) for (let k = 0; k < 16; k++) sum += heap(mix(BAG.x0, BAG.x1, (i + 0.5) / 24), mix(-BAG.z, BAG.z, (k + 0.5) / 16), top) - BAG.y0 - 0.4;
  TOPS.push([(sum / 384) * (((BAG.x1 - BAG.x0) * 2 * BAG.z) / 1000), top]);
}
export function heapTop(litres: number): number {
  for (let i = 1; i < TOPS.length; i++) if (TOPS[i][0] >= litres) return mix(TOPS[i - 1][1], TOPS[i][1], clamp((litres - TOPS[i - 1][0]) / Math.max(1e-6, TOPS[i][0] - TOPS[i - 1][0])));
  return TOPS[TOPS.length - 1][1];
}
export const heapAt = (x: number, z: number, litres: number): number => heap(x, z, heapTop(litres));

// --- the ride: one leaf of grass ------------------------------------------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { stands: 0.18, cut: 0.36, out: 0.66, bag: 0.84, leaf: { x: -8, z: 4, long: 12.5, lean: 0.85 } };
/** Where the mower is: it comes closer until the leaf is cut, then it waits. */
export const rideAt = (s: number): number => mix(RIDE.leaf.x + 44, RIDE.leaf.x + Math.sqrt(18 ** 2 - RIDE.leaf.z ** 2), smooth(0, RIDE.cut, s));
