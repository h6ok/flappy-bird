/**
 * What shows of a giant that swims just below the surface: a shadow as long as
 * itself, and its eyes. A flat ribbon on the water, one draw call.
 */
import * as THREE from 'three';
import { smoothstep } from '../../core/math.js';

const POINTS = 47;
const ACROSS = 3; // rim, middle, rim
const EYES = [[-3.4, 4, 4.4], [3.4, 4, 4.4], [-2.6, 13, 2.2], [2.6, 13, 2.2]];
const HEIGHT = 0.55;

export function createShade(scene) {
  const count = POINTS * ACROSS + EYES.length * 4;
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  /** Strength, and for eyes the place on the disc; the ribbon has -2 there. */
  const ink = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let i = 0; i < POINTS - 1; i++) for (let j = 0; j < ACROSS - 1; j++) {
    const a = i * ACROSS + j;
    index.push(a, a + 1, a + ACROSS, a + 1, a + ACROSS + 1, a + ACROSS);
  }
  EYES.forEach((_, i) => {
    const a = POINTS * ACROSS + i * 4;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index).setAttribute('position', position).setAttribute('ink', ink);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 ink;
      varying vec3 vInk;
      void main() {
        vInk = ink;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vInk;
      void main() {
        if (vInk.y < -1.5) {
          float a = smoothstep(0.0, 1.0, vInk.x) * 0.9;
          gl_FragColor = vec4(vec3(0.0, 0.004, 0.008) * a, a);
        } else {
          // A slit in a glow that the water blurs.
          float off = length(vInk.yz);
          float glow = pow(max(0.0, 1.0 - off), 2.0);
          float lens = smoothstep(0.42, 0.3, length(vInk.yz * vec2(1.0, 1.5)));
          float slit = smoothstep(0.03, 0.09, abs(vInk.y));
          gl_FragColor = vec4((vec3(0.75, 0.7, 0.2) * glow * 0.8 + vec3(2.2, 2.0, 0.7) * lens * slit) * vInk.x, 0.0);
        }
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  scene.add(mesh);

  /** How much of something at this height shows through the water. */
  const seen = (y, radius) => smoothstep(-20, -4, y) * smoothstep(radius + 3, radius - 2, y);

  return {
    update(state, time) {
      const e = state.enemies.find((enemy) => enemy.spine && enemy.track);
      mesh.visible = Boolean(e);
      if (!e) return;
      const there = 1 - (e.sunk ?? 0);
      const { spine } = e;
      for (let i = 0; i < POINTS; i++) {
        const p = spine[i];
        const a = spine[Math.max(0, i - 1)];
        const b = spine[Math.min(POINTS - 1, i + 1)];
        const [dx, dz] = [a.x - b.x, a.z - b.z];
        const length = Math.hypot(dx, dz) || 1;
        const wide = 2.4 * Math.max(0.6, i ? p.radius : 3.2);
        const dark = Math.max(seen(e.y + p.y, p.radius), e.shadow ?? 0) * there * (i ? 1 : 0.3);
        for (let j = 0; j < ACROSS; j++) {
          const side = (j - 1) * wide;
          const n = i * ACROSS + j;
          position.setXYZ(n, e.x + p.x - (dz / length) * side, HEIGHT, e.z + p.z + (dx / length) * side);
          ink.setXYZ(n, j === 1 ? dark : 0, -2, 0);
        }
      }
      // It looks up at the ship, and now and then it blinks.
      const blink = Math.min(1, Math.abs(((time * 0.6) % 1) - 0.5) * 24);
      const light = e.y < 1 ? seen(e.y, 1) * there * smoothstep(0.2, 1, e.gaze) * blink : 0;
      EYES.forEach(([x, z, size], i) => {
        for (let k = 0; k < 4; k++) {
          const [u, v] = [k & 1 ? 1 : -1, k & 2 ? 1 : -1];
          const n = POINTS * ACROSS + i * 4 + k;
          // Stretched along the course, or the flat view would close them.
          position.setXYZ(n, e.x + x + u * size, HEIGHT + 0.1, e.z + z + v * size * 2.6);
          ink.setXYZ(n, light, u, v);
        }
      });
      position.needsUpdate = ink.needsUpdate = true;
    },
  };
}
