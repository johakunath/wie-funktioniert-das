import { Vector3 } from 'three';
import { isSpeaking } from './speech';
import type { Station } from './types';

const PACE = 0.05; // of the whole path per second
const MIN_STOP = 1.6;
const MAX_STOP = 11;
/** Scene units in one picture. */
const GAP = 0.025;

/**
 * Where two pieces of a path do not quite meet, the drop would hop. It slides over instead: what is missing fades away in a moment.
 * A drop that is simply fast (in the drum of a washing machine) is left alone, because it was just as fast a moment ago.
 */
export class Smooth {
  private readonly rest = new Vector3();
  private readonly last = new Vector3();
  private pace = 0;
  private known = false;

  reset(): void {
    this.known = false;
    this.rest.set(0, 0, 0);
    this.pace = 0;
  }
  get settled(): boolean {
    return this.rest.lengthSq() === 0;
  }
  /** Changes `at` to the place where the drop is shown. */
  apply(at: Vector3, dt: number): Vector3 {
    const way = this.known ? at.distanceTo(this.last) : 0;
    if (way > GAP && way > this.pace * 4) this.rest.add(this.last).sub(at);
    this.pace = way;
    this.known = true;
    this.last.copy(at);
    this.rest.multiplyScalar(Math.exp(-dt / 0.12));
    if (this.rest.length() < 1e-3) this.rest.set(0, 0, 0);
    return at.add(this.rest);
  }
}

/** Moves the drop along the path and stops at every station until its sentence is over. */
export class Ride {
  s = 0;
  index = 0;
  playing = true;
  private stop = 0;

  constructor(
    private readonly stations: Station[],
    private readonly onStation: (index: number, speak: boolean) => void,
  ) {
    this.arrive(0, true);
  }

  /** Returns true if the drop moved. */
  step(dt: number): boolean {
    if (!this.playing) return false;
    if (this.stop > 0) {
      this.stop += dt;
      const needed = Math.max(MIN_STOP, this.stations[this.index].text.length * 0.035);
      if (this.stop < needed || (isSpeaking() && this.stop < MAX_STOP)) return false;
      this.stop = 0;
    }
    const next = this.stations[this.index + 1];
    this.s = Math.min(1, this.s + dt * PACE);
    if (next && this.s >= next.at) {
      this.s = next.at;
      this.arrive(this.index + 1, true);
    }
    if (this.s >= 1) this.playing = false;
    return true;
  }

  scrub(s: number): void {
    this.playing = false;
    this.stop = 0;
    this.s = s;
    let index = 0;
    this.stations.forEach((station, i) => {
      if (s >= station.at - 0.004) index = i;
    });
    if (index !== this.index) this.arrive(index, false);
    this.stop = 0;
  }

  toggle(): void {
    if (this.s >= 1) {
      this.s = 0;
      this.playing = true;
      this.arrive(0, true);
      return;
    }
    this.playing = !this.playing;
  }

  /** Camera offset between the stations around the drop. */
  view(): [number, number, number] {
    const a = this.stations[this.index];
    const b = this.stations[this.index + 1] ?? a;
    const span = b.at - a.at || 1;
    const t = Math.min(1, Math.max(0, (this.s - a.at) / span));
    const e = t * t * (3 - 2 * t);
    return [0, 1, 2].map((i) => a.view[i] + (b.view[i] - a.view[i]) * e) as [number, number, number];
  }

  private arrive(index: number, speak: boolean): void {
    this.index = index;
    this.stop = 0.001;
    this.onStation(index, speak);
  }
}
