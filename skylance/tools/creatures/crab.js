/**
 * Crab: six stilts, two pincers, eyes on stalks, and a slab of dead shell it
 * holds up as a shield. The same plan, much bigger and with a ship for a house,
 * is the Wrecker.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { blend, both, carve, chain, egg, fbm, noise } from './field.js';
import { TAU, lids, mixed, thorn, tube } from './kit.js';
import { KIND, createSculpture } from './sculpt.js';

const DAY = { dark: [0.03, 0.06, 0.12], shell: [0.12, 0.16, 0.34], warm: [0.72, 0.27, 0.1], pale: [0.75, 0.62, 0.44] };
const NIGHT = { dark: [0.012, 0.016, 0.02], shell: [0.07, 0.045, 0.045], warm: [0.26, 0.06, 0.035], pale: [0.5, 0.47, 0.38] };
const WOOD = [0.085, 0.058, 0.04];
const HEART = [0.6, 0.02, 0.22];
/** Where legs grow from the body, front to back: [height of the hip, z, yaw]. */
const LEGS = [[0.2, 0.75, 0.45], [0.25, 0.05, 0.05], [0.25, -0.65, -0.4]];

export function sculptCrab(fine = 1, wrecker = false) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  const tone = wrecker ? NIGHT : DAY;
  s.bone('body', [0, 0, 0]);
  const shell = blend(0.5, egg(0, 0.35, 0, 1.75, 0.85, 1.25), egg(0, 0.05, 0.75, 1.15, 0.6, 0.75));
  const mouth = egg(0, -0.05, 1.45, 0.42, 0.22, 0.3);
  const bumps = (x, y, z) => fbm(x * 2.2, y * 2.2, z * 2.2, 3) * 0.12 - 0.1 * smoothstep(0.35, 0.65, noise(x * 2.6 + 3, y * 2.6, z * 2.6)) * smoothstep(0, 0.6, y);
  const paintShell = ([x, y, z]) => {
    const wave = fbm(x * 1.5, y * 1.5, z * 1.5, 3);
    let color = mixed(tone.pale, tone.warm, smoothstep(-0.5, 0.1, y + wave * 0.4));
    color = mixed(color, tone.shell, smoothstep(0.1, 0.7, y + wave * 0.5));
    color = mixed(color, tone.dark, smoothstep(0.1, 0.5, noise(x * 1.7, y * 1.7, z * 1.7 + 5)) * 0.8);
    return { color, kind: KIND.SKIN };
  };
  s.flesh({
    field: (x, y, z) => carve(shell(x, y, z) + bumps(x, y, z), mouth(x, y, z), 0.12), size: 0.13 / fine, reach: 0.5, min: [-2.1, -0.9, -1.6], max: [2.1, 1.5, 1.8],
    skin: () => [['body', 1]], paint: paintShell,
  });
  for (let i = 0; i < 9; i++) {
    const a = lerp(-1.3, 1.3, i / 8);
    const at = [Math.sin(a) * 1.65, 0.62 + 0.3 * Math.cos(a), 0.35 + Math.cos(a) * 0.75];
    thorn(s, { at, to: [at[0] * 1.22, at[1] + 0.34, at[2] + 0.16], radius: 0.13, bone: 'body', color: tone.shell, tip: tone.pale, kind: KIND.SKIN });
  }
  // The soft part: only the Wrecker lets it be seen as a target.
  s.bone('soft', [0, 0, 1.25], 'body', wrecker ? 'heart' : 'body');
  if (wrecker) {
    s.flesh({
      field: (x, y, z) => egg(0, -0.02, 1.35, 0.62, 0.46, 0.42)(x, y, z) + noise(x * 4, y * 4, z * 4) * 0.05, size: 0.12 / fine, reach: 0.3, min: [-0.9, -0.7, 0.8], max: [0.9, 0.7, 2],
      skin: () => [['soft', 1]], paint: () => ({ color: HEART, glow: 0.9, kind: KIND.ORGAN }),
    });
  }
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    // Mouth legs that never stop moving.
    s.bone(`feeler${S}`, [side * 0.35, -0.02, 1.5], 'body');
    for (let i = 0; i < 3; i++) thorn(s, { at: [side * (0.22 + i * 0.13), 0.12, 1.5], to: [side * (0.1 + i * 0.16), -0.5, 1.85 - i * 0.08], bend: [side * 0.12, 0, 0.16], radius: 0.07, bone: `feeler${S}`, color: tone.warm, tip: tone.pale, rows: 5, kind: KIND.WET });
    // Eyes on stalks.
    const foot = [side * 0.5, 0.75, 1.15];
    const eye = [side * 0.62, 1.55, 1.32];
    s.bone(`stalk${S}`, foot, 'body');
    tube(s, { rows: grid(7), columns: grid(8), spot: (u) => foot.map((c, k) => lerp(c, eye[k], u)), radius: (u) => 0.14 - 0.03 * u, paint: (u) => ({ color: mixed(tone.shell, tone.warm, u), kind: KIND.WET }), skin: () => [[`stalk${S}`, 1]] });
    s.bone(`eye${S}`, eye, `stalk${S}`, 'eyes');
    s.eye({ at: eye, radius: 0.25, look: [side * 0.2, 0, 1], on: `eye${S}`, color: wrecker ? [0.62, 0.86, 0.1] : [0.95, 0.75, 0.25], glow: 0.8, detail: grid(10) });
    lids(s, { eye: `eye${S}`, at: eye, radius: 0.25, yaw: side * 0.2, parent: `stalk${S}`, color: tone.warm, open: 0.7 });

    for (const [i, [y, z, yaw]] of LEGS.entries()) {
      const out = (r, h) => [side * (1.3 + Math.cos(yaw) * r), h, z + Math.sin(yaw) * r];
      const points = [out(0, y), out(1.25, y + 1.15), out(2.15, -0.5), out(2.55, -2.9)];
      const names = [0, 1, 2].map((k) => s.bone(`leg${S}${i}_${k}`, points[k], k ? `leg${S}${i}_${k - 1}` : 'body'));
      for (let k = 0; k < 3; k++) {
        const thick = [0.3, 0.24, 0.17][k];
        tube(s, {
          rows: grid(8), columns: grid(8),
          spot: (u) => points[k].map((c, n) => lerp(c, points[k + 1][n], u)),
          radius: (u, v) => thick * (k === 2 ? 1 - 0.9 * u : 1 - 0.3 * u + 0.35 * smoothstep(0.75, 1, u)) * (1 + 0.12 * Math.cos(v * TAU * 3)) * smoothstep(-0.05, 0.08, u) ** 0.5 + 0.01,
          paint: (u, v) => ({ color: mixed(mixed(tone.warm, tone.shell, 0.5 + 0.5 * noise(u * 5, v * 6, i + k)), k === 2 ? tone.dark : tone.pale, smoothstep(0.7, 1, u) * 0.8), kind: KIND.SKIN }),
          skin: () => [[names[k], 1]],
        });
      }
    }
    // Pincers.
    const claw = `claw${S}`;
    const joint = [[side * 1.25, 0.1, 0.9], [side * 2.15, 0.35, 1.45], [side * 1.95, 0.75, 2.2]];
    s.bone(`${claw}0`, joint[0], 'body');
    s.bone(`${claw}1`, joint[1], `${claw}0`, claw);
    s.bone(`${claw}2`, joint[2], `${claw}1`, claw);
    s.bone(`${claw}Thumb`, [joint[2][0] - side * 0.05, joint[2][1] + 0.35, joint[2][2] + 0.5], `${claw}2`, claw);
    for (const k of [0, 1]) tube(s, { rows: grid(7), columns: grid(9), spot: (u) => joint[k].map((c, n) => lerp(c, joint[k + 1][n], u)), radius: (u) => 0.26 + 0.1 * u, paint: (u, v) => ({ color: mixed(tone.warm, tone.shell, u + 0.3 * noise(u * 4, v * 5, k)), kind: KIND.SKIN }), skin: () => [[`${claw}${k}`, 1]] });
    const [cx, cy, cz] = joint[2];
    const hand = blend(0.25, egg(cx, cy + 0.12, cz + 0.45, 0.48, 0.62, 0.75), chain([[cx, cy - 0.15, cz + 0.9, 0.36], [cx, cy - 0.3, cz + 1.6, 0.22], [cx - side * 0.08, cy + 0.02, cz + 2.15, 0.05]], 0.15));
    const thumb = chain([[cx, cy + 0.45, cz + 0.65, 0.32], [cx, cy + 0.95, cz + 1.3, 0.24], [cx - side * 0.06, cy + 0.45, cz + 2.1, 0.05]], 0.15);
    const saw = (d, x, y, z, line) => d - 0.05 * Math.max(0, Math.sin(z * 16)) * smoothstep(0.35, 0.1, Math.abs(y - line(z)));
    for (const [field, bone] of [
      [(x, y, z) => saw(hand(x, y, z), x, y, z, (w) => cy + 0.1 - 0.1 * (w - cz)), `${claw}2`],
      [(x, y, z) => saw(thumb(x, y, z), x, y, z, (w) => cy + 0.55), `${claw}Thumb`],
    ]) {
      s.flesh({
        field: (x, y, z) => field(x, y, z) + bumps(x, y + 0.5, z) * 0.6, size: 0.11 / fine, reach: 0.35, min: [cx - 0.8, cy - 0.9, cz - 0.5], max: [cx + 0.8, cy + 1.5, cz + 2.4],
        skin: () => [[bone, 1]],
        paint: ([x, y, z]) => ({ color: mixed(mixed(tone.warm, tone.shell, smoothstep(-0.3, 0.5, y - cy + noise(x * 3, y * 3, z * 3) * 0.4)), tone.pale, smoothstep(cz + 1.3, cz + 2, z)), kind: KIND.SKIN }),
      });
    }
  }
  if (!wrecker) {
    // The slab: half of an old giant clam, held up between the pincers.
    s.bone('plate', [0, 0.5, 2.6], null, 'plate');
    const bowl = (x, y, z) => {
      const a = Math.atan2(x, y + 1.6);
      const ridge = 0.26 * Math.abs(Math.sin(a * 7)) * smoothstep(0.3, 1.6, Math.hypot(x, y + 1.6));
      return both(egg(0, 0.6, 2.2, 2.1, 1.75, 0.95)(x, y, z) - ridge, -egg(0, 0.6, 1.95, 1.95, 1.6, 0.9)(x, y, z) , 0.1);
    };
    s.flesh({
      field: (x, y, z) => Math.max(bowl(x, y, z), 2.2 - z), size: 0.15 / fine, reach: 0.5, min: [-2.5, -1.5, 2], max: [2.5, 2.7, 3.5],
      skin: () => [['plate', 1]],
      paint: ([x, y, z]) => {
        const rings = Math.sin(Math.hypot(x, y + 1.6) * 9 + noise(x, y, z) * 2);
        const rib = Math.abs(Math.sin(Math.atan2(x, y + 1.6) * 7));
        let color = mixed([0.3, 0.12, 0.2], tone.pale, smoothstep(0.1, 0.75, rib));
        color = mixed(color, [0.2, 0.16, 0.36], smoothstep(0.1, 0.8, rings) * 0.6);
        color = mixed(color, [0.05, 0.1, 0.07], smoothstep(0.35, 0.7, noise(x * 1.3, y * 1.3, 3)) * 0.7);
        return { color, kind: KIND.CORAL };
      },
    });
  } else {
    // The stern of a ship, set on its back like a snail's house.
    s.bone('house', [0, 0.6, -0.6], 'body');
    const lean = 0.42;
    const place = ([x, y, z]) => [x, 0.4 + y * Math.cos(lean) - z * Math.sin(lean) * -1, -0.5 + z * Math.cos(lean) - y * Math.sin(lean)];
    const hull = (u, v) => { // u: from the broken middle to the stern; v: from rail to rail round the keel
      const a = lerp(-1.75, 1.75, v);
      const wide = 2.05 * (1 - 0.28 * u ** 2) * (1 + 0.03 * Math.sin(u * 50));
      const deep = 2.1 * (1 - 0.15 * u);
      return place([Math.sin(a) * wide, 1.7 - Math.cos(a) * deep * 0.95 + 0.8 * u * Math.abs(v - 0.5) * 2, 1.5 - u * 5.4 + Math.sin(v * 31) * 0.25 * (u < 0.02 ? 1 : 0)]);
    };
    const planks = (u, v, seed) => {
      const seam = smoothstep(0.1, 0.02, Math.abs(((v * 16) % 1) - 0.5) - 0.42 + 0.5);
      return { color: mixed(mixed(WOOD, [0.2, 0.19, 0.15], 0.35 + 0.35 * noise(u * 24, v * 16, seed)), [0.02, 0.05, 0.035], smoothstep(0.1, 0.5, noise(u * 5, v * 6, 8)) * 0.8 + (1 - seam) * 0.2), kind: KIND.CORAL };
    };
    s.sheet({
      rows: grid(44), columns: grid(48), at: hull, paint: (u, v) => planks(u, v, 1), skin: () => [['house', 1]],
      keep: (u, v) => !(u < 0.2 && noise(v * 22, 3, 1) > -0.45 + u * 5) && Math.hypot((u - 0.45) * 3, (v - 0.2) * 5) > 0.32 + 0.12 * noise(u * 30, v * 30, 2),
    });
    // Ribs, transom, deck house and a broken mast.
    const beam = (a, b, r, color = WOOD) => tube(s, { rows: grid(5), columns: 5, spot: (u) => place(a.map((c, k) => lerp(c, b[k], u))), radius: (u) => r * (1 - 0.3 * u), paint: (u, v) => ({ color: mixed(color, [0.24, 0.22, 0.18], 0.3 + 0.3 * noise(u * 8, v * 4, r * 9)), kind: KIND.CORAL }), skin: () => [['house', 1]] });
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) beam([side * 1.75, 0.6, 1.3 - i * 1.05], [side * 2.02, 2.75 + 0.3 * noise(i, side, 1), 1.35 - i * 1.05], 0.1);
    s.sheet({
      rows: grid(10), columns: grid(18), at: (u, v) => { const p = hull(1, v); const q = place([0, 2.6, -3.9]); return p.map((c, k) => lerp(c, q[k], u)); },
      paint: (u, v) => planks(u + 2, v, 4), skin: () => [['house', 1]],
    });
    const cabin = (u, v) => { const a = v * TAU; const k = Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))); return place([(Math.sin(a) / k) * 1.25, 2.1 + u * 1.7, -2.7 + (Math.cos(a) / k) * 1]); };
    s.sheet({ rows: grid(8), columns: grid(32), closed: true, at: cabin, paint: (u, v) => planks(v, u * 0.4, 6), skin: () => [['house', 1]], keep: (u, v) => !(u > 0.35 && u < 0.72 && Math.abs(((v * 8) % 1) - 0.5) < 0.2) });
    s.sheet({ rows: grid(5), columns: grid(8), at: (u, v) => place([lerp(-1.45, 1.45, v), 3.8 + 0.25 * Math.sin(v * Math.PI), lerp(-3.9, -1.45, u)]), paint: (u, v) => planks(u, v, 7), skin: () => [['house', 1]], keep: (u, v) => noise(u * 4, v * 4, 6) < 0.45 });
    beam([0.2, 1, -0.2], [1.1, 6.3, -0.9], 0.2);
    beam([-0.9, 4.2, -0.5], [2.1, 4.6, -0.7], 0.1);
    s.sheet({ // a rag that is left of the sail
      rows: grid(8), columns: grid(8), at: (u, v) => place([lerp(-0.7, 1.9, v), lerp(4.3 + 0.1 * v, 2.6 + 0.6 * noise(v * 6, 1, 1), u), -0.6 + Math.sin(v * 5 + u * 2) * 0.22 * u]),
      paint: (u, v) => ({ color: mixed([0.16, 0.16, 0.13], tone.dark, u * 0.5 + 0.3 * noise(u * 5, v * 5, 2)), thin: 0.8, kind: KIND.WET }), skin: () => [['house', 1]], keep: (u, v) => noise(u * 5, v * 5, 9) < 0.35,
    });
    const [wx, wy, wz] = place([0, 3.0, -4.05]);
    s.sheet({ // her wheel, still at the stern
      rows: grid(20), columns: 5, closed: true, at: (u, v) => [wx + Math.cos(u * TAU) * (0.55 + 0.07 * Math.cos(v * TAU)), wy + Math.sin(u * TAU) * (0.55 + 0.07 * Math.cos(v * TAU)), wz + 0.07 * Math.sin(v * TAU)],
      paint: () => ({ color: WOOD, kind: KIND.CORAL }), skin: () => [['house', 1]],
    });
    // Barnacles and a lamp nobody lights any more.
    for (let i = 0; i < 26; i++) {
      const [u, v] = [0.15 + 0.8 * Math.abs(noise(i * 1.7, 1, 1)), 0.5 + 0.45 * noise(i * 2.3, 5, 2)];
      const p = hull(u, v);
      const c = place([0, 1.4, 1.5 - u * 5.4]);
      const out = p.map((x, k) => x - c[k]);
      const n = Math.hypot(...out);
      thorn(s, { at: p, to: p.map((x, k) => x + (out[k] / n) * (0.25 + 0.15 * noise(i, 2, 2))), radius: 0.17, bone: 'house', color: tone.pale, tip: [0.2, 0.2, 0.18], rows: 3 });
    }
  }
  return s;
}
export default (fine) => sculptCrab(fine);
