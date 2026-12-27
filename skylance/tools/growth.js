/**
 * Fine growth made of real tubes, plates and nets instead of a distance field:
 * crisp from close by and cheap. It stands alone or covers a sculpted model.
 */
import { dice, join, mix } from './sculpt.js';

const TAU = Math.PI * 2;
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((c) => c / l);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (p, d, t) => p.map((v, i) => v + d[i] * t);
/** Two directions across `d`. */
function frame(d) {
  const u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return [u, cross(d, u)];
}

export class Twigs {
  /** @param {number} sides of a branch */
  constructor(sides = 5) {
    this.sides = sides;
    this.points = []; // { at, n, zone, shade, thin }
    this.index = [];
  }

  add(at, n, zone, shade = mix(0.42, 1, zone), thin = 0.45) {
    this.points.push({ at, n, zone, shade, thin });
    return this.points.length - 1;
  }

  ring(p, [u, v], r, zone, { lean = 0, axis = [0, 0, 0], shade, sides = this.sides, inwards = 1 } = {}) {
    const from = this.points.length;
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * TAU;
      const out = u.map((c, k) => c * Math.cos(a) + v[k] * Math.sin(a));
      this.add(along(p, out, r), unit(out.map((c, k) => c * inwards + axis[k] * lean)), zone, shade);
    }
    return from;
  }

  skin(a, b, sides = this.sides) {
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      this.index.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  }

  /** A branch with a blunt tip. Same call as `Sculpture.limb`. */
  limb(a, b, ra, rb = ra, { za = 0, zb = za } = {}) {
    const d = unit(b.map((v, i) => v - a[i]));
    const across = frame(d);
    const low = this.ring(a, across, ra, za);
    const top = this.ring(b, across, rb, zb, { lean: 0.35, axis: d });
    this.skin(low, top);
    const tip = this.add(along(b, d, rb * 0.75), d, Math.min(1, zb + 0.06));
    for (let i = 0; i < this.sides; i += 1) this.index.push(top + i, tip, top + ((i + 1) % this.sides));
    return this;
  }

  /** A tube that is open at the top and lit from inside. */
  pipe(a, b, ra, rb) {
    const d = unit(b.map((v, i) => v - a[i]));
    const across = frame(d);
    const sides = this.sides + 2;
    const low = this.ring(a, across, ra, 0.1, { sides });
    const top = this.ring(b, across, rb, 0.66, { sides, lean: 0.4, axis: d });
    const lip = this.ring(along(b, d, rb * 0.14), across, rb * 0.76, 0.86, { sides, lean: 3, axis: d });
    const deep = this.ring(along(b, d, -rb * 1.5), across, rb * 0.5, 1, { sides, inwards: -1, shade: 0.35 });
    this.skin(low, top, sides);
    this.skin(top, lip, sides);
    this.skin(lip, deep, sides);
    return this;
  }

  /** A wavy plate that grows out of a wall. */
  plate(p, n, r, roll, rim = 11) {
    const [u, v] = frame(n);
    const centre = this.add(along(p, n, -r * 0.12), n, 0.35, 0.6, 0.6);
    const turn = roll(0, TAU);
    const rings = [[0.6, 0.55, 0.05], [1, 1, 0.1]].map(([far, zone, wave]) => {
      const from = this.points.length;
      for (let i = 0; i < rim; i += 1) {
        const a = turn + (i / rim) * TAU;
        const wide = r * far * (0.86 + 0.14 * Math.sin(a * 3 + turn));
        const lift = Math.sin(a * 5 + turn) * wave * r + far * far * r * 0.16;
        const at = p.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * wide + n[k] * lift);
        this.add(at, unit(n.map((c, k) => c - (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * 0.35)), zone, zone, 0.7);
      }
      return from;
    });
    for (let i = 0; i < rim; i += 1) this.index.push(centre, rings[0] + i, rings[0] + ((i + 1) % rim));
    this.skin(rings[0], rings[1], rim);
    return this;
  }

  /** @param {(p: { x: number, y: number, z: number, n: number[], zone: number, shade: number, thin: number }) => { color: number[], glow?: number, sway?: number }} paint */
  mesh(paint) {
    const mesh = { position: [], normal: [], thin: [], color: [], shade: [], glow: [], sway: [], amber: [], index: this.index };
    for (const { at, n, zone, shade, thin } of this.points) {
      const { color, glow = 0, sway = 0, amber = 0 } = paint({ x: at[0], y: at[1], z: at[2], n, zone, shade, thin });
      mesh.position.push(...at);
      mesh.normal.push(...n);
      mesh.thin.push(thin);
      mesh.color.push(...color);
      mesh.shade.push(shade);
      mesh.glow.push(glow);
      mesh.sway.push(sway);
      mesh.amber.push(amber);
    }
    return mesh;
  }
}

