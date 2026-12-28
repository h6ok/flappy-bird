/** Everything that grows in Spore Valley. Each builder takes `q`: 1 for close by, less for far away. */
import { Shell, unit } from '../shell.js';
import { blend, dice, fbm, hash, mix, noise, smooth, tone } from '../sculpt.js';
import { FIBRE, FLESH, HIDE, HUES, SLIME, TAU, cap, root, shelf, skirt, snag, stalk, stem, strand } from './parts.js';

const even = (n) => Math.max(8, Math.round(n / 2) * 2);
/** Heights of a hide from the middle to the rim. */
const FLAT = (s) => 0.2 + 0.05 * Math.cos(s * 9) - 0.34 * s ** 3;
const DISH = (s) => 0.05 + 0.2 * smooth(0, 0.7, s) - 0.24 * smooth(0.7, 1, s);
const TENT = (s) => 0.5 - 0.55 * s ** 1.3 - 0.2 * smooth(0.8, 1, s);
const SAG = (s) => 0.32 - 0.62 * s ** 2.2;

/** Tall, on a long stem: what the valley is known for. */
function giant({ height, radius, hue, seed, lean = [3, 1], shape = FLAT, stemR = [2.1, 1.3], rags = 14, skirts = 1, tilt = [0.12, 0.05], rim, glow = 0.9, bow, gills = 72, more = [] }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const path = stalk(height, { lean, bow, seed, steps: Math.round(8 + 10 * q) });
    stem(s, path, stemR[0], stemR[1], { hue, seed, wide: even(8 + 12 * q) });
    const top = path[path.length - 1];
    cap(s, top, radius, shape, { hue, seed, wide: even(gills * 2 * (q < 1 ? q * 0.75 : 1)), rows: Math.round(4 + 7 * q), tilt, rim: rim ?? { wave: 0.13, tears: 5, tear: 0.3 }, neck: stemR[1] / radius, glow });
    for (let i = 0; i < skirts; i += 1) {
      const t = path[Math.round(path.length * (0.84 - i * 0.16))];
      skirt(s, t, stemR[1] * 1.25, height * 0.09, 2.3 - i * 0.4, { hue, seed: seed + i, wide: even(44 * q) });
    }
    // Shreds of the veil along the rim.
    const dark = tone(HUES[hue].gill).map((c) => c * 0.6);
    for (let i = 0; i < rags * (q < 1 ? 0.6 : 1); i += 1) {
      const a = roll(0, TAU);
      const r = radius * roll(0.6, 0.93);
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      strand(s, [top[0] + x, top[1] + (shape(r / radius) - 0.08) * radius + x * tilt[0] + z * tilt[1], top[2] + z], roll(0.12, 0.42) * radius, roll(0.12, 0.34), { color: dark, seed: seed + i, steps: q < 1 ? 3 : 7, tip: 0.5 });
    }
    // Smaller ones that share the foot.
    for (const { x, z, h, r, lean: l = [x * 0.5, z * 0.5], shape: kind = shape } of more) {
      const p = stalk(h, { x, z, lean: l, seed: seed + h, steps: Math.round(6 + 6 * q) });
      stem(s, p, r * 0.16, r * 0.1, { hue, seed: seed + h, wide: even(8 + 6 * q) });
      cap(s, p[p.length - 1], r, kind, { hue, seed: seed + h, wide: even(76 * (q < 1 ? q : 1)), rows: Math.round(3 + 5 * q), tilt: [l[0] * 0.02, l[1] * 0.02], neck: 0.12, glow });
    }
    return s.finish(radius * 0.5);
  };
}

/** Flares from the ground into a torn trumpet; folds run down its outside. */
function horn({ height, radius, hue, seed, count = 1, spread = 0, foot = 0.13 }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const [dark, light] = HUES[hue].cap.map(tone);
    for (let i = 0; i < count; i += 1) {
      const a = i * 2.4 + seed;
      const [x, z] = i ? [Math.cos(a) * spread, Math.sin(a) * spread] : [0, 0];
      const size = i ? roll(0.45, 0.8) : 1;
      const [h, r] = [height * size, radius * size];
      const lean = i ? [Math.cos(a) * h * 0.3, Math.sin(a) * h * 0.3] : [roll(-0.08, 0.08) * h, 0];
      const wide = even((i ? 64 : 96) * (q < 1 ? q * 0.8 : 1));
      const folds = Math.round(wide / 6);
      const rows = Math.round(6 + 12 * q);
      const at = (u, v, inner) => {
        const y = mix(-5, h, v);
        const t = Math.max(0, y) / h;
        const open = foot * (1.25 - 0.5 * smooth(0, 0.3, t)) + (1 - foot) * t ** 3.2;
        const lip = 1 + (noise(Math.cos(u * TAU) * 2.4 + seed + i, Math.sin(u * TAU) * 2.4, 3) - 0.5) * 0.9 * t ** 3;
        const pleat = Math.sin(u * TAU * folds) * 0.045 * (1 - t * 0.3) * (inner ? 0.3 : 1);
        const wide_ = r * open * lip * (1 + pleat) * (inner ? mix(0.82, 0.98, t) : 1);
        const curl = (noise(Math.cos(u * TAU) * 3 + seed, Math.sin(u * TAU) * 3, i) - 0.35) * r * 0.75 * smooth(0.72, 1, t);
        return [x + lean[0] * t * t + Math.cos(u * TAU) * wide_, y - curl + (inner ? 0.35 * t : 0), z + lean[1] * t * t + Math.sin(u * TAU) * wide_];
      };
      s.grid(wide, rows, (u, v) => at(u, v), (u, v, p) => {
        const pleat = Math.sin(u * TAU * folds) * 0.5 + 0.5;
        const streak = noise(u * 30, v * 4, seed);
        return {
          color: blend(blend(light, dark, 0.25 + 0.75 * smooth(0.2, 0.95, v) - streak * 0.4), tone(0x3f4d1c), 0.8 * (1 - smooth(0, h * 0.2, p[1])) * smooth(0.4, 0.6, fbm(p[0] * 0.3, p[1] * 0.3, p[2] * 0.3))),
          field: FIBRE, thin: 0.3 + v * 0.6, glow: 0.75 * (1 - pleat) * smooth(0.3, 0.85, v), shade: 0.65 + pleat * 0.35, sway: v ** 3 * 0.12,
        };
      });
      s.grid(wide, Math.round(rows * 0.7), (u, v) => at(u, 1 - v * 0.75, true), (u, v) => ({
        color: blend(dark, light, noise(u * 20, v * 5, seed + 4) * 0.5), field: HIDE, thin: 0.5, glow: 0.12, shade: 1 - v * 0.8, sway: (1 - v) ** 3 * 0.12,
      }), { face: 'up' });
    }
    return s.finish(radius * 0.55);
  };
}

