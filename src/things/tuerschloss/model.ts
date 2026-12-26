import { CatmullRomCurve3, ExtrudeGeometry, Group, Path, Shape, ShapeGeometry, TubeGeometry, Vector2, Vector3, type BufferGeometry } from 'three';
import { Track, line, outline, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { KEYS, LOCK, PIN_LENGTH, PLAY, SHEAR, SHOULDER, TIP, boltOut, edge, free, pinTop, type KeyName } from './motion';

const SCALE = 0.05; // one millimetre in the hall
const LIFT = 45; // axis above the floor, mm
const BODY = 30;
const BORE = 1.62;

/** Cylinder lock in a piece of door, millimetres. The key comes from +x, the edge of the door looks at us (-z). */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut } = palette;
  root.scale.setScalar(SCALE);
  root.position.y = LIFT * SCALE;
  const wood = palette.shell('#8C6A48', 0.62, 0, { side: 2 });
  const leaf = palette.shell('#F1F2EF', 0.4, 0, { clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const brass = palette.shell('#C9A04A', 0.28, 0.85, { side: 2 });
  const coreBrass = palette.early(palette.shell('#DDBB68', 0.26, 0.8, { side: 2 }));
  const steelShell = palette.shell('#C5CBCE', 0.3, 0.85);
  const caseSteel = palette.shell('#8F999D', 0.42, 0.7, { side: 2 });
  const hollow = palette.solid('#5B5347', 0.9, 0, { side: 2 });
  const copper = palette.solid('#C8702E', 0.28, 0.75);
  const chip = palette.solid('#C7AE86', 0.95);
  const boltSteel = palette.solid('#DDE2E4', 0.3, 0.55);
  const yellow = palette.solid('#F0B429', 0.38, 0, { clearcoat: 0.5 });
  const teal = palette.solid('#3F8F86', 0.38, 0, { clearcoat: 0.5 });

  // --- door ---------------------------------------------------------------------
  const X0 = -20;
  const X1 = 28;
  const DOWN = -44;
  const UP = 40;
  const EDGE = -40;
  const outer: Corner[] = [[X0, DOWN], [X1, DOWN], [X1, UP], [X0, UP]];
  const roomForCase: Corner[] = [[-12, -39], [2, -39], [2, 35], [-12, 35]];
  // The room for the lock case and the hole for the cylinder run into each other.
  const cutDoor = new Shape([...([[X0, DOWN], [X1, DOWN], [X1, -25.2], [2, -25.2], [2, -39], [-12, -39], [-12, -25.2], [-15, -25.2], [-15, 9.2], [-12, 9.2], [-12, 35], [2, 35], [2, 9.2], [X1, 9.2], [X1, UP], [X0, UP]] as P2[]).map(([x, y]) => new Vector2(x, y))]);
  const far = kit.piece('tuer', [-78, 0, 6]);
  kit.plate(cutDoor, 11, wood, far, 5.5, 0);
  kit.plate(shape(outer), 29, wood, far, 25.5, 0);
  const near = kit.piece('tuer', [-150, 0, -20]);
  kit.plate(cutDoor.clone(), 11, wood, near, -5.5, 0);
  kit.plate(shape(outer, roomForCase), -EDGE - 11, wood, near, (EDGE - 11) / 2, 0);
  for (const [group, z0, z1] of [[far, 0, 40], [near, EDGE, 0]] as const) {
    // White door leaf on both faces; the outer one has the opening for the cylinder.
    const mid = (z0 + z1) / 2;
    kit.box([1.6, UP - DOWN, z1 - z0], leaf, group, [X0 - 0.8, (UP + DOWN) / 2, mid], 0);
    const back = group === far ? z1 : z0;
    const half = new Shape(([[0, DOWN], [back, DOWN], [back, UP], [0, UP], ...contour(back > 0 ? 1 : -1, 9.2, 5.6, 25.2)] as P2[]).map(([z, y]) => new Vector2(z, y)));
    kit.add(plateYZ(half, 1.6), leaf, group, [X1 + 1.6, 0, 0]);
  }
  kit.lid(near, [0, 0, -24]);
  // Red frame around the chipboard filling, so the cut is clear without shouting.
  const filling: Corner[][] = [[[4.4, 11.6, 1], [25.6, 11.6, 1], [25.6, 37.6, 1], [4.4, 37.6, 1]], [[4.4, -41.6, 1], [25.6, -41.6, 1], [25.6, -27.6, 1], [4.4, -27.6, 1]]];
  const frame = cutDoor.clone();
  for (const f of filling) {
    frame.holes.push(outline(f, new Path()));
    kit.face(shape(f), chip, far, -0.02);
  }
  kit.face(frame, cut, far, -0.05);

  // --- lock case, faceplate, bolt -------------------------------------------------
  const lockCase = kit.piece('schlosskasten', [-34, 0, 8]);
  kit.plate(shape([[-12, -39], [2, -39], [2, 35], [-12, 35]], [[-10.8, -37.8], [0.8, -37.8], [0.8, 33.8], [-10.8, 33.8]]), 24, caseSteel, lockCase, 12.1, 0);
  kit.box([13.8, 73.8, 0.8], caseSteel, lockCase, [-5, -2, 24], 0);
  kit.plate(shape([[-10.8, 26.2], [0.8, 26.2], [0.8, 28], [-10.8, 28]]), 20, steelDark, lockCase, 11, 0);
  const caseNear = kit.piece('schlosskasten', [-34, 0, -30]);
  kit.plate(shape([[-12, -39], [2, -39], [2, 35], [-12, 35]], [[-10.8, -37.8], [0.8, -37.8], [0.8, 33.8], [-10.8, 33.8]]), 39, caseSteel, caseNear, -19.6, 0);
  kit.lid(caseNear, [0, 0, -24]);
  const strip = kit.piece('stulp', [-34, 0, -48]);
  const plate = shape([[-15, DOWN, 3], [5, DOWN, 3], [5, UP, 3], [-15, UP, 3]], [[-9.4, 9.6], [-0.6, 9.6], [-0.6, 25.4], [-9.4, 25.4]]);
  kit.plate(plate, 2, steelShell, strip, EDGE - 1, 0.3);
  for (const y of [-39, 33]) {
    kit.bar('z', 3, 0.6, steelDark, strip, [-5, y, EDGE - 2.1], 24);
    kit.box([4, 0.7, 0.4], black, strip, [-5, y, EDGE - 2.4], 0);
  }
  kit.lid(strip, [0, 0, -24]);
  const screw = kit.piece('stulpschraube', [-34, -12, -30]);
  kit.bar('z', 1.7, 44, steel, screw, [-5, -20.5, -20], 16);
  kit.bar('z', 3, 1.4, steelDark, screw, [-5, -20.5, EDGE - 2.2], 24);
  kit.lid(screw, [0, 0, -24]);

  const bolt = kit.piece('riegel', [0, 26, 0]);
  const REST = 10; // notch behind the axis while the bolt is in
  // Side view of the bolt in z and y, with the notch for the cam.
  const boltShape = new Shape(([[-42.2, 10], [REST - 3.6, 10], [REST - 3.6, 16.2], [REST + 3.6, 16.2], [REST + 3.6, 10], [21, 10], [21, 25], [-42.2, 25]] as P2[]).map(([z, y]) => new Vector2(z, y)));
  kit.add(plateYZ(boltShape, 8), boltSteel, bolt, [-1, 0, 0]);

  // --- housing of the cylinder ----------------------------------------------------------
  const hollowArc = (side: 1 | -1): P2[] => Array.from({ length: 25 }, (_, i): P2 => [side * Math.sin((i / 24) * Math.PI) * (LOCK.core + 0.05), Math.cos((i / 24) * Math.PI) * (LOCK.core + 0.05)]);
  const body = kit.piece('gehaeuse', [0, 0, 0]);
  const bodyNear = kit.piece('gehaeuse', [0, 0, -46]);
  for (const [group, side] of [[body, 1], [bodyNear, -1]] as const) {
    const skin = contour(side, 8.5, 5, 24.5);
    kit.loft([0, BODY].map((x) => skin.map(([z, y]): P3 => [x, y, z])), brass, group);
    kit.loft([0, BODY].map((x) => hollowArc(side).map(([z, y]): P3 => [x, y, z])), brass, group);
    kit.loft([-14, -10].map((x) => skin.map(([z, y]): P3 => [x, y, z])), brass, group);
    const end = new Shape([...skin, ...hollowArc(side).reverse()].map(([z, y]) => new Vector2(z, y)));
    const solid = new Shape(skin.map(([z, y]) => new Vector2(z, y)));
    for (const [s, x] of [[end, 0], [end, BODY], [solid, -10], [solid, -14]] as const) kit.add(new ShapeGeometry(s).rotateY(-Math.PI / 2), brass, group, [x, 0, 0]);
    kit.box([10, 8, 5], brass, group, [-5, -20.5, side * 2.5], 0.6);
  }
  kit.lid(bodyNear, [0, 0, -20]);
  const slots = LOCK.pins.map((x): Corner[] => [[x - BORE, SHEAR + 0.4], [x + BORE, SHEAR + 0.4], [x + BORE, -23.4], [x - BORE, -23.4]]);
  kit.face(shape([[0, 6.55], [BODY, 6.55], [BODY, 8.5], [0, 8.5]]), cut, body, -0.04);
  const base: P2[] = [[0, SHEAR]];
  for (const s of [...slots].reverse()) base.push([s[0][0], SHEAR], [s[0][0], -23.4], [s[1][0], -23.4], [s[1][0], SHEAR]);
  base.push([BODY, SHEAR], [BODY, -24.5], [-14, -24.5], [-14, 8.5], [-10, 8.5], [-10, -16.5], [0, -16.5]);
  kit.face(new Shape(base.map(([x, y]) => new Vector2(x, y))), cut, body, -0.04);
  for (const x of LOCK.pins) kit.turned('y', [[-23.4, 0], [-23.4, BORE], [SHEAR, BORE]], hollow, body, [x, 0, 0], 14, -Math.PI / 2, Math.PI);
  const rose = kit.piece('gehaeuse', [8, 0, 26]);
  const roseShape = new Shape([...contour(1, 14, 13, 31), ...contour(-1, 14, 13, 31).reverse()].map(([z, y]) => new Vector2(z, y)));
  roseShape.holes.push(new Path([...contour(1, 8.6, 5.1, 24.6), ...contour(-1, 8.6, 5.1, 24.6).reverse()].map(([z, y]) => new Vector2(z, y))));
  kit.add(plateYZ(roseShape, 1.8), steelShell, rose, [X1 + 3.4, 0, 0]);
  kit.lid(rose, [0, 0, 0]);

  // --- core, pins, springs ------------------------------------------------------------------
  const core = kit.piece('kern', [0, 22, 0]);
  const turning = new Group();
  core.add(turning);
  kit.bar('x', LOCK.core, BODY + 0.4, coreBrass, turning, [BODY / 2 + 0.2, 0, 0], 56);
  kit.bar('x', 7.4, 0.9, coreBrass, turning, [BODY + 0.7, 0, 0], 56);
  const keyhole = kit.box([0.2, 8.4, 2.5], black, turning, [BODY + 1.2, 0, 0], 0);
  keyhole.userData.moves = true;
  const cam = kit.piece('schliessbart', [-14, 14, 0]);
  const camTurning = new Group();
  cam.add(camTurning);
  const tooth = shape([[-2.6, 0], [2.6, 0], [2.6, -LOCK.cam, 1.2], [-2.6, -LOCK.cam, 1.2]]);
  kit.add(plateYZ(tooth, 7.4), steel, camTurning, [-1.3, 0, 0]);
  kit.bar('x', 8.3, 7.4, steel, camTurning, [-5, 0, 0], 44);
  kit.bar('x', 3, 12, steelDark, camTurning, [-3, 0, 0], 24);

  const lowPins = LOCK.pins.map((x, i) => {
    const group = kit.piece('kernstift', [0, -5, 0]);
    const spin = new Group();
    group.add(spin);
    const n = PIN_LENGTH[i];
    const pin = kit.turned('y', [[-n, 0], [-n, LOCK.pinRadius - 0.12], [-n + 0.12, LOCK.pinRadius], [-0.95, LOCK.pinRadius], [0, 0.5], [0, 0]], copper, spin, [x, 0, 0], 26);
    pin.userData.moves = true;
    return { group, spin, pin };
  });
  const drivers = LOCK.pins.map(() => {
    const group = kit.piece('gehaeusestift', [0, -26, 0]);
    kit.turned('y', [[-LOCK.driver, 0], [-LOCK.driver, 0.9], [-LOCK.driver + 0.9, 0.95], [-LOCK.driver + 1, LOCK.pinRadius], [-0.12, LOCK.pinRadius], [0, LOCK.pinRadius - 0.12], [0, 0]], steel, group, [0, 0, 0], 26);
    return group;
  });
  const springs = LOCK.pins.map(() => {
    const group = kit.piece('feder', [0, -34, 0]);
    const coil = Array.from({ length: 141 }, (_, i) => new Vector3(Math.cos(i * 0.359) * 1.18, -i / 140, Math.sin(i * 0.359) * 1.18));
    const wire = kit.add(new TubeGeometry(new CatmullRomCurve3(coil), 220, 0.23, 6), steel, group);
    wire.userData.moves = true;
    return { group, wire };
  });

  // --- keys ------------------------------------------------------------------------------------
  const keys = {} as Record<KeyName, { group: Group; spin: Group }>;
  for (const name of Object.keys(KEYS) as KeyName[]) {
    const group = kit.piece(name === 'right' ? 'schluessel' : 'falscherschluessel', [24, 22, 0]);
    const spin = new Group();
    group.add(spin);
    const teeth: Vector2[] = [];
    for (let u = SHOULDER; u >= TIP; u -= 0.25) teeth.push(new Vector2(u, edge(name, u)));
    const blade = new Shape([new Vector2(TIP, 2.4), new Vector2(TIP + 1.6, 4), new Vector2(SHOULDER + 5, 4), new Vector2(SHOULDER + 5, -4.4), new Vector2(SHOULDER, -4.4), ...teeth]);
    kit.plate(blade, 2.1, steel, spin, 0, 0.12);
    for (const side of [-1, 1]) kit.box([SHOULDER - TIP - 3, 1, 0.14], steelDark, spin, [(SHOULDER + TIP) / 2 + 2, 1.7, side * 1.03], 0);
    const bow = name === 'right' ? round(SHOULDER + 15, 11.5) : shape([[SHOULDER + 4, -10, 3], [SHOULDER + 26, -10, 4], [SHOULDER + 26, 10, 4], [SHOULDER + 4, 10, 3]]);
    bow.holes.push(new Path().absarc(SHOULDER + 21.5, 0, 2.6, 0, Math.PI * 2, true) as Path);
    kit.plate(bow, 4.4, name === 'right' ? yellow : teal, spin, 0, 0.9);
    keys[name] = { group, spin };
  }

  kit.bake();

  // --- state --------------------------------------------------------------------------------------
  let key: KeyName = 'right';
  let wanted: KeyName = 'right';
  let out = LOCK.pull;
  let outGoal = LOCK.pull;
  let turns = 0;
  let turnGoal = 0;
  let riding = false;
  let last = '';

  const upright = (): boolean => Math.abs(turns - Math.round(turns)) < 0.002;

  const arrange = (): void => {
    const a = -turns * Math.PI * 2;
    const aligned = !upright();
    turning.rotation.x = camTurning.rotation.x = a;
    keys.right.group.visible = key === 'right';
    keys.wrong.group.visible = key === 'wrong';
    keys[key].spin.position.x = out;
    keys[key].spin.rotation.x = out < 0.5 ? a : 0;
    LOCK.pins.forEach((x, i) => {
      const y = pinTop(key, out, i);
      lowPins[i].pin.position.y = y;
      lowPins[i].spin.rotation.x = a;
      // While the core is turned, its edge keeps the upper ends of the housing pins down.
      const head = aligned && free(key, out) ? SHEAR : y - PIN_LENGTH[i];
      kit.put(drivers[i], x, head, 0);
      kit.put(springs[i].group, x, head - LOCK.driver + 0.9, 0);
      springs[i].wire.scale.y = 23.2 + head - LOCK.driver + 0.9;
    });
    kit.put(bolt, 0, 0, -boltOut(clamp(turns)));
  };

  const step = (dt: number): boolean => {
    const speed = 1 - Math.exp(-dt * 16);
    // The other key: turn back upright, pull out, change, and let the child push it in.
    if (wanted !== key) {
      turnGoal = Math.round(turns);
      outGoal = LOCK.pull;
      if (upright() && out > LOCK.pull - 0.6) key = wanted;
    }
    const canTurn = free(key, out);
    if (Math.abs(turns - turnGoal) > 1e-4) {
      const base = Math.round(turns);
      const goal = canTurn ? turnGoal : clamp(turnGoal, base - PLAY, base + PLAY);
      const delta = (goal - turns) * speed;
      turns = clamp(turns + clamp(delta, -dt * 1.3, dt * 1.3), -PLAY, 1 + PLAY);
      if (Math.abs(goal - turns) < 0.0008) turns = goal;
    }
    if (upright() && Math.abs(out - outGoal) > 0.01) {
      out += clamp((outGoal - out) * speed, -dt * 95, dt * 95);
      if (Math.abs(out - outGoal) < 0.03) out = outGoal;
    }
    const now = `${key}|${out.toFixed(3)}|${turns.toFixed(5)}`;
    if (now === last) return false;
    last = now;
    arrange();
    return true;
  };

  arrange();

  let kept: [number, number, number, number] | null = null;
  const atCam = (turn: number, out3: Vector3): Vector3 => out3.set(-5, -Math.cos(turn * 2 * Math.PI) * 13.5, Math.sin(turn * 2 * Math.PI) * 13.5);
  const track = new Track()
    .run(0.3, (_, v) => v.set(TIP + 3 + out, -0.5, -1.4))
    .run(0.38, line([TIP + 3, -0.5, -1.4], [LOCK.pins[4], SHEAR, -1.7]))
    .run(0.5, line([LOCK.pins[4], SHEAR, -1.7], [LOCK.pins[0], SHEAR, -1.7]))
    .run(0.58, (k, v) => v.set(mix(LOCK.pins[0], -5, k), mix(SHEAR, -13.5, smooth(0.7, 1, k)), mix(-1.7, 0, k)))
    .run(0.76, (_, v) => atCam(Math.min(turns, 0.5 + LOCK.grip / Math.PI / 2), v))
    .run(1, (k, v) => v.set(-5, mix(13.5, 17.5, k), mix(-10, -72, k)));

  return {
    root,
    home: { direction: [6.2, 2.7, -8.2], target: [1.55, 2.15, -0.3], size: [6.3, 4.7], apartZoom: 0.55, apartShift: [-1.7, 0.15, 0] },
    footprint: [3.6, 5],
    setPhases(next: Phases) {
      kit.setPhases(next);
      arrange();
    },
    setRunning() {},
    input(control, value) {
      if (control === 'schluessel') {
        if (upright()) outGoal = (1 - value) * LOCK.pull;
        if (outGoal < 1.2) outGoal = 0;
      }
      if (control === 'drehen') {
        // Letting go of a blocked key lets it spring back.
        if (Number.isNaN(value)) {
          if (!free(key, out) || Math.abs(turns - Math.round(turns)) < 0.04) turnGoal = Math.round(turns);
          else turnGoal = turns;
        } else turnGoal = clamp(value, -PLAY, 1 + PLAY);
      }
    },
    value: (control) => (control === 'schluessel' ? 1 - out / LOCK.pull : turns),
    step: (dt) => (riding ? false : step(dt)),
    setExperiment(on) {
      wanted = on ? 'wrong' : 'right';
    },
    pathAt: (s, v) => track.at(s, v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      riding = s !== null;
      if (s === null) {
        // The door is as it was before: locked stays locked.
        if (kept) [turns, turnGoal, out, outGoal] = kept;
        kept = null;
        arrange();
        return;
      }
      kept ??= [turns, Math.round(turns), out, outGoal];
      key = wanted = 'right';
      out = LOCK.pull * (1 - smooth(0.04, 0.3, s));
      if (out < 0.02) out = 0;
      turns = smooth(0.58, 0.9, s);
      arrange();
    },
  };
}

/** Plate in the z-y plane. The outline is given as [z, y]; the plate grows from x = 0 towards -x. */
function plateYZ(outline: Shape, thick: number): BufferGeometry {
  return new ExtrudeGeometry(outline, { depth: thick, bevelEnabled: false, curveSegments: 24 }).rotateY(-Math.PI / 2);
}

/** Half the outline of a profile cylinder from top to bottom as [z, y]: a circle on top of a narrower foot. */
function contour(side: 1 | -1, r: number, half: number, down: number): P2[] {
  const points: P2[] = [];
  const meet = Math.acos(half / r);
  for (let i = 0; i <= 18; i++) {
    const a = Math.PI / 2 - (i / 18) * (Math.PI / 2 + meet);
    points.push([side * Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    points.push([side * half * Math.cos(a), -down + half - half * Math.sin(a)]);
  }
  return points;
}

function round(x: number, r: number): Shape {
  const s = new Shape();
  s.absarc(x, 0, r, 0, Math.PI * 2, false);
  return s;
}
