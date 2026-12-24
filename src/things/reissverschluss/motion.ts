import type { P2 } from '../../engine/kit';
import { clamp } from '../../engine/opening';

/**
 * Zip of size 10 seen from the front, millimetres. The middle of the closed zip is x = 0, y points up.
 * Each tape is a line that keeps its length. `u` is the length along the tape from the bottom end.
 */
export const ZIP = {
  /** Distance from tooth to tooth on one tape. */
  pitch: 4,
  /** Closed: distance of the edge of the tape from the middle. */
  edge: 3.4,
  /** Teeth on each tape. */
  teeth: 15,
  /** Where the first tooth sits. The other tape is half a pitch further. */
  first: 9,
  length: 75,
};
/** Lowest and highest place of the slider: where the teeth start to part. */
export const LOW = 13;
export const HIGH = 58;

/** Course of a tape from the place where the teeth part: bend outwards, straight past the wedge, bend back. */
export const BEND = { radius: 15, angle: (30 * Math.PI) / 180, straight: 5.5, back: 45, rest: (9 * Math.PI) / 180 };

/**
 * Half the outline of a tooth: [distance from the edge of the tape towards the other tape, half the width].
 * The head is wider than the neck. Head and neck together just fit into one pitch.
 */
export const TOOTH: P2[] = [[-1.6, 1.2], [-1.2, 1.6], [1.2, 1.6], [1.6, 0.78], [2.8, 0.78], [4, 1.12], [4.6, 1.12], [5.3, 0.6]];
export const TIP = TOOTH[TOOTH.length - 1][0];
export const BASE = -TOOTH[0][0];

export interface Spot {
  /** Distance from the middle, always positive; the other tape is the mirror image. */
  x: number;
  y: number;
  /** How far the tape leans outwards, radians. */
  lean: number;
}

/** Point of a tape. `part` is the length at which the teeth start to part. */
export function tape(u: number, part: number, out: Spot = { x: 0, y: 0, lean: 0 }): Spot {
  let t = u - part;
  out.x = ZIP.edge;
  out.y = Math.min(u, part);
  out.lean = 0;
  if (t <= 0) return out;
  const { radius, angle, straight, back, rest } = BEND;
  const a = Math.min(t / radius, angle);
  out.x += radius * (1 - Math.cos(a));
  out.y += radius * Math.sin(a);
  out.lean = a;
  t -= radius * angle;
  if (t <= 0) return out;
  const s = Math.min(t, straight);
  out.x += s * Math.sin(angle);
  out.y += s * Math.cos(angle);
  t -= straight;
  if (t <= 0) return out;
  const b = Math.max(rest, angle - t / back);
  out.x += back * (Math.cos(b) - Math.cos(angle));
  out.y += back * (Math.sin(angle) - Math.sin(b));
  out.lean = b;
  t -= back * (angle - rest);
  if (t <= 0) return out;
  out.x += t * Math.sin(rest);
  out.y += t * Math.cos(rest);
  return out;
}

/** Point beside a tape, `off` millimetres away from the other tape. */
export function beside(u: number, part: number, off: number): P2 {
  const p = tape(u, part);
  return [p.x + off * Math.cos(p.lean), p.y - off * Math.sin(p.lean)];
}

/** Where a tooth sits on its tape. Side 1 and side -1 take turns. */
export const seat = (i: number, side: 1 | -1): number => ZIP.first + i * ZIP.pitch + (side > 0 ? 0 : ZIP.pitch / 2);

/** Outline of a tooth in the picture. `gap` pulls both tapes apart sideways. */
export function toothOutline(i: number, side: 1 | -1, part: number, gap = 0): P2[] {
  const p = tape(seat(i, side), part);
  const [c, s] = [Math.cos(p.lean), Math.sin(p.lean)];
  const points = [...TOOTH.map(([h, w]): P2 => [h, w]), ...[...TOOTH].reverse().map(([h, w]): P2 => [h, -w])];
  return points.map(([h, w]) => [side * (p.x + gap / 2 - h * c + w * s), p.y + h * s + w * c]);
}

export interface Zip {
  /** Place of the slider. */
  slider: number;
  /** Up to here the teeth are joined. */
  joined: number;
}
/** Hand speed, mm per second. */
const HAND = 70;

/** The slider follows the hand. Its walls join the teeth on the way up, its wedge parts them on the way down. */
export function step(zip: Zip, dt: number, target: number, wedge: boolean): Zip {
  const goal = clamp(target, LOW, HIGH);
  const way = (goal - zip.slider) * (1 - Math.exp(-dt * 14));
  let slider = zip.slider + clamp(way, -HAND * dt, HAND * dt);
  if (Math.abs(goal - slider) < 0.02) slider = goal;
  return { slider, joined: wedge ? slider : Math.max(zip.joined, slider) };
}
