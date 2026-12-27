/**
 * The Stag, in metres: a beetle the size of a house. Black armour grown over with
 * moss and fungus, jaws like antlers, and under the wing cases the soft back.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, both, carve, chain, egg, fbm, limb, mirrored, noise } from './field.js';
import { TAU, lids, mixed, thorn, tube } from './kit.js';
import { KIND, createSculpture } from './sculpt.js';

const PITCH = [0.012, 0.014, 0.016];
const OIL = [0.02, 0.075, 0.06];
const COPPER = [0.24, 0.085, 0.03];
const MOSS = [0.075, 0.11, 0.025];
const PALE = [0.5, 0.42, 0.28];
const HEART = [1, 0.06, 0.42];
/** Legs: hip [out, up, z] and how far they point forwards. */
const LEGS = [[2.5, -1.3, 2.3, 0.55], [2.8, -1.4, 0.2, 0.05], [2.6, -1.3, -1.9, -0.5]];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('body', [0, 0, 0]);
  s.bone('head', [0, 0.1, 3.9], 'body');
  const armour = ([x, y, z], worn = 0) => {
    const wave = fbm(x * 0.8, y * 0.8, z * 0.8, 4);
    let color = mixed(PITCH, OIL, 0.45 + 0.7 * wave);
    color = mixed(color, COPPER, smoothstep(0.35, 0.6, noise(x * 0.6 + 4, y * 0.6, z * 0.6)) * 0.5 + worn);
    const green = smoothstep(0.1, 0.45, noise(x * 0.9, y * 0.4 + 7, z * 0.9)) * smoothstep(0.6, 2.2, y);
    color = mixed(color, MOSS, green * 0.95);
    return { color, kind: green > 0.55 ? KIND.CORAL : KIND.WET };
  };
  const dents = (x, y, z) => fbm(x * 1.1, y * 1.1, z * 1.1, 4) * 0.2 + 0.07 * smoothstep(0.5, 0.75, noise(x * 3, y * 3, z * 3));

  // Belly and the plate behind the head.
  s.flesh({
    field: (x, y, z) => egg(0, -0.5, -1.2, 3.35, 1.9, 4.3)(x, y, z) + dents(x, y, z) - 0.08 * Math.sin(z * 4) * smoothstep(0, -1, y), size: 0.27 / fine, reach: 1, min: [-3.9, -2.9, -6.2], max: [3.9, 1.9, 3.6],
    skin: () => [['body', 1]], paint: (p) => ({ ...armour(p), color: mixed(PITCH, COPPER, 0.3 + 0.4 * noise(p[0], p[1], p[2])) }),
  });
  s.flesh({
    field: (x, y, z) => blend(0.4, egg(0, 0.35, 2.5, 3.3, 2.15, 1.5), limb([0, 2.2, 2.2], [0, 1.5, 3.7], 0.5, 0.3), mirrored(limb([1.8, 1.9, 2.2], [2.7, 2.5, 3.4], 0.4, 0.12)))(x, y, z) + dents(x, y, z), size: 0.22 / fine, reach: 0.9,
    min: [-3.8, -2.2, 0.6], max: [3.8, 3.2, 4.6], skin: () => [['body', 1]], paint: (p) => armour(p, smoothstep(3.6, 4, p[2]) * 0.4),
  });
  const skull = blend(0.4, egg(0, -0.1, 4.5, 2.1, 1.3, 1.4), mirrored(limb([0.35, 0.75, 5.5], [2.2, 1.15, 4.3], 0.28, 0.42)), mirrored(egg(1.6, -0.5, 5.3, 0.7, 0.6, 0.7)));
  const sockets = mirrored(ball(1.45, 0.42, 5.42, 0.42));
  s.flesh({
    field: (x, y, z) => carve(skull(x, y, z), sockets(x, y, z), 0.1) + dents(x, y, z) * 0.6, size: 0.18 / fine, reach: 0.7, min: [-2.8, -1.7, 2.9], max: [2.8, 2, 6.4],
    skin: () => [['head', 1]], paint: (p) => ({ ...armour(p), kind: KIND.WET }),
  });
  // The middle horn, low and split at the end.
  const horn = blend(0.2, chain([[0, 0.7, 5.3, 0.55], [0, 1.1, 6.8, 0.38], [0, 2.3, 8.3, 0.26]], 0.4), mirrored(limb([0, 2.2, 8.2], [0.65, 3.3, 8.8], 0.22, 0.04)));
  s.flesh({ field: horn, size: 0.16 / fine, reach: 0.5, min: [-1, 0, 4.8], max: [1, 3.5, 9.1], skin: () => [['head', 1]], paint: ([x, y, z]) => ({ color: mixed(PITCH, COPPER, smoothstep(1.6, 3.2, y) + 0.3 * noise(x * 3, y * 3, z * 3)), kind: KIND.WET }) });

  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    const eye = [side * 1.42, 0.4, 5.35];
    s.bone(`eye${S}`, eye, 'head', 'eyes');
    s.eye({ at: eye, radius: 0.36, look: [side * 0.35, 0, 1], on: `eye${S}`, color: [0.85, 0.42, 0.06], glow: 0.9, detail: grid(11) });
    lids(s, { eye: `eye${S}`, at: eye, radius: 0.36, yaw: side * 0.34, parent: 'head', color: PITCH, open: 0.45 });
    // Jaws like antlers: a long bow with tines on the inside.
    s.bone(`antler${S}`, [side * 1.1, -0.45, 5.6], 'head');
    const bow = [[side * 1.1, -0.45, 5.4, 0.62], [side * 2.7, -0.25, 6.9, 0.52], [side * 3.3, 0.35, 8.9, 0.42], [side * 2.5, 1.1, 10.8, 0.3], [side * 0.85, 1.75, 11.9, 0.05]];
    const tine = (a, b, r) => limb(a, b, r, 0.03);
    const antler = blend(0.3, chain(bow, 0.5), tine([side * 3, 0, 8], [side * 1.5, 0.55, 8.7], 0.3), tine([side * 3.2, 0.5, 9.3], [side * 1.55, 1, 9.9], 0.25), tine([side * 3.2, 0.6, 9.2], [side * 4.3, 1.8, 9.8], 0.26), tine([side * 2.4, 1.2, 10.9], [side * 2.7, 2.4, 11.8], 0.2));
    s.flesh({
      field: (x, y, z) => antler(x, y, z) + 0.05 * fbm(x * 3, y * 3, z * 3, 3), size: 0.2 / fine, reach: 0.6, min: [Math.min(side * 0.2, side * 4.6), -1.3, 4.6], max: [Math.max(side * 0.2, side * 4.6), 2.7, 12.3],
      skin: () => [[`antler${S}`, 1]],
      paint: ([x, y, z]) => ({ color: mixed(mixed(PITCH, COPPER, smoothstep(6, 10.5, z) * 0.9 + 0.25 * noise(x * 2, y * 2, z * 2)), PALE, smoothstep(0.2, 0.05, antler(x, y, z) + 0.13) * smoothstep(9, 11.6, z) * 0.7), kind: KIND.WET }),
    });

    // Wing cases: half a dome each, with grooves; they spring open about the front.
    const name = s.bone(`case${S}`, [side * 0.9, 1.4, 1.5], 'body', `case${S}`);
    const dome = (k) => egg(0, 0.05, -1.7, 3.75 * k, 3.05 * k, 4.75 * k);
    s.flesh({
      field: (x, y, z) => {
        const groove = 0.07 * Math.sin(Math.atan2(x, y + 1) * 17) * smoothstep(1.8, 0, z);
        const shell = both(dome(1)(x, y, z) + groove + dents(x, y, z) * 0.55, -dome(0.84)(x, y, z), 0.1);
        return Math.max(shell, 0.06 - side * x, -0.6 - y, z - 1.6);
      },
      size: 0.24 / fine, reach: 0.7, min: [Math.min(0, side * 4.2), -0.9, -6.9], max: [Math.max(0, side * 4.2), 3.6, 1.9],
      skin: () => [[name, 1]],
      paint: (p, n) => (n[1] * 0.6 + n[0] * side * 0.4 < -0.15 ? { color: [0.13, 0.04, 0.05], kind: KIND.SKIN } : armour(p)),
    });
    for (let i = 0; i < 5; i++) { // fungus grown on the case
      const a = 0.35 + 0.22 * i;
      const z = -0.4 - i * 1.05;
      const wide = Math.sqrt(1 - ((z + 1.7) / 4.75) ** 2);
      const at = [side * Math.sin(a) * 3.7 * wide, 0.05 + Math.cos(a) * 3 * wide, z];
      s.sheet({
        rows: grid(5), columns: grid(14), closed: true, at: (u, v) => { const r = (0.42 + 0.16 * (i % 3)) * Math.sin(Math.min(1, u * 1.1) * 1.7); return [at[0] + Math.cos(v * TAU) * r, at[1] + 0.55 - u * 0.4, at[2] + Math.sin(v * TAU) * r]; },
        paint: (u, v) => ({ color: mixed([0.42, 0.24, 0.1], PALE, u * 0.8 + 0.3 * noise(u * 5, v * 9, i)), thin: 0.7, kind: KIND.WET }), skin: () => [[name, 1]],
      });
    }
    // Under the case: a flying wing, folded until it flies.
    const flap = s.bone(`flap${S}`, [side * 1, 1.5, 0.9], 'body');
    s.sheet({
      rows: grid(14), columns: grid(16), flip: side > 0,
      at: (u, v) => { const a = lerp(0.35, -0.95, v); const r = u * lerp(9.5, 5.2, v ** 1.4); return [side * (1 + Math.cos(a) * r), 1.5 + 0.25 * Math.sin(u * Math.PI), 0.9 + Math.sin(a) * r]; },
      paint: (u) => ({ color: mixed([0.3, 0.16, 0.06], [0.08, 0.05, 0.05], u), thin: 1, kind: KIND.FIN, size: 7 / 255 }), skin: () => [[flap, 1]],
    });

    LEGS.forEach(([x, y, z, yaw], i) => {
      const out = (r, h) => [side * (x + Math.cos(yaw) * r), h, z + Math.sin(yaw) * r];
      const points = [out(0, y), out(2.4, y + 1.5), out(3.6, y - 1.3), out(4.6, -4.6)];
      const names = [0, 1, 2].map((k) => s.bone(`leg${S}${i}_${k}`, points[k], k ? `leg${S}${i}_${k - 1}` : 'body'));
      for (let k = 0; k < 3; k++) {
        tube(s, {
          rows: grid(9), columns: grid(9), spot: (u) => points[k].map((c, n) => lerp(c, points[k + 1][n], u)),
          radius: (u, v) => [0.55, 0.42, 0.26][k] * (1 - 0.35 * u + 0.35 * smoothstep(0.8, 1, u) * (k < 2 ? 1 : 0)) * (1 + 0.08 * Math.cos(v * TAU * 2)),
          paint: (u, v) => ({ color: mixed(PITCH, COPPER, 0.2 + 0.35 * noise(u * 5, v * 5, i + k)), kind: KIND.WET }), skin: () => [[names[k], 1]],
        });
        for (let j = 0; j < 3; j++) {
          const at = points[k].map((c, n) => lerp(c, points[k + 1][n], 0.35 + j * 0.25));
          thorn(s, { at, to: [at[0] + side * 0.55, at[1] - 0.35, at[2] + 0.35], radius: 0.14, bone: names[k], color: PITCH, tip: COPPER, rows: 3, kind: KIND.WET });
        }
      }
      for (const w of [-1, 1]) thorn(s, { at: points[3], to: [points[3][0] + side * 0.6, points[3][1] - 0.5, points[3][2] + w * 0.6], radius: 0.18, bone: names[2], color: PITCH, tip: PALE, rows: 3, kind: KIND.WET });
    });
  }
  // The soft back with the heart light.
  s.bone('heart', [0, 1.2, -1.4], 'body', 'heart');
  s.flesh({
    field: (x, y, z) => egg(0, 1.05, -1.5, 1.75, 1.35, 2.5)(x, y, z) - 0.1 * Math.sin(z * 4.2) + noise(x * 1.5, y * 1.5, z * 1.5) * 0.1, size: 0.22 / fine, reach: 0.6, min: [-2.1, -0.5, -4.4], max: [2.1, 2.7, 1.4],
    skin: () => [['heart', 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
  });
  return s;
}
