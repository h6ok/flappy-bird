/** Small life along the coast: gulls, chimney smoke and a patrol of friendly craft. */
import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { LOW_SKY } from './atmosphere.js';
import { SMOKERS } from './scenery.js';
import { patrol } from './models/landmarks.js';

const GULLS = 26;
const GULL_DEPTH = 380;
const PUFFS = 9; // per chimney
const PATROL_EVERY = 21; // seconds
const PATROL_TIME = 9;

const HEAD = /* glsl */ `
  uniform vec3 horizon, sun, cloudLit, cloudShade, key;
  uniform float uTime, uTravel, uMood, uBehind, fogNear, fogFar;
  ${LOW_SKY}`;
const TAIL = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

function layer(geometry, count, attributes, { vertexShader, fragmentShader, ...options }, uniforms) {
  const instanced = new THREE.InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) instanced.setAttribute(name, attribute);
  if (geometry.index) instanced.setIndex(geometry.index);
  for (const [name, attribute] of Object.entries(attributes)) instanced.setAttribute(name, attribute);
  instanced.instanceCount = count;
  const mesh = new THREE.Mesh(instanced, new THREE.ShaderMaterial({
    uniforms, vertexShader: `${HEAD}\n${vertexShader}`, fragmentShader: `${HEAD}\n${fragmentShader.replace('TAIL', TAIL)}`, ...options,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

const seeds = (count, seed, make) => {
  const rng = createRng(seed);
  return new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => make(rng, i)).flat()), 4);
};

