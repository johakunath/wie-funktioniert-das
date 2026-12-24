/**
 * Pin tumbler lock as in most German front doors, millimetres. The key slides along x,
 * the pins sit below it and springs push them up against its teeth.
 */
export const LOCK = {
  /** Pin positions along the axis, first the one nearest to the key. */
  pins: [25, 20.5, 16, 11.5, 7],
  /** Radius of the core. Its lower edge is the shear line. */
  core: 6.5,
  pinRadius: 1.45,
  /** Without a key the springs push the pins up to this height. */
  stop: 0.9,
  driver: 6,
  /** How far the key is pulled out at the start. */
  pull: 36,
  /** Reach of the cam and where it meets the bolt, measured from straight up. */
  cam: 15,
  grip: (42 * Math.PI) / 180,
};
export const SHEAR = -LOCK.core;

/** Height of the bottom of each notch above the axis. The deeper the cut, the higher the value. */
export const KEYS = {
  right: [-1.3, -2.9, -1.8, -2.6, -1.5],
  wrong: [-2.6, -1.6, -2.9, -1.4, -2.4],
};
export type KeyName = keyof typeof KEYS;
const BLADE = -3.8;
export const TIP = 2;
export const SHOULDER = 31;

/** Lower edge of the key at the place u of the blade. Infinity where there is no key. */
export function edge(key: KeyName, u: number): number {
  if (u < TIP || u > SHOULDER) return Number.POSITIVE_INFINITY;
  let y = Math.max(BLADE, 1.6 - (u - TIP) * 1.35);
  LOCK.pins.forEach((place, i) => {
    y = Math.max(y, KEYS[key][i] - Math.max(0, Math.abs(u - place) - 0.55) * 1.1);
  });
  return y;
}

/** Length of the lower pins is cut to fit the right key: with it, every pin ends on the shear line. */
export const PIN_LENGTH = KEYS.right.map((y) => y - SHEAR);

/**
 * Where the point of a pin rests when the key is `out` millimetres pulled back.
 * The point is a blunt cone, so its flanks can touch before its middle does.
 */
export function pinTop(key: KeyName, out: number, pin: number): number {
  const place = LOCK.pins[pin] - out;
  let y = LOCK.stop;
  for (let d = -LOCK.pinRadius; d <= LOCK.pinRadius + 1e-6; d += LOCK.pinRadius / 12) y = Math.min(y, edge(key, place + d) + Math.max(0, Math.abs(d) - 0.5));
  return y;
}

/** How far each pair of pins misses the shear line. */
export const misfit = (key: KeyName, out: number): number[] => LOCK.pins.map((_, i) => pinTop(key, out, i) - PIN_LENGTH[i] - SHEAR);

/** The core can turn only if every pair is separated exactly at its edge. */
export const free = (key: KeyName, out: number): boolean => out < 0.05 && misfit(key, out).every((m) => Math.abs(m) < 0.1);

/** Play of a blocked core, in turns. */
export const PLAY = 0.012;

/** How far the cam has pushed the bolt after this many turns (0 to 1). */
export function boltOut(turns: number): number {
  const a = turns * 2 * Math.PI;
  const start = Math.PI - LOCK.grip;
  const end = Math.PI + LOCK.grip;
  const angle = Math.min(end, Math.max(start, a));
  return LOCK.cam * (Math.sin(start) - Math.sin(angle));
}
