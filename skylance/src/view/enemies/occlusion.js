/**
 * Ambient occlusion, baked into the `surface` attribute when a model is built.
 * The same idea as the ship's, made for many models: a coarser grid, and steps
 * through it that are worked out once for all vertices.
 */
const CELLS = 72; // along the longest side
const RAYS = 18;
const REACH = [2, 4, 7]; // cells
const MARGIN = REACH.at(-1) + 3;

const directions = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - ((i + 0.5) / RAYS) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.399963) * r, y, Math.sin(i * 2.399963) * r];
});

/** @param {import('three').BufferGeometry[]} geometries that shade each other */
export function bakeOcclusion(geometries) {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const { attributes } of geometries) {
    const p = attributes.position.array;
    for (let i = 0; i < p.length; i++) {
      low[i % 3] = Math.min(low[i % 3], p[i]);
      high[i % 3] = Math.max(high[i % 3], p[i]);
    }
  }
  const cell = Math.max(...high.map((h, k) => h - low[k])) / CELLS;
  const [nx, ny, nz] = high.map((h, k) => Math.ceil((h - low[k]) / cell) + MARGIN * 2);
  const [ox, oy, oz] = low.map((l) => l / cell - MARGIN);
  const solid = new Uint8Array(nx * ny * nz);
  const index = (x, y, z) => (Math.floor(z / cell - oz) * ny + Math.floor(y / cell - oy)) * nx + Math.floor(x / cell - ox);

  for (const { attributes } of geometries) {
    const p = attributes.position.array;
    for (let t = 0; t < p.length; t += 9) {
      const ax = p[t + 3] - p[t], ay = p[t + 4] - p[t + 1], az = p[t + 5] - p[t + 2];
      const bx = p[t + 6] - p[t], by = p[t + 7] - p[t + 1], bz = p[t + 8] - p[t + 2];
      const steps = Math.ceil(Math.sqrt(Math.max(ax * ax + ay * ay + az * az, bx * bx + by * by + bz * bz)) / cell) + 1;
      for (let i = 0; i <= steps; i++) {
        for (let j = 0; j <= steps - i; j++) {
          const u = i / steps, v = j / steps;
          solid[index(p[t] + ax * u + bx * v, p[t + 1] + ay * u + by * v, p[t + 2] + az * u + bz * v)] = 1;
        }
      }
    }
  }

  const steps = directions.map(([x, y, z]) => REACH.map((r) => (Math.round(z * r) * ny + Math.round(y * r)) * nx + Math.round(x * r)));
  for (const { attributes } of geometries) {
    const p = attributes.position.array;
    const n = attributes.normal.array;
    const surface = attributes.surface.array;
    for (let i = 0, k = 0; i < p.length; i += 3, k += 4) {
      // Start just off the surface, so that it does not shade itself.
      const lift = cell * 1.2;
      const from = index(p[i] + n[i] * lift, p[i + 1] + n[i + 1] * lift, p[i + 2] + n[i + 2] * lift);
      let open = 0;
      let total = 0;
      for (let d = 0; d < RAYS; d++) {
        const facing = directions[d][0] * n[i] + directions[d][1] * n[i + 1] + directions[d][2] * n[i + 2];
        if (facing < 0.25) continue;
        total += facing;
        const [near, middle, far] = steps[d];
        open += solid[from + near] ? 0 : solid[from + middle] ? facing * 0.4 : solid[from + far] ? facing * 0.75 : facing;
      }
      surface[k + 2] = total > 0 ? open / total : 1;
    }
  }
}
