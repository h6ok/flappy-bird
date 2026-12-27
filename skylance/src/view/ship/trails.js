/** Ribbons of vapour left behind by the wingtips, both in one draw call. */
import * as THREE from 'three';
import { lerp } from '../../core/math.js';

const POINTS = 36;
const LIFE = 0.55;
const DETAIL = 3; // drawn points per remembered one, so fast rolls stay round
const DRAWN = (POINTS - 1) * DETAIL + 1;

/** Catmull-Rom through four values of the history. */
const curve = (a, b, c, d, t) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

export function createTrails(scene, count = 2) {
  // Per vertex: position, direction of travel, side and strength.
  const vertices = count * DRAWN * 2;
  const position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const along = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.BufferAttribute(new Float32Array(vertices * 2), 2).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let r = 0; r < count; r++) {
    for (let i = 0; i < DRAWN - 1; i++) {
      const a = (r * DRAWN + i) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', position);
  geometry.setAttribute('along', along);
  geometry.setAttribute('look', look);
  const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 along;
      attribute vec2 look;
      varying vec2 vLook;
      varying float vNear;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec2 direction = (modelViewMatrix * vec4(along, 0.0)).xy;
        vec2 side = normalize(vec2(-direction.y, direction.x) + 1e-5);
        mv.xy += side * look.x * (0.025 + (1.0 - look.y) * 0.13);
        vNear = smoothstep(2.0, 9.0, -mv.z);
        vLook = look;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vLook;
      varying float vNear;
      void main() {
        // Multisampling can evaluate this outside the ribbon, hence the clamp.
        float edge = max(0.0, 1.0 - vLook.x * vLook.x);
        edge *= edge;
        float a = edge * vLook.y * vNear * vLook.y * 0.62;
        gl_FragColor = vec4(vec3(1.1, 1.25, 1.4) * a, a * 0.55);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  scene.add(mesh);

  // History per ribbon, newest first: x, y, z, strength, age.
  const history = Array.from({ length: count }, () => new Float32Array(POINTS * 5));
  let sinceShift = 0;

  return {
    /** Forget the past, e.g. after the ship jumped: gather everything at the heads. */
    reset(heads) {
      history.forEach((h, r) => {
        for (let k = 0; k < h.length; k += 5) {
          h[k] = heads[r].x; h[k + 1] = heads[r].y; h[k + 2] = heads[r].z; h[k + 3] = 0; h[k + 4] = LIFE;
        }
      });
    },
    /** @param {THREE.Vector3[]} heads @param {number[]} strengths */
    update(dt, heads, strengths) {
      sinceShift += dt;
      const shift = sinceShift >= LIFE / POINTS;
      if (shift) sinceShift = 0;
      let visible = false;
      for (let r = 0; r < count; r++) {
        const h = history[r];
        if (shift) h.copyWithin(5, 0, (POINTS - 1) * 5);
        for (let i = 1; i < POINTS; i++) h[i * 5 + 4] += dt;
        h[0] = heads[r].x; h[1] = heads[r].y; h[2] = heads[r].z; h[3] = strengths[r]; h[4] = 0;
        for (let i = 0; i < DRAWN; i++) {
          const n = Math.min(Math.floor(i / DETAIL), POINTS - 2);
          const t = i / DETAIL - n;
          const a = Math.max(0, n - 1) * 5;
          const b = n * 5;
          const c = b + 5;
          const d = Math.min(POINTS - 1, n + 2) * 5;
          const fade = Math.max(0, 1 - lerp(h[b + 4], h[c + 4], t) / LIFE) * lerp(h[b + 3], h[c + 3], t);
          if (fade > 0.01) visible = true;
          const x = curve(h[a], h[b], h[c], h[d], t);
          const y = curve(h[a + 1], h[b + 1], h[c + 1], h[d + 1], t);
          const z = curve(h[a + 2], h[b + 2], h[c + 2], h[d + 2], t);
          for (let s = 0; s < 2; s++) {
            const v = (r * DRAWN + i) * 2 + s;
            position.setXYZ(v, x, y, z);
            // Tangent at b and c, blended.
            along.setXYZ(v, lerp(h[a] - h[c], h[b] - h[d], t), lerp(h[a + 1] - h[c + 1], h[b + 1] - h[d + 1], t), lerp(h[a + 2] - h[c + 2], h[b + 2] - h[d + 2], t));
            look.setXY(v, s * 2 - 1, fade);
          }
        }
      }
      mesh.visible = visible;
      if (visible) position.needsUpdate = along.needsUpdate = look.needsUpdate = true;
    },
  };
}
