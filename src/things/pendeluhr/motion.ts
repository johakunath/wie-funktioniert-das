import type { P2 } from '../../engine/kit';

const DEG = Math.PI / 180;
export const GRAVITY = 9.81;

/** Teeth of all wheels and pinions. */
export const TEETH = { escape: 30, third: 80, centre: 80, great: 96, pinion: 8, cannon: 10, minute: 30, hour: 32 } as const;
/** One tick lets the escape wheel go on by half a tooth. */
export const TICK = Math.PI / TEETH.escape;
/** Turns of the escape wheel for one turn of the minute hand. */
export const DOWN = (TEETH.third / TEETH.pinion) * (TEETH.centre / TEETH.pinion);
/** Turns of the minute hand for one turn of the chain wheel. */
export const DAY = TEETH.great / TEETH.pinion;

/** The anchor: the tooth pushes from -FREE to LIFT, counted in the direction of the swing. */
export const LIFT = 1.6 * DEG;
export const FREE = 1.1 * DEG;
/** Share of a tick on which the tooth slides along the pallet and pushes. The rest it falls. */
export const SLIDES = 0.78;
/** How hard a tooth pushes, and how long a pendulum swings without it (seconds until about a third is left). */
const PUSH = 0.28;
const LASTS = 14;

/** Pendulum from the pivot to the middle of the disc, metres: shortest, longest, and where the clock is right. */
export const LENGTH = { short: 0.26, long: 0.47, right: 0.3578 } as const;
export const period = (length: number): number => 2 * Math.PI * Math.sqrt(length / GRAVITY);

/** Chain wheel, and how far the weight can sink, metres. */
export const DRUM = 0.016;
export const ROPE = 0.17;
/** One pull at the chain. */
export const PULL = 0.045;
/** Without the anchor the minute hand soon makes so many turns a second. Friction and air allow no more. */
export const RACE = 0.3;

export interface Clock {
  /** Pendulum and anchor: angle and speed, clockwise is positive. */
  angle: number;
  speed: number;
  length: number;
  /** Ticks since the start. Even: a tooth rests on the left pallet. */
  ticks: number;
  /** Way of the escape wheel, and its speed while nobody stops it. */
  wheel: number;
  race: number;
  /** Anchor lifted out, 0 to 1. */
  out: number;
  /** How far the weight can still sink, and how much of the pull is still to come. */
  rope: number;
  pull: number;
}

export const parked = (): Clock => ({ angle: 0, speed: 0, length: LENGTH.right, ticks: 0, wheel: (SLIDES * TICK * FREE) / (LIFT + FREE), race: 0, out: 0, rope: ROPE * 0.55, pull: 0 });

export interface Hand {
  /** Somebody holds the pendulum. */
  held: boolean;
  /** Wanted length of the pendulum. */
  length: number;
  /** The anchor is missing. */
  missing: boolean;
}

/** How far the tooth has slid along the pallet: below 0 it rests, at 1 it falls off. */
export const slid = (angle: number, ticks: number): number => ((ticks % 2 ? -angle : angle) + FREE) / (LIFT + FREE);
/** How far the pendulum swings, as an angle. */
export const swing = (s: Clock): number => Math.hypot(s.angle, s.speed / Math.sqrt(GRAVITY / s.length));

const towards = (now: number, to: number, by: number): number => (now < to ? Math.min(to, now + by) : Math.max(to, now - by));

/** A push that makes it swing this far. */
export const nudge = (s: Clock, far = 4.6 * DEG): Clock => ({ ...s, speed: s.speed + (s.speed < 0 ? -1 : 1) * far * Math.sqrt(GRAVITY / s.length) });
export const pull = (s: Clock): Clock => ({ ...s, pull: Math.min(ROPE - s.rope, s.pull + PULL) });

