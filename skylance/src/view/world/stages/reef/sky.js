/** Sky over the reef: a sun that goes down ahead, stars, a moon, and far reefs on the horizon. */
import * as THREE from 'three';
import { createRng } from '../../../../core/math.js';
import { REEF_HEAD, REEF_TAIL } from './light.js';

/** What sky and water share: the sky without sun, moon and stars. */
export const REEF_SKY = /* glsl */ `
  vec3 openSky(vec3 dir) {
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 c = mix(lowSky(horizon, dir), zenith, smoothstep(0.03, 0.55, up));
    // A band of rose above the glow, thinning out as night comes.
    float band = smoothstep(0.02, 0.14, up) * (1.0 - smoothstep(0.14, 0.42, up));
    return c + sun * vec3(0.5, 0.2, 0.42) * band * 0.28 * (1.0 - uNight) * (0.35 + 0.65 * smoothstep(-0.2, 0.9, dot(dir, SUN_DIR)));
  }`;

export function createReefDome(uniforms) {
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
      ${REEF_HEAD}
      ${REEF_SKY}
      varying vec3 vDir;
      float star(vec2 p, float share) {
        vec2 cell = floor(p);
        vec3 q = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yzx + 33.33);
        vec3 r = fract((q.xxy + q.yzz) * q.zyx);
        vec2 at = fract(p) - 0.2 - 0.6 * r.xy;
        float twinkle = 0.75 + 0.25 * sin(uTime * (1.0 + r.y * 2.0) + r.x * 40.0);
        return step(1.0 - share, r.z) * exp(-dot(at, at) * 330.0) * twinkle * (0.4 + r.x);
      }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 sky = openSky(dir);
        float up = max(dir.y, 0.0);
        float dark = smoothstep(0.25, 0.95, uNight);

        // Long bars of cloud over the sunset, lit from below.
        vec2 p = dir.xz / (up + 0.1);
        float bars = texture2D(tile, vec2(atan(dir.x, -dir.z) * 0.34, dir.y * 2.3 + 0.13) + vec2(uTime * 0.0006, 0.0)).a;
        bars = bars * 0.7 + texture2D(tile, vec2(atan(dir.x, -dir.z) * 1.05, dir.y * 7.0)).a * 0.3;
        float low = smoothstep(0.012, 0.06, dir.y) * (1.0 - smoothstep(0.2, 0.46, dir.y));
        float cover = smoothstep(0.5, 0.68, bars) * low;
        float toSun = max(dot(dir, SUN_DIR), 0.0);
        vec3 under = mix(cloudShade, cloudLit, (1.0 - smoothstep(0.5, 0.78, bars)) * (0.35 + 0.65 * pow(toSun, 3.0)));
        sky = mix(sky, under, cover * 0.85);
        // Thin veils high up.
        float veil = texture2D(tile, p * vec2(0.13, 0.05) + uTime * 0.001).a * 0.6 + texture2D(tile, p * vec2(0.37, 0.12) + 0.3).a * 0.4;
        float high = smoothstep(0.52 - 0.3 * uDread, 0.78 - 0.14 * uDread, veil) * smoothstep(0.1, 0.35, dir.y);
        sky = mix(sky, mix(cloudShade, cloudLit, 0.5 - 0.3 * uDread), high * (0.4 + 0.45 * uDread));

        // Stars, and the band of the galaxy across them.
        if (dark > 0.0 && dir.y > 0.0) {
          vec2 q = dir.xz / (1.0 + dir.y) * 46.0;
          float shine = star(q, 0.14) * 1.6 + star(q * 1.9 + 7.0, 0.3) * 0.6;
          float lane = dot(dir, normalize(vec3(0.72, 0.42, 0.5)));
          float cloud = texture2D(tile, q * 0.012).a;
          float band = exp(-lane * lane * 26.0) * smoothstep(0.32, 0.72, cloud + 0.12);
          vec3 galaxy = mix(vec3(0.16, 0.22, 0.52), vec3(0.42, 0.28, 0.5), texture2D(tile, q * 0.023 + 0.5).a) * band;
          galaxy += vec3(0.7, 0.8, 1.0) * star(q * 3.7 + 3.0, 0.6) * band * 0.9;
          sky += (vec3(0.85, 0.93, 1.0) * shine * 1.5 + galaxy * 0.55) * dark * smoothstep(0.03, 0.3, dir.y) * (1.0 - cover) * (1.0 - high * 0.6) * (1.0 - 0.7 * uDread);
        }

        // The sun sinks to the horizon, wide and red, and is gone by dusk.
        vec3 sunAt = normalize(vec3(SUN_DIR.x, 0.098 - uNight * 0.42, SUN_DIR.z));
        vec3 off = dir - sunAt;
        float disc = 1.0 - smoothstep(0.078, 0.084, length(off * vec3(0.94, 1.1, 1.0)));
        float slats = smoothstep(0.42, 0.55, bars + (dir.y - sunAt.y) * 1.5 + 0.12);
        sky += sun * (pow(max(dot(dir, sunAt), 0.0), 60.0) * 0.55 + pow(max(dot(dir, sunAt), 0.0), 9.0) * 0.16) * (1.0 - smoothstep(0.1, 0.7, uNight));
        sky = mix(sky, sun * sunPower * mix(0.75, 1.1, smoothstep(-0.05, 0.06, off.y)), disc * slats * step(0.0, dir.y + 0.01) * (1.0 - smoothstep(0.35, 0.6, uNight)));

        // A great moon rises on the other side.
        vec3 moonAt = normalize(MOON_DIR + vec3(0.0, (uNight - 1.0) * 0.75, 0.0));
        vec3 m = dir - moonAt;
        float r = length(m);
        float face = 1.0 - smoothstep(0.112, 0.116, r);
        float seas = texture2D(tile, m.xy * 1.5 + 0.62).a * 0.65 + texture2D(tile, m.xy * 4.3).a * 0.35;
        vec3 moon = mix(vec3(0.52, 0.66, 0.86), vec3(1.0, 0.97, 0.9), smoothstep(0.35, 0.66, seas)) * (1.0 - r * r * 22.0);
        float risen = smoothstep(0.3, 0.75, uNight);
        sky += vec3(0.3, 0.48, 0.72) * (exp(-r * 5.0) * 0.2 + exp(-r * 17.0) * 0.32) * risen * (1.0 - face) * (1.0 - 0.55 * uDread);
        sky = mix(sky, moon * mix(vec3(1.25), vec3(0.34, 0.5, 0.52), uDread), face * risen * (1.0 - cover * 0.75) * (1.0 - high * 0.55 * uDread));

        gl_FragColor = vec4(sky, 1.0);
        ${REEF_TAIL}
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = 10; // after the solid world, so hidden sky costs nothing
  return dome;
}

