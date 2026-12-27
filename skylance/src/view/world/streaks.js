/** Wind streaks around the ship: faint when cruising, long and bright when boosting. */
import * as THREE from 'three';
import { createRng } from '../../core/math.js';

const COUNT = 90;
const DEPTH = 130;

export function createStreaks({ uniforms }) {
  const rng = createRng(77);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = [];
  for (let i = 0; i < COUNT; i += 1) {
    // Keep the line of fire clear: streaks live in a tube around it.
    const angle = rng() * Math.PI * 2;
    const radius = 9 + rng() * 26;
    seeds.push(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.62, rng() * DEPTH, 0.5 + rng());
  }
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 4));
  geometry.instanceCount = COUNT;
  const own = { uStretch: { value: 2 }, uStrength: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...uniforms, ...own },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTravel, uStretch, uMood;
      varying float vAlpha;
      void main() {
        float z = mod(uTravel + seed.z, ${DEPTH.toFixed(1)}) - ${DEPTH.toFixed(1)};
        vec3 at = vec3(seed.xy, z + 14.0);
        at.xy += cameraPosition.xy * 0.85;
        at.y = max(at.y, 0.6);
        at.z += cameraPosition.z;
        vec3 across = normalize(cross(vec3(0.0, 0.0, 1.0), at - cameraPosition));
        at += across * position.x * 0.018 * seed.w * (1.0 + uMood * 0.4);
        at.z -= position.z * uStretch * seed.w;
        at.y += position.z * uMood * uStretch * 0.12; // rain slants in the storm
        vAlpha = (1.0 - position.z) * smoothstep(-${DEPTH.toFixed(1)}, -70.0, z);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 cloudLit;
      uniform float uStrength;
      varying float vAlpha;
      void main() {
        gl_FragColor = vec4(cloudLit * vAlpha * uStrength, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return {
    object: mesh,
    /** @param {number} speed m/s @param {number} rush 0..1 boost amount @param {boolean} calm reduced motion */
    update(speed, rush, calm, mood) {
      own.uStretch.value = 1.5 + speed * 0.05 + rush * 9;
      own.uStrength.value = calm ? 0.08 : 0.16 + rush * 0.5 + mood * 0.12;
    },
  };
}
