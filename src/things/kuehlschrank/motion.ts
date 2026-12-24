/** One second of watching is so many seconds in the kitchen. */
export const LAPSE = 120;
/** Heat a kilogram of water takes for one degree, joule. */
export const WATER = 4180;

/** Heat stores in joule for each degree. The kitchen is a very small one, so that its thermometer moves while you watch. */
export const STORE = { inside: 9_000, soup: 2 * WATER, kitchen: 45_000 } as const;
/** How easily heat passes, watts for each degree of difference. */
export const PASS = { wall: 1.3, door: 26, soup: 2.2, cold: 5, warm: 7, kitchen: 4 } as const;
/** The thermostat switches on above and off below, degrees. */
export const SWITCH = { on: 7, off: 4 } as const;
/** Kitchen, and the soup when it comes from the stove. */
export const KITCHEN = 20;
export const HOT = 75;
/** Heat carried for each unit of electricity. */
export const GAIN = 2.2;

/** Heat the compressor can carry out of a fridge this warm, watts. The colder the pipes, the thinner the gas and the less it carries. */
export const carries = (inside: number): number => Math.max(0, (145 + 3 * inside) / (1 + 3 / PASS.cold));

export interface Fridge {
  /** Degrees: air and shelves, soup, kitchen, cold pipe, warm pipe. */
  inside: number;
  soup: number;
  kitchen: number;
  cold: number;
  warm: number;
  /** Compressor working, and how fast it runs, 0 to 1. */
  on: boolean;
  speed: number;
  /** Turns of the compressor and way of the refrigerant, both only for the picture. */
  angle: number;
  round: number;
  /** Door 0 shut to 1 wide open; pot 0 on the stool to 1 on the shelf. */
  door: number;
  pot: number;
  /** Heat taken in through the cold pipe, given off through the warm one, and electricity used, joule. */
  taken: number;
  given: number;
  used: number;
}

export const parked = (): Fridge => ({ inside: KITCHEN, soup: HOT, kitchen: KITCHEN, cold: KITCHEN, warm: KITCHEN, on: false, speed: 0, angle: 0.6, round: 0, door: 0, pot: 0, taken: 0, given: 0, used: 0 });
/** A fridge that has been running for a while. */
export const settled = (): Fridge => ({ ...parked(), inside: 5.5, cold: 5.5 });

export interface Hand {
  power: boolean;
  door: number;
  /** Where the pot belongs. */
  pot: boolean;
}

const towards = (now: number, to: number, by: number): number => (now < to ? Math.min(to, now + by) : Math.max(to, now - by));

/** The door has to be out of the way before the pot can pass. */
export const CLEAR = 0.8;

export function step(now: Fridge, dt: number, hand: Hand): Fridge {
  const s = { ...now };
  const moving = s.pot > 0 && s.pot < 1;
  const target = hand.pot ? 1 : 0;
  if (s.pot !== target && s.door >= CLEAR) s.pot = towards(s.pot, target, dt / 1.3);
  s.door = towards(s.door, moving || s.pot !== target ? 1 : hand.door, dt / 0.8);

  if (!hand.power) s.on = false;
  else if (s.inside > SWITCH.on) s.on = true;
  else if (s.inside < SWITCH.off) s.on = false;
  s.speed = towards(s.speed, s.on ? 1 : 0, dt / 0.5);

  // Without power everything drifts back to the warmth of the room; that takes hours, so it goes faster still.
  const time = dt * LAPSE * (hand.power ? 1 : 6);
  const parts = Math.max(1, Math.ceil(time / 6));
  for (let i = 0; i < parts; i++) {
    const t = time / parts;
    const out = carries(s.inside) * s.speed;
    const electric = out / GAIN;
    const leak = (PASS.wall + PASS.door * s.door) * (s.kitchen - s.inside);
    const within = s.pot > 0.5;
    const soup = PASS.soup * (s.soup - (within ? s.inside : s.kitchen));
    s.inside += ((leak - out + (within ? soup : 0)) * t) / STORE.inside;
    s.soup -= (soup * t) / STORE.soup;
    // The soup on the stool is kept hot by magic, so its heat does not count here.
    s.kitchen += ((out + electric - leak - PASS.kitchen * (s.kitchen - KITCHEN)) * t) / STORE.kitchen;
    // The pipes follow quickly.
    s.cold += (s.inside - out / PASS.cold - s.cold) * (1 - Math.exp(-t / 90));
    s.warm += (s.kitchen + (out + electric) / PASS.warm - s.warm) * (1 - Math.exp(-t / 90));
    s.taken += out * t;
    s.used += electric * t;
    s.given += (out + electric) * t;
  }
  if (s.pot === 0 && !hand.pot) s.soup = towards(s.soup, HOT, dt * 25);
  s.angle += s.speed * dt * 2 * Math.PI * 3;
  s.round += s.speed * dt * 0.05;
  return s;
}

/** Nothing changes any more that anybody could see. */
export const calm = (a: Fridge, b: Fridge): boolean =>
  a.speed === b.speed && b.speed === 0 && a.door === b.door && a.pot === b.pot && (['inside', 'kitchen', 'warm', 'cold'] as const).every((k) => Math.abs(a[k] - b[k]) < 0.05);

/** Lamp: the door presses the switch only when it is shut. */
export const lamp = (s: Fridge, power: boolean): boolean => power && s.door > 0.04;

// --- the refrigerant -----------------------------------------------------------------
/** Shares of the way round, in the order the refrigerant takes: cold pipe, to the compressor, compressor, warm pipe, thin pipe. */
export const WAY = { cold: 0.4, back: 0.5, press: 0.53, warm: 0.9, thin: 1 } as const;
/** How much of it is gas at a place on the way round, 0 to 1. */
export function gas(at: number): number {
  const s = ((at % 1) + 1) % 1;
  if (s < WAY.cold) return 0.15 + 0.85 * (s / WAY.cold);
  if (s < WAY.press) return 1;
  if (s < WAY.warm) return 1 - (s - WAY.press) / (WAY.warm - WAY.press);
  return s < 0.96 ? 0 : (0.15 * (s - 0.96)) / 0.04;
}
/** Gas needs far more room than liquid, so it has to run faster. In the picture up to so many times. */
export const FASTER = 5;
const N = 400;
/** Time a drop needs from the start to a place on the way round, as a share of one round. */
const clock = (() => {
  const t = [0];
  for (let i = 0; i < N; i++) t.push(t[i] + 1 / (1 + (FASTER - 1) * gas((i + 0.5) / N)));
  return t.map((x) => x / t[N]);
})();
/** Place on the way round for a drop that has been travelling this share of a round. */
export function placeAt(share: number): number {
  const x = ((share % 1) + 1) % 1;
  let [lo, hi] = [0, N];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (clock[mid] <= x) lo = mid;
    else hi = mid;
  }
  return (lo + (x - clock[lo]) / (clock[hi] - clock[lo])) / N;
}
export const shareAt = (place: number): number => {
  const f = Math.min(N - 1e-6, Math.max(0, place * N));
  const i = Math.floor(f);
  return clock[i] + (clock[i + 1] - clock[i]) * (f - i);
};
