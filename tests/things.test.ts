import { Mesh, Vector3 } from 'three';
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { phasesAt } from '../src/engine/opening';
import { partOf } from '../src/engine/stage';
import { THINGS } from '../src/things';

/** Rules every thing on the shelf must keep. A new thing is checked without writing a new test. */
describe.each(THINGS.map((thing) => [thing.id, thing] as const))('%s', (_, thing) => {
  const { parts, stations, experiment } = thing.texts;

  it('has a picture for the shelf, a sources file and at least one control', () => {
    expect(existsSync(`public/things/${thing.id}.webp`)).toBe(true);
    expect(existsSync(`src/things/${thing.id}/SOURCES.md`)).toBe(true);
    expect(thing.controls.length).toBeGreaterThan(0);
  });

  it('names every part that can be tapped, and nothing else', async () => {
    const kit = new Kit();
    const { create } = await thing.load();
    const model = create(kit);
    const found = new Set<string>();
    model.root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const part = partOf(o);
      if (part) found.add(part);
    });
    expect([...found].sort()).toEqual(Object.keys(parts).sort());
  });

  it('survives every slider position, a full ride and the experiment without broken numbers', async () => {
    const { create } = await thing.load();
    const model = create(new Kit());
    const at = new Vector3();
    const sane = (): void =>
      model.root.traverse((o) => {
        if (![...o.position.toArray(), ...o.scale.toArray()].every(Number.isFinite)) throw new Error(`${partOf(o)} has a broken position`);
      });
    for (let v = 0; v <= 1; v += 0.1) {
      model.setPhases(phasesAt(v));
      model.step(1 / 60);
      sane();
    }
    model.setPhases(phasesAt(0.55));
    for (let s = 0; s <= 1; s += 0.02) {
      model.ride(s);
      expect(model.pathAt(s, at).toArray().every(Number.isFinite)).toBe(true);
    }
    model.ride(null);
    model.setRunning(true);
    model.setExperiment(true);
    for (const control of thing.controls) model.input(control.id, 1);
    for (let i = 0; i < 300; i++) model.step(1 / 60);
    model.setExperiment(false);
    for (let i = 0; i < 300; i++) model.step(1 / 60);
    sane();
  });

  it('comes to rest when nobody touches it, so the tablet can too', async () => {
    const { create } = await thing.load();
    const model = create(new Kit());
    model.setPhases(phasesAt(0));
    let moving = true;
    for (let i = 0; i < 60 * 60 && moving; i++) moving = model.step(1 / 60);
    expect(moving).toBe(false);
  });

  it('has stations in order, starting at 0', () => {
    expect(stations[0].at).toBe(0);
    for (let i = 1; i < stations.length; i++) expect(stations[i].at).toBeGreaterThan(stations[i - 1].at);
    for (const s of stations) expect(s.view).toHaveLength(3);
  });

  it('speaks in short sentences to the child and writes real umlauts', () => {
    const kid = [...Object.values(parts).map((p) => p.kid), ...stations.map((s) => s.text), experiment.kid];
    for (const text of kid) for (const sentence of text.split(/[.!?:]\s/)) expect(sentence.split(' ').length, sentence).toBeLessThanOrEqual(15);
    const all = JSON.stringify(thing.texts);
    expect(all).not.toMatch(/\b(fuer|ueber|koennen|muessen|groesser|Oel|Tuer|Schluessel)\b/);
    expect(all).not.toMatch(/[—–]/);
  });
});
