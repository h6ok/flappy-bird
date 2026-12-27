/**
 * Every short-lived sprite in one instanced draw call. A particle is written
 * once when it spawns; the vertex shader then moves it in closed form, so live
 * particles cost no CPU time. The buffer is a ring: when it is full, the oldest
 * particle is reused.
 */
import * as THREE from 'three';
import { createNoiseTexture } from './noise-texture.js';

export const PARTICLE_BUDGET = 2400;

/** Sprite looks. GLOW, STREAK and the rings add light, the others cover. A MOTE is a glow that sways and twinkles,
 * a PETAL a thin leaf that tumbles. */
export const KIND = { GLOW: 0, SMOKE: 1, FIRE: 2, STREAK: 3, RING: 4, FLAT_RING: 5, BUBBLE: 6, MOTE: 7, PETAL: 8 };

const STRIDE = 24;

const vertexShader = /* glsl */ `
  attribute vec3 aOrigin;
  attribute vec4 aVelocity; // xyz, drag
  attribute vec4 aTiming;   // birth, life, gravity, seed
  attribute vec4 aSize;     // start, end, tail seconds, spin
  attribute vec4 aHot;
  attribute vec4 aCold;
  attribute float aKind;
  uniform float uTime;
  varying vec2 vUv;
  varying vec4 vHot;
  varying vec4 vCold;
  varying vec4 vInfo; // age 0..1, kind, seed, tilt of a petal
  varying float vSink;
  #include <fog_pars_vertex>

  vec3 travel(float t) {
    float k = aVelocity.w;
    float reach = k > 0.001 ? (1.0 - exp(-k * t)) / k : t;
    vec3 p = aOrigin + aVelocity.xyz * reach;
    p.y -= 0.5 * aTiming.z * t * t;
    return p;
  }

  void main() {
    float age = uTime - aTiming.x;
    float t = age / max(aTiming.y, 0.001);
    vUv = position.xy + 0.5;
    vHot = aHot;
    vCold = aCold;
    vInfo = vec4(t, aKind, aTiming.w, 1.0);
    vSink = 1.0;
    vec4 mvPosition = vec4(0.0, 0.0, 1.0, 1.0);
    if (t < 0.0 || t >= 1.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      #ifdef USE_FOG
        vFogDepth = 0.0;
      #endif
      return;
    }
    float grow = 1.0 - (1.0 - t) * (1.0 - t) * (1.0 - t);
    float size = mix(aSize.x, aSize.y, aKind == 3.0 ? t : grow);
    vec3 centre = travel(age);
    if (aKind > 5.5) {
      // Bubbles and motes wander on their way.
      float way = aTiming.w * 6.283;
      centre.x += (sin(age * 2.3 + way) - sin(way)) * 0.45;
      centre.y += (sin(age * 1.7 + way * 2.0) - sin(way * 2.0)) * 0.3;
    }
    if (aKind > 4.5 && aKind < 5.5) {
      // Lies on the water.
      float s = sin(aSize.w), c = cos(aSize.w);
      vec2 q = mat2(c, s, -s, c) * position.xy * size;
      mvPosition = modelViewMatrix * vec4(centre + vec3(q.x, 0.0, q.y), 1.0);
    } else if (aKind == 3.0) {
      vec4 head = modelViewMatrix * vec4(centre, 1.0);
      vec4 tail = modelViewMatrix * vec4(travel(max(0.0, age - aSize.z)), 1.0);
      vec2 along = head.xy - tail.xy;
      float len = length(along);
      along = len > 0.0001 ? along / len : vec2(0.0, 1.0);
      vec2 side = vec2(-along.y, along.x);
      mvPosition = mix(tail, head, position.y + 0.5);
      mvPosition.xy += along * position.y * size + side * position.x * size;
    } else {
      float a = aTiming.w * 6.283 + aSize.w * age;
      float s = sin(a), c = cos(a);
      mvPosition = modelViewMatrix * vec4(centre, 1.0);
      vec2 leaf = position.xy;
      if (aKind > 7.5) {
        vInfo.w = cos(age * (4.0 + aTiming.w * 5.0) + aTiming.w * 40.0);
        leaf.x *= 0.12 + 0.88 * abs(vInfo.w);
      }
      vec2 corner = mat2(c, s, -s, c) * leaf * size;
      mvPosition.xy += corner;
      // Soften where a sprite dips into the water.
      float height = centre.y + corner.x * viewMatrix[1][0] + corner.y * viewMatrix[1][1];
      vSink = height / (0.12 * size + 0.05);
    }
    // Sprites thin out right in front of the lens instead of filling the screen.
    float near = smoothstep(1.0, 5.0, -mvPosition.z);
    vHot.a *= near;
    vCold.a *= near;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vUv;
  varying vec4 vHot;
  varying vec4 vCold;
  varying vec4 vInfo;
  varying float vSink;
  #include <common>
  #include <fog_pars_fragment>

  void main() {
    float t = vInfo.x;
    float kind = vInfo.y;
    vec4 map = texture2D(uMap, vUv);
    vec2 q = vUv * 2.0 - 1.0;
    float r = length(q);
    vec4 colour = mix(vHot, vCold, t);
    vec3 light = vec3(0.0);  // added
    vec3 paint = vec3(0.0);  // covers, premultiplied
    float cover = 0.0;

    if (kind < 0.5) {
      light = colour.rgb * colour.a * map.a;
      cover = min(0.6, map.a * colour.a * 0.7); // dims the backdrop, so the hue survives
    } else if (kind < 1.5) {
      float body = smoothstep(t * 0.55, t * 0.55 + 0.32, map.r) * (1.0 - smoothstep(0.6, 1.0, t));
      cover = body * colour.a;
      paint = colour.rgb * (0.55 + 0.6 * map.g) * (1.0 + 0.22 * q.y) * cover;
    } else if (kind < 2.5) {
      // Burning gas: white-hot at first, reddening into smoke from the edges.
      float edge = 0.04 + t * 0.5;
      float body = smoothstep(edge, edge + 0.34, map.r);
      float heat = clamp(1.12 - t * 1.75 - r * 0.42 + (map.b - 0.4) * 0.75, 0.0, 1.0);
      vec3 flame = mix(vHot.rgb * vec3(0.5, 0.18, 0.12), vHot.rgb, smoothstep(0.05, 0.6, heat));
      flame = mix(flame, vec3(3.4, 2.1, 0.7), smoothstep(0.7, 1.05, heat));
      cover = body * mix(vHot.a * 0.95, vCold.a, smoothstep(0.1, 0.7, t)) * (1.0 - smoothstep(0.55, 1.0, t));
      paint = vCold.rgb * (0.5 + 0.7 * map.g) * cover * (1.0 - smoothstep(0.1, 0.5, heat));
      light = flame * smoothstep(0.0, 0.35, heat) * (0.45 + 0.75 * map.g) * body * vHot.a * 0.85;
    } else if (kind < 3.5) {
      float line = (1.0 - abs(q.x)) * smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
      light = colour.rgb * colour.a * line * (1.0 - t * t);
    } else if (kind > 7.5) {
      // Petals, leaves and wing scales: one shape, lit as they turn over.
      float w = abs(q.x) / max(0.02, 0.78 * sqrt(max(0.0, 1.0 - q.y * q.y)) * (0.72 + 0.28 * q.y));
      float body = (1.0 - smoothstep(0.86, 1.0, w)) * (1.0 - smoothstep(0.86, 1.0, 1.0 - smoothstep(0.0, 0.14, 1.0 - abs(q.y))));
      float fade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.75, 1.0, t));
      cover = body * colour.a * fade;
      paint = colour.rgb * (0.62 + 0.38 * vInfo.w) * (0.85 + 0.15 * q.y) * (1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.12, abs(q.x)))) * cover;
      light = colour.rgb * pow(abs(vInfo.w), 24.0) * 0.5 * cover;
    } else if (kind > 6.5) {
      float twinkle = 0.62 + 0.38 * sin(t * 19.0 + vInfo.z * 40.0);
      float body = exp(-r * r * 7.0) - 0.001;
      float core = 1.0 - smoothstep(0.05, 0.24, r);
      float show = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.6, 1.0, t)) * colour.a;
      light = (colour.rgb * body + vec3(1.1) * core) * show * twinkle;
      cover = min(0.7, body) * show * 0.6;
    } else if (kind > 5.5) {
      // A thin skin with a bright edge and the sky mirrored in it. It pops at the end.
      float rim = smoothstep(0.55, 0.86, r) * (1.0 - smoothstep(0.88, 0.96, r));
      float shine = 1.0 - smoothstep(0.08, 0.2, length(q - vec2(-0.32, 0.38)));
      float show = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.94, 1.0, t)) * colour.a;
      light = (colour.rgb * (rim + 0.05 * step(r, 0.9)) + vec3(0.9) * shine) * show;
      cover = (rim * 0.4 + shine * 0.6) * show;
    } else {
      float width = mix(0.07, 0.018, t);
      float ring = (1.0 - smoothstep(0.0, width, abs(r - 0.93 + width)));
      float inner = smoothstep(0.25, 0.95, r) * step(r, 0.94) * 0.1;
      light = colour.rgb * colour.a * (ring + inner) * (1.0 - t) * (0.75 + 0.5 * map.g);
      cover = ring * colour.a * (1.0 - t) * 0.5;
    }

    float dry = clamp(vSink, 0.0, 1.0);
    paint *= dry;
    cover *= dry;
    light *= dry;
    if (cover + light.r + light.g + light.b < 0.004) discard;
    float haze = 0.0;
    #ifdef USE_FOG
      #ifdef FOG_EXP2
        haze = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      #else
        haze = smoothstep(fogNear, fogFar, vFogDepth);
      #endif
      paint = mix(paint, fogColor * cover, haze);
    #endif
    gl_FragColor = vec4(paint + light * (1.0 - haze * 0.7), cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/**
 * A look, reused for every particle of that sort.
 * @typedef {{ kind: number, life: number, size: [number, number], hot: number[], cold: number[],
 *   drag?: number, gravity?: number, tail?: number, spin?: number }} ParticleStyle
 */

export function createParticles(scene) {
  const data = new Float32Array(PARTICLE_BUDGET * STRIDE).fill(0);
  const buffer = new THREE.InstancedInterleavedBuffer(data, STRIDE).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  let offset = 0;
  for (const [name, size] of [['aOrigin', 3], ['aVelocity', 4], ['aTiming', 4], ['aSize', 4], ['aHot', 4], ['aCold', 4], ['aKind', 1]]) {
    geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, size, offset));
    offset += size;
  }
  geometry.instanceCount = PARTICLE_BUDGET;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uMap: { value: createNoiseTexture() } },
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Premultiplied: light is added, paint covers, both in one draw call.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);

  let now = 1;
  let next = 0;
  let dirtyFrom = 0;
  let dirty = 0;

  return {
    /**
     * @param {ParticleStyle} style
     * @param {number} [size] scales the sprite @param {number} [life] scales the lifetime
     * @param {number[]} [tint] replaces the hot colour
     */
    spawn(style, x, y, z, vx = 0, vy = 0, vz = 0, size = 1, life = 1, tint = style.hot) {
      const k = next * STRIDE;
      data[k] = x; data[k + 1] = y; data[k + 2] = z;
      data[k + 3] = vx; data[k + 4] = vy; data[k + 5] = vz; data[k + 6] = style.drag ?? 0;
      data[k + 7] = now; data[k + 8] = style.life * life; data[k + 9] = style.gravity ?? 0; data[k + 10] = Math.random();
      data[k + 11] = style.size[0] * size; data[k + 12] = style.size[1] * size; data[k + 13] = style.tail ?? 0;
      data[k + 14] = (style.spin ?? 0) * (Math.random() * 2 - 1);
      data[k + 15] = tint[0]; data[k + 16] = tint[1]; data[k + 17] = tint[2]; data[k + 18] = style.hot[3];
      data[k + 19] = style.cold[0]; data[k + 20] = style.cold[1]; data[k + 21] = style.cold[2]; data[k + 22] = style.cold[3];
      data[k + 23] = style.kind;
      if (dirty === 0) dirtyFrom = next;
      dirty += 1;
      next = (next + 1) % PARTICLE_BUDGET;
    },
    clear() {
      data.fill(0);
      dirty = PARTICLE_BUDGET;
      dirtyFrom = next = 0;
    },
    update(dt) {
      now += dt;
      material.uniforms.uTime.value = now;
      if (dirty === 0) return;
      const end = dirtyFrom + dirty;
      if (dirty >= PARTICLE_BUDGET) buffer.addUpdateRange(0, data.length);
      else {
        buffer.addUpdateRange(dirtyFrom * STRIDE, Math.min(dirty, PARTICLE_BUDGET - dirtyFrom) * STRIDE);
        if (end > PARTICLE_BUDGET) buffer.addUpdateRange(0, (end - PARTICLE_BUDGET) * STRIDE);
      }
      buffer.needsUpdate = true;
      dirty = 0;
    },
  };
}
