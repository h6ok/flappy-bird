/** Helpers to sculpt low-poly models in code: merged, vertex coloured, flat shaded. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../core/math.js';

const color = new THREE.Color();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const normal = new THREE.Vector3();
const centre = new THREE.Vector3();

/** Smooth 2D value noise in 0..1, repeatable everywhere. */
export function noise2(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const bottom = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Repeatable 0..1 value for a pair of integers. */
export function hash(x, y = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Negative values of the `glow` attribute give a part another nature, see
 * `createSolidMaterial`. Flags use FLAG minus 0 (at the pole) to 1 (loose end).
 */
export const ROCK = -1;
export const FLAG = -2;
export const WATER = -4;

/**
 * Turn a geometry into a flat shaded, vertex coloured part.
 * @param {THREE.BufferGeometry} source consumed
 * @param {number | ((centre: THREE.Vector3, normal: THREE.Vector3) => number | THREE.Color)} paint colour per face
 *   (per quad for the first `source.userData.quads` pairs of faces, which then read as one facet)
 * @param {{ glow?: number | ((x: number, y: number, z: number) => number), vary?: number, seed?: number }} [options]
 */
export function part(source, paint, { glow = 0, vary = 0.06, seed = 1 } = {}) {
  const pairs = (source.userData.quads ?? 0) * 6;
  const geometry = source.index ? source.toNonIndexed() : source;
  for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name);
  geometry.computeVertexNormals();
  const { position, normal: normals } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const glows = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) glows[i] = typeof glow === 'function' ? glow(position.getX(i), position.getY(i), position.getZ(i)) : glow;
  const rng = createRng(seed);
  for (let i = 0; i < position.count;) {
    const size = i < pairs ? 6 : 3;
    centre.set(0, 0, 0);
    normal.set(0, 0, 0);
    for (let k = i; k < i + size; k += 3) {
      a.fromBufferAttribute(position, k);
      b.fromBufferAttribute(position, k + 1);
      c.fromBufferAttribute(position, k + 2);
      centre.add(a).add(b).add(c);
      normal.add(b.sub(a).cross(c.sub(a)));
    }
    centre.divideScalar(size);
    normal.normalize();
    color.set(typeof paint === 'function' ? paint(centre, normal) : paint);
    color.multiplyScalar(1 + (rng() - 0.5) * 2 * vary);
    for (let k = i; k < i + size; k += 1) {
      color.toArray(colors, k * 3);
      if (size === 6) normals.setXYZ(k, normal.x, normal.y, normal.z);
    }
    i += size;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
  return geometry;
}

/** Merge parts into one geometry, drop the pieces and bake soft contact shading. */
export function assemble(parts, { shade = 0.8, cells = 48 } = {}) {
  const merged = mergeGeometries(parts);
  for (const piece of parts) piece.dispose();
  if (shade) bakeShade(merged, shade, cells);
  merged.computeBoundingSphere();
  return merged;
}

/** Evenly spread directions to look for occluders in, as flat x, y, z triples. */
const DIRECTIONS = new Float32Array(Array.from({ length: 16 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 16) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
}).flat());
const REACH = 5; // voxels

/**
 * Ambient occlusion per vertex. The model is dropped into a coarse voxel grid
 * and every vertex looks around in it. Runs over every model at start-up, so the
 * loops work in voxel units on flat arrays and allocate nothing.
 */