const DEPTH = 820;

/** Far reefs that creep by: silhouettes, darker than the sky, with a few lights at night. */
export function createFarReefs(uniforms, geometry, count, seed, { near, far, size }) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${REEF_HEAD}
      attribute vec4 shape, life;
      varying vec3 vDir, vNormalW;
      varying float vHaze, vUp, vGlow;
      void main() {
        vec4 world = instanceMatrix * vec4(position, 1.0);
        float middle = mod(instanceMatrix[3].z + uTravel * 0.2, ${DEPTH.toFixed(1)}) - ${DEPTH.toFixed(1)} + uBehind;
        world.z += middle - instanceMatrix[3].z + cameraPosition.z;
        vHaze = smoothstep(${(DEPTH * 0.3).toFixed(1)}, ${DEPTH.toFixed(1)}, abs(middle) + uBehind * 0.5);
        vUp = world.y;
        vGlow = life.x;
        vNormalW = mat3(instanceMatrix) * shape.xyz;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${REEF_HEAD}
      varying vec3 vDir, vNormalW;
      varying float vHaze, vUp, vGlow;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 n = normalize(vNormalW);
        float lit = max(dot(n, KEY_DIR) * 0.6 + 0.4, 0.0);
        vec3 c = mountain * (0.55 + 0.6 * lit);
        c += rim * pow(1.0 - abs(dot(n, dir)), 2.0) * pow(max(dot(dir, SUN_DIR), 0.0), 3.0) * 0.35;
        c += vec3(0.1, 0.55, 0.6) * vGlow * uNight * 0.45;
        float mist = 1.0 - smoothstep(0.0, 34.0, vUp);
        gl_FragColor = vec4(mix(c, lowSky(horizon, dir), max(vHaze, 0.38 + mist * 0.45)), 1.0);
        ${REEF_TAIL}
      }`,
  }), count);
  const rng = createRng(seed);
  const helper = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    const side = i % 2 ? 1 : -1;
    helper.position.set(side * (near + rng() * (far - near)), -2, -((i + rng() * 0.7) / count) * DEPTH);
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
