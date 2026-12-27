/** The floor of the valley: black soil between banks of moss, threaded with something alive. */
import * as THREE from 'three';
import { noise2 } from '../../shaping.js';
import { VALLEY_HEAD, VALLEY_TAIL } from './light.js';

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** @param {(distance: number, what: 0 | 1) => number} landAt see plan.js */
export function createGround(landAt) {
  /** Height at a place. Where the craft flies it is level, and never above 0.15. */
  return (x, along) => {
    const from = landAt(along, 0);
    const high = landAt(along, 1);
    const out = Math.abs(x) + (noise2(along * 0.017 + (x > 0 ? 40 : 0), 3) - 0.5) * 22;
    const bank = smooth(clamp01((out - from) / 46)) * high * 0.2;
    const side = smooth(clamp01((out - from - 34) / 190)) * high;
    const rough = noise2(x * 0.05 + 9, along * 0.05) - 0.5;
    const free = smooth(clamp01((Math.abs(x) - 17) / 16));
    return rough * 0.3 - 0.02 + free * ((noise2(x * 0.021 + 5, along * 0.024) - 0.42) * 7 + rough * 2.4 + bank + side);
  };
}

const ROW = 5;
/** Metres from the craft to each row: close together near by, wide apart in the haze. */
const NEAR_ROWS = Array.from({ length: 39 }, (_, i) => (i - 9) * ROW);
const FAR_ROWS = Array.from({ length: 21 }, (_, i) => 160 + i * 20);