function bakeShade(geometry, strength, cells) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const scale = cells / Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
  // A margin as wide as the search, so lookups never leave the grid.
  const pad = REACH + 3;
  const nx = Math.ceil((max.x - min.x) * scale) + pad * 2;
  const ny = Math.ceil((max.y - min.y) * scale) + pad * 2;
  const nz = Math.ceil((max.z - min.z) * scale) + pad * 2;
  const solid = new Uint8Array(nx * ny * nz);
  const n = geometry.attributes.normal.array;
  const tint = geometry.attributes.color.array;
  const glow = geometry.attributes.glow.array;
  const p = Float32Array.from(geometry.attributes.position.array);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = (p[i] - min.x) * scale + pad;
    p[i + 1] = (p[i + 1] - min.y) * scale + pad;
    p[i + 2] = (p[i + 2] - min.z) * scale + pad;
  }
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az] = [p[i], p[i + 1], p[i + 2]];
    const [ux, uy, uz] = [p[i + 3] - ax, p[i + 4] - ay, p[i + 5] - az];
    const [vx, vy, vz] = [p[i + 6] - ax, p[i + 7] - ay, p[i + 8] - az];
    const stepsU = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz)));
    const stepsV = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz)));
    for (let u = 0; u <= stepsU; u += 1) {
      const f = u / stepsU;
      for (let v = 0; v <= stepsV; v += 1) {
        const g = v / stepsV;
        if (f + g > 1.001) break;
        solid[((az + uz * f + vz * g | 0) * ny + (ay + uy * f + vy * g | 0)) * nx + (ax + ux * f + vx * g | 0)] = 1;
      }
    }
  }
  for (let i = 0; i < p.length; i += 3) {
    if (glow[i / 3] > 0.5) continue;
    let hidden = 0;
    let weight = 0;
    const [ox, oy, oz] = [p[i] + n[i] * 0.9, p[i + 1] + n[i + 1] * 0.9, p[i + 2] + n[i + 2] * 0.9];
    for (let k = 0; k < DIRECTIONS.length; k += 3) {
      const dx = DIRECTIONS[k];
      const dy = DIRECTIONS[k + 1];
      const dz = DIRECTIONS[k + 2];
      const facing = dx * n[i] + dy * n[i + 1] + dz * n[i + 2];
      if (facing < 0.15) continue;
      weight += facing;
      for (let step = 1; step <= REACH; step += 1) {
        const d = step + 0.6;
        if (!solid[((oz + dz * d | 0) * ny + (oy + dy * d | 0)) * nx + (ox + dx * d | 0)]) continue;
        hidden += facing * (1 - (step - 1) / REACH);
        break;
      }
    }
    const dark = Math.min(1, (hidden / (weight || 1)) * 1.25) * strength;
    // Shaded corners turn cool instead of black.
    tint[i] *= 1 - dark * 0.8;
    tint[i + 1] *= 1 - dark * 0.74;
    tint[i + 2] *= 1 - dark * 0.58;
  }
}

/** Push vertices around by up to `amount`; coincident vertices move together. */
export function roughen(geometry, amount, seed = 1) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = Math.round(position.getX(i) * 50) + seed * 7919;
    const y = Math.round(position.getY(i) * 50);
    const z = Math.round(position.getZ(i) * 50);
    const key = Math.imul(y, 73856093) ^ z;
    position.setXYZ(
      i,
      position.getX(i) + (hash(x, key) - 0.5) * 2 * amount,
      position.getY(i) + (hash(x + 1, key) - 0.5) * 2 * amount,
      position.getZ(i) + (hash(x + 2, key) - 0.5) * 2 * amount,
    );
  }
  return geometry;
}

/** A single quad facing +z, turned by `turn` around the vertical through the origin. */
export const pane = (w, h, x, y, z, turn = 0) => new THREE.PlaneGeometry(w, h).translate(x, y, z).rotateY(turn);

/** A solid from triangles given as a flat list of coordinates. */
export function triangles(coordinates) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  return geometry;
}

/** A gable roof: ridge along x, eaves at y = 0. */
export function gable(w, h, d) {
  const [x, z] = [w / 2, d / 2];
  const [a, b, c, e, r, s] = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-x, h, 0], [x, h, 0]];
  return triangles([a, b, s, a, s, r, c, e, r, c, r, s, b, c, s, e, a, r, a, c, b, a, e, c].flat());
}

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** A cylinder standing on `y`. */
export const column = (top, bottom, height, sides, x = 0, y = 0, z = 0) =>
  new THREE.CylinderGeometry(top, bottom, height, sides).translate(x, y + height / 2, z);

