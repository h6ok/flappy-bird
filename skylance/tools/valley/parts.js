/**
 * What the growths of Spore Valley are put together from: fibrous stems with torn
 * skirts, ragged caps with real gills, shelves, spines and hanging strands.
 * The last value of a look, `field`, tells the shader what it is made of.
 */
import { across, curve, unit } from '../shell.js';
import { blend, dice, fbm, hash, mix, noise, smooth, tone } from '../sculpt.js';

export const TAU = Math.PI * 2;
export const FIBRE = 0;
export const HIDE = 0.5;
/** Hide that has begun to run: it shines. */
export const SLIME = 0.65;
export const FLESH = 1;

/** Dusk colours: earth, old blood, bone, slate, tarnished gold. Nothing sweet. */
export const HUES = {
  umber: { cap: [0x3a2115, 0x7a4e2a], gill: 0x8b7a52, stem: [0x3b3122, 0xa39470] },
  blood: { cap: [0x2c120e, 0x5f3022], gill: 0x9a7f5a, stem: [0x40291f, 0xb09a78] },
  bone: { cap: [0x6f6448, 0xc2b58c], gill: 0x9c9470, stem: [0x575038, 0xb9b08c] },
  slate: { cap: [0x1f2a26, 0x586657], gill: 0x7f8a68, stem: [0x2c322a, 0x8b9078] },
  gold: { cap: [0x4a3410, 0xa07c2c], gill: 0xa89a58, stem: [0x443a1e, 0xa99c64] },
  ink: { cap: [0x0e1110, 0x4a4a3c], gill: 0x23261e, stem: [0x34362c, 0x9b9a82] },
  wood: { cap: [0x241a12, 0x5e4a34], gill: 0x4a3c2a, stem: [0x1d1610, 0x64523c] },
};
const mossy = tone(0x3f4d1c);
const ROTTEN = tone(0x17140b);

/** A stem from the ground up: thick at the foot, bent by its own weight. */
export function stalk(height, { lean = [0, 0], bow = 0.05, seed = 1, x = 0, z = 0, foot = -6, steps = 12 }) {
  const roll = dice(seed);
  const wind = () => roll(-1, 1) * height * bow;
  return curve([
    [x, foot, z], [x + lean[0] * 0.05 + wind() * 0.3, height * 0.16, z + lean[1] * 0.05 + wind() * 0.3],
    [x + lean[0] * 0.3 + wind(), height * 0.45, z + lean[1] * 0.3 + wind()],
    [x + lean[0] * 0.7 + wind() * 0.7, height * 0.76, z + lean[1] * 0.7 + wind() * 0.7], [x + lean[0], height, z + lean[1]],
  ], steps);
}

/** Fluted, frayed, and overgrown near the ground. */
export function stem(shell, path, from, to, { hue, seed = 0, wide = 16, flutes = 7, swell = 1.7, sway = 0, glow = 0.12 }) {
  const [dark, light] = HUES[hue].stem.map(tone);
  const height = path[path.length - 1][1];
  shell.tube(path, wide, (u, v) => {
    const r = mix(from, to, v ** 0.7) * (1 + (swell - 1) * (1 - smooth(-0.05, 0.3, v)));
    const ridge = Math.sin(u * TAU * flutes + noise(v * 3 + seed, u * 2, seed) * 5) * 0.5 + 0.5;
    return r * (0.88 + 0.2 * ridge * (1 - v * 0.4) + (noise(u * 5 + seed, v * 9, 3) - 0.5) * 0.16);
  }, (u, v, p) => {
    const streak = noise(u * 26 + seed, v * 5, 9);
    const low = 1 - smooth(0, Math.min(14, height * 0.35), p[1]);
    let color = blend(dark, light, smooth(0.05, 0.75, v * 0.55 + streak * 0.6));
    color = blend(color, mossy, low * smooth(0.35, 0.6, fbm(p[0] * 0.3, p[1] * 0.2, p[2] * 0.3) + low * 0.15) * 0.85);
    return { color, field: FIBRE, thin: 0.25, sway: sway * v, glow: glow * smooth(0.55, 0.75, streak) * v, shade: 0.75 + streak * 0.25 };
  });
}

