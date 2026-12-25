import { clamp, smooth } from '../../engine/opening';

/** A small tower crane. Metres, tonnes, seconds. The jib points along the radius, `r` counts from the middle of the mast. */
export const G = 9.81;
export const MAST = 17;
/** The trolley runs at this height, between these two places. */
export const RAIL = 18.3;
export const NEAR = 3.4;
export const FAR = 20;
/** From the trolley down to the underside of the load when the hook is all the way up. */
export const HANG = 5;
export const TOP = RAIL - HANG;

/** Mass and the place where it pulls: positive is the side of the load. */
export const JIB = { mass: 2, at: 9.5 };
export const TAIL = { mass: 1.2, at: -3.5 };
export const TROLLEY = 0.3;
/** Mast, cab and turntable stand in the middle. */
export const MIDDLE = 8;
/** The cross at the foot with its blocks. It can only tip over its edge. */
export const FOOT = { mass: 2.5, edge: 2.2 };
/** A pack of bricks, and what always hangs on the hook. */
export const PACK = 1;
export const HOOK = 0.2;
export const PACKS = 2;
/** Load times radius that the limiter allows. */
export const LIMIT = 20;
/** The counterweight hangs here. It is made for half of the load: then nothing pulls on the mast to either side. */
export const WEIGHT_AT = -6.5;
export const WEIGHT = (JIB.mass * JIB.at + LIMIT / 2 + TAIL.mass * TAIL.at) / -WEIGHT_AT;

export const loadOf = (packs: number): number => HOOK + packs * PACK;
/** So far out the trolley may go with this load. */
export const reach = (packs: number): number => Math.min(FAR, LIMIT / loadOf(packs));

/** Turning moment on the mast, tonnes times metres. `pull` is what the rope carries, `weight` 1 with counterweight, 0 without. */
export const moment = (r: number, pull: number, weight = 1): number => JIB.mass * JIB.at + TAIL.mass * TAIL.at + (TROLLEY + pull) * r + weight * WEIGHT * WEIGHT_AT;

/** Here the trolley has to stand for both sides to pull equally. */
export const even = (packs: number): number => LIMIT / 2 / (TROLLEY + loadOf(packs));

/** The same about the edge of the foot: above 0 the crane tips over. */
export function tipping(r: number, pull: number, weight = 1): number {
  const e = FOOT.edge;
  return JIB.mass * (JIB.at - e) + (TROLLEY + pull) * (r - e) + TAIL.mass * (TAIL.at - e) + weight * WEIGHT * (WEIGHT_AT - e) - (MIDDLE + FOOT.mass) * e;
}

/** How high the load hangs when the crane is tipped by `tilt` over the edge of its foot, and was `h` high before. */
export const sunk = (h: number, r: number, tilt: number): number => h - (r - FOOT.edge) * Math.sin(tilt) - RAIL * (1 - Math.cos(tilt));
/** Without the counterweight the load stays so low that it touches the ground before the crane falls over. */
export const TILT_MAX = 0.15;
export const low = (r: number): number => -sunk(0, r, TILT_MAX);

/** Everything runs three times as fast as on a building site. */
export const FAST = 3;
const SPEED = { hook: 0.5, trolley: 0.7, slew: 0.085 };
/** So high a load hangs at least while it is moved. */
const LOW = 0.35;
const START = { hook: 0.6, trolley: 0.35, slew: 0.04 };
/** The mast really bends by a few centimetres. Here it is shown about eight times as much. */
export const LEAN = 0.016;

interface Drive {
  at: number;
  v: number;
}
/** A motor that starts and stops gently. */
function drive(d: Drive, goal: number, speed: number, start: number, dt: number): void {
  const way = goal - d.at;
  const want = Math.sign(way) * Math.min(speed, Math.sqrt(1.6 * start * Math.abs(way)));
  d.v += clamp(want - d.v, -start * dt, start * dt);
  d.at += d.v * dt;
  if (Math.abs(goal - d.at) < 0.004 && Math.abs(d.v) < start * 0.06) [d.at, d.v] = [goal, 0];
}