/** Its cap has turned to ink and runs down in strings. */
function inkling({ height, radius, seed, more = [] }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const all = [{ x: 0, z: 0, h: height, r: radius, lean: [2, 1] }, ...more];
    all.forEach(({ x, z, h, r, lean = [x * 0.7, z * 0.7] }, n) => {
      const path = stalk(h, { x, z, lean, seed: seed + n, steps: Math.round(7 + 7 * q) });
      stem(s, path, r * 0.13, r * 0.075, { hue: 'ink', seed: seed + n, wide: even(8 + 8 * q) });
      const top = path[path.length - 1];
      cap(s, top, r, TENT, { hue: 'ink', seed: seed + n, wide: even(84 * (q < 1 ? q : 1)), rows: Math.round(4 + 6 * q), tilt: [lean[0] * 0.02, lean[1] * 0.02], rim: { wave: 0.24, tears: 9, tear: 0.55 }, neck: 0.09, glow: 0.35, dirt: 0.1, folds: 0.05 });
      const drops = Math.round((n ? 14 : 30) * (q < 1 ? 0.55 : 1));
      for (let i = 0; i < drops; i += 1) {
        const a = (i / drops) * TAU + roll(-0.1, 0.1);
        const share = roll(0.72, 0.98);
        strand(s, [top[0] + Math.cos(a) * r * share, top[1] + (TENT(share) - 0.06) * r, top[2] + Math.sin(a) * r * share], roll(0.25, 1.05) * r, roll(0.1, 0.3), { color: [0.012, 0.014, 0.012], seed: seed + i * 3 + n, steps: q < 1 ? 3 : 7, tip: 0.55, thin: 0.15, sway: 0.5 });
      }
    });
    return s.finish(radius * 0.5);
  };
}

/** A dead trunk with shelves going round it. */
function shelved({ height, r, seed, hue, shelves = 11, size = [3, 7.5], lean = [2, 1], split }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const body = snag(s, height, r, { seed, wide: even(34 * (q < 1 ? q * 1.2 : 1)), rows: Math.round(5 + 13 * q), lean, split });
    for (let i = 0; i < shelves; i += 1) {
      const t = 0.14 + 0.74 * (i / shelves) + roll(-0.03, 0.03);
      // In flights, one above the other.
      const a = Math.floor(i / 3) * 2.3 + (i % 3) * 0.35 + roll(-0.2, 0.2);
      const p = body(a / TAU - Math.floor(a / TAU), (t * height + 6) / (height + 6));
      shelf(s, p, a, roll(...size) * (1 - t * 0.35) * (i % 3 === 1 ? 1.2 : 0.75), { hue, seed: seed + i, wide: even(34 * (q < 1 ? q : 1)), rows: q < 1 ? 2 : 5 });
    }
    for (let i = 0; i < 9 * q; i += 1) {
      const p = body(roll(0, 1), roll(0.5, 0.9));
      strand(s, p, roll(5, 14), 0.22, { color: tone(0x4c5426), seed: seed + i, steps: q < 1 ? 3 : 6 });
    }
    return s.finish(r * 2.2);
  };
}

/** Many broad caps that crowd each other out of one foot. */
function crowd({ height, radius, count, seed, hue, spread, shape = SAG }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    for (let i = 0; i < count; i += 1) {
      const a = i * 2.39996 + seed;
      const far = Math.sqrt(i / count);
      const h = height * mix(1, 0.32, far) * roll(0.85, 1.1);
      const [x, z] = [Math.cos(a) * spread * far * 0.45, Math.sin(a) * spread * far * 0.45];
      const lean = [Math.cos(a) * spread * far * 0.75, Math.sin(a) * spread * far * 0.75];
      const r = radius * mix(1, 0.6, far) * roll(0.8, 1.15);
      const path = stalk(h, { x, z, lean, seed: seed + i, steps: Math.round(5 + 6 * q), bow: 0.08 });
      stem(s, path, r * 0.2, r * 0.14, { hue, seed: seed + i, wide: even(8 + 4 * q), swell: 1.3 });
      const { place } = cap(s, path[path.length - 1], r, shape, { hue, seed: seed + i, wide: even(64 * (q < 1 ? q : 1)), rows: q < 1 ? 3 : 7, tilt: [-Math.cos(a) * 0.35 * far, -Math.sin(a) * 0.35 * far], rim: { wave: 0.3, tears: 5, tear: 0.5 }, neck: 0.16, glow: 0.8, dirt: 0.8, rot: 0.35 + 0.65 * hash(i, seed) });
      drip(s, path[path.length - 1], r, place, { seed: seed + i * 7, count: q < 1 ? 2 : 6, long: r * 0.55, q });
    }
    return s.finish(radius * 0.7);
  };
}

