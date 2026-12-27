/** Ships that ended on the reef: hulls broken open, grown over, their lamps still faintly lit. */
import { Sculpture, blend, dice, fbm, mix, noise, smooth, tone } from '../sculpt.js';
import { HUES } from './corals.js';

const RUST = [tone(0x3a2530), tone(0x74402f), tone(0xa8613a)];
const PAINT = { red: tone(0x7d2f30), blue: tone(0x2f4d6e), white: tone(0xb7b2a6), green: tone(0x2f5d50) };
const WOOD = [tone(0x2f2430), tone(0x5e4636), tone(0x8d7050)];
const LAMP = tone(0x9dfff0);
const CRUST = 0.02; // zones: 0 plating, 0.3 superstructure, 1 coral

/** A frame of reference for a ship that lies at an angle. */
function lay({ at = [0, 0, 0], pitch = 0, roll = 0, yaw = 0 }) {
  const [cp, sp, cr, sr, cy, sy] = [Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll), Math.cos(yaw), Math.sin(yaw)];
  const out = ([x, y, z]) => {
    [x, y] = [x * cr - y * sr, x * sr + y * cr];
    [y, z] = [y * cp - z * sp, y * sp + z * cp];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    return [x + at[0], y + at[1], z + at[2]];
  };
  const back = (x, y, z) => {
    [x, y, z] = [x - at[0], y - at[1], z - at[2]];
    [x, z] = [x * cy - z * sy, x * sy + z * cy];
    [y, z] = [y * cp + z * sp, -y * sp + z * cp];
    return [x * cr + y * sr, -x * sr + y * cr, z];
  };
  return { out, back };
}

const block = (x, y, z, [cx, cy, cz], [hx, hy, hz]) => {
  const [a, b, c] = [Math.abs(x - cx) - hx, Math.abs(y - cy) - hy, Math.abs(z - cz) - hz];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0);
};

/**
 * Half of a steel ship: keel at y = 0, bow or stern at z = -long, broken open at z = 0.
 * @returns distance to the plating
 */
function hull({ long, beam, depth, sheer, sharp, thick, seed }) {
  const half = (y, z) => {
    const t = Math.min(1, Math.max(0, (z + long) / long));
    const plan = Math.sin((Math.PI / 2) * Math.min(1, t * 1.75)) ** sharp;
    const up = Math.min(1, Math.max(0, y / depth));
    // Full below, flared towards the deck at the bow.
    return (beam / 2) * plan * (0.45 + 0.55 * Math.min(1, up * 3) ** 0.5) * (1 + (1 - t) * up * 0.35);
  };
  const deck = (z) => depth + sheer * Math.max(0, -z / long) ** 2.4;
  return (x, y, z) => {
    // The stem rakes forward.
    const rake = z + Math.max(0, y) * 0.32 * smooth(-long * 0.5, -long, z);
    const side = Math.abs(x) - half(y, rake);
    const body = Math.max(side * 0.9, -y, y - deck(z), -long - rake);
    const inner = Math.max(side * 0.9 + thick, -y + thick, y - deck(z) + thick * (1 + 0), -long - rake + thick * 2);
    // Torn edge.
    const torn = z + (noise(x * 0.35 + seed, y * 0.4, 3) - 0.5) * 11 + (noise(x * 1.3, y * 1.3, seed) - 0.5) * 3;
    return Math.max(body, -inner, torn);
  };
}

function steel(ship, { paint, low = 0.5, line = 0.55 }) {
  return ({ x, y, z, zone, shade, n }) => {
    const [lx, ly, lz] = ship.back(x, y, z);
    const patch = fbm(x * 0.13 + 5, y * 0.13, z * 0.13);
    const streak = noise(lx * 0.4 + lz * 0.9, ly * 0.09, 4);
    let c = blend(RUST[0], RUST[1], patch * 1.2);
    c = blend(c, RUST[2], smooth(0.55, 0.8, streak) * 0.8);
    const kept = smooth(0.45, 0.62, patch + (streak - 0.5) * 0.35);
    if (zone < 0.2) c = blend(c, ly > line * 10 ? PAINT[paint] : PAINT.red, kept * low);
    else if (zone < 0.6) c = blend(c, PAINT.white, kept * 0.75);
    // Plates are laid in rows.
    const row = Math.abs(((ly * 0.55) % 1) - 0.5) * 2;
    c = c.map((v) => v * (1 - smooth(0.82, 1, row) * 0.3));
    const grown = smooth(0.6, 0.95, zone);
    const coral = patch > 0.5 ? HUES.shell : HUES.lilac;
    c = blend(c, blend(coral[1], coral[2], smooth(0.4, 0.8, noise(x, y, z)) * 0.7), grown);
    c = blend(c, tone(0x5d7f3f), smooth(4, 0.5, y) * 0.6 * smooth(-0.3, 0.7, n[1] + 0.3));
    return { color: c.map((v) => v * (0.75 + shade * 0.25)), glow: grown * smooth(0.45, 0.8, noise(x * 1.7, y * 1.7, z * 1.7)) * 0.5 };
  };
}

