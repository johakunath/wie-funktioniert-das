import { CatmullRomCurve3, Color, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Shape, SphereGeometry, TubeGeometry, Vector2, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { beam, glow } from '../../engine/light';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BULB, HOT, ROOM, TORCH, amps, bridgeEnd, closed, heat, lidGap, light, switchCloses } from './motion';

const SCALE = 0.032; // one millimetre in the hall
const LIFT = 39; // axis above the floor, mm
/** Rear ends of the two cells, and the metal disc in the lid. */
const REAR = -83;
const FRONT = -21.5;
const DISC = -97;
const STRIP = 18.2;
const WIRE = 58; // the glowing wire sits here, in the focus of the reflector
const TURNS = 3; // of the spring
const RIB = Math.PI / 12;

/** Torch lying on its side, millimetres. Light leaves at +x (left), the lid is at -x, we look at it from -z. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, black } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = LIFT * SCALE;
  const green = palette.shell('#2C7A68', 0.36, 0, { clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const dark = palette.shell('#2B3234', 0.52);
  const mirror = palette.shell('#F4F6F6', 0.12, 0.92, { side: 2, emissive: '#FFD27A', emissiveIntensity: 0 });
  const label = palette.shell('#EDE7D6', 0.42, 0, { clearcoat: 0.4 });
  const band = palette.shell('#3A4347', 0.42, 0, { clearcoat: 0.4 });
  const can = palette.shell('#C5CACC', 0.3, 0.85);
  const copper = palette.solid('#CF7A3A', 0.28, 0.8);
  const brass = palette.solid('#D3A94C', 0.28, 0.8, { side: 2 });
  const yellow = palette.solid('#F0B429', 0.38, 0, { clearcoat: 0.5 });
  const white = palette.solid('#F1F3F2', 0.45);
  const paperWhite = palette.solid('#FBFAF4', 0.9, 0, { side: 2 });
  const coal = palette.solid('#34383A', 0.95, 0, { side: 2 });
  const zinc = palette.solid('#A9B1B5', 0.7, 0.2, { side: 2 });
  const fleece = palette.solid('#F3F1EA', 0.9, 0, { side: 2 });
  const glass = palette.solid('#EAF6F8', 0.04, 0, { transparent: true, opacity: 0.2, depthWrite: false, clearcoat: 1 });
  // A finger on glass means what is behind it, as long as there is something behind it.
  glass.userData.shell = true;
  const filament = palette.solid('#4A4A4C', 0.6, 0.4, { emissive: '#000000', emissiveIntensity: 1 });

  // --- stand ---------------------------------------------------------------------
  const stand = kit.piece(null, [0, 0, 0]);
  for (const x of [-70, 22]) {
    const cradle = shape([[-19, -LIFT, 1], [19, -LIFT, 1], [15, -15, 1], [13.6, -17.6], [9, -20.4], [0, -22.2], [-9, -20.4], [-13.6, -17.6], [-15, -15, 1]]);
    const plate = kit.plate(cradle, 5, black, stand, 0, 0.6);
    plate.rotation.y = Math.PI / 2;
    plate.position.x = x;
  }

  // --- body -----------------------------------------------------------------------
  const ABOVE: P3 = [-8, 70, 0];
  const body = kit.piece('gehaeuse', ABOVE);
  const bodyNear = kit.piece('gehaeuse', ABOVE);
  const tube: P2[] = [[-96, 19.5], [-96, 21.4], [-94, 22], [46, 22], [48, 21.4], [48, 19.5]];
  kit.halves(tube, green, body, bodyNear, null);
  // The slot for the switch shows only in the cut; from outside its housing covers it.
  kit.face(new Shape(tube.map(([x, r]) => new Vector2(x, -r))), palette.cut, body, -0.04);
  for (const [x0, x1] of [[-96, -7], [19, 48]]) kit.face(shape([[x0, 19.5], [x1, 19.5], [x1, 22], [x0, 22]]), palette.cut, body, -0.04);
  // Ribs that keep the batteries in the middle.
  for (const x of [-72, -34, -12, 28]) kit.box([2, 2.4, 9], green, body, [x, -18.4, 4.5], 0);
  // Housing of the switch on top.
  for (const [group, side] of [[body, 1], [bodyNear, -1]] as const) {
    kit.box([36, 4.6, 3.4], green, group, [6, 22.6, side * 6.1], 1);
    kit.box([9.4, 6, 4.4], green, group, [-7.6, 23.4, side * 2.2], 0.4);
    kit.box([9.4, 6, 4.4], green, group, [19.4, 23.4, side * 2.2], 0.4);
    kit.box([36, 1.8, 3.7], green, group, [6, 25.6, side * 5.7], 0.5);
  }
  for (const x of [-7.6, 19.4]) kit.face(shape([[x - 4.7, 21.8], [x + 4.7, 21.8], [x + 4.7, 26.4, 0.5], [x - 4.7, 26.4, 0.5]]), palette.cut, body, -0.05);
  kit.lid(bodyNear, [0, 0, -34]);

  // --- switch ------------------------------------------------------------------------
  const knob = kit.piece('schalter', [-8, 94, 0]);
  kit.box([16, 3.4, 9], yellow, knob, [0, 28.3, 0], 1.2);
  for (let i = -2; i <= 2; i++) kit.box([1, 0.9, 7.4], yellow, knob, [i * 2.5, 30.2, 0], 0.3);
  kit.box([5, 8, 5], yellow, knob, [0, 23.6, 0], 0.4);
  const bridge = kit.piece('bruecke', [-8, 83, 0]);
  kit.box([13.4, 0.7, 6], copper, bridge, [0, 19, 0], 0.2);
  for (const side of [-1, 1]) kit.box([1.6, 0.9, 6], copper, bridge, [side * 6.7, 18.8, 0], 0.4);

  // --- metal strips and lamp holder ------------------------------------------------------
  const strips = kit.piece('kontaktstreifen', [2, 14, 0]);
  const strip = (a: number, b: number): Mesh => kit.box([b - a, 0.6, 6], copper, strips, [(a + b) / 2, STRIP, 0], 0.2);
  strip(DISC + 0.4, TORCH.stripEnd);
  strip(5, 47);
  kit.box([0.6, 13.4, 5], copper, strips, [46.7, 12.2, 0], 0.2);
  const holder = kit.piece('fassung', [22, 0, 0]);
  const holderNear = kit.piece('fassung', [22, 0, 0]);
  kit.halves([[42.5, 5.7], [42.5, 19.2], [45.6, 19.2], [45.6, 5.7]], white, holder, holderNear);
  kit.halves([[42, 5.05], [42, 5.7], [49, 5.7], [49, 5.05]], copper, holder, holderNear);
  kit.lid(holderNear, [0, 0, -34]);

  // --- bulb ---------------------------------------------------------------------------------
  const BULB_OFF: P3 = [36, 0, 0];
  const bulb = kit.piece('gluehlampe', BULB_OFF);
  const bulbNear = kit.piece('gluehlampe', BULB_OFF);
  const thread: P2[] = [[42.4, 4.2]];
  for (let i = 0; i < 4; i++) thread.push([42.9 + i * 1.7, 4.95], [43.7 + i * 1.7, 4.45]);
  thread.push([50, 4.7], [50, 4.2]);
  const shellBrass = palette.shell('#D3A94C', 0.28, 0.8, { side: 2 });
  kit.halves(thread, shellBrass, bulb, bulbNear);
  kit.halves([[41.3, 0], [41.3, 1.7], [42.5, 4.2], [44, 4.2], [44, 0]], palette.solid('#25282C', 0.2), bulb, bulbNear, palette.solid('#25282C', 0.3, 0, { side: 2 }));
  kit.turned('x', [[40, 0], [40.1, 0.9], [40.7, 1.5], [41.4, 1.6], [41.4, 0]], steel, bulb, [0, 0, 0], 20);
  kit.lid(bulbNear, [0, 0, -34]);
  const globe = kit.turned('x', [[49.6, 4.3], [51.2, 4.4], ...Array.from({ length: 15 }, (_, i): P2 => [57.4 - Math.cos(0.72 + (i / 14) * (Math.PI - 0.72)) * 5.8, Math.sin(0.72 + (i / 14) * (Math.PI - 0.72)) * 5.8])], glass, bulb, [0, 0, 0], 40);
  globe.castShadow = false;
  globe.renderOrder = 4;
  // Glass stem that carries the two wires.
  const stem = kit.turned('x', [[44, 0], [44, 2.2], [49, 1.9], [51.5, 1], [52, 0]], glass, bulb, [0, 0, 0], 20);
  stem.castShadow = false;
  stem.renderOrder = 4;
  const wire = (points: P3[], r: number, material: MeshPhysicalMaterial, group: Group, n = 24): Mesh =>
    kit.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'centripetal'), n, r, 8), material, group);
  const leadTop: P3[] = [[49, 4.3, 0], [50.6, 2.6, 0], [53, 2.9, 0], [WIRE + 0.95, 3.1, 0]];
  const leadLow: P3[] = [[WIRE + 0.95, -3.1, 0], [53, -2.9, 0], [49, -1.6, 0], [44, -0.6, 0], [41.2, 0, 0]];
  wire(leadTop, 0.24, steel, bulb);
  wire(leadLow, 0.24, steel, bulb);
  const hot = kit.piece('gluehdraht', BULB_OFF);
  const COILS = 7;
  const coil = Array.from({ length: COILS * 12 + 1 }, (_, i): P3 => {
    const k = i / (COILS * 12);
    const a = k * COILS * Math.PI * 2;
    return [WIRE + Math.cos(a) * 0.95, mix(3, -3, k), Math.sin(a) * 0.95];
  });
  wire(coil, 0.23, filament, hot, COILS * 14);
  const halo = glow(34, '#FFC964');
  halo.mesh.position.set(WIRE, 0, 0);
  hot.add(halo.mesh);

  // --- head -----------------------------------------------------------------------------------
  const reflector = kit.piece('spiegel', [55, 0, 0]);
  const reflectorNear = kit.piece('spiegel', [55, 0, 0]);
  const FOCUS = 7;
  const dish = (r: number, off: number): P2 => [WIRE - FOCUS + (r * r) / (4 * FOCUS) + off, r];
  const radii = Array.from({ length: 13 }, (_, i) => mix(6.6, 25.6, i / 12));
  kit.halves([...radii.map((r) => dish(r, 0)), [76.2, 27.8], [74.8, 28], ...[...radii].reverse().map((r) => dish(r, -1.3)), [47.6, 7.6], [47.6, 6.6]], mirror, reflector, reflectorNear);
  kit.lid(reflectorNear, [0, 0, -34]);
  const mirrors = [mirror, ...litBy(reflectorNear)];
  const pane = kit.piece('scheibe', [68, 0, 0]);
  const disc = kit.bar('x', 27.8, 1.8, glass, pane, [77.2, 0, 0], 56);
  disc.castShadow = false;
  disc.renderOrder = 5;
  const headAt: P3 = [126, 0, 0];
  const head = kit.piece('kopf', headAt);
  const headNear = kit.piece('kopf', headAt);
  kit.halves([[34, 22.3], [34, 23.6], [35, 24.2], [43, 24.6], [57, 30], [59, 30.8], [80, 30.8], [81, 30], [81, 25.6], [78.3, 25.6], [78.3, 28.3], [61, 28.3], [46, 22.3]], dark, head, headNear);
  for (const [group, from] of [[head, 0], [headNear, Math.PI]] as const)
    for (let i = 0; i < 16; i++) grip(kit, dark, group, 68.5, 15, 30.8, from + ((i + 0.5) * Math.PI) / 16, 2.6, 1);
  kit.lid(headNear, [0, 0, -34]);

  // --- lid with spring ---------------------------------------------------------------------------
  const LID_OFF: P3 = [-64, 0, 0];
  const cap = kit.piece('deckel', LID_OFF);
  const capNear = kit.piece('deckel', LID_OFF);
  kit.halves([[-103, 0], [-103, 22], [-101.5, 24], [-81, 24], [-80, 23.2], [-80, 22.2], [-98, 22.2], [-98, 0]], dark, cap, capNear);
  // The ribs run around within one step, so the cut stays where it is while the lid turns.
  const ribs = [cap, capNear].map((group, n) => {
    const spin = new Group();
    group.add(spin);
    for (let i = 0; i < 12; i++) grip(kit, dark, spin, -91, 17, 24, n * Math.PI + i * RIB, 2.8, 1.1);
    return spin;
  });
  kit.lid(capNear, [0, 0, -34]);
  const spring = kit.piece('feder', [-42, 0, 0]);
  kit.turned('x', [[-98, 0], [-98, 19.4], [DISC, 19.4], [DISC, 0]].map(([x, r]): P2 => [x - DISC, r]), steel, spring, [0, 0, 0], 44);
  const springWire = kit.add(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 91 }, (_, i) => new Vector3(...springAt(i / 90, TORCH.springRoom)))), 150, 0.75, 8), steel, spring);
  springWire.userData.moves = true;

  // --- batteries ----------------------------------------------------------------------------------
  const cells = [FRONT, REAR].map((x, n) => {
    const off: P3 = [n ? -28 : 4, 0, 0];
    const group = kit.piece('batterie', off);
    const near = kit.piece('batterie', off);
    // Steel can that ends in the small knob, wrapped in its label.
    kit.halves([[1.4, 16], [1.4, 16.7], [58.6, 16.7], [59.6, 15.6], [59.8, 5.4], [61.2, 5], [61.5, 4.2], [61.5, 0], [60.9, 0], [60.9, 4.4], [59.2, 4.8], [59, 15], [58.2, 16]], can, group, near);
    kit.halves([[1, 16.7], [1, 17.1], [15, 17.1], [15, 16.7]], band, group, near);
    kit.halves([[15, 16.7], [15, 17.1], [58.8, 17.1], [58.8, 16.7]], label, group, near);
    for (const g of [group, near]) {
      const side = g === near ? -1 : 1;
      for (const [u, v] of [[6, 1.3], [1.3, 6]]) kit.box([u, v, 0.5], band, g, [51, 0, side * 17.1], 0);
      kit.box([1.3, 6, 0.5], label, g, [8, 0, side * 17.1], 0);
    }
    kit.lid(near, [0, 0, -34]);
    // What is inside: powder ring, fleece, zinc paste and the nail that collects the power.
    const rect = (a: number, b: number, lo: number, hi: number): Shape => new Shape([new Vector2(a, lo), new Vector2(b, lo), new Vector2(b, hi), new Vector2(a, hi)]);
    for (const side of [-1, 1]) {
      kit.face(rect(4.6, 58.4, side * 10.6, side * 16), coal, group, -0.01);
      kit.face(rect(4.6, 56.4, side * 9.8, side * 10.6), fleece, group, -0.02);
    }
    kit.face(rect(4.6, 56, -9.8, 9.8), zinc, group, -0.01);
    kit.face(rect(56, 58.4, -10.6, 10.6), fleece, group, -0.015);
    kit.face(rect(1.4, 4.6, -16, 16), white, group, -0.01).material = fleece;
    kit.bar('x', 1.5, 42, brass, group, [21.4, 0, 0], 18);
    kit.turned('x', [[0, 0], [0, 12.6], [0.5, 13], [1.4, 13], [1.4, 0]], steel, group, [0, 0, 0], 40);
    return { group, near, x };
  });
  const slip = kit.piece('papier', [-14, 0, 0]);
  const sheet = kit.add(new PlaneGeometry(34, 34).rotateY(Math.PI / 2), paperWhite, slip);
  sheet.userData.moves = true;
  slip.visible = false;

  // --- the power itself -------------------------------------------------------------------------------
  const power = kit.piece('strom');
  /** One round of the circle in the direction the electrons really move, starting at the bottom of the rear battery. */
  const way = new Way();
  const spot = new Vector3();
  const SPACE = 5.2;
  const beads = new InstancedMesh(new SphereGeometry(1.15, 12, 8), palette.solid('#FFE27A', 0.4, 0, { emissive: '#FFB321', emissiveIntensity: 0.9 }), 160);
  beads.frustumCulled = false;
  power.add(beads);

  const rays = beam(26, 62, 150, '#FFE8AE');
  rays.mesh.position.x = 80;
  const paneGlow = glow(74, '#FFDF9A');
  paneGlow.mesh.position.x = 83;
  const shining = new Group();
  shining.add(rays.mesh, paneGlow.mesh);
  root.add(shining);

  kit.bake();

  // --- state ------------------------------------------------------------------------------------------------
  let slide = 0;
  let slideGoal = 0;
  let lid = 0;
  let lidGoal = 0;
  let paper = false;
  let slipIn = 0;
  let kelvin = ROOM;
  let shift = 0;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let riding = false;
  let before = { slide: 0, lid: 0 };
  let last = '';
  const m4 = new Matrix4();
  const warm = new Color();

  const isClosed = (): boolean => closed({ slide, lid, paper, apart: phases.apart > 0.02 });
  const beadsShown = (): boolean => phases.cut > 0.3 && phases.apart < 0.02;
  /** The paper pushes the rear battery back a little. */
  const pushed = (): number => (paper ? TORCH.paper * smooth(0.6, 1, slipIn) : 0);

  const arrange = (): void => {
    const end = bridgeEnd(slide);
    kit.put(knob, end + 7.5, 0);
    kit.put(bridge, end + 7.5, 0);
    const gap = lidGap(lid);
    // The spring only reaches the battery until it has no tension left.
    const room = TORCH.springRoom + gap - pushed();
    const length = Math.min(room, TORCH.springFree);
    kit.put(cap, -gap, 0);
    kit.put(capNear, -gap, 0);
    kit.put(spring, DISC - gap, 0);
    springWire.scale.x = length / TORCH.springRoom;
    const phase = ((((lid * Math.PI * 2) % RIB) + RIB) % RIB);
    for (const spin of ribs) spin.rotation.x = phase;
    cells.forEach(({ group, near, x }, n) => {
      kit.put(group, x - (n ? pushed() : 0), 0);
      kit.put(near, x - (n ? pushed() : 0), 0);
    });
    slip.visible = paper;
    kit.put(slip, FRONT - 0.3, 0, 0);
    sheet.position.z = mix(-58, 0, smooth(0, 1, slipIn));
    kit.setPhases(phases);

    // Light.
    const l = light(kelvin);
    const colour = clamp((kelvin - 800) / (BULB.kelvin - 800));
    warm.setRGB(1, 0.16 + 0.66 * colour, 0.02 + 0.42 * colour ** 1.6);
    filament.emissive.copy(warm);
    filament.emissiveIntensity = 2.6 * smooth(800, 1500, kelvin) * (0.25 + 0.75 * colour);
    // Close up, the glow would hide the wire.
    halo.set(l * (riding ? 0.3 : 0.95));
    rays.set(l);
    paneGlow.set(l * 0.55);
    for (const m of mirrors) m.emissiveIntensity = l * 0.75;

    // Beads fill the whole circle, also when nothing moves. Where metal is missing, there are none.
    beads.visible = beadsShown();
    if (!beads.visible) return;
    way.lay(gap, length, pushed());
    let count = 0;
    for (let at = ((shift % SPACE) + SPACE) % SPACE; at < way.length && count < 160; at += SPACE) {
      const run = way.at(at, spot);
      if (run === 'switch' && spot.x > TORCH.stripEnd && spot.x < end) continue;
      if (run === 'lid' && gap > 0) continue;
      const size = run === 'lamp' ? 0.38 : run === 'cell' ? 0.8 : 1;
      m4.makeScale(size, size, size).setPosition(spot);
      beads.setMatrixAt(count++, m4);
    }
    beads.count = count;
    beads.instanceMatrix.needsUpdate = true;
  };

  const step = (dt: number): boolean => {
    const pace = 1 - Math.exp(-dt * 18);
    slide += clamp((slideGoal - slide) * pace, -dt * 5, dt * 5);
    if (Math.abs(slideGoal - slide) < 0.002) slide = slideGoal;
    lid += clamp((lidGoal - lid) * pace, -dt * 2.4, dt * 2.4);
    if (Math.abs(lidGoal - lid) < 0.0008) lid = lidGoal;
    slipIn = paper ? Math.min(1, slipIn + dt * 1.6) : 0;
    const on = isClosed();
    kelvin = heat(kelvin, on, dt);
    if (on && beadsShown()) shift += amps(Math.max(kelvin, BULB.kelvin * 0.8), true) * 85 * dt;
    const now = `${slide.toFixed(4)}|${lid.toFixed(4)}|${slipIn.toFixed(3)}|${paper}|${light(kelvin).toFixed(3)}|${kelvin > 700 ? Math.round(kelvin / 12) : 0}|${beadsShown() ? shift.toFixed(2) : ''}`;
    if (now === last) return false;
    last = now;
    arrange();
    return true;
  };

  arrange();

  /** Share of the ride for every run of the circle: the long ways are travelled faster. */
  const stops: [number, P2][] = [];
  way.lay(0, TORCH.springRoom, 0);
  const share: Record<string, number> = { cell: 0.1, spring: 0.17, lid: 0.02, strip: 0.13, switch: 0.09, front: 0.11, lamp: 0.24, home: 0.14 };
  let done = 0;
  for (const run of way.runs) {
    stops.push([done + share[run.stop], [run.from, run.to]]);
    done += share[run.stop];
  }
  const total = done;
  const arcAt = (s: number): number => {
    const k = clamp(s) * total;
    let from = 0;
    for (const [to, [a, b]] of stops) {
      if (k <= to) return mix(a, b, (k - from) / (to - from));
      from = to;
    }
    return stops[stops.length - 1][1][1];
  };

  return {
    root,
    home: { direction: [3.4, 2.7, -8], target: [0.02, 1.2, 0], size: [7.1, 3.6], apartZoom: 0.8, apartShift: [1, 0.75, 0] },
    footprint: [7.4, 3.4],
    setPhases(next: Phases) {
      phases = next;
      last = '';
      arrange();
    },
    setRunning() {},
    input(control, value) {
      if (control === 'schalter') slideGoal = value;
      if (control === 'deckel') lidGoal = Number.isNaN(value) ? lid : clamp(value, -TORCH.loosest, 0);
    },
    value: (control) => (control === 'schalter' ? slide : lid),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      paper = on;
      slipIn = on && phases.cut < 0.5 ? 1 : 0;
      last = '';
    },
    tap(part) {
      if (part === 'schalter') slideGoal = switchCloses(slide) ? 0 : 1;
    },
    pathAt(s, out) {
      way.at(arcAt(s), out);
      return out.multiplyScalar(SCALE).add(root.position);
    },
    ride(s) {
      if (s === null) {
        riding = false;
        slide = slideGoal = before.slide;
        lid = lidGoal = before.lid;
        last = '';
        return;
      }
      if (!riding) before = { slide: slideGoal, lid: lidGoal };
      riding = true;
      slide = slideGoal = 1;
      lid = lidGoal = 0;
      paper = false;
      kelvin = HOT;
      // The drop is one of the beads: all of them move together.
      shift = arcAt(s);
      arrange();
    },
  };
}

