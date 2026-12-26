import type { Object3D, Vector3 } from 'three';

/** What the "Aufmachen" slider means right now. All values run from 0 to 1. */
export interface Phases {
  /** The near side comes off and the cut faces show. */
  cut: number;
  /** The shell turns to glass and the hall goes dark. */
  glass: number;
  /** The pieces float apart. */
  apart: number;
}

export interface PartText {
  name: string;
  /** One sentence for the child. Spoken aloud. */
  kid: string;
  /** The deeper text behind "Mehr wissen". */
  adult: string;
}

/** A stop on the "Verfolgen" ride. */
export interface Station {
  /** Position on the path, 0 to 1. */
  at: number;
  title: string;
  /** Spoken when the ride arrives. */
  text: string;
  /** Where the camera sits, seen from the drop, in scene units. */
  view: [number, number, number];
}

export type ControlKind =
  /** Spring-centred lever, -1 to 1. */
  | 'lever'
  /** Push button, sends 1 on press. */
  | 'push'
  /** Horizontal slide that stays where it is, 0 to 1. */
  | 'slide'
  /** Round knob, sends the wanted angle in turns. */
  | 'turn';

export interface Control {
  id: string;
  kind: ControlKind;
  label: string;
  icon: string;
}

export interface ThingTexts {
  parts: Record<string, PartText>;
  stations: Station[];
  experiment: {
    /** Completes "Was passiert, wenn ...?" */
    question: string;
    /** Spoken when it starts: what is different, and what to look at. */
    kid: string;
    adult: string;
  };
}

export interface HomeView {
  /** Direction from the target to the camera. */
  direction: [number, number, number];
  target: [number, number, number];
  /** Width and height that must fit on the screen, in scene units. */
  size: [number, number];
  /** How much further away the camera moves when the pieces are apart. */
  apartZoom: number;
  /** Where the middle of the picture moves to when the pieces are apart. */
  apartShift: [number, number, number];
  /** For a big thing with a small inside: the same for the cut and glass views. Negative goes closer. */
  cutZoom?: number;
  cutShift?: [number, number, number];
}

/** What a thing can be heard doing right now. Strengths run from 0 to 1. */
export interface Sound {
  /** Tones like a horn, each with its real pitch. */
  tones: { hz: number; power: number }[];
  /** Air that rushes out. */
  hiss: number;
  /** Something small and hard that is hit: heard once each time `count` changes. */
  knock?: { count: number; hz: number; power: number };
  /** Strings: struck each time `count` goes up. `level` is what a damper leaves of the tone. Known by their pitch, the list may change. */
  strings?: { hz: number; count: number; power: number; level: number }[];
  /** Steel tongues of a music box, plucked in the same way. Known by their place in the list, two may have the same pitch. */
  tongues?: { hz: number; count: number; power: number; level: number }[];
  /** Bells of thin metal: a blow adds to what still sounds, `power` is how loud it is after it. `level` 0: somebody holds it. */
  bells?: { hz: number; count: number; power: number; level: number }[];
}

/** The 3D machine behind one thing. The engine knows nothing else about it. */
export interface ThingModel {
  root: Object3D;
  home: HomeView;
  /** Radius of the soft contact shadow: x and z. */
  footprint: [number, number];
  setPhases(phases: Phases): void;
  /** "Anmachen" switched on or off. */
  setRunning(on: boolean): void;
  /** A control was moved. */
  input(control: string, value: number): void;
  /** Where a control stands, for controls that keep their place. */
  value(control: string): number;
  /** Advance the mechanism. Returns true while something moves. */
  step(dt: number): boolean;
  setExperiment(on: boolean): void;
  /** Position on the "Verfolgen" path. */
  pathAt(s: number, out: Vector3): Vector3;
  /** Bring the machine into the state that belongs to this place on the path; null ends the ride. */
  ride(s: number | null): void;
  /**
   * Things that travel: how far they have left the floor (camera and light come along) and how dark the sky is, 0 to 1.
   * `along`: how far they have driven off, in scene units. Only the camera goes with them.
   */
  around?(): { rise: number; dark: number; along?: [number, number, number] };
  /** Things that can be heard. Silent unless somebody tapped for it. */
  sound?(): Sound;
  /** Its sound is what it is for (a music box): "Anmachen" alone already lets it be heard. */
  musical?: boolean;
  /** Points that should not leave the picture while the machine moves. */
  keepInView?(): [number, number, number][];
  /** Tapping a part may also work it (the flush button). `index` is the place in a row of equal pieces. True: it was played, so do not name it. */
  tap?(part: string, object?: Object3D, index?: number): boolean | void;
}

export interface Thing {
  id: string;
  name: string;
  /** What a child asks. Read aloud on the shelf. */
  question: string;
  controls: Control[];
  texts: ThingTexts;
  load(): Promise<{ create(kit: import('./kit').Kit): ThingModel }>;
}
