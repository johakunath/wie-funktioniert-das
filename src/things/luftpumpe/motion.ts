/** A bicycle pump and a small tyre. Pressures in bar (1 is the air around us), volumes in litres, forces in newton. */
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** Bore of 3.4 cm, stroke of 42 cm. */
export const AREA = Math.PI * 1.7 * 1.7;
export const STROKE = (AREA * 42) / 1000;
/** Room that is left when the piston is right down. */
export const DEAD = 0.012;
/** Tyre of a balance bike (12 inches), and the piece of hose up to the clamp. */
export const TYRE = 1.2;
export const HOSE = 0.02;
/** A grown-up leaning on the handle. */
export const PUSH = 300;
const FRICTION = 12;
/** Newton for one stroke in a second. */
const DAMP = 150;
export const PACE = { down: 1.5, up: 1.3 };
/** What the wheel carries. */
export const LOAD = 120;
/** Wheel as drawn: outer radius, radius of the tyre itself, deepest it can sink. */
export const WHEEL = { outer: 17.6, tube: 4, sink: 4.4 };

export const volume = (s: number): number => DEAD + STROKE * s;
/** How far the wheel sinks in: the patch on the ground has to carry the load with the pressure inside. */
export const sinkAt = (over: number): number => {
  const patch = LOAD / Math.max(1e-6, over * 10);
  return Math.min(WHEEL.sink, patch / (2 * Math.PI * Math.sqrt(WHEEL.outer * WHEEL.tube)));
};

/** One slow stroke, looked at in any moment: the piston stands at `s`, the tyre held `before` litres when it began. No air gets lost on the way. */
export function stroke(s: number, down: boolean, before: number): { air: number; tyre: number } {
  const v = volume(s);
  if (!down) return { air: v, tyre: before };
  const air = volume(1);
  if (air / v <= before / TYRE) return { air, tyre: before };
  const both = (air + before) / (v + TYRE);
  return { air: both * v, tyre: both * TYRE };
}

export class Pump {
  /** Piston: 0 down, 1 up. Its speed downwards, in strokes a second. */
  s = 0;
  v = 0;
  /** Amount of air, as litres at 1 bar: under the piston, in the tyre, in the hose up to the clamp. */
  air = DEAD;
  tyre = TYRE;
  hose = HOSE;
  /** What the hand does: 1 pushes down with all its weight, -1 pulls up, 0 has let go. */
  hand = 0;
  clamped = false;
  vent = false;
  /** One whole stroke by itself. */
  auto: 'up' | 'down' | null = null;
  private stuck = 0;
  /** Air through the valve in the foot: right now in a second, and in all. What has slipped past the cuff. */
  flow = 0;
  through = 0;
  drawn = 0;
  leaving = 0;

  /** Pressure under the piston, and behind the valve. */
  get pressure(): number {
    return this.air / volume(this.s);
  }
  get behind(): number {
    return this.clamped ? this.hose / HOSE : this.tyre / TYRE;
  }
  get inTyre(): number {
    return this.tyre / TYRE;
  }
  get calm(): boolean {
    return this.v === 0 && this.flow === 0 && !this.vent && this.auto === null;
  }

  clamp(on: boolean): void {
    this.clamped = on;
    this.hose = HOSE * this.inTyre;
  }

  step(dt: number): void {
    const n = Math.max(1, Math.ceil(dt / 0.004));
    let flow = 0;
    for (let i = 0; i < n; i++) flow += this.small(dt / n);
    this.flow = flow / dt;
  }

  private small(dt: number): number {
    if (this.auto === 'up' && this.s >= 1) this.auto = 'down';
    this.stuck = this.auto === 'down' && this.v < 0.06 ? this.stuck + dt : 0;
    if (this.auto === 'down' && (this.s <= 0 || this.stuck > 0.6)) this.auto = null;
    const hand = this.auto ? (this.auto === 'up' ? -1 : 1) : this.hand;

    // Hand against air: the piston goes where the stronger one pushes.
    const net = hand * PUSH - (this.pressure - 1) * AREA * 10;
    const free = Math.max(0, Math.abs(net) - FRICTION) * Math.sign(net);
    const before = this.s;
    this.s = clamp(this.s - clamp(free / DAMP, -PACE.up, PACE.down) * dt);
    this.v = (before - this.s) / dt;
    if (Math.abs(this.v) < 1e-3) this.v = 0;

    // On the way up the soft cuff lets air slip past.
    if (this.air < volume(this.s)) {
      this.drawn += volume(this.s) - this.air;
      this.air = volume(this.s);
    }
    // The valve in the foot: only down, never back.
    let moved = 0;
    const gap = this.pressure - this.behind;
    if (gap > 1e-3) {
      const [a, b] = [volume(this.s), this.clamped ? HOSE : TYRE];
      moved = ((gap * a * b) / (a + b)) * (1 - Math.exp(-dt / 0.03));
      this.air -= moved;
      if (this.clamped) this.hose += moved;
      else this.tyre += moved;
      this.through += moved;
    }
    this.leaving = 0;
    if (this.vent) {
      const out = (this.tyre - TYRE) * (1 - Math.exp(-dt / 0.8));
      this.tyre -= out;
      this.leaving = out / dt;
      if (this.inTyre < 1.02) {
        this.tyre = TYRE;
        this.vent = false;
        this.leaving = 0;
      }
    }
    return moved;
  }
}