/** A lattice cage: what bursts out of the ground when the soil is rich. */
function cage({ radius, seed, count = 1, spread = 0 }) {
  const g = (1 + Math.sqrt(5)) / 2;
  const ico = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
  const knots = [];
  for (const p of ico) for (const o of ico) if (p !== o && Math.hypot(...p.map((v, i) => v - o[i])) < 2.1) knots.push(unit(p.map((v, i) => mix(v, o[i], 0.36))));
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const pale = tone(0xaaa999);
    const rot = tone(0x2c2f16);
    for (let n = 0; n < count; n += 1) {
      const a = n * 2.4 + seed;
      const r = radius * (n ? roll(0.4, 0.75) : 1);
      const at = n ? [Math.cos(a) * spread, r * 0.5, Math.sin(a) * spread] : [0, r * 0.62, 0];
      const bent = knots.map((k, i) => k.map((v, c) => v + (hash(i, c, seed + n) - 0.5) * 0.3));
      const put = (k) => [at[0] + k[0] * r, at[1] + k[1] * r * 1.18, at[2] + k[2] * r];
      for (let i = 0; i < knots.length; i += 1) {
        for (let j = i + 1; j < knots.length; j += 1) {
          if (Math.hypot(...knots[i].map((v, c) => v - knots[j][c])) > 0.62) continue;
          const steps = q < 1 ? 2 : 6;
          const path = Array.from({ length: steps + 1 }, (_, k) => {
            const m = bent[i].map((v, c) => mix(v, bent[j][c], k / steps));
            const l = 0.35 + 0.65 / Math.hypot(...m);
            return put(m.map((v) => v * l));
          });
          s.tube(path, q < 1 ? 4 : 9, (u, v) => r * 0.085 * (0.8 + Math.abs(v - 0.5) * 0.9) * (0.75 + 0.5 * noise(u * 5, v * 6 + i, j)), (u, v, p) => {
            const inside = 1 - smooth(0.8, 1.02, Math.hypot((p[0] - at[0]) / r, (p[1] - at[1]) / r / 1.18, (p[2] - at[2]) / r));
            return { color: blend(pale, rot, inside * 0.9 + noise(p[0], p[1], p[2]) * 0.3), field: FLESH, thin: 0.5, glow: 0.25 + inside * 0.75, shade: 1 - inside * 0.3 };
          });
        }
      }
      // The shell it broke out of.
      s.grid(even(40 * q), 5, (u, v, c) => {
        const w = r * (0.55 + 0.65 * v ** 0.6);
        return [at[0] + Math.cos(u * TAU) * w, -1.5 + v * r * (0.45 + 0.35 * hash(c, seed)), at[2] + Math.sin(u * TAU) * w];
      }, (u, v) => ({ color: blend(tone(0x3b3122), pale, v * 0.7), field: HIDE, thin: 0.5, shade: 0.5 + v * 0.5 }));
    }
    return s.finish(radius * 0.8);
  };
}

/** Roots that braid themselves over the way, with everything that hangs from them. */
function gate({ half, crown, thick, seed, strands = 5, hang = 40, reach = [6, 22], caps = 9, free = 0 }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const over = (t, twist = 0, wide = 0) => {
      const a = Math.PI * t;
      return [-Math.cos(a) * half + Math.cos(twist) * wide, -7 + (crown + 7) * Math.sin(a) ** 0.66 + Math.sin(twist) * wide * 0.8, Math.sin(twist * 0.8) * wide];
    };
    for (let i = 0; i < strands; i += 1) {
      const turn = (i / strands) * TAU;
      const wide = thick * roll(0.7, 1.25);
      const points = Array.from({ length: 13 }, (_, k) => {
        const t = k / 12;
        const p = over(t, turn + t * roll(4.4, 5.6), wide * (1 + 1.6 * Math.abs(t * 2 - 1) ** 3));
        return p.map((v) => v + roll(-0.5, 0.5) * thick * 0.5);
      });
      const r = thick * roll(0.4, 0.75);
      root(s, points, r * 1.15, r * 0.8, { seed: seed + i, wide: even(8 + 4 * q), steps: Math.round(16 + 30 * q), glow: 0.3 });
    }
    for (let i = 0; i < caps; i += 1) {
      const t = roll(0.1, 0.9);
      const p = over(t);
      const side = i % 2 ? 1 : -1;
      if (p[1] > 6) shelf(s, [p[0], p[1] + roll(-0.4, 0.9) * thick, side * thick * 0.8], side * Math.PI / 2, thick * roll(0.9, 1.9), { hue: i % 3 ? 'blood' : 'bone', seed: seed + i, wide: even(30 * (q < 1 ? q : 1)), rows: q < 1 ? 2 : 4 });
    }
    // Curtains at the sides; over the way they end high above it.
    for (let i = 0; i < hang * (q < 1 ? 0.5 : 1); i += 1) {
      const p = over(roll(0.08, 0.92));
      const most = Math.abs(p[0]) < free ? p[1] - 24 : p[1] - 2;
      const long = Math.min(roll(...reach), most);
      if (long < 1.5) continue;
      strand(s, [p[0], p[1] - thick * 0.5, roll(-1, 1) * thick], long, roll(0.14, 0.34), { color: blend(tone(0x2a2a14), tone(0x69713a), roll(0, 1)), seed: seed + i, steps: q < 1 ? 3 : 8, sway: 0.85, tip: 0.35 });
    }
    return s.finish(thick * 1.6);
  };
}

