/**
 * Finling: a palm-faced swimmer that flies on four veils. Hundreds of years of
 * hiding from bigger things gave it eyespots on its wings.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, carve, chain, egg, fbm, limb, mirrored, mix } from './field.js';
import { KIND, along, createSculpture } from './sculpt.js';

const TAU = Math.PI * 2;
const mixed = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t, 0, 1)));

const BACK = [0.012, 0.035, 0.24];
const FLANK = [0.12, 0.03, 0.34];
const BELLY = [0.86, 0.4, 0.2];
const ROSE = [0.9, 0.1, 0.16];
const VEIL = [0.5, 0.05, 0.3];
const CREAM = [0.98, 0.8, 0.5];
const INK = [0.012, 0.008, 0.05];

const SPINE = ['spine0', 'spine1', 'spine2', 'spine3', 'spine4', 'spine5', 'spine6', 'spine7'];
const FRONT = 1.1;
const STEP = 0.5;
const spineAt = (z) => (FRONT - z) / STEP;

/** @param {number} fine 1 for close by, less for a coarser body far off */
export default function sculpt(fine = 1) {
  const grid = (n) => Math.max(2, Math.round(n * fine));
  const s = createSculpture();
  SPINE.forEach((name, i) => s.bone(name, [0, 0, FRONT - i * STEP]));
  const onSpine = (p) => along(SPINE, spineAt(p[2]));

  // A blunt, broad head that narrows quickly into a flat tail.
  const trunk = chain([[0, 0.02, 1.05, 0.5], [0, 0.04, 0.4, 0.58], [0, 0.03, -0.4, 0.42], [0, 0, -1.3, 0.2], [0, 0.02, -2.2, 0.09]], 0.5);
  const cheeks = mirrored(egg(0.36, -0.12, 1.12, 0.3, 0.28, 0.42));
  const brow = mirrored(limb([0.18, 0.4, 1.36], [0.6, 0.3, 0.86], 0.1, 0.13));
  const lip = egg(0, -0.16, 1.5, 0.42, 0.13, 0.2);
  const chin = egg(0, -0.3, 1.18, 0.34, 0.16, 0.42);
  const solid = blend(0.22, trunk, cheeks, brow, lip, chin);
  const sockets = mirrored(ball(0.5, 0.14, 1.2, 0.225));
  // The mouth is a soft, slightly smiling cut that runs back under the eyes.
  const mouth = (x, y, z) => Math.hypot(y + 0.215 - x * x * 0.32, Math.max(0, 0.86 - z)) - 0.026;
  const gills = (x, y, z) => {
    let d = 9;
    for (let i = 0; i < 4; i++) d = Math.min(d, Math.hypot((z - 0.34 + i * 0.13 - y * 0.25) / 1, Math.max(0, Math.abs(y + 0.03) - 0.22 + i * 0.025)) - 0.018);
    return Math.max(d, 0.2 - Math.abs(x));
  };
  const body = (x, y, z) => carve(carve(carve(solid(x, y, z), sockets(x, y, z), 0.08), mouth(x, y, z), 0.06), gills(x, y, z), 0.05);
  const relief = (x, y, z) => body(x, y, z) + fbm(x * 9, y * 9, z * 5, 3) * 0.008;

  s.flesh({
    field: body, relief, size: 0.064 / fine, reach: 0.4,
    min: [-1.05, -0.8, -2.45], max: [1.05, 0.9, 1.95],
    skin: onSpine,
    paint([x, y, z]) {
      const wave = fbm(x * 2 + 5, y * 3, z * 1.6, 3);
      let color = mixed(BELLY, FLANK, smoothstep(-0.32, -0.02, y + wave * 0.18));
      color = mixed(color, BACK, smoothstep(0.02, 0.3, y + wave * 0.2));
      // Tiger bars run down the flank, pale at their edges.
      const bar = Math.sin(z * 9 + wave * 3.4 + Math.abs(y) * 2);
      const zone = smoothstep(-0.3, 0.05, y) * smoothstep(1, 0.4, z);
      color = mixed(color, INK, smoothstep(0.35, 0.75, bar) * zone * 0.85);
      color = mixed(color, CREAM, smoothstep(0.12, 0.02, Math.abs(bar - 0.28)) * zone * 0.55);
      // A row of lights along the side line, and freckles on the brow.
      const lights = smoothstep(0.085, 0.045, Math.hypot(((z * 3.1 + 100.4) % 1 - 0.5) / 3.1, y - 0.05 + z * 0.02)) * smoothstep(0.62, 0.3, z) * smoothstep(-2.1, -1.6, z);
      color = mixed(color, [1, 0.42, 0.2], lights);
      const mask = smoothstep(0.38, 0.24, Math.hypot(Math.abs(x) - 0.52, y - 0.14, z - 1.22));
      color = mixed(color, INK, mask * 0.9);
      color = mixed(color, ROSE, smoothstep(0.07, 0.0, Math.abs(y + 0.215 - x * x * 0.32)) * smoothstep(1.2, 1.45, z) * 0.8);
      return { color, glow: lights * 0.8, kind: KIND.SKIN };
    },
  });

  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    // Eyes sit half to the front: that is where the player is.
    const eye = [side * 0.46, 0.14, 1.19];
    s.bone(`eye${S}`, eye, 'spine0', 'eyes');
    s.eye({ at: eye, radius: 0.215, look: [side * 0.62, 0.12, 0.8], on: `eye${S}`, color: [0.95, 0.5, 0.06], detail: grid(12) });
    for (const [name, way] of [['lidUp', 1], ['lidLow', -1]]) {
      s.bone(name + S, eye, 'spine0');
      const out = Math.atan2(side * 0.62, 0.8);
      s.sheet({
        rows: grid(6), columns: grid(16), flip: way < 0,
        at: (u, v) => {
          // A quarter of a shell, folded away over the ball; closes by turning about its own x axis.
          const a = lerp(0.95, 2.1, u) * way;
          const b = (v - 0.5) * Math.PI;
          const r = 0.236;
          const [x, y, z] = [Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * Math.cos(b) * r];
          return [eye[0] + x * Math.cos(out) + z * Math.sin(out), eye[1] + y, eye[2] - x * Math.sin(out) + z * Math.cos(out)];
        },
        paint: () => ({ color: mixed(BACK, ROSE, 0.25), kind: KIND.WET }),
        skin: () => [[name + S, 1]],
      });
    }

    // Wings: a fan of rays from the shoulder.
    const fan = (label, { root, count, angles, reach, rays, rows, columns, lift, spot, tones, chord }) => {
      const names = Array.from({ length: count }, (_, i) => `${label}${i}`);
      const middle = lerp(...angles, 0.35);
      names.forEach((name, i) => s.bone(name, [
        side * (root[0] + Math.cos(middle) * reach(0.35) * (i / (count - 0.4))),
        root[1] + lift(i / (count - 0.4)),
        root[2] + Math.sin(middle) * reach(0.35) * (i / (count - 0.4)),
      ], i ? names[i - 1] : SPINE[Math.round(clamp(spineAt(root[2]), 0, 7))]));
      s.sheet({
        rows: grid(rows), columns: grid(columns), flip: side > 0,
        at: (u, v) => {
          const a = lerp(...angles, v);
          // The rim is drawn in between the rays.
          const scallop = 1 - 0.09 * Math.abs(Math.sin(v * rays * Math.PI)) ** 0.6 * smoothstep(0.5, 1, u);
          const r = reach(v) * u * scallop;
          return [
            side * (root[0] + Math.cos(a) * r),
            root[1] + lift(u) + Math.sin(v * rays * TAU) * 0.012 * u,
            root[2] - chord * v + Math.sin(a) * r,
          ];
        },
        paint: (u, v) => {
          const veins = fbm(u * 6 + 3, v * 9, side > 0 ? 1 : 2, 2);
          let color = mixed(tones[0], tones[1], smoothstep(0.05, 0.55, u + veins * 0.15));
          color = mixed(color, tones[2], smoothstep(0.72, 0.96, u + veins * 0.12));
          let glow = smoothstep(0.93, 1, u) * 0.35;
          if (spot) {
            const d = Math.hypot((u - spot[0]) * reach(spot[1]), (v - spot[1]) * reach(spot[1]) * spot[0] * Math.abs(angles[1] - angles[0]));
            const r = spot[2];
            color = mixed(color, INK, smoothstep(r * 1.3, r * 1.12, d));
            color = mixed(color, CREAM, smoothstep(r * 1.02, r * 0.9, d));
            color = mixed(color, ROSE, smoothstep(r * 0.72, r * 0.62, d));
            color = mixed(color, INK, smoothstep(r * 0.45, r * 0.36, d));
            glow = Math.max(glow, smoothstep(r * 1.02, r * 0.85, d) * smoothstep(r * 0.36, r * 0.45, d));
          }
          return { color, glow, thin: 1, kind: KIND.FIN, size: rays / 255 };
        },
        skin: (u) => [...along(names, u * (count - 0.6))].map(([name, w]) => [name, w]).concat([[SPINE[Math.round(clamp(spineAt(root[2]), 0, 7))], Math.max(0, 0.5 - u * 5)]]),
      });
    };
    fan(`wing${S}`, {
      root: [0.42, 0.02, 0.62], count: 4, angles: [0.42, -1.12], chord: 0.75, rays: 11, rows: 28, columns: 55,
      reach: (v) => 3.1 * (1 - 0.5 * v ** 0.8) * (0.92 + 0.08 * Math.cos(v * 5)),
      lift: (u) => 0.42 * u - 0.34 * u * u, spot: [0.6, 0.45, 0.34], tones: [BACK, VEIL, ROSE],
    });
    fan(`hip${S}`, {
      root: [0.2, -0.1, -0.75], count: 3, angles: [-0.15, -1.25], chord: 0.4, rays: 6, rows: 9, columns: 24,
      reach: (v) => 1.25 * (1 - 0.35 * v), lift: (u) => -0.16 * u, tones: [FLANK, VEIL, CREAM],
    });

    // Two streamers trail from the tail and end in a little lantern.
    const trail = Array.from({ length: 5 }, (_, i) => `trail${S}${i}`);
    trail.forEach((name, i) => s.bone(name, [side * (0.05 + i * 0.09), 0.02, -2.1 - i * 0.72], i ? trail[i - 1] : 'spine7'));
    s.sheet({
      rows: grid(40), columns: grid(4),
      at: (u, v) => {
        const wide = 0.1 + 0.2 * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (1 - u) + 0.17 * smoothstep(0.86, 0.94, u) * smoothstep(1.002, 0.95, u);
        const slant = 0.7;
        return [side * (0.05 + u * 0.4) + (v - 0.5) * wide * 2 * Math.cos(slant), 0.02 + (v - 0.5) * wide * 2 * Math.sin(slant) * side, -2.05 - u * 3.1];
      },
      paint: (u) => ({ color: mixed(VEIL, [1, 0.42, 0.2], smoothstep(0.8, 0.95, u)), glow: smoothstep(0.84, 0.95, u) * 0.75, thin: 1, kind: KIND.FIN, size: 2 / 255 }),
      skin: (u) => along(trail, u * 4.3),
    });
  }

  // A sail on the back, folded down when it is calm.
  const sail = ['sail0', 'sail1', 'sail2'];
  sail.forEach((name, i) => s.bone(name, [0, 0.42 + i * 0.36, 0.1 - i * 0.2], i ? sail[i - 1] : 'spine2'));
  s.sheet({
    rows: grid(9), columns: grid(28),
    at: (u, v) => {
      const a = lerp(1.25, 2.75, v);
      const r = (1.15 - 0.35 * v) * u * (1 - 0.1 * Math.abs(Math.sin(v * 7 * Math.PI)) ** 0.6 * u);
      return [Math.sin(v * 7 * TAU) * 0.01 * u, 0.4 + Math.sin(a) * r - v * 0.12, 0.55 - v * 1.1 + Math.cos(a) * r * 0.8];
    },
    paint: (u) => ({ color: mixed(BACK, mixed(VEIL, ROSE, u), smoothstep(0, 0.8, u)), glow: smoothstep(0.93, 1, u) * 0.4, thin: 1, kind: KIND.FIN, size: 7 / 255 }),
    skin: (u, v, p) => [...along(sail, u * 2.4), ...onSpine(p).map(([name, w]) => [name, w * Math.max(0, 1 - u * 4) * 2])],
  });
  return s;
}
