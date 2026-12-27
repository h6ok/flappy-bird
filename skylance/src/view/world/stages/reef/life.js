/** Small life of the reef: shoals below the surface, drifting plankton, shafts of light. All of it moves in shaders. */
import * as THREE from 'three';
import { createRng } from '../../../../core/math.js';
import { REEF_HEAD, REEF_TAIL } from './light.js';

function layer(base, attributes, count, { vertexShader, fragmentShader, ...options }, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(base.attributes)) geometry.setAttribute(name, attribute);
  if (base.index) geometry.setIndex(base.index);
  for (const [name, array] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(array), 4));
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `${REEF_HEAD}\n${vertexShader}`,
    fragmentShader: `${REEF_HEAD}\n${fragmentShader}`.replace('TAIL', REEF_TAIL),
    ...options,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
const many = (count, seed, make) => {
  const rng = createRng(seed);
  return Array.from({ length: count }, (_, i) => make(rng, i)).flat();
};

const SHOAL_DEPTH = 210;
const PER_SHOAL = 26;

/** Fish in shoals that wind through the shallows and burst apart below the craft. */
export function createShoals(uniforms) {
  const fish = new THREE.BufferGeometry();
  // Seen from above: a spindle with a tail; z runs from nose to tail.
  const [nose, left, right, top, waist, tailL, tailR] = [[0, 0, -0.62], [-0.17, 0, -0.1], [0.17, 0, -0.1], [0, 0.13, -0.12], [0, 0, 0.42], [-0.2, 0, 0.78], [0.2, 0, 0.78]];
  fish.setAttribute('position', new THREE.Float32BufferAttribute([nose, left, top, nose, top, right, left, waist, top, top, waist, right, waist, tailL, tailR].flat(), 3));
  const count = PER_SHOAL * 9;
  return layer(fish, {
    seed: many(count, 41, (rng) => [rng(), rng(), rng(), rng()]),
    shoal: many(count, 1, (_, i) => {
      const s = Math.floor(i / PER_SHOAL);
      return [((s * 37) % 50) - 25, s * (SHOAL_DEPTH / 9) + ((s * 13) % 11), 0.8 + ((s * 7) % 5) * 0.22, s];
    }),
  }, count, {
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 seed, shoal;
      varying vec3 vWorld;
      varying float vStripe, vKind;
      void main() {
        float t = uTime * (0.5 + 0.12 * shoal.z) + shoal.w * 5.0;
        // Each shoal swims a slow loop; its fish trail one another along it.
        float lag = seed.x * 1.3;
        float turn = t - lag;
        vec2 path = vec2(cos(turn) * 11.0 + cos(turn * 2.3) * 3.0, sin(turn) * 8.0);
        vec2 way = normalize(vec2(-sin(turn) * 11.0 - sin(turn * 2.3) * 6.9, cos(turn) * 8.0));
        vec2 aside = vec2(-way.y, way.x) * (seed.y - 0.5) * 5.0 + way * (seed.z - 0.5) * 2.0;
        float z = mod(uTravel - shoal.y, ${SHOAL_DEPTH.toFixed(1)}) - ${(SHOAL_DEPTH - 25).toFixed(1)};
        vec3 at = vec3(shoal.x + path.x + aside.x, -1.15 - seed.w * 1.5, z + cameraPosition.z + path.y + aside.y);
        // They dart away from the craft's shadow.
        vec2 off = at.xz - uShip.xz;
        float fear = exp(-dot(off, off) * 0.006) * uShip.w;
        at.xz += normalize(off + vec2(0.01)) * fear * 9.0;
        way = normalize(mix(way, normalize(off + vec2(0.01)), fear));
        vec3 p = position * (0.8 + shoal.z * 0.45);
        p.x += sin(uTime * (9.0 + fear * 12.0) + seed.x * 30.0 + position.z * 3.2) * 0.14 * (position.z + 0.7);
        at.xz += vec2(way.y, -way.x) * p.x - way * p.z;
        at.y += p.y - fear * 0.5;
        vWorld = at;
        vStripe = position.y * 5.0 + position.z * 0.5;
        vKind = fract(shoal.w * 0.37);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying float vStripe, vKind;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec3 body = mix(vec3(0.95, 0.5, 0.28), vec3(0.25, 0.4, 0.75), step(0.45, vKind));
        vec3 c = body * (key * keyPower * 0.26 + fillSky * fillPower * 0.3) * (0.6 + max(vStripe, 0.0));
        c += mix(vec3(0.05, 0.9, 0.75), vec3(0.3, 0.5, 1.0), vKind) * uNight * (0.35 + 0.9 * smoothstep(0.1, 0.5, vStripe)) * min(awake(vWorld), 2.2) * 0.7;
        c = underWater(c, -vWorld.y, view);
        gl_FragColor = vec4(inHaze(c, horizon, -view, dist, fogNear, fogFar), 1.0);
        TAIL
      }`,
  }, uniforms);
}

const MOTES = 420;
const MOTE_DEPTH = 150;
const MOTE_HEIGHT = 26;

/** Plankton that leaves the water at night and hangs in the air; the craft leaves an eddy in it. */
export function createPlankton(uniforms) {
  const own = { uSwarm: { value: 0 }, uStretch: { value: 0 } };
  const card = new THREE.PlaneGeometry(2, 2);
  const mesh = layer(card, { seed: many(MOTES, 71, (rng) => [(rng() - 0.5) * 96, rng() * MOTE_HEIGHT, rng() * MOTE_DEPTH, rng()]) }, MOTES, {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uSwarm, uStretch;
      varying vec2 vAt;
      varying vec3 vLight;
      void main() {
        float z = mod(uTravel + seed.z, ${MOTE_DEPTH.toFixed(1)}) - ${MOTE_DEPTH.toFixed(1)} + 16.0;
        float rise = mod(seed.y + uTime * (0.5 + seed.w * 1.1), ${MOTE_HEIGHT.toFixed(1)});
        vec3 at = vec3(seed.x, rise + 0.2, z + cameraPosition.z);
        at.x += sin(uTime * 0.6 + seed.w * 40.0) * 1.3;
        at.z += cos(uTime * 0.5 + seed.w * 70.0) * 1.3;
        vec3 off = at - uShip.xyz;
        float close = exp(-dot(off.xy, off.xy) * 0.03) * smoothstep(-7.0, 9.0, off.z) * exp(-max(off.z, 0.0) * 0.08) * uShip.w;
        // Pushed aside and set spinning behind the wings.
        at.xy += normalize(off.xy + vec2(0.01)) * close * 4.0 + vec2(-off.y, off.x) * close * 0.6;
        float there = step(seed.w * 0.98 + 0.01, uSwarm);
        float size = (0.055 + 0.07 * fract(seed.w * 7.3)) * (1.0 + close * 1.4) * there;
        vec4 mv = viewMatrix * vec4(at, 1.0);
        // Never smaller than about a pixel, only fainter.
        float dist = -mv.z;
        float least = max(size, dist * 0.0022 * there);
        mv.xy += position.xy * least;
        float fade = smoothstep(1.5, 8.0, dist) * (1.0 - smoothstep(${(MOTE_DEPTH * 0.55).toFixed(1)}, ${(MOTE_DEPTH - 20).toFixed(1)}, dist)) * smoothstep(0.0, 1.5, rise) * (1.0 - smoothstep(${(MOTE_HEIGHT * 0.6).toFixed(1)}, ${MOTE_HEIGHT.toFixed(1)}, rise));
        vec3 tone = mix(vec3(0.1, 0.95, 0.78), vec3(0.42, 0.55, 1.0), step(0.6, fract(seed.w * 13.0)));
        vLight = tone * fade * (0.75 + 0.35 * sin(uTime * 2.0 + seed.w * 90.0) + close * 2.2) * (size / max(least, 0.001)) * 1.25;
        vAt = position.xy;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vLight;
      void main() {
        float d = max(1.0 - length(vAt), 0.0);
        gl_FragColor = vec4(vLight * (d * d * 1.2 + smoothstep(0.62, 0.9, d) * 1.5), 1.0);
        TAIL
      }`,
  }, { ...uniforms, ...own });
  mesh.renderOrder = 13;
  return { object: mesh, /** @param {number} share of the motes that are awake */ setSwarm(share) { own.uSwarm.value = share; mesh.visible = share > 0.01; } };
}