/** Growth on whatever looks up. */
function overgrow(s, ship, spots, seed) {
  const roll = dice(seed);
  for (const [x, y, z, r] of spots) {
    const p = ship.out([x, y, z]);
    for (let i = 0; i < 4; i += 1) {
      const q = [p[0] + roll(-r, r), p[1] + roll(-0.4, 0.5) * r, p[2] + roll(-r, r)];
      s.blob(q, [r * roll(0.5, 0.9), r * roll(0.3, 0.6), r * roll(0.5, 0.9)], { k: 0.8, z: 1 });
    }
    for (let i = 0; i < 3; i += 1) {
      const lean = [roll(-1, 1), 1.4, roll(-1, 1)].map((v) => v * r * 0.8);
      s.limb(p, p.map((v, c) => v + lean[c]), 0.42, 0.3, { k: 0.5, z: 1, za: 1 });
    }
  }
}

/** Lit portholes along the sides, as small panes. */
function ports(s, ship, d, rows, seed) {
  const roll = dice(seed);
  for (const { y, from, to, every, x: wide, size = 0.42 } of rows) {
    for (let z = from; z < to; z += every) {
      if (roll() < 0.35) continue;
      for (const side of [-1, 1]) {
        // Feel for the plating from outside.
        let x = wide + 4;
        for (let i = 0; i < 24 && d(x, y, z) > 0.03; i += 1) x -= Math.max(0.05, d(x, y, z) * 0.9);
        if (x < 0.8) continue;
        const out = (dy) => ship.out([side * (x + 0.09), y + dy, z]);
        const wing = ship.out([side * (x + 0.09), y, z + size]).map((v, c) => v - out(0)[c]);
        s.ribbon([out(-size), out(0), out(size)], [wing.map((v) => v * 0.6), wing, wing.map((v) => v * 0.6)], { paint: () => LAMP, glow: () => 1, thin: 0 });
      }
    }
  }
}

/** The bow of a liner, reared up on the reef. */
function bow(cell) {
  const ship = lay({ at: [0, -7, 26], pitch: 0.36, roll: 0.17 });
  const s = new Sculpture({ min: [-20, -8, -46], max: [21, 45, 36], cell });
  const d = hull({ long: 62, beam: 21, depth: 16, sheer: 6, sharp: 0.72, thick: cell * 1.6, seed: 2 });
  s.solid(s.min, [21, 45, 36], (x, y, z) => d(...ship.back(x, y, z)), { z: CRUST });
  for (let i = 0; i < 9; i += 1) s.tube([[-9, 15, -4 - i * 5], [-9.6, 7, -4 - i * 5], [-6, 0.8, -4 - i * 5]].map(ship.out), () => 0.42, { za: 0.1 });
  for (let i = 0; i < 9; i += 1) s.tube([[9, 15, -4 - i * 5], [9.6, 7, -4 - i * 5], [6, 0.8, -4 - i * 5]].map(ship.out), () => 0.42, { za: 0.1 });
  // Wheelhouse, cranes, anchor and chain.
  for (const [at, r] of [[[0, 19, -20], [6.4, 3, 6]], [[0, 23.6, -21], [4.8, 1.9, 4]]]) {
    s.solid(s.min, [21, 45, 36], (x, y, z) => block(...ship.back(x, y, z), at, r) - 0.3, { z: 0.35 });
  }
  s.tube([[0, 25, -22], [0, 36, -22]].map(ship.out), (t) => mix(0.6, 0.3, t), { za: 0.3 });
  s.tube([[-4, 31, -22], [4, 31, -22]].map(ship.out), () => 0.28, { za: 0.3 });
  s.tube([[2, 17, -40], [7, 27, -33]].map(ship.out), () => 0.4, { za: 0.3 });
  s.tube([[6.4, 14, -48], [8.5, 9, -47], [8.6, 4, -46]].map(ship.out), () => 0.34, { za: 0.1 });
  s.tube([[7, 3.4, -46], [8.6, 2, -46], [10.4, 3.6, -46]].map(ship.out), () => 0.6, { za: 0.1 });
  for (const [a, b, r] of [[[-14, 6, -12], [2, 8, -13], 2.6], [[3, 5, -28], [16, 6, -27], 1.9], [[4, 12, -9], [16, 13, -8], 1.6]]) s.carve(ship.out(a), ship.out(b), r, r * 0.9, 0.5);
  overgrow(s, ship, [[7, 17, -14, 2.4], [-7, 17, -9, 2.8], [0, 18, -36, 2], [8, 9, -4, 2.2], [-9, 5, -5, 2.6], [3, 26, -21, 1.6], [6, 20, -47, 1.8]], 3);
  for (let i = 0; i < 6; i += 1) s.blob([[-12, -4, 14], [10, -4, 20], [0, -4, 28], [-6, -5, -2], [9, -5, 2], [3, -4, 12]][i], [7, 4.5, 6], { k: 2, z: 0.8 });
  if (cell < 1) s.swell((x, y, z, zone) => (fbm(x * 0.5, y * 0.5, z * 0.5) - 0.5) * (zone > 0.6 ? 1.3 : 0.28));
  ports(s, ship, d, [{ y: 11.4, from: -52, to: -5, every: 3.4, x: 14 }, { y: 8, from: -46, to: -5, every: 3.4, x: 13 }], 5);
  return s.mesh({ paint: steel(ship, { paint: 'blue', low: 0.8 }), floor: -7 });
}

