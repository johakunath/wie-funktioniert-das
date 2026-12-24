import { InstancedMesh, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/engine/kit';
import { create } from '../src/things/klavier/model';
import * as M from '../src/things/klavier/motion';

const NOTE = 9;
const hand = (key: number, more: Partial<M.Hand> = {}): M.Hand => ({ keys: Array.from({ length: M.NOTES }, (_, n) => (n === NOTE ? key : 0)), pedal: false, sticks: false, ...more });
/** A finger that needs `slow` seconds for the way down and then stays there. */
const press = (slow: number, seconds: number, more: Partial<M.Hand> = {}, s = M.parked(), rate = 60, watch: (n: M.Note, t: number) => void = () => {}): M.Piano => {
  for (let i = 1; i <= seconds * rate; i++) {
    s = M.step(s, 1 / rate, hand(Math.min(1, i / rate / slow), more));
    watch(s.notes[NOTE], i / rate);
  }
  return s;
};
const wait = (s: M.Piano, seconds: number, more: Partial<M.Hand> = {}): M.Piano => {
  for (let i = 0; i < seconds * 60; i++) s = M.step(s, 1 / 60, hand(0, more));
  return s;
};

describe('tones', () => {
  it('are the ones of a real piano', () => {
    expect(M.pitch(9)).toBe(440);
    expect(M.pitch(0)).toBeCloseTo(261.63, 1);
    expect(M.pitch(24) / M.pitch(12)).toBeCloseTo(2, 9);
    expect(M.WHITES).toHaveLength(15);
  });
  it('come from shorter strings the higher they are', () => {
    for (let n = 1; n < M.NOTES; n++) expect(M.stringLength(n)).toBeLessThan(M.stringLength(n - 1));
  });
});

describe('hammer', () => {
  it('is let go a few millimetres before the string', () => {
    const left = (1 - M.driven(M.LET_GO.key)) * M.TRAVEL;
    expect(left).toBeGreaterThan(0.001);
    expect(left).toBeLessThan(0.003);
    expect(M.TRAVEL).toBeCloseTo(0.045, 3);
  });
  it('hits once, flies back and is caught while the key stays down', () => {
    let top = 0;
    const s = press(0.05, 1, {}, undefined, 60, (n) => (top = Math.max(top, n.hammer)));
    expect(top).toBeGreaterThan(0.9);
    expect(s.notes[NOTE].hits).toBe(1);
    expect(s.notes[NOTE].hammer).toBe(M.CATCH);
    expect(s.notes[NOTE].ring).toBeGreaterThan(0.2);
  });
  it('hits harder the quicker the finger is, and not at all when it is very slow', () => {
    const power = (slow: number): number => press(slow, slow + 0.3).notes[NOTE].power;
    expect(power(0.04)).toBeGreaterThan(power(0.1) + 0.1);
    expect(power(0.1)).toBeGreaterThan(power(0.2) + 0.1);
    expect(press(1, 2).notes[NOTE].hits).toBe(0);
  });
  it('is ready again when the key has come up', () => {
    let s = M.parked();
    for (let i = 1; i <= 5; i++) {
      s = wait(press(0.05, 0.3, {}, s), 0.3);
      expect(s.notes[NOTE].hits).toBe(i);
    }
  });
  it('moves nothing but its own string', () => {
    expect(press(0.05, 1).notes.filter((n) => n.hits > 0 || n.key > 0)).toHaveLength(1);
  });
  it('does the same with few or many pictures a second', () => {
    for (const rate of [20, 120]) {
      const [a, b] = [press(0.1, 1, {}, undefined, rate).notes[NOTE], press(0.1, 1).notes[NOTE]];
      expect(a.hits).toBe(b.hits);
      expect(Math.abs(a.power - b.power)).toBeLessThan(0.15);
    }
  });
});

describe('damper', () => {
  it('ends the tone when the key comes up', () => {
    const s = press(0.05, 0.3);
    expect(wait(s, 0.4).notes[NOTE].level).toBeLessThan(0.05);
  });
  it('stays off the string as long as the pedal is down', () => {
    const s = wait(press(0.05, 0.3, { pedal: true }), 0.4, { pedal: true });
    expect(s.notes[NOTE].level).toBe(1);
    expect(wait(s, 0.6).notes[NOTE].ring).toBeLessThan(0.02);
  });
});

it('without letting go: the hammer stays at the string and there is only a plop', () => {
  const s = press(0.05, 0.5, { sticks: true });
  expect(s.notes[NOTE].hits).toBe(1);
  expect(s.notes[NOTE].hammer).toBe(1);
  expect(s.notes[NOTE].ring).toBe(0);
  expect(press(0.05, 0.5).notes[NOTE].ring).toBeGreaterThan(0.3);
});

describe('model', () => {
  const partOf = (o: Object3D | null): string | undefined => (o ? ((o.userData.part as string | undefined) ?? partOf(o.parent)) : undefined);
  const setup = (): { model: ReturnType<typeof create>; run: (seconds: number) => boolean; row: (part: string, index: number) => Object3D } => {
    const model = create(new Kit());
    return {
      model,
      run: (seconds) => {
        let moves = true;
        for (let i = 0; i < seconds * 60; i++) moves = model.step(1 / 60);
        return moves;
      },
      row: (part) => {
        let found: Object3D | null = null;
        model.root.traverse((o) => {
          if (!found && o instanceof InstancedMesh && partOf(o) === part) found = o;
        });
        return found!;
      },
    };
  };
  const heard = (model: ReturnType<typeof create>): string[] => model.sound!().strings!.map((s) => `${Math.round(s.hz)}:${s.count}`);

  it('plays the key that is tapped: names it when somebody only looks, plays on when it is being worked', () => {
    const { model, run, row } = setup();
    run(1);
    expect(heard(model)).toEqual([]);
    expect(model.tap!('weisse-taste', row('weisse-taste', 0), 5)).toBe(false);
    run(1);
    expect(heard(model)).toEqual(['440:1']);
    model.setRunning(true);
    expect(model.tap!('schwarze-taste', row('schwarze-taste', 0), 0)).toBe(true);
    run(1);
    expect(heard(model)).toEqual(['277:1', '440:1']);
    // The hammer is not a key, so it gets its name.
    expect(model.tap!('hammer', row('hammer', 0), 3)).toBe(false);
  });
  it('plays every key the finger slides over', () => {
    const { model, run } = setup();
    model.setRunning(true);
    model.input('ton', 0);
    model.input('taste', -1);
    for (let k = 0; k < 15; k++) {
      model.input('ton', k / 14);
      run(0.15);
    }
    expect(heard(model)).toHaveLength(15);
    model.input('taste', 0);
    expect(run(12)).toBe(false);
  });
  it('shows the experiment by itself, once', () => {
    const { model, run } = setup();
    model.setExperiment(true);
    run(0.3);
    expect(heard(model)).toEqual(['523:1']);
    expect(run(4)).toBe(false);
    model.setExperiment(false);
    expect(run(1)).toBe(false);
    expect(heard(model)).toEqual(['523:1']);
  });
  it('forgets a key that was still held down when the ride began', () => {
    const { model, run } = setup();
    model.setExperiment(true);
    run(0.2);
    model.setExperiment(false);
    model.ride(0);
    run(0.2);
    model.ride(null);
    expect(run(2)).toBe(false);
    expect(heard(model)).toEqual(['523:1']);
  });
  it('is silent on the ride, and can still be heard after it', () => {
    const { model, run } = setup();
    model.setRunning(true);
    model.input('ton', 0);
    model.input('taste', -1);
    run(0.3);
    model.input('taste', 0);
    for (const s of [0, 0.3, 0.47, 0.6, 1, 0.5, 0.1]) {
      model.ride(s);
      run(0.2);
    }
    model.ride(null);
    expect(heard(model)).toEqual(['262:1']);
    expect(model.sound!().strings![0].level).toBe(0);
    model.input('taste', -1);
    run(0.3);
    expect(heard(model)).toEqual(['262:2']);
  });
});
