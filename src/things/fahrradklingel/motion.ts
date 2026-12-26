import type { P2 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { meshed } from '../../engine/teeth';

/**
 * A bicycle bell that is rung with the thumb. Centimetres, seconds, radians.
 * Seen from above: angles are measured in the plane of the wheels, a place is [x, w] with w = -z, so 90 degrees is towards the viewer.
 */
const DEG = Math.PI / 180;
const MODULE = 0.07;
export const TALL = 0.055;
/** Teeth: the sector on the lever (of a whole wheel it is a part), the small wheels, the big wheel. */
export const TEETH = { sector: 68, first: 9, big: 34, last: 9 };
export const radius = (teeth: number): number => (teeth * MODULE) / 2;
export const RATIO = (TEETH.sector / TEETH.first) * (TEETH.big / TEETH.last);
/** How far the lever goes. */
export const PUSH = 25 * DEG;

const polar = (r: number, a: number): P2 => [r * Math.cos(a), r * Math.sin(a)];
/** Pivot of the lever, on the base plate. The post in the middle is at [0, 0]. */
const Q = { r: 2.35, a: 60 * DEG };
export const PIVOT: P2 = polar(Q.r, Q.a);
/** Axle of the big wheel: it touches the sector on one side and the middle on the other. */
const away = radius(TEETH.big) + radius(TEETH.last);
const reach = radius(TEETH.sector) + radius(TEETH.first);
export const AXLE: P2 = polar(away, Q.a + Math.acos((away ** 2 + Q.r ** 2 - reach ** 2) / (2 * away * Q.r)));
const angle = (from: P2, to: P2): number => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  return a < 0 ? a + 2 * Math.PI : a;
};
/** From the lever to the big wheel, and from there to the middle. */
export const TO_AXLE = angle(PIVOT, AXLE);
export const TO_MIDDLE = angle(AXLE, [0, 0]);
/** Where the arc of teeth begins and ends when the lever is at rest. */
export const SECTOR = { from: TO_AXLE - PUSH - 7 * DEG, to: TO_AXLE + 3 * DEG };
/** The way the thumb piece points at rest. */
export const HANDLE = { a: 46 * DEG, long: 2.5 };

/** Turn of the big wheel, and of the striking arm, for this angle of the lever. */
export const bigTurn = (lever: number): number => meshed(TO_AXLE, TEETH.sector, lever, TEETH.first);
export const lastTurn = (lever: number): number => meshed(TO_MIDDLE, TEETH.big, bigTurn(lever), TEETH.last);
const REST = 14 * DEG;
export const armAt = (lever: number): number => REST + lever * RATIO;

/** The loose rings: where their pins are, outer radius, hole, thickness of the pin. */
export const RING = { at: 2.1, r: 0.42, hole: 0.27, pin: 0.09 };
/** How far the ring can shift on its pin. */
export const PLAY = RING.hole - RING.pin;
/** Two studs inside the bell. A quarter turn apart, so the two rings hit one after the other. */
export const STUD = { r: 2.61, at: [225 * DEG, 315 * DEG] };
/** How far out a ring reaches that hangs on its pin at this angle: 0 is outwards. */
export const reaches = (swing: number): number => RING.at + PLAY * Math.cos(swing) + RING.r;

/** Main tone of the bell. */
export const TONE = 2350;
/** Seconds until its sound has dropped to a third: free, and under the hat. */
export const FADES = { free: 1.1, hat: 0.035 };
/** Speed of the rings at which it is as loud as it gets. */
const FULL = 110;

export interface Ring {
  /** Angle around its pin, and speed of that. */
  swing: number;
  speed: number;
}

export class Bell {
  lever = 0;
  speed = 0;
  /** Where the thumb holds the lever, 0 to 1. The spring brings it back as far as that. */
  thumb = 0;
  /** Seconds since a push of the button, null when there is none. */
  private pushed: number | null = null;
  private waiting = 0;
  readonly rings: Ring[] = [{ swing: 2.4, speed: 0 }, { swing: -1.9, speed: 0 }];
  /** How strongly the bell trembles, 0 to 1. */
  loud = 0;
  hits = 0;
  /** Strength of the last hit, and which stud it was. */
  power = 0;
  last = -1;
  hat = false;
  /** How far the hat has come down: 1 on the bell. */
  covered = 0;
  time = 0;
  /** Rings of sound on their way: age and strength. */
  readonly waves: { age: number; power: number }[] = [];
  private sent = 0;