const SPORES = 520;

/** The old coral lets its spores go: a slow fountain of lights around a place. */
export function createSpawning(uniforms) {
  const own = { uSource: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const mesh = layer(new THREE.PlaneGeometry(2, 2), { seed: many(SPORES, 93, (rng) => [rng(), rng(), rng(), rng()]) }, SPORES, {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform vec4 uSource;
      varying vec2 vAt;
      varying vec3 vLight;
      void main() {
        float t = fract(seed.x + uTime * (0.035 + seed.y * 0.03));
        float a = seed.z * 6.283 + uTime * 0.12 + t * 2.2;
        float reach = sqrt(seed.w) * 40.0;
        vec3 at = uSource.xyz + vec3(cos(a) * reach, 40.0 + seed.y * 26.0 + t * 62.0 - t * t * 16.0, sin(a) * reach);
        at.x += sin(uTime * 0.7 + seed.w * 30.0) * 2.0 - uSource.x * t * 0.5;
        vec4 mv = viewMatrix * vec4(at, 1.0);
        float size = max(0.26 + seed.w * 0.3, -mv.z * 0.0026);
        mv.xy += position.xy * size;
        vec3 tone = mix(vec3(0.62, 0.52, 1.0), vec3(0.3, 0.95, 0.9), step(0.55, seed.y));
        vLight = tone * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t)) * uSource.w * 1.5;
        vAt = position.xy;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vLight;
      void main() {
        float d = max(1.0 - length(vAt), 0.0);
        gl_FragColor = vec4(vLight * (d * d + smoothstep(0.6, 0.9, d)), 1.0);
        TAIL
      }`,
  }, { ...uniforms, ...own });
  mesh.renderOrder = 13;
  mesh.visible = false;
  return {
    object: mesh,
    /** @param {number} strength 0..1 */
    set(x, z, strength) {
      own.uSource.value.set(x, 0, z, strength);
      mesh.visible = strength > 0.01;
    },
  };
}

const SHAFTS = 34;
const SHAFT_DEPTH = 420;

/** Beams of low sun between the towers; at night, faint ones rise from the water. */
export function createShafts(uniforms) {
  const own = { uStrength: { value: 0 } };
  const card = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  const mesh = layer(card, {
    seed: many(SHAFTS, 57, (rng, i) => [(i % 2 ? 1 : -1) * (25 + rng() * 60), 4 + rng() * 9, (i / SHAFTS) * SHAFT_DEPTH, rng()]),
  }, SHAFTS, {
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      varying vec2 vAt;
      varying float vFade;
      void main() {
        float z = mod(uTravel + seed.z, ${SHAFT_DEPTH.toFixed(1)}) - ${SHAFT_DEPTH.toFixed(1)} + 30.0;
        // By day they fall from the sun's side, by night they stand up from the sea.
        vec3 lean = normalize(mix(vec3(-0.62, 1.0, -0.25), vec3(0.1 * sin(seed.w * 20.0), 1.0, 0.0), uNight));
        float high = mix(74.0, 34.0 + seed.w * 22.0, uNight);
        vec3 at = vec3(seed.x, -0.5, z + cameraPosition.z) + lean * position.y * high;
        vec3 across = normalize(cross(lean, at - cameraPosition));
        at += across * position.x * seed.y * (0.55 + position.y * 0.9);
        vAt = vec2(position.x * 2.0, position.y);
        float breath = 0.55 + 0.45 * sin(uTime * 0.35 + seed.w * 50.0);
        vFade = breath * smoothstep(12.0, 60.0, abs(z)) * (1.0 - smoothstep(${(SHAFT_DEPTH * 0.55).toFixed(1)}, ${(SHAFT_DEPTH - 40).toFixed(1)}, abs(z)));
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      varying vec2 vAt;
      varying float vFade;
      void main() {
        float side = max(1.0 - vAt.x * vAt.x, 0.0);
        float dust = texture2D(tile, vec2(vAt.x * 0.14 + vFade * 0.2, vAt.y * 0.35 - uTime * 0.012)).a;
        float along = smoothstep(0.0, 0.08, vAt.y) * pow(1.0 - vAt.y, 1.3);
        vec3 tone = mix(sun * 0.34, vec3(0.02, 0.17, 0.2), uNight);
        gl_FragColor = vec4(tone * side * side * along * (0.35 + dust) * vFade * uStrength, 1.0);
        TAIL
      }`,
  }, { ...uniforms, ...own });
  mesh.renderOrder = 11;
  return { object: mesh, set(strength) { own.uStrength.value = strength; mesh.visible = strength > 0.01; } };
}
