import { BufferAttribute, BufferGeometry, CatmullRomCurve3, ExtrudeGeometry, Mesh, PlaneGeometry, TorusGeometry, Vector3, type Group, type MeshPhysicalMaterial } from 'three';
import { Hose, Track, shape, still, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks, beam } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { AFLOAT, BOTTLES, FLAPS, GROUND, HOLES, HULL, MAST, NOSE, ROOM, SEA, TAIL, TANKS, TOWER, afloat, calm, inside, level, pressure, radius, share, step as advance, type Boat } from './motion';

const SCALE = 0.62; // one metre in the hall
const BLUE: [string, string] = ['#A6D9EE', '#2F93C8'];
const AIR: [string, string] = ['#E9F6F3', '#9CCFC6'];
/** The cut-out piece of the sea: left and right, near and far. */
const [WIDE, NEAR, FAR] = [6.8, -2.1, 2.5];
const SAND = GROUND - 1.5;
const chance = (i: number): number => (((Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1) + 1) % 1;

/** Small excursion submarine, metres. The bow points to the left (+x). */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const yellow = palette.shell('#EDB51C', 0.34, 0, { side: 2, clearcoat: 0.7 });
  const lining = palette.shell('#EEF0EA', 0.55, 0, { side: 2 });
  const tankSkin = palette.shell('#B9C6CA', 0.5, 0.2, { side: 2 });
  const trim = palette.shell('#33424A', 0.5, 0.2, { side: 2 });
  const pane = palette.shell('#9CCBDB', 0.06, 0, { clearcoat: 1 });
  const rim = palette.shell('#D5DADB', 0.25, 0.8);
  const seat = palette.solid('#2E7F86', 0.7);
  const cell = palette.solid('#3B4A50', 0.5);
  const flask = palette.solid('#6E8A94', 0.3, 0.6, { side: 2 });
  const motorGrey = palette.solid('#7E8C91', 0.4, 0.5);
  const copper = palette.solid('#B7783A', 0.36, 0.6);
  const bronze = palette.solid('#C08A3E', 0.3, 0.7);
  const white = palette.solid('#F4F4EE', 0.5);
  const needleRed = palette.solid('#33424A', 0.5);
  const lampGlass = palette.solid('#FFF3D0', 0.1, 0, { clearcoat: 1, emissive: '#FFE9A8', emissiveIntensity: 0 });
  const pipe = palette.early(palette.shell('#B4BABD', 0.3, 0.8));
  const sandy = palette.solid('#D9C49A', 0.95, 0, { side: 2 });
  const stone = palette.solid('#7D8688', 0.9);
  const weed = palette.solid('#4C8A5A', 0.8, 0, { side: 2 });
  const fishy = palette.solid('#E07B39', 0.45, 0, { clearcoat: 0.5 });
  const silver = palette.solid('#B9C9CF', 0.3, 0.5);
  const press = { value: 0.75 };
  const ballast = palette.liquid(BLUE[0], BLUE[1], press);
  ballast.transparent = true;
  ballast.opacity = 0.86;
  ballast.depthWrite = false;

  // --- helpers for a round skin with holes ------------------------------------------------------------------------------------
  /** Between two places on the boat, closer together where the nose bends most. */
  const between = (a: number, b: number, t: number): number => {
    const long = NOSE.to - HULL.front;
    const bend = (x: number): number => Math.asin(clamp((x - HULL.front) / long));
    return Math.max(a, b) > HULL.front + 0.1 ? HULL.front + long * Math.sin(mix(bend(a), bend(b), t)) : mix(a, b, t);
  };
  interface Hole { from: number; to: number; top: boolean; half: number }
  /** Half a round skin along x, far or near side. Openings sit on the top or bottom line. */
  const skin = (r: (x: number) => number, x0: number, x1: number, holes: Hole[], material: MeshPhysicalMaterial, parent: Group, far: boolean, outward: boolean, count = 26): Mesh => {
    const xs = [...Array.from({ length: count + 1 }, (_, i) => between(x0, x1, i / count)), ...holes.flatMap((h) => [h.from, h.to])].sort((a, b) => a - b);
    const turns = [...Array.from({ length: 21 }, (_, i) => (i * Math.PI) / 20), ...holes.map((h) => (h.top ? h.half : Math.PI - h.half))].sort((a, b) => a - b);
    const at: number[] = [];
    for (const x of xs) for (const a of turns) at.push(x, r(x) * Math.cos(a), (far ? 1 : -1) * r(x) * Math.sin(a));
    const index: number[] = [];
    const n = turns.length;
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < n; j++) {
      const [x, a] = [(xs[i] + xs[i + 1]) / 2, (turns[j] + turns[j + 1]) / 2];
      if (holes.some((h) => x > h.from && x < h.to && (h.top ? a < h.half : a > Math.PI - h.half))) continue;
      const p = i * n + j;
      if (far === outward) index.push(p, p + n, p + 1, p + 1, p + n, p + n + 1);
      else index.push(p, p + 1, p + n, p + 1, p + n + 1, p + n);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return kit.add(g, material, parent);
  };
  /** Cut faces of such a skin, above and below, with gaps where the openings are. */
  const edges = (r: (x: number) => number, x0: number, x1: number, holes: Hole[], thick: number, parent: Group): void => {
    for (const top of [true, false]) {
      const gaps = holes.filter((h) => h.top === top).sort((a, b) => a.from - b.from);
      let from = Math.min(x0, x1);
      for (const end of [...gaps.map((h) => [h.from, h.to]), [Math.max(x0, x1), NaN]]) {
        const s = top ? 1 : -1;
        const xs = Array.from({ length: 13 }, (_, i) => between(from, end[0], i / 12));
        kit.face(shape([...xs.map((x): Corner => [x, s * r(x)]), ...xs.reverse().map((x): Corner => [x, s * Math.max(0, r(x) - thick)])]), cut, parent, -0.002);
        from = end[1];
      }
    }
  };
  const hollow = (far: Group, near: Group, x0: number, x1: number, holes: Hole[], inner: MeshPhysicalMaterial): void => {
    for (const [g, isFar] of [[far, true], [near, false]] as const) {
      skin(radius, x0, x1, holes, yellow, g, isFar, true);
      const back = skin((x) => Math.max(0, radius(x) - 0.05), x0, x1, holes, inner, g, isFar, false);
      if (inner !== tankSkin) continue;
      // The soft shadow draws rings on a surface that is so flat to the light. `moves` keeps it out of bake(), which would forget this.
      back.castShadow = back.receiveShadow = false;
      back.userData.moves = true;
    }
    edges(radius, x0, x1, holes, 0.05, far);
  };

  const boat = kit.piece(null);
  const add = (part: string, apart: P3 = [0, 0, 0]): Group => kit.piece(part, apart, boat);

  // --- dry hull -------------------------------------------------------------------------------------------------------------------
  const UP: P3 = [0, 2.5, 0];
  const [hull, hullNear] = [add('rumpf', UP), add('rumpf', [0, 2.5, -0.7])];
  hollow(hull, hullNear, HULL.back, HULL.front, [{ from: 0.24, to: 1.26, top: true, half: 0.32 }], lining);
  for (const x of [HULL.back, HULL.front - 0.05]) {
    kit.halves([[x, 0], [x, 1.05], [x + 0.05, 1.05], [x + 0.05, 0]], lining, hull, hullNear, cut, 30);
  }
  const windows = [-2.0, -1.2, -0.4, 1.75];
  const deck = add('boden', [0, -0.25, 0]);
  kit.box([5.3, 0.035, 0.96], steelDark, deck, [0.05, -0.42, 0.485], 0);
  const [glass, glassNear] = [add('fenster', UP), add('fenster', [0, 2.5, -0.7])];
  for (const [s, g] of [[1, glass], [-1, glassNear]] as const) for (const x of windows) {
    const z = s * Math.sqrt(HULL.r ** 2 - 0.22 ** 2);
    // Thick panes: they reach through the curved wall.
    kit.bar('z', 0.2, 0.2, pane, g, [x, 0.22, z - s * 0.06], 32);
    kit.bar('z', 0.235, 0.17, rim, g, [x, 0.22, z - s * 0.055], 32);
    kit.add(new TorusGeometry(0.225, 0.034, 10, 36), rim, g, [x, 0.22, z + s * 0.03]);
    kit.add(new TorusGeometry(0.215, 0.028, 10, 36), rim, g, [x, 0.22, z - s * 0.15]);
  }

  // --- the two tanks outside -----------------------------------------------------------------------------------------------------
  const holes = (i: number): Hole[] => [{ ...HOLES[i], top: false, half: 0.24 }, { ...FLAPS[i], top: true, half: 0.18 }];
  const SIDE: P3[] = [[1.5, 0, 0], [-1.5, 0, 0]];
  const tanks = SIDE.map((apart, i) => {
    const [far, near] = [add('tauchtank', apart), add('tauchtank', [apart[0], 0, -0.7])];
    const [x0, x1] = i ? [TAIL.end, HULL.back - 0.002] : [HULL.front + 0.002, NOSE.to - 0.002];
    hollow(far, near, x0, x1, holes(i), tankSkin);
    kit.lid(near, [0, 0.1, -1]);
    return far;
  });
  kit.halves([[TAIL.to, 0.06], [TAIL.to, inside(TAIL.to)], [TAIL.to - 0.04, inside(TAIL.to - 0.04)], [TAIL.to - 0.04, 0.06]], tankSkin, tanks[1], null, cut, 24);
  const flaps = FLAPS.map(({ from, to }, i) => {
    const flap = add('klappe', [SIDE[i][0], 1.0, 0]);
    const long = to - from + 0.05;
    kit.box([long, 0.035, 0.44], steel, flap, [(i ? -1 : 1) * (long / 2), 0.02, 0], 0.012);
    kit.bar('z', 0.028, 0.5, steelDark, flap, [0, 0.015, 0], 14);
    kit.bar('z', 0.02, 0.2, black, flap, [(i ? -1 : 1) * long * 0.6, 0.06, 0], 10);
    return flap;
  });
  for (const [i, { from, to }] of HOLES.entries()) for (let k = 1; k < 4; k++) {
    const x = mix(from, to, k / 4);
    kit.rod([x, -radius(x) + 0.02, 0], [x, -(radius(x) - 0.02) * Math.cos(0.24), (radius(x) - 0.02) * Math.sin(0.24)], 0.012, steelDark, tanks[i], 8);
  }
  /** Water in a tank, cut open in the middle. Its shape is laid again whenever the level changes. */
  const [NX, NK] = [26, 14];
  const pools = TANKS.map((_, i) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array((NX + 1) * (NK + 1) * 3), 3));
    const index: number[] = [];
    for (let a = 0; a < NX; a++) for (let b = 0; b < NK; b++) {
      const p = a * (NK + 1) + b;
      index.push(p, p + NK + 1, p + 1, p + 1, p + NK + 1, p + NK + 2);
    }
    g.setIndex(index);
    const mesh = kit.add(still(g), ballast, add('ballast', SIDE[i]));
    mesh.userData.moves = true;
    mesh.castShadow = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  });
  const layPool = (i: number, h: number): void => {
    const { from, to } = TANKS[i];
    const at = pools[i].geometry.getAttribute('position') as BufferAttribute;
    for (let a = 0; a <= NX; a++) {
      const x = between(from, i ? to : to - 0.01, a / NX);
      const r = Math.max(0.001, inside(x) - 0.004);
      const end = Math.asin(clamp(h / r, -1, 1));
      for (let b = 0; b <= NK; b++) {
        const angle = mix(-Math.PI / 2, end, Math.min(1, b / (NK - 2)));
        if (b <= NK - 2) at.setXYZ(a * (NK + 1) + b, x, r * Math.sin(angle), 0.004 + r * Math.cos(angle));
        else at.setXYZ(a * (NK + 1) + b, x, b === NK ? -r : r * Math.sin(end), 0.004);
      }
    }
    at.needsUpdate = true;
    pools[i].geometry.computeVertexNormals();
    pools[i].visible = h > -HULL.r + 0.004;
  };

  // --- tower --------------------------------------------------------------------------------------------------------------------------
  const A_TOWER: P3 = [0, 3.5, 0];
  const [tower, towerNear] = [add('turm', A_TOWER), add('turm', [0, 3.5, -0.7])];
  const oval = (a: number, b: number, s: number): Corner[] => Array.from({ length: 17 }, (_, i): Corner => [TOWER.x + a * Math.cos((i * Math.PI) / 16), s * b * Math.sin((i * Math.PI) / 16)]);
  const high = TOWER.top - 1.01;
  for (const [s, g] of [[1, tower], [-1, towerNear]] as const) {
    const ring = shape([...oval(TOWER.long, TOWER.wide, s), ...oval(TOWER.long - 0.05, TOWER.wide - 0.05, s).reverse()]);
    // The drawing lies in x and z; turned upright, z points the other way.
    kit.add(new ExtrudeGeometry(ring, { depth: high, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, TOWER.top, 0), yellow, g);
    const inner = shape([...oval(TOWER.long - 0.05, TOWER.wide - 0.05, s), ...oval(TOWER.long - 0.06, TOWER.wide - 0.06, s).reverse()]);
    kit.add(new ExtrudeGeometry(inner, { depth: high - 0.06, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, TOWER.top - 0.05, 0), lining, g);
    const roof = shape([...oval(TOWER.long, TOWER.wide, s), ...oval(0.24, 0.24, s).reverse()]);
    kit.add(new ExtrudeGeometry(roof, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, TOWER.top, 0), yellow, g);
    for (const x of [0.5, 1.0]) {
      const z = s * TOWER.wide * Math.sqrt(1 - ((x - TOWER.x) / TOWER.long) ** 2);
      kit.bar('z', 0.12, 0.06, pane, g, [x, 1.68, z], 24);
      kit.add(new TorusGeometry(0.13, 0.022, 8, 28), rim, g, [x, 1.68, z + s * 0.02]);
    }
  }
  for (const s of [-1, 1]) {
    kit.face(shape([[TOWER.x + s * TOWER.long, 1.06], [TOWER.x + s * (TOWER.long - 0.05), 1.06], [TOWER.x + s * (TOWER.long - 0.05), TOWER.top - 0.05], [TOWER.x + s * 0.24, TOWER.top - 0.05], [TOWER.x + s * 0.24, TOWER.top], [TOWER.x + s * TOWER.long, TOWER.top]]), cut, tower, -0.002);
  }
  kit.lid(hullNear, [0, 0.1, -1]);
  kit.lid(glassNear, [0, 0.1, -1]);
  kit.lid(towerNear, [0, 0.1, -1]);
  const hatch = add('luke', [0, 4.1, 0]);
  kit.turned('y', [[TOWER.top, 0.29], [TOWER.top + 0.05, 0.29], [TOWER.top + 0.1, 0.2], [TOWER.top + 0.11, 0.001]], steel, hatch, [TOWER.x, 0, 0], 32);
  kit.add(new TorusGeometry(0.11, 0.014, 8, 24).rotateX(Math.PI / 2), steelDark, hatch, [TOWER.x, TOWER.top + 0.17, 0]);
  kit.bar('y', 0.018, 0.1, steelDark, hatch, [TOWER.x, TOWER.top + 0.12, 0], 10);
  const ladder = add('leiter', [0, 0.9, 0]);
  for (const z of [0.12, 0.38]) kit.bar('y', 0.018, 2.4, chrome, ladder, [0.98, 0.79, z], 10);
  for (let i = 0; i < 9; i++) kit.bar('z', 0.015, 0.26, chrome, ladder, [0.98, -0.25 + i * 0.26, 0.25], 8);
  const mast = add('luftmast', A_TOWER);
  kit.bar('y', 0.045, MAST - TOWER.top + 0.02, steel, mast, [0.32, (MAST + TOWER.top) / 2, 0.12], 18);
  kit.add(new TorusGeometry(0.07, 0.045, 10, 18, Math.PI), steel, mast, [0.25, MAST, 0.12]);

  // --- inside ----------------------------------------------------------------------------------------------------------------------------
  const seats = add('sitze', [0, 0.35, -0.9]);
  for (const x of [-1.5, -0.75, 0.0, 1.55]) {
    kit.box([0.42, 0.1, 0.44], seat, seats, [x, -0.08, 0.5], 0.04);
    kit.box([0.09, 0.52, 0.44], seat, seats, [x - 0.2, 0.2, 0.5], 0.04, [0, 0, 0.14]);
    kit.bar('y', 0.035, 0.3, steelDark, seats, [x, -0.27, 0.5], 12);
  }
  const helm = add('steuerstand', [0.55, 0.35, -0.9]);
  kit.box([0.34, 0.62, 0.7], cell, helm, [2.4, -0.1, 0.45], 0.04);
  kit.box([0.26, 0.03, 0.6], white, helm, [2.3, 0.235, 0.45], 0.01, [0, 0, 0.3]);
  for (let i = 0; i < 4; i++) kit.bar('y', 0.022, 0.03, i % 2 ? copper : seat, helm, [2.3, 0.262, 0.25 + i * 0.13], 12);
  kit.rod([2.24, 0.1, 0.45], [2.02, 0.16, 0.45], 0.018, steelDark, helm, 10);
  kit.add(new TorusGeometry(0.13, 0.016, 8, 28).rotateY(Math.PI / 2).rotateZ(-0.25), black, helm, [2.02, 0.16, 0.45]);
  const gauge = add('tiefenmesser', [0.55, 0.9, -0.9]);
  const DIAL: P3 = [2.3, 0.62, 0.55];
  kit.bar('z', 0.19, 0.08, steelDark, gauge, DIAL, 36);
  kit.bar('z', 0.165, 0.01, white, gauge, [DIAL[0], DIAL[1], DIAL[2] - 0.043], 36);
  kit.rod([DIAL[0], DIAL[1] + 0.1, DIAL[2]], [DIAL[0] + 0.05, 0.92, DIAL[2] + 0.02], 0.02, steelDark, gauge, 8);
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 0.5 + (i - 3) * 0.62;
    kit.box([0.035, 0.01, 0.006], black, gauge, [DIAL[0] + 0.135 * Math.cos(a), DIAL[1] + 0.135 * Math.sin(a), DIAL[2] - 0.05], 0, [0, 0, a]);
  }
  const needle = add('tiefenmesser', [0.55, 0.9, -0.9]);
  kit.box([0.13, 0.016, 0.008], needleRed, needle, [0.05, 0, 0], 0);
  kit.bar('z', 0.02, 0.014, black, needle, [0, 0, 0], 14);
  const power = add('batterie', [-0.3, -0.75, -0.6]);
  for (let i = 0; i < 6; i++) {
    const x = -2.2 + i * 0.4;
    kit.box([0.36, 0.34, 0.5], cell, power, [x, -0.66, 0.29], 0.02);
    for (const z of [0.16, 0.42]) kit.bar('y', 0.03, 0.05, copper, power, [x, -0.475, z], 10);
    if (i) kit.box([0.22, 0.02, 0.05], copper, power, [x - 0.2, -0.455, i % 2 ? 0.16 : 0.42], 0);
  }
  const small = add('regelzelle', [0.1, -0.75, -0.6]);
  kit.box([0.5, 0.4, 0.46], motorGrey, small, [0.42, -0.68, 0.28], 0.04);
  kit.bar('z', 0.06, 0.02, white, small, [0.42, -0.62, 0.045], 20);
  kit.rod([0.42, -0.62, 0.03], [0.45, -0.58, 0.03], 0.006, black, small, 6);
  const motor = add('motor', [-0.6, 0.35, -0.9]);
  kit.bar('x', 0.25, 0.6, motorGrey, motor, [-2.15, 0, 0.0], 32);
  for (let i = 0; i < 8; i++) kit.box([0.5, 0.03, 0.03], motorGrey, motor, [-2.15, 0.26 * Math.cos(i * 0.785), 0.26 * Math.sin(i * 0.785)], 0, [-i * 0.785, 0, 0]);
  kit.box([0.5, 0.16, 0.4], steelDark, motor, [-2.15, -0.32, 0], 0.01);
  kit.box([0.2, 0.12, 0.16], cell, motor, [-2.15, 0.3, 0.05], 0.02);
  const pumpHouse = add('kompressor', [-0.35, 0.75, -0.9]);
  kit.box([0.36, 0.2, 0.3], motorGrey, pumpHouse, [-1.05, -0.3, 0.12], 0.03);
  for (const x of [-1.14, -0.96]) {
    kit.bar('y', 0.07, 0.2, steelDark, pumpHouse, [x, -0.12, 0.12], 18);
    for (let i = 0; i < 4; i++) kit.bar('y', 0.09, 0.012, steelDark, pumpHouse, [x, -0.18 + i * 0.045, 0.12], 18);
  }

  // --- compressed air: bottles, valve, pipes -----------------------------------------------------------------------------------------------
  const A_AIR: P3 = [0.75, -0.75, -0.6];
  const bottle = add('luftflasche', A_AIR);
  const FLASK = { y: -0.76, r: 0.135, from: 0.95, to: 2.2 };
  const outline: P2[] = [[FLASK.from, 0.001], [FLASK.from + 0.02, 0.07], [FLASK.from + 0.09, FLASK.r], [FLASK.to - 0.12, FLASK.r], [FLASK.to - 0.03, 0.07], [FLASK.to, 0.035], [FLASK.to + 0.07, 0.035]];
  const wall: P2[] = [...outline, [FLASK.to + 0.07, 0.015], [FLASK.to - 0.02, 0.015], [FLASK.to - 0.14, FLASK.r - 0.022], [FLASK.from + 0.1, FLASK.r - 0.022], [FLASK.from + 0.035, 0.001]];
  const [half, halfNear] = [add('luftflasche', A_AIR), add('luftflasche', [A_AIR[0], A_AIR[1], -1])];
  kit.halves(wall, flask, half, halfNear, cut, 24);
  kit.lid(halfNear, [0, 0, -0.5]);
  for (const g of [half, halfNear]) kit.put(g, 0, FLASK.y, 0);
  for (const [y, z] of [[-0.68, 0.3], [-0.62, 0.6]]) kit.turned('x', outline, flask, bottle, [0, y, z], 24);
  const VALVE: P3 = [2.4, FLASK.y, 0.02];
  const valve = add('ventil', [1.2, -0.75, -0.6]);
  kit.box([0.16, 0.16, 0.16], copper, valve, VALVE, 0.02);
  kit.rod([2.38, -0.7, 0.3], VALVE, 0.022, steel, valve, 10);
  kit.rod([2.3, -0.64, 0.6], [2.38, -0.7, 0.3], 0.022, steel, valve, 10);
  const wheel = add('ventil', [1.2, -0.75, -0.6]);
  kit.add(new TorusGeometry(0.085, 0.014, 8, 24), black, wheel, [0, 0, 0]);
  for (let i = 0; i < 2; i++) kit.box([0.16, 0.014, 0.012], black, wheel, [0, 0, 0], 0, [0, 0, i * 1.57]);
  kit.bar('z', 0.018, 0.1, steel, wheel, [0, 0, 0.05], 10);
  const A_PIPE: P3 = [0.75, 0.1, -0.5];
  const FORE: P3[] = [VALVE, [2.56, -0.66, 0.06], [2.6, -0.4, 0.1], [2.6, 0.45, 0.1], [2.64, 0.66, 0.1], [2.8, 0.7, 0.1], [3.04, 0.7, 0.08]];
  const AFT: P3[] = [VALVE, [2.46, -0.55, 0.12], [2.42, 0.0, 0.18], [2.4, 0.7, 0.24], [2.2, 0.9, 0.3], [1.3, 0.92, 0.34], [-2.2, 0.92, 0.34], [-2.5, 0.78, 0.2], [-2.75, 0.7, 0.1], [-2.98, 0.7, 0.08]];
  const feeds = [FORE, AFT].map((way, i) => {
    const hose = new Hose(kit, 'luftrohr', 0.036, pipe, AIR, kit.piece(null, i ? [0, 1.1, 0] : A_PIPE, boat), i ? 90 : 48);
    hose.lay(way);
    return hose;
  });

  // --- propeller, rudders, skids, lamps -----------------------------------------------------------------------------------------------------
  const A_SCREW: P3 = [-2.3, 0, 0];
  const shaft = add('welle', [-0.6, 0.35, -0.9]);
  kit.bar('x', 0.035, 2.75, steel, shaft, [-3.85, 0, 0], 16);
  const sleeve = add('tauchtank', SIDE[1]);
  kit.turned('x', [[TAIL.to, 0.07], [HULL.back, 0.07]], tankSkin, sleeve, [0, 0, 0], 20, -Math.PI / 2, Math.PI);
  const screw = add('schraube', A_SCREW);
  kit.turned('x', [[-0.17, 0.001], [-0.12, 0.06], [0, 0.1], [0.1, 0.105], [0.1, 0.03]].map(([a, r]): P2 => [a, r]), bronze, screw, [0, 0, 0], 24);
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5;
    const blade = kit.ball(0.5, bronze, screw, [0, 0.33 * Math.cos(a), 0.33 * Math.sin(a)], [0.05, 0.56, 0.3]);
    blade.rotation.set(a, 0, 0);
    blade.rotateY(0.6);
  }
  const fins = add('ruder', A_SCREW);
  for (const s of [-1, 1]) {
    kit.add(new ExtrudeGeometry(shape([[-5.05, s * 0.12], [-4.35, s * 0.5], [-4.6, s * 1.0, 0.06], [-5.0, s * 1.0, 0.06]]), { depth: 0.05, bevelEnabled: false }), trim, fins, [0, 0, -0.025]);
  }
  const planes = add('tiefenruder', A_SCREW);
  for (const s of [-1, 1]) {
    const flat = shape([[-5.05, s * 0.12], [-4.35, s * 0.5], [-4.6, s * 1.15, 0.06], [-5.0, s * 1.15, 0.06]]);
    kit.add(new ExtrudeGeometry(flat, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2), trim, planes, [0, 0.025, 0]);
  }
  const skids = add('kufen', [0, -0.0, 0]);
  for (const z of [-0.62, 0.62]) {
    kit.bar('x', 0.055, 4.2, steelDark, skids, [0.05, -1.445, z], 16);
    for (const x of [-1.6, 0.05, 1.7]) kit.rod([x, -1.44, z], [x, -0.9, z * 0.96], 0.035, steelDark, skids, 10);
  }
  const lamps = add('licht', [0.6, 3.5, 0]);
  const light = beam(0.07, 0.75, 4.2, '#FFF0C0');
  for (const z of [-0.2, 0.2]) {
    kit.turned('x', [[1.32, 0.001], [1.34, 0.06], [1.46, 0.085], [1.46, 0.07]], steelDark, lamps, [0, 1.35, z], 20);
    kit.bar('x', 0.068, 0.01, lampGlass, lamps, [1.45, 1.35, z], 20);
  }
  light.mesh.position.set(1.47, 1.35, 0);
  light.mesh.rotation.z = -0.24;

  // --- the sea ---------------------------------------------------------------------------------------------------------------------------------
  const ground = kit.piece('grund');
  kit.box([2 * WIDE, 0.34, FAR - NEAR], sandy, ground, [0, SAND - 0.19, (NEAR + FAR) / 2], 0);
  {
    const bumps = new PlaneGeometry(2 * WIDE, FAR - NEAR, 60, 16).rotateX(-Math.PI / 2);
    const at = bumps.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      at.setY(i, 0.018 * Math.sin(x * 5 + 1.6 * Math.sin(z * 1.7)) + 0.012 * Math.sin(x * 2.3 + z * 3));
    }
    bumps.computeVertexNormals();
    kit.add(bumps, sandy, ground, [0, SAND - 0.015, (NEAR + FAR) / 2]);
  }
  interface Prop { group: Group; x: number; y: number; z: number; own: number }
  const PERIOD = 2 * WIDE;
  const props: Prop[] = [];
  for (let i = 0; i < 9; i++) {
    const group = kit.piece('grund');
    const back = i % 3 !== 0;
    const size = 0.16 + 0.24 * chance(i + 3);
    if (i % 2) for (let k = 0; k < 3; k++) kit.ball(size * (1 - 0.25 * k), stone, group, [size * 1.2 * (k - 0.7), size * 0.35, 0.2 * (chance(i + k) - 0.5)], [1, 0.62, 0.85]);
    else for (let k = 0; k < 7; k++) {
      const tall = 0.45 + 0.75 * chance(i * 7 + k);
      const bend = 0.2 * (chance(i * 5 + k) - 0.5);
      kit.add(new ExtrudeGeometry(shape([[-0.035, 0], [0.035, 0], [0.03 + bend * 0.5, tall * 0.6, 0.2], [bend, tall], [-0.03 + bend * 0.4, tall * 0.6, 0.2]]), { depth: 0.012, bevelEnabled: false }), weed, group, [0.34 * (chance(i + k * 3) - 0.5), 0, 0.3 * (chance(i * 2 + k) - 0.5)], [0, chance(k) * 1.5, 0]);
    }
    props.push({ group, x: -WIDE + ((i + 0.5 * chance(i)) * PERIOD) / 9, y: SAND - 0.02, z: back ? 1.5 + 0.7 * chance(i + 9) : -1.62, own: 0 });
  }
  for (let i = 0; i < 6; i++) {
    const group = kit.piece('fische');
    const m = i < 3 ? fishy : silver;
    const s = 0.8 + 0.5 * chance(i + 70);
    kit.ball(0.16 * s, m, group, [0, 0, 0], [1.25, 0.6, 0.34]);
    kit.add(new ExtrudeGeometry(shape([[-0.16 * s, 0], [-0.32 * s, 0.1 * s], [-0.28 * s, 0], [-0.32 * s, -0.1 * s]]), { depth: 0.012, bevelEnabled: false }), m, group, [0, 0, -0.006]);
    kit.bar('z', 0.016 * s, 0.09 * s, black, group, [0.11 * s, 0.025 * s, 0], 10);
    props.push({ group, x: -WIDE + chance(i + 30) * PERIOD, y: 1.5 + 3.4 * chance(i + 40), z: i % 2 ? 1.7 : 1.3, own: 0.12 + 0.12 * chance(i + 50) });
  }

  kit.bake();

  const sea = kit.piece('meer');
  const film = (color: string, opacity: number): MeshPhysicalMaterial => palette.solid(color, 0.25, 0, { transparent: true, opacity, side: 2, depthWrite: false });
  const [backWater, frontWater, topWater] = [film('#3E93B4', 0.62), film('#6FB6CF', 0.13), film('#BFE4EF', 0.5)];
  const deep = SEA - SAND;
  const sheet = (w: number, h: number, material: MeshPhysicalMaterial, at: P3, turn: number, order: number): Mesh => {
    const mesh = new Mesh(new PlaneGeometry(w, h), material);
    mesh.position.set(...at);
    mesh.rotation.y = turn;
    mesh.renderOrder = order;
    sea.add(mesh);
    return mesh;
  };
  const middle = SAND + deep / 2;
  sheet(2 * WIDE, deep, backWater, [0, middle, FAR], Math.PI, -2);
  const clear = [sheet(2 * WIDE, deep, frontWater, [0, middle, NEAR], Math.PI, 9)];
  for (const s of [-1, 1]) clear.push(sheet(FAR - NEAR, deep, frontWater, [s * WIDE, middle, (NEAR + FAR) / 2], Math.PI / 2, s > 0 ? -1 : 9));
  /** The surface leaves out the place where the boat is: two strips, in front of it and behind it. */
  const [SX, SZ] = [110, 6];
  const surface = new BufferGeometry();
  surface.setAttribute('position', new BufferAttribute(new Float32Array((SX + 1) * (SZ + 1) * 2 * 3), 3));
  {
    const index: number[] = [];
    for (const strip of [0, 1]) for (let a = 0; a < SX; a++) for (let b = 0; b < SZ; b++) {
      const p = strip * (SX + 1) * (SZ + 1) + a * (SZ + 1) + b;
      index.push(p, p + 1, p + SZ + 1, p + 1, p + SZ + 2, p + SZ + 1);
    }
    surface.setIndex(index);
  }
  const top = new Mesh(surface, topWater);
  top.renderOrder = 8;
  top.frustumCulled = false;
  sea.add(top);
  for (const m of [...clear, top]) m.raycast = () => {};
  /** Half the width of the boat in the plane of the surface. */
  const waist = (x: number, h: number): number => {
    let w = 0;
    if (x > TAIL.end && x < NOSE.to) {
      const r = radius(x);
      if (Math.abs(h) < r) w = Math.sqrt(r * r - h * h);
    }
    const u = (x - TOWER.x) / TOWER.long;
    if (h > 0.9 && h < TOWER.top && Math.abs(u) < 1) w = Math.max(w, TOWER.wide * Math.sqrt(1 - u * u));
    return w;
  };
  const layTop = (y: number, swell: number, time: number): void => {
    const at = surface.getAttribute('position') as BufferAttribute;
    let n = 0;
    for (const strip of [0, 1]) for (let a = 0; a <= SX; a++) {
      const x = mix(-WIDE, WIDE, a / SX);
      const w = waist(x, SEA - y);
      for (let b = 0; b <= SZ; b++) {
        const z = strip ? mix(w, FAR, b / SZ) : mix(NEAR, -w, b / SZ);
        const wave = 0.035 * Math.sin(x * 1.7 + time * 1.6 + z) + 0.022 * Math.sin(x * 3.1 - time * 2.1 + z * 1.8);
        at.setXYZ(n++, x, SEA + swell * wave, z);
      }
    }
    at.needsUpdate = true;
    surface.computeVertexNormals();
  };

  boat.add(light.mesh);
  const airDots = new Specks(150, '#FFFFFF', '#DDF1EE', 0.2);
  const stream = new Specks(44, '#E4F6FC', '#8CCDE8', 0.3);
  const bubbles = new Specks(170, '#FFFFFF', '#BFE6F5', 0.25);
  boat.add(airDots.points, stream.points);
  sea.add(bubbles.points);

  // --- state ----------------------------------------------------------------------------------------------------------------------------------------
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let now: Boat = afloat();
  let on = false;
  let lever = 0;
  let thrust = 0;
  let stuck = false;
  /** What the crew does by itself: shows once that the air is lost, and comes up when the flap is repaired. */
  let crew: 'none' | 'try' | 'rise' = 'none';
  let patience = 0;
  let riding: number | null = null;
  let clock = 0;
  let idle = 99;
  let swell = 0.4;
  let run = 0;
  let laid = [NaN, NaN];
  let made = 0;
  interface Bubble { x: number; y: number; z: number; age: number; size: number; wet: boolean }
  const rising: Bubble[] = [];
  let [owedTop, owedLow] = [0, 0];

  const arrange = (): void => {
    const y = now.y;
    kit.put(boat, 0, y, 0);
    const filled = share(now);
    for (const i of [0, 1]) {
      const h = level(i, filled);
      if (laid[i] !== h) layPool(i, (laid[i] = h));
    }
    for (const [i, { from, to }] of FLAPS.entries()) {
      const hinge = i ? to : from;
      const slope = Math.atan2(radius(to) - radius(from), to - from);
      kit.put(flaps[i], hinge, radius(hinge), 0, slope + (i ? -1 : 1) * 1.05 * now.vent);
    }
    kit.put(screw, TAIL.end - 0.1, 0, 0);
    kit.put(shaft, 0, 0, 0);
    screw.rotation.x = now.screw;
    shaft.rotation.x = now.screw;
    kit.put(wheel, VALVE[0], VALVE[1], VALVE[2] - 0.17, now.valve * 4);
    kit.put(needle, DIAL[0], DIAL[1], DIAL[2] - 0.052, Math.PI / 2 - 1.86 + ((AFLOAT - y) / (AFLOAT - GROUND)) * 3.72);
    for (const h of feeds) h.press.value = 0.25 + 0.75 * now.valve;
    // The sea fades when the boat is taken apart.
    const calmSea = 1 - smooth(0.02, 0.45, phases.apart);
    for (const m of [...clear, top]) m.visible = calmSea > 0.01;
    sea.children[0].visible = calmSea > 0.01;
    backWater.opacity = mix(0.62, 0.4, phases.glass) * calmSea;
    frontWater.opacity = 0.13 * calmSea;
    topWater.opacity = 0.5 * calmSea;
    if (calmSea > 0.01) layTop(y, swell, run);
    for (const p of props) {
      const x = ((((p.x - now.way + p.own * run + WIDE) % PERIOD) + PERIOD) % PERIOD) - WIDE;
      kit.put(p.group, x, p.y + (p.own ? 0.06 * Math.sin(run * 1.3 + p.x) : 0), p.z);
      const size = smooth(0, 0.6, WIDE - 0.1 - Math.abs(x)) * (p.own ? calmSea : 1);
      p.group.scale.setScalar(Math.max(0.001, size));
      p.group.visible = size > 0.01;
    }
    // Air is shown as dots: crowded in the bottle, with much room in the tank.
    const shown = 1 - smooth(0.02, 0.2, phases.apart);
    let n = 0;
    const crowd = (now.bottles / BOTTLES) * 70;
    for (let i = 0; i < 70; i++) {
      const a = chance(i + 1) * Math.PI;
      const r = 0.1 * Math.sqrt(chance(i + 2.5));
      const jitter = 0.008 * Math.sin(run * 7 + i * 2);
      airDots.put(n++, mix(FLASK.from + 0.1, FLASK.to - 0.14, chance(i + 0.3)) + jitter, FLASK.y + r * Math.cos(a), 0.01 + 0.3 * r * Math.sin(a), 0.034, i < crowd ? shown : 0);
    }
    for (let i = 0; i < 80; i++) {
      const k = i % 2;
      const { from, to } = TANKS[k];
      const x = mix(from, k ? to : to - 0.7, chance(i + 11.3)) + 0.05 * Math.sin(run * 0.8 + i);
      const h = (inside(x) - 0.06) * (2 * chance(i + 23.7) - 1) + 0.03 * Math.sin(run * 1.1 + i * 1.7);
      const over = h - level(k, filled);
      airDots.put(n++, x, h, 0.02 + 0.2 * chance(i + 5), 0.05, 0.85 * shown * (filled > 0.995 ? 0 : smooth(0, 0.06, over)));
    }
    airDots.done();
    light.set(riding === null ? 0.55 * (on ? 1 : 0) * smooth(0.6, 2, SEA - y) * shown : 0);
    lampGlass.emissiveIntensity = on ? 1.4 : 0;
    n = 0;
    for (const b of rising) if (n < bubbles.count) bubbles.put(n++, b.x, b.y, b.z, b.size * (b.wet ? 1 : 0.7 + 2 * b.age), (b.wet ? 0.85 : 0.35 * Math.max(0, 1 - b.age / 0.7)) * calmSea * Math.min(1, b.age * 8));
    while (n < bubbles.count) bubbles.put(n++, 0, 0, 0, 0, 0);
    bubbles.done();
    kit.setPhases(phases);
  };

  let flowed = 0;
  /** Dots that run through the holes at the bottom, with the water: in or out. */
  const pour = (into: number, dt: number): void => {
    flowed += into * 1.1;
    const strength = dt > 0 ? clamp(Math.abs(into) / dt / 0.8) : 0;
    const shown = 1 - smooth(0.02, 0.2, phases.apart);
    for (let i = 0; i < stream.count; i++) {
      const k = i % 2;
      const x = mix(HOLES[k].from + 0.05, HOLES[k].to - 0.05, chance(i + 3));
      const t = (((chance(i + 8) + flowed) % 1) + 1) % 1;
      const wide = 1 + 1.2 * Math.abs(t - 0.5);
      const mid = (HOLES[k].from + HOLES[k].to) / 2;
      stream.put(i, mid + (x - mid) * wide, -radius(x) + 0.02 + (t - 0.5) * 1.05, 0.02 + 0.1 * chance(i + 6) * wide, 0.06, strength * shown * Math.sin(Math.PI * t) * 0.95);
    }
    stream.done();
  };
  const foam = (dt: number): void => {
    for (const b of rising) {
      b.age += dt;
      b.x -= now.speed * dt * 0.8;
      b.y += (b.wet ? 1.1 + 4 * b.size : 0.9) * dt;
      b.z += 0.1 * Math.sin(b.age * 6 + b.x * 9) * dt;
    }
    for (let i = rising.length - 1; i >= 0; i--) if (rising[i].wet ? rising[i].y > SEA - 0.02 : rising[i].age > 0.7) rising.splice(i, 1);
    const bubble = (x: number, y: number, spread: number): void => {
      made++;
      if (Math.abs(x) < WIDE && rising.length < bubbles.count) rising.push({ x: x + (chance(made) - 0.5) * spread, y: y + 0.1 * chance(made + 0.3), z: (chance(made + 0.6) - 0.35) * 0.4, age: 0, size: 0.05 + 0.08 * chance(made + 0.8), wet: y < SEA });
    };
    owedTop += now.top * 26;
    owedLow += now.below * 26;
    for (; owedTop >= 1; owedTop--) {
      const { from, to } = FLAPS[made % 2];
      bubble((from + to) / 2, now.y + radius((from + to) / 2) + 0.08, 0.25);
    }
    for (; owedLow >= 1; owedLow--) {
      const { from, to } = HOLES[made % 2];
      const x = (from + to) / 2;
      // They slip out at the bottom and go up along the hull.
      bubble(x + (made % 4 < 2 ? 0.5 : -0.4), now.y - radius(x) * 0.9, 0.3);
    }
  };

  // --- the ride: a bit of air from the bottle to the sky ---------------------------------------------------------------------------------------------
  const T = { bottle: 0.14, pipe: 0.31, press: 0.36, dry: 0.62, lift: 0.4, up: 0.74, open: 0.85, out: 0.92 };
  const filledAt = (t: number): number => (t < 0.8 ? 1 - smooth(T.press, T.dry, t) : 0.45 * smooth(0.88, 1, t));
  const depthAt = (t: number): number => mix(GROUND, AFLOAT, smooth(T.lift, T.up, t)) - 0.3 * smooth(0.89, 1, t);
  const tube = new CatmullRomCurve3(FORE.map((c) => new Vector3(...c)), false, 'centripetal');
  const flapX = (FLAPS[0].from + FLAPS[0].to) / 2;
  const inBoat = new Track()
    .run(T.bottle, (t, v) => v.set(mix(1.25, FLASK.to + 0.05, smooth(0, 1, t)), FLASK.y + 0.05 * Math.sin(t * 14) * (1 - t), 0.02))
    .run(T.pipe, (t, v) => v.set(FLASK.to + 0.05, FLASK.y, 0.02).lerp(tube.getPoint(Math.max(0, (t - 0.12) / 0.88), new Vector3()), Math.min(1, t / 0.12)))
    .run(T.open, (t, v) => v.set(mix(3.04, 3.5, smooth(0, 0.45, t)) - 0.24 * smooth(0.6, 1, t), 0.7 - 0.5 * smooth(0.1, 0.5, t) + 0.62 * smooth(0.6, 1, t), 0.06))
    .run(T.out, (t, v) => v.set(flapX, mix(0.82, radius(flapX) + 0.35, t), 0.06))
    .run(1, (t, v) => v.set(flapX - 0.35 * t, radius(flapX) + 0.35 + 0.95 * t, 0.06 - 0.3 * t));

  const ride = (t: number): void => {
    const y = depthAt(t);
    now = { ...afloat(), y, air: ROOM * (1 - filledAt(t)) * pressure(y), bottles: BOTTLES - 13 * smooth(T.press - 0.06, T.dry, t), vent: smooth(T.open - 0.03, T.open, t), valve: smooth(T.bottle - 0.02, T.bottle + 0.02, t) * (1 - smooth(T.dry, T.dry + 0.03, t)), way: 6 * Math.max(0, t - T.lift), screw: 60 * t };
    arrange();
  };

  const step = (dt: number): boolean => {
    clock += dt;
    if (riding !== null) {
      run += dt;
      const [a, b] = [filledAt(riding), filledAt(Math.min(1, riding + 0.01))];
      pour((b - a) * ROOM * 5 * dt, dt);
      now.top = riding > T.open && riding < 0.99 ? 1.2 * dt : 0;
      foam(dt);
      for (const h of feeds) h.flow(now.valve * dt * 0.004);
      ride(riding);
      return true;
    }
    idle += dt;
    const active = on && idle < 14;
    swell += ((active || !calm(now, lever, thrust, stuck) ? 1 : 0.4) - swell) * Math.min(1, dt);
    if (Math.abs(swell - 0.4) < 0.01) swell = 0.4;
    let wish = lever;
    if (crew === 'try') {
      patience += now.y <= GROUND + 0.01 ? dt : 0;
      if (patience > 1.2) wish = 1;
      if (patience > 6 || lever !== 0) crew = 'none';
    } else if (crew === 'rise') {
      wish = 1;
      if (share(now) < 0.02 || lever !== 0) crew = 'none';
    }
    if (!active && crew === 'none' && !rising.length && swell === 0.4 && calm(now, lever, thrust, stuck)) return false;
    run += dt;
    now = advance(now, dt, wish, thrust, stuck);
    pour(now.into, dt);
    foam(dt);
    for (const h of feeds) h.flow(now.valve * dt * 0.004);
    arrange();
    return true;
  };

  arrange();
  pour(0, 0);
  return {
    root,
    home: { direction: [-0.9, 1.5, -8], target: [0, 4.35 * SCALE, 0], size: [14 * SCALE, 10.3 * SCALE], apartZoom: 0.3, apartShift: [0, 1.35, 0] },
    footprint: [WIDE * SCALE, 2.3 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      on = next;
      idle = 0;
      thrust = next ? Math.max(thrust, 0.5) : 0;
      lever = 0;
      arrange();
    },
    input(control, value) {
      idle = 0;
      if (control === 'tauchen') lever = clamp(value, -1, 1);
      if (control === 'fahren') thrust = clamp(value);
    },
    value: (control) => (control === 'fahren' ? thrust : 0),
    step,
    setExperiment(next) {
      idle = 0;
      if (next !== stuck) {
        crew = next ? 'try' : 'rise';
        patience = 0;
      }
      stuck = next;
    },
    pathAt(t, v: Vector3) {
      inBoat.at(t, v);
      v.y += depthAt(t);
      return v.multiplyScalar(SCALE).add(root.position);
    },
    ride(t) {
      if (t === null) {
        if (riding === null) return;
        riding = null;
        now = afloat();
        rising.length = 0;
        crew = 'none';
        thrust = on ? 0.5 : 0;
        pour(0, 0);
        arrange();
        return;
      }
      if (riding === null) rising.length = 0;
      riding = t;
      lever = 0;
      stuck = false;
      crew = 'none';
      ride(t);
    },
  };
}
