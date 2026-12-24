/**
 * A torch with two D cells and a filament bulb. Lengths in millimetres, +x is the front,
 * electricity in volts, amperes and ohms, temperature in kelvin, time in seconds.
 */
export const TORCH = {
  /** Travel of the switch. It is off at 0 and pulled back to switch on. */
  travel: 9,
  /** The bridge starts here (its rear end, switched off) and the rear strip ends there. */
  bridge: 3,
  stripEnd: -2,
  /** The lid moves this far back per turn, and can be loosened by this many turns. */
  pitch: 3,
  loosest: 3,
  /** The spring gives a little, so the first bit of a turn does not break the contact yet. */
  give: 0.4,
  /** Room for the spring between battery and lid when the lid is tight, and its length without load. */
  springRoom: 14,
  springFree: 25,
  /** Thickness of the slip of paper in the experiment, drawn thicker than real paper. */
  paper: 0.8,
};

export const POWER = {
  /** One cell. */
  volts: 1.5,
  cellOhms: 0.2,
  /** All touching places together. */
  contactOhms: 0.2,
};

/** Bulb 2.5 V, 0.3 A. */
export const BULB = {
  volts: 2.5,
  amps: 0.3,
  /** Temperature of the wire at that voltage. */
  kelvin: 2500,
  /** Resistance of tungsten grows with this power of the temperature. */
  exponent: 1.2,
  /** Heat needed per kelvin: 8 mm of wire, 0.03 mm thick. J/K. */
  heat: 1.7e-5,
};
export const ROOM = 293;

export interface Contacts {
  /** 0 off to 1 pulled all the way back. */
  slide: number;
  /** Turns of the lid: 0 tight, negative is loosened. */
  lid: number;
  paper: boolean;
  /** Pulled apart by the slider "Aufmachen". */
  apart: boolean;
}

export const bridgeEnd = (slide: number): number => TORCH.bridge - slide * TORCH.travel;
export const lidGap = (lid: number): number => Math.max(0, -lid * TORCH.pitch);

export const switchCloses = (slide: number): boolean => bridgeEnd(slide) <= TORCH.stripEnd;
export const lidCloses = (lid: number): boolean => lidGap(lid) <= TORCH.give;

/** Power flows only if the circle is closed at every single place. */
export const closed = (c: Contacts): boolean => switchCloses(c.slide) && lidCloses(c.lid) && !c.paper && !c.apart;

/** The hotter the wire, the harder it is for the power to get through. */
export const wireOhms = (kelvin: number): number => (BULB.volts / BULB.amps) * (kelvin / BULB.kelvin) ** BULB.exponent;

export function amps(kelvin: number, isClosed: boolean): number {
  if (!isClosed) return 0;
  return (2 * POWER.volts) / (2 * POWER.cellOhms + POWER.contactOhms + wireOhms(kelvin));
}

/** The wire loses its heat as light and warmth: with the fourth power of its temperature. */
const LOSS = (BULB.volts * BULB.amps) / (BULB.kelvin ** 4 - ROOM ** 4);
const TICK = 0.0004;

/** Temperature of the wire after `dt` seconds. */
export function heat(kelvin: number, isClosed: boolean, dt: number): number {
  let t = kelvin;
  for (let left = dt; left > 1e-9; left -= TICK) {
    const h = Math.min(TICK, left);
    const i = amps(t, isClosed);
    t += ((i * i * wireOhms(t) - LOSS * (t ** 4 - ROOM ** 4)) * h) / BULB.heat;
  }
  return Math.max(ROOM, t);
}

/** Where the temperature settles while the torch is on. */
export const HOT = ((): number => {
  let t = BULB.kelvin;
  for (let i = 0; i < 40; i++) t = heat(t, true, 0.05);
  return t;
})();

/** Visible light, 0 to 1. It grows much faster than the temperature: a wire at half the heat is dark. */
export const light = (kelvin: number): number => Math.min(1, (kelvin / HOT) ** 9);
