/**
 * Sculpting organic models in code. Shapes are blended into a distance field on
 * a grid, which is turned into a mesh; contact shade and thinness are measured
 * in the same field and stored per vertex. Everything is repeatable.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Repeatable 0..1 value for up to three integers. */
export function hash(x, y = 0, z = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 1911520717);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Dice for a seed: every call gives the next number, or one within `[a, b]`. */
export function dice(seed) {
  let n = 0;
  return (a = 0, b = 1) => a + hash(seed, (n += 1), 17) * (b - a);
}

/** Smooth 3D noise, 0..1. */
export function noise(x, y, z) {
  const [xi, yi, zi] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - xi, y - yi, z - zi];
  const [u, v, w] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)];
  const row = (j, k) => mix(hash(xi, yi + j, zi + k), hash(xi + 1, yi + j, zi + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
export const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1 + 9, y * 2.1, z * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 5, z * 4.3) * 0.16;

/** Distance to the nearest of scattered points, 0 in the middle of a cell. */
export function cells(x, y, z) {
  const [xi, yi, zi] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let best = 9;
  for (let k = -1; k <= 1; k += 1) {
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const [a, b, c] = [xi + i, yi + j, zi + k];
        const d = (a + hash(a, b, c) - x) ** 2 + (b + hash(b, c, a + 7) - y) ** 2 + (c + hash(c, a, b + 3) - z) ** 2;
        if (d < best) best = d;
      }
    }
  }
  return Math.sqrt(best);
}

/** A colour from hex, as linear 0..1 values. */
export const tone = (hex) => [16, 8, 0].map((shift) => (((hex >> shift) & 255) / 255) ** 2.2);
export const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp01(t)));

const AROUND = Array.from({ length: 26 }, (_, i) => {
  const y = 1 - ((i + 0.5) / 26) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
});

export class Sculpture {
  /** @param {{ min: number[], max: number[], cell: number }} box metres; `cell` is the size of the finest detail */
  constructor({ min, max, cell }) {
    this.min = min;
    this.cell = cell;
    this.size = min.map((v, i) => Math.ceil((max[i] - v) / cell) + 1);
    const [nx, ny, nz] = this.size;
    if (nx * ny * nz > 2.4e7) throw new Error(`Grid of ${this.size} is too fine`);
    this.field = new Float32Array(nx * ny * nz).fill(cell * 6);
    /** What a place is made of: a number the painter gets back, blended where shapes meet. */
    this.zone = new Float32Array(nx * ny * nz);
    this.sheets = [];
  }

  /** Run over the grid points within a box. */
  each(lo, hi, visit) {
    const [nx, ny, nz] = this.size;
    const from = lo.map((v, i) => Math.max(0, Math.floor((v - this.min[i]) / this.cell)));
    const to = hi.map((v, i) => Math.min([nx, ny, nz][i] - 1, Math.ceil((v - this.min[i]) / this.cell)));
    for (let k = from[2]; k <= to[2]; k += 1) {
      const z = this.min[2] + k * this.cell;
      for (let j = from[1]; j <= to[1]; j += 1) {
        const y = this.min[1] + j * this.cell;
        let at = (k * ny + j) * nx + from[0];
        for (let i = from[0]; i <= to[0]; i += 1, at += 1) visit(at, this.min[0] + i * this.cell, y, z);
      }
    }
  }

  /** Blend `d` into the field with a soft seam of width `k`. */
  join(at, d, k, zone) {
    const was = this.field[at];
    const h = k > 0 ? Math.max(k - Math.abs(was - d), 0) / k : 0;
    this.field[at] = Math.min(was, d) - (h * h * k) / 4;
    if (d < was) this.zone[at] = mix(zone, this.zone[at], (h * h) / 2);
    else if (h) this.zone[at] = mix(this.zone[at], zone, (h * h) / 2);
  }

