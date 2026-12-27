/** Sky dome, drifting cloud banks and the hazy mountains on the horizon. */
import * as THREE from 'three';
import { createRng } from '../../core/math.js';
import { LOW_SKY, glslVec3 } from './atmosphere.js';
import { cloudGeometry, mountainGeometry } from './models/sky.js';

/** Depth of the slow parallax layers; inside the camera's far plane. */
const DEPTH = 820;
/** Direction of the moon. */
const MOON = new THREE.Vector3(-0.72, 0.36, 0.55).normalize();

/** The backdrop: sky, high clouds, sun and moon. */
export function createDome({ uniforms }, tile) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { ...uniforms, tile: { value: tile } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999; // always behind everything
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 horizon, zenith, sun, cloudLit, cloudShade;
      uniform float sunPower, uTravel, uTime, uMood, uFlash;
      uniform sampler2D tile;
      varying vec3 vDir;
      ${LOW_SKY}
      const vec3 MOON = ${glslVec3(MOON)};
      void main() {
        vec3 dir = normalize(vDir);
        float s = max(dot(dir, SUN_DIR), 0.0);
        vec3 sky = mix(lowSky(horizon, dir), zenith, smoothstep(0.06, 0.6, dir.y));

        // High cloud on a flat layer overhead, stretched along the wind.
        float up = max(dir.y, 0.0);
        vec2 p = dir.xz / (up + 0.09);
        vec2 q = vec2(p.x * 0.16, p.y * 0.055 - uTravel * 0.00002) + uTime * 0.0012;
        float veil = texture2D(tile, q).a * 0.65 + texture2D(tile, q * 2.7 + 0.31).a * 0.35;
        float cover = smoothstep(mix(0.5, 0.36, uMood), mix(0.74, 0.62, uMood), veil);
        cover *= smoothstep(0.03, 0.22, dir.y) * mix(0.62, 0.92, uMood);
        vec3 high = mix(cloudShade, cloudLit, clamp(0.45 + veil * 0.5 + s * s * 0.5 - uMood * 0.35, 0.0, 1.2));
        sky = mix(sky, high, cover);
        sky += vec3(0.5, 0.55, 0.95) * uFlash * (0.25 + veil) * (1.0 - smoothstep(0.0, 0.75, up));

        // Shafts of light fan out from the sun and slowly turn.
        vec3 side = normalize(cross(SUN_DIR, vec3(0.0, 1.0, 0.0)));
        float turn = atan(dot(dir, side), dot(dir, cross(side, SUN_DIR)));
        float shafts = texture2D(tile, vec2(turn * 0.32, uTime * 0.004 + 0.4)).a * texture2D(tile, vec2(turn * 0.95, 0.7 - uTime * 0.006)).a;
        sky += sun * smoothstep(0.16, 0.5, shafts) * pow(s, 7.0) * (1.0 - s) * 1.1 * (1.0 - uMood * 0.6);

        // A pale moon stands opposite, in the clear part of the sky.
        vec3 toMoon = dir - MOON;
        float far = length(toMoon);
        float bright = 1.0 - smoothstep(0.03, 0.09, length(toMoon - vec3(0.028, 0.016, 0.0)) - 0.045);
        float moon = (1.0 - smoothstep(0.066, 0.069, far)) * step(0.0, dot(dir, MOON));
        sky = mix(sky, cloudLit * (0.82 + 0.18 * texture2D(tile, toMoon.xy * 3.0).a), moon * (0.16 + 0.5 * bright) * (1.0 - cover * 0.6));

        // Halo, then a crisp disc for the bloom to catch.
        float halo = pow(s, 90.0) * 0.2 + pow(s, 900.0) * 0.6;
        float disc = smoothstep(0.99925, 0.9995, s);
        sky += sun * (halo * (1.0 - uMood * 0.35) + disc * sunPower * (1.0 - cover * 0.7));
        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the solid world, so hidden sky costs nothing
  return dome;
}

/** Instances that creep towards the camera at a fraction of the speed and wrap in the haze. */
function createDriftLayer(geometry, places, uniforms, speed, fragmentShader) {
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTravel, uBehind;
      varying vec3 vNormalW;
      varying vec3 vDir;
      varying float vHaze;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 world = instanceMatrix * vec4(position, 1.0);
        float middle = mod(instanceMatrix[3].z + uTravel * ${speed.toFixed(3)}, ${DEPTH.toFixed(1)}) - ${DEPTH.toFixed(1)} + uBehind;
        world.z += middle - instanceMatrix[3].z + cameraPosition.z;
        vHaze = smoothstep(${(DEPTH * 0.3).toFixed(1)}, ${DEPTH.toFixed(1)}, abs(middle) + uBehind * 0.5);
        vNormalW = mat3(instanceMatrix) * normal;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform vec3 horizon, sun, cloudLit, cloudShade, mountain;
      uniform float uMood, uFlash;
      varying vec3 vNormalW;
      varying vec3 vDir;
      varying float vHaze;
      varying vec3 vLocal;
      ${LOW_SKY}
      void main() {
        vec3 n = normalize(vNormalW);
        vec3 dir = normalize(vDir);
        float s = max(dot(dir, SUN_DIR), 0.0);
        ${fragmentShader}
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  const helper = new THREE.Object3D();
  places.forEach(({ x, y, z, scale, turn }, i) => {
    helper.position.set(x, y, z);
    helper.rotation.y = turn;
    helper.scale.set(...scale);
    helper.updateMatrix();
    mesh.setMatrixAt(i, helper.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

function spread(count, seed, place) {
  const rng = createRng(seed);
  return Array.from({ length: count }, (_, i) => ({
    z: -((i + rng() * 0.7) / count) * DEPTH, turn: 0, ...place(rng, i % 2 ? 1 : -1, i),
  }));
}

export function createSky(atmosphere, tile) {
  const { uniforms } = atmosphere;
  const dome = createDome(atmosphere, tile);

  const mountains = createDriftLayer(
    mountainGeometry(),
    spread(22, 11, (rng, side) => {
      const width = 95 + rng() * 120;
      return { x: side * (190 + rng() * 330), y: -2, turn: rng() * 6, scale: [width, 48 + rng() * 75, width] };
    }),
    uniforms, 0.16,
    /* glsl */ `
      float light = max(dot(n, normalize(vec3(-0.75, 0.55, 0.3))), 0.0);
      vec3 c = mountain * (0.55 + 0.75 * light * mix(vec3(1.25, 1.05, 0.85), vec3(1.0), uMood));
      float mist = 1.0 - smoothstep(0.0, 0.42, vLocal.y);
      gl_FragColor = vec4(mix(c, lowSky(horizon, dir), max(vHaze, 0.42 + mist * 0.45)), 1.0);`,
  );
  mountains.renderOrder = 8;

  const clouds = createDriftLayer(
    cloudGeometry(createRng(5)),
    spread(20, 23, (rng, side) => {
      const width = 45 + rng() * 80;
      return {
        x: side * (30 + rng() * 620), y: 78 + rng() * 150, turn: side > 0 ? 0 : Math.PI,
        scale: [width, width * (0.42 + rng() * 0.2), width * 0.55],
      };
    }),
    uniforms, 0.1,
    /* glsl */ `
      float light = smoothstep(-0.35, 0.85, dot(n, normalize(vec3(-0.6, 0.75, 0.15))));
      vec3 c = mix(cloudShade, cloudLit, light);
      float rim = pow(1.0 - abs(dot(n, dir)), 2.0) * s * s * s;
      c += sun * rim * 0.35 * (1.0 - uMood * 0.5);
      c += vec3(0.6, 0.65, 1.0) * uFlash * (0.3 + 0.7 * smoothstep(0.3, 0.9, vLocal.y));
      gl_FragColor = vec4(mix(c, lowSky(horizon, dir), 0.18 + 0.82 * vHaze), 1.0);`,
  );
  clouds.renderOrder = 9;

  return { objects: [mountains, clouds, dome] };
}