export function createFloor(uniforms, ground) {
  const xs = [];
  for (let x = 0; x < 60; x += 5) xs.push(x);
  for (let x = 60, w = 7; x < 420; x += w, w *= 1.3) xs.push(x);
  const columns = [...xs.slice(1).reverse().map((x) => -x), ...xs];
  const wide = columns.length;
  const rows = NEAR_ROWS.length + FAR_ROWS.length;
  const position = new THREE.BufferAttribute(new Float32Array(rows * wide * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const normal = new THREE.BufferAttribute(new Float32Array(rows * wide * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index = [];
  for (let r = 1; r < rows; r += 1) {
    for (let c = 1; c < wide; c += 1) {
      const [a, b, d, e] = [(r - 1) * wide + c - 1, (r - 1) * wide + c, r * wide + c - 1, r * wide + c];
      index.push(a, b, d, b, e, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vUp;
      void main() {
        vWorld = position;
        vUp = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${VALLEY_HEAD}
      varying vec3 vWorld, vUp;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec2 p = vWorld.xz;
        vec4 broad = texture2D(tile, p * 0.0113);
        vec4 mid = texture2D(tile, p * 0.043 + broad.rg * 0.06);
        vec4 fine = texture2D(tile, p * 0.19);
        float close = 1.0 - smoothstep(20.0, 110.0, dist);
        vec2 slope = (mid.rg - 0.5) * 0.7 + (fine.rg - 0.5) * 1.1 * close;
        vec3 n = normalize(normalize(vUp) + vec3(slope.x, 0.0, slope.y) * -1.1);
        // Wet black soil, moss on it, and litter from above.
        vec3 soil = mix(vec3(0.016, 0.012, 0.009), vec3(0.085, 0.06, 0.038), fine.a * 0.7 + mid.a * 0.35);
        float grown = smoothstep(0.42, 0.72, broad.a * 0.6 + mid.a * 0.45 + smoothstep(14.0, 60.0, abs(p.x)) * 0.16);
        vec3 moss = mix(vec3(0.028, 0.04, 0.012), vec3(0.1, 0.11, 0.036), fine.a * 0.75 + fine.b * 0.35);
        vec3 albedo = mix(soil, moss, grown);
        albedo = mix(albedo, vec3(0.16, 0.11, 0.055) * (0.4 + fine.a), smoothstep(0.62, 0.7, fine.b + mid.b * 0.3) * 0.5 * close);
        // Silk, laid over everything in sheets.
        float silk = 0.0;
        if (uNest > 0.0) {
          float sheet = smoothstep(0.3, 0.55, broad.b * 0.5 + mid.a * 0.7 + uNest * 0.25);
          float thread = smoothstep(0.35, 0.8, max(mid.b, fine.b));
          silk = uNest * sheet * (0.45 + 0.55 * thread);
          albedo = mix(albedo, vec3(0.42, 0.42, 0.38), silk * 0.75);
        }
        float hollow = 0.55 + 0.6 * fine.a;
        vec3 light = key * keyPower * max(dot(n, KEY_DIR) * 0.8 + 0.2, 0.0);
        light += mix(fillGround, fillSky, n.y * 0.5 + 0.5) * fillPower;
        light += rim * rimPower * max(dot(n, BACK_DIR), 0.0) * 0.5;
        // The craft's shadow, soft on the ground right below it.
        vec2 under = (p - uShip.xz - vec2(uShip.y * 0.25, 0.0)) / (vec2(2.6, 2.2) + uShip.y * 0.13);
        light *= 1.0 - 0.6 * exp(-dot(under, under) * 1.4) * step(0.01, uShip.w);
        vec3 c = albedo * light * hollow * 0.3183;
        // It is wet: the low sky lies on it.
        float edge = 1.0 - max(dot(n, view), 0.0);
        edge *= edge;
        c += lowSky(horizon, reflect(-view, n)) * edge * edge * (0.1 + 0.25 * (1.0 - grown)) * hollow;
        // Threads under the soil that carry light from growth to growth.
        float broadVein = 1.0 - smoothstep(0.0, 0.022, abs(mid.a - 0.5));
        float fineVein = 1.0 - smoothstep(0.0, 0.05, abs(fine.a - 0.5));
        float run = max(sin(uTime * 0.8 + broad.a * 30.0 + p.y * 0.06), 0.0);
        float burn = (broadVein + fineVein * (1.0 - smoothstep(0.0, 0.1, abs(mid.a - 0.5))) * 0.5) * (0.12 + 0.88 * run * run) * uGlow;
        if (burn > 0.01) c += mix(vec3(0.5, 0.62, 0.22), vec3(0.5, 0.5, 0.75), uNest * 0.8) * burn * min(awake(vWorld), 2.2) * 0.3;
        // The mist lies in banks that drift across the way.
        float banks = texture2D(tile, p * vec2(0.0062, 0.0088) + vec2(uTime * 0.004, uTime * 0.0022)).a;
        gl_FragColor = vec4(throughAir(c, vWorld, -view, dist, 0.35 + 2.6 * smoothstep(0.34, 0.72, banks)), 1.0);
        ${VALLEY_TAIL}
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2; // after what stands on it
  let placed = null;
  return {
    object: mesh,
    update(distance, lookBack = false) {
      const step = Math.floor(distance / ROW) * ROW;
      const key = lookBack ? step + 0.5 : step;
      if (key === placed) return;
      placed = key;
      const { array } = position;
      const slope = normal.array;
      let o = 0;
      for (let r = 0; r < rows; r += 1) {
        let along = r < NEAR_ROWS.length ? step + NEAR_ROWS[r] : Math.floor(step / 20) * 20 + FAR_ROWS[r - NEAR_ROWS.length];
        // The title looks the other way: the same rows, mirrored, still running from back to front.
        if (lookBack) along = r < FAR_ROWS.length ? Math.floor(step / 20) * 20 - FAR_ROWS[FAR_ROWS.length - 1 - r] : step - 145 + (r - FAR_ROWS.length) * ROW;
        for (let c = 0; c < wide; c += 1) {
          array[o] = columns[c];
          array[o + 1] = ground(columns[c], along);
          array[o + 2] = -along;
          o += 3;
        }
      }
      for (let r = 0; r < rows; r += 1) {
        const [back, front] = [Math.max(r - 1, 0) * wide, Math.min(r + 1, rows - 1) * wide];
        for (let c = 0; c < wide; c += 1) {
          const [left, right] = [Math.max(c - 1, 0), Math.min(c + 1, wide - 1)];
          const i = (r * wide + c) * 3;
          const dx = (array[(r * wide + right) * 3 + 1] - array[(r * wide + left) * 3 + 1]) / (columns[right] - columns[left]);
          const dz = (array[(front + c) * 3 + 1] - array[(back + c) * 3 + 1]) / (array[(front + c) * 3 + 2] - array[(back + c) * 3 + 2]);
          const long = Math.hypot(dx, 1, dz);
          slope[i] = -dx / long;
          slope[i + 1] = 1 / long;
          slope[i + 2] = -dz / long;
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    },
  };
}
