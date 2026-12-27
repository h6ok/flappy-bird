/** Winding ridges of even width, as on a brain coral: noise that sharpens itself until it settles into a labyrinth. */
import { hash } from '../sculpt.js';

/** @param {number} size of the tiling picture @param {number} width of a ridge in pixels @returns {Uint8Array} heights */
export function growMaze(size, width, seed = 3) {
  let u = Float32Array.from({ length: size * size }, (_, i) => hash(i, seed) - 0.5);
  const gauss = (sigma) => {
    const reach = Math.ceil(sigma * 2.6);
    const kernel = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * sigma * sigma)));
    const sum = kernel.reduce((a, b) => a + b);
    return { reach, kernel: kernel.map((v) => v / sum) };
  };
  const wrap = size - 1;
  const blur = (from, { reach, kernel }) => {
    const [across, both] = [new Float32Array(size * size), new Float32Array(size * size)];
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) for (let k = -reach; k <= reach; k += 1) across[y * size + x] += from[y * size + ((x + k) & wrap)] * kernel[k + reach];
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) for (let k = -reach; k <= reach; k += 1) both[y * size + x] += across[((y + k) & wrap) * size + x] * kernel[k + reach];
    return both;
  };
  const [near, far] = [gauss(width * 0.42), gauss(width * 0.84)];
  for (let step = 0; step < 90; step += 1) {
    const [a, b] = [blur(u, near), blur(u, far)];
    u = u.map((_, i) => Math.tanh((a[i] - b[i]) * 9));
  }
  const soft = blur(u, gauss(width * 0.16));
  return Uint8Array.from(soft, (v) => Math.round((Math.min(1, Math.max(-1, v)) * 0.5 + 0.5) * 255));
}
