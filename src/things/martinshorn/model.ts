import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, Quaternion, SphereGeometry, TubeGeometry, Vector3, type ShaderMaterial } from 'three';
import { Hose, Track, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { Specks } from '../../engine/light';
import { mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { Echo, MOUTH, PUMP, TONES, WAVE, crankAt, hiss, lift, long, parked, pistonAt, play, step as advance, type Horn, type Which } from './motion';

/** One unit is ten centimetres. */
const DM = 10;
/** The discs stand in this plane, the trumpets point to the right (-x). */
const DISC = 2.1;
const ROUND = 0.5; // radius of a disc
const AXES = [3.9, 2.2] as const; // heights of the long and the short trumpet
const TWIN = 1.25; // the second pair stands behind the first
const PORT = 1.9; // where the air comes into the chamber
const SWING = 0.13; // how far a disc bends, drawn much bigger than it is
const MOUTHS = TONES.map(({ hz }) => DISC - long(hz) * DM);
const PX = -1; // middle of the pump
const PY = 0.46;
const SEATS = [2.7, 1.9] as const; // the two valves
const DRUM: P3 = [-3.55, 1.45, 0];
const DRUM_R = 0.78;
const PARTS = ['trompete-lang', 'trompete-kurz'] as const;

/** Inner radius of a trumpet, t from the disc to the opening. */
const bore = (t: number): number => 0.12 + 0.15 * t + (MOUTH * DM - 0.27) * t ** 6;

/** Two pairs of horns, a pump and two valves. We look at them from the side. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  const brass = palette.shell('#D8A23C', 0.2, 0.85, { side: 2 });
  const housing = palette.shell('#77868A', 0.42, 0.35, { side: 2, clearcoat: 0.3 });
  const cast = palette.shell('#AEB8B8', 0.5, 0.4, { side: 2 });
  const inside = palette.solid('#8F9A9B', 0.6, 0.3);
  const filling = palette.solid('#A7B0B1', 0.55, 0.4, { side: 2 });
  const rubber = palette.shell('#3E474A', 0.75);
  const teal = palette.solid('#1F9C8E', 0.35, 0.1, { side: 2, clearcoat: 0.5 });
  const copper = palette.solid('#B87345', 0.38, 0.7, { side: 2 });
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const wood = palette.solid('#B98B58', 0.7);
  const drumRed = palette.solid('#3F6F78', 0.5, 0, { clearcoat: 0.4 });
  const skin = palette.solid('#F1EBDC', 0.75, 0, { side: 2 });
  const grain = palette.solid('#FBF6E6', 0.5);
  const board = palette.solid('#59666A', 0.7);
  const AIR: [string, string] = ['#A9CFC8', '#5DA398'];

  // --- horns ---------------------------------------------------------------------------------------------------------------
  const throat = bore(0);
  const horns = ([0, 1] as const).map((i) => {
    const y = AXES[i];
    const mouth = MOUTHS[i];
    const part = PARTS[i];
    const up = i === 0 ? 0.45 : -0.05;
    const steps = Array.from({ length: 25 }, (_, k) => k / 24);
    const at = (t: number): number => mix(DISC, mouth, t);
    const wall: P2[] = [
      ...steps.map((t): P2 => [at(t), bore(t)]),
      [mouth - 0.03, bore(1) + 0.03],
      [mouth - 0.01, bore(1) + 0.075],
      [mouth + 0.04, bore(1) + 0.07],
      ...steps.slice(1, 22).reverse().map((t): P2 => [at(t), bore(t) + 0.05]),
      [DISC, throat + 0.035],
    ];
    // The housing: a ring of air around the end of the trumpet.
    const shellOf: P2[] = [
      [DISC, ROUND], [DISC, ROUND + 0.1], [DISC - 0.03, ROUND + 0.1], [DISC - 0.03, ROUND + 0.06], [1.72, ROUND + 0.02], [1.66, ROUND - 0.04], [1.66, bore(0.13) + 0.05], [1.72, bore(0.13) + 0.05], [1.72, ROUND - 0.06], [DISC - 0.03, ROUND - 0.06],
    ];
    const coverOf: P2[] = [[DISC + 0.03, ROUND - 0.06], [DISC + 0.03, ROUND + 0.1], [DISC + 0.09, ROUND + 0.1], [DISC + 0.12, ROUND + 0.02], [DISC + 0.36, ROUND - 0.08], [DISC + 0.4, ROUND - 0.16], [DISC + 0.4, 0.13], [DISC + 0.35, 0.13], [DISC + 0.33, ROUND - 0.18], [DISC + 0.12, ROUND - 0.06]];
    const twin = [0, TWIN].map((z) => {
      const back = z > 0;
      const deep = back ? 0.5 : 0;
      const trumpet = kit.piece(part, [-0.55, up, deep]);
      const trumpetNear = back ? null : kit.piece(part, [-0.55, up, deep]);
      const pot = kit.piece('dose', [0, up, deep]);
      const potNear = back ? null : kit.piece('dose', [0, up, deep]);
      const cover = kit.piece('deckel', [0.95, up, deep]);
      const coverNear = back ? null : kit.piece('deckel', [0.95, up, deep]);
      const face = back ? null : cut;
      kit.halves(wall, brass, trumpet, trumpetNear ?? trumpet, face, 36);
      kit.halves(shellOf, housing, pot, potNear ?? pot, face, 36);
      kit.halves(coverOf, housing, cover, coverNear ?? cover, face, 36);
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        const into = Math.sin(a) < 0 && coverNear ? coverNear : cover;
        kit.bar('x', 0.032, 0.05, steelDark, into, [DISC + 0.1, Math.cos(a) * (ROUND + 0.055), Math.sin(a) * (ROUND + 0.055)], 6);
      }
      if (trumpetNear) kit.lid(trumpetNear, [0, 0, -0.9]);
      if (potNear) kit.lid(potNear, [0, 0, -0.9]);
      if (coverNear) kit.lid(coverNear, [0, 0, -0.9]);
      const disc = kit.piece('scheibe', [0.5, up, deep]);
      const discs = [new Disc(ROUND + 0.09, 0, back ? Math.PI * 2 : Math.PI)];
      kit.add(discs[0].geometry, teal, disc).userData.moves = true;
      let discNear: Group | null = null;
      if (!back) {
        discNear = kit.piece('scheibe', [0.5, up, deep]);
        discs.push(new Disc(ROUND + 0.09, Math.PI, Math.PI));
        kit.add(discs[1].geometry, teal, discNear).userData.moves = true;
        kit.lid(discNear, [0, 0, -0.9]);
      }
      // The clamp of the experiment: a grip on a rod through the hole in the cover.
      const grip = kit.piece('klemme', [1.6, up, deep]);
      kit.bar('x', 0.045, 0.72, steel, grip, [0.36, 0, 0], 16);
      for (const x of [-0.055, 0.055]) kit.bar('x', 0.085, 0.05, yellow, grip, [x, 0, 0], 24);
      kit.bar('x', 0.17, 0.12, yellow, grip, [0.72, 0, 0], 8);
      return { z, groups: [trumpet, trumpetNear, pot, potNear, cover, coverNear, disc, discNear].filter((g) => g !== null), discs, grip };
    });
    // Both horns of a pair share their air.
    const link = kit.piece('schlauch', [0, up, 0.25]);
    kit.bar('z', 0.1, TWIN - 2 * ROUND + 0.02, rubber, link, [PORT, y, TWIN / 2], 20);
    kit.bar('y', 0.12, 0.16, steelDark, kit.piece('dose', [0, up, 0]), [PORT, y - ROUND - 0.07, 0], 6);
    return { y, mouth, twin };
  });

  // --- stand ---------------------------------------------------------------------------------------------------------------
  const holder = kit.piece('halter', [0, 0, 1.3]);
  for (const x of [1.35, 0.35]) {
    kit.box([0.14, 4.25, 0.06], steelDark, holder, [x, 2.2, TWIN / 2], 0.02);
    kit.box([0.34, 0.06, 0.4], steelDark, holder, [x, 0.12, TWIN / 2], 0.02);
    for (const i of [0, 1] as const) {
      const t = (DISC - x) / (DISC - MOUTHS[i]);
      const r = bore(t) + 0.05;
      for (const z of [0, TWIN]) kit.turned('x', [[-0.05, r], [-0.05, r + 0.035], [0.05, r + 0.035], [0.05, r]], steelDark, holder, [x, AXES[i], z], 32);
      kit.box([0.1, 0.1, TWIN - 2 * r - 0.04], steelDark, holder, [x, AXES[i], TWIN / 2], 0.01);
    }
  }

  // --- pump ----------------------------------------------------------------------------------------------------------------
  const R = PUMP.bore * DM;
  const TOP = PY + pistonAt(0) * DM + 0.13; // lower side of the head
  const FOOT = PY + 0.3;
  const down = -0.3;
  const barrel = kit.piece('zylinder', [-0.55, down + 0.35, 0]);
  const barrelNear = kit.piece('zylinder', [-0.55, down + 0.35, 0]);
  const fins: P2[] = [];
  for (let k = 0; k < 4; k++) {
    const y = FOOT + 0.08 + k * 0.085;
    fins.push([y, R + 0.06], [y, R + 0.14], [y + 0.035, R + 0.14], [y + 0.035, R + 0.06]);
  }
  kit.halves([[FOOT, R], [FOOT, R + 0.06], ...fins, [TOP, R + 0.06], [TOP, R]], cast, barrel, barrelNear, cut, 32, 'y');
  kit.lid(barrelNear, [0, 0, -0.7]);
  const head = kit.piece('klappen', [-0.55, down + 0.95, 0]);
  const headNear = kit.piece('klappen', [-0.55, down + 0.95, 0]);
  const [h0, h1, h2, h3] = [TOP, TOP + 0.11, TOP + 0.25, TOP + 0.33];
  const headWalls: Corner[][] = [
    [[-0.38, h2], [-0.38, h3], [0.38, h3], [0.38, h2], [0.06, h2], [0.06, h0], [-0.06, h0], [-0.06, h2]],
    [[-0.38, h0], [-0.38, h1], [-0.18, h1], [-0.18, h0]],
    [[0.18, h0], [0.18, h1], [0.38, h1], [0.38, h0]],
  ];
  for (const corners of headWalls) {
    kit.plate(shape(corners), 0.3, cast, head, 0.15, 0);
    kit.face(shape(corners), cut, head, -0.002);
    kit.face(shape(inset(corners, 0.028)), filling, head, -0.005);
  }
  kit.box([0.76, h3 - h0, 0.04], inside, head, [0, (h0 + h3) / 2, 0.3], 0);
  kit.box([0.76, h3 - h0, 0.3], cast, headNear, [0, (h0 + h3) / 2, -0.152], 0.02);
  for (const x of [-0.3, 0, 0.3]) for (const z of [-0.24, 0.22]) kit.bar('y', 0.035, 0.04, steelDark, z < 0 ? headNear : head, [x, h3 + 0.02, z], 6);
  kit.lid(headNear, [0, 0, -0.7]);
  // Air comes in on the right through a sieve.
  kit.turned('x', [[-0.38, 0.05], [-0.38, 0.13], [-0.5, 0.13], [-0.52, 0.1], [-0.52, 0]], black, head, [0, (h1 + h2) / 2, 0], 24);
  const flapIn = kit.piece('klappen', [-0.55, down + 0.65, 0]);
  kit.box([0.15, 0.014, 0.3], teal, flapIn, [-0.07, 0, 0], 0.003);
  const flapOut = kit.piece('klappen', [-0.55, down + 1.35, 0]);
  kit.box([0.15, 0.014, 0.3], teal, flapOut, [0.07, 0, 0], 0.003);

  const crankcase = kit.piece('motor', [-0.55, down, 0.35]);
  const caseNear = kit.piece('motor', [-0.55, down, 0.35]);
  const ringOf: P2[] = [[0, 0.32], [0, 0.38], [0.24, 0.38], [0.24, 0]];
  kit.turned('z', [...ringOf, [0.2, 0], [0.2, 0.32], [0, 0.32]], cast, crankcase, [0, 0, 0], 40);
  kit.turned('z', [[0, 0.32], [0, 0.38], [-0.2, 0.38], [-0.23, 0.34], [-0.23, 0], [-0.19, 0], [-0.19, 0.32], [0, 0.32]], cast, caseNear, [0, 0, 0], 40);
  kit.lid(caseNear, [0, 0, -0.8]);
  kit.turned('z', [[-0.001, 0.32], [-0.001, 0.38]], cut, crankcase, [0, 0, 0], 40);
  kit.turned('z', [[0.24, 0], [0.24, 0.3], [0.3, 0.36], [1.05, 0.36], [1.12, 0.3], [1.12, 0]], steelDark, crankcase, [0, 0, 0], 40);
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2;
    kit.box([0.05, 0.03, 0.62], steelDark, crankcase, [Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.68], 0.004, [0, 0, a]);
  }
  for (const z of [0.42, 0.95]) kit.box([0.5, 0.12, 0.12], steelDark, crankcase, [0, -0.33, z], 0.02);
  const web = kit.piece('kurbel', [-0.55, down, -0.25]);
  kit.bar('z', 0.235, 0.05, steel, web, [0, 0, 0.1], 40);
  kit.bar('z', 0.05, 0.14, chrome, web, [0, PUMP.crank * DM, 0.03], 20);
  kit.bar('z', 0.07, 0.2, steelDark, web, [0, 0, 0.17], 20);
  const rod = kit.piece('kurbel', [-0.55, down + 0.1, -0.4]);
  const L = PUMP.rod * DM;
  kit.plate(shape([[-0.045, 0.05], [-0.035, L - 0.04], [0.035, L - 0.04], [0.045, 0.05]]), 0.05, yellow, rod, 0, 0.006);
  kit.bar('z', 0.085, 0.056, yellow, rod, [0, 0, 0], 24);
  kit.bar('z', 0.065, 0.056, yellow, rod, [0, L, 0], 24);
  kit.bar('z', 0.03, 0.09, steel, rod, [0, L, 0], 16);
  const piston = kit.piece('kolben', [-0.55, down + 0.2, 0]);
  const pistonNear = kit.piece('kolben', [-0.55, down + 0.2, 0]);
  const r = R - 0.006;
  kit.halves([[-0.09, r - 0.05], [-0.09, r], [0.025, r], [0.025, r - 0.02], [0.05, r - 0.02], [0.05, r], [0.11, r], [0.11, 0], [0.065, 0], [0.065, r - 0.05]], steel, piston, pistonNear, cut, 32, 'y');
  kit.lid(pistonNear, [0, 0, -0.7]);

  // --- valves --------------------------------------------------------------------------------------------------------------
  const block = kit.piece('ventil', [0.55, -0.1, 0]);
  const blockNear = kit.piece('ventil', [0.55, -0.1, 0]);
  const [b0, b1, b2, b3, b4] = [0.85, 0.92, 1.07, 1.17, 1.36];
  const [x0, x1] = [1.5, 3.1];
  const [vh, vl] = [SEATS[1], SEATS[0]];
  const [slim, room] = [0.075, 0.12];
  const walls: Corner[][] = [
    [[x0, b0], [x1, b0], [x1, b4], [vl + room, b4], [vl + room, b3], [vl + slim, b3], [vl + slim, b2], [2.88, b2], [2.88, b1], [x0, b1]],
    [[x0, b2], [vh - slim, b2], [vh - slim, b3], [vh - room, b3], [vh - room, b4], [x0, b4]],
    [[vh + slim, b2], [vl - slim, b2], [vl - slim, b3], [vl - room, b3], [vl - room, b4], [vh + room, b4], [vh + room, b3], [vh + slim, b3]],
  ];
  for (const corners of walls) {
    kit.plate(shape(corners), 0.26, cast, block, 0.13, 0);
    kit.face(shape(corners), cut, block, -0.002);
    kit.face(shape(inset(corners, 0.028)), filling, block, -0.005);
  }
  kit.box([x1 - x0, b4 - b0, 0.05], inside, block, [(x0 + x1) / 2, (b0 + b4) / 2, 0.27], 0);
  kit.box([x1 - x0, b4 - b0, 0.28], cast, blockNear, [(x0 + x1) / 2, (b0 + b4) / 2, -0.142], 0.02);
  kit.lid(blockNear, [0, 0, -0.7]);
  const coils = kit.piece('spule', [0.55, -0.35, 0]);
  const coilsNear = kit.piece('spule', [0.55, -0.35, 0]);
  const plungers = SEATS.map((x) => {
    kit.halves([[0.36, 0.1], [0.36, 0.25], [0.4, 0.25], [0.4, 0.14], [0.8, 0.14], [0.8, 0.25], [b0, 0.25], [b0, 0.1]], steelDark, shifted(coils, x), shifted(coilsNear, x), cut, 30, 'y');
    const winding: P2[] = [[0.41, 0.145]];
    for (let k = 0; k <= 9; k++) winding.push([0.41 + k * 0.042, 0.235], [0.43 + k * 0.042, 0.215]);
    winding.push([0.79, 0.145]);
    kit.halves(winding, copper, shifted(coils, x), shifted(coilsNear, x), copper, 30, 'y');
    const group = kit.piece('ventil', [0.55, -0.55, -0.3]);
    kit.bar('y', 0.085, 0.36, steel, group, [0, 0.55, 0], 24);
    kit.bar('y', 0.03, 0.34, steel, group, [0, 0.88, 0], 16);
    kit.turned('y', [[1.03, 0], [1.03, 0.1], [1.045, 0.11], [1.06, 0.11], [1.07, 0.1], [1.07, 0]], teal, group, [0, 0, 0], 28);
    const spring = kit.piece('ventil', [0.55, -0.55, -0.3]);
    const coil = Array.from({ length: 73 }, (_, k) => new Vector3(Math.cos(k * 0.5) * 0.075, k / 72, Math.sin(k * 0.5) * 0.075));
    kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 110, 0.012, 6), yellow, spring).userData.moves = true;
    return { x, group, spring };
  });
  kit.lid(coilsNear, [0, 0, -0.7]);
  for (const x of [1.62, 2.98]) kit.box([0.1, 0.76, 0.3], steelDark, block, [x, 0.47, 0.05], 0.02);

  // --- hoses ----------------------------------------------------------------------------------------------------------------
  const outlet: P3 = [PX + 0.38, (h1 + h2) / 2, 0];
  const feed = new Hose(kit, 'schlauch', 0.1, rubber, AIR, kit.piece(null, [0, -0.2, 0]), 48, 0.7);
  feed.lay([outlet, [outlet[0] + 0.3, outlet[1] - 0.01, 0], [0.5, 1.03, 0], [1.2, (b1 + b2) / 2, 0], [x0, (b1 + b2) / 2, 0]]);
  const rise = SEATS.map((_, i) => new Hose(kit, 'schlauch', 0.1, rubber, AIR, kit.piece(null, [i ? 0 : 1.2, i ? 0.12 : 0, 0]), i ? 14 : 56, 0.7));
  const above = AXES[0] - ROUND - 0.1;
  rise[0].lay([[vl, b4, 0], [2.74, 1.7, 0], [2.86, 2.3, 0], [2.78, 2.78, 0], [2.4, 2.98, 0], [2.02, 3.02, 0], [PORT, 3.14, 0], [PORT, above, 0]]);
  rise[1].lay([[vh, b4, 0], [PORT, 1.46, 0], [PORT, AXES[1] - ROUND - 0.1, 0]]);

  // --- drum with rice -------------------------------------------------------------------------------------------------------
  const drum = kit.piece('trommel', [-0.35, -0.1, 0]);
  const [dx, dy] = DRUM;
  kit.turned('y', [[dy - 0.5, DRUM_R - 0.05], [dy - 0.5, DRUM_R], [dy - 0.02, DRUM_R], [dy - 0.02, DRUM_R - 0.05]], drumRed, drum, [dx, 0, 0], 48);
  for (const y of [dy - 0.03, dy - 0.47]) kit.turned('y', [[y - 0.045, DRUM_R], [y - 0.045, DRUM_R + 0.045], [y + 0.045, DRUM_R + 0.045], [y + 0.045, DRUM_R - 0.02], [y - 0.045, DRUM_R - 0.02]], wood, drum, [dx, 0, 0], 48);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    kit.bar('y', 0.02, 0.44, chrome, drum, [dx + Math.cos(a) * (DRUM_R + 0.05), dy - 0.25, Math.sin(a) * (DRUM_R + 0.05)], 10);
    kit.bar('y', 0.04, 0.05, steelDark, drum, [dx + Math.cos(a) * (DRUM_R + 0.05), dy + 0.02, Math.sin(a) * (DRUM_R + 0.05)], 6);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    kit.rod([dx + Math.cos(a) * (DRUM_R - 0.1), dy - 0.5, Math.sin(a) * (DRUM_R - 0.1)], [dx + Math.cos(a) * (DRUM_R + 0.12), 0.1, Math.sin(a) * (DRUM_R + 0.12)], 0.045, steelDark, drum, 14);
  }
  const drumSkin = new Disc(DRUM_R - 0.015, 0, Math.PI * 2, 0.012);
  const skinPiece = kit.piece('fell', [-0.35, 0.35, 0]);
  const skinMesh = kit.add(drumSkin.geometry, skin, skinPiece, [0, 0, 0], [0, 0, Math.PI / 2]);
  skinMesh.userData.moves = true;
  const MANY = 46;
  const ricePiece = kit.piece('reis', [-0.35, 0.8, 0]);
  const rice = new InstancedMesh(new SphereGeometry(1, 8, 6).scale(0.055, 0.02, 0.02), grain, MANY);
  rice.castShadow = true;
  rice.frustumCulled = false;
  ricePiece.add(rice);
  const chance = lots(7);
  const grains = Array.from({ length: MANY }, (_, k) => {
    const [d, a] = [Math.sqrt((k + 0.5) / MANY) * (DRUM_R - 0.16), k * 2.39996];
    return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: 0, v: 0, dx: 0, dz: 0, turn: chance() * 6.28, tilt: 0, spin: 0 };
  });

  const base = kit.piece(null, [0, -0.45, 0]);
  kit.box([8.1, 0.1, 3], board, base, [-0.6, 0.05, 0.45], 0.03);

  // --- the air you can see --------------------------------------------------------------------------------------------------
  // Dots in front of the trumpets, and a few inside them. They stay where they are and only sway.
  interface Dot { x: number; y: number; z: number; clear: number; to: { delay: number; dir: P2; much: number }[] }
  const dots: Dot[] = [];
  const spread = lots(3);
  const lengths = MOUTHS.map((x) => DISC - x);
  for (let gx = 0; gx < 34; gx++)
    for (let gy = 0; gy < 34; gy++) {
      const x = -0.45 - gx * 0.135 + (spread() - 0.5) * 0.09;
      const y = 0.25 + gy * 0.145 + (spread() - 0.5) * 0.09;
      const z = (spread() - 0.5) * 0.5;
      const to = ([0, 1] as const).map((i) => {
        const [ox, oy] = [x - MOUTHS[i], y - AXES[i]];
        const far = Math.hypot(ox, oy);
        const angle = Math.atan2(Math.abs(oy), -ox);
        return { delay: (lengths[i] + far) / DM / WAVE, dir: [ox / far, oy / far] as P2, much: ox < 0 ? 0.16 * Math.exp(-far / 7) * (1 - smooth(0.7, 1.25, angle)) : 0, angle, far };
      });
      // The cloud of dots has no hard edge.
      const clear = Math.max(...to.map((s) => (s.much > 0 ? (1 - smooth(0.65, 1.05, s.angle)) * (1 - smooth(2.9, 4.3, s.far)) : 0)));
      const drumThere = Math.abs(x - dx) < DRUM_R + 0.12 && y < dy + 0.03;
      const behindHorn = x > MOUTHS[0] - 0.05 && Math.abs(y - AXES[0]) < 0.75;
      const pumpThere = x > PX - 0.75 && y < 2;
      if (clear > 0.04 && !drumThere && !behindHorn && !pumpThere) dots.push({ x, y, z, clear, to });
    }
  for (const i of [0, 1] as const)
    for (let k = 0; k < 70; k++) {
      const t = ((k + 0.5) / 70) ** 0.75;
      const x = mix(DISC, MOUTHS[i], t);
      const y = AXES[i] + (spread() * 2 - 1) * (bore(t) - 0.03);
      dots.push({ x, y, z: 0.02 + spread() * 0.05, clear: 1, to: ([0, 1] as const).map((j) => ({ delay: (DISC - x) / DM / WAVE, dir: [-1, 0] as P2, much: i === j ? 0.13 : 0 })) });
    }
  const field = new Specks(dots.length, '#3C6A74', '#3C6A74', 0.35);
  root.add(field.points);
  const fieldColour = (field.points.material as ShaderMaterial).uniforms;
  const [dayDot, nightDot] = [new Color('#3C6A74'), new Color('#CFEFEA')];

  // Air that really travels: from the pump through a valve into the chamber.
  const STREAM = 46;
  const stream = new Specks(STREAM * 2, '#F4FFFD', '#F4FFFD', 0.25);
  root.add(stream.points);
  const Z = -0.03;
  const inBlock = (i: Which): Track => {
    const x = SEATS[i];
    const chamberY = AXES[i] - ROUND;
    return new Track()
      .run(0.08, line([PX + 0.12, TOP - 0.02, Z], [PX + 0.12, (h1 + h2) / 2, Z]))
      .run(0.13, line([PX + 0.12, (h1 + h2) / 2, Z], [outlet[0], outlet[1], Z]))
      .run(0.4, (t, v) => feed.point(t, v))
      .run(0.5, line([x0, (b1 + b2) / 2, Z], [x + 0.13, (b1 + b2) / 2, Z]))
      .run(0.55, line([x + 0.13, (b1 + b2) / 2, Z], [x, b2 + 0.03, Z]))
      .run(0.59, line([x, b2 + 0.03, Z], [x, b4, Z]))
      .run(0.86, (t, v) => rise[i].point(t, v))
      .run(0.91, line([PORT, chamberY, Z], [PORT + 0.05, AXES[i] - 0.3, Z]))
      .run(0.97, line([PORT + 0.05, AXES[i] - 0.3, Z], [DISC + 0.015, AXES[i] - throat - 0.03, Z]))
      .run(1, line([DISC + 0.015, AXES[i] - throat - 0.03, Z], [DISC - 0.02, AXES[i] - 0.04, Z]));
  };
  const ways = [inBlock(0), inBlock(1)];

  kit.bake();

  // --- state ----------------------------------------------------------------------------------------------------------------
  let horn: Horn = parked();
  let held = false;
  let riding = false;
  let running = false;
  let shown = 0; // how clearly the air is drawn
  let travelled = 0;
  let shake = 0; // how strongly the skin trembles
  let skinAt = 0;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  const echo = [new Echo(), new Echo()];
  const drumDelay = ([0, 1] as const).map((i) => (lengths[i] + Math.hypot(dx - MOUTHS[i], dy - AXES[i])) / DM / WAVE);
  const at = new Vector3();
  const turned = new Quaternion();
  const m = new Matrix4();

  const arrange = (): void => {
    for (const i of [0, 1] as const) {
      const open = lift(horn, i);
      for (const { z, groups, discs, grip } of horns[i].twin) {
        for (const group of groups) kit.put(group, 0, AXES[i], z);
        for (const disc of discs) disc.bend(open * SWING, DISC);
        kit.put(grip, DISC + 0.4 * SWING + 1.2 * (1 - horn.clamp), AXES[i], z);
      }
    }
    const [cx, cy] = crankAt(horn.angle).map((v) => v * DM);
    const pin = PY + pistonAt(horn.angle) * DM;
    for (const group of [barrel, barrelNear, head, headNear]) kit.put(group, PX, 0);
    for (const group of [crankcase, caseNear]) kit.put(group, PX, PY);
    kit.put(web, PX, PY, 0, -horn.angle);
    kit.put(rod, PX + cx, PY + cy, 0, Math.atan2(cx, pin - PY - cy));
    kit.put(piston, PX, pin);
    kit.put(pistonNear, PX, pin);
    // The flaps follow the air: in while the piston goes down, out while it goes up.
    const pace = -Math.sin(horn.angle) * horn.motor;
    kit.put(flapIn, PX - 0.06, TOP - 0.01, 0, 0.42 * smooth(0, 0.5, -pace));
    kit.put(flapOut, PX + 0.06, h1 + 0.01 - 0.11, 0, 0.42 * smooth(0, 0.5, pace));
    plungers.forEach(({ x, group, spring }, i) => {
      const y = -0.05 * horn.valve[i];
      kit.put(group, x, y);
      kit.put(spring, x, 0.1);
      spring.scale.y = 0.27 + y;
    });
    drumSkin.bend(skinAt * 0.05, 0);
    kit.put(skinPiece, dx, dy + 0.02);
    kit.put(ricePiece, dx, dy + 0.04);
    grains.forEach((g, k) => {
      turned.setFromAxisAngle(at.set(Math.cos(g.turn), 0, Math.sin(g.turn)), g.tilt);
      const flat = new Quaternion().setFromAxisAngle(at.set(0, 1, 0), g.turn);
      m.compose(at.set(g.x, g.y, g.z), turned.multiply(flat), ONE);
      rice.setMatrixAt(k, m);
    });
    rice.instanceMatrix.needsUpdate = true;

    const show = shown * (1 - Math.min(1, phases.apart * 4));
    field.points.visible = show > 0.01;
    if (field.points.visible) {
      (fieldColour.uColor.value as Color).copy(dayDot).lerp(nightDot, phases.glass);
      (fieldColour.uShade.value as Color).copy(fieldColour.uColor.value as Color);
      dots.forEach((dot, k) => {
        let [x, y] = [dot.x, dot.y];
        let tight = 0;
        dot.to.forEach(({ delay, dir, much }, i) => {
          if (!much || echo[i].quiet > 3) return;
          const u = echo[i].ago(delay) * much;
          x += dir[0] * u;
          y += dir[1] * u;
          // Where the dots are pushed together the air is denser, and they are drawn stronger.
          tight += (u - echo[i].ago(delay + 0.02) * much) / (0.02 * WAVE * DM);
        });
        field.put(k, x, y, dot.z, 0.062 * (1 + 0.55 * Math.max(-0.7, tight)), Math.min(1, 0.5 + 0.7 * Math.max(-0.5, tight)) * dot.clear * show);
      });
      field.done();
    }
    stream.points.visible = show > 0.01 && phases.cut > 0.5;
    if (stream.points.visible) {
      for (const i of [0, 1] as const)
        for (let k = 0; k < STREAM; k++) {
          const s = (((k + 0.5) / STREAM + travelled) % 1 + 1) % 1;
          ways[i].at(s, at);
          // Behind the valve the air only shows when that valve is open. In front of it both ways are one.
          const there = s < 0.5 ? (i === 0 ? Math.max(...horn.air) : 0) : horn.air[i];
          const wobble = Math.sin(k * 2.4) * 0.03;
          stream.put(i * STREAM + k, at.x + (s < 0.5 ? 0 : wobble), at.y + (s < 0.5 ? wobble : 0), at.z, 0.055, 0.95 * there * show);
        }
      stream.done();
    }
    kit.setPhases(phases);
    for (const { twin } of horns) for (const { grip } of twin) grip.visible = horn.clamp > 0.02;
  };

  const step = (dt: number): boolean => {
    const before = horn;
    const beforeShown = shown;
    horn = advance(horn, dt, held, riding ? 0 : null);
    for (const i of [0, 1] as const) echo[i].add(-horn.swing[i] * Math.cos(horn.phase[i]), dt);
    const want = running || riding ? 1 : 0;
    shown = Math.abs(want - shown) < 0.01 ? want : shown + (want - shown) * (1 - Math.exp(-dt / 0.3));
    // Air: the pump pushes, the hoses pass it on.
    const breath = Math.max(...horn.air) * dt;
    travelled += breath * 0.32;
    feed.flow(breath * 0.05);
    rise.forEach((hose, i) => {
      hose.flow(horn.air[i] * dt * 0.05);
      hose.press.value = horn.air[i];
    });
    feed.press.value = Math.max(...horn.air);
    // The drum hears the sound a little later.
    skinAt = echo[0].ago(drumDelay[0]) + echo[1].ago(drumDelay[1]);
    shake = Math.max(shake * Math.exp(-dt / 0.12), Math.abs(skinAt));
    if (Math.abs(skinAt) < 0.004) skinAt = 0;
    if (shake < 0.01) shake = 0;
    let hopping = false;
    for (const g of grains) {
      if (g.y <= 0 && g.v <= 0) {
        g.y = 0;
        g.v = g.dx = g.dz = g.spin = 0;
        g.tilt = 0;
        if (shake > 0.25 && chance() < 0.35) {
          // Thrown up by the skin; the fall is the real one, 9.81 metres a second faster every second.
          g.v = Math.sqrt(2 * GRAVITY * 0.42 * shake * (0.25 + 0.75 * chance()));
          const back = Math.hypot(g.x, g.z) > DRUM_R - 0.2 ? -1 : 0;
          g.dx = (chance() - 0.5) * 0.9 + back * g.x;
          g.dz = (chance() - 0.5) * 0.9 + back * g.z;
          g.spin = (chance() - 0.5) * 24;
        }
      }
      if (g.v || g.y > 0) {
        hopping = true;
        g.v -= GRAVITY * dt;
        g.y = Math.max(0, g.y + g.v * dt);
        g.x += g.dx * dt;
        g.z += g.dz * dt;
        g.tilt += g.spin * dt;
        g.turn += g.spin * 0.2 * dt;
      }
    }
    const moves =
      hopping ||
      shake > 0 ||
      shown !== beforeShown ||
      horn.notes.length > 0 ||
      horn.motor !== before.motor ||
      horn.motor > 0 ||
      horn.clamp !== before.clamp ||
      [0, 1].some((i) => horn.valve[i] !== before.valve[i] || horn.air[i] !== before.air[i] || horn.swing[i] > 0) ||
      echo.some((e) => e.quiet < 1.6);
    if (moves) arrange();
    return moves;
  };

  // --- ride: the air as far as the disc, then only the trembling ----------------------------------------------------------------
  const last: P3 = [dx + 0.05, dy + 0.12, -0.1];
  const track = new Track()
    .run(0.06, line([PX - 0.6, (h1 + h2) / 2, -0.05], [PX - 0.13, (h1 + h2) / 2, -0.05]))
    .run(0.1, line([PX - 0.13, (h1 + h2) / 2, -0.05], [PX - 0.1, TOP - 0.06, -0.05]))
    .run(0.14, line([PX - 0.1, TOP - 0.06, -0.05], [PX + 0.12, TOP - 0.02, -0.05]))
    .run(0.64, (t, v) => ways[0].at(t, v))
    .run(0.84, line([DISC - 0.02, AXES[0], -0.03], [MOUTHS[0], AXES[0], -0.03]))
    .run(1, line([MOUTHS[0], AXES[0], -0.03], last));

  // Everything starts lying still.
  horns.forEach(({ twin }) => twin.forEach(({ discs }) => discs.forEach((d) => d.bend(0, DISC))));
  arrange();

  return {
    root,
    home: { direction: [-1.6, 1.7, -8], target: [-0.65, 2.3, 0], size: [8.3, 4.8], apartZoom: 0.28, apartShift: [0.2, 0.25, 0] },
    footprint: [4.3, 1.8],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      running = on;
      if (!on) horn = { ...horn, notes: [] };
    },
    input(control, value) {
      if (value < 0.5) return;
      const notes: Record<string, Which[]> = { tief: [0], hoch: [1], signal: [0, 1, 0, 1] };
      if (notes[control]) horn = play(horn, notes[control]);
    },
    value: () => 0,
    step,
    sound() {
      const loud = riding ? 0 : 1;
      return { tones: ([0, 1] as const).flatMap((i) => [TONES[i].hz, TONES[i].twin].map((hz) => ({ hz, power: horn.swing[i] * loud }))), hiss: hiss(horn) * loud };
    },
    setExperiment(on) {
      held = on;
      horn = { ...horn, notes: [] };
    },
    pathAt: (s, v) => track.at(s, v).add(root.position),
    ride(s) {
      if (riding === (s !== null)) return;
      riding = s !== null;
      horn = { ...parked(), angle: horn.angle };
      if (riding) held = false;
    },
  };
}

const ONE = new Vector3(1, 1, 1);
const GRAVITY = 98.1; // ten centimetres a second, every second

/** Halves turned around x = 0 can be moved sideways in a group of their own, which still belongs to the piece. */
function shifted(parent: Group, x: number): Group {
  const group = new Group();
  group.position.x = x;
  parent.add(group);
  return group;
}

/** The same outline, a bit smaller on all sides. */
function inset(corners: Corner[], by: number): Corner[] {
  const n = corners.length;
  const area = corners.reduce((sum, [x, y], i) => sum + x * corners[(i + 1) % n][1] - y * corners[(i + 1) % n][0], 0);
  const side = Math.sign(area) * by;
  return corners.map(([x, y], i) => {
    const [a, b] = [corners[(i + n - 1) % n], corners[(i + 1) % n]];
    const [u, w] = [new Vector3(x - a[0], y - a[1], 0).normalize(), new Vector3(b[0] - x, b[1] - y, 0).normalize()];
    const k = side / (1 + u.dot(w));
    return [x - (u.y + w.y) * k, y + (u.x + w.x) * k];
  });
}

/** The same chance every time, so that pictures and tests agree. */
function lots(seed: number): () => number {
  let a = seed * 7919;
  return () => {
    a = (a * 16807 + 11) % 2147483647;
    return a / 2147483647;
  };
}

/** Thin round disc across the x axis, held at its edge. It bends like a plate: most in the middle, flat at the rim. */
class Disc {
  readonly geometry = new BufferGeometry();
  private readonly rings = 12;
  private readonly around: number;
  private readonly at: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly spots: { r: number; a: number; side: number }[] = [];

  constructor(
    private readonly r: number,
    start: number,
    length: number,
    private readonly thick = 0.045,
  ) {
    const half = length < 6;
    this.around = half ? 28 : 48;
    const index: number[] = [];
    for (const side of [-1, 1]) {
      const first = this.spots.length;
      for (let i = 0; i <= this.rings; i++) for (let j = 0; j <= this.around; j++) this.spots.push({ r: (i / this.rings) * r, a: start + (j / this.around) * length, side });
      const row = this.around + 1;
      for (let i = 0; i < this.rings; i++)
        for (let j = 0; j < this.around; j++) {
          const a = first + i * row + j;
          if (side > 0) index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
          else index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
        }
    }
    // The straight edge of a half disc.
    if (half) {
      for (const a of [start, start + length])
        for (let i = 0; i <= this.rings; i++) for (const side of [-1, 1]) this.spots.push({ r: (i / this.rings) * r, a, side: side * 2 });
      const begin = this.spots.length - 4 * (this.rings + 1);
      for (const s of [0, 1])
        for (let i = 0; i < this.rings; i++) {
          const a = begin + s * 2 * (this.rings + 1) + i * 2;
          index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
    }
    this.at = new BufferAttribute(new Float32Array(this.spots.length * 3), 3);
    this.normal = new BufferAttribute(new Float32Array(this.spots.length * 3), 3);
    this.geometry.setAttribute('position', this.at);
    this.geometry.setAttribute('normal', this.normal);
    this.geometry.setIndex(index);
  }

  /** `by` is how far the middle stands off the plane at `x`. */
  bend(by: number, x: number): void {
    this.spots.forEach(({ r, a, side }, k) => {
      const q = 1 - (r / this.r) ** 2;
      const slope = (-4 * by * q * r) / this.r ** 2;
      const [y, z] = [Math.cos(a), Math.sin(a)];
      this.at.setXYZ(k, x + by * q * q + Math.sign(side) * (this.thick / 2), y * r, z * r);
      if (Math.abs(side) > 1) this.normal.setXYZ(k, 0, 0, -1);
      else {
        const long = Math.hypot(1, slope);
        this.normal.setXYZ(k, side / long, (-side * slope * y) / long, (-side * slope * z) / long);
      }
    });
    this.at.needsUpdate = this.normal.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }
}
