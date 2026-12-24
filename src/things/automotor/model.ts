import { CatmullRomCurve3, Color, Path, Shape, TubeGeometry, Vector2, Vector3, type Group, type Mesh, type MeshPhysicalMaterial } from 'three';
import { Track, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BELT, BELT_LENGTH, BORE, CAM, CROWN, CYLINDERS, OFFSET, ROD, ROOF,  STROKE, THROW, TOP, belt, camOutline, camPeak, flame, lean, parked, phase, pin, piston, step as advance, valve, wheelRadius, type Engine } from './motion';

const SCALE = 0.086; // one centimetre in the hall
const RAD = Math.PI / 180;
const R = BORE / 2;
const PITCH = 8.8; // from cylinder to cylinder
/** Middle of each cylinder; number 1 is at the belt. */
const AT = [1.5, 0.5, -0.5, -1.5].map((k) => k * PITCH);
const END = 18.6; // half the length of the block
const DEEP = 7.4; // half its width
const DECK = TOP + 0.1;
const LINER = 7.7; // lower end of the cylinders
const SKIRT = -2.4; // lower edge of the block
const PAN = -11.2;
const HEAD = 28; // top of the cylinder head
const CAMS = BELT.axle; // height of the camshaft
const COVER = 36.4;
/** Valves beside the middle of the cylinder. */
const SIDE = { inlet: 1.78, outlet: -1.85 };
const VALVE = { inlet: 1.66, outlet: 1.45 };
const TAPPET = CAMS - CAM.base; // top of a tappet whose valve is closed
const BELT_AT = 21.2;
const WHEEL_AT = -20.6;
const FLOOR = -16.2;