/** Course of the spring wire from the battery (t = 0) to the lid (t = 1), for a spring of this length. */
function springAt(t: number, length: number): P3 {
  const a = Math.PI * 0.5 + t * TURNS * Math.PI * 2;
  const r = mix(6, 13, smooth(0, 0.8, t));
  return [length * (1 - t), Math.sin(a) * r, -Math.cos(a) * r];
}

type RunName = 'cell' | 'spring' | 'lid' | 'strip' | 'switch' | 'front' | 'lamp';
interface Run {
  name: RunName;
  /** Name in the ride. */
  stop: string;
  from: number;
  to: number;
}

/** The closed circle as one line of points, with a name for every stretch. */
class Way {
  length = 0;
  runs: Run[] = [];
  private points: Vector3[] = [];
  private arcs: number[] = [];
  private key = '';

  lay(gap: number, springLength: number, pushed: number): void {
    const key = `${gap.toFixed(3)}|${springLength.toFixed(3)}|${pushed.toFixed(3)}`;
    if (key === this.key) return;
    this.key = key;
    this.points = [];
    this.arcs = [];
    this.runs = [];
    this.length = 0;
    const rear = REAR - pushed;
    /** Inside a battery: in at the knob, through can, powder and paste to the nail, out at the bottom. */
    const through = (x: number): P3[] => [[x + 61.5, 0, -1], [x + 60.2, 4.6, -1], [x + 58.9, 14, -1], [x + 57, 16, -1], [x + 47, 15, -1], [x + 41, 9, -1], [x + 38, 2, -2.2], [x + 30, 0, -2.2], [x, 0, -2.2]];
    const edge = DISC - gap;
    this.run('cell', 'cell', [[rear + 12, 0, -2.2], [rear, 0, -2.2]]);
    this.run('spring', 'spring', Array.from({ length: 73 }, (_, i) => {
      const [x, y, z] = springAt(i / 72, springLength);
      return [edge + x, y * 1.06, z * 1.06 - 0.6];
    }));
    this.run('lid', 'lid', [[edge + 1, 14, -2], [edge + 1, STRIP - 1, -3], [DISC + 0.5, STRIP, -3.7]]);
    this.run('strip', 'strip', [[DISC + 0.5, STRIP, -3.7], [-6.5, STRIP, -3.7]]);
    this.run('switch', 'switch', [[-6.5, STRIP, -3.7], [-4.5, 19, -3.7], [6.5, 19, -3.7], [8.5, STRIP, -3.7]]);
    this.run('front', 'front', [[8.5, STRIP, -3.7], [46.7, STRIP, -3.7], [47.6, STRIP - 1.5, -2.8], [47.6, 6.4, -2]]);
    this.run('lamp', 'lamp', [[47.6, 6.4, -2], [48, 5, -0.8], [49, 4.3, -0.4], [50.6, 2.6, -0.3], [53, 2.9, -0.3], [WIRE, 3.1, -0.3], [WIRE, 2.9, -1.2], [WIRE, -2.9, -1.2], [WIRE, -3.1, -0.3], [53, -2.9, -0.3], [49, -1.6, -0.3], [44, -0.6, -0.4], [41.2, 0, -1]]);
    this.run('cell', 'home', through(FRONT));
    this.run('cell', 'cell', [...through(rear).slice(0, -1), [rear + 12, 0, -2.2]]);
  }

