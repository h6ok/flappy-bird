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
 * Turn a geometry into a flat shaded, vertex coloured part.
 * @param {THREE.BufferGeometry} source consumed
 * @param {number | ((centre: THREE.Vector3, normal: THREE.Vector3) => number)} paint colour per face
 * @param {{ glow?: number, vary?: number, seed?: number }} [options]
 */
export function part(source, paint, { glow = 0, vary = 0.06, seed = 1 } = {}) {
  const geometry = source.index ? source.toNonIndexed() : source;
  for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name);
  geometry.computeVertexNormals();
  const { position } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const glows = new Float32Array(position.count).fill(glow);
  const rng = createRng(seed);
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    centre.copy(a).add(b).add(c).divideScalar(3);
    normal.copy(b).sub(a).cross(c.sub(a)).normalize();
    color.set(typeof paint === 'function' ? paint(centre, normal) : paint);
    color.multiplyScalar(1 + (rng() - 0.5) * 2 * vary);
    for (let k = 0; k < 3; k += 1) color.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
  return geometry;
}

/** Merge parts into one geometry and drop the pieces. */
export function assemble(parts) {
  const merged = mergeGeometries(parts);
  for (const piece of parts) piece.dispose();
  merged.computeBoundingSphere();
  return merged;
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

export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** A cylinder standing on `y`. */
export const column = (top, bottom, height, sides, x = 0, y = 0, z = 0) =>
  new THREE.CylinderGeometry(top, bottom, height, sides).translate(x, y + height / 2, z);

/**
 * Material for models made of `part`s: vertex colours plus `glow`, an emissive
 * amount per vertex. Matt and cheap, or physically based when `surface` is given.
 * @param {{ fade?: [number, number], surface?: { roughness: number, metalness: number } }} [options]
 *   `fade` is the distance over which the model appears, for things that spawn in full view
 */
export function createSolidMaterial({ fade, surface } = {}) {
  const common = { vertexColors: true, transparent: Boolean(fade) };
  const material = surface
    ? new THREE.MeshStandardMaterial({ ...common, ...surface })
    : new THREE.MeshLambertMaterial(common);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGlow;');
    if (fade) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
        gl_FragColor.a *= 1.0 - smoothstep(${fade[0].toFixed(1)}, ${fade[1].toFixed(1)}, vFogDepth);`,
      );
    }
  };
  material.customProgramCacheKey = () => `solid-${fade ?? ''}-${Boolean(surface)}`;
  return material;
}
