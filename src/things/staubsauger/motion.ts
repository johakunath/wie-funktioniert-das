import type { P2 } from '../../engine/kit';

// --- air ------------------------------------------------------------------------
/** Fan at full speed: greatest suction (closed) in kilopascal, greatest flow (nothing in the way) in litres a second. */
export const FAN = { most: 20, free: 60, turns: 32_000 } as const;
/** Flow with the nozzle on the rug, litres a second. */
export const WORK = 35;
/** Everything the air has to squeeze through: suction needed = RESIST x flow squared. */
export const RESIST = (FAN.most * (1 - WORK / FAN.free)) / WORK ** 2;
/** Openings in square metres. */
export const AREA = { nozzle: 0.002, tube: Math.PI * 0.0175 ** 2 } as const;

/** Flow in litres a second for a fan that turns at `speed` (0 to 1.2), with a sock in the tube or without. */
export function flow(speed: number, sock = 0): number {
  if (speed <= 0) return 0;
  // most x speed² x (1 - q / (free x speed)) = resist x q²
  const r = RESIST * (1 + sock * 4000);
  const b = (FAN.most * speed) / FAN.free;
  return (-b + Math.sqrt(b * b + 4 * r * FAN.most * speed * speed)) / (2 * r);
}
/** Suction in front of the fan, kilopascal. */
export const suction = (speed: number, q: number): number => (speed <= 0 ? 0 : FAN.most * speed * speed * (1 - q / (FAN.free * speed)));
/** Metres a second of `q` litres a second through an opening. */
export const wind = (q: number, area: number): number => q / 1000 / area;
/** The motor for this setting. Without air to move it has less to do and turns faster. */
export const wanted = (drive: number, q: number): number => (drive <= 0 ? 0 : drive * (1 + 0.18 * (1 - Math.min(1, q / (WORK * drive)))));

// --- dirt ------------------------------------------------------------------------
export interface Kind {
  /** Metres and kilogram for each cubic metre. */
  size: number;
  dense: number;
}
export const KINDS: Kind[] = [
  { size: 0.004, dense: 15 }, // fluff
  { size: 0.004, dense: 400 }, // crumb
  { size: 0.006, dense: 1200 }, // bead
];
/** Wind that carries a round body upwards against its weight, metres a second. */
export const carries = ({ size, dense }: Kind): number => Math.sqrt((4 * 9.81 * size * dense) / (3 * 0.45 * 1.2));

/** Everything inside is shown so many times slower than it is. */
export const SLOWER = 25;

// --- places, metres ----------------------------------------------------------------
export const TUBE = 0.7;
/** Where the tube starts above the nozzle, and which way it leans. */
export const LEAN: P2 = [0.44, 0.898];
export const REACH: P2 = [-0.7, -0.36];
export const BIN = { r: 0.066, low: 0.088, top: 0.31, x: 0.17 } as const;
export const RUG = 0.024;

export interface Grain {
  kind: 0 | 1 | 2;
  place: 'rug' | 'lift' | 'way' | 'whirl' | 'bin' | 'fall';
  /** On the rug; while falling and lifting `t` runs from 0 to 1. */
  x: number;
  z: number;
  t: number;
  /** Metres along tube and hose. */
  s: number;
  /** In the whirl: angle and height. In the bin: its number. */
  a: number;
  y: number;
  n: number;
}

export interface Cleaner {
  speed: number;
  flow: number;
  sock: number;
  /** Middle of the nozzle, and where the hand wants it. */
  nozzle: number;
  angle: number;
  /** Metres the air has travelled in the picture. */
  travelled: number;
  grains: Grain[];
}

const chance = (() => {
  let a = 4711;
  return (): number => {
    a = (a * 16807 + 11) % 2147483647;
    return a / 2147483647;
  };
})();
const spill = (g: Grain, place: 'rug' | 'fall'): Grain => ({ ...g, place, x: REACH[0] - 0.03 + chance() * (REACH[1] - REACH[0] + 0.06), z: -0.1 + chance() * 0.21, t: place === 'fall' ? -chance() * 0.5 : 0, s: 0 });
/** On the ride the dirt lies under the nozzle and goes up one piece after the other. */
const under = (g: Grain, nozzle: number, soon: number): Grain => ({ ...spill(g, 'rug'), x: nozzle + (chance() - 0.5) * 0.085, t: -chance() * soon });
export const feed = (s: Cleaner): Cleaner => ({ ...s, grains: s.grains.map((g) => under(g, s.nozzle, 5)) });