/** One of the oldest: its stem stands beside the way, its cap is a ceiling above it. */
function elder({ off, height, radius, seed, hue, gills = 110 }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const path = stalk(height, { x: off, lean: [-off * 0.12, 0], bow: 0.03, seed, foot: -7, steps: Math.round(8 + 14 * q) });
    stem(s, path, radius * 0.13, radius * 0.1, { hue, seed, wide: even(14 + 26 * q), flutes: 11, swell: 1.9, glow: 0.3 });
    const top = path[path.length - 1];
    cap(s, top, radius, SAG, { hue, seed, wide: even(gills * 2 * (q < 1 ? q * 0.6 : 1)), rows: Math.round(5 + 11 * q), tilt: [0.03, 0], rim: { wave: 0.12, tears: 8, tear: 0.2 }, neck: 0.1, thick: 0.05, gill: 0.085, glow: 1, dirt: 0.9, rot: 0.5, blades: q < 1 ? even(gills * 0.6) : gills });
    for (const i of [0, 1]) skirt(s, path[Math.round(path.length * (0.86 - i * 0.2))], radius * 0.125, radius * 0.18, 2.1 - i * 0.4, { hue, seed: seed + i, wide: even(70 * q) });
    for (let i = 0; i < 34 * (q < 1 ? 0.5 : 1); i += 1) {
      const a = roll(0, TAU);
      const share = roll(0.35, 0.93);
      const p = [top[0] + Math.cos(a) * radius * share, top[1] + (SAG(share) - 0.1) * radius, top[2] + Math.sin(a) * radius * share];
      const long = Math.min(roll(4, 20), Math.abs(p[0]) < 24 ? p[1] - 26 : p[1] - 6);
      if (long > 1) strand(s, p, long, roll(0.16, 0.42), { color: tone(0x55542f), seed: seed + i, steps: q < 1 ? 3 : 8, tip: 0.8 });
    }
    // Young ones on its foot.
    for (let i = 0; i < 6; i += 1) shelf(s, [off + Math.cos(i * 2.2) * radius * 0.16, 3 + i * 4.5, Math.sin(i * 2.2) * radius * 0.16], i * 2.2, radius * roll(0.09, 0.15), { hue: 'bone', seed: seed + i, wide: even(34 * (q < 1 ? q : 1)), rows: q < 1 ? 2 : 4 });
    return s.finish(radius * 0.25);
  };
}

/** Spines that hang from a rotten branch like a frozen fall of water. */
function falls({ height, seed, hue = 'bone', lumps = 5, spines = 170, reach = 11 }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    root(s, [[-reach * 0.3, -6, 0], [-reach * 0.15, height * 0.5, 1], [reach * 0.1, height * 0.92, 0], [reach * 0.7, height * 1.08, -1], [reach * 1.5, height * 0.98, 1]], 2.4, 0.7, { seed, wide: even(7 + 7 * q), steps: Math.round(9 + 16 * q) });
    const pale = tone(HUES[hue].cap[1]);
    const old = tone(HUES[hue].cap[0]);
    for (let l = 0; l < lumps; l += 1) {
      const t = l / (lumps - 1);
      const [x, y] = [mix(-reach * 0.05, reach * 1.2, t), height * mix(0.8, 1, Math.sin(t * 2.6)) - roll(0, 2)];
      const r = roll(2.4, 4);
      const count = Math.round((spines / lumps) * (q < 1 ? 0.4 : 1));
      cap(s, [x, y + r * 0.2, 0], r, (v) => 0.35 - 0.5 * v * v, { hue, seed: seed + l, wide: even(30 * (q < 1 ? q : 1)), rows: q < 1 ? 2 : 5, neck: 0.2, gills: false, glow: 0.3 });
      for (let i = 0; i < count; i += 1) {
        const far = Math.sqrt((i + 0.5) / count);
        const a = i * 2.39996;
        const from = [x + Math.cos(a) * far * r * 0.9, y - r * 0.2 * far, Math.sin(a) * far * r * 0.9];
        const long = r * roll(0.9, 2.3) * (1.25 - far * 0.6);
        s.tube([from, [from[0], from[1] - long * 0.5, from[2]], [from[0] + roll(-0.2, 0.2), from[1] - long, from[2]]], q < 1 ? 3 : 4, (_, v) => r * (q < 1 ? 0.13 : 0.085) * (1 - v * 0.93), (u, v) => ({
          color: blend(old, pale, 0.3 + v * 0.7), field: FLESH, thin: 0.8, glow: 0.7 * v * v, sway: v * 0.1, shade: 0.45 + v * 0.55,
        }));
      }
    }
    return s.finish(3.2);
  };
}

