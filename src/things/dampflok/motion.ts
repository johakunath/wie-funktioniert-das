import type { P2 } from '../../engine/kit';

// Metres and seconds. x goes forward, y up from the rail. The angle is the one of the near crank: 0 points forward.
// Rolling forward turns the wheels so that the angle gets smaller.
export const WHEEL = 0.5;
export const AXLES = [-1.25, 0, 1.25] as const;
export const CRANK = 0.25;
export const ROD = 1.55;
/** From the crosshead pin to the middle of the piston. */
export const PISTON_ROD = 1.1;
export const CYLINDER = { x: ROD + PISTON_ROD, bore: 0.17, gap: 0.03, disc: 0.12 } as const;
/** The other side of the engine is a quarter turn ahead, so that one of them can always push. */
export const QUARTER = Math.PI / 2;

/** Valve gear by Heusinger (Walschaerts), as far as it moves the valve of the near side. */
export const GEAR = {
  eccentric: 0.1,
  link: { x: 0.85, y: 1.005, tail: 0.36, half: 0.2 },
  radius: 1.07,
  valve: { x: 1.92, y: 0.92 },
  above: 0.085,
  below: 0.64,
  arm: 0.25,
  union: 0.34,
} as const;
/** The heads of the valve stand this far over the ports when it is in the middle. */
export const LAP = 0.025;
export const PORT = 0.045;

export const pin = (angle: number): P2 => [CRANK * Math.cos(angle), WHEEL + CRANK * Math.sin(angle)];
export const crosshead = (angle: number): number => CRANK * Math.cos(angle) + Math.sqrt(ROD ** 2 - (CRANK * Math.sin(angle)) ** 2);

/** Crossing of two circles, the one to the right of the way from a to b (`side` 1) or to the left. */
export function meet(a: P2, ra: number, b: P2, rb: number, side: 1 | -1): P2 {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.hypot(dx, dy);
  const along = (d * d + ra * ra - rb * rb) / (2 * d);
  const off = Math.sqrt(Math.max(0, ra * ra - along * along)) * side;
  return [a[0] + (dx * along + dy * off) / d, a[1] + (dy * along - dx * off) / d];
}

const LINK: P2 = [GEAR.link.x, GEAR.link.y];
/** Long enough that the link stands upright in the middle of its swing. */
export const ECCENTRIC_ROD = Math.hypot(GEAR.link.x, GEAR.link.y - GEAR.link.tail - WHEEL);
/** The small crank stands at a right angle to the line of its own rod, which runs a little uphill. */
export const SMALL_CRANK = QUARTER + Math.atan2(GEAR.link.y - GEAR.link.tail - WHEEL, GEAR.link.x);

export interface GearNow {
  eccentric: P2;
  tail: P2;
  /** How far the link leans. */
  lean: number;
  /** The block that slides in the link, the top, valve and bottom joint of the lever, and the arm of the crosshead. */
  block: P2;
  top: P2;
  stem: P2;
  bottom: P2;
  arm: P2;
  /** How far the valve is from its middle, forward is positive. */
  valve: number;
}
/** `notch` from 1 (full ahead) over 0 to -1 (full astern) lifts the block in the link. */
export function gear(angle: number, notch: number): GearNow {
  const eccentric: P2 = [GEAR.eccentric * Math.cos(angle + SMALL_CRANK), WHEEL + GEAR.eccentric * Math.sin(angle + SMALL_CRANK)];
  const tail = meet(eccentric, ECCENTRIC_ROD, LINK, GEAR.link.tail, 1);
  const lean = Math.atan2(tail[0] - LINK[0], LINK[1] - tail[1]);
  // The slot is part of a circle around the far end of the rod: in the middle position the notch moves nothing.
  const u = notch * GEAR.link.half;
  const local: P2 = [GEAR.radius - Math.sqrt(GEAR.radius ** 2 - u * u), -u];
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const block: P2 = [LINK[0] + local[0] * c - local[1] * s, LINK[1] + local[0] * s + local[1] * c];
  const arm: P2 = [crosshead(angle) + 0.03, WHEEL - GEAR.arm];
  // Two rods hold the lever, and its valve joint runs on a straight line: find place and slope.
  let [x, tilt] = [GEAR.valve.x, 0];
  const miss = (px: number, a: number): P2 => {
    const top: P2 = [px - GEAR.above * Math.sin(a), GEAR.valve.y + GEAR.above * Math.cos(a)];
    const bottom: P2 = [px + GEAR.below * Math.sin(a), GEAR.valve.y - GEAR.below * Math.cos(a)];
    return [Math.hypot(top[0] - block[0], top[1] - block[1]) - GEAR.radius, Math.hypot(bottom[0] - arm[0], bottom[1] - arm[1]) - GEAR.union];
  };
  for (let i = 0; i < 6; i++) {
    const [p, q] = miss(x, tilt);
    const e = 1e-5;
    const [px, qx] = miss(x + e, tilt).map((v, k) => (v - (k ? q : p)) / e);
    const [pa, qa] = miss(x, tilt + e).map((v, k) => (v - (k ? q : p)) / e);
    const det = px * qa - pa * qx;
    x -= (p * qa - pa * q) / det;
    tilt -= (px * q - qx * p) / det;
  }
  return {
    eccentric,
    tail,
    lean,
    block,
    top: [x - GEAR.above * Math.sin(tilt), GEAR.valve.y + GEAR.above * Math.cos(tilt)],
    stem: [x, GEAR.valve.y],
    bottom: [x + GEAR.below * Math.sin(tilt), GEAR.valve.y - GEAR.below * Math.cos(tilt)],
    arm,
    valve: x - GEAR.valve.x,
  };
}