export const MANY = [22, 30, 16] as const;
export const parked = (): Cleaner => ({
  speed: 0,
  flow: 0,
  sock: 0,
  nozzle: (REACH[0] + REACH[1]) / 2,
  angle: 0,
  travelled: 0,
  grains: MANY.flatMap((many, kind) => Array.from({ length: many }, () => spill({ kind: kind as 0 | 1 | 2, place: 'rug', x: 0, z: 0, t: 0, s: 0, a: 0, y: 0, n: 0 }, 'rug'))),
});

/** Tip the bin out on the rug again. */
export const tip = (s: Cleaner): Cleaner => ({ ...s, grains: s.grains.map((g) => (g.place === 'bin' ? spill(g, 'fall') : g)) });

/** Speed of the air in the tube as it is shown, metres a second. */
export const pace = (q: number): number => wind(q, AREA.tube) / SLOWER;

export interface Hand {
  drive: number;
  nozzle: number;
  sock: boolean;
  /** Length of the way from the nozzle to the whirl, and where on it the hose is highest, metres. */
  way: number;
  crest: number;
  /** For the ride: dirt goes back to the rug by itself. */
  again?: boolean;
}

export function step(now: Cleaner, dt: number, hand: Hand): Cleaner {
  const ease = (a: number, b: number, time: number): number => {
    const next = b + (a - b) * Math.exp(-dt / time);
    return Math.abs(next - b) < 0.001 ? b : next;
  };
  const sock = ease(now.sock, hand.sock ? 1 : 0, 0.15);
  const speed = ease(now.speed, wanted(hand.drive, now.flow), 0.35);
  const q = flow(speed, sock);
  const nozzle = ease(now.nozzle, hand.nozzle, 0.12);
  const mouth = wind(q, AREA.nozzle);
  let full = now.grains.filter((g) => g.place === 'bin').length;
  const grains = now.grains.map((g): Grain => {
    const heavy = carries(KINDS[g.kind]);
    switch (g.place) {
      case 'rug':
        if (g.t < 0) return { ...g, t: Math.min(0, g.t + dt) };
        return mouth > heavy && Math.abs(g.x - nozzle) < 0.045 ? { ...g, place: 'lift', t: 0 } : g;
      case 'lift': {
        const t = g.t + dt * 5;
        return t >= 1 ? { ...g, place: 'way', s: 0 } : { ...g, t };
      }
      case 'fall': {
        const t = g.t + dt * 2.2;
        return t >= 1 ? { ...g, place: 'rug', t: 0 } : { ...g, t };
      }
      case 'way': {
        // The wind carries it, its weight holds it back. Behind the highest place it slides on by itself.
        const drive = wind(q, AREA.tube) - heavy;
        const v = g.s > hand.crest ? Math.max(0.25, drive / SLOWER) : Math.max(-0.5, drive / SLOWER);
        // Nothing gets past the sock.
        let next = g.s + v * dt;
        if (sock > 0.5 && g.s <= SOCK) next = Math.min(next, SOCK);
        if (next < 0) return { ...spill(g, 'rug'), x: nozzle + (chance() - 0.5) * 0.06, t: 0 };
        return next >= hand.way ? { ...g, place: 'whirl', a: Math.PI / 2, y: BIN.top, t: 0 } : { ...g, s: next };
      }
      case 'whirl': {
        // Pressed against the wall it goes round and round, and sinks.
        const round = (pace(q) * 0.55) / BIN.r;
        const y = g.y - dt * (0.055 + 0.05 * g.kind);
        const floor = BIN.low + bed(full);
        if (y > floor) return { ...g, a: g.a - round * dt, y };
        return { ...g, place: 'bin', n: full++, t: 0 };
      }
      case 'bin':
        if (!hand.again) return g;
        return g.t > 1 ? under(g, nozzle, 2) : { ...g, t: g.t + dt };
    }
  });
  const shown = Math.min(speed, 1.3) * 2.6;
  return { speed, flow: q, sock, nozzle, angle: now.angle + shown * 2 * Math.PI * dt, travelled: now.travelled + pace(q) * dt, grains };
}

/** Where the sock sits, metres above the nozzle. */
export const SOCK = 0.3;

const LAYER = 13;
/** Height of the heap for so many pieces. */
export const bed = (n: number): number => Math.floor(n / LAYER) * 0.0095;
/** Place of piece `n` in the bin: [x, y, z] from the middle of its floor. */
export function heap(n: number): [number, number, number] {
  const k = n % LAYER;
  const a = n * 2.39996;
  const r = Math.sqrt((k + 0.4) / LAYER) * (BIN.r - 0.008);
  return [Math.cos(a) * r, bed(n) + 0.006, Math.sin(a) * r];
}
