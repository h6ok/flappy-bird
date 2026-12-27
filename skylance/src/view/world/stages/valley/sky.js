/** Sky over Spore Valley: a veiled dusk, and beyond the slopes more of the same, as tall as mountains. */
import * as THREE from 'three';
import { createRng } from '../../../../core/math.js';
import { VALLEY_HEAD, VALLEY_TAIL } from './light.js';

export function createValleyDome(uniforms) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999; // always behind everything
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float up = max(dir.y, 0.0);
        vec3 sky = mix(lowSky(horizon, dir), zenith, smoothstep(0.02, 0.5, up));
        // Sheets of old cloud, lit from below where the sun went down.
        vec2 p = dir.xz / (up + 0.16);
        float slow = texture2D(tile, p * vec2(0.06, 0.035) + vec2(uTime * 0.0007, 0.0)).a;
        float cloud = slow * 0.6 + texture2D(tile, p * vec2(0.19, 0.1) + slow * 0.1).a * 0.4;
        float toSun = max(dot(dir, SUN_DIR), 0.0);
        float cover = smoothstep(0.42, 0.66, cloud) * smoothstep(0.03, 0.2, dir.y);
        vec3 lit = mix(cloudShade, cloudLit, (1.0 - smoothstep(0.46, 0.76, cloud)) * (0.25 + 0.75 * toSun * toSun));
        sky = mix(sky, lit, cover * 0.8);
        // The sun is no more than a pale place in the mist, wide and flat.
        vec3 off = (dir - SUN_DIR) * vec3(0.8, 1.2, 1.0);
        float r = length(off);
        sky += sun * sunPower * (exp(-r * 7.0) * 0.1 + exp(-r * 22.0) * 0.18) * (1.0 - cover * 0.5);
        gl_FragColor = vec4(sky, 1.0);
        ${VALLEY_TAIL}
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the solid world, so hidden sky costs nothing
  return dome;
}

const DEPTH = 900;

/** Growths beyond the slopes, as shapes in the haze. They creep by. */
export function createFarGrowth(uniforms, geometry, count, seed, { near, far, size }) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${VALLEY_HEAD}
      attribute vec4 shape, life;
      varying vec3 vDir, vNormalW;
      varying float vHaze, vUp, vGlow;
      void main() {
        vec4 world = instanceMatrix * vec4(position, 1.0);
        float middle = mod(instanceMatrix[3].z + uTravel * 0.25, ${DEPTH.toFixed(1)}) - ${DEPTH.toFixed(1)} + uBehind;
        world.z += middle - instanceMatrix[3].z + cameraPosition.z;
        vHaze = smoothstep(${(DEPTH * 0.2).toFixed(1)}, ${DEPTH.toFixed(1)}, abs(middle) + uBehind * 0.5);
        vUp = world.y;
        vGlow = life.x;
        vNormalW = mat3(instanceMatrix) * shape.xyz;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      varying vec3 vDir, vNormalW;
      varying float vHaze, vUp, vGlow;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 n = normalize(vNormalW);
        vec3 c = mountain * (0.65 + 0.5 * max(dot(n, KEY_DIR) * 0.6 + 0.4, 0.0));
        c += vec3(0.4, 0.55, 0.18) * vGlow * uGlow * 0.12;
        float mist = 1.0 - smoothstep(10.0, 90.0, vUp);
        gl_FragColor = vec4(mix(c, lowSky(horizon, dir), max(vHaze, 0.3 + mist * 0.6)), 1.0);
        ${VALLEY_TAIL}
      }`,
  }), count);
  const rng = createRng(seed);
  const helper = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 ? 1 : -1;
    helper.position.set(side * (near + rng() * (far - near)), 0, -((i + rng() * 0.7) / count) * DEPTH);
    helper.rotation.y = rng() * 6.28;
    const s = size[0] + rng() * (size[1] - size[0]);
    helper.scale.set(s * (0.9 + rng() * 0.5), s, s * (0.9 + rng() * 0.5));
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  }
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}

/** Where the second lamp stands: seen from the clearing before the nest, and coming no nearer than this. */
const LAMP = { x: -112, y: 6, size: 1.9, seen: 4900, near: 5400, from: 600, to: 400 };

/** The second lamp, overgrown, a long way behind the nest. Its lens still holds a little light. */
export function createLamp(uniforms, geometry) {
  const own = { uLens: { value: 0 }, uThere: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, ...own },
    vertexShader: /* glsl */ `
      ${VALLEY_HEAD}
      attribute vec4 shape, tint, life;
      varying vec3 vDir, vNormalW, vTint;
      varying float vUp, vGlow;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vUp = world.y;
        vGlow = life.x * step(0.9, shape.w);
        vNormalW = shape.xyz;
        vTint = tint.rgb * tint.rgb * tint.a;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      uniform float uLens, uThere;
      varying vec3 vDir, vNormalW, vTint;
      varying float vUp, vGlow;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 n = normalize(vNormalW);
        vec3 light = key * keyPower * max(dot(n, KEY_DIR) * 0.7 + 0.3, 0.0) + fillSky * fillPower;
        light += rim * rimPower * max(dot(n, BACK_DIR), 0.0);
        vec3 c = mix(mountain * 0.45, vTint * light * 0.3183, 0.4);
        float haze = mix(1.0, 0.34 + 0.5 * (1.0 - smoothstep(4.0, 60.0, vUp)), uThere);
        c = mix(c, lowSky(horizon, dir), haze);
        c += vec3(0.95, 0.97, 0.85) * vGlow * uLens;
        gl_FragColor = vec4(c, 1.0);
        ${VALLEY_TAIL}
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.scale.setScalar(LAMP.size);
  mesh.rotation.y = 0.6;
  return {
    object: mesh,
    /** @param {number} distance along the rail @param {number} freed 0..1, whether the nest has been left in peace */
    update(distance, freed) {
      const there = THREE.MathUtils.smoothstep(distance, LAMP.seen, LAMP.near);
      own.uThere.value = there;
      own.uLens.value = there * (0.45 + 0.5 * freed);
      mesh.position.set(LAMP.x, LAMP.y, -distance - THREE.MathUtils.lerp(LAMP.from, LAMP.to, there));
      mesh.visible = there > 0;
    },
  };
}
