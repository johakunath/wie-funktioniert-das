import { clamp, mix, smooth } from '../../engine/opening';

/** Wind turbine. Seconds, radians and kilowatts. The rotor is calculated with its real radius, only the drawing is shorter. */
export const RADIUS = 40;
const AIR = 1.225;
const AREA = Math.PI * RADIUS ** 2;
/** Share of the wind's energy that a good rotor takes. More than 16/27 is impossible. */
export const SHARE = 0.4;
/** The tip runs seven times as fast as the wind. */
export const TIP = 7;
export const RATED = 2000;
/** Starts to turn, full power, storm, end of the storm. Metres a second. */
export const WIND = { start: 3, full: 12, storm: 25, calm: 21, most: 32 };
export const FASTEST = (17 / 60) * 2 * Math.PI;
/** What the wind could deliver at this speed: twice the wind, eight times the power. */
export const offer = (wind: number): number => (0.5 * AIR * AREA * SHARE * wind ** 3) / 1000;
/** From here on the rotor does not get faster any more. */
export const TOP = (FASTEST * RADIUS) / TIP;
export const windAt = (slide: number): number => WIND.most * clamp(slide) ** 1.5;
export const slideAt = (wind: number): number => (wind / WIND.most) ** (1 / 1.5);

/** Teeth. The rotor turns the arm with the three planets, the ring stands still, the sun runs away. */
export const TEETH = { ring: 48, planet: 18, sun: 12, wheel: 40, pinion: 10, crown: 60, drive: 12 };
/** Size of the teeth in the planetary stage: diameter for each tooth, and how far they stand out of the middle circle. */
const MODULE = 0.048;
export const TALL = 0.036;
export const radius = (n: number): number => (n * MODULE) / 2;
/** Radius of a toothed outline at angle `a`, with a tooth at angle 0. For teeth that look inwards `tall` is negative. */
export const rim = (n: number, r: number, tall: number, a: number): number => r + tall * (smooth(0.15, 0.85, 0.5 + 0.5 * Math.cos(n * a)) * 2 - 1);
export const FIRST = 1 + TEETH.ring / TEETH.sun;
export const SECOND = TEETH.wheel / TEETH.pinion;
export const RATIO = FIRST * SECOND;
export const POLES = 8;

export const FEATHER = Math.PI / 2;
const DEG = Math.PI / 180;
/** The wind changes to these directions one after the other. */
export const DIRECTIONS = [0, 48, -22, 30, 68, 12].map((a) => a * DEG);
export const TURN = { least: -45 * DEG, most: 90 * DEG };

export interface Mill {
  wind: number;
  /** Where the wind comes from, and where the head looks. */
  from: number;
  yaw: number;
  /** Turns of the rotor so far, and its speed. */
  angle: number;
  speed: number;
  /** Blades: 0 is flat against the wind, a quarter turn is edge on. */
  pitch: number;
  storm: boolean;
  /** 1 when the magnets are gone. */
  gone: number;
  /** For what one sees flowing: way of the wind and current through the cable. */
  blown: number;
  sent: number;
}
export interface Wish { wind: number; from: number; yaw: number; gone: boolean }
export const fresh = (): Mill => ({ wind: 0, from: 0, yaw: 0, angle: 0, speed: 0, pitch: FEATHER, storm: false, gone: 0, blown: 0, sent: 0 });
export const wish = (): Wish => ({ wind: 0, from: 0, yaw: 0, gone: false });

