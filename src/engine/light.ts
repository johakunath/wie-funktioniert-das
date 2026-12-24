import { AdditiveBlending, Color, CylinderGeometry, Mesh, PlaneGeometry, ShaderMaterial, type IUniform } from 'three';

/** Something that shines. `power` 0 to 1 is how bright; at 0 it is not drawn. */
export interface Shine {
  mesh: Mesh;
  set(power: number): void;
}

function shine(geometry: PlaneGeometry | CylinderGeometry, color: string, vertex: string, fragment: string, additive: boolean): Shine {
  const power: IUniform<number> = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { uPower: power, uColor: { value: new Color(color) } },
    transparent: true,
    depthWrite: false,
    vertexShader: vertex,
    fragmentShader: fragment,
    ...(additive ? { blending: AdditiveBlending } : {}),
  });
  const mesh = new Mesh(geometry, material);
  mesh.raycast = () => {};
  mesh.userData.moves = true;
  mesh.renderOrder = 6;
  mesh.visible = false;
  return {
    mesh,
    set(value) {
      power.value = value;
      mesh.visible = value > 0.004;
    },
  };
}

/** Round glow that always faces the viewer. `size` is its width in the units of the thing. */
export function glow(size: number, color: string): Shine {
  return shine(
    new PlaneGeometry(1, 1),
    color,
    `varying vec2 vAt;
    void main() {
      vAt = position.xy * 2.0;
      vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float size = ${size.toFixed(4)} * length(modelMatrix[0].xyz);
      gl_Position = projectionMatrix * (middle + vec4(position.xy * size, 0.0, 0.0));
    }`,
    `uniform float uPower; uniform vec3 uColor; varying vec2 vAt;
    void main() {
      float r = length(vAt);
      float a = pow(max(0.0, 1.0 - r), 2.6);
      gl_FragColor = vec4(uColor, a * uPower);
      #include <colorspace_fragment>
    }`,
    true,
  );
}

/** Cone of light along +x, from radius `r0` at the start to `r1` after `length`. It fades out with the distance. */
export function beam(r0: number, r1: number, length: number, color: string): Shine {
  // CylinderGeometry stands along y with its first radius at the top; turned, the top becomes +x.
  const geometry = new CylinderGeometry(r1, r0, length, 64, 1, true).rotateZ(-Math.PI / 2).translate(length / 2, 0, 0);
  return shine(
    geometry,
    color,
    `varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye;
    void main() {
      vFar = position.x / ${length.toFixed(3)};
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      vNormalSeen = normalMatrix * normal;
      vEye = -seen.xyz;
      gl_Position = projectionMatrix * seen;
    }`,
    `uniform float uPower; uniform vec3 uColor; varying float vFar; varying vec3 vNormalSeen; varying vec3 vEye;
    void main() {
      float soft = pow(abs(dot(normalize(vNormalSeen), normalize(vEye))), 1.4);
      float fade = pow(1.0 - vFar, 1.5);
      gl_FragColor = vec4(uColor, 0.8 * soft * fade * uPower);
      #include <colorspace_fragment>
    }`,
    false,
  );
}