/** Outline of a rim, 1 on average: lobes, a crumpled edge, and tears that run inwards. */
export function raggedRim({ seed, lobes = 4, wave = 0.1, tears = 4, tear = 0.25 }) {
  const roll = dice(seed + 77);
  const cuts = Array.from({ length: tears }, () => [roll(0, 1), roll(0.012, 0.035), roll(0.4, 1) * tear]);
  return (u) => {
    let r = 1 + (noise(Math.cos(u * TAU) * lobes * 0.5 + seed, Math.sin(u * TAU) * lobes * 0.5, 4) - 0.5) * wave * 2.4;
    r += (noise(Math.cos(u * TAU) * 7 + seed, Math.sin(u * TAU) * 7, 8) - 0.5) * wave * 0.7;
    for (const [at, half, deep] of cuts) {
      const off = Math.abs(((u - at + 1.5) % 1) - 0.5) / half;
      if (off < 1) r -= deep * (1 - off) ** 0.7;
    }
    return r;
  };
}

/**
 * A cap with hide above and gills below.
 * @param {number[]} at where the stem meets it
 * `rot` 0..1 blackens it from the rim inwards and makes it slimy; `blades` is how many thin gills it has, long and
 * short by turns, for a cap that is seen from right below (otherwise every other column is one).
 * @param {(share: number) => number} rise height of the hide above that point, as a share of the radius, from the middle to the rim
 */
export function cap(shell, at, radius, rise, {
  hue, seed = 0, wide = 128, rows = 10, tilt = [0, 0], rim = {}, neck = 0.14, thick = 0.07, gill = 0.12, glow = 0.8, folds = 0.03, sway = 0,
  oval = 1, dirt = 0.5, gills = true, crust = 1, rot = 0, blades = 0,
}) {
  const { cap: skin, gill: under } = HUES[hue];
  const [dark, light] = skin.map(tone);
  const pale = tone(under);
  const edge = raggedRim({ seed, ...rim });
  const up = (x, z) => x * tilt[0] + z * tilt[1];
  const place = (u, share) => {
    const a = u * TAU;
    const r = radius * share * mix(1, edge(u), smooth(0.25, 1, share));
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r * oval];
    const buckle = (noise(x / radius * 2.2 + seed, z / radius * 2.2, seed) - 0.5) * 0.16 * radius * share;
    const droop = (noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7, seed + 5) - 0.6) * 0.3 * radius * share ** 4;
    return [x, rise(share) * radius + buckle + droop + up(x, z), z];
  };
  // The hide: folded towards the rim, cracked, dusted with what falls from above.
  shell.grid(wide, rows, (u, v) => {
    const share = v ** 0.85;
    const [x, y, z] = place(u, share);
    const fold = Math.sin(u * TAU * 23 + noise(u * 12, v * 2, seed) * 6) * folds * radius * smooth(0.5, 1, share) * 0.5;
    const wart = crust * smooth(0.62, 0.8, noise(x * 5 / radius + seed, z * 5 / radius, 2)) * 0.035 * radius * (1 - share * 0.6);
    return [at[0] + x, at[1] + y + fold + wart, at[2] + z];
  }, (u, v, p) => {
    const share = v ** 0.85;
    const mottle = fbm(p[0] * 0.32 + seed, p[2] * 0.32, p[1] * 0.2);
    const ring = noise(share * 9 + seed, u * 3, 1);
    let color = blend(dark, light, smooth(0.25, 0.8, mottle * 0.75 + ring * 0.4 - 0.05 + smooth(0.75, 1, share) * 0.3));
    color = blend(color, mossy, dirt * smooth(0.55, 0.72, fbm(p[0] * 0.15, 5 + seed, p[2] * 0.15)) * (1 - share * 0.5));
    const foul = rot * smooth(0.45, 0.62, share * 0.42 + noise(u * 6 + seed, share * 4, 12) * 0.5 + rot * 0.12);
    color = blend(color, ROTTEN, foul * 0.85);
    return { color, field: foul > 0.35 ? SLIME : HIDE, thin: (0.2 + smooth(0.6, 1, share) * 0.6) * (1 - foul * 0.6), sway: sway * share * share, glow: smooth(0.92, 1, share) * 0.3 * glow, shade: 0.7 + mottle * 0.4 };
  });
  if (blades) {
    lamellae(shell, at, radius, place, { pale, seed, blades, rows, neck, thick, gill, glow });
    return { place, edge };
  }
  // Below it: every other column hangs down, and that makes the gills.
  shell.grid(wide, Math.max(4, Math.round(rows * 0.75)), (u, v, column) => {
    const share = mix(1, neck, v);
    const [x, y, z] = place(u, share);
    const body = thick * radius * smooth(1.02, 0.6, share) ** 0.7;
    const hang = gill * radius * Math.sin(Math.min(1, v * 1.25 + 0.03) * Math.PI * 0.62) * (gills ? (column % 2 ? 1 : 0.12) : 0.5);
    return [at[0] + x, at[1] + y - body - hang, at[2] + z];
  }, (u, v, p, column) => {
    const lower = gills ? column % 2 : 0.6;
    const patch = noise(u * 9 + seed, v * 3, 6);
    return {
      color: blend(pale.map((c) => c * 0.35), pale, lower * 0.8 + patch * 0.3), field: FLESH, thin: 0.65, sway: sway * (1 - v) ** 2,
      glow: glow * mix(1, 0.3, lower) * (0.45 + patch * 0.8) * mix(0.7, 1, v), shade: mix(0.4, 1, lower),
    };
  }, { face: 'down' });
  return { place, edge };
}