/** The other half, on its side, with its screws in the air. */
function stern(cell) {
  const ship = lay({ at: [3, -5, 24], pitch: -0.1, roll: -0.42 });
  const s = new Sculpture({ min: [-19, -8, -42], max: [27, 38, 32], cell });
  const top = [27, 38, 32];
  const d = hull({ long: 58, beam: 21, depth: 15, sheer: 2.5, sharp: 0.42, thick: cell * 1.6, seed: 9 });
  s.solid(s.min, top, (x, y, z) => d(...ship.back(x, y, z)), { z: CRUST });
  for (const [at, r] of [[[0, 17.6, -24], [7, 2.8, 14]], [[0, 22.4, -22], [5.6, 2.2, 10]]]) s.solid(s.min, top, (x, y, z) => block(...ship.back(x, y, z), at, r) - 0.3, { z: 0.35 });
  for (const z of [-28, -17]) {
    s.limb(ship.out([0, 23, z]), ship.out([0, 34, z + 1.6]), 2.5, 2.3, { za: 0.35 });
    s.carve(ship.out([0, 27, z]), ship.out([0, 37, z + 2]), 1.7, 1.7, 0.2);
  }
  // Two screws and the rudder.
  for (const side of [-1, 1]) {
    const hub = [side * 5, 2.6, -53];
    s.limb(ship.out([side * 4.4, 3.4, -42]), ship.out(hub), 0.9, 1.1, { za: 0.1 });
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + side * 0.4;
      s.blob(ship.out([hub[0] + Math.cos(a) * 2, hub[1] + Math.sin(a) * 2, hub[2]]), [1.7, 1.7, 0.55], { k: 0.5, z: 0.1 });
    }
  }
  s.solid(s.min, top, (x, y, z) => block(...ship.back(x, y, z), [0, 3, -54.5], [0.5, 4.6, 2.2]) - 0.3, { z: 0.1 });
  for (const [a, b, r] of [[[-15, 7, -10], [-4, 8, -11], 3], [[4, 6, -22], [15, 7, -22], 2.4]]) s.carve(ship.out(a), ship.out(b), r, r, 0.5);
  overgrow(s, ship, [[-9, 14, -16, 2.6], [-10, 11, -34, 2.4], [-8, 6, -4, 2.8], [3, 25, -18, 1.8], [-6, 21, -30, 2], [0, 15, -47, 2.2]], 8);
  for (const p of [[8, -4, 10], [-6, -4, 18], [14, -5, -6], [-9, -5, -8], [4, -5, -24]]) s.blob(p, [8, 4, 7], { k: 2, z: 0.8 });
  if (cell < 1) s.swell((x, y, z, zone) => (fbm(x * 0.5, y * 0.5, z * 0.5) - 0.5) * (zone > 0.6 ? 1.3 : 0.28));
  ports(s, ship, d, [{ y: 10.6, from: -48, to: -4, every: 3.4, x: 13 }, { y: 7.4, from: -44, to: -4, every: 3.4, x: 13 }], 7);
  return s.mesh({ paint: steel(ship, { paint: 'green', low: 0.8 }), floor: -7 });
}

