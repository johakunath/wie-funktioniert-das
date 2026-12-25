import type { Corner } from './kit';
import { smooth } from './opening';

/** Wheels with teeth that fit into each other. A tooth stands at angle 0, angles are measured in the plane of the wheel. */

/** Radius of a toothed outline at angle `a`. `r` is the middle circle, `tall` how far the teeth stand out of it. For teeth that look inwards `tall` is negative. */
export const rim = (n: number, r: number, tall: number, a: number): number => r + tall * (smooth(0.15, 0.85, 0.5 + 0.5 * Math.cos(n * a)) * 2 - 1);

/** The outline as corners, all round or from one angle to another. */
export const toothed = (n: number, r: number, tall: number, from = 0, to = 2 * Math.PI): Corner[] => {
  const count = Math.round(((to - from) / (2 * Math.PI)) * n * 6);
  return Array.from({ length: count + (to - from > 6.28 ? 0 : 1) }, (_, i): Corner => {
    const a = from + (i / count) * (to - from);
    const q = rim(n, r, tall, a);
    return [q * Math.cos(a), q * Math.sin(a)];
  });
};

/** Turn of a wheel with `own` teeth that runs on one with `z` teeth: it sits at angle `a` from it, the other one has turned by `turn`. */
export const meshed = (a: number, z: number, turn: number, own: number): number => a + Math.PI - (Math.PI - z * (a - turn)) / own;
