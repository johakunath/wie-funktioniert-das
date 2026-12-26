import { InstancedMesh, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { phasesAt } from '../src/engine/opening';
import type { Thing, ThingModel } from '../src/engine/types';
import { THINGS } from '../src/things';

/** Always the same chance, so a mistake can be found again. */
const dice = (seed: number) => () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;

/** What the screen does when "Anmachen" goes off: held controls are let go first. */
function off(model: ThingModel, thing: Thing): void {
  for (const { id, kind } of thing.controls) if (kind === 'lever' || kind === 'turn') model.input(id, kind === 'lever' ? 0 : Number.NaN);
  model.setRunning(false);
}
function poke(model: ThingModel, thing: Thing, chance: () => number): void {
  const { id, kind } = thing.controls[Math.floor(chance() * thing.controls.length)];
  if (kind === 'push') model.input(id, 1);
  if (kind === 'slide') model.input(id, chance());
  if (kind === 'lever') model.input(id, chance() < 0.4 ? 0 : chance() * 2 - 1);
  if (kind === 'turn') model.input(id, model.value(id) + (chance() - 0.4) * 0.6);
}
function lost(model: ThingModel): string[] {
  const names: string[] = [];
  model.root.updateMatrixWorld(true);
  model.root.traverse((o) => {
    if (!o.matrixWorld.elements.every(Number.isFinite)) names.push(String(o.parent?.userData.part));
    if (o instanceof InstancedMesh && !o.instanceMatrix.array.every(Number.isFinite)) names.push(`row in ${o.parent?.userData.part}`);
    if (o instanceof Mesh && o.userData.moves && !o.geometry.attributes.position?.array.every(Number.isFinite)) names.push(`shape in ${o.parent?.userData.part}`);
  });
  return names;
}
const quiet = (model: ThingModel): boolean => {
  const sound = model.sound?.();
  return !sound || (sound.hiss === 0 && sound.tones.every((tone) => tone.power === 0));
};

describe.each(THINGS.map((thing) => [thing.id, thing] as const))('%s in the hands of a child', (_, thing) => {
  it('survives everything at once, and comes to rest', { timeout: 60_000 }, async () => {
    const model = (await thing.load()).create(new Kit());
    const chance = dice(7);
    let on = false;
    let odd = false;
    const run = (next: boolean): void => {
      on = next;
      if (on) model.setRunning(true);
      else off(model, thing);
    };
    for (let i = 0; i < 160; i++) {
      const what = chance();
      if (what < 0.55) {
        if (!on) run(true);
        poke(model, thing, chance);
      } else if (what < 0.65) run(!on);
      else if (what < 0.75) {
        odd = !odd;
        if (odd && !on) run(true);
        model.setExperiment(odd);
      } else if (what < 0.82) {
        const before = on;
        model.setExperiment((odd = false));
        run(false);
        for (const s of [0, chance(), chance()]) {
          model.ride(s);
          model.step(1 / 60);
        }
        model.ride(null);
        run(before);
      } else if (what < 0.9) model.setPhases(phasesAt(chance()));
      for (let k = 0; k < 8; k++) model.step([1 / 60, 1 / 20, 0.1][i % 3]);
      if (i % 20 === 0) expect(lost(model)).toEqual([]);
    }
    model.setExperiment(false);
    run(false);
    let seconds = 0;
    while (model.step(1 / 20) && seconds < 240) seconds += 1 / 20;
    expect(seconds).toBeLessThan(240);
    expect(quiet(model)).toBe(true);
    expect(lost(model)).toEqual([]);
  });
});

describe('after a ride everything is as the child left it', () => {
  const make = async (id: string): Promise<{ model: ThingModel; thing: Thing }> => {
    const thing = THINGS.find((t) => t.id === id)!;
    return { thing, model: (await thing.load()).create(new Kit()) };
  };
  const wait = (model: ThingModel, seconds: number): void => {
    for (let i = 0; i < seconds * 60; i++) model.step(1 / 60);
  };
  /** As the screen does it. */
  const ride = (model: ThingModel, thing: Thing, on: boolean): void => {
    off(model, thing);
    for (const s of [0, 0.4, 0.8]) {
      model.ride(s);
      model.step(1 / 60);
    }
    model.ride(null);
    if (on) model.setRunning(true);
    else off(model, thing);
  };

  it('Bagger: the arm', async () => {
    const { model, thing } = await make('bagger');
    model.setRunning(true);
    model.input('arm', 1);
    wait(model, 2);
    model.input('arm', 0);
    wait(model, 2);
    const before = JSON.stringify(model.keepInView!());
    ride(model, thing, false);
    expect(JSON.stringify(model.keepInView!())).toBe(before);
    // The same place of the ride is the same picture, however one gets there.
    model.ride(0.9);
    const jumped = JSON.stringify(model.keepInView!());
    for (let i = 0; i <= 90; i++) model.ride(i / 100);
    expect(JSON.stringify(model.keepInView!())).toBe(jumped);
  });
  it('Türschloss: a locked door stays locked', async () => {
    const { model, thing } = await make('tuerschloss');
    model.setRunning(true);
    model.input('schluessel', 1);
    wait(model, 3);
    for (let i = 0; i <= 100; i++) {
      model.input('drehen', i / 100);
      wait(model, 0.05);
    }
    model.input('drehen', Number.NaN);
    wait(model, 2);
    expect(model.value('drehen')).toBeCloseTo(1, 2);
    ride(model, thing, true);
    wait(model, 1);
    expect(model.value('drehen')).toBeCloseTo(1, 2);
    expect(model.value('schluessel')).toBeCloseTo(1, 2);
  });
  it.each([['heizung', 'waerme'], ['waermepumpe', 'waerme'], ['triebwerk', 'schub']])('%s: the setting', async (id, control) => {
    const { model, thing } = await make(id);
    model.setRunning(true);
    model.input(control, 0.3);
    wait(model, 1);
    ride(model, thing, true);
    expect(model.value(control)).toBeCloseTo(0.3, 6);
  });
  it('Nähmaschine: switched off, it does not sew', async () => {
    const { model, thing } = await make('naehmaschine');
    model.setExperiment(true);
    model.setRunning(true);
    model.input('tempo', 0.8);
    wait(model, 8);
    model.setExperiment(false);
    ride(model, thing, false);
    wait(model, 1);
    const wheel = model.value('rad');
    wait(model, 3);
    expect(model.value('rad')).toBe(wheel);
  });
  it('Fahrradklingel and Kugelschreiber: no new sound', async () => {
    for (const id of ['fahrradklingel', 'kugelschreiber']) {
      const { model, thing } = await make(id);
      model.setRunning(true);
      wait(model, 12);
      const heard = (): string => JSON.stringify([model.sound!().bells, model.sound!().knock]);
      const before = heard();
      ride(model, thing, true);
      wait(model, 1);
      expect(heard(), id).toBe(before);
    }
  });
});
