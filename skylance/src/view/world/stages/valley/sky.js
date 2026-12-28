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
      attribute vec4 shape, tint, life;
      varying vec3 vDir, vNormalW, vPlace;
      varying float vHaze, vUp, vGlow, vShade;
      void main() {
        vec4 world = instanceMatrix * vec4(position, 1.0);
        float middle = mod(instanceMatrix[3].z + uTravel * 0.25, ${DEPTH.toFixed(1)}) - ${DEPTH.toFixed(1)} + uBehind;
        world.z += middle - instanceMatrix[3].z + cameraPosition.z;
        vHaze = smoothstep(${(DEPTH * 0.2).toFixed(1)}, ${DEPTH.toFixed(1)}, abs(middle) + uBehind * 0.5);
        vUp = world.y;
        vGlow = life.x;
        vShade = tint.a * (0.4 + 1.6 * dot(tint.rgb * tint.rgb, vec3(0.4)));
        vPlace = position + instanceMatrix[3].xxx;
        vNormalW = mat3(instanceMatrix) * shape.xyz;
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      varying vec3 vDir, vNormalW, vPlace;
      varying float vHaze, vUp, vGlow, vShade;
      void main() {
        vec3 dir = normalize(vDir);
        vec3 n = normalize(vNormalW);
        if (dot(n, dir) > 0.2) n = -n;
        // Streaks down the stems and over the hides, and rags of old silk in the nest.
        float streak = texture2D(tile, vec2((vPlace.x + vPlace.z) * 0.045, vPlace.y * 0.008)).a;
        float rag = texture2D(tile, vec2(vPlace.x + vPlace.y * 0.4, vPlace.z - vPlace.y * 0.7) * 0.021).b;
        vec3 c = mountain * (0.25 + 0.75 * max(dot(n, KEY_DIR) * 0.7 + 0.3, 0.0)) * (0.5 + vShade) * (0.45 + 1.1 * streak);
        c += rim * rimPower * (max(dot(n, BACK_DIR), 0.0) * 0.045);
        c = mix(c, horizon * 0.62, uNest * 0.55 * smoothstep(0.5, 0.75, rag + 0.1 * n.y));
        c += vec3(0.4, 0.55, 0.18) * vGlow * uGlow * 0.12;
        // Mist lies between them in sheets, thickest at the ground.
        float sheet = texture2D(tile, vec2(atan(dir.x, -dir.z) * 0.9 + uTime * 0.0015, vUp * 0.0035)).a - 0.5;
        float mist = 1.0 - smoothstep(5.0, 150.0, vUp + sheet * 90.0);
        gl_FragColor = vec4(mix(c, mix(lowSky(horizon, dir), zenith, smoothstep(0.02, 0.5, dir.y)), max(vHaze, 0.2 + mist * 0.75)), 1.0);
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
const LAMP = { x: -112, narrowX: -52, y: 6, size: 1.9, seen: 4900, near: 5400, from: 600, to: 400 };
/** Its light: half sizes in metres, and where the lens is as a share of its height. */
const HALO = { wide: 330, high: 190, lens: 0.86 };

/** The second lamp, overgrown, a long way behind the nest. Its lens still holds a little light. */
export function createLamp(uniforms, geometry) {
  const own = { uLens: { value: 0 }, uThere: { value: 0 }, uFreed: { value: 0 }, uTurn: { value: 0 } };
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
  // Its light in the mist: a wide halo, and two faint beams that begin to turn again.
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        vec4 mv = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mv.xy += position.xy * vec2(${HALO.wide.toFixed(1)}, ${HALO.high.toFixed(1)});
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      uniform float uThere, uFreed, uTurn;
      varying vec2 vAt;
      void main() {
        vec2 p = vAt * vec2(${(HALO.wide / HALO.high).toFixed(3)}, 1.0);
        float r = length(p);
        float edge = 1.0 - smoothstep(0.55, 1.0, length(vAt));
        float glow = exp(-r * 9.0) * (0.35 + 1.3 * uFreed) + exp(-r * 2.6) * 0.42 * uFreed;
        // A beam seen from the side is long, towards us it is short and wide.
        float swing = cos(uTurn);
        float reach = max(abs(swing), 0.12);
        float along = p.x * sign(swing + 0.0001);
        float beam = exp(-abs(p.y) / (0.02 + 0.09 * abs(p.x))) * exp(-abs(p.x) / (1.5 * reach)) * mix(0.35, 1.0, smoothstep(-0.05, 0.05, along));
        glow += beam * 0.42 * uFreed;
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.7) * glow * edge * uThere, 1.0);
        ${VALLEY_TAIL}
      }`,
  }));
  geometry.computeBoundingBox();
  halo.position.y = geometry.boundingBox.max.y * HALO.lens;
  halo.scale.setScalar(1 / LAMP.size);
  halo.frustumCulled = false;
  halo.renderOrder = 9;
  mesh.add(halo);
  let { x } = LAMP;
  return {
    object: mesh,
    /** @param {number} narrow 0..1, on a tall screen it stands closer to the way */
    setNarrow(narrow) { x = THREE.MathUtils.lerp(LAMP.x, LAMP.narrowX, narrow); },
    /** @param {number} distance along the rail @param {number} freed 0..1, whether the nest has been left in peace @param {number} turn of its beams */
    update(distance, freed, turn) {
      const there = THREE.MathUtils.smoothstep(distance, LAMP.seen, LAMP.near);
      own.uThere.value = there;
      own.uLens.value = there * (0.45 + 2.2 * freed);
      own.uFreed.value = freed;
      own.uTurn.value = turn;
      halo.visible = there > 0;
      mesh.position.set(x, LAMP.y, -distance - THREE.MathUtils.lerp(LAMP.from, LAMP.to, there));
      mesh.visible = there > 0;
    },
  };
}