/** Wind that hits the rotor from the front. */
export const facing = (m: Mill): number => m.wind * Math.max(0, Math.cos(m.yaw - m.from));
/** How the blades stand: flat to catch the wind, a bit turned away when there is too much, edge on in a storm. */
export function pitchFor(m: Mill): number {
  const v = facing(m);
  if (m.storm || v < WIND.start) return FEATHER;
  const spill = v <= WIND.full ? 0 : 23.5 * DEG * ((v - WIND.full) / (WIND.storm - WIND.full)) ** 0.62;
  // Without a load the blades have to brake.
  return spill + m.gone * 14 * DEG;
}
export function speedFor(m: Mill): number {
  const v = facing(m);
  return v < WIND.start || m.storm ? 0 : Math.min(FASTEST, (TIP * v) / RADIUS);
}
/** Electric power. It hangs on the speed of the rotor, and no magnet means no power. */
export function power(m: Mill): number {
  const most = Math.max(1, Math.min(RATED, offer(facing(m))) / offer(TOP));
  return Math.min(RATED, offer((m.speed * RADIUS) / TIP) * most) * (1 - m.gone);
}

const follow = (now: number, goal: number, by: number): number => (now < goal ? Math.min(goal, now + by) : Math.max(goal, now - by));
export const TICK = 1 / 60;
export function step(m: Mill, w: Wish, dt: number): Mill {
  const n = Math.max(1, Math.round(dt / TICK));
  for (let i = 0; i < n; i++) m = tick(m, w, dt / n);
  return m;
}
function tick(m: Mill, w: Wish, dt: number): Mill {
  const wind = follow(m.wind, w.wind, dt * Math.max(3, 1.6 * Math.abs(w.wind - m.wind)));
  const storm = wind > WIND.storm || (m.storm && wind > WIND.calm);
  const next: Mill = { ...m, wind, storm, from: follow(m.from, w.from, dt * 35 * DEG), yaw: follow(m.yaw, w.yaw, dt * 45 * DEG), gone: follow(m.gone, w.gone ? 1 : 0, dt / 0.8) };
  next.pitch = follow(m.pitch, pitchFor(next), dt * 22 * DEG);
  // Blades that stand edge on do not pull.
  const pull = 1 - smooth(35 * DEG, 80 * DEG, next.pitch);
  const goal = speedFor(next) * pull;
  next.speed = m.speed + (goal - m.speed) * (1 - Math.exp(-dt / 2.2));
  if (goal === 0 && next.speed < 0.012) next.speed = 0;
  next.angle = m.angle + next.speed * dt;
  next.blown = m.blown + wind * dt;
  next.sent = m.sent + (power(next) / RATED) ** 0.5 * dt;
  return next;
}
export const calm = (m: Mill, w: Wish): boolean =>
  m.wind === 0 && w.wind === 0 && m.speed === 0 && m.pitch === pitchFor(m) && m.yaw === w.yaw && m.from === w.from && m.gone === (w.gone ? 1 : 0);

/** Lamps of eight houses: how bright each one is. */
export const HOUSES = 8;
export const lamp = (kilowatt: number, house: number): number => clamp((kilowatt / RATED) * HOUSES - house);

// --- teeth that fit into each other. Angles are measured in the plane of the wheel, a tooth points along the angle --------------------------------
export interface Train { arm: number; planets: { at: number; turn: number }[]; sun: number; pinion: number }
/** `UP` is where the pinion sits above the big wheel. */
export const UP = Math.PI / 2;
export function train(angle: number): Train {
  const arm = angle;
  const sun = angle * FIRST;
  const { planet, sun: s, wheel, pinion } = TEETH;
  const meshed = (a: number, z: number, turn: number, own: number): number => a + Math.PI - (Math.PI - z * (a - turn)) / own;
  return {
    arm, sun,
    planets: [0, 1, 2].map((k) => {
      const at = arm + (k * 2 * Math.PI) / 3;
      return { at, turn: meshed(at, s, sun, planet) };
    }),
    pinion: meshed(UP, wheel, sun, pinion),
  };
}
/** The little yaw wheel at `at` on the head runs round the fixed crown of the tower. */
export const drive = (yaw: number, at: number): number => {
  const a = at + yaw;
  return a + Math.PI - (Math.PI - TEETH.crown * a) / TEETH.drive - yaw;
};

/** The wind goes on slower behind the rotor, because it has given something away. */
export const wake = (m: Mill): number => mix(1, 0.6, clamp(m.speed / FASTEST) * (1 - 0.6 * m.gone));
