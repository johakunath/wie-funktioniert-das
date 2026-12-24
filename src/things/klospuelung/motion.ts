/**
 * Water levels of a cistern and a toilet bowl. Heights in metres, volumes in m³, time in seconds.
 * Tank heights count from the tank floor, bowl heights from the bathroom floor.
 */
export const TANK = {
  /** Water surface of the tank. */
  area: 0.0466,
  full: 0.21,
  /** The flush valve falls shut when the water is this low. */
  shut: 0.018,
  overflow: 0.234,
  /** Drop from the tank floor to the bowl adds to the push. */
  fall: 0.08,
  /** Opening of the flush valve times its flow coefficient, m². */
  hole: 0.0009,
  /** Tap flow with the float down: about 9 litres a minute. */
  supply: 0.00015,
};
/** Filling takes about a minute in real life. It is shown this many times faster. */
export const FILL_SPEED = 3;

export const FLOAT = {
  /** Pivot of the float arm above the tank floor, and its length to the ball. */
  pivot: 0.259,
  arm: 0.1,
  /** The arm cannot hang lower than this. */
  lowest: -1.25,
  /** From the closed position the valve is fully open after this angle. */
  travel: 0.16,
};

export const BOWL = {
  /** Highest point of the trap floor. Standing water always ends here. */
  weir: 0.187,
  /** Lowest point of the wall that dips into the water. */
  tongue: 0.135,
  rim: 0.388,
  weirWidth: 0.075,
};
/** Free water surface of the bowl at height y. */
const bowlArea = (y: number): number => 0.034 + Math.max(0, y - BOWL.weir) * 0.55;

export interface Water {
  tank: number;
  bowl: number;
  flushing: boolean;
  /** Flows of the last step, m³/s, as really shown. */
  filling: number;
  falling: number;
  leaving: number;
}
export const calm = (): Water => ({ tank: TANK.full, bowl: BOWL.weir, flushing: false, filling: 0, falling: 0, leaving: 0 });

/** Angle of the float arm when the ball rides on water of this height. 0 is level. */
export function floatAngle(tank: number): number {
  const sine = (tank - FLOAT.pivot) / FLOAT.arm;
  return Math.max(FLOAT.lowest, Math.asin(Math.min(1, Math.max(-1, sine))));
}
/** How far the float lets the fill valve open, 0 to 1. */
export function opening(angle: number): number {
  return Math.min(1, Math.max(0, (floatAngle(TANK.full) - angle) / FLOAT.travel));
}

/** `floatWorks` is false in the experiment: the ball has come off and the arm hangs down. */
export function step(water: Water, dt: number, floatWorks: boolean): Water {
  // Only the waiting is shortened, never the flush itself.
  const inflow = TANK.supply * (water.flushing ? 1 : FILL_SPEED) * (floatWorks ? opening(floatAngle(water.tank)) : 1);
  const down = water.flushing ? TANK.hole * Math.sqrt(2 * 9.81 * (water.tank + TANK.fall)) : 0;
  // Water above the top of the overflow pipe runs down its inside, straight into the bowl.
  const over = 1.7 * Math.PI * 0.034 * Math.max(0, water.tank - TANK.overflow) ** 1.5;
  const falling = down + over;
  const leaving = 1.7 * BOWL.weirWidth * Math.max(0, water.bowl - BOWL.weir) ** 1.5;
  const tank = Math.max(0, water.tank + ((inflow - falling) * dt) / TANK.area);
  const bowl = Math.max(BOWL.weir, water.bowl + ((falling - leaving) * dt) / bowlArea(water.bowl));
  return { tank, bowl, flushing: water.flushing && tank > TANK.shut, filling: inflow, falling, leaving };
}