  /** A limb from `a` to `b`, thickness `ra` to `rb`. Zones run from `za` to `zb`. */
  limb(a, b, ra, rb = ra, { k = this.cell * 2, za = 0, zb = za } = {}) {
    // Too thin for the grid would mean holes.
    [ra, rb] = [Math.max(ra, this.cell * 0.72), Math.max(rb, this.cell * 0.72)];
    const pad = Math.max(ra, rb) + k + this.cell * 3;
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = ux * ux + uy * uy + uz * uz || 1e-6;
    this.each(a.map((v, i) => Math.min(v, b[i]) - pad), a.map((v, i) => Math.max(v, b[i]) + pad), (at, x, y, z) => {
      const t = clamp01(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / long);
      const d = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - mix(ra, rb, t);
      this.join(at, d, k, mix(za, zb, t));
    });
    return this;
  }

  /** A limb along several points. */
  tube(points, radius, options = {}) {
    const n = points.length - 1;
    const { za = 0, zb = za } = options;
    for (let i = 0; i < n; i += 1) {
      this.limb(points[i], points[i + 1], radius(i / n), radius((i + 1) / n), { ...options, za: mix(za, zb, i / n), zb: mix(za, zb, (i + 1) / n) });
    }
    return this;
  }

  /** An ellipsoid with half axes `r`. */
  blob([cx, cy, cz], r, { k = this.cell * 2, z: zone = 0 } = {}) {
    const [rx, ry, rz] = (Array.isArray(r) ? r : [r, r, r]).map((v) => Math.max(v, this.cell * 0.8));
    const pad = k + this.cell * 3;
    this.each([cx - rx - pad, cy - ry - pad, cz - rz - pad], [cx + rx + pad, cy + ry + pad, cz + rz + pad], (at, x, y, z) => {
      const [px, py, pz] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
      const near = Math.hypot(px, py, pz);
      const slope = Math.hypot(px / rx, py / ry, pz / rz) || 1e-6;
      this.join(at, (near * (near - 1)) / slope, k, typeof zone === 'function' ? zone(x, y, z) : zone);
    });
    return this;
  }

  /** Any shape: `distance(x, y, z)` within the box `lo`..`hi`. */
  solid(lo, hi, distance, { k = 0, z: zone = 0 } = {}) {
    this.each(lo, hi, (at, x, y, z) => this.join(at, distance(x, y, z), k, zone));
    return this;
  }

