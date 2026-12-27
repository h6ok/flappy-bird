/** The sea floor: a sandy channel between coral flats, seen through the water. */
import * as THREE from 'three';
import { noise2 } from '../../shaping.js';
import { REEF_HEAD, REEF_TAIL } from './light.js';

const SIZE = 128; // samples of the relief, which repeats
const SPAN = 256; // metres it covers

/** Relief of the floor, prepared once because it is asked for thousands of times. */
function createRelief() {
  const relief = new Float32Array(SIZE * SIZE);
  /** Noise whose last quarter fades into what lies before the first, so it repeats without a seam. */
  const at = (i, j, scale, seed) => {
    const [u, v] = [i / SIZE, j / SIZE];
    const [a, b] = [Math.max(0, u * 4 - 3), Math.max(0, v * 4 - 3)];
    const get = (x, y) => noise2(x * scale + seed, y * scale + seed);
    const row = (y) => get(u, y) * (1 - a) + get(u - 1, y) * a;
    return row(v) * (1 - b) + row(v - 1) * b;
  };
  for (let j = 0; j < SIZE; j += 1) {
    for (let i = 0; i < SIZE; i += 1) {
      relief[j * SIZE + i] = (at(i, j, 7, 20) - 0.5) * 3.4 + (at(i, j, 15, 40) - 0.5) * 1.5 + Math.max(0, at(i, j, 26, 60) - 0.62) * 5;
    }
  }
  const wrap = (v) => (((v / SPAN) % 1) + 1) % 1 * SIZE;
  return (x, along) => {
    const [u, v] = [wrap(x + SPAN / 2), wrap(along)];
    const [i, j] = [u | 0, v | 0];
    const [k, l] = [(i + 1) % SIZE, (j + 1) % SIZE];
    const top = relief[j * SIZE + i] * (1 - u + i) + relief[j * SIZE + k] * (u - i);
    const low = relief[l * SIZE + i] * (1 - u + i) + relief[l * SIZE + k] * (u - i);
    return top * (1 - v + j) + low * (v - j);
  };
}

/** @param {(distance: number) => number} depthAt depth of the channel */
export function createGround(depthAt) {
  const relief = createRelief();
  /** Height of the floor at a place, always below the water. */
  return (x, along) => {
    const depth = depthAt(along);
    // Flats rise on both sides of the channel.
    const flat = Math.min(1, Math.max(0, (Math.abs(x + relief(40, along * 0.5) * 3) - 16) / 34));
    const rise = flat * flat * (3 - 2 * flat) * Math.min(depth * 0.55, 5);
    return Math.min(-1.1, -depth + rise + relief(x, along));
  };
}

const ROW = 5;
const ROWS = [-9, 52]; // behind and ahead of the craft; the title looks the other way

export function createFloor(uniforms, ground) {
  const xs = [];
  for (let x = 0; x < 48; x += 4) xs.push(x);
  for (let x = 48, w = 6; x < 330; x += w, w *= 1.35) xs.push(x);
  const columns = [...xs.slice(1).reverse().map((x) => -x), ...xs];
  const rows = ROWS[1] - ROWS[0] + 1;
  const wide = columns.length;
  const position = new THREE.BufferAttribute(new Float32Array(rows * wide * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let r = 1; r < rows; r += 1) {
    for (let c = 1; c < wide; c += 1) {
      const [a, b, d, e] = [(r - 1) * wide + c - 1, (r - 1) * wide + c, r * wide + c - 1, r * wide + c];
      index.push(a, b, d, b, e, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${REEF_HEAD}
      varying vec3 vWorld;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (n.y < 0.0) n = -n;
        // From here on the water above lets nothing through.
        if (dist > 212.0) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }
        // Refraction: ripples shift what lies below them.
        vec2 p = vWorld.xz + vec2(sin(vWorld.z * 0.9 + uTime * 1.9), cos(vWorld.x * 0.8 + uTime * 1.5)) * 0.16;
        float depth = -vWorld.y;
        vec4 broad = texture2D(tile, p * 0.0113);
        vec4 mid = texture2D(tile, p * vec2(0.041, 0.037) + broad.rg * 0.08);
        vec4 fine = texture2D(tile, p * 0.17);
        // Sand in ripples, with coral growing over it in patches.
        float ripple = sin((p.x * 0.35 + p.y * 1.5) + (mid.a - 0.5) * 16.0) * 0.5 + 0.5;
        vec3 sand = mix(vec3(0.62, 0.47, 0.32), vec3(0.95, 0.82, 0.6), ripple * 0.35 + fine.a * 0.6) * (0.75 + mid.a * 0.5);
        float patchy = broad.a * 0.75 + mid.a * 0.4 + smoothstep(8.0, 40.0, abs(p.x)) * 0.16;
        float grown = smoothstep(0.6, 0.7, patchy);
        vec3 hue = mix(vec3(0.36, 0.12, 0.2), vec3(0.16, 0.22, 0.12), smoothstep(0.42, 0.58, texture2D(tile, p * 0.019 + 0.3).a));
        hue = mix(hue, vec3(0.42, 0.24, 0.42), smoothstep(0.52, 0.66, mid.a));
        vec3 albedo = mix(sand, hue * (0.6 + fine.a * 0.7 + fine.b * 0.5), grown);
        vec3 light = key * keyPower * (max(dot(n, KEY_DIR), 0.0) * 0.8 + 0.12) + mix(fillGround, fillSky, 0.8) * fillPower;
        vec3 c = albedo * light * 0.3183;
        c += albedo * (sun * sunPower * 0.11 + shallow * 0.3) * caustics(p, depth) * 1.6 * (1.0 - 0.6 * uNight);
        // At night the patches themselves give light.
        float spots = smoothstep(0.55, 0.85, fine.b * 0.7 + mid.b * 0.5) * grown;
        c += mix(vec3(0.04, 0.75, 0.62), vec3(0.24, 0.3, 0.95), smoothstep(0.4, 0.6, mid.a)) * spots * uNight * awake(vWorld) * 0.6;
        c = underWater(c, depth, view);
        gl_FragColor = vec4(inHaze(c, horizon, -view, dist, fogNear, fogFar), 1.0);
        ${REEF_TAIL}
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  let placed = null;
  return {
    object: mesh,
    update(distance, lookBack = false) {
      const step = Math.floor(distance / ROW) + (lookBack ? -ROWS[1] - ROWS[0] : 0);
      if (step === placed) return;
      placed = step;
      const { array } = position;
      let o = 0;
      for (let r = 0; r < rows; r += 1) {
        // The last row reaches to the haze.
        const along = (step + ROWS[0] + r) * ROW + (r === rows - 1 && !lookBack ? 420 : 0) - (r === 0 && lookBack ? 420 : 0);
        for (let c = 0; c < wide; c += 1) {
          array[o] = columns[c];
          array[o + 1] = ground(columns[c], along);
          array[o + 2] = -along;
          o += 3;
        }
      }
      position.needsUpdate = true;
    },
  };
}