/** A cloth on a pole at x = 0, streaming towards +x. */
export function flag(w, h, x, y, z, tone, turn = 0) {
  const cloth = new THREE.PlaneGeometry(w, h, 4, 1).translate(w / 2, 0, 0).toNonIndexed();
  const both = new Float32Array(cloth.attributes.position.count * 6);
  const front = cloth.attributes.position.array;
  both.set(front);
  for (let i = 0; i < front.length; i += 9) for (let k = 0; k < 3; k += 1) both.set(front.subarray(i + (2 - k) * 3, i + (3 - k) * 3), front.length + i + k * 3);
  return part(triangles(both), tone, { vary: 0.03, glow: (at) => FLAG - at / w }).rotateY(turn).translate(x, y, z);
}

const LIVING_VERTEX = /* glsl */ `
  vGlow = max(glow, 0.0);
  #ifdef LIVING
    vNature = glow < -3.5 ? 2.0 : (glow < -0.5 && glow > -1.5 ? 1.0 : 0.0);
    vGrain = abs(normal.x) > abs(normal.z) ? position.zy : position.xy;
    if (glow < -1.5 && glow > -3.5) {
      float loose = -glow - 2.0;
      float beat = uTime * 6.0 - loose * 5.0 + position.y * 0.4;
      transformed += vec3(cos(beat) * 0.15, sin(beat * 0.7) * 0.35 - loose * 0.3, sin(beat)) * loose * 0.9;
    }
  #endif`;
const LIVING_FRAGMENT = /* glsl */ `
  #include <color_fragment>
  #ifdef LIVING
    // Rock: bedding planes, weathering and cracks. Falling water: running strands.
    vec4 bed = texture2D(tile, vGrain * vec2(0.017, 0.085));
    vec4 chips = texture2D(tile, vGrain * vec2(0.09, 0.12) + bed.rg * 0.12);
    float strand = texture2D(tile, vGrain * vec2(0.07, 0.012) + vec2(0.0, uTime * 0.32)).b;
    float stone = (0.62 + bed.a * 0.72) * (0.86 + (chips.r + chips.a) * 0.16) * (1.0 - chips.b * bed.b * 0.4);
    if (vNature > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.99, 0.96), smoothstep(0.1, 0.6, strand + chips.a * 0.3));
    else diffuseColor.rgb *= mix(1.0, stone, clamp(vNature, 0.0, 1.0));
  #endif`;

/**
 * Material for models made of `part`s: vertex colours plus `glow`, an emissive
 * amount per vertex. Matt and cheap, or physically based when `surface` is given.
 * @param {{ fade?: [number, number], surface?: { roughness: number, metalness: number },
 *   life?: { uTime: { value: number }, tile: { value: THREE.Texture } } }} [options]
 *   `fade` is the distance over which the model appears, for things that spawn in full view.
 *   `life` brings the natures above to life: rock grain, waving flags, falling water.
 */
export function createSolidMaterial({ fade, surface, life } = {}) {
  const common = { vertexColors: true, transparent: Boolean(fade) };
  const material = surface
    ? new THREE.MeshStandardMaterial({ ...common, ...surface })
    : new THREE.MeshLambertMaterial(common);
  if (life) material.defines = { ...material.defines, LIVING: '' };
  const living = '#ifdef LIVING\nuniform float uTime;\nvarying float vNature;\nvarying vec2 vGrain;\n#endif';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow;\nvarying float vGlow;\n${living}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LIVING_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGlow;\n${living}\n#ifdef LIVING\nuniform sampler2D tile;\n#endif`)
      .replace('#include <color_fragment>', LIVING_FRAGMENT)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGlow;');
    if (fade) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        gl_FragColor.a *= 1.0 - smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, vFogDepth);`,
      );
    }
  };
  material.customProgramCacheKey = () => `solid-${fade ?? ''}-${Boolean(surface)}-${Boolean(life)}`;
  return material;
}
