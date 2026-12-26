import { CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, SphereGeometry, TubeGeometry, Vector3, type Mesh, type MeshPhysicalMaterial, type Object3D } from 'three';
import { shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import {
  BALL, BOARD, Balls, CARRIER, CHUTE, COIN, COUNT, DISH, DOG, FLOOR, GAP, GEARS, GLOBE, KNOB, OUTLET, PLATE, POCKET, POCKETS, RATCHET, RING, ROOF, SEAT,
  flapFor, handle, sink, turn, wheelTurn, type Coin, type Handle,
} from './motion';

const SCALE = 0.155; // one centimetre
const RAD = Math.PI / 180;
const AXLE = 9.1; // height of the handle's shaft
const CROWN = 4.25; // teeth under the wheel
const DISC = -5.9; // the disc that carries the coin
const TEETH = DISC + 0.45; // the ratchet wheel behind it
const FRONT = -6.5;
const PILE = 27;
const ARM = 2.3; // of the dog

/** One picture of the recorded ride. */
interface Frame {
  at: Float32Array;
  handle: Handle;
  flap: number;
}

export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, cut, black } = palette;
  root.scale.setScalar(SCALE);
  const paint = palette.shell('#F0B429', 0.32, 0, { clearcoat: 0.8 });
  const front = palette.shell('#E3E6E6', 0.2, 0.9);
  const glass = palette.solid('#E4F1F3', 0.04, 0, { transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false });
  const wood = palette.solid('#9A6A42', 0.7);
  const dark = palette.solid('#2B3134', 0.6);
  const brass = palette.solid('#D3A548', 0.35, 0.8);
  const lining = palette.solid('#D3A548', 0.35, 0.8, { side: 2 });
  const copper = palette.solid('#B4683A', 0.4, 0.7);
  const teal = palette.solid('#2F6E73', 0.5);
  const disk = palette.early(palette.shell('#E9862F', 0.45, 0, { clearcoat: 0.4 }));
  const tealGlass = palette.early(palette.shell('#2F8288', 0.4, 0, { clearcoat: 0.5, side: 2 }));

  const arc = (x: number, y: number, r: number, n: number, from = 0, to = 2 * Math.PI): Corner[] =>
    Array.from({ length: n }, (_, i): Corner => {
      const a = from + (i / (to - from > 6.28 ? n : n - 1)) * (to - from);
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    });
  /** Plate that lies flat: outline in x and z, from `y0` to `y1`. */
  const flat = (outline: Corner[], y0: number, y1: number, material: MeshPhysicalMaterial, parent: Object3D, ...holes: Corner[][]): Mesh =>
    kit.add(new ExtrudeGeometry(shape(outline, ...holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 16 }).rotateX(Math.PI / 2).translate(0, y1, 0), material, parent);
  const rect = (x0: number, x1: number, y0: number, y1: number, r = 0): Corner[] => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];

  // --- board with a rim, so that nothing rolls away -------------------------------------------------------------------------------------------------------
  const board = kit.piece('brett');
  const [bx, bw] = [BOARD.x, BOARD.wall];
  flat(rect(-bx - bw, bx + bw, BOARD.front - bw, BOARD.back + bw, 1.6), 0, BOARD.top, wood, board);
  flat(rect(-bx - bw, bx + bw, BOARD.front - bw, BOARD.back + bw, 1.6), BOARD.top, BOARD.rim, wood, board, rect(-bx, bx, BOARD.front, BOARD.back, 1).reverse());

  // --- housing: round, cut in the middle --------------------------------------------------------------------------------------------------------------------
  const [body, bodyNear] = [kit.piece('gehaeuse'), kit.piece('gehaeuse', [-13, 0, 2])];
  kit.halves([[0.6, 5.7], [1.3, 5.7], [1.8, 5.25], [9.4, 4.98], [9.7, 5.2], [11.75, 5.2], [11.75, 4.72], [9.9, 4.72], [9.6, 4.55], [1.9, 4.85], [0.6, 4.85]], paint, body, bodyNear, cut, 56, 'y');
  // The flat front box with the coin plate, and below it the frame of the flap.
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, wall: number): void =>
    void kit.plate(shape(rect(x0, x1, y0, y1, 0.8), rect(x0 + wall, x1 - wall, y0 + wall, y1 - wall, 0.6).reverse()), z1 - z0, paint, bodyNear, (z0 + z1) / 2, 0.08);
  box(-4.7, 4.7, 5.5, 13, FRONT, -4.4, 0.35);
  box(-2.3, 2.3, 1.5, 5.7, FRONT + 0.2, -4.4, 0.35);
  const face = kit.piece('muenzschlitz', [-13, 0, -3]);
  const slot: Corner[] = [...arc(0, AXLE + SEAT, GAP, 24, Math.PI, 2 * Math.PI), [GAP, AXLE + CARRIER - 0.1], [-GAP, AXLE + CARRIER - 0.1]];
  kit.plate(shape(rect(-4.4, 4.4, 5.8, 12.7, 0.7), slot, arc(0, AXLE, 0.45, 20)), 0.18, front, face, FRONT + 0.16, 0.03);
  for (const [x, y] of [[-3.9, 6.3], [3.9, 6.3], [3.9, 12.2], [-3.9, 12.2]]) kit.bar('z', 0.24, 0.14, steelDark, face, [x, y, FRONT], 16);
  for (let i = 0; i < 9; i++) {
    // An arrow in the direction of turning: dots that get bigger.
    const a = Math.PI / 2 - (0.75 + i * 0.13);
    kit.bar('z', 0.07 + i * 0.016, 0.06, black, face, [-3.35 * Math.cos(a), AXLE + 3.35 * Math.sin(a), FRONT + 0.05], 14);
  }

  // --- glass with its lid -------------------------------------------------------------------------------------------------------------------------------------
  const globe = kit.piece('glas', [0, 6.5, 0]);
  const low = Math.acos((11.8 - GLOBE.y) / (GLOBE.r + 0.1));
  const high = 0.36;
  for (const side of [1, 0] as const) {
    const m = side ? glass.clone() : glass;
    m.side = side;
    const skin = kit.add(new SphereGeometry(GLOBE.r + 0.1, 64, 40, 0, 2 * Math.PI, high, low - high), m, globe, [0, GLOBE.y, 0]);
    skin.userData.moves = true;
    skin.castShadow = false;
    skin.renderOrder = side ? 1 : 4;
  }
  kit.turned('y', [[11.75, 5.2], [12.05, 5.1], [12.15, 4.75], [11.95, 4.42], [11.7, 4.3], [11.62, 4.5], [11.62, 5.2], [11.75, 5.2]].reverse() as P2[], chrome, kit.piece('glas', [0, 3.2, 0]), [0, 0, 0], 64);
  const cap = kit.piece('deckel', [0, 9, 0]);
  kit.turned('y', [[19.75, 0], [19.75, 2.2], [20.05, 2.35], [20.35, 2.2], [20.75, 1.2], [20.85, 0.6], [21.3, 0.6], [21.45, 0.4], [21.45, 0]].reverse() as P2[], paint, cap, [0, 0, 0], 48);

  // --- wheel with the pockets, plate below it, roof above the outlet ---------------------------------------------------------------------------------------------
  const plate = kit.piece('platte', [0, 0, 0]);
  flat(arc(0, 0, 3.86, 64), PLATE - 0.35, PLATE - 0.02, steelDark, plate, arc(OUTLET[0], OUTLET[1], POCKET + 0.06, 32).reverse());
  for (const a of [0.3, 1.57, 2.84]) kit.rod([3.6 * Math.cos(a), PLATE - 0.2, 3.6 * Math.sin(a)], [4.7 * Math.cos(a), PLATE - 1.4, 4.7 * Math.sin(a)], 0.2, steelDark, plate, 12);
  const wheel = kit.piece('rad', [0, 2.2, 0]);
  const pockets = Array.from({ length: POCKETS }, (_, k): P2 => [RING * Math.cos((k / POCKETS) * 2 * Math.PI), RING * Math.sin((k / POCKETS) * 2 * Math.PI)]);
  flat(arc(0, 0, 4.55, 96), PLATE + 0.02, FLOOR - 0.01, disk, wheel, ...pockets.map(([x, z]) => arc(x, z, POCKET, 36).reverse()));
  for (const [x, z] of pockets) kit.add(new CylinderGeometry(POCKET + 0.005, POCKET + 0.005, 0.12, 40, 1, true), lining, wheel, [x, FLOOR - 0.05, z]);
  kit.add(new SphereGeometry(KNOB.r, 36, 14, 0, 2 * Math.PI, 0, Math.acos((FLOOR - 0.02 - KNOB.y) / KNOB.r)), brass, wheel, [0, KNOB.y, 0]);
  kit.bar('y', 0.45, 2.4, steel, wheel, [0, PLATE - 0.9, 0], 20);
  flat(arc(0, 0, 4.55, 80), PLATE - 0.02, PLATE + 0.12, brass, wheel, arc(0, 0, 3.95, 80).reverse());
  for (let i = 0; i < GEARS.wheel; i++) {
    const a = ((i + 0.5) / GEARS.wheel) * 2 * Math.PI;
    kit.box([0.52, 0.3, 0.2], brass, wheel, [CROWN * Math.cos(a), PLATE - 0.13, CROWN * Math.sin(a)], 0, [0, -a, 0]);
  }
  const roof = kit.piece('dach', [-4, 4, 0]);
  kit.add(new SphereGeometry(ROOF.r - 0.02, 36, 14, 0, 2 * Math.PI, 0, Math.acos((FLOOR + 0.04 - ROOF.y) / ROOF.r)), tealGlass, roof, [0, 0, 0]);
  kit.rod([-0.9, 0.95, 0], [-1.75, 0.62, 0], 0.13, chrome, roof, 12);

  // --- handle, shaft, coin disc, ratchet ----------------------------------------------------------------------------------------------------------------------------
  const grip = kit.piece('griff', [0, 0, -5]);
  const wing: Corner[] = [[-2.5, -0.34, 0.3], [-0.8, -0.62, 0.4], [0.8, -0.62, 0.4], [2.5, -0.34, 0.3], [2.5, 0.34, 0.3], [0.8, 0.62, 0.4], [-0.8, 0.62, 0.4], [-2.5, 0.34, 0.3]];
  kit.plate(shape(wing), 0.6, teal, grip, -7.7, 0.14);
  kit.bar('z', 0.78, 0.9, teal, grip, [0, 0, -7.25], 32);
  kit.bar('z', 0.3, 0.2, chrome, grip, [0, 0, -8.05], 20);
  const shaft = kit.piece('welle', [0, 0, -1.2]);
  kit.bar('z', 0.32, 3.6, steel, shaft, [0, 0, -5.4], 20);
  const pitch = (CROWN * GEARS.pinion) / GEARS.wheel;
  const cog: Corner[] = Array.from({ length: GEARS.pinion * 8 }, (_, i): Corner => {
    const a = (i / (GEARS.pinion * 8)) * 2 * Math.PI;
    const q = pitch + 0.13 * (smooth(0.2, 0.8, 0.5 + 0.5 * Math.cos(GEARS.pinion * a)) * 2 - 1);
    // A tooth at the top.
    return [q * Math.sin(a), q * Math.cos(a)];
  });
  kit.plate(shape(cog), 0.7, chrome, shaft, -CROWN, 0.02);
  const carrier = kit.piece('scheibe', [0, 0, -3]);
  const lip = Math.asin(GAP / CARRIER);
  kit.plate(shape([...arc(0, 0, CARRIER, 60, Math.PI / 2 + lip, Math.PI / 2 - lip + 2 * Math.PI), ...arc(0, SEAT, GAP, 26, -Math.PI, 0).reverse()]), 0.34, steel, carrier, DISC, 0.02);
  // The coin leans against a thin wall.
  kit.bar('z', CARRIER - 0.04, 0.07, dark, carrier, [0, 0, DISC + 0.27], 64);
  const click = kit.piece('ratsche', [0, 0, -1.6]);
  const saw: Corner[] = [];
  for (let i = 0; i < RATCHET.teeth; i++) {
    // Steep on the side that must not go back.
    const [a, b] = [(i / RATCHET.teeth) * 2 * Math.PI, ((i + 0.94) / RATCHET.teeth) * 2 * Math.PI];
    saw.push([3.3 * Math.cos(a), 3.3 * Math.sin(a)], [2.98 * Math.cos(b), 2.98 * Math.sin(b)]);
  }
  kit.plate(shape(saw), 0.2, brass, click, TEETH, 0.01);

  // The dog. Its origin is its pivot, the nose slides on the rim.
  const toward: P2 = [-Math.sin(DOG.at * RAD), Math.cos(DOG.at * RAD)];
  const along: P2 = [-Math.cos(DOG.at * RAD), -Math.sin(DOG.at * RAD)];
  const nose: P2 = [toward[0] * (CARRIER + DOG.r), AXLE + toward[1] * (CARRIER + DOG.r)];
  const hinge: P2 = [nose[0] + along[0] * ARM, nose[1] + along[1] * ARM];
  const dog = kit.piece('sperre', [-3, 1.5, -3]);
  const [n0, n1] = [[nose[0] - hinge[0], nose[1] - hinge[1], DISC], [0, 0, DISC]] as [P3, P3];
  kit.bar('z', DOG.r, 0.42, steelDark, dog, n0, 20);
  kit.rod(n0, n1, 0.17, steelDark, dog, 14);
  kit.bar('z', 0.34, 0.5, steelDark, dog, n1, 20);
  const pawl = kit.piece('ratsche', [3, 1.5, -1.6]);
  const catchAt: P2 = [3.07 * Math.cos(0.42), AXLE + 3.07 * Math.sin(0.42)];
  const PAWL: P2 = [3.85, AXLE + 3.2];
  kit.rod([catchAt[0] - PAWL[0], catchAt[1] - PAWL[1], TEETH], [0, 0, TEETH], 0.15, chrome, pawl, 12, 0.08);
  kit.bar('z', 0.28, 0.4, chrome, pawl, [0, 0, TEETH], 18);
  // What holds all this: bars from the plate.
  const frame = kit.piece('gehaeuse', [0, 0, -0.8]);
  for (const [x, y] of [hinge, PAWL]) {
    kit.bar('z', 0.14, 1.7, steel, frame, [x, y, DISC + 0.75], 14);
    const foot: P3 = [Math.sign(x) * 4.1, 9.2, DISC + 1.4];
    kit.rod([x, y, DISC + 1.4], foot, 0.17, steelDark, frame, 12);
    kit.ball(0.17, steelDark, frame, foot);
    kit.rod(foot, [Math.sign(x) * 2.7, PLATE - 0.3, -2.4], 0.17, steelDark, frame, 12);
  }
  kit.bar('z', 0.55, 0.5, brass, frame, [0, AXLE, -5.05], 22);
  for (const s of [-1, 1]) kit.rod([s * 0.5, AXLE - 0.2, -5.05], [s * 2.6, PLATE - 0.3, -2.5], 0.17, steelDark, frame, 12);
  // It keeps the coin in its gap until it has come down.
  kit.plate(shape([...arc(0, AXLE, CARRIER + 0.3, 24, Math.PI + 0.12, 1.5 * Math.PI - 0.16), ...arc(0, AXLE, CARRIER + 0.06, 24, Math.PI + 0.12, 1.5 * Math.PI - 0.16).reverse()]), 0.4, chrome, frame, DISC, 0.02);

  // --- chute, flap, dish --------------------------------------------------------------------------------------------------------------------------------------------
  const chute = kit.piece('rutsche', [-4.5, 0, -1]);
  const course = new CatmullRomCurve3(CHUTE.map((p) => new Vector3(...p)), false, 'centripetal');
  kit.add(new TubeGeometry(course, 60, 0.95, 24), tealGlass, chute);
  for (const t of [0.02, 0.5, 0.985]) {
    const [p, d] = [course.getPointAt(t), course.getTangentAt(t)];
    kit.add(new TubeGeometry(new CatmullRomCurve3([0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
      const side = new Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize();
      const up = new Vector3().crossVectors(d, side);
      const a = (k / 8) * 2 * Math.PI;
      return p.clone().addScaledVector(side, 0.97 * Math.cos(a)).addScaledVector(up, 0.97 * Math.sin(a));
    }), true), 32, 0.09, 8, true), chrome, chute);
  }
  const HINGE: P2 = [5.1, -6.42];
  const flap = kit.piece('klappe', [0, 1, -4]);
  kit.plate(shape(rect(-1.25, 1.25, -2.35, 0, 0.35)), 0.12, front, flap, -0.05, 0.03);
  kit.bar('x', 0.14, 2.9, steel, flap, [0, 0, 0], 14);
  kit.bar('z', 0.2, 0.24, steelDark, flap, [0, -1.9, -0.18], 16);
  const dish = kit.piece('schale', [0, 0, -4]);
  const { x: dx, front: df, back: db, floor: dy, rim: dr, wall: dw } = DISH;
  flat(rect(-dx - dw, dx + dw, df - dw, db, 0.5), BOARD.top, dy, teal, dish);
  flat([[-dx - dw, df - dw, 0.6], [dx + dw, df - dw, 0.6], [dx + dw, db + 1.2], [dx, db + 1.2], [dx, df, 0.4], [-dx, df, 0.4], [-dx, db + 1.2], [-dx - dw, db + 1.2]], dy, dr, teal, dish);

  // --- box for the coins --------------------------------------------------------------------------------------------------------------------------------------------------
  const till = kit.piece('kasse', [6, 0, -2]);
  flat(rect(0.6, 4.2, -2.9, 1.5, 0.3), 0.7, 0.95, dark, till);
  flat(rect(0.6, 4.2, -2.9, 1.5, 0.3), 0.95, 3.2, dark, till, rect(0.8, 4, -2.7, 1.3, 0.2).reverse());
  const RAMP: [P3, P3] = [[0, 5.75, -5.7], [2, 4.2, -1.9]];
  for (const s of [-1, 1]) kit.rod([RAMP[0][0] + s * 0.9, RAMP[0][1] - 0.2, RAMP[0][2] + s * 0.35], [RAMP[1][0] + s * 0.9, RAMP[1][1] - 0.2, RAMP[1][2] + s * 0.35], 0.11, steel, till, 10);
  kit.rod([2.9, 3.95, -1.6], [2.9, 3.1, -1.4], 0.11, steel, till, 10);
  kit.rod([1.1, 3.95, -2.2], [1.1, 3.1, -2.3], 0.11, steel, till, 10);
  const coins = kit.piece('muenze', [6, 0, -2]);

  const coinSet = (r: number, material: MeshPhysicalMaterial, group: Object3D): void => {
    kit.bar('z', r, 0.22, material, group, [0, 0, 0], 40);
    kit.bar('z', r * 0.72, 0.26, material === brass ? steel : brass, group, [0, 0, 0], 32);
  };
  const euro = kit.piece('muenze', [0, 0, -7]);
  coinSet(COIN.good, brass, euro);
  const cent = kit.piece('kleinmuenze', [0, 0, -7]);
  coinSet(COIN.small, copper, cent);

  kit.lid(bodyNear, [0, 0, -3]);
  kit.lid(face, [0, 0, -4]);
  kit.bake();

  const pile = new InstancedMesh(new CylinderGeometry(COIN.good * 0.8, COIN.good * 0.8, 0.2, 28), brass, PILE);
  pile.userData.moves = true;
  pile.castShadow = pile.receiveShadow = true;
  coins.add(pile);

  // --- balls ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const COLOURS = ['#E8467C', '#3FA34D', '#F4F1E6', '#7B4FB3', '#F6C945', '#35A7B5'];
  const candy = palette.solid('#FFFFFF', 0.18, 0, { clearcoat: 1, clearcoatRoughness: 0.12 });
  const bulk = kit.piece('kugeln', [0, 2.2, 0]);
  const mesh = new InstancedMesh(new SphereGeometry(BALL - 0.015, 22, 15), candy, COUNT);
  mesh.userData.moves = true;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, new Color(COLOURS[(i * 7 + (i >> 3)) % COLOURS.length]));
  bulk.add(mesh);

  const balls = new Balls();
  let now: Handle = handle();
  let hand: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let [open, bare, owed] = [0, false, 0];
  let flapAngle = 0;
  let ring = { count: 0, hz: 2300, power: 0 };
  let riding: number | null = null;
  const matrix = new Matrix4();

  // --- the ride is recorded once from the same calculation, a few steps in every frame ------------------------------------------------------------------------------------------------------
  const PACE = 0.62; // turns a second
  const film: Frame[] = [];
  let studio: { balls: Balls; handle: Handle; hand: number; first: number; drops: number[] } | null = { balls: new Balls(), handle: handle(), hand: 0, first: -1, drops: [] };
  let hero = { ball: 0, times: [0, 1, 2, 3, 4, 5, 6, 7] };
  const shoot = (steps: number): void => {
    for (let i = 0; i < steps && studio; i++) {
      const s = studio;
      const goal = 7.02;
      if (s.handle.coin === 'none' && s.handle.deg < 20) s.handle = { ...s.handle, coin: 'good', put: 1 };
      s.hand = Math.min(goal, s.hand + PACE / 60);
      s.handle = turn(s.handle, s.hand, 1 / 60);
      s.balls.wake();
      s.balls.step(1 / 60, wheelTurn(s.handle), true);
      film.push({ at: Float32Array.from(s.balls.at), handle: s.handle, flap: flapFor(s.balls) });
      if (s.balls.drops >= 7 && s.first < 0) s.first = film.length;
      if ((s.first > 0 && film.length > s.first + 70) || film.length > 1400) {
        // The last one out is the one we follow. Before, it lay in the glass.
        const ball = s.balls.out[6] ?? s.balls.out[s.balls.out.length - 1];
        const y = (n: number): number => film[n].at[ball * 3 + 1];
        const near = (n: number): number => Math.hypot(film[n].at[ball * 3] - OUTLET[0], film[n].at[ball * 3 + 2] - OUTLET[1]);
        const last = film.length - 1;
        const inPocket = film.findIndex((_, n) => y(n) < PLATE + BALL + 0.08);
        const falls = film.findIndex((_, n) => n > inPocket && y(n) < PLATE + 0.2);
        let under = falls;
        while (under > inPocket && near(under) < ROOF.r) under--;
        const out = film.findIndex((_, n) => n > falls && film[n].at[ball * 3 + 2] < CHUTE[CHUTE.length - 1][2] - 0.01);
        hero = { ball, times: [Math.max(0, inPocket - 100), inPocket, Math.round(mix(inPocket, under, 0.27)), Math.round(mix(inPocket, under, 0.6)), under, falls - 5, out, last] };
        studio = null;
      }
    }
  };
  const STOPS = [0, 0.14, 0.26, 0.42, 0.56, 0.65, 0.87, 1];
  const filmAt = (s: number): number => {
    let i = 0;
    while (i < STOPS.length - 2 && s > STOPS[i + 1]) i++;
    return mix(hero.times[i], hero.times[i + 1], clamp((s - STOPS[i]) / (STOPS[i + 1] - STOPS[i])));
  };
  const develop = (): void => {
    while (studio) shoot(60);
  };

  const arrange = (): void => {
    let [at, size]: [ArrayLike<number>, ArrayLike<number> | null] = [balls.at, balls.size];
    let [h, flapTo] = [now, flapAngle];
    let blend: { a: Frame; b: Frame; t: number } | null = null;
    if (riding !== null) {
      const f = filmAt(riding);
      const [a, b] = [film[Math.floor(f)], film[Math.min(film.length - 1, Math.floor(f) + 1)]];
      blend = { a, b, t: f - Math.floor(f) };
      const wrap = b.handle.turns * 360 + b.handle.deg - a.handle.turns * 360 - a.handle.deg;
      const deg = a.handle.deg + wrap * blend.t;
      h = { ...a.handle, deg };
      [at, size, flapTo] = [a.at, null, mix(a.flap, b.flap, blend.t)];
    }
    // Pulled apart, those in the glass rise with the wheel, the others stay in the dish.
    const lag = (y: number): number => (y < PLATE ? -2.2 * phases.apart : 0);
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      const v = size ? Math.max(0.0001, size[i]) : 1;
      matrix.makeScale(v, v, v);
      if (blend) matrix.setPosition(mix(blend.a.at[k], blend.b.at[k], blend.t), mix(blend.a.at[k + 1], blend.b.at[k + 1], blend.t), mix(blend.a.at[k + 2], blend.b.at[k + 2], blend.t));
      else matrix.setPosition(at[k], at[k + 1] + lag(at[k + 1]), at[k + 2]);
      mesh.setMatrixAt(i, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;

    const spin = h.deg * RAD;
    for (const p of [grip, shaft, carrier, click]) kit.put(p, 0, AXLE, 0, spin);
    kit.put(wheel, 0, 0, 0);
    wheel.rotation.y = wheelTurn(h);
    kit.put(dog, hinge[0], hinge[1], 0, Math.asin(sink(h.deg, h.put >= 1 || h.coin === 'none' ? h.coin : 'none') / ARM));
    // The ratchet's finger rises over every tooth and drops behind it.
    const tooth = ((((h.deg / 360) * RATCHET.teeth - (0.42 / (2 * Math.PI)) * RATCHET.teeth) % 1) + 1) % 1;
    kit.put(pawl, PAWL[0], PAWL[1], 0, 0.237 * tooth);
    kit.put(flap, 0, HINGE[0], HINGE[1]);
    flap.rotation.x = 1.15 * flapTo;
    const lift = riding === null ? smooth(0, 1, open) : 0;
    kit.put(roof, OUTLET[0], ROOF.y + 5.4 * lift, OUTLET[1]);
    roof.scale.setScalar(Math.max(0.001, 1 - smooth(0.5, 1, lift)));

    // Coins: one in the hand or in its gap, one that falls, and those in the box.
    const seat = (r: number): P3 => {
      const q = SEAT - GAP + r + (r === COIN.good ? 0.03 : 0);
      return [-q * Math.sin(spin), AXLE + q * Math.cos(spin), DISC];
    };
    const place = (group: typeof euro, kind: Coin, r: number): void => {
      group.visible = h.coin === kind || (kind === 'good' && h.falling < 1);
      if (h.coin === kind) {
        const u = h.put <= 1 ? 1 - smooth(0, 1, h.put) : smooth(0, 1, h.put - 1);
        const [x, y, z] = seat(r);
        kit.put(group, x, y + 0.5 * u, z - 4.5 * u, spin);
        group.scale.setScalar(Math.max(0.001, h.put <= 1 ? smooth(0, 0.3, h.put) : 1 - smooth(1.6, 2, h.put)));
        group.rotation.x = 0;
      } else if (kind === 'good') {
        const t = h.falling;
        const [a, b] = [smooth(0, 0.25, t) ** 1.4, clamp((t - 0.25) / 0.45)];
        const c = clamp((t - 0.7) / 0.3) ** 2;
        const from = AXLE - SEAT;
        kit.put(group, mix(0, RAMP[1][0], b) + 0.3 * c, t < 0.25 ? mix(from, RAMP[0][1], a) : mix(mix(RAMP[0][1], RAMP[1][1], b), 1.2, c), mix(mix(DISC, RAMP[0][2], a), RAMP[1][2], b) + 1 * c);
        group.scale.setScalar(1 - 0.2 * b);
        group.rotation.x = (Math.PI / 2 + 0.35 * (1 - c)) * smooth(0.1, 0.45, t);
      }
    };
    place(euro, 'good', COIN.good);
    place(cent, 'small', COIN.small);
    const lying = Math.min(PILE, h.box - (h.falling < 1 ? 1 : 0));
    for (let i = 0; i < PILE; i++) {
      const [level, spot] = [Math.floor(i / 3), i % 3];
      matrix.makeRotationY(i * 1.7);
      if (i >= lying) matrix.makeScale(0, 0, 0);
      matrix.setPosition([1.85, 2.95, 2.1][spot] + 0.08 * Math.sin(i * 5), 1.06 + level * 0.215, [-1.6, -0.5, 0.25][spot] + 0.08 * Math.cos(i * 3));
      pile.setMatrixAt(i, matrix);
    }
    pile.instanceMatrix.needsUpdate = true;
    kit.setPhases(phases);
    // Pulled apart, the balls stay where they are, the coin disc has no coin.
    if (phases.apart > 0.02) for (const c of [euro, cent]) c.visible = c.visible && phases.apart < 0.5;
  };

  const pay = (coin: Coin): void => {
    if (now.coin !== 'none' || now.deg > 1) return;
    now = { ...now, coin, put: 0 };
    // Yesterday's ball is eaten, a new one falls into the glass. So it never gets empty.
    if (coin === 'good' && !bare) balls.eat();
  };

  const step = (dt: number): boolean => {
    if (studio) shoot(3);
    if (riding !== null) return false;
    let moved = false;
    const want = bare ? 1 : 0;
    if (open !== want) {
      open = want > open ? Math.min(1, open + dt / 0.8) : Math.max(0, open - dt / 0.8);
      balls.wake();
      moved = true;
    }
    // In the experiment the machine is turned as if somebody had paid.
    let holding = hand;
    if (owed > 0 && open === 1 && hand === null) {
      if (now.deg < 1 && balls.asleep && now.coin === 'none') now = { ...now, coin: 'good', put: 0 };
      if (now.coin === 'good' || now.deg > 90) holding = now.turns + now.deg / 360 + 0.7 * dt;
    }
    const before = now;
    now = turn(now, holding, dt);
    if (now.turns > before.turns && owed > 0) owed--;
    const turning = now.deg !== before.deg || now.turns !== before.turns;
    if (turning) balls.wake();
    const drops = balls.drops;
    const rolled = balls.step(dt, wheelTurn(now), open < 0.5);
    if (now.clicks > before.clicks) ring = { count: ring.count + 1, hz: 2300, power: 0.35 };
    if (balls.drops > drops) ring = { count: ring.count + 1, hz: 950, power: 0.9 };
    const aim = flapFor(balls);
    const swing = aim > flapAngle ? Math.min(aim, flapAngle + 9 * dt) : Math.max(aim, flapAngle - 3.5 * dt);
    moved ||= swing !== flapAngle || turning || rolled || now.falling !== before.falling || now.put !== before.put || now.coin !== before.coin;
    flapAngle = swing;
    if (moved) arrange();
    return moved;
  };

  arrange();

  return {
    root,
    home: { direction: [-4, 2.7, -8], target: [0, 9.4 * SCALE, -2 * SCALE], size: [23 * SCALE, 25.5 * SCALE], apartZoom: 0.42, apartShift: [-1.5 * SCALE, 3 * SCALE, 0] },
    footprint: [14 * SCALE, 14 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(next) {
      if (!next) hand = null;
    },
    input(control, value) {
      if (control === 'muenze' && value) pay('good');
      if (control === 'klein' && value) pay('small');
      if (control === 'griff') hand = Number.isNaN(value) ? null : value;
    },
    value: () => now.turns + now.deg / 360,
    step,
    setExperiment(next) {
      if (next === bare) return;
      bare = next;
      owed = next ? 3 : 0;
      if (!next) balls.eat();
    },
    sound: () => ({ tones: [], hiss: 0, knock: ring }),
    pathAt(s, out) {
      develop();
      const f = filmAt(clamp(s));
      const [a, b] = [film[Math.floor(f)], film[Math.min(film.length - 1, Math.floor(f) + 1)]];
      const t = f - Math.floor(f);
      const k = hero.ball * 3;
      return out.set(mix(a.at[k], b.at[k], t), mix(a.at[k + 1], b.at[k + 1], t), mix(a.at[k + 2], b.at[k + 2], t)).multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      if (s !== null) develop();
      riding = s;
      arrange();
    },
  };
}