/** Thin gills on a ceiling: long ones that reach the stem, short ones between them, bent, nibbled, some of them torn out. */
function lamellae(shell, at, radius, place, { pale, seed, blades, rows, neck, thick, gill, glow }) {
  /** How deep a gill hangs: 1 long, less towards its inner end. */
  const deep = (i, share) => {
    const inner = i % 4 === 0 ? neck : i % 2 ? 0.66 : 0.4;
    const torn = noise(i * 0.21 + seed, share * 5, 31) > 0.7 ? 0.35 : 1;
    const nibbled = 0.72 + 0.4 * noise(i * 1.7 + seed, share * 16, 7) + 0.16 * (hash(i, seed) - 0.5);
    return smooth(inner - 0.02, inner + 0.16, share) * smooth(1.0, 0.86, share) * mix(1, 0.62, share) * torn * nibbled;
  };
  shell.grid(blades * 3, rows, (u, v, column) => {
    const share = mix(1, neck, v);
    const i = Math.floor(column / 3);
    const at3 = column % 3; // two columns for the ceiling between, one for the edge of the blade
    const wander = (noise(i * 0.13 + seed, share * 4, 3) - 0.5) * 2.2 + (noise(i * 0.9 + seed, share * 9, 5) - 0.5) * 0.7;
    const [x, y, z] = place((i + [0.24, 0.76, 1][at3] + wander) / blades, share);
    const body = thick * radius * smooth(1.02, 0.6, share) ** 0.7;
    const hang = at3 === 2 ? 0.02 + deep(i, share) : 0.02;
    return [at[0] + x, at[1] + y - body - hang * gill * radius, at[2] + z];
  }, (u, v, p, column) => {
    const share = mix(1, neck, v);
    const lower = column % 3 === 2 ? 1 : 0;
    const patch = noise(u * 9 + seed, v * 3, 6);
    const stain = smooth(0.52, 0.7, noise(u * 21 + seed, v * 5, 14));
    const color = blend(pale.map((c) => c * 0.3), pale, lower * 0.75 + patch * 0.35);
    return {
      color: blend(color, ROTTEN, stain * 0.6), field: FLESH, thin: 0.65,
      glow: glow * mix(1, 0.12, lower) * (0.35 + patch * 0.95) * mix(0.55, 1, smooth(0.95, 0.4, share)) * (1 - stain * 0.75), shade: mix(0.3, 1, lower),
    };
  }, { face: 'down' });
}