/** Spindles of silk, taller than a house, leaning on each other. */
function cocoons({ count, height, seed, spread }) {
  return (q) => {
    const s = new Shell();
    const roll = dice(seed);
    const [silk, stain] = [tone(0xc9c4ac), tone(0x5d5a48)];
    for (let i = 0; i < count; i += 1) {
      const a = i * 2.4 + seed;
      const far = i ? spread * Math.sqrt(i / count) : 0;
      const h = height * (i ? roll(0.45, 0.85) : 1);
      const r = h * roll(0.17, 0.23);
      const lean = [-Math.cos(a) * h * roll(0.05, 0.3), -Math.sin(a) * h * roll(0.05, 0.3)];
      const path = stalk(h, { x: Math.cos(a) * far, z: Math.sin(a) * far, lean, seed: seed + i, foot: -3, steps: Math.round(8 + 10 * q) });
      const turns = roll(7, 11);
      s.tube(path, even(8 + 18 * q), (u, v) => {
        const body = Math.sin(Math.min(1, v * 0.96 + 0.04) * Math.PI) ** 0.6;
        const wound = Math.sin((u + v * turns) * TAU * 2) * 0.03 + Math.sin((u * 2 - v * turns * 1.3) * TAU) * 0.03;
        return r * (0.04 + body) * (1 + wound + (noise(u * 4 + i, v * 5, seed) - 0.5) * 0.2);
      }, (u, v) => {
        const wound = Math.sin((u + v * turns) * TAU * 2) * 0.5 + 0.5;
        return { color: blend(stain, silk, 0.35 + wound * 0.4 + noise(u * 9, v * 9, i) * 0.4), field: FIBRE, thin: 0.75, glow: 0.18 * smooth(0.35, 0.65, v) * noise(v * 4, i, 1), shade: 0.75 + wound * 0.25 };
      });
      // Guy ropes.
      for (let k = 0; k < (q < 1 ? 2 : 5); k += 1) {
        const b = roll(0, TAU);
        const from = path[Math.round(path.length * roll(0.45, 0.8))];
        const to = [from[0] + Math.cos(b) * h * 0.4, 0, from[2] + Math.sin(b) * h * 0.4];
        s.tube([from, from.map((v, c) => mix(v, to[c], 0.5) - (c === 1 ? 1 : 0)), to], 3, () => 0.09, () => ({ color: silk, field: FIBRE, thin: 1 }));
      }
    }
    return s.finish(height * 0.3);
  };
}

/** Two dead trunks, and what she has spun between them, high above the way. */
function loom(q) {
  const s = new Shell();
  const roll = dice(611);
  const silk = tone(0xc4c0aa);
  const posts = [-1, 1].map((side) => snag(s, 64, 4.4, { hue: 'wood', seed: 20 + side, x: side * 44, lean: [-side * 7, 0], wide: even(26 * (q < 1 ? 0.6 : 1)), rows: Math.round(4 + 9 * q), split: 0.25 }));
  const thread = (points, r) => s.tube(points, 3, () => r, (u, v) => ({ color: silk, field: FIBRE, thin: 1, sway: 0.25 * Math.sin(v * Math.PI), glow: 0.12 }));
  const lines = [];
  for (let i = 0; i < 9; i += 1) {
    const [a, b] = posts.map((post, k) => post(k ? 0.5 + roll(-0.15, 0.15) : roll(-0.15, 0.15) + 1, 0.62 + i * 0.035 + roll(0, 0.02)));
    const low = Math.max(27, Math.min(a[1], b[1]) - roll(3, 13));
    const z = roll(-5, 5);
    const steps = q < 1 ? 8 : 20;
    const line = Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      const sag = 4 * t * (1 - t);
      return [mix(a[0], b[0], t), mix(mix(a[1], b[1], t), low, sag), mix(a[2], b[2], t) + z * sag];
    });
    lines.push(line);
    thread(line, 0.16);
  }
  const count = Math.round(70 * (q < 1 ? 0.35 : 1));
  for (let i = 0; i < count; i += 1) {
    const l = Math.floor(roll(0, lines.length - 1));
    const [one, two] = [lines[l], lines[l + 1]];
    const k = Math.floor(roll(0.1, 0.9) * (one.length - 1));
    const m = Math.min(one.length - 1, Math.max(0, k + Math.round(roll(-1.4, 1.4))));
    thread([one[k], one[k].map((v, c) => mix(v, two[m][c], 0.5) - (c === 1 ? 0.3 : 0)), two[m]], 0.07);
  }
  // Rags of sheet that caught in it.
  for (let i = 0; i < 9; i += 1) {
    const line = lines[i % lines.length];
    const k = Math.floor(roll(0.1, 0.75) * (line.length - 1));
    const n = q < 1 ? 1 : 4;
    const long = roll(1.5, 5);
    s.grid(n, 4, (u, v) => {
      const p = line[Math.min(line.length - 1, k + Math.round(u * n))];
      const drop = long * v * (0.6 + 0.6 * noise(u * 5 + i, 2, 1)) * (0.4 + Math.sin(u * Math.PI));
      return [p[0], Math.max(p[1] - drop, Math.min(p[1], Math.abs(p[0]) < 26 ? 25 : 8)), p[2] + Math.sin(v * 3 + i) * 0.5];
    }, (u, v) => ({ color: silk, field: FIBRE, thin: 1, sway: 0.4 * v, glow: 0.12, shade: 0.9 }), { closed: false, face: 'up' });
  }
  return s.finish(5);
}

