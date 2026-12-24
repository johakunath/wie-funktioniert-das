import { Group, InstancedMesh, Matrix4, Path, Quaternion, Shape, TorusGeometry, Vector3, type MeshPhysicalMaterial } from 'three';
import { Track, inset, line, shape, type Corner, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix } from '../../engine/opening';
import type { Phases, Sound, ThingModel } from '../../engine/types';
import { ABOVE, DRUM, FIRST, LENGTH, ROPE, TEETH, TICK, WHEEL, calm, face, mesh, minutes, nudge, parked, pull, step as advance, swing, type Clock } from './motion';

const SCALE = 6.6; // one metre in the hall
const MIDDLE = 0.478; // height of the middle of the dial
const DEG = Math.PI / 180;

// Where the wheels sit, seen from the middle of the dial. +x is on the left.
const M = 0.00013; // radius of a wheel is its teeth times five of these
const radius = (teeth: number): number => teeth * M * 5;
const THIRD: P2 = [0.0351, 0.04518];
const ESCAPE: P2 = [0, 0.09036];
const ANCHOR: P2 = [0, ESCAPE[1] + ABOVE];
const CHAIN: P2 = [0.04342, -0.05174];
const SIDE: P2 = [-0.02145, -0.01482]; // the pair of wheels that slows the hour hand down
const towards = (a: P2, b: P2): number => Math.atan2(b[1] - a[1], b[0] - a[0]);
// Depths: near is minus.
const Z = { minute: -0.0545, hour: -0.05, dial: -0.043, slow: -0.0365, front: -0.03, escape: -0.0175, chain: -0.0095, third: -0.0005, great: 0.0085, centre: 0.018, back: 0.03, pendulum: 0.046, wall: 0.068, frame: -0.07 } as const;
// What hangs on the chain.
const LINKS = 64;
const PITCH = 0.0058;
const SHORT = 0.075; // from the chain wheel to the hook of the weight when it is right up

