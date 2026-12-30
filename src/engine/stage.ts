import {
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  InstancedMesh,
  Raycaster,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  VSMShadowMap,
  WebGLRenderer,
  type MeshPhysicalMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { freshBounds } from './kit';
import { highlightMaterial, inWedge, type Wedge } from './materials';
import { mix } from './opening';
import type { HomeView, Phases, ThingModel } from './types';

const FOV = 27;
const TAP_MAX_MOVE = 10;
const TAP_MAX_MS = 600;
const FLY_MS = 700;
const HALL = { top: new Color('#DCE1E2'), bottom: new Color('#B7BFC1') };
const NIGHT = { top: new Color('#1F4A55'), bottom: new Color('#0C2831') };

interface Flight {
  start: number;
  from: Vector3;
  to: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
}

/** Screen edges that are covered by controls, in CSS pixels. */
export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** A second skin over a whole row of equal pieces, which goes along with them. */
function row(mesh: InstancedMesh, material: MeshPhysicalMaterial): InstancedMesh {
  const veil = new InstancedMesh(mesh.geometry, material, 0);
  veil.instanceMatrix = mesh.instanceMatrix;
  veil.count = mesh.count;
  veil.frustumCulled = false;
  return veil;
}

/** How much further away the camera stands, and where the middle of the picture has moved, for a place of the slider. */
function framing(home: HomeView, { cut, apart }: Phases): { zoom: number; shift: Vector3 } {
  const inside = cut * (1 - apart);
  const shift = new Vector3(...home.apartShift).multiplyScalar(apart).addScaledVector(new Vector3(...(home.cutShift ?? [0, 0, 0])), inside);
  return { zoom: (1 + home.apartZoom * apart) * (1 + (home.cutZoom ?? 0) * inside), shift };
}

/**
 * The hall the machines stand in: camera, light, shadow, touch, highlight and the
 * drop of the "Verfolgen" ride. It draws a frame only when something has changed.
 * Camera handling and tap detection come from Body Explorer's viewer.
 */
export class Stage {
  onPick: (part: string | null, object?: Object3D, index?: number) => void = () => {};
  /** Called before every frame with the seconds since the last one. Return true to keep drawing. */
  onTick: (dt: number) => boolean = () => false;
  /** Called after every drawn frame, so that lines on top can follow. */
  onFrame: () => void = () => {};

  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 90);
  readonly controls: OrbitControls;
  private readonly scene = new Scene();
  private readonly key = new DirectionalLight(0xffffff, 2.6);
  private readonly rim = new DirectionalLight(0xffffff, 0.9);
  private readonly backdrop: ShaderMaterial;
  private readonly wall: Mesh;
  private readonly floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ color: '#1B2A30', opacity: 0.34 }));
  private readonly contact: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly raycaster = new Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private readonly drop = new Mesh(new SphereGeometry(1, 24, 16), new MeshBasicMaterial({ color: '#FFF1CF', toneMapped: false, depthTest: false, transparent: true }));
  private readonly halo = new Sprite();
  private model: ThingModel | null = null;
  private phases: Phases = { cut: 0, glass: 0, apart: 0 };
  private veils: Mesh[] = [];
  private anchor: { mesh: Object3D; point: Vector3 } | null = null;
  private flight: Flight | null = null;
  private following: { offset: Vector3; fresh: boolean } | null = null;
  /** What the camera and the light have already followed of a thing that flies or drives. */
  private rise = 0;
  private readonly along = new Vector3();
  private margins: Margins = { top: 0, right: 0, bottom: 0, left: 0 };
  private dirty = true;
  private frame = 0;
  private last = 0;
  private readonly pointers = new Map<number, { x: number; y: number; time: number }>();
  private multiTouch = false;
  private disposed = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    // The canvas is only see-through for the shelf pictures; the backdrop covers it otherwise.
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: true });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = VSMShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    this.scene.environment = this.studio();
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.scene.environmentIntensity = 0.75;

    this.key.position.set(-1.2, 9, -4.4);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1536, 1536);
    this.key.shadow.radius = 9;
    this.key.shadow.blurSamples = 14;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.014;
    Object.assign(this.key.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -4.5, near: 1, far: 22 });
    this.key.target.position.set(0, 1, 0);
    this.rim.position.set(6, 4, 6);
    this.scene.add(this.key, this.key.target, this.rim);

    this.backdrop = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { top: { value: HALL.top.clone() }, bottom: { value: HALL.bottom.clone() } },
      vertexShader: 'varying float v; void main() { v = position.y * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      // A little noise keeps the dark gradient free of bands.
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying float v;
        void main() {
          gl_FragColor = vec4(mix(bottom, top, v), 1.0);
          #include <colorspace_fragment>
          gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        }`,
    });
    this.wall = new Mesh(new PlaneGeometry(2, 2), this.backdrop);
    this.wall.frustumCulled = false;
    this.wall.renderOrder = -1000;
    this.wall.raycast = () => {};
    this.scene.add(this.wall);

    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floor.raycast = () => {};
    this.scene.add(this.floor);
    this.contact = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: softSpot(), transparent: true, depthWrite: false, toneMapped: false }));
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.position.y = 0.003;
    this.contact.raycast = () => {};
    this.scene.add(this.contact);

    this.drop.renderOrder = 50;
    this.drop.visible = this.halo.visible = false;
    this.drop.raycast = () => {};
    this.halo.material = new SpriteMaterial({ map: softSpot('255,196,92'), depthTest: false, transparent: true, opacity: 0.85, toneMapped: false });
    this.halo.renderOrder = 49;
    this.halo.raycast = () => {};
    this.scene.add(this.drop, this.halo);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.minDistance = 0.8;
    this.controls.maxDistance = 30;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.zoomToCursor = true;
    this.controls.addEventListener('start', () => (this.flight = null));

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  show(model: ThingModel): void {
    this.clear();
    this.model = model;
    this.scene.add(model.root);
    this.contact.scale.set(model.footprint[0], model.footprint[1], 1);
    this.setPhases(this.phases);
    // Compile the glass versions now, so the slider does not stutter the first time.
    model.setPhases({ cut: 0.5, glass: 0.5, apart: 0 });
    this.renderer.compile(this.scene, this.camera);
    model.setPhases(this.phases);
    this.renderer.compile(this.scene, this.camera);
    this.travel();
    this.goHome(false);
    this.touchModel();
  }

  clear(): void {
    this.select(null);
    this.stopFollowing();
    if (this.model) this.scene.remove(this.model.root);
    this.model = null;
    this.travel();
  }

  /** The machine has moved: draw, and refresh its shadow. */
  touchModel(): void {
    this.travel();
    this.sky();
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
  }

  invalidate(): void {
    this.dirty = true;
  }

  setPhases(phases: Phases): void {
    if (this.model && !this.following) {
      const [before, after] = [framing(this.model.home, this.phases), framing(this.model.home, phases)];
      const ratio = after.zoom / before.zoom;
      // Grow and shrink about the middle of the machine. The camera's own target lies beside it, because the controls cover part of the screen.
      const middle = this.middle(this.model.home).add(before.shift);
      const next = this.middle(this.model.home).add(after.shift);
      // A flight that is under way has to land where the view belongs now.
      const [position, target] = this.flight ? [this.flight.to, this.flight.toTarget] : [this.camera.position, this.controls.target];
      if (Math.abs(ratio - 1) > 1e-5 || next.distanceToSquared(middle) > 1e-10) {
        for (const point of [position, target]) point.sub(middle).multiplyScalar(ratio).add(next);
      }
    }
    this.phases = phases;
    this.model?.setPhases(phases);
    this.touchModel();
  }

  /** The hall, or the dark around glass and up in space. */
  private sky(): void {
    const { phases } = this;
    const { rise, dark } = this.model?.around?.() ?? { rise: 0, dark: 0 };
    const d = Math.max(phases.glass, dark);
    this.backdrop.uniforms.top.value.lerpColors(HALL.top, NIGHT.top, d);
    this.backdrop.uniforms.bottom.value.lerpColors(HALL.bottom, NIGHT.bottom, d);
    this.scene.environmentIntensity = mix(0.75, 0.72, d);
    this.key.intensity = mix(2.6, 2.1, d);
    (this.floor.material as ShadowMaterial).opacity = mix(0.34, 0.26, d) * (1 - 0.55 * phases.apart);
    this.contact.material.opacity = (0.3 * (1 - 0.8 * phases.apart) * (1 - 0.4 * d)) / (1 + 4 * rise);
  }

  /** Go along with a thing that leaves the floor or drives away. */
  private travel(): void {
    const { rise = 0, along = [0, 0, 0] } = this.model?.around?.() ?? {};
    const by = rise - this.rise;
    const aside = new Vector3(...along).sub(this.along);
    this.rise = rise;
    this.along.set(...along);
    if (!by && !aside.lengthSq()) return;
    // Driving, a thing stays on its ground, and the light over it stays too.
    this.key.position.y += by;
    this.key.target.position.y += by;
    if (this.following) return;
    for (const v of [this.camera.position, this.controls.target, this.flight?.from, this.flight?.to, this.flight?.fromTarget, this.flight?.toTarget])
      if (v) {
        v.add(aside);
        v.y += by;
      }
  }

  /** The thing glides into the room that is left now, unless the child has turned or zoomed it. */
  setMargins(margins: Margins): void {
    if ((['top', 'right', 'bottom', 'left'] as const).every((side) => margins[side] === this.margins[side])) return;
    const { model } = this;
    const usual = model && this.homeView(model.home);
    this.margins = margins;
    if (!usual || this.following) return;
    const near = usual.position.distanceTo(usual.target) * 0.03;
    const [position, target] = this.flight ? [this.flight.to, this.flight.toTarget] : [this.camera.position, this.controls.target];
    if (position.distanceTo(usual.position) < near && target.distanceTo(usual.target) < near) this.goHome();
  }

  // --- camera ---------------------------------------------------------------

  goHome(fly = true): void {
    if (!this.model) return;
    const { position, target } = this.homeView(this.model.home);
    if (fly) this.flyTo(position, target);
    else {
      this.camera.position.copy(position);
      this.controls.target.copy(target);
      this.controls.update();
    }
    this.dirty = true;
  }

  /** Where the machine is, once it has risen or driven off. */
  private middle(home: HomeView): Vector3 {
    return new Vector3(...home.target).add(this.along).setY(home.target[1] + this.along.y + this.rise);
  }

  private homeView(home: HomeView): { position: Vector3; target: Vector3 } {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const m = this.margins;
    // The part of the screen that no control covers.
    const free = { w: Math.max(120, w - m.left - m.right), h: Math.max(120, h - m.top - m.bottom) };
    const half = Math.tan((FOV * Math.PI) / 360);
    const whole = Math.max((home.size[1] * h) / free.h / 2 / half, (home.size[0] * h) / free.w / 2 / half);
    const distance = whole * framing(home, this.phases).zoom;
    // On a narrow phone a wide thing needs more room than usual, pulled apart even more.
    this.controls.maxDistance = Math.min(80, Math.max(30, whole * (1 + Math.max(0, home.apartZoom))));
    const direction = new Vector3(...home.direction).normalize();
    const target = this.middle(home).add(framing(home, this.phases).shift);
    const position = target.clone().addScaledVector(direction, distance);
    // Shift the picture so the machine sits in the middle of the free part.
    const perPixel = (2 * half * distance) / h;
    const right = new Vector3().crossVectors(direction, new Vector3(0, 1, 0)).normalize().negate();
    const up = new Vector3().crossVectors(direction, right).normalize();
    const shift = right.multiplyScalar(((m.right - m.left) / 2) * perPixel).addScaledVector(up, ((m.top - m.bottom) / 2) * perPixel);
    return { position: position.add(shift), target: target.add(shift) };
  }

  private flyTo(position: Vector3, target: Vector3): void {
    this.flight = { start: performance.now(), from: this.camera.position.clone(), to: position, fromTarget: this.controls.target.clone(), toTarget: target };
  }

  /** Back off a little when the machine reaches out of the picture, unless the child has zoomed in. */
  private stepBack(dt: number): void {
    const points = this.model?.keepInView?.();
    if (!points || this.following || this.flight || this.pointers.size > 1) return;
    const arm = this.camera.position.clone().sub(this.controls.target);
    const home = this.homeView(this.model!.home);
    const usual = home.position.distanceTo(home.target);
    if (arm.length() < usual * 0.8 || arm.length() > usual * 1.6) return;
    const outside = points.some((p) => {
      const v = this.model!.root.localToWorld(new Vector3(...p)).project(this.camera);
      return Math.abs(v.x) > 0.9 || Math.abs(v.y) > 0.9;
    });
    if (outside) this.camera.position.copy(this.controls.target).add(arm.multiplyScalar(1 + dt * 0.5));
  }

  /** Let the camera fly along with the drop. `view` is the camera's place seen from the drop. */
  follow(at: Vector3, view: [number, number, number], size: number): void {
    const offset = new Vector3(...view);
    if (!this.following) this.following = { offset: offset.clone(), fresh: true };
    this.following.offset.copy(offset);
    this.drop.position.copy(at);
    this.drop.scale.setScalar(size);
    this.halo.position.copy(at);
    this.halo.scale.setScalar(size * 7);
    this.drop.visible = this.halo.visible = true;
    this.controls.enabled = false;
    this.dirty = true;
  }

  stopFollowing(): void {
    if (!this.following) return;
    this.following = null;
    this.drop.visible = this.halo.visible = false;
    this.controls.enabled = true;
    this.goHome();
  }

  // --- selection ------------------------------------------------------------

  select(part: string | null): void {
    for (const veil of this.veils) {
      veil.removeFromParent();
      (veil.material as MeshPhysicalMaterial).dispose();
    }
    this.veils = [];
    if (!part) this.anchor = null;
    if (part && this.model) {
      const targets: Mesh[] = [];
      this.model.root.traverse((o) => {
        if (o instanceof Mesh && partOf(o) === part) targets.push(o);
      });
      for (const mesh of targets) {
        const material = highlightMaterial((mesh.material as MeshPhysicalMaterial).userData.wedge as Wedge | undefined);
        const veil = mesh instanceof InstancedMesh ? row(mesh, material) : new Mesh(mesh.geometry, material);
        veil.raycast = () => {};
        veil.renderOrder = 3;
        mesh.add(veil);
        this.veils.push(veil);
      }
      if (!this.anchor || partOf(this.anchor.mesh) !== part) {
        const mesh = targets.find((t) => t.visible) ?? targets[0];
        if (mesh) this.anchor = { mesh, point: new Box3().setFromObject(mesh).getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld.clone().invert()) };
      }
    }
    this.dirty = true;
  }

  /** Where the selected spot is on the screen, in CSS pixels. */
  anchorOnScreen(): { x: number; y: number } | null {
    if (!this.anchor) return null;
    const p = this.anchor.mesh.localToWorld(this.anchor.point.clone()).project(this.camera);
    if (p.z > 1) return null;
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight };
  }

  private pickAt(x: number, y: number): void {
    if (!this.model) return;
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(new Vector2(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1), this.camera);
    freshBounds(this.model.root);
    const hits = this.raycaster.intersectObject(this.model.root, true).filter(({ object, point }) => {
      if (!partOf(object)) return false;
      for (let o: Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
      const wedge = ((object as Mesh).material as MeshPhysicalMaterial).userData?.wedge as Wedge | undefined;
      if (!wedge) return true;
      // The cut-out wedge is only missing in the picture, so skip hits on it here.
      const p = object.worldToLocal(point.clone());
      return !inWedge(wedge, p.y, p.z);
    });
    // Through glass, a finger means the part behind it.
    const isGlass = (o: Object3D): boolean => {
      const { shell, early } = ((o as Mesh).material as MeshPhysicalMaterial).userData ?? {};
      return Boolean(shell && (this.phases.glass > 0.5 || (early && this.phases.cut > 0.5 && this.phases.apart < 0.15)));
    };
    const hit = hits.find((h) => !isGlass(h.object)) ?? hits[0];
    this.anchor = hit ? { mesh: hit.object, point: hit.object.worldToLocal(hit.point.clone()) } : null;
    this.onPick(hit ? partOf(hit.object) : null, hit?.object, hit?.instanceId);
  }

  // --- drawing --------------------------------------------------------------

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.onTick(dt)) {
      this.touchModel();
      this.stepBack(dt);
    }

    if (this.following) {
      const { offset, fresh } = this.following;
      const ease = fresh ? 1 - Math.exp(-dt * 2.4) : 1 - Math.exp(-dt * 3.6);
      const goal = this.drop.position.clone().add(offset);
      if (this.camera.position.distanceTo(goal) > 1e-3 || this.controls.target.distanceTo(this.drop.position) > 1e-3) {
        this.camera.position.lerp(goal, ease);
        this.controls.target.lerp(this.drop.position, ease);
        this.camera.lookAt(this.controls.target);
        this.dirty = true;
      }
    } else {
      if (this.flight) {
        const raw = Math.min(1, (now - this.flight.start) / FLY_MS);
        const t = 1 - (1 - raw) ** 3;
        this.camera.position.lerpVectors(this.flight.from, this.flight.to, t);
        this.controls.target.lerpVectors(this.flight.fromTarget, this.flight.toTarget, t);
        if (raw === 1) this.flight = null;
        this.dirty = true;
      }
      if (this.controls.update()) this.dirty = true;
    }
    if (this.dirty) this.draw();
  };

  /** Draw one frame now. */
  draw(): void {
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
    this.onFrame();
  }

  /** Picture of the machine without the hall, for the shelf. */
  portrait(): string {
    const hall = [this.wall, this.floor, this.contact];
    for (const part of hall) part.visible = false;
    this.draw();
    const picture = this.canvas.toDataURL('image/png');
    for (const part of hall) part.visible = true;
    this.draw();
    return picture;
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (!this.following && !this.flight) this.goHome(false);
    this.dirty = true;
  }

  /** Big soft light boxes, so painted metal gets the long clean reflections of a showroom. */
  private studio(): Texture {
    const scene = new Scene();
    scene.background = new Color('#D9DDDE').multiplyScalar(0.55);
    const boxes: [number, number, number, [number, number, number]][] = [
      [9, 5, 5.5, [-2, 8, -4]],
      [3, 8, 3.2, [9, 3, -3]],
      [3, 7, 2.2, [-9, 2.5, -3]],
      [12, 1.4, 1.6, [0, 1.5, -10]],
      [10, 4, 1.1, [0, 4, 10]],
    ];
    for (const [w, h, strength, at] of boxes) {
      const box = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(strength, strength, strength), side: DoubleSide }));
      box.position.set(...at);
      box.lookAt(0, 0, 0);
      scene.add(box);
    }
    const pmrem = new PMREMGenerator(this.renderer);
    const { texture } = pmrem.fromScene(scene, 0.03);
    pmrem.dispose();
    return texture;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.clear();
    this.resizeObserver.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.controls.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    // Browsers keep the last 16 pictures in memory, with everything drawn in them, unless each one is given back.
    this.renderer.forceContextLoss();
  }

  /** The tablet took the graphics away while another app was open: what was drawn once has to be drawn again. */
  private onRestored = (): void => {
    this.scene.environment = this.studio();
    this.touchModel();
  };

  private onPointerDown = (event: PointerEvent): void => {
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, time: performance.now() });
    if (this.pointers.size > 1) this.multiTouch = true;
  };

  private onPointerUp = (event: PointerEvent): void => {
    const down = this.pointers.get(event.pointerId);
    this.pointers.delete(event.pointerId);
    const wasMultiTouch = this.multiTouch;
    if (this.pointers.size === 0) this.multiTouch = false;
    if (!down || wasMultiTouch || this.following) return;
    if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_MAX_MOVE || performance.now() - down.time > TAP_MAX_MS) return;
    this.pickAt(event.clientX, event.clientY);
  };

  private onPointerCancel = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) this.multiTouch = false;
  };
}

/** The part a mesh belongs to: the nearest group with a name. */
export function partOf(object: Object3D | null): string | null {
  for (let o = object; o; o = o.parent) if (o.userData.part) return o.userData.part as string;
  return null;
}

function softSpot(rgb = '18,28,32'): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, `rgba(${rgb},1)`);
  gradient.addColorStop(0.4, `rgba(${rgb},.5)`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
