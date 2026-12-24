import type { Phases } from './types';

export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x));
export const smooth = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Where the slider rests when one of its three marks is tapped. */
export const MARKS = { closed: 0, glass: 0.55, apart: 1 } as const;

/**
 * One slider, one story: closed, cut open, made of glass, pulled apart.
 * The glass goes away again before the pieces separate, so they float as solid parts.
 */
export function phasesAt(slider: number): Phases {
  return {
    cut: smooth(0.04, 0.26, slider),
    glass: smooth(0.32, 0.5, slider) * (1 - smooth(0.6, 0.74, slider)),
    apart: smooth(0.64, 1, slider),
  };
}