/** Branches that fork again and again. `s` is a `Sculpture` or `Twigs`. */
export function fork(s, from, dir, long, r, depth, roll, { spread, lift, flat = 1, shrink = 0.76, total = depth, k = 0.4 }) {
  const to = along(from, dir, long);
  const zone = (d) => 1 - d / (total + 1);
  s.limb(from, to, r, r * 0.8, { k, za: zone(depth + 1), zb: zone(depth) });
  if (!depth) return;
  const n = roll() < 0.35 ? 3 : 2;
  const turn = roll(0, TAU);
  for (let i = 0; i < n; i += 1) {
    const a = turn + (i / n) * TAU;
    const next = unit([dir[0] + Math.cos(a) * spread, dir[1] + lift, dir[2] + Math.sin(a) * spread * flat]);
    fork(s, to, next, long * shrink * roll(0.8, 1.15), r * 0.79, depth - 1, roll, { spread, lift, flat, shrink, total, k });
  }
}

/** A net of branches in the plane of `up` and `across`. */
export function net(s, from, up, across, height, thick, depth, roll) {
  const total = depth + 1;
  const twig = (p, angle, long, r, left) => {
    const to = p.map((v, i) => v + (across[i] * Math.sin(angle) + up[i] * Math.cos(angle)) * long);
    s.limb(p, to, r, r * 0.82, { k: 0.25, za: 1 - (left + 1) / total, zb: 1 - left / total });
    if (!left || Math.hypot(...to.map((v, i) => v - from[i])) > height * 1.05) return;
    for (const side of [-1, 1]) if (left > depth - 4 || roll() < 0.88) twig(to, angle + side * roll(0.2, 0.5), long * roll(0.78, 0.98), r * 0.8, left - 1);
  };
  for (const a of [-0.62, -0.05, 0.55]) twig(from, a, height * 0.2, thick, depth);
}

/**
 * Places on a model where something may grow, from its own surface.
 * @param {object} mesh @param {{ count: number, seed: number, size: [number, number], low?: number, high?: number, gap?: number }} options
 */
export function scatter({ position, normal, shade }, { count, seed, size, low = 1.2, high = Infinity, gap = 1.5 }) {
  const roll = dice(seed + 400);
  const spots = [];
  for (let tries = 0; spots.length < count && tries < count * 14; tries += 1) {
    const i = Math.floor(roll(0, position.length / 3 - 0.01));
    const at = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    if (at[1] < low || at[1] > high || shade[i] < 0.4) continue;
    if (spots.some((s) => Math.hypot(...s.at.map((v, k) => v - at[k])) < gap)) continue;
    spots.push({ at, n: [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], size: mix(size[0], size[1], roll() ** 1.6), pick: roll(), seed: Math.floor(roll(0, 9999)) });
  }
  return spots;
}

/**
 * Let corals grow on a model.
 * @param {object} mesh @param {object[]} spots @param {((p: object) => object)[]} paints one is picked per spot
 * @param {boolean} fine without, only the larger ones grow, and those are simpler
 */
export function overgrow(mesh, spots, paints, fine) {
  const groups = paints.map(() => new Twigs(fine ? 4 : 3));
  const list = fine ? spots : [...spots].sort((a, b) => b.size - a.size).slice(0, Math.ceil(spots.length * 0.45));
  for (const { at, n, size, pick, seed } of list) {
    const roll = dice(seed);
    const s = groups[Math.floor(roll(0, paints.length - 0.01))];
    const root = along(at, n, -size * 0.12);
    const out = unit([n[0], n[1] + (n[1] > -0.3 ? 0.7 : -0.5), n[2]]);
    if (n[1] < -0.3 || pick < 0.24) {
      // A bunch of tubes.
      const many = fine ? 5 : 2;
      for (let i = 0; i < many; i += 1) {
        const a = i * 2.4 + roll();
        const far = Math.sqrt(i / many) * size * 0.42;
        const [u, v] = frame(out);
        const base = root.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * far);
        const lean = unit(out.map((c, k) => c + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * 0.28));
        s.pipe(base, along(base, lean, size * roll(0.65, 1.25)), size * 0.12, size * roll(0.14, 0.21));
      }
    } else if (pick < 0.5 && Math.abs(n[1]) < 0.75) {
      // Plates in steps, one above the other.
      for (let i = 0; i < (fine ? 3 : 2); i += 1) {
        const p = at.map((v, k) => v + n[k] * size * 0.25 + (k === 1 ? (i - 1) * size * 0.42 : 0));
        s.plate(p, unit([n[0] * 0.45, 1, n[2] * 0.45]), size * roll(0.5, 0.95), roll, fine ? 11 : 6);
      }
    } else if (pick < 0.68) {
      const flat = unit(cross(out, [roll(-1, 1), 0.2, roll(-1, 1)]));
      net(s, root, out, flat, size * 1.5, size * 0.07, fine ? 3 : 1, roll);
    } else {
      for (let i = 0; i < (fine ? 4 : 2); i += 1) {
        const a = i * 1.7 + roll();
        fork(s, root, unit([out[0] + Math.cos(a) * 0.5, out[1], out[2] + Math.sin(a) * 0.5]), size * 0.42, size * 0.11, fine ? 1 : 0, roll, { spread: 0.75, lift: 0.25 });
      }
    }
  }
  return join(mesh, ...groups.map((s, i) => s.mesh(paints[i])));
}