  /** Take a limb out again. */
  carve(a, b, ra, rb = ra, k = this.cell * 2, zone = null) {
    const pad = Math.max(ra, rb) + k + this.cell * 2;
    const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = ux * ux + uy * uy + uz * uz || 1e-6;
    this.each(a.map((v, i) => Math.min(v, b[i]) - pad), a.map((v, i) => Math.max(v, b[i]) + pad), (at, x, y, z) => {
      const t = clamp01(((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / long);
      const d = mix(ra, rb, t) - Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t);
      const was = this.field[at];
      const h = Math.max(k - Math.abs(was - d), 0) / k;
      if (zone !== null && d > was - this.cell) this.zone[at] = zone;
      this.field[at] = Math.max(was, d) + (h * h * k) / 4;
    });
    return this;
  }

  /** Move the surface outwards by `amount(x, y, z, zone)` metres. */
  swell(amount) {
    const reach = this.cell * 4;
    this.each(this.min, this.min.map((v, i) => v + this.size[i] * this.cell), (at, x, y, z) => {
      if (Math.abs(this.field[at]) < reach) this.field[at] -= amount(x, y, z, this.zone[at]);
    });
    return this;
  }

  /**
   * A thin ribbon through `points`, for leaves. Seen from both sides.
   * @param {number[][]} points @param {number[][]} across half width vector at each point
   * @param {{ paint: (t: number, side: number) => number[], sway?: (t: number) => number, glow?: (t: number) => number, thin?: number }} look
   */
  ribbon(points, across, look) {
    this.sheets.push({ points, across, ...look });
    return this;
  }

  sample(array, x, y, z) {
    const [nx, ny, nz] = this.size;
    const fx = Math.min(Math.max((x - this.min[0]) / this.cell, 0), nx - 1.001);
    const fy = Math.min(Math.max((y - this.min[1]) / this.cell, 0), ny - 1.001);
    const fz = Math.min(Math.max((z - this.min[2]) / this.cell, 0), nz - 1.001);
    const [i, j, k] = [fx | 0, fy | 0, fz | 0];
    const [u, v, w] = [fx - i, fy - j, fz - k];
    const o = (k * ny + j) * nx + i;
    const s = ny * nx;
    return mix(
      mix(mix(array[o], array[o + 1], u), mix(array[o + nx], array[o + nx + 1], u), v),
      mix(mix(array[o + s], array[o + s + 1], u), mix(array[o + s + nx], array[o + s + nx + 1], u), v),
      w,
    );
  }

  /**
   * Turn the field into a mesh (surface nets).
   * @param {{ paint: (p: { x: number, y: number, z: number, n: number[], zone: number, shade: number, thin: number }) => { color: number[], glow?: number, sway?: number, amber?: number },
   *   reach?: number, floor?: number }} options `reach` is how far contact shade looks, `floor` cuts off what lies below
   */
  mesh({ paint, reach = this.cell * 14, floor = -Infinity }) {
    const [nx, ny, nz] = this.size;
    const { field, cell, min } = this;
    const index = [];
    const at = new Int32Array(nx * ny * nz).fill(-1);
    const positions = [];
    const corners = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
    for (let k = 0; k < nz - 1; k += 1) {
      for (let j = 0; j < ny - 1; j += 1) {
        if (min[1] + (j + 1) * cell < floor) continue;
        for (let i = 0; i < nx - 1; i += 1) {
          const o = (k * ny + j) * nx + i;
          let inside = 0;
          for (let c = 0; c < 8; c += 1) if (field[o + corners[c]] < 0) inside += 1;
          if (!inside || inside === 8) continue;
          let [sx, sy, sz, n] = [0, 0, 0, 0];
          for (let c = 0; c < 8; c += 1) {
            for (const bit of [1, 2, 4]) {
              if (c & bit) continue;
              const [a, b] = [field[o + corners[c]], field[o + corners[c | bit]]];
              if ((a < 0) === (b < 0)) continue;
              const t = a / (a - b);
              sx += (c & 1) + (bit === 1 ? t : 0);
              sy += ((c >> 1) & 1) + (bit === 2 ? t : 0);
              sz += ((c >> 2) & 1) + (bit === 4 ? t : 0);
              n += 1;
            }
          }
          at[o] = positions.length / 3;
          positions.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell);
        }
      }
    }
    // One quad for every grid edge the surface crosses.
    const steps = [1, nx, nx * ny];
    for (let k = 1; k < nz - 1; k += 1) {
      for (let j = 1; j < ny - 1; j += 1) {
        for (let i = 1; i < nx - 1; i += 1) {
          const o = (k * ny + j) * nx + i;
          for (let axis = 0; axis < 3; axis += 1) {
            const [a, b] = [field[o] < 0, field[o + steps[axis]] < 0];
            if (a === b) continue;
            const [u, v] = [steps[(axis + 1) % 3], steps[(axis + 2) % 3]];
            const quad = [at[o - u - v], at[o - v], at[o], at[o - u]];
            if (quad.some((q) => q < 0)) continue;
            const [p, q, r, s] = a ? quad : quad.reverse();
            index.push(p, q, r, p, r, s);
          }
        }
      }
    }

    const mesh = { position: positions, normal: [], thin: [], color: [], shade: [], glow: [], sway: [], amber: [], index };
    const e = cell * 0.9;
    const count = positions.length / 3;
    for (let i = 0; i < count; i += 1) {
      const [x, y, z] = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
      const n = [
        this.sample(field, x + e, y, z) - this.sample(field, x - e, y, z),
        this.sample(field, x, y + e, z) - this.sample(field, x, y - e, z),
        this.sample(field, x, y, z + e) - this.sample(field, x, y, z - e),
      ];
      const long = Math.hypot(...n) || 1;
      for (let c = 0; c < 3; c += 1) n[c] /= long;
      const { shade, thin } = this.look(x, y, z, n, reach);
      const zone = this.sample(this.zone, x, y, z);
      const { color, glow = 0, sway = 0, amber = 0 } = paint({ x, y, z, n, zone, shade, thin });
      mesh.normal.push(...n);
      mesh.thin.push(thin);
      mesh.color.push(...color);
      mesh.shade.push(shade);
      mesh.glow.push(glow);
      mesh.sway.push(sway);
      mesh.amber.push(amber);
    }
    for (const sheet of this.sheets) this.addSheet(mesh, sheet, reach);
    return mesh;
  }