export class Crane {
  on = false;
  /** Height of the load above the ground, place of the trolley, turn of the jib. */
  hook: Drive = { at: 0, v: 0 };
  trolley: Drive = { at: 13, v: 0 };
  slew: Drive = { at: 0, v: 0 };
  /** What the hand wants: height and trolley from 0 to 1, turning from -1 to 1. */
  up = 0.35;
  out = (13 - NEAR) / (FAR - NEAR);
  turn = 0;
  packs = 1;
  /** One more pack is wanted, or all of them away. 0 to 1 is a pack on its way over the ground. */
  wanted = 1;
  rolling = 0;
  /** How far the load swings away from the place below the trolley: along the jib and across it. */
  swing: [number, number] = [0, 0];
  private speed: [number, number] = [0, 0];
  /** 1 while the counterweight hangs there. */
  weight = 1;
  without = false;
  lean = 0;
  private nod = 0;
  tilt = 0;
  private fall = 0;

  constructor() {
    this.settle();
  }
  /** The mast bends as far as its load asks for, without nodding. */
  settle(): void {
    this.lean = this.leaning();
  }

  /** Share of its load that hangs on the rope, not on the ground. */
  get lifted(): number {
    return smooth(0, 0.12, this.hook.at);
  }
  get pull(): number {
    return HOOK / 2 + (loadOf(this.packs) - HOOK / 2) * this.lifted;
  }
  /** The limiter has stopped the trolley. */
  get limited(): boolean {
    return this.packs > 0 && this.lifted > 0 && this.wish.trolley > reach(this.packs) + 0.01;
  }
  /** Where the hand wants things to go, before anything holds it back. */
  private get wish(): { hook: number; trolley: number } {
    return { hook: this.on ? this.up * TOP : 0, trolley: NEAR + this.out * (FAR - NEAR) };
  }
  private leaning(): number {
    return (LEAN * moment(this.trolley.at, this.pull, this.weight)) / (LIMIT / 2);
  }
  get touches(): boolean {
    return this.hook.at < 0.01 || sunk(this.hook.at, this.trolley.at, this.tilt) < 0.01;
  }
  get calm(): boolean {
    const still = [this.hook, this.trolley, this.slew].every((d) => d.v === 0) && this.turn === 0;
    return still && this.packs === this.wanted && !this.rolling && this.swing[0] === 0 && this.swing[1] === 0 && this.lean === this.leaning() && this.fall === 0 && this.weight === (this.without ? 0 : 1) && this.hook.at === this.goal;
  }
  /** As far out as the load allows, and the one that is about to come. */
  private get most(): number {
    return reach(Math.max(this.packs, this.wanted));
  }
  /** Where the trolley should be now. For a heavier load it comes in before the load is changed. */
  private get place(): number {
    if (this.packs !== this.wanted) return Math.min(this.trolley.at, this.most);
    return this.on ? Math.min(this.wish.trolley, this.most) : this.trolley.at;
  }
  private get goal(): number {
    // The load stands on the ground while the counterweight is hung back.
    if (!this.without && this.weight < 1) return 0;
    // Nothing is dragged over the ground: to go sideways the load has to hang.
    const travels = Math.abs(this.place - this.trolley.at) > 0.01 || (this.on && this.turn !== 0);
    if (this.packs !== this.wanted) return Math.abs(this.place - this.trolley.at) > 0.01 ? LOW : 0;
    const free = travels ? Math.max(LOW, this.wish.hook) : this.wish.hook;
    return this.without ? Math.min(free, low(this.trolley.at)) : free;
  }

  /** The next load: one pack more, and after the last one none at all. */
  next(): void {
    if (this.packs === this.wanted) this.wanted = (this.packs + 1) % (PACKS + 1);
  }

  step(real: number): void {
    const n = Math.max(1, Math.ceil(real / 0.009));
    for (let i = 0; i < n; i++) this.tick((real / n) * FAST);
  }