/** Flocks that wheel over fixed places beside and above the corridor. */
function createGulls(uniforms) {
  const bird = new THREE.BufferGeometry();
  // Body, then two wings in two joints each; x is the span, so it also tells how far a point beats.
  const half = [[0, 0, -0.32, 0.75, 0, -0.12, 0, 0, 0.3], [0.75, 0, -0.12, 0.7, 0, 0.18, 0, 0, 0.3], [0.75, 0, -0.12, 1.7, 0, 0.3, 0.7, 0, 0.18]].flat();
  const mirrored = half.map((v, i) => (i % 3 ? v : -v));
  bird.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.1, -0.8, 0.16, 0, 0.1, -0.16, 0, 0.1, 0.16, 0, 0.1, 0, 0.05, 0.9, -0.16, 0, 0.1, ...half, ...mirrored], 3));
  return layer(bird, GULLS, {
    seed: seeds(GULLS, 31, (rng, i) => {
      const flock = Math.floor(i / 5);
      const side = flock % 2 ? 1 : -1;
      return [side * (31 + ((flock * 37) % 23)), 15 + ((flock * 29) % 26) + rng() * 4, flock * 71 + rng() * 10, rng() * 6.28];
    }),
  }, {
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      varying vec3 vView;
      varying float vTone;
      void main() {
        float turn = seed.w + uTime * (0.35 + fract(seed.w) * 0.25);
        float reach = 3.0 + fract(seed.w * 3.7) * 4.5;
        float z = mod(uTravel - seed.z, ${GULL_DEPTH.toFixed(1)}) - ${GULL_DEPTH.toFixed(1)} + 20.0 + uBehind * 0.5;
        vec3 at = vec3(seed.x + cos(turn) * reach, seed.y + sin(uTime * 0.7 + seed.w) * 0.8, z + cameraPosition.z + sin(turn) * reach);
        // Beat for a while, then glide.
        float effort = smoothstep(-0.2, 0.5, sin(uTime * 0.6 + seed.w * 5.0));
        float span = abs(position.x);
        float beat = sin(uTime * 8.5 + seed.w * 9.0 - span * 0.7) * effort + 0.25;
        vec3 p = position;
        p.y += span * beat * 0.5;
        float c = cos(turn), s = sin(turn);
        // The beak points along the circle, the body leans into it.
        p.y += p.x * -0.35;
        p = vec3(p.x * c + p.z * s, p.y, p.x * s - p.z * c);
        at += p * 1.15 * (1.0 - smoothstep(${(GULL_DEPTH - 80).toFixed(1)}, ${(GULL_DEPTH - 20).toFixed(1)}, abs(z)));
        vTone = 1.0 - smoothstep(1.1, 1.6, span) * 0.65 + beat * 0.1;
        vView = at - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vView;
      varying float vTone;
      void main() {
        vec3 c = mix(cloudShade * 0.4, mix(cloudLit, key, 0.3) * 0.95, vTone);
        gl_FragColor = vec4(inHaze(c, horizon, normalize(vView), length(vView), fogNear, fogFar), 1.0);
        TAIL
      }`,
  }, uniforms);
}

/** Soft puffs that rise, swell and thin out over the chimneys the scenery reports. */
function createSmoke(uniforms) {
  const count = SMOKERS * PUFFS;
  const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const age = new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: count }, (_, i) => (i % PUFFS) / PUFFS)), 1);
  const mesh = layer(new THREE.PlaneGeometry(2, 2), count, { source: at, age }, {
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 source;
      attribute float age;
      varying vec2 vAt;
      varying vec3 vView;
      varying float vAge;
      void main() {
        float t = fract(age + uTime * 0.085 + source.w);
        vAge = t;
        vAt = position.xy;
        float sway = source.w * 7.0 + age * 40.0;
        vec3 p = source.xyz + vec3(t * t * 9.0 + sin(sway + uTime * 0.6) * t * 1.6, t * 15.0, cos(sway) * t * 1.5 + t * 4.0);
        vView = p - cameraPosition;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * (0.5 + t * 3.4);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vView;
      varying float vAge;
      void main() {
        float d = dot(vAt, vAt);
        float soft = max(1.0 - d, 0.0);
        vec3 c = mix(cloudShade * 0.38, cloudLit * 0.8, clamp(0.25 + vAt.y * 0.4 - vAt.x * 0.4, 0.0, 1.0));
        // Half the usual haze, or it would vanish against the bright horizon.
        c = mix(c, inHaze(c, horizon, normalize(vView), length(vView), fogNear, fogFar), 0.5);
        gl_FragColor = vec4(c, soft * smoothstep(0.0, 0.12, vAge) * (1.0 - vAge) * 0.95);
        TAIL
      }`,
  }, uniforms);
  mesh.renderOrder = 12;
  return {
    mesh,
    follow({ at: sources, count: used }) {
      for (let i = 0; i < used * PUFFS; i += 1) at.array.set(sources.subarray(Math.floor(i / PUFFS) * 4, Math.floor(i / PUFFS) * 4 + 4), i * 4);
      at.needsUpdate = true;
      mesh.geometry.instanceCount = used * PUFFS;
      mesh.visible = used > 0;
    },
  };
}

export function createLife({ uniforms }, material) {
  const gulls = createGulls(uniforms);
  const smoke = createSmoke(uniforms);
  // Shares the program of the instanced scenery.
  const escort = new THREE.InstancedMesh(patrol(), material, 1);
  escort.frustumCulled = false;
  const helper = new THREE.Object3D();
  return {
    objects: [gulls, smoke.mesh, escort],
    followSmoke: smoke.follow,
    /** @param {number} distance along the rail @param {number} time seconds @param {boolean} peaceful */
    update(distance, time, peaceful) {
      const pass = Math.floor(time / PATROL_EVERY);
      const t = (time - pass * PATROL_EVERY) / PATROL_TIME;
      escort.visible = peaceful && t < 1;
      if (!escort.visible) return;
      const way = pass % 2 ? -1 : 1;
      const k = t * 2 - 1;
      helper.position.set(way * k * 330, 66 + (pass % 3) * 9 + k * k * -14, -distance - 250 - (pass % 2) * 50);
      helper.rotation.set(way * 0.22, way > 0 ? 0.12 : Math.PI - 0.12, k * -0.08);
      helper.updateMatrix();
      escort.setMatrixAt(0, helper.matrix);
      escort.instanceMatrix.needsUpdate = true;
    },
  };
}