/** The second lamp: a tower that keepers built, and what has grown on it since. */
function lamp(q) {
  const s = new Shell();
  const roll = dice(404);
  const stone = [tone(0x2f3029), tone(0x77745f)];
  const H = 78;
  const r = (y) => mix(9.5, 5.2, (y / H) ** 0.8);
  s.grid(even(36 * q), 26, (u, v) => {
    const y = mix(-8, H, v);
    const block = 1 + (Math.sin(y * 2.2) > 0.75 ? 0.025 : 0);
    const a = u * TAU;
    const hurt = smooth(0.62, 0.72, noise(Math.cos(a) * 1.4 + 3, y * 0.05, Math.sin(a) * 1.4)) * 0.5;
    return [Math.cos(a) * (r(Math.max(0, y)) - hurt) * block + y * 0.05, y, Math.sin(a) * (r(Math.max(0, y)) - hurt) * block];
  }, (u, v, p) => {
    const door = noise(u * 9, v * 40, 2);
    return { color: blend(blend(stone[0], stone[1], door), tone(0x3f4d1c), smooth(0.45, 0.6, fbm(p[0] * 0.12, p[1] * 0.06, p[2] * 0.12)) * 0.9), field: HIDE, thin: 0, shade: 0.6 + door * 0.4 };
  });
  const [cx] = [H * 0.05];
  const ring = (y, w, h, color) => s.grid(even(36 * q), 3, (u, v) => {
    const a = u * TAU;
    const e = v < 0.4 || v > 0.6 ? w : w;
    return [cx + Math.cos(a) * (v < 0.1 || v > 0.9 ? w * 0.6 : e), y + h * smooth(0.2, 0.8, v), Math.sin(a) * (v < 0.1 || v > 0.9 ? w * 0.6 : e)];
  }, () => ({ color, field: HIDE, thin: 0, shade: 0.9 }));
  ring(H, 8.4, 1.6, stone[1]);
  // The lantern: ribs, and the great lens behind them, clouded over.
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * TAU;
    s.tube([[cx + Math.cos(a) * 5, H + 1, Math.sin(a) * 5], [cx + Math.cos(a) * 5.4, H + 8, Math.sin(a) * 5.4], [cx + Math.cos(a) * 1.5, H + 15 - (i % 4 === 1 ? 4 : 0), Math.sin(a) * 1.5]], 5, () => 0.35, () => ({ color: stone[0], field: HIDE, thin: 0 }));
  }
  s.grid(even(28 * q), 9, (u, v) => {
    const w = 3.7 * Math.sin(mix(0.12, 0.92, v) * Math.PI) ** 0.6 * (1 + (Math.round(v * 9) % 2) * 0.12);
    return [cx + Math.cos(u * TAU) * w, H + 1.5 + v * 10, Math.sin(u * TAU) * w];
  }, (u, v) => ({ color: tone(0xa9b39a), field: FLESH, thin: 1, glow: 1 - smooth(0.2, 0.6, Math.abs(v - 0.5)) * 0.4, shade: 1 }));
  // What claimed it.
  for (let i = 0; i < 16; i += 1) {
    const y = 6 + i * 4.4 + roll(-1, 1);
    const a = i * 1.9 + roll(-0.3, 0.3);
    shelf(s, [Math.cos(a) * r(y) + y * 0.05, y, Math.sin(a) * r(y)], a, roll(3.5, 9), { hue: i % 3 ? 'blood' : 'bone', seed: 50 + i, wide: even(44 * q), rows: Math.round(2 + 4 * q) });
  }
  for (let i = 0; i < 6; i += 1) {
    const a = i * 1.05;
    root(s, Array.from({ length: 9 }, (_, k) => {
      const t = k / 8;
      const y = mix(-6, H * roll(0.75, 1), t);
      const b = a + t * roll(1.5, 3.5);
      return [Math.cos(b) * (r(Math.max(0, y)) + 0.4 + (1 - t) ** 3 * 9) + y * 0.05, y, Math.sin(b) * (r(Math.max(0, y)) + 0.4 + (1 - t) ** 3 * 9)];
    }), 1.6, 0.4, { seed: i + 30, wide: even(5 + 4 * q), steps: Math.round(14 + 14 * q) });
  }
  for (let i = 0; i < 40 * q; i += 1) {
    const a = roll(0, TAU);
    strand(s, [cx + Math.cos(a) * 8.3, H + 0.4, Math.sin(a) * 8.3], roll(6, 26), roll(0.2, 0.5), { color: tone(0x4d5226), seed: i, steps: 6 });
  }
  return s.finish(5);
}

/** What a sleeper hangs from: old vines out of the dark above, and the dead leaves at their end. Its end is at 0. */
function perch(q) {
  const s = new Shell();
  const roll = dice(505);
  for (let i = 0; i < 3; i += 1) {
    const long = 46;
    root(s, Array.from({ length: 8 }, (_, k) => {
      const t = k / 7;
      return [Math.cos(i * 2.1 + t * 7) * (0.12 + 0.5 * (1 - t)), long * (1 - t), Math.sin(i * 2.1 + t * 7) * (0.12 + 0.5 * (1 - t))];
    }), 0.13, 0.08, { seed: i, wide: 4, steps: Math.round(24 * q), sway: 0.15 });
  }
  for (let i = 0; i < 7; i += 1) {
    const a = i * 0.9;
    const y = i < 4 ? 0.2 + i * 0.25 : 3 + i * 1.6;
    const long = roll(0.7, 1.5);
    const path = [[0, y, 0], [Math.cos(a) * long * 0.6, y + 0.1, Math.sin(a) * long * 0.6], [Math.cos(a) * long, y - long * 0.7, Math.sin(a) * long]];
    s.strip(path, [-Math.sin(a), 0, Math.cos(a)], (t) => 0.34 * Math.sin((0.12 + t * 0.86) * Math.PI), () => ({ color: tone(0x4b3d22), field: FIBRE, thin: 0.9, sway: 0.1, glow: 0.1, shade: 0.8 }));
  }
  return s.finish(0.8);
}

/* Small things on the ground. */
const small = (build, reach = 1.2) => (q) => {
  const s = new Shell();
  build(s, q);
  return s.finish(reach);
};
/** Slime that runs off the rim of a cap in threads. @param {(u: number, share: number) => number[]} place what `cap` returned */
function drip(s, at, r, place, { seed, count, long, q }) {
  const roll = dice(seed + 5);
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = place(roll(0, 1), roll(0.85, 0.99));
    const from = [at[0] + x, at[1] + y, at[2] + z];
    const l = Math.min(long * roll(0.4, 1.3), from[1] - 0.05);
    if (l < 0.1) continue;
    const w = r * roll(0.018, 0.04);
    // Thin, with a drop at its end.
    s.tube([0, 0.35, 0.75, 0.93, 1].map((t) => [from[0], from[1] - l * t, from[2]]), q < 1 ? 3 : 5, (_, v) => w * [1.5, 0.6, 0.45, 1.6, 0.2][Math.round(v * 4)], (_, v) => ({
      color: tone(0x3a3a1c), field: SLIME, thin: 0.9, glow: 0.12 * v, sway: 0.25 * v, shade: 0.8,
    }));
  }
}
/**
 * Small caps, none of them sound: most lean, some have slumped down one side, are
 * torn to the middle or have lost their cap, and all of them run at the rim.
 */
