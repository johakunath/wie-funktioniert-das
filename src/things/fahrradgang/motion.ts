/**
 * Chain drive of a 20 inch children's bike. Millimetres, newtons, kilograms, seconds; turns of crank and wheel in
 * whole turns, clockwise as seen from the chain side. The plane is u (to the front of the bike) and v (up),
 * measured from the ground under the bike.
 */
export const PITCH = 12.7; // half an inch from pin to pin
export const RING = 36;
/** Sprockets, first gear first: the big ones are for the mountain. */
export const SPROCKETS = [28, 24, 22, 20, 18, 16, 14];
export const GEARS = SPROCKETS.length;

export const BIKE = {
  axle: [-180, 250] as [number, number],
  bracket: [190, 238] as [number, number],
  wheel: 250,
  crank: 127,
  /** Child and bike. */
  mass: 31,
  /** Rolling and air resistance as a share of the weight. */
  drag: 0.012,
  /** The hill of the experiment: 10 metres up on 100. */
  hill: 0.1,
};

export const LEGS = {
  /** What a child of 22 kg can press at most: its own weight, averaged over a turn of the crank. N mm. */
  most: 22 * 9.81 * BIKE.crank * (2 / Math.PI),
  /** Whole weight on the pedal while the crank points forward, N mm. */
  peak: 22 * 9.81 * BIKE.crank,
  /** Slowest way to get on, turns per second. */
  crawl: 0.12,
  /** Without any load the legs cannot go faster than this. Turns per second. */
  fastest: 200 / 60,
};

/** Radius on which the chain runs. One turn takes in exactly as many links as there are teeth. */
export const radius = (teeth: number): number => (teeth * PITCH) / (2 * Math.PI);

/** Between two gears the chain is on its way from one sprocket to the next. */
export function teethAt(gear: number): number {
  const i = Math.min(GEARS - 2, Math.max(0, Math.floor(gear)));
  return SPROCKETS[i] + (SPROCKETS[i + 1] - SPROCKETS[i]) * (gear - i);
}
export const ratio = (gear: number): number => RING / teethAt(gear);
/** Way of the bike for one turn of the pedals, metres. */
export const development = (gear: number): number => (ratio(gear) * 2 * Math.PI * BIKE.wheel) / 1000;

/** Force that the road asks of the tyre, N. */
export const push = (slope: number): number => BIKE.mass * 9.81 * (Math.sin(Math.atan(slope)) + BIKE.drag);
/** Torque on the crank needed for that, N mm. */
export const load = (gear: number, slope: number): number => push(slope) * BIKE.wheel * ratio(gear);
/**
 * The harder the legs have to press, the slower they get. Above their average force only the moment with the pedal in
 * front still helps, where the whole weight pushes: then it goes on in small jerks, slowly but just enough to shift.
 */
export const legSpeed = (torque: number): number => (torque >= LEGS.peak ? 0 : Math.max(LEGS.crawl, LEGS.fastest * (1 - torque / LEGS.most)));

// --- the run of the chain ----------------------------------------------------------

export const PULLEY = 11;
const CAGE = 56;
/** Links of the chain. */
export const LINKS = 96;

interface Wheel {
  u: number;
  v: number;
  r: number;
  /** 1 turns clockwise, -1 the other way round. */
  sense: 1 | -1;
}
interface Leg {
  wheel: Wheel;
  /** Direction angle with which the chain arrives, and the angle it turns through on the wheel. */
  angle: number;
  wrap: number;
  arc: number;
  /** Straight run to the next wheel. */
  from: [number, number];
  to: [number, number];
  straight: number;
}
export interface ChainPath {
  legs: Leg[];
  length: number;
  guide: Wheel;
  tension: Wheel;
  cage: number;
}

const TAU = Math.PI * 2;
const turn = (a: number): number => ((a % TAU) + TAU) % TAU;

