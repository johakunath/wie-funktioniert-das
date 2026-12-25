import { BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type MeshPhysicalMaterial } from 'three';
import { shape, type Kit, type P2, type P3 } from '../../engine/kit';
import { clamp, mix, smooth } from '../../engine/opening';
import type { Phases, ThingModel } from '../../engine/types';
import { BEAR, CROWN, FALL, GUIDE, HINGE, JOINT, OPEN, POINTS, RIB, RIBS, RIDE, Rain, SHUT, Umbrella, WIDE, fold, ray, ribs, rideSlider, share } from './motion';

const SCALE = 0.041;
const TUBE = 1.7;
const BORE = 1.34;
/** The spring hangs from here. */
const HOOK = 86.5;
const HANDLE = { top: 29.5, low: 5, r: 3.6 };
const BUTTON = 20.5;
const PIVOT = 24.2;
const ACROSS = 32;
const UP = new Vector3(0, 1, 0);

/** An umbrella for a grown-up, standing upright in a base. Centimetres. A teddy sits below. */
export function create(kit: Kit): ThingModel {
  const { palette, root } = kit;
  const { steel, steelDark, black, cut } = palette;
  root.scale.setScalar(SCALE);
  // Light shines through the cloth, so its inside is not dark.
  const cloth = ['#F4BE3A', '#EE9F2B'].map((c) => [palette.shell(c, 0.72, 0, { sheen: 0.5 }), palette.shell(c, 0.85, 0, { side: BackSide, emissive: c, emissiveIntensity: 0.42 })]);
  const wood = palette.shell('#8A5A36', 0.45, 0, { clearcoat: 0.6, side: DoubleSide });
  const tube = palette.shell('#8D989C', 0.32, 0.8, { side: DoubleSide });
  const dark = palette.solid('#2F3639', 0.5, 0.1);
  const plastic = palette.solid('#3E474A', 0.42, 0, { side: DoubleSide });
  const teal = palette.solid('#2F8A82', 0.4, 0, { clearcoat: 0.5 });
  const brass = palette.solid('#DDB053', 0.34, 0.55);
  const copper = palette.solid('#D98A3C', 0.32, 0.55);
  const stone = palette.solid('#7F8784', 0.85);
  const fur = palette.solid('#B27A45', 0.95, 0, { sheen: 0.6 });
  const pale = palette.solid('#E3C79C', 0.9);
  const scarf = palette.solid('#4E8F62', 0.85);
  const piece = kit.piece.bind(kit);
  const moving = (mesh: Mesh): Mesh => {
    mesh.userData.moves = true;
    return mesh;
  };

  // --- base --------------------------------------------------------------------------------------------------------------------------------------------------------
  const base = piece('staender');
  kit.turned('y', [[0, 0], [0, 13.5], [0.6, 14.2], [1.8, 14.2], [2.6, 13.2], [3.1, 6.2], [3.6, 5.4], [7.6, 5], [8.2, 4.6], [8.2, 3.7], [3, 3.7], [3, 0]], stone, base, [0, 0, 0], 64);
  kit.turned('y', [[-0.02, 14.1], [0.5, 14.5], [0.9, 14.5], [1.1, 14.1]], black, base, [0, 0, 0], 64);

  // --- handle: button and hook ----------------------------------------------------------------------------------------------------------------------------------------------
  const { top: TOP, low: LOW, r: R } = HANDLE;
  const [grip, gripNear] = [piece('griff', [0, 0, 6]), piece('griff', [-14, 0, -20])];
  // On the left there is a chamber for the hook, at the top the slider dips in.
  const wall: P2[] = [[LOW, 1.74], [LOW, R - 0.5], [LOW + 0.6, R], [TOP - 0.5, R], [TOP, R - 0.25], [TOP, 2.8], [TOP - 5.6, 2.8], [TOP - 5.6, 1.74]];
  kit.halves(wall, wood, grip, gripNear, null, 40, 'y');
  kit.face(shape(wall.map(([y, r]): P2 => [-r, y])), cut, grip);
  kit.face(shape([[1.74, LOW], [R - 0.5, LOW], [R, LOW + 0.6], [R, BUTTON - 1.3], [1.95, BUTTON - 1.3], [1.95, BUTTON - 2.2], [1.74, BUTTON - 2.2]]), cut, grip);
  kit.face(shape([[3.15, BUTTON + 1.3], [R, BUTTON + 1.3], [R, TOP - 0.5], [R - 0.25, TOP], [3.15, TOP]]), cut, grip);
  // The chamber itself is dark.
  kit.face(shape([[1.74, BUTTON - 1.3], [3.15, BUTTON - 1.3], [3.15, TOP], [1.74, TOP]]), dark, grip, 0.7);
  const button = piece('knopf', [7, 0, 0]);
  kit.bar('x', 1.15, 1.6, teal, button, [0.8, 0, 0], 28);
  kit.turned('x', [[1.6, 1.15], [1.9, 1.0], [2.02, 0.6], [2.04, 0]], teal, button, [0, 0, 0], 28);
  kit.bar('x', 0.34, 0.9, steel, button, [-0.35, 0, 0], 14);
  const latch = piece('haken', [4, 4, 0]);
  kit.bar('z', 0.3, 1.1, steel, latch, [0, 0, 0], 18);
  kit.plate(shape([[-0.24, BUTTON - PIVOT - 0.5, 0.1], [0.24, BUTTON - PIVOT - 0.5, 0.1], [0.26, 4.0, 0.1], [-0.55, 4.0, 0.25], [-0.55, 3.45, 0.05], [-0.2, 3.35, 0.05]]), 0.9, copper, latch, 0, 0.05);

  // --- stick with the spring ----------------------------------------------------------------------------------------------------------------------------------------------------
  const [stick, stickNear] = [piece('stock', [0, 0, 6]), piece('stock', [-9, 0, -18])];
  const pipe: P2[] = [[LOW + 1, BORE], [LOW + 1, TUBE], [CROWN - 0.5, TUBE], [CROWN - 0.5, BORE]];
  kit.halves(pipe, tube, stick, stickNear, cut, 32, 'y');
  // The slot for the pin.
  const [slotLow, slotHigh] = [CROWN - SHUT - 1, CROWN - OPEN + 1];
  for (const s of [-1, 1]) kit.face(shape([[s * BORE, slotLow], [s * TUBE, slotLow], [s * TUBE, slotHigh], [s * BORE, slotHigh]]), dark, stick, -0.012);
  for (const s of [-1, 1]) for (const [z, group] of [[0.02, stick], [-0.02, stickNear]] as const) kit.box([0.08, slotHigh - slotLow, 0.36], black, group, [s * TUBE, (slotLow + slotHigh) / 2, z + Math.sign(z) * 0.18], 0);
  const hook = piece('feder', [11, 0, -4]);
  kit.bar('y', BORE - 0.04, 1.6, steelDark, hook, [0, HOOK + 1.2, 0], 24);
  const wire = 0.21;
  const COILS = 30;
  const COIL = 0.96;
  const unit = new TubeGeometry(new CatmullRomCurve3(Array.from({ length: COILS * 10 + 1 }, (_, i) => new Vector3(Math.cos((i / 10) * 2 * Math.PI) * COIL, i * 10, Math.sin((i / 10) * 2 * Math.PI) * COIL))), COILS * 10, wire, 6);
  const spring = moving(kit.add(unit, copper, hook));
  // Every point of the wire belongs to a place along the spring.
  const wound = unit.getAttribute('position') as BufferAttribute;
  const [places, lifts] = [new Float32Array(wound.count), new Float32Array(wound.count)];
  for (let i = 0; i < wound.count; i++) {
    const n = Math.floor(i / 7);
    const angle = (i % 7) / 6;
    places[i] = n / (COILS * 10);
    // The wire is round: up and down by its radius, in and out as the tube was made.
    lifts[i] = Math.sin(angle * 2 * Math.PI) * wire;
    const turn = (n / 10) * 2 * Math.PI;
    const r = COIL + Math.cos(angle * 2 * Math.PI) * wire;
    wound.setXYZ(i, Math.cos(turn) * r, 0, Math.sin(turn) * r);
  }
  spring.frustumCulled = false;

  // --- slider ----------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const [slider, sliderNear] = [piece('schieber', [0, -7, 0]), piece('schieber', [-7, -7, -20])];
  const sleeve: P2[] = [[-6.6, TUBE + 0.07], [-6.6, 2.35], [-6.2, 2.5], [-5.6, 2.5], [-5.6, 2.05], [-4.7, 2.05], [-4.7, 2.5], [-1.4, 2.5], [-1.0, 2.95], [-0.5, 2.95], [-0.5, 2.5], [0.5, 2.5], [0.5, 2.95], [1.0, 2.95], [1.3, 2.5], [1.3, TUBE + 0.07]];
  kit.halves(sleeve, plastic, slider, sliderNear, cut, 40, 'y');
  const plug = piece('schieber', [0, -7, 0]);
  kit.bar('y', BORE - 0.05, 1.7, brass, plug, [0, 0, 0], 24);
  kit.bar('x', 0.34, 4.5, steel, plug, [0, 0, -0.1], 14);

  // --- crown -------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const crown = piece('krone', [0, 30, 0]);
  kit.turned('y', [[-1.0, TUBE], [-1.0, 2.35], [-0.45, 2.35], [-0.45, 1.95], [0.45, 1.95], [0.45, 2.35], [0.95, 2.35], [1.05, TUBE]], plastic, crown, [0, CROWN, 0], 40);
  kit.turned('y', [[1.0, 0], [1.0, 3.5], [1.25, 3.55], [1.65, 2.9], [2.0, 1.35], [2.6, 0.95], [7.2, 0.6], [7.5, 0.4], [7.6, 0]], dark, crown, [0, CROWN, 0], 40);
  kit.turned('y', [[2.5, 1.0], [2.55, 1.2], [3.05, 1.15], [3.1, 0.8]], brass, crown, [0, CROWN, 0], 32);

  // --- ribs, struts, cloth --------------------------------------------------------------------------------------------------------------------------------------------------------------
  const bones = piece('schiene', [0, 13, 0]);
  const SIDES = 6;
  const strip = (): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(POINTS * (SIDES + 1) * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(POINTS * (SIDES + 1) * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++)
      for (let j = 0; j < SIDES; j++) {
        const [a, b, c, e] = [i * (SIDES + 1) + j, i * (SIDES + 1) + j + 1, (i + 1) * (SIDES + 1) + j, (i + 1) * (SIDES + 1) + j + 1];
        index.push(a, c, b, b, c, e);
      }
    g.setIndex(index);
    return g;
  };
  const rods = Array.from({ length: RIBS }, () => moving(kit.add(strip(), steelDark, bones)));
  const tips = Array.from({ length: RIBS }, () => moving(kit.add(new SphereGeometry(0.62, 16, 12), dark, bones)));
  const arms = piece('strebe', [0, 0, 0]);
  const props = Array.from({ length: RIBS }, () => moving(kit.add(new CylinderGeometry(0.3, 0.3, 1, 10), steel, arms)));
  const joints = Array.from({ length: RIBS }, () => moving(kit.add(new CylinderGeometry(0.42, 0.42, 1.1, 14).rotateX(Math.PI / 2), brass, arms)));

  const [roof, roofNear] = [piece('tuch', [0, 24, 14]), piece('tuch', [0, 30, -46])];
  const panel = (): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(POINTS * (ACROSS + 1) * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < POINTS - 1; i++)
      for (let j = 0; j < ACROSS; j++) {
        const [a, b, c, e] = [i * (ACROSS + 1) + j, i * (ACROSS + 1) + j + 1, (i + 1) * (ACROSS + 1) + j, (i + 1) * (ACROSS + 1) + j + 1];
        // Each square is folded along the spare cloth's own spiral, or the wrapped folds get teeth.
        if (j < ACROSS / 2) index.push(a, b, c, b, e, c);
        else index.push(a, b, e, a, e, c);
      }
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  // The first four panels lie behind the stick, the others in front of it.
  const panels = Array.from({ length: RIBS }, (_, i) => {
    const geometry = panel();
    for (const skin of cloth[i % 2]) {
      const mesh = moving(kit.add(geometry, skin, i < RIBS / 2 ? roof : roofNear));
      mesh.receiveShadow = false;
      mesh.castShadow = skin === cloth[i % 2][0];
      mesh.frustumCulled = false;
    }
    return geometry;
  });
  for (const m of rods) m.frustumCulled = false;

  // --- teddy ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const teddy = piece('teddy', [-16, 0, -6]);
  const [bx, bz] = [BEAR.x, BEAR.z];
  const b = (x: number, y: number, z: number): P3 => [bx + x, y, bz + z];
  kit.ball(5.2, fur, teddy, b(0, 5.6, 0), [1, 1.08, 0.92]);
  kit.ball(3.7, pale, teddy, b(0.1, 5.5, -1.7), [0.95, 1.05, 0.9]);
  kit.ball(4.2, fur, teddy, b(0, 14, -0.3), [1.04, 0.96, 0.98]);
  kit.ball(1.9, pale, teddy, b(0.1, 13.1, -3.6), [1.1, 0.85, 0.9]);
  kit.ball(0.55, black, teddy, b(0.1, 13.7, -5.2), [1.3, 0.9, 0.8]);
  for (const s of [-1, 1]) {
    kit.ball(1.6, fur, teddy, b(s * 3.3, 17.3, 0), [1, 1, 0.6]);
    kit.ball(1.0, pale, teddy, b(s * 3.3, 17.3, -0.65), [1, 1, 0.5]);
    kit.ball(0.48, black, teddy, b(s * 1.55, 15.1, -3.95));
    kit.ball(2.0, fur, teddy, b(s * 4.7, 7.4, -2.0), [0.85, 1.6, 0.9]).rotation.set(0.5, 0, s * 0.45);
    kit.ball(2.1, fur, teddy, b(s * 3.1, 2.2, -5.2), [0.95, 0.95, 1.7]);
    kit.ball(1.5, pale, teddy, b(s * 3.2, 2.3, -8.3), [0.95, 1, 0.4]);
  }
  kit.add(new TorusGeometry(2.75, 0.75, 12, 36), scarf, teddy, b(0, 10.5, -0.2), [Math.PI / 2, 0, 0]);
  kit.box([1.7, 4.2, 0.7], scarf, teddy, b(1.5, 8.7, -4.3), 0.3, [0.12, 0, 0.12]);

  for (const g of [gripNear, stickNear, sliderNear]) kit.lid(g, [0, 0, -9]);
  kit.lid(roofNear, [0, 7, -16]);
  kit.bake();

  // --- rain and wind --------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const DROPS = 230;
  const weather = piece(null);
  const flock = (count: number, material: MeshPhysicalMaterial): InstancedMesh => {
    const mesh = new InstancedMesh(new SphereGeometry(1, 7, 6), material, count);
    mesh.userData.moves = true;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.raycast = () => {};
    mesh.frustumCulled = false;
    mesh.visible = false;
    weather.add(mesh);
    return mesh;
  };
  const water = palette.solid('#7FB9D6', 0.12, 0, { transparent: true, opacity: 0.85, clearcoat: 1, emissive: '#5FA6C8', emissiveIntensity: 0.18 });
  const falling = flock(DROPS, water);
  const rings = flock(70, water);
  const GUSTS = 46;
  const gusts = flock(GUSTS, palette.solid('#FFFFFF', 0.6, 0, { transparent: true, opacity: 0.75, emissive: '#FFFFFF', emissiveIntensity: 0.25 }));

  // --- state ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  let umbrella = new Umbrella();
  let mine = umbrella;
  const rain = new Rain(DROPS);
  let blowing = 0;
  let riding: number | null = null;
  let phases: Phases = { cut: 0, glass: 0, apart: 0 };
  let drawn = '';
  let shapes = ribs(umbrella);
  const [q, m, p, v, dir, size] = [new Quaternion(), new Matrix4(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const [dry, soaked] = [new Color('#B27A45'), new Color('#5A3820')];
  const [cream, damp] = [new Color('#E3C79C'), new Color('#A5835A')];

  const stretch = (mesh: Mesh, a: Vector3, b: Vector3): void => {
    dir.subVectors(b, a);
    const l = dir.length();
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(l || 1));
    mesh.scale.set(1, Math.max(0.001, l), 1);
  };

  function drawRib(i: number): void {
    const rib = shapes[i];
    const [cx, cz] = ray(i);
    const g = rods[i].geometry;
    const [at, light] = [g.getAttribute('position') as BufferAttribute, g.getAttribute('normal') as BufferAttribute];
    rib.forEach(([r, y], k) => {
      const [a, b] = [rib[Math.max(0, k - 1)], rib[Math.min(POINTS - 1, k + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // Outside of the rib in its own plane, and across.
      const [nr, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      for (let j = 0; j <= SIDES; j++) {
        const t = (j / SIDES) * 2 * Math.PI;
        const [s, c] = [Math.sin(t), Math.cos(t)];
        const n = k * (SIDES + 1) + j;
        const [ox, oy, oz] = [nr * c * cx - s * cz, ny * c, nr * c * cz + s * cx];
        const thick = 0.34 - 0.1 * (k / POINTS);
        at.setXYZ(n, r * cx + ox * thick, CROWN + y + oy * thick, r * cz + oz * thick);
        light.setXYZ(n, ox, oy, oz);
      }
    });
    at.needsUpdate = light.needsUpdate = true;
    const [r, y] = rib[POINTS - 1];
    tips[i].position.set(r * cx, CROWN + y, r * cz);
  }

  /** One panel: tight between two ribs, or its spare cloth hangs, or lies wrapped around the stick. */
  function drawPanel(i: number): void {
    const [a, b] = [shapes[i], shapes[(i + 1) % RIBS]];
    const [ra, rb] = [ray(i), ray((i + 1) % RIBS)];
    const middle = ((i + 0.5) / RIBS) * 2 * Math.PI;
    const [cm, sm] = [Math.cos(middle), Math.sin(middle)];
    const open = share(umbrella.d);
    const wrap = 1 - smooth(0, 0.16, open);
    const hang = (Math.PI / 2) * smooth(0.06, 0.45, open);
    const at = panels[i].getAttribute('position') as BufferAttribute;
    for (let k = 0; k < POINTS; k++) {
      const [ax, ay, az] = [a[k][0] * ra[0], a[k][1], a[k][0] * ra[1]];
      const [bx1, by1, bz1] = [b[k][0] * rb[0], b[k][1], b[k][0] * rb[1]];
      const gap = Math.hypot(ax - bx1, ay - by1, az - bz1);
      const deep = fold(WIDE[k], Math.min(gap, WIDE[k]));
      const sharp = clamp((deep / (WIDE[k] || 1)) * 2.2);
      for (let j = 0; j <= ACROSS; j++) {
        const t = j / ACROSS;
        const l = deep * mix(Math.sin(Math.PI * t), 1 - Math.abs(2 * t - 1), sharp);
        let [x, y, z] = [mix(ax, bx1, t), mix(ay, by1, t), mix(az, bz1, t)];
        const outward = (1 - wrap) * l * Math.cos(hang);
        x += cm * outward;
        z += sm * outward;
        y -= (1 - wrap) * l * Math.sin(hang);
        if (wrap > 0 && l > 0) {
          // Wrapped: every fold runs round the stick, over the one next to it.
          const r0 = Math.hypot(x, z);
          const r = r0 + wrap * (1.1 * (1 - Math.exp(-l / 1.1)) + 0.08 * l + (t > 0.5 ? 0.14 : 0) * clamp(l));
          const angle = Math.atan2(z, x) + (wrap * Math.max(0, l - 0.4)) / (r0 + 1.2);
          [x, z] = [Math.cos(angle) * r, Math.sin(angle) * r];
        }
        at.setXYZ(k * (ACROSS + 1) + j, x, CROWN + 0.45 + y, z);
      }
    }
    at.needsUpdate = true;
    panels[i].computeVertexNormals();
  }

  const hingeAt = (i: number, target: Vector3): Vector3 => target.set(ray(i)[0] * HINGE.slider, CROWN - umbrella.d, ray(i)[1] * HINGE.slider);
  /** Where strut and rib meet. */
  const jointAt = (i: number, target: Vector3): Vector3 => {
    const x = (JOINT / RIB) * (POINTS - 1);
    const k = Math.floor(x);
    const [a, b] = [shapes[i][k], shapes[i][k + 1]];
    const [r, y] = [mix(a[0], b[0], x - k), mix(a[1], b[1], x - k)];
    return target.set(ray(i)[0] * r, CROWN + y, ray(i)[1] * r);
  };

  function arrange(): void {
    shapes = ribs(umbrella);
    for (const g of [base, grip, gripNear, stick, stickNear, hook, crown, bones, arms, roof, roofNear, teddy, weather]) kit.put(g, 0, 0);
    const y = CROWN - umbrella.d;
    for (const g of [slider, sliderNear, plug]) kit.put(g, 0, y);
    // The spring reaches from its plug down to the slider.
    const low = y + 0.9;
    for (let i = 0; i < wound.count; i++) wound.setY(i, mix(HOOK + 0.4, low, places[i]) + lifts[i]);
    wound.needsUpdate = true;
    for (let i = 0; i < RIBS; i++) {
      drawRib(i);
      drawPanel(i);
      hingeAt(i, p);
      jointAt(i, v);
      stretch(props[i], p, v);
      joints[i].position.copy(v);
      joints[i].rotation.y = -((i / RIBS) * 2 * Math.PI);
    }
    // The button tips the hook, and the hook lets go.
    const pressed = smooth(0, 0.35, umbrella.button);
    kit.put(button, R - 0.4 - 0.75 * pressed, BUTTON);
    kit.put(latch, 2.78, PIVOT, 0, -0.19 * pressed);
    kit.setPhases(phases);
    fur.color.copy(dry).lerp(soaked, rain.wet);
    pale.color.copy(cream).lerp(damp, rain.wet);
  }

  function pour(): void {
    const shown = (1 - smooth(0.02, 0.3, phases.apart)) * (riding === null ? 1 : 0);
    const wet = shown * rain.strength;
    // The near half of the cloth is gone when the umbrella is cut open: no drops on nothing.
    const cloth = 1 - smooth(0.1, 0.5, phases.cut);
    falling.visible = wet > 0.01;
    if (falling.visible) {
      rain.drops.forEach((d, i) => {
        p.set(d.x, d.y, d.z);
        if (d.state === 'falls') {
          dir.set(d.vx, d.vy, d.vz);
          const fast = clamp(dir.length() / FALL);
          m.compose(p, q.setFromUnitVectors(UP, dir.normalize()), size.set(0.2, 0.45 + 2.1 * fast, 0.2).multiplyScalar(wet));
        } else m.compose(p.setY(d.y + 0.7), q.identity(), size.set(0.55, 0.42, 0.55).multiplyScalar(wet * (1 - smooth(2.4, 3, d.age)) * (d.z < 0 ? cloth : 1) + 1e-4));
        falling.setMatrixAt(i, m);
      });
      falling.instanceMatrix.needsUpdate = true;
    }
    rings.visible = shown > 0.01 && rain.splashes.some((s) => s.age < 1);
    if (rings.visible) {
      rain.splashes.forEach((s, i) => {
        const t = clamp(s.age);
        const wide = (0.5 + 2.1 * Math.sqrt(t)) * (t < 1 ? 1 : 0);
        m.compose(p.set(s.x, s.y + 0.25, s.z), q.identity(), size.set(wide, 0.55 * (1 - t) + 0.02, wide).multiplyScalar(shown * (1 - t * t) + 1e-4));
        rings.setMatrixAt(i, m);
      });
      rings.instanceMatrix.needsUpdate = true;
    }
    gusts.visible = shown * umbrella.wind > 0.02;
    if (gusts.visible) {
      for (let i = 0; i < GUSTS; i++) {
        const t = (blowing + i * 0.618) % 1;
        const [a, c] = [(i * 0.7549) % 1, (i * 0.5698) % 1];
        // From low on the right, and up under the roof.
        const place = (s: number, target: Vector3): Vector3 => target.set(-105 + 125 * s, 6 + 34 * a + (46 - 14 * a) * s * s, (c - 0.5) * 78);
        place(t, p);
        place(t + 0.02, v);
        const ends = smooth(0, 0.15, t) * (1 - smooth(0.82, 1, t)) * umbrella.wind * shown;
        m.compose(p, q.setFromUnitVectors(UP, dir.subVectors(v, p).normalize()), size.set(0.22, 5.5, 0.22).multiplyScalar(ends + 1e-4));
        gusts.setMatrixAt(i, m);
      }
      gusts.instanceMatrix.needsUpdate = true;
    }
  }

  function step(dt: number): boolean {
    if (riding !== null) return false;
    umbrella.step(dt);
    const now = [umbrella.d, umbrella.button, Math.round(rain.wet * 60), ...umbrella.over.map((r) => r.w)].join('|');
    const changed = now !== drawn;
    if (changed) {
      drawn = now;
      arrange();
    }
    rain.step(dt, umbrella.on, shapes, umbrella.wind);
    blowing = (blowing + dt * 0.75) % 1;
    pour();
    return changed || !umbrella.calm || !rain.calm;
  }
  arrange();

  // --- the ride ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const along = (points: Vector3[], t: number, target: Vector3): Vector3 => {
    const lengths = points.slice(1).map((b, i) => b.distanceTo(points[i]));
    let rest = clamp(t) * lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < lengths.length; i++) {
      if (rest <= lengths[i] || i === lengths.length - 1) return target.lerpVectors(points[i], points[i + 1], clamp(rest / (lengths[i] || 1)));
      rest -= lengths[i];
    }
    return target;
  };
  const dropPlace = (s: number, target: Vector3): Vector3 => {
    const y = CROWN - umbrella.d;
    const near = -0.9;
    const { hook: h, slider: r, strut: st, rib: rb } = RIDE;
    if (s < h) return along([new Vector3(R + 0.6, BUTTON, near), new Vector3(2.78, BUTTON, near), new Vector3(2.78, PIVOT, near), new Vector3(2.3, 27, near)], s / h, target);
    if (s < r) {
      // On to the slider, and up with it.
      const t = (s - h) / (r - h);
      return target.set(mix(2.3, 0, smooth(0, 0.25, t)), mix(27, y, smooth(0, 0.25, t)), near);
    }
    const [low, joint] = [hingeAt(GUIDE, new Vector3()), jointAt(GUIDE, new Vector3())];
    if (s < st) return along([new Vector3(0, y, near), low, joint], (s - r) / (st - r), target);
    const rib = shapes[GUIDE];
    const u = mix((JOINT / RIB) * (POINTS - 1), POINTS - 1, clamp((s - st) / (1 - st)));
    const k = Math.min(POINTS - 2, Math.floor(u));
    const [cx, cz] = ray(GUIDE);
    const [x, up] = [mix(rib[k][0], rib[k + 1][0], u - k), mix(rib[k][1], rib[k + 1][1], u - k)];
    // Just below the rib, so that the cloth does not hide it.
    return target.set(x * cx, CROWN + up - 0.5 * smooth(st, rb, s), x * cz);
  };

  return {
    root,
    home: { direction: [1.6, 1.25, -9], target: [0, 51.5 * SCALE, 0], size: [116 * SCALE, 112 * SCALE], apartZoom: 0.3, apartShift: [0, 0.55, 0], cutZoom: -0.06, cutShift: [0, -0.1, 0] },
    footprint: [16 * SCALE, 15 * SCALE],
    setPhases(next: Phases) {
      phases = next;
      arrange();
      pour();
    },
    setRunning(on) {
      umbrella.on = on;
    },
    input(control, value) {
      if (control === 'schieber' && !Number.isNaN(value)) umbrella.grab(value);
      if (control === 'knopf' && value) umbrella.press();
    },
    value: () => umbrella.wish,
    step,
    setExperiment(on) {
      umbrella.storm(on);
    },
    tap(part) {
      if (part === 'knopf') umbrella.press();
    },
    pathAt: (s, target) => dropPlace(clamp(s), target).multiplyScalar(SCALE).add(root.position),
    ride(s) {
      if (s === null) {
        if (riding !== null) umbrella = mine;
      } else {
        if (riding === null) mine = umbrella;
        umbrella = Object.assign(new Umbrella(), { d: rideSlider(s), button: smooth(0.01, 0.1, s) * (1 - smooth(0.4, 0.5, s)) });
      }
      riding = s;
      drawn = '';
      arrange();
      pour();
    },
  };
}
