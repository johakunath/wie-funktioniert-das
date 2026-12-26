import { CatmullRomCurve3, Mesh, Shape, TubeGeometry, Vector3, type Group, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import { rim, toothed } from '../../engine/teeth';
import type { Phases, ThingModel } from '../../engine/types';
import { ANGLE, MOST, PINION, SINK, Scale, angleAt, long, pointerAt, rackAt, short, type Spot } from './motion';

const SCALE = 0.115;
/** Heights: floor of the box, long and short levers, plate over the spring, dial, underside and top of the platform. */
const Y = { base: 1, long: 7, short: 7.85, plate: 6.3, dial: 9.3, under: 10, top: 11.2 };
const CUT = 2;
const PLATE_Z = -0.9;
const PIVOT = { y: Y.plate - 0.45, z: PLATE_Z - 0.4 - ANGLE.plate };
const RACK_Y = PIVOT.y - ANGLE.rack;
const DIAL = { x: PINION + 0.3, z: -9.6, r: 5.2 };
const TEETH = 10;
const TALL = 0.085;
const SPRING = { low: Y.base + 0.8, high: Y.plate - 0.2 };
const PILE = { r: 6.5, h: 1.75 };
/** Where the spring lies when it has been taken out: on the floor of the box. */
const ASIDE: P3 = [10.5, 2.8, -6.5];

/** Bathroom scale with its levers. Centimetres; the box is drawn higher than a real one. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  const piece = kit.piece.bind(kit);
  const still: Group[] = [];
  const fixed = (part: string | null, apart: P3 = [0, 0, 0]): Group => {
    const g = piece(part, apart);
    still.push(g);
    return g;
  };
  const cream = palette.shell('#EDE6D6', 0.4, 0, { clearcoat: 0.7 });
  const creamNear = palette.early(palette.shell('#EDE6D6', 0.4, 0, { clearcoat: 0.7 }));
  const rubber = palette.shell('#3E4A4E', 0.85);
  const rubberNear = palette.early(palette.shell('#3E4A4E', 0.85));
  const floorPaint = palette.solid('#C6CCCB', 0.5, 0.3);
  const leverA = palette.solid('#E3A93B', 0.4, 0.2);
  const leverB = palette.solid('#4E9C8C', 0.4, 0.2);
  const orange = palette.solid('#E9782E', 0.45);
  const pale = palette.early(palette.shell('#F6F2E8', 0.5));
  const brass = palette.solid('#D9B25C', 0.4, 0.35);

  /** A plate that lies flat. The outline is seen from above: x and z. */
  const lying = (outline: Shape, thick: number, material: MeshPhysicalMaterial, parent: Object3D, y: number, bevel = 0.05): Mesh => {
    const m = kit.plate(outline, thick, material, parent, 0, bevel);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    return m;
  };

  // --- box and platform ---------------------------------------------------------------------------------------------------------------------------------
  const floor = fixed('boden');
  lying(shape([[-17, -15, 2.4], [17, -15, 2.4], [17, 15, 2.4], [-17, 15, 2.4]]), 0.5, floorPaint, floor, Y.base - 0.25);
  for (const x of [-13.5, 13.5]) for (const z of [-11.5, 11.5]) kit.bar('y', 1.5, 0.6, black, floor, [x, 0.25, z], 28);
  const wallHigh = Y.under - 0.6 - Y.base;
  const wallY = Y.base + wallHigh / 2;
  const back = fixed('gehaeuse');
  const front = fixed('gehaeuse', [0, 0, -17]);
  const rimLine = (sign: 1 | -1): Shape => {
    const outer: Corner[] = sign > 0 ? [[-17, CUT], [-17, 15, 2.4], [17, 15, 2.4], [17, CUT]] : [[17, CUT], [17, -15, 2.4], [-17, -15, 2.4], [-17, CUT]];
    const inner: Corner[] = sign > 0 ? [[16.4, CUT], [16.4, 14.4, 1.8], [-16.4, 14.4, 1.8], [-16.4, CUT]] : [[-16.4, CUT], [-16.4, -14.4, 1.8], [16.4, -14.4, 1.8], [16.4, CUT]];
    return shape([...outer, ...inner]);
  };
  lying(rimLine(1), wallHigh, cream, back, wallY, 0);
  lying(rimLine(-1), wallHigh, cream, front, wallY, 0);
  for (const s of [-1, 1]) kit.box([0.62, wallHigh, 0.05], cut, back, [s * 16.7, wallY, CUT - 0.03], 0);
  kit.lid(front, [0, 0, -9]);

  const thick = Y.top - Y.under;
  const [topBack, topFront] = [piece('trittplatte', [0, 15, 5]), piece('trittplatte', [0, 15, -9])];
  lying(shape([[-18, CUT], [18, CUT], [18, 16, 3], [-18, 16, 3]]), thick - 0.2, cream, topBack, Y.under + thick / 2 - 0.1, 0);
  lying(shape([[-16.6, CUT], [16.6, CUT], [16.6, 14.6, 2], [-16.6, 14.6, 2]]), 0.25, rubber, topBack, Y.top - 0.1, 0);
  for (let i = 0; i < 6; i++) kit.box([32, 0.12, 0.7], rubber, topBack, [0, Y.top + 0.04, CUT + 1.4 + i * 2], 0.05);
  kit.box([36, thick - 0.2, 0.05], cut, topBack, [0, Y.under + thick / 2 - 0.1, CUT - 0.03], 0);
  const hole = (r: number): Corner[] => Array.from({ length: 48 }, (_, i): Corner => [DIAL.x + r * Math.cos((i / 48) * 2 * Math.PI), DIAL.z + r * Math.sin((i / 48) * 2 * Math.PI)]);
  const shapeWith = (corners: Corner[], r: number): Shape => shape(corners, hole(r));
  lying(shapeWith([[18, CUT], [-18, CUT], [-18, -16, 3], [18, -16, 3]], DIAL.r), thick - 0.2, creamNear, topFront, Y.under + thick / 2 - 0.1, 0);
  lying(shapeWith([[16.6, CUT], [-16.6, CUT], [-16.6, -14.9, 2], [16.6, -14.9, 2]], DIAL.r + 0.4), 0.25, rubberNear, topFront, Y.top - 0.1, 0);
  const frame = piece('fenster', [0, 18, -9]);
  kit.turned('y', [[Y.top - 0.4, DIAL.r - 0.1], [Y.top - 0.4, DIAL.r + 0.5], [Y.top + 0.15, DIAL.r + 0.5], [Y.top + 0.3, DIAL.r + 0.25], [Y.top + 0.15, DIAL.r - 0.1], [Y.top - 0.4, DIAL.r - 0.1]], chrome, frame, [DIAL.x, 0, DIAL.z], 60);
  // Feet of the platform: they stand on the levers.
  const knives = [piece('stelze', [0, 10, 3]), piece('stelze', [0, 10, -4])];
  for (const s of [-1, 1])
    for (const [g, spot, y] of [[knives[0], long.load, Y.long], [knives[1], short.load, Y.short]] as const) {
      kit.bar('y', 0.8, 0.5, steelDark, g, [s * spot[0], Y.under - 0.25, spot[1]], 24);
      kit.rod([s * spot[0], Y.under - 0.3, spot[1]], [s * spot[0], y + 0.4, spot[1]], 0.5, chrome, g, 20, 0.22);
    }

  // --- levers ------------------------------------------------------------------------------------------------------------------------------------------------
  const posts = fixed('pfosten');
  for (const s of [-1, 1])
    for (const [spot, y] of [[long.post, Y.long], [short.post, Y.short]] as const) {
      kit.box([1.8, 0.5, 1.8], steelDark, posts, [s * spot[0], Y.base + 0.2, spot[1]], 0.1);
      kit.rod([s * spot[0], Y.base, spot[1]], [s * spot[0], y - 0.35, spot[1]], 0.75, steel, posts, 20, 0.25);
    }
  interface Bar {
    group: Group;
    spot: Spot;
    y: number;
    yaw: number;
    length: number;
    share: number;
  }
  const bars: Bar[] = [];
  for (const s of [-1, 1])
    for (const [part, lever, y, material, share] of [['hebelLang', long, Y.long, leverA, 1], ['hebelKurz', short, Y.short, leverB, 0.5]] as const) {
      const group = piece(part, [0, share < 1 ? 6.5 : 4, 0]);
      const { length, post, end } = lever;
      kit.box([1.1, 0.7, length + 1.2], material, group, [0, 0, length / 2 - 0.1], 0.16);
      kit.box([0.3, 0.5, length - 1], material, group, [0, 0.5, length / 2 + 0.8], 0.08);
      kit.bar('x', 0.3, 1.5, steelDark, group, [0, -0.1, 0], 16);
      if (share < 1) kit.bar('y', 0.35, 0.5, steelDark, group, [0, -0.4, length], 18);
      group.rotation.order = 'YXZ';
      bars.push({ group, spot: [s * post[0], post[1]], y, yaw: Math.atan2(s * (end[0] - post[0]), end[1] - post[1]), length, share });
    }

  // --- plate, spring, angle lever, rack -------------------------------------------------------------------------------------------------------------------
  const plate = piece('platte', [0, 2.6, 0]);
  kit.box([5.4, 0.4, 3.4], steel, plate, [0, 0, 0], 0.14);
  kit.bar('y', 1.75, 0.35, steelDark, plate, [0, -0.3, 0], 32);
  const wheel = fixed('stellrad', [0, 0, 0]);
  kit.plate(shape(toothed(30, 1.95, 0.08)), 0.7, brass, wheel, 0, 0.03).rotation.x = Math.PI / 2;
  const TURNS = 6;
  const spring = piece('feder', [0, 1, 0]);
  const coil = kit.add(
    new TubeGeometry(new CatmullRomCurve3(Array.from({ length: TURNS * 14 + 1 }, (_, i) => new Vector3(1.3 * Math.cos((i / 7) * Math.PI), 0.16 + (i / (TURNS * 14)) * (SPRING.high - SPRING.low - 0.32), 1.3 * Math.sin((i / 7) * Math.PI)))), TURNS * 22, 0.2, 9),
    chrome,
    spring,
  );
  coil.userData.moves = true;

  const elbow = piece('winkel', [0, 0, -2]);
  // The angle seen from the side, turned so that it stands across.
  const side = kit.plate(shape([[-0.45, 0.35, 0.2], [ANGLE.plate + 0.2, 0.25, 0.2], [ANGLE.plate + 0.2, -0.25, 0.2], [1.5, -0.45, 0.3], [0.45, -1.6, 0.3], [0.28, -ANGLE.rack - 0.2, 0.2], [-0.28, -ANGLE.rack - 0.2, 0.2], [-0.5, -1, 0.2]] as Corner[]), 0.5, orange, elbow, 0, 0.05);
  side.rotation.y = -Math.PI / 2;
  kit.bar('x', 0.26, 1.6, chrome, elbow, [0, 0, 0], 20);
  kit.bar('x', 0.25, 0.9, chrome, elbow, [0, 0, ANGLE.plate], 16);
  kit.bar('x', 0.2, 0.9, chrome, elbow, [0, -ANGLE.rack, 0], 16);
  const bracket = fixed('winkel');
  for (const s of [-1, 1]) {
    kit.box([0.25, PIVOT.y + 0.5 - Y.base, 1.4], steelDark, bracket, [s * 0.72, Y.base + (PIVOT.y + 0.5 - Y.base) / 2, PIVOT.z], 0.06);
    kit.box([1.4, 0.2, 1.8], steelDark, bracket, [s * 1.2, Y.base + 0.1, PIVOT.z], 0.05);
  }

  const rack = piece('zahnstange', [0, 0, -7]);
  const pitch = (2 * Math.PI * PINION) / TEETH;
  const [from, to] = [DIAL.z - 1.2, DIAL.z + rackAt(SINK.stop) + 0.9];
  const steps = Math.round(((to - from) / pitch) * 8);
  // The edge that looks at the wheel has its gaps where the wheel has its teeth.
  const edge: Corner[] = Array.from({ length: steps + 1 }, (_, i): Corner => {
    const z = mix(from, to, i / steps);
    return [DIAL.x - PINION + rim(1, 0, TALL, ((z - DIAL.z) / pitch) * 2 * Math.PI + Math.PI) - 0.02, z];
  });
  lying(shape([[-0.3, PIVOT.z + 0.4], [-0.3, from], ...edge, [0.12, to + 0.1], [0.25, PIVOT.z + 0.4]]), 0.4, steel, rack, RACK_Y, 0);
  const guide = fixed('zahnstange');
  kit.box([0.9, RACK_Y - 0.25 - Y.base, 0.7], steelDark, guide, [-0.1, Y.base + (RACK_Y - 0.25 - Y.base) / 2, DIAL.z + 3.6], 0.05);

  const pinion = piece('ritzel', [0, 0, -7]);
  lying(shape(toothed(TEETH, PINION, TALL)), 0.7, brass, pinion, RACK_Y, 0);
  const shaft = piece('achse', [0, 0, -7]);
  kit.bar('y', 0.17, Y.dial + 0.5 - Y.base, chrome, shaft, [0, (Y.dial + 0.5 + Y.base) / 2, 0], 16);
  const hand = piece('zeiger', [0, 6, -9]);
  kit.plate(shape([[-0.32, -1.1], [0.32, -1.1], [0.07, 4.3], [-0.07, 4.3]]), 0.12, orange, hand, 0, 0).rotation.x = Math.PI / 2;
  kit.bar('y', 0.5, 0.3, black, hand, [0, 0.06, 0], 28);

  const dial = fixed('skala', [0, 3, -9]);
  kit.bar('y', DIAL.r + 0.1, 0.18, pale, dial, [DIAL.x, Y.dial, DIAL.z], 64);
  for (let i = 0; i < 50; i++) {
    const a = (i / 50) * 2 * Math.PI;
    const big = i % 5 === 0;
    const l = big ? 1.1 : 0.55;
    const r = DIAL.r - 0.35 - l / 2;
    kit.box([big ? 0.24 : 0.1, 0.06, l], black, dial, [DIAL.x - r * Math.sin(a), Y.dial + 0.11, DIAL.z + r * Math.cos(a)], 0, [0, -a, 0]);
  }
  for (const s of [-1, 1]) kit.box([0.5, Y.dial - Y.base, 0.9], steelDark, dial, [DIAL.x + s * 4, (Y.dial + Y.base) / 2, DIAL.z - 3.1], 0.08);

  // --- iron discs -------------------------------------------------------------------------------------------------------------------------------------------------
  const COLORS = ['#E9782E', '#5E9C6F', '#E3B23C', '#8A6BA8', '#4E9C8C', '#C98A57', '#D9D3C3', '#6B777C'];
  const discs = Array.from({ length: MOST }, (_, i) => {
    const g = piece('scheibe', [0, 18, 5]);
    const { r, h } = PILE;
    kit.turned('y', [[0.04, 0.9], [0.04, r - 0.25], [0.3, r], [h - 0.3, r], [h - 0.04, r - 0.25], [h - 0.04, r - 1.2], [h - 0.4, r - 1.6], [h - 0.4, 2.5], [h - 0.04, 2.2], [h - 0.04, 0.9], [0.04, 0.9]], palette.solid(COLORS[i], 0.55), g, [0, 0, 0], 48);
    kit.turned('y', [[0.02, 0.7], [0.02, 1.4], [h, 1.4], [h, 0.7], [0.02, 0.7]], chrome, g, [0, 0, 0], 32);
    return g;
  });

  kit.bake();

  const start = new Scale();
  let state = start;
  let rider: Scale | null = null;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let rested = false;
  let away = 0;

  function arrange(): void {
    const { sink } = state;
    for (const g of still) kit.put(g, 0, 0);
    kit.put(wheel, 0, Y.base + 0.4, PLATE_Z);
    const down = -sink / 12;
    for (const g of [topBack, topFront, frame, ...knives]) kit.put(g, 0, down);
    for (const { group, spot, y, yaw, length, share } of bars) {
      kit.put(group, spot[0], y, spot[1]);
      group.rotation.set(Math.asin((sink * share) / length), yaw, 0);
    }
    kit.put(plate, 0, Y.plate - sink, PLATE_Z);
    const hop = Math.sin(Math.PI * away) * 0.8;
    kit.put(spring, mix(0, ASIDE[0], away), mix(SPRING.low, ASIDE[1], away) + hop, mix(PLATE_Z, ASIDE[2], smooth(0, 0.7, away)), (away * Math.PI) / 2);
    coil.scale.y = mix((SPRING.high - sink - SPRING.low) / (SPRING.high - SPRING.low), 1, smooth(0, 0.2, away));
    const turn = pointerAt(sink);
    kit.put(elbow, 0, PIVOT.y, PIVOT.z);
    elbow.rotation.x = angleAt(sink);
    kit.put(rack, 0, 0, -rackAt(sink));
    for (const g of [pinion, shaft]) {
      kit.put(g, DIAL.x, 0, DIAL.z);
      g.rotation.y = -turn;
    }
    kit.put(hand, DIAL.x, Y.dial + 0.3, DIAL.z);
    hand.rotation.y = -turn;
    discs.forEach((g, i) => {
      const flying = i === state.discs ? (state.falling ?? state.rising) : null;
      g.visible = i < state.discs || flying !== null;
      const lift = flying === null ? 0 : 15 * (1 - (1 - flying) ** 2);
      kit.put(g, state.x, Y.top + 0.1 + down + i * PILE.h + lift, Scale.BACK);
    });
    kit.setPhases(phases);
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    away = clamp(away + (state.loose ? dt : -dt) / 0.8);
    state.step(dt);
    const calm = state.calm && away === (state.loose ? 1 : 0);
    if (calm && rested) return false;
    rested = calm;
    arrange();
    return !rested;
  }
  start.discs = 1;
  start.sink = start.goal;
  arrange();

  // --- the ride: with the push, from the pile down to the pointer ------------------------------------------------------------------------------------------------
  function pathAt(s: number, out: Vector3): Vector3 {
    const { sink } = state;
    const on = (lever: typeof long | typeof short, d: number, y: number): P3 => {
      const u = d / lever.length;
      return [-mix(lever.post[0], lever.end[0], u), y + 0.75, mix(lever.post[1], lever.end[1], u)];
    };
    const line: [number, P3][] = [
      [0, [0, Y.top + 4.4, Scale.BACK - PILE.r - 0.4]],
      [0.08, [0, Y.top + 0.6, Scale.BACK - PILE.r - 0.6]],
      [0.16, [-short.load[0], Y.top + 0.5, short.load[1]]],
      [0.22, [-short.load[0], Y.short + 0.75, short.load[1] - 0.6]],
      [0.4, on(short, short.length - 0.6, Y.short - sink / 2)],
      [0.44, on(long, long.length / 2 + 0.8, Y.long - sink / 2)],
      [0.56, on(long, long.length - 0.4, Y.long - sink)],
      [0.62, [-1.6, Y.plate - sink + 0.6, PLATE_Z - 1]],
      [0.68, [-0.7, PIVOT.y - 0.2, PIVOT.z + 0.6]],
      [0.74, [-0.7, RACK_Y + 0.2, PIVOT.z - rackAt(sink)]],
      [0.85, [-0.5, RACK_Y + 0.5, DIAL.z + 0.4]],
      [0.92, [DIAL.x - 0.4, Y.dial - 1.2, DIAL.z - 0.5]],
      [0.94, [DIAL.x - 0.3, Y.dial + 0.9, DIAL.z - 0.3]],
      [1, [DIAL.x - 4 * Math.sin(pointerAt(sink)), Y.dial + 0.9, DIAL.z + 4 * Math.cos(pointerAt(sink))]],
    ];
    let i = 0;
    while (i < line.length - 2 && s > line[i + 1][0]) i++;
    const [[a, p], [b, q]] = [line[i], line[i + 1]];
    const u = clamp((s - a) / (b - a));
    return out.set(mix(p[0], q[0], u), mix(p[1], q[1], u), mix(p[2], q[2], u)).multiplyScalar(SCALE);
  }

  const U = (v: number): number => v * SCALE;
  return {
    root,
    home: {
      direction: [-1.8, 4.4, -8],
      target: [0, U(9.5), U(1)],
      size: [U(40), U(33)],
      apartZoom: 0.68,
      apartShift: [0, U(5.5), U(-3)],
    },
    footprint: [U(19), U(17)],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning() {
      rested = false;
    },
    input(control, value) {
      if (control === 'drauf' && value) state.add();
      if (control === 'runter' && value) state.take();
      if (control === 'ort') state.x = 9 - 18 * clamp(value);
      rested = false;
    },
    value: (control) => (control === 'ort' ? (9 - state.x) / 18 : 0),
    step,
    setExperiment(value) {
      state.loose = value;
      rested = false;
    },
    pathAt: (s, out) => pathAt(clamp(s), out),
    ride(s) {
      if (s === null) state = start;
      else {
        state = rider ??= new Scale();
        state.discs = 4;
        state.sink = state.goal;
      }
      riding = s;
      if (s !== null) away = 0;
      rested = false;
      arrange();
    },
  };
}