/** Closed loop: sprocket, chainring, tension pulley, guide pulley. */
function loop(wheels: Wheel[]): { legs: Leg[]; length: number } {
  const n = wheels.length;
  const out = wheels.map((a, i) => {
    const b = wheels[(i + 1) % n];
    const [du, dv] = [b.u - a.u, b.v - a.v];
    const far = Math.hypot(du, dv);
    const [ra, rb] = [a.sense * a.r, b.sense * b.r];
    const angle = Math.atan2(dv, du) - Math.asin((ra - rb) / far);
    const [nu, nv] = [-Math.sin(angle), Math.cos(angle)];
    return { angle, from: [a.u + ra * nu, a.v + ra * nv] as [number, number], to: [b.u + rb * nu, b.v + rb * nv] as [number, number], straight: Math.sqrt(far * far - (ra - rb) ** 2) };
  });
  let length = 0;
  const legs = wheels.map((wheel, i): Leg => {
    const arriving = out[(i + n - 1) % n].angle;
    const wrap = turn(wheel.sense * (arriving - out[i].angle));
    const arc = wrap * wheel.r;
    length += arc + out[i].straight;
    return { wheel, angle: arriving, wrap, arc, from: out[i].from, to: out[i].to, straight: out[i].straight };
  });
  return { legs, length };
}

/**
 * Middle of the guide pulley: a little below the sprocket. As long as the chain still lies on a bigger one than the
 * derailleur stands under, the pulley stays below that one, or it would run into its teeth.
 */
export function guideAt(gear: number, mech: number): [number, number] {
  return [BIKE.axle[0] + 10, BIKE.axle[1] - radius(Math.max(teethAt(gear), teethAt(mech))) - radius(PULLEY) - 11];
}

/**
 * The chain has a fixed length. The spring turns the cage with the two pulleys until no slack is left:
 * `cage` is the angle from the guide pulley to the tension pulley that uses up the whole chain.
 */
export function chain(gear: number, mech: number): ChainPath {
  const sprocket: Wheel = { u: BIKE.axle[0], v: BIKE.axle[1], r: radius(teethAt(gear)), sense: 1 };
  const ring: Wheel = { u: BIKE.bracket[0], v: BIKE.bracket[1], r: radius(RING), sense: 1 };
  const [gu, gv] = guideAt(gear, mech);
  const guide: Wheel = { u: gu, v: gv, r: radius(PULLEY), sense: -1 };
  const at = (cage: number): Wheel => ({ u: gu + Math.cos(cage) * CAGE, v: gv + Math.sin(cage) * CAGE, r: radius(PULLEY), sense: 1 });
  const wanted = LINKS * PITCH;
  // Straight back and slightly up takes up the most chain, forwards the least.
  let [lo, hi] = [-Math.PI * 1.02, -0.12];
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (loop([sprocket, ring, at(mid), guide]).length > wanted) lo = mid;
    else hi = mid;
  }
  const cage = (lo + hi) / 2;
  const tension = at(cage);
  return { ...loop([sprocket, ring, tension, guide]), guide, tension, cage };
}