/** What is left of the veil: a torn sleeve that hangs from the stem. */
export function skirt(shell, at, r, long, flare, { hue, seed = 0, wide = 48, sway = 0.2 }) {
  const [dark, light] = HUES[hue].stem.map(tone);
  shell.grid(wide, 5, (u, v, column) => {
    const a = u * TAU;
    const torn = long * (0.5 + hash(column, seed) * 0.35 + noise(u * 7 + seed, 1, 1) * 0.6);
    const wide_ = r * (1 + (flare - 1) * v ** 0.8) * (1 + Math.sin(u * TAU * 9 + seed) * 0.08 * v);
    return [at[0] + Math.cos(a) * wide_, at[1] - torn * v * v - v * long * 0.12, at[2] + Math.sin(a) * wide_];
  }, (u, v, p) => ({
    color: blend(light, dark, smooth(0.5, 1, v) * 0.7 + noise(p[0], p[1], p[2]) * 0.4), field: FIBRE, thin: 0.9, sway: sway * v * v, glow: 0.1 * v, shade: mix(0.8, 1, v),
  }));
}

/** A strand that hangs: a flat, tapering ribbon, turned as it goes down. */
export function strand(shell, from, long, width, { color, seed = 0, steps = 6, sway = 0.7, glow = 0, tip = 0, thin = 0.7 }) {
  const roll = dice(seed + 3);
  const a = roll(0, TAU);
  const [dx, dz] = [roll(-0.06, 0.06) * long, roll(-0.06, 0.06) * long];
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return [from[0] + dx * t * t + Math.sin(t * 5 + seed) * width, from[1] - long * t, from[2] + dz * t * t + Math.cos(t * 4 + seed) * width];
  });
  shell.strip(path, [Math.cos(a), 0, Math.sin(a)], (t) => width * (1 - t * 0.75) * (0.8 + 0.4 * noise(t * 9, seed, 1)), (u, v) => ({
    color, field: FIBRE, thin, sway: sway * v, glow: glow + tip * smooth(0.75, 1, v), shade: 0.6 + 0.4 * v,
  }));
}

/** A rope-like root or vine along a few points. */
export function root(shell, points, from, to, { hue = 'wood', seed = 0, wide = 8, steps = 20, glow = 0, sway = 0, bark = 0.3 }) {
  const [dark, light] = HUES[hue].stem.map(tone);
  shell.tube(curve(points, steps), wide, (u, v) => mix(from, to, v) * (1 - bark / 2 + bark * noise(u * 4 + seed, v * steps * 0.7, seed) + bark * 0.4 * Math.sin(u * TAU * 3 + v * 9 + seed)), (u, v, p) => {
    const streak = noise(u * 15 + seed, v * 6, 2);
    const color = blend(blend(dark, light, streak * 1.1 - 0.1), mossy, smooth(0.5, 0.66, fbm(p[0] * 0.2, p[1] * 0.2, p[2] * 0.2)) * 0.8);
    return { color, field: FIBRE, thin: 0.1, glow: glow * smooth(0.6, 0.8, streak), sway: sway * Math.sin(v * Math.PI), shade: 0.6 + streak * 0.4 };
  });
}