const STEP = 1 / 480;
/** `rest` keeps what is left of a short step, so that the result does not hang on the pictures a second. */
export function step(now: Clock, dt: number, hand: Hand): Clock {
  const s = { ...now };
  const parts = Math.max(1, Math.round(dt / STEP));
  const t = dt / parts;
  for (let i = 0; i < parts; i++) {
    s.length = towards(s.length, hand.length, 0.35 * t);
    const wound = towards(s.pull, 0, 0.09 * t);
    s.rope = Math.min(ROPE, s.rope + s.pull - wound);
    s.pull = wound;
    const before = s.out;
    s.out = towards(s.out, hand.missing ? 1 : 0, t / 0.5);
    const free = s.out > 0.4;
    if (!free && before > 0.4) {
      // Back in: the next tooth is caught, on the side where the anchor is just then.
      const side = s.angle > 0 ? 1 : 0;
      s.ticks = Math.ceil(s.wheel / TICK);
      if (s.ticks % 2 !== side) s.ticks++;
      s.race = 0;
    }
    const pulls = s.rope > 0;
    let push = 0;
    const wheel = s.wheel;
    if (free) {
      const top = pulls ? RACE * DOWN * 2 * Math.PI : 0;
      s.race += (top - s.race) * (1 - Math.exp(-t / (pulls ? 1.4 : 0.3)));
      if (!pulls && s.race < 0.05) s.race = 0;
      s.wheel += s.race * t;
    } else if (pulls) {
      const u = slid(s.angle, s.ticks);
      if (u >= 1) s.ticks++;
      else if (u > 0) push = s.ticks % 2 ? -PUSH : PUSH;
      s.wheel = (s.ticks + SLIDES * Math.min(1, Math.max(0, slid(s.angle, s.ticks)))) * TICK;
    }
    s.rope = Math.max(0, s.rope - ((s.wheel - wheel) / (DOWN * DAY)) * DRUM);
    s.speed += (-(GRAVITY / s.length) * Math.sin(s.angle) - (hand.held ? 9 : 2 / LASTS) * s.speed + push) * t;
    s.angle += s.speed * t;
  }
  return s;
}

export const calm = (a: Clock, b: Clock): boolean =>
  Math.abs(a.angle - b.angle) < 1e-6 && Math.abs(b.speed) < 1e-5 && a.length === b.length && a.out === b.out && a.pull === b.pull && b.race === 0;

/** Angle of the minute hand since the start, clockwise. */
export const minutes = (s: Clock): number => s.wheel / DOWN;

// --- shapes that have to fit together ------------------------------------------------------------------------
/** Escape wheel, and how far above it the anchor turns: the pallets sit 45 degrees to each side, seven and a half teeth apart. */
export const WHEEL = 0.0364;
export const ABOVE = WHEEL * Math.SQRT2;
/** Half the way a tooth slides, as an angle of the wheel. */
export const PALLET = (SLIDES * TICK) / 2;
const tip = (angle: number): P2 => [Math.cos(angle) * WHEEL, Math.sin(angle) * WHEEL - ABOVE];
const turned = ([x, y]: P2, a: number): P2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Angle of a tooth that rests on the left pallet, when the wheel stands at 0. */
export const FIRST = Math.PI / 4 - PALLET;
/** The slanted face of a pallet, seen from the pivot of the anchor: exactly where the tooth is while the anchor turns. */
export function face(side: 0 | 1, points = 8): P2[] {
  return Array.from({ length: points + 1 }, (_, i) => {
    const u = i / points;
    const angle = (side ? -1 : 1) * (-FREE + u * (LIFT + FREE));
    return turned(tip(FIRST + (side ? Math.PI / 2 : 0) + 2 * PALLET * u), -angle);
  });
}
/** Point of a tooth, seen from the pivot of the anchor. */
export const toothAt = (wheel: number, k: number): P2 => tip(FIRST + wheel + (k * 2 * Math.PI) / TEETH.escape);

/** Turns wheel B so that its gaps meet the teeth of wheel A. `to` is the direction from A to B. */
export const mesh = (teethA: number, a: number, to: number, teethB: number): number => to + Math.PI - (Math.PI - teethA * (to - a)) / teethB;