/** An old sailing ship: ribs, a keel and what the wind left of the masts. */
function galleon(cell) {
  const ship = lay({ at: [0, -4.4, 0], pitch: 0.06, roll: 0.2 });
  const s = new Sculpture({ min: [-15, -7, -27], max: [16, 34, 25], cell });
  const wide = (z) => 7.6 * Math.sqrt(Math.max(0.05, 1 - (Math.abs(z + 1) / 24) ** 2.6));
  const keel = (z) => (z < -15 ? ((-15 - z) / 8) ** 2 * 6 : 0);
  s.tube(Array.from({ length: 12 }, (_, i) => [0, keel(-24 + i * 4), -24 + i * 4]).map(ship.out), () => 0.75, { za: 0.1 });
  for (let i = 0; i < 14; i += 1) {
    const z = -21 + i * 3.1;
    const w = wide(z);
    for (const side of [-1, 1]) {
      const reach = 0.55 + 0.45 * noise(i * 0.9, side * 3, 2);
      s.tube([0, 0.35, 0.65, 0.85, 1].map((t) => [side * w * Math.sin(t * reach * 1.9) * 1.02, keel(z) + 0.4 + 13.5 * (t * reach) ** 1.5, z]).map(ship.out), (t) => mix(0.55, 0.34, t), { za: 0.1 });
    }
  }
  // Planks that held on.
  for (const [side, up, from, to] of [[-1, 0.42, -18, 12], [-1, 0.55, -20, 3], [-1, 0.68, -14, 8], [1, 0.4, -20, 15], [1, 0.52, -6, 17], [1, 0.8, -19, -2]]) {
    s.tube(Array.from({ length: 8 }, (_, i) => {
      const z = mix(from, to, i / 7);
      return ship.out([side * (wide(z) * Math.sin(up * 1.75) * 1.02 + 0.3), keel(z) + 0.4 + 13 * up ** 1.5, z]);
    }), () => 0.42, { za: 0.2 });
  }
  const masts = [[-9, 30, 0.1], [4, 35, -0.05], [15, 17, 0.3]];
  masts.forEach(([z, h, lean], i) => {
    s.tube([[0, 0.5, z], [lean * h * 0.5, h * 0.5, z + 0.6], [lean * h, h, z + 2]].map(ship.out), (t) => mix(0.62, 0.32, t), { za: 0.3 });
    for (const t of i === 2 ? [0.75] : [0.56, 0.82]) {
      const y = h * t;
      const span = 7.6 * (1.25 - t);
      s.tube([[lean * y - span, y + 0.8, z + 1], [lean * y + span, y - 0.8, z + 1.4]].map(ship.out), () => 0.27, { za: 0.3 });
      // Torn sail: strips of uneven length that still move in the wind.
      for (let k = 0; k < 7; k += 1) {
        const u = (k + 0.5) / 7;
        const drop = 5.4 * (0.3 + 0.9 * noise(k * 1.7 + i * 5, t * 9, 3));
        const x = lean * y - span + 2 * span * u;
        const top = y + 0.8 - 1.6 * u;
        const wing = ship.out([1, 0, 0]).map((v, c) => (v - ship.out([0, 0, 0])[c]) * (span / 7) * 0.98);
        s.ribbon([0, 0.33, 0.66, 1].map((v) => ship.out([x, top - drop * v, z + 1.2 + Math.sin(v * 2.6) * 1.3])), [1, 0.95, 0.8, 0.35].map((v) => wing.map((c) => c * v)), {
          paint: (v, side) => blend(tone(0xc9b79a), tone(0x7c6a70), v * 0.8 + side * 0.08), sway: (v) => 0.06 + v * 0.5, thin: 1,
        });
      }
    }
  });
  s.tube([[0, 7, -23], [0, 12, -33]].map(ship.out), (t) => mix(0.55, 0.25, t), { za: 0.3 });
  overgrow(s, ship, [[-7, 9, -8, 1.8], [7, 6, 6, 2], [0, 2, -4, 2.4], [2, 2, 9, 2.6], [5, 10, -16, 1.5], [0.4, 26, 5, 1.1]], 14);
  for (const p of [[0, -4, 6], [2, -5, -10], [-3, -4, 16]]) s.blob(p, [7, 3, 8], { k: 1.5, z: 0.8 });
  const wood = ({ x, y, z, zone, shade }) => {
    const grain = noise(x * 1.5, y * 0.6, z * 0.4);
    let c = blend(blend(WOOD[0], WOOD[1], grain * 1.4), WOOD[2], smooth(0.5, 0.9, noise(x * 0.3, y * 0.3, z * 0.3)) * 0.7);
    const grown = smooth(0.55, 0.9, zone);
    c = blend(c, blend(HUES.shell[1], HUES.shell[2], noise(x, y, z) * 0.7), grown);
    c = blend(c, tone(0x5d7f3f), smooth(3.5, 0.3, y) * 0.55);
    return { color: c.map((v) => v * (0.75 + shade * 0.25)), glow: grown * 0.45 * smooth(0.4, 0.8, noise(x * 1.6, y * 1.6, z * 1.6)) };
  };
  return s.mesh({ paint: wood, floor: -7 });
}

export const WRECKS = { bow: [bow, 0.75, 2.1], stern: [stern, 0.75, 2.1], galleon: [galleon, 0.42, 2.2] };