  private run(name: RunName, stop: string, points: P3[]): void {
    const from = this.length;
    for (const p of points) {
      const next = new Vector3(...p);
      const previous = this.points[this.points.length - 1];
      if (previous) this.length += previous.distanceTo(next);
      this.points.push(next);
      this.arcs.push(this.length);
    }
    this.runs.push({ name, stop, from, to: this.length });
  }

  at(arc: number, out: Vector3): RunName {
    const a = clamp(arc, 0, this.length);
    let lo = 0;
    let hi = this.arcs.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.arcs[mid] <= a) lo = mid;
      else hi = mid;
    }
    out.lerpVectors(this.points[lo], this.points[hi], (a - this.arcs[lo]) / (this.arcs[hi] - this.arcs[lo] || 1));
    return this.runs.find((run) => a <= run.to)!.name;
  }
}

/** One rib of a grip: a rounded bar along x on the outside of a round part. */
function grip(kit: Kit, material: MeshPhysicalMaterial, parent: Group, x: number, length: number, r: number, angle: number, wide: number, high: number): void {
  kit.box([length, high * 2, wide], material, parent, [x, Math.cos(angle) * r, Math.sin(angle) * r], 0.5, [angle, 0, 0]);
}

/** The materials of a lid that can shine, after they have been copied for fading. */
function litBy(group: Group): MeshPhysicalMaterial[] {
  const found = new Set<MeshPhysicalMaterial>();
  group.traverse((o) => o instanceof Mesh && found.add(o.material as MeshPhysicalMaterial));
  return [...found];
}