/** Which stretch of the chain: on a wheel (0, 2, 4, 6) or straight behind it (1, 3, 5, 7), and how far along, 0 to 1. */
export interface Spot {
  u: number;
  v: number;
  run: number;
  t: number;
}
/** Point on the chain, in millimetres from where it meets the sprocket, in the direction it moves. */
export function along(path: ChainPath, s: number, spot: Spot): Spot {
  let left = ((s % path.length) + path.length) % path.length;
  for (let i = 0; i < path.legs.length; i++) {
    const { wheel, angle, arc, from, to, straight } = path.legs[i];
    if (left <= arc) {
      const a = angle - (wheel.sense * left) / wheel.r;
      spot.u = wheel.u - wheel.sense * wheel.r * Math.sin(a);
      spot.v = wheel.v + wheel.sense * wheel.r * Math.cos(a);
      spot.run = i * 2;
      spot.t = arc ? left / arc : 0;
      return spot;
    }
    left -= arc;
    if (left <= straight || i === path.legs.length - 1) {
      const t = Math.min(1, left / straight);
      spot.u = from[0] + (to[0] - from[0]) * t;
      spot.v = from[1] + (to[1] - from[1]) * t;
      spot.run = i * 2 + 1;
      spot.t = t;
      return spot;
    }
    left -= straight;
  }
  return spot;
}
/** Where a wheel's lowest-numbered contact point (straight up from its middle) lies on the chain. */
export function topOf(path: ChainPath, leg: number): number {
  let s = 0;
  for (let i = 0; i < leg; i++) s += path.legs[i].arc + path.legs[i].straight;
  const { angle, wheel } = path.legs[leg];
  // The chain moves level on top of a wheel (direction 0) or below it, if it turns the other way.
  const level = wheel.sense === 1 ? 0 : Math.PI;
  let turned = turn(wheel.sense * (angle - level));
  if (turned > Math.PI) turned -= TAU;
  return s + turned * wheel.r;
}

// --- riding -----------------------------------------------------------------------------

export interface Ride {
  crank: number;
  /** Turns per second. */
  crankRate: number;
  /** Turn of the sprockets and of the wheel. They differ by what the freewheel has slipped. */
  sprocket: number;
  wheel: number;
  wheelRate: number;
  /** Gear the chain is on and the one the derailleur stands under, 0 to 6. */
  gear: number;
  mech: number;
  /** Torque on the crank, N mm. */
  torque: number;
}
export const parked = (gear: number): Ride => ({ crank: 0, crankRate: 0, sprocket: 0, wheel: 0, wheelRate: 0, gear, mech: gear, torque: 0 });

/** Teeth of chain that have to run by before the next sprocket has caught it. */
const CLIMB = 11;
/** How strongly the crank follows the finger, 1/s. */
const FOLLOW = 15;

/** `goal` is where the hand wants the crank, in turns. */
export function step(ride: Ride, dt: number, goal: number, target: number, slope: number): Ride {
  const r = ride.gear;
  const mech = ride.mech + Math.min(dt * 7, Math.max(-dt * 7, target - ride.mech));
  const k = ratio(r);
  const wish = (goal - ride.crank) * FOLLOW;
  const needed = load(r, slope);
  // Backwards nothing holds on: the freewheel slips. Forwards the legs feel the road as soon as the pawls grip.
  let rate = Math.max(-2, Math.min(LEGS.fastest, wish));
  const gripping = rate * k >= ride.wheelRate - 1e-6 && rate > 1e-4;
  const top = legSpeed(needed);
  if (gripping) rate = Math.min(rate, Math.max(top, 0));
  rate = ride.crankRate + (rate - ride.crankRate) * (1 - Math.exp(-dt * 22));
  if (Math.abs(rate) < 1e-4) rate = 0;
  const slowing = (push(slope) / BIKE.mass) * 1000 / (TAU * BIKE.wheel);
  const rolling = Math.max(0, ride.wheelRate - slowing * dt);
  const wheelRate = Math.max(rolling, rate * k);
  const moved = Math.abs(rate) * dt * RING;
  const gear = Math.abs(mech - r) < 1e-4 ? mech : r + Math.max(-moved / CLIMB, Math.min(moved / CLIMB, mech - r));
  const pressing = gripping ? Math.min(LEGS.most, top > 0 ? needed : LEGS.most) * Math.min(1, wish) : 0;
  return {
    crank: ride.crank + rate * dt,
    crankRate: rate,
    sprocket: ride.sprocket + rate * k * dt,
    wheel: ride.wheel + wheelRate * dt,
    wheelRate,
    gear,
    mech,
    torque: ride.torque + (pressing - ride.torque) * (1 - Math.exp(-dt * 12)),
  };
}