/** Boiler pressure with a good fire, bar. */
export const FULL = 12;
const AREA = Math.PI * CYLINDER.bore ** 2;
/** Engine and a few wagons, kilograms, and what holds them back, newtons. */
const MASS = 60_000;
const DRAG = { still: 3000, speed: 8500, brake: 9000 } as const;

export interface Engine {
  angle: number;
  /** Metres a second, forward is positive, and the way so far. */
  speed: number;
  way: number;
  boiler: number;
  /** 0 to 1: how far the regulator is open, how well the fire burns. */
  regulator: number;
  fire: number;
  /** 1 ahead, -1 astern. */
  notch: number;
  /** Bar in the cylinders: near side in front of the piston and behind it, then the far side. */
  chambers: [number, number, number, number];
  /** Their ports: above 0 steam comes in, below 0 it goes out. */
  ports: [number, number, number, number];
  /** What goes up the chimney right now, 0 to 1, and how many puffs there were. */
  blast: number;
  puffs: number;
  /** Strength of the last puff. */
  puff: number;
}
export const parked = (): Engine => ({ angle: -1.05, speed: 0, way: 0, boiler: FULL, regulator: 0, fire: 1, notch: 1, chambers: [0, 0, 0, 0], ports: [0, 0, 0, 0], blast: 0, puffs: 0, puff: 0 });

export interface Hand {
  regulator: number;
  astern: boolean;
  fireOut: boolean;
}

/** Room for steam in front of the piston (`front` 1) or behind it, metres of cylinder. */
export const room = (angle: number, front: 1 | -1): number => {
  const middle = crosshead(angle) - ROD;
  return CRANK + CYLINDER.gap + 0.01 - front * middle;
};
/** Is steam let in (above 0) or out (below 0) there, and how wide is the port open? */
export function port(valve: number, front: 1 | -1): number {
  const v = valve * front;
  return v > LAP ? Math.min(1, (v - LAP) / PORT) : v < 0 ? Math.max(-1, v / PORT) : 0;
}

const follow = (now: number, to: number, by: number): number => now + Math.sign(to - now) * Math.min(Math.abs(to - now), by);
const STEP = 1 / 480;
export function step(now: Engine, dt: number, hand: Hand): Engine {
  const n: Engine = { ...now, chambers: [...now.chambers], ports: [...now.ports] };
  const parts = Math.max(1, Math.round(dt / STEP));
  const t = dt / parts;
  let out = 0;
  for (let k = 0; k < parts; k++) {
    n.regulator = follow(n.regulator, hand.regulator, t * 2.5);
    n.notch = follow(n.notch, hand.astern ? -1 : 1, t * 1.6);
    n.fire = follow(n.fire, hand.fireOut ? 0 : 1, t / 2.5);
    const chest = n.boiler * n.regulator;
    let push = 0;
    let used = 0;
    const turn = -n.speed / WHEEL;
    for (const side of [0, 1] as const) {
      const angle = n.angle + side * QUARTER;
      const { valve } = gear(angle, n.notch);
      const slope = (crosshead(angle + 1e-4) - crosshead(angle - 1e-4)) / 2e-4;
      let both = 0;
      for (const front of [1, -1] as const) {
        const i = side * 2 + (front === 1 ? 0 : 1);
        const open = port(valve, front);
        const space = room(angle, front);
        let p = n.chambers[i];
        // Shut in: the steam pushes on and gets weaker while it spreads out. Air is let in before there is a vacuum.
        p = Math.max(0, (p + 1) * (1 - (-front * slope * turn * t) / space) - 1);
        if (open > 0) {
          const next = p + (chest - p) * Math.min(1, open * 160 * t);
          used += Math.max(0, next - p) * space + Math.max(0, -front * slope * turn * t) * next;
          p = next;
        } else if (open < 0) {
          const next = p * (1 - Math.min(1, -open * 130 * t));
          const gone = (p - next) * space;
          out += gone;
          // The port has just opened on a full cylinder: tsch!
          if (p > 0.25 && n.ports[i] >= 0) {
            n.puffs++;
            n.puff = Math.min(1, (p / 7) ** 0.6);
          }
          p = next;
        }
        n.ports[i] = open;
        n.chambers[i] = p;
        both -= front * p;
      }
      push += both * 1e5 * AREA * slope * (-1 / WHEEL);
    }
    const hold = DRAG.still + (hand.regulator < 0.02 ? DRAG.brake : 0);
    const before = n.speed;
    if (n.speed === 0) {
      if (Math.abs(push) > hold) n.speed = ((push - Math.sign(push) * hold) / MASS) * t;
    } else {
      n.speed += ((push - Math.sign(n.speed) * hold - DRAG.speed * n.speed) / MASS) * t;
      if (Math.sign(n.speed) !== Math.sign(before)) n.speed = 0;
    }
    n.angle += (-n.speed / WHEEL) * t;
    n.way += n.speed * t;
    n.boiler = Math.max(0, n.boiler - used * 0.025 + n.fire * (FULL - n.boiler) * 0.9 * t - (1 - n.fire) * 0.3 * t);
    if (n.fire === 1 && n.boiler > FULL - 0.01) n.boiler = FULL;
  }
  n.blast += (Math.min(1, out / Math.max(dt, 1e-3) / 9) - n.blast) * Math.min(1, dt * 22);
  if (n.blast < 0.003) n.blast = 0;
  return n;
}