  private tick(dt: number): void {
    // The counterweight goes back on only when the crane stands upright.
    const off = this.without ? 0 : 1;
    if (this.weight !== off && (this.without || this.tilt === 0)) this.weight = this.weight + clamp(off - this.weight, -dt / 5, dt / 5);

    const loading = this.packs !== this.wanted;
    if (loading && this.hook.at === 0 && this.trolley.v === 0 && this.trolley.at <= this.most + 0.01) {
      this.rolling = Math.min(1, this.rolling + dt / 5);
      if (this.rolling === 1) [this.packs, this.rolling] = [this.wanted, 0];
    }
    const before = [this.trolley.v, this.slew.v];
    // First off the ground, then sideways.
    const held = this.hook.at < LOW - 0.05;
    drive(this.trolley, held ? this.trolley.at : this.place, SPEED.trolley, START.trolley, dt);
    const slew = held || loading ? 0 : this.turn * SPEED.slew;
    this.slew.v += clamp(slew - this.slew.v, -START.slew * dt, START.slew * dt);
    this.slew.at += this.slew.v * dt;
    drive(this.hook, this.goal, SPEED.hook, START.hook, dt);
    this.hook.at = Math.max(0, this.hook.at);

    this.sway(dt, (this.trolley.v - before[0]) / dt, (this.slew.v - before[1]) / dt);

    // The mast bends like a spring and nods when the load leaves the ground.
    const aim = this.leaning();
    this.nod += (-30 * (this.lean - aim) - 2.4 * this.nod) * dt * 0.35;
    this.lean += this.nod * dt * 0.35;
    if (Math.abs(this.lean - aim) < 2e-5 && Math.abs(this.nod) < 2e-4) [this.lean, this.nod] = [aim, 0];
    this.tip(dt);
  }

  /** The load is a pendulum below the trolley. The driver steers against it, so it soon hangs still. */
  private sway(dt: number, along: number, turning: number): void {
    const long = RAIL - this.hook.at - 2;
    const r = this.trolley.at;
    const push = [-along + this.slew.v ** 2 * r, -turning * r - 2 * this.trolley.v * this.slew.v];
    const soft = this.touches ? 6 : 0.32;
    for (const k of [0, 1] as const) {
      this.speed[k] += (push[k] - (G / long) * this.swing[k] - soft * this.speed[k]) * dt;
      this.swing[k] += this.speed[k] * dt;
    }
    if (Math.hypot(...this.swing) < 0.004 && Math.hypot(...this.speed) < 0.004 && this.slew.v === 0 && this.trolley.v === 0) {
      this.swing = [0, 0];
      this.speed = [0, 0];
    }
  }

  private tip(dt: number): void {
    const [r, h] = [this.trolley.at, this.hook.at];
    const over = tipping(r, this.pull, this.weight);
    // Slowly, as if in thick honey: a real one would crash down.
    const ground = sunk(h, r, this.tilt);
    if (over > 0 && ground > 0) this.fall = Math.min(0.02, this.fall + 0.008 * dt);
    else if (over > 0 && ground > -0.02) this.fall = 0;
    else if (this.tilt > 0) this.fall = Math.max(-0.02, this.fall - 0.02 * dt);
    this.tilt = Math.max(0, this.tilt + this.fall * dt);
    if (over > 0 && sunk(h, r, this.tilt) < 0) {
      // It stands on its load now.
      while (sunk(h, r, this.tilt) < -0.002 && this.tilt > 0) this.tilt = Math.max(0, this.tilt - 0.0005);
      this.fall = 0;
    }
    if (this.tilt === 0 && this.fall < 0) this.fall = 0;
  }
}

/** The rope: from the drum over the trolley, down to the hook, up again and out to the tip. Its length follows from the two drives alone. */
export const DRUM = 0.34;
export const TIP = 20.9;
export const ropeOut = (h: number): number => TIP + 2 * (TOP - h);
export const drumTurn = (h: number): number => ropeOut(h) / DRUM;

// --- the ride: the pull ---------------------------------------------------------------------------------------------------------------------------------------------
export const RIDE = { trolley: 0.24, mast: 0.44, weight: 0.62, back: 0.76 };
export type Place = { on: 'rope'; t: number } | { on: 'jib'; t: number } | { on: 'tail'; t: number } | { on: 'mast'; t: number };
export function dropAt(s: number): Place {
  if (s < RIDE.trolley) return { on: 'rope', t: s / RIDE.trolley };
  if (s < RIDE.mast) return { on: 'jib', t: (s - RIDE.trolley) / (RIDE.mast - RIDE.trolley) };
  if (s < RIDE.weight) return { on: 'tail', t: (s - RIDE.mast) / (RIDE.weight - RIDE.mast) };
  if (s < RIDE.back) return { on: 'tail', t: 1 - (s - RIDE.weight) / (RIDE.back - RIDE.weight) };
  return { on: 'mast', t: (s - RIDE.back) / (1 - RIDE.back) };
}
