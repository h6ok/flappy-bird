/** What hangs in the air of the valley: shafts of light between the caps, and spores that rain from them. All of it moves in shaders. */
import * as THREE from 'three';
import { createRng } from '../../../../core/math.js';
import { VALLEY_HEAD, VALLEY_TAIL } from './light.js';

function layer(card, seeds, uniforms, vertexShader, fragmentShader) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', card.attributes.position);
  geometry.setIndex(card.index);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds.flat()), 4));
  geometry.instanceCount = seeds.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `${VALLEY_HEAD}\nattribute vec4 seed;\n${vertexShader}`,
    fragmentShader: `${VALLEY_HEAD}\n${fragmentShader}`.replace('TAIL', VALLEY_TAIL),
  }));
  mesh.frustumCulled = false;
  return mesh;
}
const many = (count, seed, make) => {
  const rng = createRng(seed);
  return Array.from({ length: count }, (_, i) => make(rng, i));
};

const SHAFTS = 26;
const SHAFT_DEPTH = 380;

export function createShafts(uniforms) {
  const own = { uStrength: { value: 0 } };
  const seeds = many(SHAFTS, 57, (rng, i) => [(i % 2 ? 1 : -1) * (23 + rng() * 62), 5 + rng() * 11, (i / SHAFTS) * SHAFT_DEPTH, rng()]);
  const mesh = layer(new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0), seeds, { ...uniforms, ...own }, /* glsl */ `
    varying vec2 vAt;
    varying float vFade;
    void main() {
      float z = mod(uTravel + seed.z, ${SHAFT_DEPTH.toFixed(1)}) - ${SHAFT_DEPTH.toFixed(1)} + 30.0;
      vec3 lean = normalize(vec3(-0.5, 1.0, -0.42));
      vec3 at = vec3(seed.x, -1.0, z + cameraPosition.z) + lean * position.y * 92.0;
      at += normalize(cross(lean, at - cameraPosition)) * position.x * seed.y * (0.6 + position.y * 0.7);
      vAt = vec2(position.x * 2.0, position.y);
      float breath = 0.55 + 0.45 * sin(uTime * 0.3 + seed.w * 50.0);
      vFade = breath * smoothstep(14.0, 70.0, abs(z)) * (1.0 - smoothstep(${(SHAFT_DEPTH * 0.5).toFixed(1)}, ${(SHAFT_DEPTH - 40).toFixed(1)}, abs(z)));
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`, /* glsl */ `
    uniform float uStrength;
    varying vec2 vAt;
    varying float vFade;
    void main() {
      float side = max(1.0 - vAt.x * vAt.x, 0.0);
      float dust = texture2D(tile, vec2(vAt.x * 0.14 + vFade * 0.2, vAt.y * 0.35 + uTime * 0.01)).a;
      float along = smoothstep(0.0, 0.25, vAt.y) * smoothstep(1.0, 0.55, vAt.y);
      gl_FragColor = vec4(sun * side * side * along * (0.35 + dust) * vFade * uStrength, 1.0);
      TAIL
    }`.replace('smoothstep(1.0, 0.55, vAt.y)', '(1.0 - smoothstep(0.55, 1.0, vAt.y))'));
  mesh.renderOrder = 11;
  return { object: mesh, /** @param {number} strength */ set(strength) { own.uStrength.value = strength; mesh.visible = strength > 0.005; } };
}

const SPORES = 700;
const FALL = { wide: 150, high: 46, deep: 190 };

export function createSporeRain(uniforms) {
  const own = { uRain: { value: 0 } };
  const seeds = many(SPORES, 91, (rng) => [(rng() - 0.5) * FALL.wide, rng() * FALL.high, rng() * FALL.deep, rng()]);
  const mesh = layer(new THREE.PlaneGeometry(2, 2), seeds, { ...uniforms, ...own }, /* glsl */ `
    uniform float uRain;
    varying vec2 vAt;
    varying vec3 vLight;
    void main() {
      float z = mod(uTravel + seed.z, ${FALL.deep.toFixed(1)}) - ${FALL.deep.toFixed(1)} + 14.0;
      float y = ${FALL.high.toFixed(1)} - mod(seed.y + uTime * (0.7 + seed.w * 0.9), ${FALL.high.toFixed(1)});
      vec3 at = vec3(seed.x + sin(uTime * 0.5 + seed.w * 40.0 + y * 0.15) * 2.2, y, z + cameraPosition.z);
      vec4 mv = viewMatrix * vec4(at, 1.0);
      float dist = -mv.z;
      float there = step(seed.w * 0.98 + 0.01, uRain);
      float size = (0.07 + 0.1 * fract(seed.w * 7.3)) * there;
      // Never smaller than about a pixel, only fainter.
      float least = max(size, dist * 0.0022 * there);
      mv.xy += position.xy * least;
      float fade = smoothstep(2.0, 12.0, dist) * (1.0 - smoothstep(${(FALL.deep * 0.5).toFixed(1)}, ${(FALL.deep - 20).toFixed(1)}, dist)) * smoothstep(0.0, 3.0, y) * (1.0 - smoothstep(${(FALL.high - 8).toFixed(1)}, ${FALL.high.toFixed(1)}, y));
      vLight = mix(vec3(0.66, 0.8, 0.34), vec3(0.72, 0.72, 0.9), uNest) * fade * (size / max(least, 0.001)) * (0.7 + 0.3 * sin(uTime * 1.3 + seed.w * 90.0));
      vAt = position.xy;
      gl_Position = projectionMatrix * mv;
    }`, /* glsl */ `
    varying vec2 vAt;
    varying vec3 vLight;
    void main() {
      float d = max(1.0 - length(vAt), 0.0);
      gl_FragColor = vec4(vLight * (d * d * 0.9 + smoothstep(0.6, 0.9, d) * 1.1), 1.0);
      TAIL
    }`);
  mesh.renderOrder = 13;
  return { object: mesh, /** @param {number} share of the spores that fall */ set(share) { own.uRain.value = share; mesh.visible = share > 0.01; } };
}