const tuft = (hue, seed, count, height, r, shape = SAG) => small((s, q) => {
  const roll = dice(seed);
  const [side, down] = [roll(0, TAU), roll(0.25, 0.45)]; // the way they have all given in
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.4 + seed + roll(-0.7, 0.7);
    const far = Math.sqrt((i + roll(0, 0.8)) / count);
    const h = height * roll(0.35, 1.15) * (1 - far * 0.45);
    const [x, z] = [Math.cos(a) * far * height * 0.7, Math.sin(a) * far * height * 0.7];
    const lean = [x * 0.5 + Math.cos(side) * h * down * roll(0.4, 1.6), z * 0.5 + Math.sin(side) * h * down * roll(0.4, 1.6)];
    const path = stalk(h, { x, z, lean, foot: -0.6, seed: seed + i, steps: q < 1 ? 3 : 7, bow: 0.16 });
    stem(s, path, r * roll(0.13, 0.22), r * 0.09, { hue, seed: i, wide: q < 1 ? 4 : 7, sway: 0.25 });
    const fate = i % 4; // 0 leans, 1 has slumped, 2 is torn, 3 is a bare stump or a flat one
    if (fate === 3 && i % 8 === 3) continue;
    const big = r * roll(0.55, 1.25);
    const slump = fate === 1 ? 0.85 : fate === 3 ? 0.15 : 0.4;
    const tilt = [-Math.cos(side) * slump * roll(0.7, 1.2), -Math.sin(side) * slump * roll(0.7, 1.2)];
    const sunk = fate === 1 ? (v) => 0.12 - 0.75 * v ** 1.6 : fate === 3 ? (v) => 0.02 - 0.12 * v * v : shape;
    const top = path[path.length - 1];
    const { place } = cap(s, top, big, sunk, {
      hue, seed: seed + i, wide: q < 1 ? 12 : 36, rows: q < 1 ? 2 : 6, tilt, oval: roll(0.65, 1), neck: 0.12, glow: 0.7, dirt: 0.5, folds: 0.09, crust: 1.8, rot: roll(0.55, 1),
      rim: { wave: 0.42, tears: fate === 2 ? 7 : 4, tear: fate === 2 ? 0.85 : 0.5 },
    });
    drip(s, top, big, place, { seed: seed + i, count: q < 1 ? 0 : 4, long: h * 0.45, q });
  }
});
const fern = (seed, count, long) => small((s, q) => {
  const roll = dice(seed);
  const [dark, light] = [tone(0x1c2410), tone(0x5f6d2c)];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + roll(-0.3, 0.3);
    const l = long * roll(0.7, 1.1);
    const out = [Math.cos(a), Math.sin(a)];
    const steps = q < 1 ? 5 : 11;
    const spine = (t) => [out[0] * l * t * 0.8, -0.2 + l * (1.05 * t - 0.85 * t * t), out[1] * l * t * 0.8];
    // Leaflets, drawn as teeth of one blade.
    s.grid(2, steps * 2, (u, v, c) => {
      const p = spine(v);
      const tooth = Math.round(v * steps * 2) % 2 ? 0.18 : 1;
      const w = l * 0.17 * Math.sin((v * 0.92 + 0.08) * Math.PI) ** 0.7 * tooth * (c - 1);
      return [p[0] - out[1] * w, p[1] - Math.abs(w) * 0.35, p[2] + out[0] * w];
    }, (u, v) => ({ color: blend(dark, light, 0.25 + v * 0.75), field: FIBRE, thin: 0.9, sway: 0.5 * v, glow: 0, shade: 0.4 + 0.6 * v }), { closed: false, face: 'up' });
  }
});
const bristle = (seed, count, height) => small((s, q) => {
  const roll = dice(seed);
  for (let i = 0; i < count * (q < 1 ? 0.5 : 1); i += 1) {
    const a = roll(0, TAU);
    const far = Math.sqrt(roll(0, 1)) * height * 0.9;
    const h = height * roll(0.5, 1.1);
    const [x, z] = [Math.cos(a) * far, Math.sin(a) * far];
    const tip = [x * 1.5 + roll(-0.2, 0.2), h, z * 1.5 + roll(-0.2, 0.2)];
    s.tube([[x, -0.3, z], [x * 1.15, h * 0.6, z * 1.15], tip], 3, (_, v) => 0.05 * height * (v > 0.85 ? 0.9 : 0.6 - v * 0.3), (u, v) => ({ color: blend(tone(0x2a2c18), tone(0x9a9460), v), field: FIBRE, thin: 0.8, glow: smooth(0.7, 1, v), sway: 0.3 * v, shade: 0.4 + v * 0.6 }));
  }
});
const log = (seed, long, r) => small((s, q) => {
  const roll = dice(seed);
  root(s, [[-long, r * 0.2, 0], [-long * 0.4, r * 0.7, 0.4], [long * 0.3, r * 0.6, -0.3], [long, r * 1.1, 0.2]], r, r * 0.75, { seed, wide: even(8 + 8 * q), steps: q < 1 ? 6 : 18, bark: 0.4 });
  for (let i = 0; i < 7; i += 1) {
    const a = i % 2 ? 1.2 : -1.2;
    shelf(s, [roll(-0.85, 0.85) * long, r * roll(0.7, 1.2), Math.sin(a) * r * 0.8], a, r * roll(0.6, 1.2), { hue: 'bone', seed: seed + i, wide: q < 1 ? 10 : 24, rows: q < 1 ? 2 : 4 });
  }
}, 1.6);

