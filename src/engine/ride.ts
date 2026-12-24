import { isSpeaking } from './speech';
import type { Station } from './types';

const PACE = 0.05; // of the whole path per second
const MIN_STOP = 1.6;
const MAX_STOP = 11;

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