  get arm(): number {
    return armAt(this.lever);
  }
  get calm(): boolean {
    return this.lever === 0 && this.thumb === 0 && this.speed === 0 && this.pushed === null && !this.waiting && this.loud === 0 && !this.waves.length && this.covered === (this.hat ? 1 : 0);
  }

  /** Ring once, as a thumb does. */
  ring(): void {
    if (this.pushed === null) this.pushed = 0;
    else this.waiting = Math.min(2, this.waiting + 1);
  }
  quiet(): void {
    this.pushed = null;
    this.waiting = this.thumb = 0;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.0005));
    for (let i = 0; i < n; i++) this.tick(dt / n);
    this.time += dt;
    this.covered = clamp(this.covered + (this.hat ? 1.4 : -1.4) * dt);
    if (this.loud < 0.004) this.loud = 0;
    this.sent += dt;
    if (this.loud > 0.06 && this.sent > 0.22 && this.covered < 0.5) {
      this.sent = 0;
      this.waves.push({ age: 0, power: this.loud });
    }
    for (const w of this.waves) w.age += dt * 0.9;
    while (this.waves.length && this.waves[0].age >= 1) this.waves.shift();
  }

  private tick(dt: number): void {
    let goal = this.thumb * PUSH;
    if (this.pushed !== null) {
      // Under the hat it waits until the hat is on.
      if (!this.hat || this.covered === 1) this.pushed += dt;
      goal = Math.max(goal, PUSH * smooth(0, 0.36, this.pushed) * (this.pushed < 0.4 ? 1 : 0));
      if (this.pushed > 1.05) {
        this.pushed = this.waiting ? 0 : null;
        if (this.waiting) this.waiting--;
      }
    }
    const before = this.lever;
    if (goal > this.lever) {
      // The thumb pushes, at most as fast as a thumb can.
      this.speed = Math.min((goal - this.lever) * 60, PUSH / 0.16);
      this.lever = Math.min(goal, this.lever + this.speed * dt);
    } else {
      // The spring brings it back and turns all the wheels the other way.
      this.speed += (-(this.lever + 0.35) * 26 - this.speed * 5) * dt;
      this.lever += this.speed * dt;
      if (this.lever <= goal) {
        this.lever = goal;
        this.speed = 0;
      }
    }
    const turning = ((this.lever - before) * RATIO) / dt;
    this.loud *= Math.exp(-dt / mix(FADES.free, FADES.hat, smooth(0.9, 1, this.covered)));
    this.rings.forEach((ring, i) => this.fling(ring, i, turning, armAt(before), dt));
  }

  /** A ring on its pin: a pendulum whose weight is the turning. It hangs outwards the more, the faster the arm turns. */
  private fling(ring: Ring, i: number, turning: number, before: number, dt: number): void {
    ring.speed += (-2.3 * turning ** 2 * Math.sin(ring.swing) - (3 + 0.5 * Math.abs(turning)) * ring.speed) * dt;
    if (Math.abs(turning) < 2) ring.speed *= Math.exp(-40 * dt);
    ring.swing += ring.speed * dt;
    if (!turning) return;
    const a = before + i * Math.PI;
    STUD.at.forEach((stud, k) => {
      const [was, is] = [a - stud, a + turning * dt - stud].map((d) => Math.floor(d / (2 * Math.PI)));
      if (was === is || reaches(ring.swing) <= STUD.r) return;
      const fast = Math.abs(turning) * STUD.r;
      // The stud pushes the ring back until it gets past.
      ring.speed = -2.1 * turning;
      this.power = clamp((fast / FULL) ** 1.2);
      this.loud = Math.min(1, Math.hypot(this.loud, this.power * 0.6));
      this.last = k;
      if (this.power > 0.02) this.hits++;
    });
  }
}