/** Half size of the box that a trunk of the rules fills, for which these are built. */
export const TRUNK = { half: 3, height: 28 };
/** Turned to stone, with resin in its cracks: these stop a ship. */
const stone = (seed) => (q) => {
  const s = new Shell();
  const roll = dice(seed);
  const body = snag(s, TRUNK.height, TRUNK.half * 1.0, { hue: 'wood', seed, wide: even(44 * (q < 1 ? 0.5 : 1)), rows: q < 1 ? 11 : 30, split: 0.1, amber: 1, square: 0.45, feet: 4, foot: -5 });
  for (let i = 0; i < 5; i += 1) {
    const a = i * 2.5 + seed;
    const p = body(a / TAU - Math.floor(a / TAU), roll(0.35, 0.92));
    shelf(s, [p[0] * 0.92, p[1], p[2] * 0.92], a, roll(0.7, 1.3), { hue: 'bone', seed: seed + i, wide: q < 1 ? 12 : 30, rows: q < 1 ? 2 : 4 });
  }
  return s.finish(2.4);
};

/** name: [builder, how much is left for far away] */
export const GROWTH = {
  parasolA: [giant({ height: 46, radius: 17, hue: 'blood', seed: 3, lean: [6, 2] }), 0.34],
  parasolB: [giant({ height: 34, radius: 20, hue: 'umber', seed: 8, lean: [-4, 3], shape: DISH, tilt: [-0.1, 0.12], stemR: [2.7, 1.7], skirts: 2, more: [{ x: 6, z: 4, h: 17, r: 8 }] }), 0.34],
  parasolC: [giant({ height: 58, radius: 23, hue: 'slate', seed: 14, lean: [4, -5], shape: FLAT, rim: { wave: 0.2, tears: 9, tear: 0.42 }, stemR: [2.2, 1.2], skirts: 2, tilt: [0.18, -0.08], rags: 22 }), 0.34],
  parasolD: [giant({ height: 27, radius: 13, hue: 'gold', seed: 21, lean: [5, 1], shape: DISH, rim: { wave: 0.22, tears: 7, tear: 0.45 }, more: [{ x: -5, z: 3, h: 15, r: 7 }, { x: 3, z: -6, h: 11, r: 5.5 }] }), 0.34],
  bare: [giant({ height: 72, radius: 21, hue: 'bone', seed: 33, lean: [-7, 4], shape: DISH, rim: { wave: 0.24, tears: 8, tear: 0.5 }, stemR: [2.4, 1.1], skirts: 3, tilt: [-0.12, 0.06], rags: 26, glow: 0.7 }), 0.34],
  horns: [horn({ height: 26, radius: 13, hue: 'gold', seed: 5, count: 3, spread: 9 }), 0.4],
  hornTall: [horn({ height: 40, radius: 16, hue: 'umber', seed: 12, count: 2, spread: 11, foot: 0.12 }), 0.4],
  inky: [inkling({ height: 30, radius: 11, seed: 6, more: [{ x: 7, z: 3, h: 19, r: 7 }, { x: -6, z: 5, h: 14, r: 5.5 }] }), 0.4],
  shelvedA: [shelved({ height: 44, r: 4.2, seed: 9, hue: 'blood' }), 0.42],
  shelvedB: [shelved({ height: 30, r: 5.4, seed: 17, hue: 'bone', size: [3.5, 9], shelves: 9, split: 0.4 }), 0.42],
  trunkA: [shelved({ height: 92, r: 9, seed: 27, hue: 'slate', shelves: 13, size: [5, 11], lean: [5, 2], split: 0.12 }), 0.42],
  trunkB: [shelved({ height: 78, r: 11, seed: 31, hue: 'umber', shelves: 9, size: [6, 13], lean: [-4, 3], split: 0.2 }), 0.42],
  crowdA: [crowd({ height: 17, radius: 6.5, count: 11, seed: 4, hue: 'umber', spread: 12 }), 0.4],
  crowdB: [crowd({ height: 24, radius: 9, count: 8, seed: 11, hue: 'bone', spread: 15, shape: DISH }), 0.4],
  cage: [cage({ radius: 8, seed: 2, count: 3, spread: 12 }), 0.5],
  falls: [falls({ height: 24, seed: 7 }), 0.45],
  cocoons: [cocoons({ count: 7, height: 22, seed: 13, spread: 13 }), 0.45],
  gate: [gate({ half: 46, crown: 47, thick: 4.6, seed: 15, free: 24, hang: 60 }), 0.4],
  veil: [gate({ half: 40, crown: 41, thick: 3.2, seed: 23, strands: 4, free: 25, hang: 110, reach: [10, 34], caps: 5 }), 0.4],
  arch: [gate({ half: 15, crown: 21, thick: 2.2, seed: 41, strands: 4, hang: 22, reach: [3, 10], caps: 7 }), 0.4],
  loom: [loom, 0.4],
  elder: [elder({ off: 64, height: 60, radius: 66, seed: 19, hue: 'blood', gills: 170 }), 0.72],
  tuftLow: [tuft('umber', 61, 9, 1.7, 0.75), 0.4],
  tuftPale: [tuft('bone', 67, 6, 2.2, 0.95, DISH), 0.4],
  bloodLow: [tuft('blood', 71, 4, 2.8, 1.7, FLAT), 0.4],
  fernLow: [fern(73, 9, 2.6), 0.5],
  bristleLow: [bristle(79, 26, 1.3), 0.5],
  logLow: [log(83, 5, 1.0), 0.4],
};
export const TRUNKS = { trunkStoneA: [stone(101), 0.5], trunkStoneB: [stone(113), 0.5] };
export const LAMP = lamp;
export const PERCH = perch;
