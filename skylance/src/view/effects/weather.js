/**
 * Rain and wisps of cloud, by stage. Both live in a box that travels with the
 * craft and are moved by the shader alone. `weather { rain, ceiling, seconds }`
 * lets the rain swell and stop: `rain` 0..1, `ceiling` the height of the cloud
 * tops, above which it is dry. `gust { x, y, seconds }` slants it.
 */
import * as THREE from 'three';
import { damp } from '../../core/math.js';
import { skyLight } from './flashes.js';
import { createNoiseTexture } from './noise-texture.js';
import { prefersReducedMotion } from './timing.js';

const DROPS = 700;
const WISPS = 26;
const FALL = 27; // m/s
const OPEN_SKY = 1e4;
/** How each stage begins. */
const CLIMATE = { canopy: { rain: 0.85, ceiling: OPEN_SKY } };

/** @param {string} [stage] @returns {{ rain: number, ceiling: number } | undefined} */
export const climateOf = (stage) => CLIMATE[stage];

const BLEND = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
};

function createQuads(scene, count, uniforms, shaders) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = Float32Array.from({ length: count * 4 }, (_, i) => ((i >> 2) + 1) * [0.8191725, 0.6710436, 0.5497005, 0.4502995][i % 4] % 1);
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  const material = new THREE.ShaderMaterial({ ...BLEND, ...shaders, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

const RAIN = {
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform vec4 uCraft;  // xyz, amount of rain
    uniform vec3 uShift;  // how far the rain has fallen and drifted
    uniform vec4 uPace;   // of the drops as seen from the craft, m/s; ceiling
    varying vec2 vUv;
    varying float vShow;
    #include <fog_pars_vertex>
    const vec3 BOX = vec3(46.0, 30.0, 78.0);
    void main() {
      vUv = position.xy + 0.5;
      vec3 corner = uCraft.xyz + vec3(-23.0, -13.0, -62.0);
      vec3 p = corner + mod(aSeed.xyz * BOX + uShift - corner, BOX);
      vec4 head = viewMatrix * vec4(p, 1.0);
      vec4 tail = viewMatrix * vec4(p - uPace.xyz * (0.018 + 0.01 * aSeed.w), 1.0);
      vec2 along = head.xy / -head.z - tail.xy / -tail.z;
      along = length(along) > 0.00001 ? normalize(along) : vec2(0.0, 1.0);
      vec4 mvPosition = mix(tail, head, vUv.y);
      // At least about a pixel wide, or it would break into dots.
      mvPosition.xy += vec2(-along.y, along.x) * position.x * max(0.022, -mvPosition.z * 0.0024);
      vec3 inside = (p - corner) / BOX;
      vShow = smoothstep(aSeed.w - 0.08, aSeed.w + 0.02, uCraft.w) * step(0.001, uCraft.w);
      vShow *= smoothstep(0.0, 0.2, inside.z) * (1.0 - smoothstep(uPace.w - 5.0, uPace.w, p.y)) * step(0.0, p.y);
      vShow *= smoothstep(2.0, 6.0, -max(head.z, tail.z));
      if (vShow <= 0.0) mvPosition = vec4(0.0, 0.0, 9.0, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform float uLight;
    varying vec2 vUv;
    varying float vShow;
    #include <common>
    #include <fog_pars_fragment>
    void main() {
      float line = (1.0 - abs(vUv.x * 2.0 - 1.0)) * smoothstep(0.0, 0.7, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
      float a = line * vShow * 0.42;
      vec3 colour = mix(vec3(0.72, 0.8, 0.95), vec3(1.3, 1.45, 2.0), uLight);
      gl_FragColor = vec4(colour * a, a * 0.7);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const CLOUD = {
  vertexShader: /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec4 uCraft;
    uniform vec3 uShift;
    varying vec2 vUv;
    varying vec3 vAt;    // relative to the craft
    varying vec2 vSelf;  // seed, opacity
    #include <fog_pars_vertex>
    const vec3 BOX = vec3(104.0, 30.0, 170.0);
    void main() {
      vec3 corner = uCraft.xyz + vec3(-52.0, 0.0, -150.0);
      corner.y = -3.0;
      vec3 p = corner + mod(aSeed.xyz * BOX + vec3(uShift.x * 0.3 + uTime * 0.8, 0.0, 0.0) - corner, BOX);
      vec3 inside = (p - corner) / BOX;
      float size = 9.0 + 11.0 * aSeed.w;
      vec4 mvPosition = viewMatrix * vec4(p, 1.0);
      vec2 spread = position.xy * vec2(size * 1.5, size * 0.62);
      mvPosition.xy += spread;
      vUv = position.xy + 0.5;
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vAt = p + right * spread.x + up * spread.y - uCraft.xyz;
      float show = smoothstep(0.0, 0.25, inside.z) * smoothstep(0.0, 0.08, inside.x) * (1.0 - smoothstep(0.92, 1.0, inside.x));
      vSelf = vec2(aSeed.w, show * smoothstep(3.0, 13.0, -mvPosition.z));
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime, uLight, uTear;
    varying vec2 vUv;
    varying vec3 vAt;
    varying vec2 vSelf;
    #include <common>
    #include <fog_pars_fragment>
    void main() {
      vec2 q = vUv * 2.0 - 1.0;
      float edge = 1.0 - dot(q, q);
      if (edge <= 0.0 || vSelf.y <= 0.0) discard;
      float broad = texture2D(uMap, vUv * vec2(0.55, 0.3) + vSelf.x * 7.0).g;
      float fine = texture2D(uMap, vUv * vec2(1.7, 0.8) + vSelf.x * 3.0 + vec2(uTime * 0.012, 0.0)).b;
      float body = smoothstep(0.32, 0.95, broad * 0.7 + fine * 0.45) * smoothstep(0.0, 0.6, edge);
      // The craft tears a ragged hole that widens behind it.
      float r = length(vAt.xy);
      float hole = (2.0 + max(0.0, vAt.z) * 0.22) * (0.7 + 0.8 * fine) * uTear;
      float torn = smoothstep(-5.0, 1.0, vAt.z);
      float gap = mix(1.0, smoothstep(hole * 0.75, hole * 1.25, r), torn);
      float curl = torn * smoothstep(hole * 0.8, hole * 1.15, r) * (1.0 - smoothstep(hole * 1.15, hole * 2.0, r));
      // Thin around the line of fire, further ahead.
      float thin = mix(1.0, smoothstep(5.0, 17.0, r), smoothstep(8.0, 30.0, -vAt.z));
      float a = body * vSelf.y * gap * thin * (0.42 + 0.3 * curl);
      vec3 colour = mix(vec3(0.34, 0.39, 0.52), vec3(0.78, 0.82, 0.92), broad * 0.5 + vUv.y * 0.5);
      colour += vec3(0.3, 0.36, 0.62) * uLight;
      float haze = 0.0;
      #ifdef USE_FOG
        haze = smoothstep(fogNear, fogFar, vFogDepth);
        colour = mix(colour, fogColor, haze);
      #endif
      gl_FragColor = vec4(colour * a, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function createWeather(scene) {
  const shared = { uTime: { value: 0 }, uCraft: { value: new THREE.Vector4() }, uShift: { value: new THREE.Vector3() }, uLight: { value: 0 } };
  const pace = { value: new THREE.Vector4(0, 0, 0, OPEN_SKY) };
  const tear = { value: 1 };
  const rain = createQuads(scene, DROPS, { ...shared, uPace: pace }, RAIN);
  const wisps = createQuads(scene, WISPS, { ...shared, uTear: tear, uMap: { value: createNoiseTexture() } }, CLOUD);
  rain.renderOrder = 9;
  wisps.renderOrder = 7;
  const wind = { x: 0, y: 0, left: 0 };
  let on = false;
  let amount = 0;
  let wanted = 0;
  let pull = 1; // 1/s

  return {
    onEvent(event) {
      if (event.type === 'start') {
        const climate = climateOf(event.stage);
        on = wisps.visible = Boolean(climate);
        rain.visible = false;
        amount = wanted = climate?.rain ?? 0;
        pace.value.w = climate?.ceiling ?? OPEN_SKY;
        wind.left = 0;
      } else if (event.type === 'weather') {
        wanted = event.rain ?? wanted;
        pace.value.w = event.ceiling ?? pace.value.w;
        pull = 3 / Math.max(0.1, event.seconds ?? 2);
      } else if (event.type === 'gust') Object.assign(wind, { x: event.x, y: event.y ?? 0, left: event.seconds ?? 1.2 });
    },
    update({ player: p, speed }, dt) {
      if (!on) return;
      amount = damp(amount, wanted, pull, dt);
      if (Math.abs(amount - wanted) < 0.004) amount = wanted;
      rain.visible = amount > 0;
      wind.left -= dt;
      const blowing = wind.left > 0 ? 1 : 0;
      pace.value.x = damp(pace.value.x, 2.5 + wind.x * 16 * blowing, 4, dt);
      pace.value.y = damp(pace.value.y, -FALL + wind.y * 9 * blowing, 4, dt);
      pace.value.z = speed;
      shared.uShift.value.x += pace.value.x * dt;
      shared.uShift.value.y += pace.value.y * dt;
      shared.uTime.value += dt;
      shared.uCraft.value.set(p.x, p.y, p.z, amount);
      shared.uLight.value = skyLight.value;
      tear.value = 1 + (p.boosting ? 0.35 : 0) + (p.rollT > 0 && !prefersReducedMotion() ? 0.7 : 0);
    },
  };
}