/** A trunk that broke long ago: bark in plates, a splintered top, hollow inside. */
export function snag(shell, height, r, { hue = 'wood', seed = 0, wide = 28, rows = 14, x = 0, z = 0, lean = [0, 0], split = 0.2, amber = 0, feet = 5, foot = -6, square = 0 }) {
  const [dark, light] = HUES[hue].stem.map(tone);
  const top = (u) => height * (1 - split * (0.2 + 0.8 * noise(Math.cos(u * TAU) * 1.6 + seed, Math.sin(u * TAU) * 1.6, seed) + 0.35 * (hash(Math.round(u * wide), seed) - 0.5)));
  /** Where resin has filled a crack: 1 in its middle. */
  const seam = (u, y) => (amber ? 1 - smooth(0.05, 0.15, Math.abs(noise(Math.cos(u * TAU) * 1.5 + seed, y * 0.13, Math.sin(u * TAU) * 1.5 + 5) - 0.5)) : 0);
  const body = (u, v, inner) => {
    const a = u * TAU;
    const y = foot + (top(u) - foot) * v;
    const t = Math.max(0, y) / height;
    const flare = 1 + 0.55 * Math.exp(-Math.max(0, y) / (r * 1.1)) * (0.55 + 0.9 * Math.max(0, Math.sin(a * feet + seed)) ** 1.5);
    const plate = noise(u * 11 + seed, t * height * 0.09, seed + 2);
    const box = 1 + square * (1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) - 1);
    const long = r * box * mix(1, 0.8, t) * flare * (0.86 + 0.2 * plate + 0.05 * Math.sin(a * 13 + noise(t * 6, u * 4, seed) * 5)) * (inner ? 0.72 : 1 - 0.07 * seam(u, y));
    return [x + lean[0] * t * t + Math.cos(a) * long, y, z + lean[1] * t * t + Math.sin(a) * long];
  };
  shell.grid(wide, rows, (u, v) => body(u, v), (u, v, p) => {
    const plate = noise(u * 11 + seed, (p[1] / height) * height * 0.09, seed + 2);
    const crack = 1 - smooth(0.3, 0.46, plate);
    const color = blend(blend(dark, light, plate * 0.9 + noise(p[0], p[1] * 0.3, p[2]) * 0.3 - 0.15), mossy, smooth(0.52, 0.68, fbm(p[0] * 0.16 + seed, p[1] * 0.1, p[2] * 0.16)) * (amber ? 0.35 : 0.8));
    return { color, field: FIBRE, thin: 0.05, amber: amber * seam(u, p[1]), glow: amber ? 0 : 0.35 * crack * smooth(0.5, 0.7, noise(p[0] * 0.3, p[1] * 0.12, seed)), shade: 1 - (amber ? seam(u, p[1]) : crack) * 0.5 };
  });
  shell.grid(wide, 3, (u, v) => body(u, 1 - v * 0.35, true), (u, v) => ({ color: dark, field: FIBRE, thin: 0, shade: 0.6 - v * 0.45, amber: amber * 0.5 * (1 - v) }));
  // The torn edge between bark and hollow.
  shell.grid(wide, 1, (u, v) => body(u, 1, v > 0.5), () => ({ color: light, field: FIBRE, thin: 0.2, shade: 1, amber: amber * 0.4 }), { face: 'up' });
  return body;
}

/** A shelf that grows out of something upright. @param {number} a direction it faces */
export function shelf(shell, at, a, r, { hue, seed = 0, wide = 26, glow = 0.7, tilt = 0.12, rows = 4 }) {
  const flat = (s) => 0.16 - 0.2 * s * s;
  cap(shell, at, r, flat, {
    hue, seed, wide, rows, tilt: [-Math.cos(a) * tilt, -Math.sin(a) * tilt], rim: { lobes: 3, wave: 0.12, tears: 1, tear: 0.12 }, thick: 0.16, gill: 0.04, glow, folds: 0.02, neck: 0.3, gills: false, crust: 0.5,
  });
}

export { across, unit };
