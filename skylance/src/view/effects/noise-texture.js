/**
 * One tileless 128 px texture that all puffs share, built from value noise:
 * R = billowing density with a round falloff, G = height for fake lighting,
 * B = uneven heat, A = soft round glow.
 */
import * as THREE from 'three';
import { createRng, lerp } from '../../core/math.js';

const SIZE = 128;
const LATTICE = 32;

let shared = null;

/** The same one for everybody; mirrored where it repeats, so that it shows no seams. */
export const createNoiseTexture = () => (shared ??= build());

function build() {
  const rng = createRng(7);
  const lattice = Float32Array.from({ length: LATTICE * LATTICE }, rng);
  const value = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const at = (i, j) => lattice[(((j % LATTICE) + LATTICE) % LATTICE) * LATTICE + (((i % LATTICE) + LATTICE) % LATTICE)];
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), sx), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), sx), sy);
  };
  /** Billows: rounded lobes with sharp creases, which read as smoke. */
  const billow = (x, y) => {
    let sum = 0;
    let gain = 0.55;
    for (let octave = 0, f = 1; octave < 4; octave++, f *= 2.1) {
      sum += (1 - Math.abs(value(x * f + octave * 9.7, y * f + octave * 5.3) * 2 - 1)) * gain;
      gain *= 0.5;
    }
    return sum;
  };

  const data = new Uint8Array(SIZE * SIZE * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const u = (i + 0.5) / SIZE;
      const v = (j + 0.5) / SIZE;
      const r = Math.hypot(u - 0.5, v - 0.5) * 2;
      const n = billow(u * 3.2, v * 3.2);
      const falloff = Math.max(0, 1 - r * r);
      const k = (j * SIZE + i) * 4;
      data[k] = byte(falloff * (0.35 + n * 0.85) - 0.02);
      data[k + 1] = byte(n);
      data[k + 2] = byte(value(u * 5 + 3, v * 5) * 0.65 + value(u * 11, v * 11 + 7) * 0.35);
      data[k + 3] = byte(Math.max(0, 1 - r) ** 2);
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