  /** Open sky seen from a place, and how little there is behind it. */
  look(x, y, z, n, reach) {
    const { field, cell } = this;
    let [hidden, weight] = [0, 0];
    const [ox, oy, oz] = [x + n[0] * cell * 1.2, y + n[1] * cell * 1.2, z + n[2] * cell * 1.2];
    for (const [dx, dy, dz] of AROUND) {
      const facing = dx * n[0] + dy * n[1] + dz * n[2];
      if (facing < 0.1) continue;
      weight += facing;
      for (let d = cell * 1.2; d < reach; d *= 1.45) {
        if (this.sample(field, ox + dx * d, oy + dy * d, oz + dz * d) > 0) continue;
        hidden += facing * (1 - d / reach);
        break;
      }
    }
    let depth = cell * 0.8;
    const most = cell * 10;
    while (depth < most && this.sample(field, x - n[0] * depth, y - n[1] * depth, z - n[2] * depth) < 0) depth += cell * 0.8;
    return { shade: 1 - Math.min(1, (hidden / (weight || 1)) * 1.35), thin: 1 - Math.min(1, depth / most) };
  }

  addSheet(mesh, { points, across, paint, sway = () => 0, glow = () => 0, thin = 1 }, reach) {
    const from = mesh.position.length / 3;
    const n = points.length - 1;
    points.forEach((p, i) => {
      const next = points[Math.min(i + 1, n)];
      const before = points[Math.max(i - 1, 0)];
      const along = next.map((v, c) => v - before[c]);
      const w = across[i];
      const up = [along[1] * w[2] - along[2] * w[1], along[2] * w[0] - along[0] * w[2], along[0] * w[1] - along[1] * w[0]];
      const long = Math.hypot(...up) || 1;
      const normal = up.map((v) => v / long);
      for (const side of [-1, 1]) {
        const at = p.map((v, c) => v + w[c] * side);
        mesh.position.push(...at);
        // Bent outwards at the edges, so a flat leaf catches light like a round one.
        const spread = Math.hypot(...w) || 1;
        const soft = normal.map((v, c) => v + (w[c] / spread) * side * 0.5);
        const l = Math.hypot(...soft);
        mesh.normal.push(...soft.map((v) => v / l));
        mesh.thin.push(thin);
        mesh.color.push(...paint(i / n, side));
        mesh.shade.push(mix(this.look(...at, normal, reach).shade, 1, 0.3));
        mesh.glow.push(glow(i / n));
        mesh.sway.push(sway(i / n));
        mesh.amber.push(0);
      }
      if (i) {
        const o = from + i * 2;
        mesh.index.push(o - 2, o - 1, o, o - 1, o + 1, o);
      }
    });
  }
}

/** Put meshes together. */
export function join(...meshes) {
  const all = { position: [], normal: [], thin: [], color: [], shade: [], glow: [], sway: [], amber: [], index: [] };
  for (const mesh of meshes) {
    const from = all.position.length / 3;
    for (const key of Object.keys(all)) {
      if (key === 'index') for (const i of mesh.index) all.index.push(i + from);
      else for (const v of mesh[key]) all[key].push(v);
    }
  }
  return all;
}