/** Four-cylinder engine, centimetres. The crankshaft lies along x, belt on the left, flywheel on the right. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, chrome, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = -(FLOOR - 1.6) * SCALE;
  const iron = palette.shell('#6C7478', 0.62, 0.25, { side: 2 });
  const alloy = palette.shell('#BFC5C6', 0.45, 0.4, { side: 2 });
  const coverPaint = palette.shell('#2F6F5E', 0.4, 0.1, { side: 2, clearcoat: 0.4 });
  const panPaint = palette.shell('#33393B', 0.5, 0.2, { side: 2 });
  const ironCut = palette.solid('#8D9496', 0.8, 0.1, { side: 2 });
  const alloyCut = palette.solid('#CBD0D0', 0.7, 0.1, { side: 2 });
  const liner = palette.shell('#A9B0B2', 0.25, 0.7, { side: 2 });
  const water = palette.solid('#6FB3B0', 0.25, 0, { clearcoat: 0.6 });
  const oil = palette.solid('#B9822B', 0.15, 0, { transparent: true, opacity: 0.72, clearcoat: 1, depthWrite: false });
  const yellow = palette.solid('#F0B429', 0.4, 0, { clearcoat: 0.4 });
  const alu = palette.solid('#D8DCDC', 0.32, 0.55);
  const rodSteel = palette.solid('#8E969A', 0.4, 0.75);
  const rubber = palette.solid('#2A2F31', 0.8);
  const rust = palette.solid('#8A6A56', 0.75, 0.25);
  const plastic = palette.solid('#4A5458', 0.55);
  const white = palette.solid('#F4F3EE', 0.35);
  const plinth = palette.solid('#59646A', 0.7);
  const brass = palette.solid('#C9A24B', 0.35, 0.7);
  const throttleGlass = palette.early(palette.shell('#BFC5C6', 0.4, 0.4, { side: 2 }));

  /** Side view: u to the viewer, v up, w along the engine. In this frame a turn to the right is negative. */
  const side = kit.piece(null);
  side.rotation.y = Math.PI / 2;

  /** Outline in x and z, pushed up from y0 to y1. */
  const slab = (outlineShape: Shape, y0: number, y1: number, material: MeshPhysicalMaterial, parent: Group): Mesh => {
    const mesh = kit.plate(outlineShape, y1 - y0, material, parent, 0, 0);
    mesh.rotation.x = Math.PI / 2; // y of the outline becomes z
    mesh.position.y = (y0 + y1) / 2;
    return mesh;
  };
  /** Back part with half round notches at z = 0. */
  const notched = (holes: [number, number][]): Shape => {
    const s = new Shape();
    s.moveTo(-END, DEEP).lineTo(-END, 0);
    for (const [x, r] of [...holes].sort((a, b) => a[0] - b[0])) s.lineTo(x - r, 0).absarc(x, 0, r, Math.PI, 0, true);
    s.lineTo(END, 0).lineTo(END, DEEP).closePath();
    return s;
  };
  /** Cut face: red all around, the real filling inside. */
  const section = (corners: Corner[], fill: MeshPhysicalMaterial, parent: Group, rim = 0.28, ...holes: Corner[][]): void => {
    const xs = corners.map((c) => c[0]);
    const ys = corners.map((c) => c[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    kit.face(shape(corners, ...holes), cut, parent, -0.02);
    if (x1 - x0 > 3 * rim && y1 - y0 > 3 * rim && !holes.length) kit.face(shape([[x0 + rim, y0 + rim], [x1 - rim, y0 + rim], [x1 - rim, y1 - rim], [x0 + rim, y1 - rim]]), fill, parent, -0.04);
  };
  const box = (x0: number, x1: number, y0: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

  // --- block -------------------------------------------------------------------------------------
  const block = kit.piece('block', [0, -1, 9]);
  slab(notched(AT.map((x) => [x, R])), LINER, DECK, iron, block);
  for (const x of AT) kit.turned('y', [[LINER, R - 0.01], [DECK, R - 0.01]], liner, block, [x, 0, 0], 48, -Math.PI / 2, Math.PI);
  const walls: [number, number][] = [[-END, AT[3] - R], ...[3, 2, 1].map((i): [number, number] => [AT[i] + R, AT[i - 1] - R]), [AT[0] + R, END]];
  const jackets = kit.piece('wasser', [0, -1, 9]);
  for (const [a, b] of walls) {
    const m = (a + b) / 2;
    const wide = b - a > 1.7 ? 0.42 : 0.3;
    section(box(a, b, LINER, DECK), ironCut, block, 0.2, box(m - wide, m + wide, 11, DECK - 1));
    kit.box([wide * 2, DECK - 12, 0.1], water, jackets, [m, (11 + DECK - 1) / 2, 0.02], 0);
  }
  // Crank case with the five bearings.
  kit.box([2 * END, LINER - SKIRT + 0.02, 0.8], iron, block, [0, (LINER + SKIRT) / 2, DEEP - 0.4], 0);
  const bearings = [2, 1, 0, -1, -2].map((k) => k * PITCH);
  const JOURNAL = 2.5;
  const caps = kit.piece('kurbelwelle', [0, -9, 0]);
  for (const x of bearings) {
    const arch = new Shape();
    arch.moveTo(DEEP - 0.4, SKIRT).lineTo(DEEP - 0.4, LINER).lineTo(0, LINER).lineTo(0, JOURNAL).absarc(0, 0, JOURNAL, Math.PI / 2, 0, true).lineTo(4.4, 0).lineTo(4.4, SKIRT).closePath();
    const wall = kit.plate(arch, 2, iron, block, 0, 0);
    wall.rotation.y = -Math.PI / 2;
    wall.position.x = x;
    section(box(x - 1, x + 1, JOURNAL, LINER), ironCut, block, 0.22);
    // Bearing cap below.
    const cap = new Shape();
    cap.moveTo(0, -JOURNAL).absarc(0, 0, JOURNAL, -Math.PI / 2, 0, false).lineTo(4.2, 0).lineTo(4.2, -2.2).lineTo(3, -4).lineTo(0, -4).closePath();
    const below = kit.plate(cap, 1.9, rodSteel, caps, 0, 0);
    below.rotation.y = -Math.PI / 2;
    below.position.x = x;
    kit.face(shape(box(x - 0.95, x + 0.95, -4, -JOURNAL)), cut, caps, -0.02);
  }
  for (const sgn of [-1, 1]) kit.box([0.6, 2.4, DEEP], iron, block, [sgn * (END + 0.1), LINER + 1.2, DEEP / 2], 0);

  // Near half of the block: ribs, plugs, oil filter.
  const front = kit.piece('block', [-50, -1, -8]);
  kit.box([2 * END, DECK - SKIRT, 0.8], iron, front, [0, (DECK + SKIRT) / 2, -DEEP + 0.4], 0.1);
  for (const x of [-END + 0.3, END - 0.3]) {
    const wall = kit.plate(shape([[0, SKIRT], [-DEEP + 0.1, SKIRT], [-DEEP + 0.1, DECK], [0, DECK]], [[0, -JOURNAL], [-JOURNAL, -JOURNAL], [-JOURNAL, JOURNAL], [0, JOURNAL]]), 0.6, iron, front, 0, 0);
    wall.rotation.y = -Math.PI / 2;
    wall.position.x = x;
  }
  for (const x of [...bearings.slice(1, 4), -END + 1, END - 1]) kit.box([0.9, DECK - SKIRT - 1, 0.7], iron, front, [x, (DECK + SKIRT) / 2, -DEEP - 0.2], 0.2);
  for (const y of [SKIRT + 0.6, 7.4, DECK - 0.5]) kit.box([2 * END, 0.9, 0.7], iron, front, [0, y, -DEEP - 0.2], 0.2);
  for (const x of AT.slice(0, 3)) kit.turned('z', [[-DEEP - 0.35, 0], [-DEEP - 0.35, 1.1], [-DEEP - 0.6, 1.5], [-DEEP + 0.1, 1.7]], brass, front, [x, 14, 0], 32);
  kit.lid(front, [0, 0, -3]);
  const filter = kit.piece('oelfilter', [-50, -1, -13]);
  kit.turned('z', [[-DEEP - 9, 0], [-DEEP - 9, 2.6], [-DEEP - 8.4, 3.3], [-DEEP - 1.6, 3.3], [-DEEP - 1.2, 3.6], [-DEEP - 0.5, 3.6], [-DEEP - 0.5, 0]], yellow, filter, [AT[3] + 0.5, 3, 0], 40);
  for (let i = 0; i < 18; i++) kit.box([0.25, 0.5, 1.6], yellow, filter, [AT[3] + 0.5 + Math.cos((i / 18) * 6.283) * 3.25, 3 + Math.sin((i / 18) * 6.283) * 3.25, -DEEP - 7.8], 0.05, [0, 0, (i / 18) * 6.283]);
  kit.lid(filter, [0, 0, -3]);

  // --- oil pan --------------------------------------------------------------------------------------
  const pan = kit.piece('oelwanne', [0, -10, 5]);
  const panNear = kit.piece('oelwanne', [-50, -10, -8]);
  const PEND = END - 1.2;
  for (const [group, sgn] of [[pan, 1], [panNear, -1]] as const) {
    kit.box([2 * END, 0.5, 1.2], panPaint, group, [0, SKIRT - 0.25, sgn * (DEEP - 0.6)], 0.05);
    kit.box([2 * PEND, SKIRT - PAN, 0.4], panPaint, group, [0, (SKIRT + PAN) / 2 - 0.1, sgn * (DEEP - 1.2)], 0.05);
    kit.box([2 * PEND, 0.4, DEEP - 1], panPaint, group, [0, PAN - 0.1, (sgn * (DEEP - 1)) / 2], 0);
    for (const x of [-PEND, PEND]) kit.box([0.4, SKIRT - PAN, DEEP - 1], panPaint, group, [x, (SKIRT + PAN) / 2 - 0.1, (sgn * (DEEP - 1)) / 2], 0);
    for (let i = 0; i < 8; i++) kit.bar('y', 0.45, 0.5, steelDark, group, [-END + 1.4 + (i * (2 * END - 2.8)) / 7, SKIRT - 0.7, sgn * (DEEP - 0.55)], 6);
  }
  kit.face(shape([[-PEND - 0.2, SKIRT], [-PEND - 0.2, PAN - 0.3], [PEND + 0.2, PAN - 0.3], [PEND + 0.2, SKIRT], [PEND - 0.2, SKIRT], [PEND - 0.2, PAN + 0.1], [-PEND + 0.2, PAN + 0.1], [-PEND + 0.2, SKIRT]]), cut, pan, -0.02);
  kit.lid(panNear, [0, 0, -3]);
  const sump = kit.piece('oel', [0, -10, 5]);
  const pool = kit.box([2 * PEND - 0.4, 2.6, DEEP - 1.5], oil, sump, [0, PAN + 1.4, (DEEP - 1.4) / 2], 0);
  pool.userData.moves = true;
  pool.renderOrder = 2;

  // --- cylinder head -----------------------------------------------------------------------------------
  const head = kit.piece('zylinderkopf', [0, 7, 9]);
  slab(notched(AT.map((x) => [x, R])), DECK + 0.02, ROOF, alloy, head);
  const throats = AT.flatMap((x): [number, number][] => [[x + SIDE.inlet, VALVE.inlet - 0.16], [x + SIDE.outlet, VALVE.outlet - 0.16]]);
  slab(notched(throats), ROOF, ROOF + 0.8, alloy, head);
  const PORT = 25.2;
  const ports = throats.map(([x, r]): Corner[] => [[x - r, ROOF + 0.8], [x + r, ROOF + 0.8], [x + r, PORT, 0.7], [x - r, PORT, 0.7]]);
  const body = kit.plate(shape(box(-END, END, ROOF + 0.8, HEAD), ...ports), DEEP, alloy, head, DEEP / 2, 0);
  body.position.z = 0;
  // Cut faces between the ports, then the long beam above them.
  const sorted = throats.map(([x, r], i) => ({ x, r, i })).sort((a, b) => a.x - b.x);
  const edges = [-END, ...sorted.flatMap(({ x, r }) => [x - r, x + r]), END];
  for (let i = 0; i < edges.length; i += 2) kit.face(shape(box(edges[i], edges[i + 1], ROOF, PORT)), cut, head, -0.02);
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 1.4) kit.face(shape(box(edges[i] + 0.25, edges[i + 1] - 0.25, ROOF + 0.3, PORT)), alloyCut, head, -0.04);
  for (const [a, b] of walls) kit.face(shape(box(a, b, DECK + 0.02, ROOF)), cut, head, -0.02);
  kit.face(shape(box(-END, END, PORT, HEAD)), cut, head, -0.02);
  kit.face(shape(box(-END + 0.25, END - 0.25, PORT + 0.25, HEAD - 0.25)), alloyCut, head, -0.04);
  const gasket = kit.piece('zylinderkopf', [0, 5, 9]);
  slab(notched(AT.map((x) => [x, R])), DECK - 0.03, DECK + 0.05, brass, gasket);

  const headNear = kit.piece('zylinderkopf', [-50, 7, -8]);
  kit.box([2 * END, HEAD - DECK, 0.8], alloy, headNear, [0, (HEAD + DECK) / 2, -DEEP + 0.4], 0.1);
  for (const sgn of [-1, 1]) kit.box([0.6, HEAD - DECK, DEEP - 0.2], alloy, headNear, [sgn * (END - 0.3), (HEAD + DECK) / 2, -DEEP / 2], 0);
  kit.box([2 * END, 0.5, DEEP - 0.2], alloy, headNear, [0, HEAD - 0.3, -DEEP / 2], 0);
  for (const y of [DECK + 0.4, HEAD - 0.4]) kit.box([2 * END + 0.1, 0.8, 0.6], alloy, headNear, [0, y, -DEEP - 0.1], 0.15);
  for (const x of bearings) kit.box([1.4, HEAD - DECK, 0.6], alloy, headNear, [clamp(x, -END + 0.7, END - 0.7), (HEAD + DECK) / 2, -DEEP - 0.05], 0.15);
  kit.lid(headNear, [0, 0, -3]);

  // Cover over the camshaft.
  const CDEEP = 5.6;
  const arc = (sgn: number): Shape => {
    const s = new Shape();
    const [u, r] = [CDEEP, 2.4];
    s.moveTo(0, COVER).lineTo(sgn * (u - r), COVER).quadraticCurveTo(sgn * u, COVER, sgn * u, COVER - r).lineTo(sgn * u, HEAD).lineTo(sgn * (u - 0.4), HEAD).lineTo(sgn * (u - 0.4), COVER - r).quadraticCurveTo(sgn * (u - 0.4), COVER - 0.4, sgn * (u - r), COVER - 0.4).lineTo(0, COVER - 0.4).closePath();
    return s;
  };
  const cover = kit.piece('deckel', [0, 14, 9]);
  const coverNear = kit.piece('deckel', [-50, 14, -8]);
  for (const [group, sgn] of [[cover, 1], [coverNear, -1]] as const) {
    const skin = kit.plate(arc(sgn), 2 * END - 0.6, coverPaint, group, 0, 0);
    skin.rotation.y = -Math.PI / 2;
    for (const x of [-END + 0.5, END - 0.5]) kit.box([0.4, COVER - HEAD - 1, CDEEP - 0.8], coverPaint, group, [x, (COVER + HEAD) / 2 - 0.3, sgn * (CDEEP / 2 - 0.3)], 0);
    kit.box([2 * END - 0.2, 0.7, 1.1], coverPaint, group, [0, HEAD + 0.35, sgn * (CDEEP + 0.2)], 0.1);
    for (let i = 0; i < 7; i++) kit.box([0.45, 0.35, CDEEP - 2.6], coverPaint, group, [-END + 4 + i * 4.6, COVER + 0.1, sgn * (CDEEP / 2 - 0.6)], 0.1);
    for (let i = 0; i < 5; i++) kit.bar('y', 0.45, 0.6, steelDark, group, [-END + 1.6 + (i * (2 * END - 3.2)) / 4, HEAD + 0.95, sgn * (CDEEP + 0.3)], 6);
  }
  kit.face(shape([[-END + 0.3, HEAD], [-END + 0.3, COVER], [END - 0.3, COVER], [END - 0.3, HEAD], [END - 0.7, HEAD], [END - 0.7, COVER - 0.4], [-END + 0.7, COVER - 0.4], [-END + 0.7, HEAD]]), cut, cover, -0.02);
  kit.turned('y', [[COVER, 1.7], [COVER + 1.1, 1.7], [COVER + 1.4, 1.4], [COVER + 1.4, 0]], black, coverNear, [AT[2], 0, -2.6], 32);
  kit.box([2.4, 0.5, 0.6], black, coverNear, [AT[2], COVER + 1.6, -2.6], 0.1);
  kit.lid(coverNear, [0, 0, -3]);

  // --- crankshaft ------------------------------------------------------------------------------------------
  const crank = kit.piece('kurbelwelle', [0, -9, 0], side);
  for (const w of bearings) kit.bar('z', JOURNAL - 0.12, 2.3, steel, crank, [0, 0, w], 40);
  for (let i = 0; i < CYLINDERS; i++) {
    const [u, v] = pin(OFFSET[i]);
    kit.bar('z', 2.1, 3.2, steel, crank, [u, v, AT[i]], 36);
    for (const w of [-2.35, 2.35]) {
      const s = Math.sign(v);
      // Web with its counterweight.
      const web = new Shape();
      web.moveTo(2.5, s * THROW).absarc(0, s * THROW, 2.6, 0, Math.PI, s < 0);
      web.lineTo(-3, 0).lineTo(-5, -s * 1.6).absarc(0, 0, 6.2, Math.atan2(-s * 1.6 * 1.18, -5), Math.atan2(-s * 1.6 * 1.18, 5), s > 0).lineTo(3, 0).closePath();
      kit.plate(web, 1.5, steelDark, crank, AT[i] + w, 0.15);
    }
  }
  kit.bar('z', 1.5, 5.5, steel, crank, [0, 0, END + 2.2], 32);
  kit.bar('z', 2.2, 1.6, steel, crank, [0, 0, -END - 0.5], 32);

  // Flywheel with its gear ring.
  const flywheel = kit.piece('schwungrad', [0, 0, -7], side);
  const rim = new Shape();
  rim.absarc(0, 0, 12.4, 0, 2 * Math.PI, false);
  for (let i = 0; i < 6; i++) rim.holes.push(new Path().absarc(Math.cos((i / 6) * 6.283) * 7.2, Math.sin((i / 6) * 6.283) * 7.2, 1.5, 0, 2 * Math.PI, true) as Path);
  kit.plate(rim, 1.8, steel, flywheel, 0, 0.15);
  const TEETH = 120;
  const ring = new Shape();
  for (let i = 0; i < TEETH; i++)
    for (const [k, r] of [[0, 12.7], [0.25, 13.3], [0.5, 13.3], [0.75, 12.7]] as const) {
      const a = ((i + k) / TEETH) * 2 * Math.PI;
      if (i + k === 0) ring.moveTo(r, 0);
      else ring.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  ring.closePath();
  ring.holes.push(new Path().absarc(0, 0, 12.3, 0, 2 * Math.PI, true) as Path);
  kit.plate(ring, 1.1, rodSteel, flywheel, 0.1, 0);
  for (let i = 0; i < 6; i++) kit.bar('z', 0.45, 2.4, steelDark, flywheel, [Math.cos((i / 6) * 6.283 + 0.5) * 3, Math.sin((i / 6) * 6.283 + 0.5) * 3, -0.1], 6);
  kit.bar('z', 1, 0.3, yellow, flywheel, [0, 11, 0.95], 24);

  // Starter: its little gear slides into the ring.
  const START_AT: P2 = [-8.2, 12.2]; // behind the block
  const starter = kit.piece('anlasser', [-9, 3, 0], side);
  kit.turned('z', [[-16.5, 0], [-16.5, 1], [-16, 2.5], [-9.6, 2.5], [-9.3, 2.7], [-8.6, 2.7], [-8.3, 1.4], [-7.6, 1.2], [-7.6, 0]].map(([a, r]): P2 => [a, r]), plastic, starter, [START_AT[0], START_AT[1], 0], 32);
  kit.turned('z', [[-15, 0], [-15, 1.3], [-9, 1.3], [-9, 0]], steelDark, starter, [START_AT[0] - 1, START_AT[1] + 3.6, 0], 24);
  const pinion = kit.piece('anlasser', [-9, 3, 0], side);
  const little = new Shape();
  for (let i = 0; i < 12; i++)
    for (const [k, r] of [[0, 1], [0.25, 1.6], [0.5, 1.6], [0.75, 1]] as const) {
      const a = ((i + k) / 12) * 2 * Math.PI;
      if (i + k === 0) little.moveTo(r, 0);
      else little.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  little.closePath();
  kit.plate(little, 1.4, yellow, pinion, 0, 0);
  kit.bar('z', 0.6, 5, steel, pinion, [0, 0, 2], 16);

  // --- pistons and rods ---------------------------------------------------------------------------------------
  const pistons = AT.map((w) => {
    const group = kit.piece('kolben', [0, 2.5, 0], side);
    const r = R - 0.05;
    const profile: P2[] = [[0.9, 0], [0.9, r]];
    for (const y of [1.15, 1.75, 2.35]) profile.push([y, r], [y, r - 0.2], [y + 0.3, r - 0.2], [y + 0.3, r]);
    profile.push([CROWN - 0.1, r], [CROWN, r - 0.1], [CROWN, 0]);
    kit.turned('y', profile, alu, group, [0, 0, w], 56);
    for (const y of [1.3, 1.9, 2.5]) kit.turned('y', [[y - 0.12, r - 0.1], [y - 0.12, R - 0.02], [y + 0.12, R - 0.02], [y + 0.12, r - 0.1]], steelDark, group, [0, 0, w], 56);
    // The skirt is hollow. Its near half comes off, so that the pin shows.
    const skirt: P2[] = [[0.9, r - 0.6], [-2.4, r - 0.5], [-2.4, r - 0.05], [0.9, r]];
    const near = kit.piece('kolben', [0, 2.5, 0], side);
    kit.turned('y', skirt, alu, group, [0, 0, w], 32, Math.PI, Math.PI);
    kit.turned('y', skirt, alu, near, [0, 0, w], 32, 0, Math.PI);
    for (const sgn of [-1, 1]) {
      const edge = kit.face(shape(skirt.map(([y, x]): Corner => [sgn * x, y])), cut, group);
      edge.rotation.y = -Math.PI / 2;
      edge.position.set(0.02, 0, w);
      // Bosses that hold the pin.
      kit.bar('z', 1.7, 1.2, alu, group, [0, 0, w + sgn * 2.3], 28);
    }
    kit.lid(near, [3, 0, 0]);
    return { group, near };
  });
  const rods = AT.map((w) => {
    const group = kit.piece('pleuel', [0, -3.5, 0], side);
    const s = new Shape();
    s.absarc(0, 0, 3.1, Math.PI / 2 + 0.42, Math.PI / 2 - 0.42 + 2 * Math.PI, false);
    s.lineTo(0.85, ROD - 2).absarc(0, ROD, 1.75, -Math.PI / 2 + 0.5, 1.5 * Math.PI - 0.5, false).closePath();
    s.holes.push(new Path().absarc(0, 0, 2.15, 0, 2 * Math.PI, true) as Path, new Path().absarc(0, ROD, 1.1, 0, 2 * Math.PI, true) as Path);
    kit.plate(s, 2.4, rodSteel, group, w, 0.15);
    for (const u of [-2.75, 2.75]) {
      kit.box([1.1, 3.4, 2.1], rodSteel, group, [u, 0, w], 0.2);
      kit.bar('y', 0.5, 0.6, steelDark, group, [u, -1.95, w], 6);
    }
    kit.bar('z', 1.08, 5.8, steel, group, [0, ROD, w], 24);
    return { group };
  });

  // --- valves and camshaft ----------------------------------------------------------------------------------------
  const kinds = ['inlet', 'outlet'] as const;
  const SPRING = { low: HEAD - 1.4, high: TAPPET - 0.5 };
  const valves = AT.flatMap((x, i) =>
    kinds.map((kind) => {
      const w = x + SIDE[kind];
      const group = kit.piece(kind === 'inlet' ? 'einlassventil' : 'auslassventil', [0, 4, 0], side);
      const r = VALVE[kind];
      kit.turned('y', [[ROOF, 0], [ROOF, r - 0.05], [ROOF + 0.15, r], [ROOF + 0.4, r - 0.15], [ROOF + 0.75, r * 0.5], [ROOF + 1.5, 0.42], [ROOF + 2, 0.36], [SPRING.high, 0.36], [SPRING.high, 0]], kind === 'inlet' ? steel : brass, group, [0, 0, w], 40);
      kit.turned('y', [[SPRING.high - 0.3, 0], [SPRING.high - 0.3, 1.3], [SPRING.high, 1.3], [SPRING.high, 0]], steelDark, group, [0, 0, w], 28);
      // Tappet, a small steel bucket.
      kit.turned('y', [[TAPPET - 1.5, 1.42], [TAPPET - 1.5, 1.62], [TAPPET - 0.06, 1.62], [TAPPET, 1.55], [TAPPET, 0]], chrome, group, [0, 0, w], 40);
      const spring = kit.piece('ventilfeder', [0, 4, 0], side);
      const coil = Array.from({ length: 61 }, (_, k) => new Vector3(Math.cos(k * 0.5236) * 1.05, k / 60, Math.sin(k * 0.5236) * 1.05));
      const wire = kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 120, 0.17, 6), yellow, spring, [0, SPRING.low, w]);
      // The wire keeps its thickness: it is built one centimetre high and stretched, so make it flat first.
      const p = wire.geometry.getAttribute('position');
      const full = SPRING.high - 0.3 - SPRING.low;
      for (let k = 0; k < p.count; k++) {
        const middle = Math.floor(k / 7) / 120;
        p.setY(k, middle + (p.getY(k) - middle) / full);
      }
      wire.geometry.computeVertexNormals();
      wire.userData.moves = true;
      return { kind, cylinder: i, group, wire };
    }),
  );
  const camshaft = kit.piece('nockenwelle', [0, 9, 0], side);
  kit.bar('z', 1.15, 2 * END + 3.6, steel, camshaft, [0, 0, 1.2], 32);
  for (let i = 0; i < CYLINDERS; i++)
    for (const kind of kinds) {
      const lobe = new Shape(camOutline(kind).map(([x, y]) => {
        const a = camPeak(kind, i) * RAD;
        return new Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a));
      }));
      kit.plate(lobe, 1.7, kind === 'inlet' ? chrome : brass, camshaft, AT[i] + SIDE[kind], 0);
    }
  const stands = kit.piece('nockenwelle', [0, 9, 2]);
  for (const x of bearings.map((b) => clamp(b, -END + 1.4, END - 1.4))) {
    const s = new Shape();
    s.moveTo(-0.2, HEAD).lineTo(3, HEAD).lineTo(2.4, CAMS).absarc(0, CAMS, 2.1, 0, Math.PI, false).lineTo(-2.1, CAMS).absarc(0, CAMS, 1.2, Math.PI, 0, true).lineTo(1.2, CAMS - 0.2).lineTo(-0.2, CAMS - 1.3).closePath();
    const post = kit.plate(s, 1, alu, stands, 0, 0.05);
    post.rotation.y = -Math.PI / 2;
    post.position.x = x;
  }

  // --- belt drive ----------------------------------------------------------------------------------------------------
  const toothed = (teeth: number, holes: number): Shape => {
    const s = new Shape();
    const r = wheelRadius(teeth) - 0.12;
    for (let i = 0; i < teeth; i++)
      for (const [k, d] of [[0, 0.34], [0.12, 0], [0.62, 0], [0.74, 0.34]] as const) {
        const a = ((i + k) / teeth) * 2 * Math.PI;
        if (i + k === 0) s.moveTo(r - d, 0);
        else s.lineTo(Math.cos(a) * (r - d), Math.sin(a) * (r - d));
      }
    s.closePath();
    for (let i = 0; i < holes; i++) s.holes.push(new Path().absarc(Math.cos((i / holes) * 6.283) * r * 0.6, Math.sin((i / holes) * 6.283) * r * 0.6, r * 0.2, 0, 2 * Math.PI, true) as Path);
    return s;
  };
  const camWheel = kit.piece('zahnriemen', [0, 4, 6], side);
  kit.plate(toothed(BELT.big, 5), 2, alu, camWheel, 0, 0);
  kit.bar('z', 1.1, 2.8, steelDark, camWheel, [0, 0, 0.1], 6);
  kit.bar('z', 0.5, 0.2, yellow, camWheel, [0, wheelRadius(BELT.big) - 1, 1.05], 20);
  const crankWheel = kit.piece('zahnriemen', [0, -4, 6], side);
  kit.plate(toothed(BELT.small, 0), 2, alu, crankWheel, 0, 0);
  kit.bar('z', 0.4, 0.2, yellow, crankWheel, [0, wheelRadius(BELT.small) - 0.8, 1.05], 20);
  const strap = kit.piece('zahnriemen', [0, 0, 8], side);
  const band = new Shape();
  const hole = new Path();
  const N = 160;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * BELT_LENGTH;
    const [a, b] = [belt(s, 0.28).p, belt(s, 0).p];
    if (i) band.lineTo(...a);
    else band.moveTo(...a);
    if (i) hole.lineTo(...b);
    else hole.moveTo(...b);
  }
  band.holes.push(hole);
  kit.plate(band, 1.8, rubber, strap, 0, 0);
  const marks = Array.from({ length: 23 }, () => {
    const group = kit.piece('zahnriemen', [0, 0, 8], side);
    kit.box([0.35, 0.08, 1.82], yellow, group, [0, 0.3, 0], 0);
    return group;
  });

  // Hand crank in front. Its claw only takes the engine along in one direction.
  const handle = kit.piece('handkurbel', [0, -4, 14], side);
  kit.bar('z', 1.1, 3, steelDark, handle, [0, 0, 0.6], 24);
  kit.box([1.4, 9.5, 0.9], steelDark, handle, [0, 4.2, 2], 0.3);
  kit.bar('z', 0.55, 5, steel, handle, [0, 8.4, 4.4], 20);
  kit.turned('z', [[2.6, 0.6], [2.7, 1], [4.6, 1.2], [6.6, 1], [6.9, 0.5], [6.9, 0]], yellow, handle, [0, 8.4, 0], 28);

  // --- ignition ----------------------------------------------------------------------------------------------------------
  // The plugs sit between the valves, tilted towards us.
  const TILT = 0.5;
  const dir: P3 = [0, Math.sin(TILT), -Math.cos(TILT)];
  const tip: P3 = [0, ROOF - 0.35, -1.9];
  const along = (x: number, k: number): P3 => [x, tip[1] + dir[1] * k, tip[2] + dir[2] * k];
  const plugs = kit.piece('zuendkerze', [0, 0, -7]);
  for (const x of AT) {
    kit.rod(along(x, -0.1), along(x, 0.4), 0.1, steel, plugs, 10);
    kit.rod(along(x, 0.4), along(x, 2.2), 0.55, steelDark, plugs, 20);
    kit.rod(along(x, 2.2), along(x, 3), 0.95, steel, plugs, 6);
    kit.rod(along(x, 3), along(x, 5.4), 0.55, white, plugs, 20, 0.4);
    kit.rod(along(x, 5.4), along(x, 6), 0.22, brass, plugs, 12);
    kit.rod([x - 0.02, tip[1] - 0.35, tip[2] + 0.15], [x, tip[1] - 0.3, tip[2] - 0.7], 0.08, steel, plugs, 8);
  }
  const wires = kit.piece('zuendspule', [-50, 9, -13]);
  const COIL: P3 = [-END + 4, 31.4, -8.4];
  kit.box([6.4, 3, 2.6], black, wires, COIL, 0.3);
  kit.box([1, 6, 0.5], steelDark, wires, [COIL[0], 28.4, -7.6], 0.1);
  AT.forEach((x, i) => {
    kit.rod(along(x, 4.4), along(x, 7), 0.75, rubber, wires, 16, 0.6);
    const end: P3 = [COIL[0] + 2.2 - i * 1.4, COIL[1] + 1.4, COIL[2]];
    const far = along(x, 7);
    const course = i < 3 ? [far, along(x, 8.4), [x - 1.6, 28 + (3 - i) * 0.7, -9.6], [COIL[0] + 4.5, 29.6 + (3 - i) * 0.8, -9.8], [end[0] + 0.8, end[1] + 1.2, end[2]], end] : [far, along(x, 8.2), [x + 3.6, 28, -10.6], [x + 3, 33.4, -9.4], end];
    kit.add(new TubeGeometry(new CatmullRomCurve3(course.map((p) => new Vector3(...(p as P3)))), 48, 0.34, 10), rubber, wires);
  });
  kit.lid(wires, [0, 0, -3]);
  const sparks = AT.map((x) => {
    const shine = glow(5, '#FFF6DE');
    shine.mesh.position.set(x, tip[1], tip[2] - 0.4);
    root.add(shine.mesh);
    return shine;
  });
  const bangs = AT.map((x) => {
    const shine = glow(17, '#FF9A2E');
    shine.mesh.position.set(x, ROOF - 1.6, -2.4);
    root.add(shine.mesh);
    return shine;
  });

  // --- gas in the cylinders -------------------------------------------------------------------------------------------------
  const FRESH = new Color('#9ED9CB');
  const TIGHT = new Color('#2FA08C');
  const FIRE = new Color('#FF8A1F');
  const SMOKE = new Color('#8C847C');
  const gases = AT.map((x) => {
    const material = palette.solid('#ffffff', 0.4, 0, { transparent: true, opacity: 0.4, depthWrite: false, emissive: '#FF7A10', emissiveIntensity: 0 });
    const group = kit.piece('gas', [0, 4, 0]);
    const mesh = kit.bar('y', R - 0.08, 1, material, group, [x, 0, 0], 40);
    mesh.geometry.translate(0, 0.5, 0);
    mesh.userData.moves = true;
    mesh.castShadow = false;
    mesh.renderOrder = 3;
    return { mesh, material };
  });

  // --- intake and exhaust, behind the engine ------------------------------------------------------------------------------------
  const intake = kit.piece('ansaugrohr', [0, 7, 14]);
  const PLENUM: P2 = [31.5, 17.5]; // y, z
  const runner = (x: number): P3[] => [[x, 23.8, DEEP - 0.2], [x, 24.2, DEEP + 3], [x, 26.6, DEEP + 7.2], [x, PLENUM[0] - 1, PLENUM[1] - 0.4]];
  for (const x of AT) {
    const curve = new CatmullRomCurve3(runner(x + SIDE.inlet).map((p) => new Vector3(...p)));
    kit.add(new TubeGeometry(curve, 28, 1.75, 20), alu, intake);
    kit.box([4.2, 4.4, 0.8], alu, intake, [x + SIDE.inlet, 23.8, DEEP + 0.4], 0.2);
  }
  kit.turned('x', [[-16, 0], [-16, 2.4], [-15, 3.1], [16.6, 3.1], [17.2, 2.4], [17.2, 0]], alu, intake, [0, PLENUM[0], PLENUM[1]], 36);
  const throat = kit.piece('drosselklappe', [6, 7, 14]);
  kit.turned('x', [[17.2, 2.2], [17.2, 3], [18, 3], [18, 2.5], [22, 2.5], [22, 3], [22.8, 3], [22.8, 2.2], [17.2, 2.2]], throttleGlass, throat, [0, PLENUM[0], PLENUM[1]], 36);
  const flap = kit.piece('drosselklappe', [6, 7, 14]);
  kit.bar('x', 2.15, 0.16, brass, flap, [0, 0, 0], 32);
  kit.bar('z', 0.25, 6.4, steelDark, flap, [0, 0, 0], 12);
  const air = kit.piece('luftfilter', [13, 7, 14]);
  kit.turned('x', [[22.8, 2.2], [22.8, 2.7], [24, 2.7], [24.4, 5], [25, 5.4], [25, 0]], plastic, air, [0, PLENUM[0], PLENUM[1]], 40);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 2 * Math.PI;
    kit.box([5.4, 0.9, 0.25], white, air, [27.7, PLENUM[0] + Math.cos(a) * 4.3, PLENUM[1] + Math.sin(a) * 4.3], 0, [-a, 0, 0]);
  }
  kit.turned('x', [[30.3, 0], [30.3, 5.4], [30.9, 5], [31.2, 0]], plastic, air, [0, PLENUM[0], PLENUM[1]], 40);

  const exhaust = kit.piece('auspuff', [0, -2, 15]);
  const COLLECT: P3 = [0, 8, DEEP + 8];
  const pipe = (x: number): P3[] => [[x, 23.8, DEEP - 0.2], [x, 23, DEEP + 2.6], [mix(x, COLLECT[0], 0.35), 17.5, DEEP + 5.6], [mix(x, COLLECT[0], 0.88), 11, DEEP + 7.6], COLLECT];
  for (const x of AT) {
    kit.add(new TubeGeometry(new CatmullRomCurve3(pipe(x + SIDE.outlet).map((p) => new Vector3(...p))), 36, 1.6, 20), rust, exhaust);
    kit.box([3.6, 4.2, 0.8], rust, exhaust, [x + SIDE.outlet, 23.6, DEEP + 0.4], 0.2);
  }
  const TAIL: P3[] = [COLLECT, [0, 0, DEEP + 8.6], [0, -6, DEEP + 9.6], [-2, -10, DEEP + 12]];
  kit.turned('y', [[-6, 1.9], [-4.6, 3.2], [3, 3.2], [5, 2.6], [8.4, 2.6], [8.4, 0]], rust, exhaust, [0, 0, DEEP + 8.4], 36);
  kit.add(new TubeGeometry(new CatmullRomCurve3(TAIL.slice(1).map((p) => new Vector3(...p))), 24, 1.7, 20, false), rust, exhaust);

  // --- stand and rev counter ----------------------------------------------------------------------------------------------------------
  const stand = kit.piece(null, [0, -12, 0]);
  kit.box([2 * END + 12, 1.6, 31], plinth, stand, [0, FLOOR - 0.8, 5], 0.3);
  const feet = kit.piece('block', [0, -12, 9]);
  for (const x of [-END + 1.5, END - 1.5]) {
    kit.box([1.6, 20, 1.6], steelDark, feet, [x, FLOOR + 10, DEEP + 1.4], 0.2);
    kit.box([1.6, 1.6, 3], steelDark, feet, [x, 3.4, DEEP + 0.6], 0.2);
    kit.box([4, 0.6, 5], steelDark, feet, [x, FLOOR + 0.3, DEEP + 1.4], 0.1);
  }
  const DIAL: P3 = [END + 9.4, 18.6, 6.6];
  const gauge = kit.piece('drehzahlmesser', [9, 0, 0]);
  kit.bar('z', 4.6, 1.4, steelDark, gauge, DIAL, 56);
  kit.bar('z', 4.2, 0.2, white, gauge, [DIAL[0], DIAL[1], DIAL[2] - 0.72], 56);
  const dialAngle = (k: number): number => mix(-0.7, Math.PI + 0.7, k);
  for (let i = 0; i <= 10; i++) {
    const a = dialAngle(i / 10);
    kit.box([i % 2 ? 0.6 : 0.95, i % 2 ? 0.16 : 0.3, 0.1], black, gauge, [DIAL[0] + Math.cos(a) * 3.5, DIAL[1] + Math.sin(a) * 3.5, DIAL[2] - 0.86], 0, [0, 0, a]);
  }
  kit.bar('x', 0.55, DIAL[0] - END + 1, steelDark, gauge, [(DIAL[0] + END) / 2, DIAL[1], DIAL[2] + 0.6], 16);
  const needle = kit.piece('drehzahlmesser', [9, 0, 0]);
  kit.box([3.4, 0.36, 0.14], yellow, needle, [1.35, 0, 0], 0.04);
  kit.bar('z', 0.5, 0.3, black, needle, [0, 0, 0], 20);

  kit.bake();

  // --- state -----------------------------------------------------------------------------------------------------------------------------
  let engine: Engine = parked();
  let gas = 0;
  let spark = true;
  let hand: number | null = null;
  let riding = false;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  /** Afterglow of each explosion, so that a fast one is seen too. */
  const heat = AT.map(() => 0);
  let pinionIn = 0;
  /** Fire goes out when the engine stands. */
  let alive = 0;

  const arrange = (): void => {
    const { angle } = engine;
    const turn = -angle * RAD;
    kit.put(crank, 0, 0, 0, turn);
    kit.put(flywheel, 0, 0, WHEEL_AT, turn);
    kit.put(crankWheel, 0, 0, BELT_AT, turn);
    kit.put(strap, 0, 0, BELT_AT);
    kit.put(camshaft, 0, CAMS, 0, turn / 2);
    kit.put(camWheel, 0, CAMS, BELT_AT, turn / 2);
    kit.put(handle, 0, 0, END + 6.4, -engine.handle * RAD);
    kit.put(pinion, START_AT[0], START_AT[1], mix(-18, WHEEL_AT + 0.1, pinionIn), -turn * 8);
    marks.forEach((group, i) => {
      const at = belt((i * BELT_LENGTH) / marks.length + angle * RAD * wheelRadius(BELT.small));
      kit.put(group, at.p[0], at.p[1], BELT_AT, at.turn);
    });
    pistons.forEach(({ group, near }, i) => {
      for (const part of [group, near]) kit.put(part, 0, piston(angle + OFFSET[i]), 0);
    });
    rods.forEach(({ group }, i) => {
      const [u, v] = pin(angle + OFFSET[i]);
      kit.put(group, u, v, 0, lean(angle + OFFSET[i]));
    });
    for (const { kind, cylinder, group, wire } of valves) {
      const open = valve(kind, phase(angle, cylinder));
      kit.put(group, 0, -open, 0);
      wire.scale.y = SPRING.high - 0.3 - SPRING.low - open;
    }
    gases.forEach(({ mesh, material }, i) => {
      const at = phase(angle, i);
      const low = piston(at) + CROWN;
      mesh.position.y = low;
      mesh.scale.y = Math.max(0.02, ROOF - low);
      const { burnt, fill } = engine.charges[i];
      const tight = at < 180 ? 0 : at < 540 ? clamp(1 - (ROOF - low) / STROKE) : 0;
      const fire = burnt && at < 540 ? flame(at) * (1 - smooth(400, 540, at)) * alive : 0;
      material.color.copy(FRESH).lerp(TIGHT, tight).lerp(SMOKE, burnt ? flame(at) : 0).lerp(FIRE, fire);
      material.emissiveIntensity = fire * 0.9;
      material.opacity = mix(0.18 + 0.3 * clamp(fill), 0.75, Math.max(tight * 0.7, fire));
      bangs[i].set(Math.max(heat[i], fire) * 0.85);
      sparks[i].set(burnt && at < 385 && at > 340 ? alive : 0);
    });
    kit.put(flap, 20, PLENUM[0], PLENUM[1], mix(0.12, Math.PI / 2, engine.throttle));
    kit.put(needle, DIAL[0], DIAL[1], DIAL[2] - 1, dialAngle(clamp(engine.rpm / 5000)));
    kit.setPhases(phases);
    // The glow belongs to the assembled engine.
    for (const shine of [...bangs, ...sparks]) if (phases.apart > 0.05) shine.set(0);
  };

  const step = (dt: number): boolean => {
    const before = engine;
    engine = advance(engine, dt, gas, spark, hand);
    const wasIn = pinionIn;
    pinionIn = clamp(pinionIn + (engine.starter ? dt : -dt) * 6);
    const glowing = alive;
    alive = engine.angle !== before.angle ? 1 : Math.max(0, alive - dt * 1.5);
    let warm = glowing !== alive;
    heat.forEach((h, i) => {
      const fired = engine.charges[i].burnt && !before.charges[i].burnt;
      heat[i] = fired && engine.rpm > 200 ? 1 : h * Math.exp(-dt * 9);
      if (heat[i] < 0.01) heat[i] = 0;
      warm ||= heat[i] !== h;
    });
    const moves = warm || wasIn !== pinionIn || engine.angle !== before.angle || engine.rpm !== before.rpm || engine.throttle !== before.throttle || engine.starter !== before.starter;
    if (moves) arrange();
    return moves;
  };

  arrange();

  // --- ride: with the air through cylinder 2 ---------------------------------------------------------------------------------------------------
  const ME = 1;
  const IN = AT[ME] + SIDE.inlet;
  const OUT = AT[ME] + SIDE.outlet;
  /** Place on the path and the cycle of my cylinder there. */
  const CYCLE: P2[] = [[0, -300], [0.34, 0], [0.47, 180], [0.6, 350], [0.64, 375], [0.75, 540], [0.86, 705], [1, 900]];
  const cycleAt = (s: number): number => {
    const i = CYCLE.findIndex(([at], k) => k > 0 && s <= at);
    const [a, b] = [CYCLE[i - 1], CYCLE[i]];
    return mix(a[1], b[1], (s - a[0]) / (b[0] - a[0]));
  };
  const above = (s: number): number => piston(cycleAt(s)) + CROWN;
  const intakeCurve = new CatmullRomCurve3([...runner(IN)].reverse().map((p) => new Vector3(...p)));
  const exhaustCurve = new CatmullRomCurve3(pipe(OUT).map((p) => new Vector3(...p)));
  const tailCurve = new CatmullRomCurve3(TAIL.map((p) => new Vector3(...p)));
  const NEAR = -2.6; // in front of the pistons' middle, inside the cylinder
  const track = new Track()
    .run(0.06, line([28.5, 41, 11], [27.7, PLENUM[0], PLENUM[1]]))
    .run(0.12, line([27.7, PLENUM[0], PLENUM[1]], [20, PLENUM[0], PLENUM[1]]))
    .run(0.2, line([20, PLENUM[0], PLENUM[1]], [IN, PLENUM[0], PLENUM[1]]))
    .run(0.31, (t, v) => (t < 0.12 ? v.set(IN, PLENUM[0] - t * 8, PLENUM[1] - 0.4 * (t / 0.12)) : intakeCurve.getPoint((t - 0.12) / 0.88, v)))
    .run(0.36, (t, v) => v.set(IN + 1.9 * Math.sin(t * Math.PI), mix(23.8, ROOF - 0.6, smooth(0.2, 1, t)), mix(DEEP - 0.2, NEAR, t)))
    .run(0.77, (t, v) => {
      const s = mix(0.36, 0.77, t);
      const low = above(s);
      return v.set(mix(IN, OUT, smooth(0.5, 0.75, s)), mix(low, ROOF, mix(0.5, 0.42, t)), NEAR);
    })
    .run(0.84, (t, v) => {
      const s = mix(0.77, 0.84, t);
      return v.set(OUT, mix(mix(above(s), ROOF, 0.42), 23.8, smooth(0, 0.8, t)), mix(NEAR, DEEP - 0.2, smooth(0.35, 1, t)));
    })
    .run(0.93, (t, v) => exhaustCurve.getPoint(t, v))
    .run(1, (t, v) => tailCurve.getPoint(t, v));

  return {
    root,
    home: { direction: [4.6, 2.2, -8], target: [0.15, 2.2, 0.2], size: [5.7, 5.2], apartZoom: 0.75, apartShift: [-1.9, 0.1, 0] },
    footprint: [2.6, 1.9],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(on) {
      if (!on) engine = { ...engine, on: false, starter: 0 };
    },
    input(control, value) {
      if (control === 'gas') gas = clamp(value);
      if (control === 'start' && value > 0.5) engine = engine.on || engine.starter ? { ...engine, on: false, starter: 0 } : { ...engine, on: true, starter: 5 };
      if (control === 'kurbel') hand = Number.isNaN(value) ? null : value * 360;
    },
    value: (control) => (control === 'gas' ? gas : control === 'kurbel' ? engine.handle / 360 : engine.on ? 1 : 0),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      spark = !on;
      if (on) engine = { ...engine, on: true, starter: 0, rpm: Math.max(engine.rpm, 1300) };
    },
    pathAt: (s, v) => track.at(s, v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      riding = s !== null;
      alive = riding ? 1 : 0;
      heat.fill(0);
      if (s === null) engine = { ...parked(), throttle: engine.throttle };
      else {
        const angle = 720 + cycleAt(s) - OFFSET[ME];
        engine = { ...parked(), angle, throttle: 0.6, rpm: 1500, charges: OFFSET.map((_, i) => ({ fill: 0.9, burnt: phase(angle, i) >= 345 })) };
      }
      arrange();
    },
  };
}