/** Wall clock with a weight on a chain, metres. The case stands on its foot, so that one can walk around it. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, cut } = palette;
  root.scale.setScalar(SCALE);
  const wood = palette.shell('#8A5A36', 0.45, 0, { side: 2, clearcoat: 0.5 });
  const lining = palette.shell('#E9DFCB', 0.75, 0, { side: 2 });
  const grain = palette.solid('#C99A66', 0.7, 0, { side: 2 });
  const enamel = palette.shell('#F7F4EA', 0.35, 0, { side: 2, clearcoat: 0.6 });
  const ink = palette.solid('#23303A', 0.4, 0.3, { side: 2 });
  const plates = palette.shell('#4C585D', 0.45, 0.5, { side: 2 });
  const brass = palette.solid('#C9994A', 0.32, 0.7);
  const brassDark = palette.solid('#96702F', 0.38, 0.75);
  const teal = palette.solid('#2F8C7E', 0.35, 0.3, { clearcoat: 0.5 });
  const yellow = palette.solid('#FFC21F', 0.4, 0, { clearcoat: 0.6 });

  const piece = (part: string | null, apart: P3): Group => {
    const group = kit.piece(part, apart);
    kit.put(group, 0, MIDDLE, 0);
    return group;
  };

  // --- case ------------------------------------------------------------------------------------------------------------------
  const arch = (half: number, low: number, top: number): Corner[] => {
    const points: Corner[] = [[-half, low], [half, low]];
    for (let i = 0; i <= 28; i++) points.push([half * Math.cos((i / 28) * Math.PI), top - half + half * Math.sin((i / 28) * Math.PI)]);
    return points;
  };
  const [outer, inner] = [arch(0.13, -0.425, 0.222), arch(0.116, -0.411, 0.208)];
  const ring = (a: Corner[], b: Corner[]): Shape => {
    const s = shape(a);
    s.holes.push(new Path(shape(b).getPoints()));
    return s;
  };
  const body = piece('gehaeuse', [-0.37, 0, 0.1]);
  const bodyNear = piece('gehaeuse', [0.36, 0, 0.1]);
  kit.plate(ring(outer, inner), Z.wall, wood, body, Z.wall / 2, 0);
  kit.plate(shape(outer), 0.008, wood, body, Z.wall + 0.004, 0.002);
  kit.face(shape(inner), lining, body, Z.wall - 0.0005);
  kit.face(ring(outer, inner), cut, body, -0.0004);
  kit.face(ring(inset(outer, 0.0024), inset(inner, -0.0024)), grain, body, -0.0011);
  kit.plate(ring(outer, inner), -Z.frame, wood, bodyNear, Z.frame / 2, 0);
  kit.plate(ring(arch(0.138, -0.433, 0.23), arch(0.1125, -0.402, 0.2045)), 0.012, wood, bodyNear, Z.frame - 0.006, 0.003);
  for (const [group, s] of [[body, 1], [bodyNear, -1]] as const) {
    kit.box([0.3, 0.022, 0.084], wood, group, [0, -0.438, s * 0.042], 0.003);
    kit.box([0.33, 0.026, 0.092], wood, group, [0, -0.462, s * 0.046], 0.004);
  }
  kit.lid(bodyNear, [0, 0, -0.16]);

  // --- dial and hands ----------------------------------------------------------------------------------------------------------------
  const mask = piece('zifferblatt', [0.36, 0.02, -0.06]);
  const board: Corner[] = [];
  for (let i = 0; i <= 28; i++) board.push([0.1155 * Math.cos((i / 28) * Math.PI), 0.092 + 0.1155 * Math.sin((i / 28) * Math.PI)]);
  board.push([-0.1155, -0.114], [0.1155, -0.114]);
  kit.plate(shape(board), 0.003, enamel, mask, Z.dial + 0.002, 0.0006);
  kit.turned('z', [[-0.004, 0.1065], [-0.006, 0.1085], [-0.004, 0.1105], [0, 0.1105], [0, 0.1065]], brass, mask, [0, 0, Z.dial], 72);
  for (let k = 0; k < 60; k++) {
    const a = (k * 6 + 90) * DEG;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const big = k % 15 === 0;
    const long = k % 5 ? 0.0042 : big ? 0.023 : 0.016;
    kit.box([long, k % 5 ? 0.0011 : big ? 0.0055 : 0.0038, 0.0012], ink, mask, [c * (0.102 - long / 2), s * (0.102 - long / 2), Z.dial - 0.0005], 0, [0, 0, a]);
  }
  // Only the hands stay when the clock is cut open: behind the dial is what makes them turn.
  kit.lid(mask, [0, 0, -0.12]);
  const hand = (long: number, wide: number, group: Group, z: number): void => {
    kit.plate(shape([[-wide, -long * 0.18], [wide, -long * 0.18], [wide * 0.75, long * 0.72], [0, long], [-wide * 0.75, long * 0.72]]), 0.0016, ink, group, z, 0.0003);
    kit.bar('z', wide * 2.1, 0.0022, ink, group, [0, 0, z], 28);
  };
  const minuteHand = piece('zeiger', [0.36, 0.02, -0.15]);
  hand(0.092, 0.0027, minuteHand, Z.minute);
  kit.bar('z', 0.0032, 0.003, brass, minuteHand, [0, 0, Z.minute - 0.002], 20);
  const hourHand = piece('zeiger', [0.36, 0.02, -0.12]);
  hand(0.061, 0.0042, hourHand, Z.hour);

  // --- plates that hold the axles ----------------------------------------------------------------------------------------------------------
  const spots: P2[] = [[0, 0], THIRD, ESCAPE, ANCHOR, CHAIN];
  const frame: Corner[] = [[-0.036, -0.108, 0.014], [0.078, -0.108, 0.014], [0.078, 0.066, 0.024], [0.024, 0.166, 0.014], [-0.024, 0.166, 0.014], [-0.062, 0.066, 0.024], [-0.062, -0.026, 0.024]];
  const front = piece('platine', [-0.37, 0, -0.1]);
  kit.plate(shape(frame), 0.0026, plates, front, Z.front, 0.0005);
  kit.lid(front, [0, 0, -0.09]);
  const back = piece('platine', [-0.37, 0, 0.0]);
  kit.plate(shape(frame), 0.0026, plates, back, Z.back, 0.0005);
  for (const [x, y] of spots) kit.bar('z', 0.0048, 0.0034, brassDark, back, [x, y, Z.back - 0.0008], 22);
  for (const [x, y] of [[-0.028, -0.1], [0.07, -0.1], [0.017, 0.159], [-0.017, 0.159], [-0.054, 0.05]]) kit.bar('z', 0.0032, Z.back - Z.front, brassDark, back, [x, y, (Z.back + Z.front) / 2], 16);
  for (const [x, y] of [[-0.05, 0.02], [0.066, 0.02]]) kit.box([0.012, 0.016, Z.wall - Z.back], steelDark, back, [x, y, (Z.wall + Z.back) / 2], 0.002);

  // --- wheels -----------------------------------------------------------------------------------------------------------------------------------
  const spokes = (r: number, hub: number, arms: number): Path[] =>
    Array.from({ length: arms }, (_, k) => {
      const [a, b] = [(k / arms) * Math.PI * 2, ((k + 1) / arms) * Math.PI * 2];
      const hole = new Path();
      const edge = (rad: number, from: number, to: number, n: number): void => {
        for (let i = 0; i <= n; i++) {
          const w = mix(from, to, i / n);
          const p = [Math.cos(w) * rad, Math.sin(w) * rad] as const;
          if (hole.curves.length || hole.currentPoint.lengthSq()) hole.lineTo(...p);
          else hole.moveTo(...p);
        }
      };
      const [o, i] = [0.0021 / r, 0.0024 / hub];
      edge(r, a + o, b - o, 12);
      edge(hub, b - i, a + i, 5);
      hole.closePath();
      return hole;
    });
  /** One tooth points to angle 0. The gaps are as deep as teeth of the same size need. */
  const gear = (teeth: number, arms = 0): Shape => {
    const r = radius(teeth);
    const [top, low] = [r + M * 9, r - M * 11.5];
    const s = new Shape();
    for (let k = 0; k < teeth; k++) {
      for (const [part, rad] of [[-0.27, low], [-0.21, r], [-0.09, top], [0.09, top], [0.21, r], [0.27, low]]) {
        const a = ((k + part) / teeth) * Math.PI * 2;
        if (k || part > -0.27) s.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else s.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
    }
    s.closePath();
    if (arms) s.holes.push(...spokes(r * 0.84, 0.0072, arms));
    return s;
  };
  const wheel = (part: string, apart: P3, teeth: number, z: number, axle: [number, number], material: MeshPhysicalMaterial = brass, thick = 0.003): Group => {
    const group = kit.piece(part, apart);
    kit.plate(gear(teeth, 5), thick, material, group, z, 0);
    kit.bar('z', 0.0068, thick + 0.0024, brassDark, group, [0, 0, z], 24);
    kit.bar('z', 0.0023, axle[1] - axle[0], steel, group, [0, 0, (axle[0] + axle[1]) / 2], 16);
    return group;
  };
  const pinion = (group: Group, z: number, thick = 0.007): void => void kit.plate(gear(TEETH.pinion), thick, steel, group, z, 0);

  const great = wheel('grosses-rad', [0.02, -0.06, -0.04], TEETH.great, Z.great, [Z.front, Z.back]);
  const centre = wheel('minutenrad', [-0.075, -0.03, -0.04], TEETH.centre, Z.centre, [Z.minute, Z.back]);
  pinion(centre, Z.great);
  const third = wheel('zwischenrad', [0.02, 0.07, -0.04], TEETH.third, Z.third, [Z.front, Z.back]);
  pinion(third, Z.centre);
  const escape = kit.piece('ankerrad', [-0.09, 0.03, -0.06]);
  const teeth = new Shape();
  for (let k = 0; k < TEETH.escape; k++) {
    const at = (deg: number, r: number): [number, number] => [Math.cos(k * 2 * TICK + deg * DEG) * r, Math.sin(k * 2 * TICK + deg * DEG) * r];
    if (k) teeth.lineTo(...at(-6.4, WHEEL * 0.8));
    else teeth.moveTo(...at(-6.4, WHEEL * 0.8));
    teeth.lineTo(...at(-0.9, WHEEL));
    teeth.lineTo(...at(0, WHEEL));
    teeth.lineTo(...at(-2.0, WHEEL * 0.8));
  }
  teeth.closePath();
  teeth.holes.push(...spokes(WHEEL * 0.66, 0.0062, 4));
  kit.plate(teeth, 0.0036, teal, escape, Z.escape, 0);
  kit.bar('z', 0.0068, 0.0056, brassDark, escape, [0, 0, Z.escape], 24);
  kit.bar('z', 0.0023, Z.back - Z.front, steel, escape, [0, 0, 0], 16);
  pinion(escape, Z.third);

  // The pair behind the dial that makes the hour hand twelve times slower.
  const cannon = kit.piece('zeigerwerk', [-0.155, 0.02, -0.06]);
  kit.plate(gear(TEETH.cannon), 0.0036, steel, cannon, Z.slow + 0.002, 0);
  const slow = kit.piece('zeigerwerk', [-0.135, -0.04, -0.06]);
  kit.plate(gear(TEETH.minute), 0.0018, brass, slow, Z.slow + 0.002, 0);
  kit.plate(gear(TEETH.pinion), 0.0044, steel, slow, Z.slow - 0.0012, 0);
  kit.bar('z', 0.0018, 0.012, steel, slow, [0, 0, Z.slow], 14);
  const hourWheel = kit.piece('zeigerwerk', [-0.155, -0.115, -0.06]);
  kit.plate(gear(TEETH.hour), 0.0018, brass, hourWheel, Z.slow - 0.002, 0);
  kit.bar('z', 0.0042, Z.slow - Z.hour, brassDark, hourWheel, [0, 0, (Z.slow + Z.hour) / 2], 18);

  // --- anchor and pendulum ----------------------------------------------------------------------------------------------------------------------
  const anchor = kit.piece('anker', [-0.09, 0.05, -0.08]);
  const polar = (r: number, a: number): P2 => [Math.cos(a) * r, Math.sin(a) * r];
  const arc = (from: P2, up: number, n = 5): P2[] => {
    const [r, a] = [Math.hypot(...from), Math.atan2(from[1], from[0])];
    return Array.from({ length: n + 1 }, (_, i) => polar(r, a + (up * i) / n));
  };
  const [left, right] = [face(0), face(1)];
  const lean = 19 * DEG;
  const outline: P2[] = [
    ...arc(left[0], lean), [0.018, 0.0052], [0.008, 0.0108], [-0.008, 0.0108], [-0.018, 0.0052],
    ...arc(right[right.length - 1], -lean).reverse(), ...[...right].reverse().slice(1, -1), ...arc(right[0], -lean),
    [-0.009, -0.0076], [0, -0.0096], [0.009, -0.0076],
    ...arc(left[left.length - 1], lean).reverse(), ...[...left].reverse().slice(1, -1),
  ];
  kit.plate(shape(outline), 0.0062, yellow, anchor, Z.escape, 0);
  kit.bar('z', 0.0066, 0.009, brassDark, anchor, [0, 0, Z.escape], 24);
  const axle = kit.piece('anker', [-0.09, 0.05, -0.08]);
  kit.bar('z', 0.0026, Z.pendulum - Z.front + 0.004, steel, axle, [0, 0, (Z.pendulum + Z.front) / 2], 16);
  const rod = kit.piece('pendel', [-0.2, 0, -0.02]);
  kit.box([0.0062, 0.53, 0.003], grain, rod, [0, -0.255, Z.pendulum], 0.0008);
  kit.bar('z', 0.0062, 0.0056, brassDark, rod, [0, 0, Z.pendulum], 22);
  const disc = kit.piece('scheibe', [-0.2, 0, -0.02]);
  kit.turned('z', [[-0.0085, 0], [-0.0078, 0.012], [-0.004, 0.034], [-0.0006, 0.042], [0.0006, 0.042], [0.004, 0.034], [0.0078, 0.012], [0.0085, 0]], brass, disc, [0, 0, Z.pendulum], 64);
  kit.bar('z', 0.0055, 0.004, yellow, disc, [0, 0, Z.pendulum - 0.0088], 24);
  kit.box([0.013, 0.007, 0.007], steelDark, disc, [0, -0.0455, Z.pendulum], 0.001);

  // --- chain and weight ------------------------------------------------------------------------------------------------------------------------------
  const sprocket = kit.piece('kettenrad', [0.1, -0.02, -0.02]);
  kit.bar('z', DRUM - 0.0028, 0.005, steelDark, sprocket, [0, 0, Z.chain], 30);
  for (const s of [-1, 1]) kit.bar('z', DRUM + 0.0026, 0.0014, brass, sprocket, [0, 0, Z.chain + s * 0.0036], 36);
  for (let k = 0; k < 9; k++) kit.box([0.004, 0.0022, 0.0026], steelDark, sprocket, [...polar(DRUM - 0.001, (k / 9) * Math.PI * 2), Z.chain], 0, [0, 0, (k / 9) * Math.PI * 2]);
  for (let k = 0; k < 6; k++) kit.bar('z', 0.0011, 0.001, steelDark, sprocket, [...polar(DRUM * 0.62, (k / 6) * Math.PI * 2), Z.chain - 0.0046], 10);
  const weight = kit.piece('gewicht', [0.1, -0.02, -0.02]);
  kit.turned('y', [[-0.098, 0], [-0.098, 0.004], [-0.092, 0.011], [-0.089, 0.0155], [-0.019, 0.0155], [-0.016, 0.011], [-0.011, 0.0035], [-0.0075, 0.0035], [-0.0075, 0]], brass, weight, [0, 0, 0], 40);
  for (const y of [-0.083, -0.025]) kit.turned('y', [[y, 0.0156], [y, 0.0163], [y + 0.003, 0.0163], [y + 0.003, 0.0156]], brassDark, weight, [0, 0, 0], 40);
  kit.add(new TorusGeometry(0.0034, 0.0009, 8, 18), steel, weight, [0, -0.004, 0]);
  const grip = kit.piece('kette', [0.1, -0.02, -0.02]);
  kit.add(new TorusGeometry(0.0062, 0.0012, 10, 26), yellow, grip, [0, -0.007, 0]);

  kit.bake();

  const chainPiece = kit.piece('kette', [0.1, -0.02, -0.02]);
  const link = new TorusGeometry(0.0021, 0.00055, 6, 12).scale(1, 1.75, 1);
  const links = new InstancedMesh(link, steel, LINKS);
  links.frustumCulled = false;
  chainPiece.add(links);

  // --- state -------------------------------------------------------------------------------------------------------------------------------------------------
  let clock: Clock = parked();
  let hand1 = { held: false, length: LENGTH.right as number, missing: false };
  let on = false;
  let riding = false;
  /** Seconds since somebody worked the clock: the ticking gets quiet again. */
  let heard = 99;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  const [flat, across] = [new Quaternion(), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)];
  const tilt = new Quaternion();
  const m = new Matrix4();
  const [at, one] = [new Vector3(), new Vector3(1, 1, 1)];
  const forwards = new Vector3(0, 0, 1);
  const weightAt = (): number => CHAIN[1] - SHORT - (ROPE - clock.rope);

  const arrange = (): void => {
    const y0 = MIDDLE;
    const put = (group: Group, [x, y]: P2, turn = 0): void => kit.put(group, x, y0 + y, 0, turn);
    const turnEscape = clock.wheel + FIRST;
    const turnThird = mesh(TEETH.pinion, turnEscape, towards(ESCAPE, THIRD), TEETH.third);
    const turnCentre = mesh(TEETH.pinion, turnThird, towards(THIRD, [0, 0]), TEETH.centre);
    const turnGreat = mesh(TEETH.pinion, turnCentre, towards([0, 0], CHAIN), TEETH.great);
    put(escape, ESCAPE, turnEscape);
    put(third, THIRD, turnThird);
    put(centre, [0, 0], turnCentre);
    put(great, CHAIN, turnGreat);
    const minute = minutes(clock);
    // Eight minutes past ten when the page opens.
    kit.put(minuteHand, 0, y0, 0, 8 * 6 * DEG + minute);
    kit.put(hourHand, 0, y0, 0, (10 + 8 / 60) * 30 * DEG + minute / 12);
    put(cannon, [0, 0], minute);
    const turnSlow = mesh(TEETH.cannon, minute, towards([0, 0], SIDE), TEETH.minute);
    put(slow, SIDE, turnSlow);
    put(hourWheel, [0, 0], mesh(TEETH.pinion, turnSlow, towards(SIDE, [0, 0]), TEETH.hour));

    const [lift, aside] = [clock.out * 0.012, clock.out];
    put(axle, ANCHOR, clock.angle);
    kit.put(anchor, ANCHOR[0], y0 + ANCHOR[1] + lift + aside * 0.034, -aside * 0.062, clock.angle * (1 - aside));
    put(rod, ANCHOR, clock.angle);
    const [bx, by] = [Math.sin(clock.angle) * clock.length, -Math.cos(clock.angle) * clock.length];
    put(disc, [ANCHOR[0] + bx, ANCHOR[1] + by], clock.angle);

    // The chain wheel goes along with the big wheel, and turns back alone when somebody pulls.
    const low = weightAt();
    put(sprocket, CHAIN, (low - CHAIN[1]) / DRUM);
    kit.put(weight, CHAIN[0] + DRUM, y0 + low, Z.chain);
    const [up, round] = [CHAIN[1] - low, Math.PI * DRUM];
    const all = (LINKS - 1) * PITCH;
    kit.put(grip, CHAIN[0] - DRUM, y0 + CHAIN[1] - (all - up - round), Z.chain);
    kit.put(chainPiece, 0, y0, 0);
    for (let i = 0; i < LINKS; i++) {
      const s = i * PITCH;
      let turn = 0;
      if (s < up) at.set(CHAIN[0] + DRUM, low + s, Z.chain);
      else if (s < up + round) {
        turn = (s - up) / DRUM;
        at.set(CHAIN[0] + Math.cos(turn) * DRUM, CHAIN[1] + Math.sin(turn) * DRUM, Z.chain);
      } else at.set(CHAIN[0] - DRUM, CHAIN[1] - (s - up - round), Z.chain);
      tilt.setFromAxisAngle(forwards, turn).multiply(i % 2 ? across : flat);
      links.setMatrixAt(i, m.compose(at, tilt, one));
    }
    links.instanceMatrix.needsUpdate = true;
    kit.setPhases(phases);
  };

  const step = (dt: number): boolean => {
    const before = clock;
    clock = advance(clock, dt, hand1);
    heard += dt;
    if (calm(before, clock)) return false;
    arrange();
    return true;
  };

  arrange();

  // --- ride: the pull of the weight, from wheel to wheel ------------------------------------------------------------------------------------------------------------
  const flatLine = (a: P2, za: number, b: P2, zb: number) => line([a[0], MIDDLE + a[1], za], [b[0], MIDDLE + b[1], zb]);
  /** Around the rim of a wheel, from one direction to another. */
  const rim = (c: P2, r: number, z: number, from: number, to: number) => (t: number, v: Vector3): Vector3 => v.set(c[0] + Math.cos(mix(from, to, t)) * r, MIDDLE + c[1] + Math.sin(mix(from, to, t)) * r, z);
  const toCentre = towards(CHAIN, [0, 0]);
  const toThird = towards([0, 0], THIRD);
  const toEscape = towards(THIRD, ESCAPE);
  const edge = (c: P2, r: number, a: number): P2 => [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  const contact: P2 = [ESCAPE[0] + Math.cos(Math.PI / 4) * WHEEL, ESCAPE[1] + Math.sin(Math.PI / 4) * WHEEL];
  const start: P2 = [CHAIN[0] + DRUM, 0];
  const track = new Track()
    .run(0.14, (t, v) => v.set(start[0], MIDDLE + mix(weightAt() - 0.05, CHAIN[1], t), Z.chain - 0.004))
    .run(0.2, flatLine([start[0], CHAIN[1]], Z.chain - 0.004, edge(CHAIN, 0.06, 0), Z.great - 0.004))
    .run(0.3, rim(CHAIN, 0.06, Z.great - 0.004, 0, toCentre))
    .run(0.34, flatLine(edge(CHAIN, 0.06, toCentre), Z.great - 0.004, [0, 0], Z.centre - 0.004))
    .run(0.4, flatLine([0, 0], Z.centre - 0.004, edge([0, 0], 0.05, toThird - 1.2), Z.centre - 0.004))
    .run(0.47, rim([0, 0], 0.05, Z.centre - 0.004, toThird - 1.2, toThird))
    .run(0.5, flatLine(edge([0, 0], 0.05, toThird), Z.centre - 0.004, THIRD, Z.third - 0.004))
    .run(0.54, flatLine(THIRD, Z.third - 0.004, edge(THIRD, 0.05, toEscape + 1.2), Z.third - 0.004))
    .run(0.6, rim(THIRD, 0.05, Z.third - 0.004, toEscape + 1.2, toEscape))
    .run(0.65, flatLine(edge(THIRD, 0.05, toEscape), Z.third - 0.004, ESCAPE, Z.escape - 0.004))
    .run(0.72, flatLine(ESCAPE, Z.escape - 0.004, contact, Z.escape - 0.005))
    .run(0.8, flatLine(contact, Z.escape - 0.005, ANCHOR, Z.escape - 0.006))
    .run(0.86, flatLine(ANCHOR, Z.escape - 0.006, ANCHOR, Z.pendulum - 0.006))
    .run(1, (t, v) => v.set(ANCHOR[0] + Math.sin(clock.angle) * clock.length * t, MIDDLE + ANCHOR[1] - Math.cos(clock.angle) * clock.length * t, Z.pendulum - 0.006 - 0.004 * t));

  const work = (): void => {
    if (on) heard = 0;
  };

  return {
    root,
    home: { direction: [-2.2, 1.4, -8], target: [0, 2.3, 0], size: [5.2, 4.85], apartZoom: 0.3, apartShift: [0.1, 0.1, 0] },
    footprint: [1.5, 0.9],
    setPhases(next: Phases) {
      phases = next;
      arrange();
    },
    setRunning(now) {
      on = now;
      if (!now) hand1 = { ...hand1, held: true };
      heard = 99;
    },
    input(control, value) {
      if (control === 'scheibe') {
        const length = mix(LENGTH.short, LENGTH.long, clamp(value));
        if (Math.abs(length - hand1.length) > 0.002) work();
        hand1 = { ...hand1, length };
      }
      if (value < 0.5) return;
      if (control === 'pendel') {
        work();
        // Swinging: hold it. Hanging still: give it a push.
        if (!hand1.held && swing(clock) > 1.8 * DEG) hand1 = { ...hand1, held: true };
        else {
          hand1 = { ...hand1, held: false };
          clock = nudge(clock);
        }
      }
      if (control === 'kette') {
        work();
        clock = pull(clock);
      }
    },
    value: (control) => (control === 'scheibe' ? (hand1.length - LENGTH.short) / (LENGTH.long - LENGTH.short) : 0),
    step,
    setExperiment(missing) {
      hand1 = { ...hand1, missing, held: false };
      if (missing) heard = 0;
      // It should be seen going again as before.
      if (swing(clock) < 3 * DEG) clock = nudge(clock);
    },
    pathAt: (s, v) => track.at(s, v).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (riding === (s !== null)) return;
      riding = s !== null;
      heard = 99;
      hand1 = { ...hand1, missing: false, held: !riding && !on };
      if (riding) {
        // A missing anchor comes back the usual way, so that it catches the racing wheel.
        clock = { ...clock, rope: Math.max(clock.rope, ROPE * 0.55) };
        if (swing(clock) < 4 * DEG) clock = nudge(clock);
      }
      arrange();
    },
    sound(): Sound {
      const loud = clamp((13 - heard) / 6);
      const racing = clamp(clock.race / 100);
      return { tones: [], hiss: loud * racing * 0.35, knock: { count: racing > 0 ? 0 : clock.ticks, hz: clock.ticks % 2 ? 1750 : 2250, power: racing > 0 ? 0 : loud } };
    },
  };
}
