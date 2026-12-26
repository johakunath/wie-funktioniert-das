/** Mechanical bathroom scale. Centimetres, kilograms, newton. x to the side, z to the back. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export type Spot = [number, number];

/** One iron disc, how many fit, and the end of the dial. */
export const DISC = 10;
export const MOST = 8;
export const FULL = 100;
const G = 9.81;

const between = (a: Spot, b: Spot, d: number): Spot => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
};
const far = (a: Spot, b: Spot): number => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Long lever: turns on a post in the back corner, its other end presses on the plate over the spring. */
const LONG = { post: [13, 12] as Spot, end: [1.1, -0.6] as Spot };
export const long = { ...LONG, length: far(LONG.post, LONG.end), load: between(LONG.post, LONG.end, far(LONG.post, LONG.end) / 12), arm: far(LONG.post, LONG.end) / 12 };
/** Short lever: turns on a post in the front corner and presses on the middle of the long one. */
const middle = between(LONG.post, LONG.end, long.length / 2);
const SHORT = { post: [13, -12] as Spot, end: middle };
export const short = { ...SHORT, length: far(SHORT.post, SHORT.end), load: between(SHORT.post, SHORT.end, far(SHORT.post, SHORT.end) / 6), arm: far(SHORT.post, SHORT.end) / 6 };

/** What is left of a force on each corner when it reaches the plate. */
export const ratio = { back: long.arm / long.length, front: ((short.arm / short.length) * (long.length / 2)) / long.length };

/** How the platform hands a load at x, z to its four corners: left back, right back, left front, right front. */
export function shares(x: number, z: number): [number, number, number, number] {
  const u = clamp(0.5 + x / (long.load[0] + short.load[0]));
  const w = clamp((z - short.load[1]) / (long.load[1] - short.load[1]));
  return [u * w, (1 - u) * w, u * (1 - w), (1 - u) * (1 - w)];
}
/** Force on the plate, in newton, for a load standing at x, z. */
export function onPlate(mass: number, x: number, z: number): number {
  const [a, b, c, d] = shares(x, z);
  return mass * G * ((a + b) * ratio.back + (c + d) * ratio.front);
}

/** Plate: how far it sinks when the dial is full, and where it hits the ground. */
export const SINK = { full: 1.9, stop: 2.3 };
export const SPRING = (FULL * G) / 12 / SINK.full;
/** Angle lever: the arm under the plate and the arm that pushes the rack. */
export const ANGLE = { plate: 3, rack: 4 };
/** The rack turns the pointer once round for a full dial. */
export const PINION = (SINK.full * ANGLE.rack) / ANGLE.plate / (2 * Math.PI);

export const angleAt = (sink: number): number => Math.asin(clamp(sink / ANGLE.plate, -1, 1));
export const rackAt = (sink: number): number => ANGLE.rack * Math.sin(angleAt(sink));
export const pointerAt = (sink: number): number => rackAt(sink) / PINION;
export const reading = (sink: number): number => (pointerAt(sink) / (2 * Math.PI)) * FULL;

export class Scale {
  /** Discs that lie there, and one that is on its way: 1 is up in the air, 0 has landed. */
  discs = 0;
  falling: number | null = null;
  rising: number | null = null;
  /** Where the pile stands, to the side. */
  x = 0;
  sink = 0;
  speed = 0;
  /** Somebody has taken the spring out. */
  loose = false;

  static readonly BACK = 8;
  get goal(): number {
    if (this.loose) return SINK.stop;
    return onPlate(this.discs * DISC, this.x, Scale.BACK) / SPRING;
  }
  get calm(): boolean {
    return this.falling === null && this.rising === null && this.speed === 0 && this.sink === this.goal;
  }
  add(): void {
    if (this.falling === null && this.rising === null && this.discs < MOST) this.falling = 1;
  }
  take(): void {
    if (this.falling === null && this.rising === null && this.discs > 0) {
      this.discs--;
      this.rising = 0;
    }
  }
  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.005));
    for (let i = 0; i < n; i++) this.small(dt / n);
  }
  private small(dt: number): void {
    if (this.falling !== null) {
      this.falling -= dt / 0.45;
      if (this.falling <= 0) {
        this.falling = null;
        this.discs++;
        // It does not come down gently.
        this.speed += 5;
      }
    }
    if (this.rising !== null) {
      this.rising += dt / 0.45;
      if (this.rising >= 1) this.rising = null;
    }
    const [w, damp] = this.loose ? [9, 0.9] : [17, 0.24];
    this.speed += (w * w * (this.goal - this.sink) - 2 * damp * w * this.speed) * dt;
    this.sink += this.speed * dt;
    if (this.sink > SINK.stop) {
      this.sink = SINK.stop;
      this.speed = Math.min(0, -0.2 * this.speed);
    }
    if (this.sink < -0.15) {
      this.sink = -0.15;
      this.speed = Math.max(0, this.speed);
    }
    if (Math.abs(this.speed) < 0.01 && Math.abs(this.goal - this.sink) < 0.002) {
      this.speed = 0;
      this.sink = this.goal;
    }
  }
}
