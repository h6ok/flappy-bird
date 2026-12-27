/**
 * Undertow: a sea serpent so old that a reef has grown on its back. 190 metres,
 * nose towards +Z, the body rests straight behind the head along -Z.
 * Its organs of light are what the lamps along the coast were built to imitate:
 * gill lanterns under the frills, heart lights down the flank, and the throat.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { LENGTH, NECK, SEGMENTS, SPACING, girth as radius } from '../../src/sim/reef/serpent.js';
import { ball, blend, carve, cells, chain, egg, fbm, limb, mirrored, noise, soft } from './field.js';
import { KIND, along, createSculpture } from './sculpt.js';

const TAU = Math.PI * 2;
const mixed = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));

const INK = [0.006, 0.02, 0.03];
const PETROL = [0.012, 0.075, 0.095];
const VIRIDIAN = [0.03, 0.2, 0.17];
const GOLD = [0.85, 0.46, 0.12];
const BONE = [0.82, 0.66, 0.42];
const EMBER = [0.9, 0.12, 0.03];
const WINE = [0.24, 0.012, 0.05];
const LIP = [0.42, 0.07, 0.09];
const HEART = [1, 0.06, 0.42];
const IVORY = [0.92, 0.84, 0.62];
const MOON = [0.62, 0.75, 1];

const SPINE = Array.from({ length: SEGMENTS }, (_, i) => `spine${i}`);
const spineAt = (z) => (-z - NECK) / SPACING;

/** Half width and half height of the body, `u` 0 at the neck .. 1 at the tail. */
function girth(u) {
  const r = radius(u);
  return [r * 0.92, r * 1.08];
}

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('head', [0, 0, 0]);
  s.bone('jaw', [0, -1.1, -1.6], 'head');
  s.bone('throat', [0, -1.2, 0.5], 'head', 'throat');
  s.bone('tongue0', [0, -2.1, 1], 'jaw', 'throat');
  s.bone('tongue1', [0, -2.05, 4], 'tongue0', 'throat');
  s.bone('tongue2', [0, -1.95, 7], 'tongue1', 'throat');
  SPINE.forEach((name, i) => s.bone(name, [0, 0, -NECK - i * SPACING]));
  const onSpine = (p) => {
    const t = spineAt(p[2]);
    if (t >= 0.6) return along(SPINE, t);
    // The nape gives way between skull and neck.
    const k = smoothstep(0.6, -0.9, t);
    return [['head', k], ...along(SPINE, Math.max(0, t)).map(([name, w]) => [name, w * (1 - k)])];
  };

  /* ---------- skull and jaw ---------- */
  const wide = (shape, k) => (x, y, z) => shape(x * k, y, z);
  const skull = blend(
    1.3,
    wide(chain([[0, -0.1, -7, 2.1], [0, 0.5, -3, 3.0], [0, 0.95, 1, 3.2], [0, 0.85, 5, 2.25], [0, 0.35, 9.2, 1.45], [0, 0.0, 11.4, 1.05]], 1.6), 0.86),
    egg(0, 0.15, 8.6, 2.75, 1.15, 3.9),
    mirrored(egg(2.7, -0.2, -0.4, 1.35, 2.0, 3.1)),
    mirrored(limb([0.75, 1.9, 9.2], [2.1, 2.65, 4.8], 0.42, 0.75)),
    mirrored(limb([2.1, 2.65, 4.8], [3.35, 2.9, 0.6], 0.8, 0.95)),
  );
  const jawBody = blend(
    1.0,
    wide(chain([[0, -2.5, -3.5, 1.7], [0, -3.0, 1, 1.75], [0, -3.0, 5.5, 1.25], [0, -2.65, 9.8, 0.85]], 1.2), 0.8),
    egg(0, -2.85, 6.4, 2.45, 0.85, 4.3),
    mirrored(egg(2.35, -2.1, -0.6, 0.9, 1.2, 2.4)),
    ball(0, -3.1, 10.1, 0.75),
  );
  const lipLine = (x, z) => -1.42 - 0.012 * (z - 4) - Math.max(0, 1.6 - z) * 0.16 + x * x * 0.025;
  // A wedge that opens towards the lips, curling up at its corners.
  const gape = (x, y, z) => Math.max(Math.abs(y - lipLine(x, z)) - 0.12 - 0.55 * smoothstep(0.4, 9, z), 0.2 - z);
  const gullet = wide(chain([[0, -1.45, 8.2, 0.75], [0, -1.5, 4.2, 1.35], [0, -1.4, 0.5, 1.6], [0, -1.1, -3.4, 1.15]], 0.8), 0.8);
  const sockets = mirrored(ball(2.72, 1.42, 4.3, 0.98));
  const small = mirrored(ball(2.55, 0.62, 6.75, 0.52));
  const nostrils = mirrored(limb([0.62, 1.05, 11.4], [1.05, 1.35, 10.6], 0.2, 0.26));
  const whole = (x, y, z) => {
    let d = soft(skull(x, y, z), jawBody(x, y, z), 0.55);
    d = carve(d, gape(x, y, z), 0.3);
    d = carve(d, gullet(x, y, z), 0.4);
    d = carve(d, sockets(x, y, z), 0.35);
    d = carve(d, small(x, y, z), 0.22);
    return carve(d, nostrils(x, y, z), 0.2);
  };
  const bony = (x, y, z) => cells(x * 0.75 + 9, y * 0.75, z * 0.6).edge;
  const plates = (x, y, z) => {
    // Bony plates on top of the head, wrinkles round the mouth.
    const folds = Math.sin(y * 7 + Math.sin(z * 0.8) * 1.4) * smoothstep(-0.2, -2.2, y) * smoothstep(3, -3, z);
    return -smoothstep(0, 0.22, bony(x, y, z)) * 0.13 * smoothstep(0.2, 1.6, y) + folds * 0.05 + fbm(x * 1.6, y * 1.6, z * 1.2, 4) * 0.12;
  };
  s.flesh({
    field: whole, relief: (x, y, z) => whole(x, y, z) + plates(x, y, z), size: 0.27 / fine, reach: 1.9,
    min: [-5.2, -5.4, -9.4], max: [5.2, 4.6, 13.2],
    skin: (p) => {
      const j = smoothstep(0.35, -0.35, p[1] - lipLine(p[0], p[2])) * smoothstep(-4.4, -0.6, p[2]);
      return [['jaw', j], ...onSpine(p).map(([name, w]) => [name, w * (1 - j)])];
    },
    paint([x, y, z], n) {
      const inside = smoothstep(0.35, -0.1, Math.min(gullet(x, y, z), gape(x, y, z))) * smoothstep(3.6, 2.2, Math.abs(x));
      const wave = fbm(x * 0.5 + 3, y * 0.6, z * 0.35, 4);
      let color = mixed(BONE, VIRIDIAN, smoothstep(-3.4, -1.7, y + wave * 1.4));
      color = mixed(color, PETROL, smoothstep(-0.6, 1.5, y + wave * 1.8));
      color = mixed(color, INK, smoothstep(1.6, 3.4, y + wave));
      color = mixed(color, GOLD, smoothstep(0.14, 0.02, bony(x, y, z)) * smoothstep(0.4, 1.8, y) * 0.5);
      // Gold flames behind the eyes, wine round the lips.
      const eye = Math.hypot(Math.abs(x) - 2.72, y - 1.42, z - 4.3);
      color = mixed(color, INK, smoothstep(1.9, 1.3, eye) * 0.9);
      const flame = Math.sin(Math.atan2(y - 1.42, z - 4.3) * 7 + wave * 3);
      color = mixed(color, GOLD, smoothstep(0.35, 0.75, flame) * smoothstep(1.45, 1.8, eye) * smoothstep(3.6, 2.2, eye));
      color = mixed(color, LIP, smoothstep(0.6, 0.1, Math.abs(gape(x, y, z))) * 0.85);
      color = mixed(color, mixed(LIP, WINE, 0.6), inside);
      const deep = inside * smoothstep(5.5, -1.5, z);
      color = mixed(color, HEART, deep);
      // Rows of light organs under the jaw.
      const row = Math.hypot(((z * 0.9 + 50) % 1 - 0.5) / 0.9, (Math.abs(x) - 1.75 + z * 0.03) * 1.2);
      const spots = smoothstep(0.26, 0.14, row) * smoothstep(-0.2, -0.6, n[1]) * smoothstep(-2.5, -3, y) * (1 - inside) * smoothstep(9.4, 8, z) * smoothstep(-3, -1, z);
      color = mixed(color, MOON, spots);
      return { color, glow: Math.max(deep * 0.75, spots * 0.7), kind: inside > 0.5 ? KIND.WET : KIND.SKIN };
    },
  });

  /** Sacs of light in the colour that says: aim here. */
  function organ(bone, field, min, max, size) {
    s.flesh({
      field, size: size / fine, reach: 0.8, min, max,
      skin: () => [[bone, 1]],
      paint: ([x, y, z]) => ({ color: mixed(HEART, [1, 0.62, 0.55], smoothstep(0.1, 0.6, noise(x * 1.4, y * 1.4, z * 1.4))), glow: 0.9, kind: KIND.ORGAN }),
    });
  }
  // Light wells up in the throat: a sac behind the tongue that swells before a breath.
  const sac = egg(0, -1.35, -0.6, 1.5, 1.05, 1.7);
  organ('throat', (x, y, z) => sac(x, y, z) + noise(x * 1.7, y * 1.7, z * 1.7) * 0.12, [-2.2, -3, -3], [2.2, 0.3, 1.8], 0.3);
  const licking = chain([[0, -2.2, 0.4, 0.75], [0, -2.2, 3.5, 0.62], [0, -2.1, 6.4, 0.45], [0, -1.95, 8.6, 0.14]], 0.5);
  s.flesh({
    field: (x, y, z) => licking(x * 0.7, y * 1.5 + 1.05, z), size: 0.24 / fine, reach: 0.6, min: [-1.6, -3.2, -0.6], max: [1.6, -1, 9.2],
    skin: ([, , z]) => along(['tongue0', 'tongue1', 'tongue2'], (z - 1) / 3),
    paint: ([x, , z]) => ({ color: mixed(WINE, HEART, smoothstep(6, 0, z) * 0.8 + smoothstep(0.12, 0, Math.abs(x)) * 0.3), glow: smoothstep(5, 0, z) * 0.5, kind: KIND.WET }),
  });

  /* ---------- teeth and thorns ---------- */
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const unit = (v) => v.map((c) => c / Math.hypot(...v));
  /** A curved cone. */
  function spike({ at, to, radius, bend = [0, 0, 0], bone, color = IVORY, tip = color, rows = 7, columns = 7, glow = 0 }) {
    const axis = to.map((v, k) => v - at[k]);
    const side = unit(cross(axis, Math.abs(axis[1]) > Math.hypot(...axis) * 0.8 ? [1, 0, 0] : [0, 1, 0]));
    const up = unit(cross(side, axis));
    s.sheet({
      rows: grid(rows), columns: grid(columns), closed: true,
      at: (u, v) => {
        const r = radius * (1 - u) ** 0.8;
        return [0, 1, 2].map((k) => at[k] + axis[k] * u + bend[k] * u * u + (side[k] * Math.cos(v * TAU) + up[k] * Math.sin(v * TAU)) * r);
      },
      paint: (u) => ({ color: mixed(mixed(color, WINE, smoothstep(0.25, 0, u) * 0.6), tip, u), glow: glow * u, thin: 0.6, kind: KIND.WET }),
      skin: () => [[bone, 1]],
    });
  }
  const FANGS = [1.0, 2.5, 1.15, 0.85, 1.6, 0.9, 1.2, 0.75, 0.9, 0.55];
  const LOWER = [1.5, 0.8, 1.2, 0.75, 1.1, 1.35, 0.7, 0.95, 0.6, 0.5];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const z = lerp(11.0, 1.6, t);
      const x = side * (0.6 + 1.85 * Math.sin(Math.min(1, t * 1.5 + 0.12) * Math.PI * 0.5));
      const long = FANGS[i];
      spike({ at: [x * 0.96, 0.1, z], to: [x * 1.04, -0.75 - long, z - 0.15], bend: [-side * 0.12, 0, -0.3 * long], radius: 0.13 + long * 0.075, bone: 'head' });
      const low = LOWER[i];
      spike({ at: [x * 0.88, -2.8, z - 0.6], to: [x * 0.98, -2.05 + low, z - 0.7], bend: [side * 0.1, 0, -0.25 * low], radius: 0.12 + low * 0.08, bone: 'jaw' });
    }
  }

  // Two horns that corals have settled on, swept back from the brows.
  const horn = chain([[2.0, 2.8, -0.4, 0.85], [3.1, 4.6, -3.4, 0.68], [3.7, 6.3, -7.2, 0.45], [3.5, 8.2, -10.8, 0.16]], 0.6);
  const twigs = blend(
    0.3,
    chain([[3.1, 4.6, -3.4, 0.5], [4.7, 6.2, -4.0, 0.32], [5.2, 7.7, -4.8, 0.12]], 0.3),
    chain([[3.6, 6.0, -6.6, 0.4], [5.0, 7.4, -7.8, 0.26], [5.4, 9.0, -8.6, 0.1]], 0.3),
    chain([[3.3, 5.2, -4.8, 0.4], [2.4, 6.9, -5.6, 0.24], [2.2, 8.0, -6.6, 0.1]], 0.3),
    chain([[2.4, 3.5, -1.4, 0.45], [3.5, 4.6, -0.8, 0.27], [3.8, 5.6, -0.9, 0.1]], 0.3),
  );
  s.flesh({
    field: mirrored((x, y, z) => soft(horn(x, y, z), twigs(x, y, z), 0.4) + noise(x * 2.4, y * 2.4, z * 2.4) * 0.07),
    size: 0.26 / fine, reach: 0.7, min: [-6.2, 1.8, -11.6], max: [6.2, 9.6, 1],
    skin: () => [['head', 1]],
    paint: ([x, y, z]) => {
      const t = smoothstep(2.6, 9, y);
      const twig = smoothstep(0.35, -0.05, twigs(Math.abs(x), y, z) - horn(Math.abs(x), y, z));
      return { color: mixed(mixed([0.14, 0.1, 0.08], BONE, t), mixed(EMBER, GOLD, t), twig * 0.85), glow: smoothstep(7.5, 9, y) * 0.2, kind: KIND.CORAL };
    },
  });

  /* ---------- eyes ---------- */
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    for (const [name, at, radius, yaw] of [['eye', [side * 2.62, 1.42, 4.35], 0.93, 0.78], ['eyelet', [side * 2.47, 0.62, 6.8], 0.47, 0.7]]) {
      s.bone(name + S, at, 'head', 'eyes');
      s.eye({ at, radius, look: [side * Math.sin(yaw), 0.05, Math.cos(yaw)], on: name + S, color: [1, 0.52, 0.05], glow: 0.55, detail: grid(name === 'eye' ? 14 : 9) });
      for (const [lid, way] of [['Up', 1], ['Low', -1]]) {
        const bone = s.bone(`${name}Lid${lid}${S}`, at, 'head');
        const out = side * yaw;
        s.sheet({
          rows: grid(6), columns: grid(16), flip: way < 0,
          at: (u, v) => {
            const a = lerp(0.8, 2.1, u) * way;
            const b = (v - 0.5) * Math.PI;
            const r = radius * 1.09 * (1 + 0.05 * smoothstep(0.25, 0, u));
            const [x, y, z] = [Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * Math.cos(b) * r];
            return [at[0] + x * Math.cos(out) + z * Math.sin(out), at[1] + y, at[2] - x * Math.sin(out) + z * Math.cos(out)];
          },
          paint: (u) => ({ color: mixed(GOLD, INK, smoothstep(0, 0.3, u)), kind: KIND.WET }),
          skin: () => [[bone, 1]],
        });
      }
    }
  }

  /* ---------- frills over the gill lanterns ---------- */
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    const root = [side * 2.9, 0.1, -2.6];
    const names = [0, 1, 2].map((i) => s.bone(`frill${S}${i}`, [root[0] + side * i * 2.1, root[1], root[2] - i * 0.9], i ? `frill${S}${i - 1}` : 'head'));
    const RAYS = 9;
    const reach = (v) => 8.6 * (0.62 + 0.38 * Math.sin(v * Math.PI) ** 0.7);
    const angle = (v) => lerp(1.42, -1.25, v); // from above the ear to below the jaw
    const place = (v, r) => [root[0] + side * Math.cos(angle(v)) * r, root[1] + Math.sin(angle(v)) * (r + 1.1), root[2] - 0.42 * r + (r / reach(v)) ** 2 * 1.6];
    s.sheet({
      rows: grid(20), columns: grid(54), flip: side > 0,
      at: (u, v) => {
        const point = Math.abs(Math.cos(v * RAYS * Math.PI)); // 1 on a ray
        const p = place(v, reach(v) * u * (1 - 0.2 * (1 - point) * smoothstep(0.45, 1, u)));
        p[2] -= Math.sin(v * RAYS * TAU) * 0.08 * u;
        return p;
      },
      paint: (u, v) => {
        const veins = fbm(u * 5, v * 14, side * 3, 3);
        let color = mixed(WINE, EMBER, smoothstep(0.1, 0.7, u + veins * 0.25));
        color = mixed(color, GOLD, smoothstep(0.72, 1, u + veins * 0.2));
        color = mixed(color, INK, smoothstep(0.5, 0.9, Math.sin((u + veins * 0.05) * 21)) * smoothstep(0.2, 0.5, u) * 0.75);
        return { color, glow: smoothstep(0.9, 1, u) * 0.4, thin: 1, kind: KIND.FIN, size: RAYS / 255 };
      },
      skin: (u) => along(names, u * 2.6),
    });
    for (let i = 0; i <= RAYS; i++) {
      // Each ray ends in a thorn with a spark of light.
      const v = i / RAYS;
      spike({ at: place(v, reach(v) * 0.9), to: place(v, reach(v) * 1.16), radius: 0.13, bone: names[2], color: GOLD, tip: MOON, glow: 0.8, rows: 5, columns: 5 });
    }
    // The lantern itself: a clutch of glowing sacs in the gill, bare when the frill stands up.
    const gill = s.bone(`gill${S}`, [side * 3.5, -1.1, -4.1], 'head', `gill${S}`);
    const sacs = blend(
      0.35,
      egg(3.7, -1.0, -4.0, 0.95, 1.25, 1.15), egg(3.5, -2.2, -3.6, 0.7, 0.75, 0.8), egg(3.75, 0.2, -4.4, 0.65, 0.7, 0.8), egg(3.75, -1.2, -5.4, 0.7, 0.85, 0.7),
    );
    organ(gill, (x, y, z) => sacs(x * side, y, z), [side > 0 ? 2.2 : -5.2, -3.6, -6.6], [side > 0 ? 5.2 : -2.2, 1.5, -2], 0.26);
  }

  /* ---------- barbels ---------- */
  for (const { name, from, length, count, on, down } of [
    { name: 'whisker', from: [1.5, 0.5, 11.2], length: 13, count: 6, on: 'head', down: -0.28 },
    { name: 'beard', from: [1.1, -3.4, 9.2], length: 9, count: 5, on: 'jaw', down: -0.8 },
  ]) {
    for (const side of [-1, 1]) {
      const S = side < 0 ? 'Left' : 'Right';
      const spot = (u) => [
        side * (from[0] + Math.sin(u * 1.9) * length * 0.42),
        from[1] + down * length * u * (0.4 + 0.6 * u),
        from[2] - length * u * (0.45 + u * 0.2) + Math.sin(u * Math.PI) * 1.2,
      ];
      const bones = Array.from({ length: count }, (_, i) => s.bone(`${name}${S}${i}`, spot(i / count), i ? `${name}${S}${i - 1}` : on));
      s.sheet({
        rows: grid(26), columns: grid(7), closed: true,
        at: (u, v) => {
          const c = spot(u);
          const r = lerp(0.3, 0.07, Math.min(1, u * 1.2)) + 0.3 * smoothstep(0.88, 0.95, u) * smoothstep(1.001, 0.965, u);
          return [c[0] + Math.cos(v * TAU) * r, c[1] + Math.sin(v * TAU) * r * 0.6, c[2] + Math.sin(v * TAU) * r * 0.8];
        },
        paint: (u) => ({ color: mixed(mixed(PETROL, WINE, u * 1.4), MOON, smoothstep(0.85, 0.93, u)), glow: smoothstep(0.86, 0.94, u) * 0.9, thin: 0.5, kind: KIND.WET }),
        skin: (u) => along(bones, u * count),
      });
    }
  }

  /* ---------- the body ---------- */
  const bodyZ = (u) => lerp(-2.6, -LENGTH, u);
  s.sheet({
    rows: grid(300), columns: grid(36), closed: true,
    at: (u, v) => {
      const [rx, ry] = girth(u);
      const [x, y] = [Math.sin(v * TAU), Math.cos(v * TAU)];
      const belly = smoothstep(-0.45, -0.75, y);
      const lumps = fbm(x * 1.4, y * 1.4, u * 40, 3) * 0.056;
      const muscle = Math.abs(x) * 0.032 * Math.sin(u * 300);
      const r = 1 + lumps + muscle + smoothstep(0.82, 1, y) * 0.09 - belly * 0.05 + belly * 0.07 * ((u * 130) % 1);
      return [x * rx * r, y * ry * r, bodyZ(u)];
    },
    paint: (u, v) => {
      const [x, y] = [Math.sin(v * TAU), Math.cos(v * TAU)];
      const wave = fbm(x * 1.2, y * 1.2, u * 34, 4);
      let color = mixed(BONE, VIRIDIAN, smoothstep(-0.75, -0.3, y + wave * 0.35));
      color = mixed(color, PETROL, smoothstep(-0.2, 0.5, y + wave * 0.5));
      color = mixed(color, INK, smoothstep(0.55, 0.95, y + wave * 0.3));
      // Rosettes along the flanks, gold at the rim and dark within.
      const { near } = cells(Math.abs(x) * 1.1 + (x > 0 ? 7 : 0), y * 1.6 + 5, u * 38);
      const zone = smoothstep(-0.55, -0.2, y) * smoothstep(0.95, 0.6, y);
      color = mixed(color, GOLD, smoothstep(0.44, 0.38, near) * zone * 0.9);
      color = mixed(color, INK, smoothstep(0.32, 0.25, near) * zone * 0.95);
      const heart = smoothstep(0.12, 0.06, near) * zone;
      color = mixed(color, mixed(EMBER, GOLD, 0.3), heart);
      // The lateral line: a string of moonlit pearls.
      const pearls = smoothstep(0.32, 0.18, Math.hypot(((u * 96) % 1 - 0.5) * 1.55, (y + 0.3) * 4.2)) * smoothstep(0.015, 0.05, u) * smoothstep(1, 0.93, u);
      color = mixed(color, MOON, pearls);
      return { color, glow: Math.max(pearls * 0.75, heart * 0.25), kind: KIND.SCALES };
    },
    ao: (u, v) => 0.72 + 0.28 * smoothstep(-1, 0.4, Math.cos(v * TAU)),
    skin: (u, v, p) => onSpine(p),
  });

  // A sail runs down the whole back on thorny rays.
  const SAIL_RAYS = 60;
  const sailHeight = (u) => 1.1 + 2.6 * smoothstep(0, 0.1, u) * smoothstep(0.62, 0.2, u) + 1.7 * smoothstep(0.6, 0.86, u) * smoothstep(1, 0.93, u);
  s.sheet({
    rows: grid(5), columns: grid(300),
    at: (h, v) => {
      const u = lerp(0.03, 0.985, v);
      const point = Math.abs(Math.cos(v * SAIL_RAYS * Math.PI));
      const tall = sailHeight(u) * h * (0.62 + 0.38 * point ** 1.5 + 0.12 * noise(v * 37, 3, 3));
      return [Math.sin(v * SAIL_RAYS * TAU) * 0.05 * h, girth(u)[1] * 1.02 + tall - 0.1, bodyZ(u) - tall * 0.55];
    },
    paint: (h, v) => {
      const veins = fbm(h * 3, v * 90, 5, 2);
      const color = mixed(WINE, EMBER, smoothstep(0.1, 0.75, h + veins * 0.3));
      return { color: mixed(color, GOLD, smoothstep(0.75, 1, h + veins * 0.2)), glow: smoothstep(0.85, 1, h) * 0.3, thin: 1, kind: KIND.FIN, size: SAIL_RAYS / 255 };
    },
    skin: (h, v) => along(SPINE, spineAt(bodyZ(lerp(0.03, 0.985, v)))),
  });

  /** A fan of rays on bones of its own; `plane` lays it out in space. */
  function fin({ name, count, on, root, angles, rays, reach, dip = 0, columns = 36, plane }) {
    const place = (a, r) => plane(Math.cos(a) * r, Math.sin(a) * r, r * dip).map((c, k) => c + root[k]);
    const middle = lerp(...angles, 0.4);
    const bones = Array.from({ length: count }, (_, i) => s.bone(name + i, place(middle, reach(0.4) * (i / count)), i ? name + (i - 1) : on));
    s.sheet({
      rows: grid(12), columns: grid(columns),
      at: (u, v) => place(lerp(...angles, v), reach(v) * u * (1 - 0.15 * (1 - Math.abs(Math.cos(v * rays * Math.PI))) * smoothstep(0.4, 1, u))),
      paint: (u, v) => {
        const veins = fbm(u * 5, v * 12, 7, 3);
        let color = mixed(PETROL, WINE, smoothstep(0, 0.35, u + veins * 0.2));
        color = mixed(color, EMBER, smoothstep(0.35, 0.85, u + veins * 0.25));
        color = mixed(color, GOLD, smoothstep(0.85, 1.02, u + veins * 0.15));
        color = mixed(color, INK, smoothstep(0.55, 0.9, Math.sin((u + veins * 0.06) * 19)) * smoothstep(0.2, 0.4, u) * 0.6);
        return { color, glow: smoothstep(0.92, 1, u) * 0.35, thin: 1, kind: KIND.FIN, size: rays / 255 };
      },
      skin: (u) => [...along(bones, u * (count - 0.2)), [on, Math.max(0, 0.7 - u * 6)]],
    });
  }
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    for (const [name, at, size] of [['flipper', 6, 13], ['rudder', 24, 8.5]]) {
      const z = -NECK - at * SPACING;
      fin({
        name: name + S, count: 4, on: `spine${at}`, root: [side * girth(-z / LENGTH)[0] * 0.8, -1, z + 1.5], angles: [0.25, -1.15], rays: 9, dip: -0.22,
        reach: (v) => size * (1 - 0.45 * v), plane: (x, y, h) => [side * x, h, y],
      });
    }
  }
  for (const [name, angles] of [['flukeUp', [1.9, 3.05]], ['flukeLow', [4.38, 3.23]]]) {
    fin({ name, count: 4, on: SPINE.at(-1), root: [0, 0, 1.5 - LENGTH], angles, rays: 7, reach: (v) => 13 - 5 * v, plane: (x, y) => [0, y, x], columns: 28 });
  }

  /* ---------- heart lights: organs down both flanks, one after the other ---------- */
  for (const [i, at] of [9, 14, 19].entries()) {
    const z = -NECK - at * SPACING;
    const [rx, ry] = girth(-z / LENGTH);
    const name = s.bone(`heart${i}`, [0, 0, z], `spine${at}`, `heart${i}`);
    const sacs = blend(0.6, egg(rx * 0.9, -ry * 0.1, z, 1.1, 1.7, 2.1), egg(rx * 0.86, -ry * 0.1 + 1.2, z - 1.7, 0.8, 0.9, 1), egg(rx * 0.82, -ry * 0.1 - 1.4, z + 1.5, 0.8, 0.9, 1));
    organ(name, mirrored(sacs), [-rx - 2, -4, z - 3.6], [rx + 2, 4, z + 3.4], 0.36);
  }

  /* ---------- the reef on its back ---------- */
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Nothing pink: that colour belongs to the organs.
  const PALETTES = [[EMBER, GOLD], [[0.05, 0.13, 0.32], [0.4, 0.62, 0.85]], [[0.45, 0.26, 0.03], [0.95, 0.8, 0.3]], [[0.55, 0.38, 0.16], BONE]];
  const CORALS = [
    function staghorn([bx, by, bz], size, lean) {
      return blend(0.2, ...Array.from({ length: 7 }, () => {
        const a = rng() * TAU;
        const w = 0.35 + rng() * 0.55;
        const [x, y, z] = [bx + Math.cos(a) * w * size + lean * size * 0.4, by + size * (0.6 + rng() * 0.3), bz + Math.sin(a) * w * size];
        const tip = [x + Math.cos(a) * 0.35 * size, y + size * (0.5 + rng() * 0.5), z + Math.sin(a) * 0.35 * size, 0.07 * size];
        return chain([[bx, by, bz, 0.32 * size], [x, y, z, 0.17 * size], tip], 0.2);
      }));
    },
    function brain([bx, by, bz], size) {
      const dome = egg(bx, by + 0.1, bz, size * 0.95, size * 0.7, size * 1.05);
      return (x, y, z) => dome(x, y, z) + Math.sin(noise(x * 1.3, y * 1.3, z * 1.3) * 11) * 0.07 * size;
    },
    function tables(base, size, lean) {
      return blend(0.15, ...[0, 1, 2].map((k) => {
        const at = [base[0] + lean * size * (0.3 + k * 0.35) + (rng() - 0.5) * size * 0.7, base[1] + size * (0.45 + k * 0.42), base[2] + (rng() - 0.5) * size];
        const r = size * (1.05 - k * 0.24);
        return blend(0.3, egg(...at, r, 0.17 * size, r), limb(base, at, 0.3 * size, 0.18 * size));
      }));
    },
  ];
  for (let i = 0; i < 26; i++) {
    const at = 5.5 + i * 1.2;
    const z = -NECK - at * SPACING;
    const [rx, ry] = girth(-z / LENGTH);
    const lean = (i % 2 ? 1 : -1) * (0.35 + rng() * 0.35);
    const base = [Math.sin(lean) * rx * 0.95, Math.cos(lean) * ry * 0.95, z];
    const size = (1.9 + rng() * 1.5) * (1 - 0.35 * smoothstep(20, 36, at));
    const span = size * 2.2;
    const [dark, bright] = PALETTES[i % PALETTES.length];
    s.flesh({
      field: CORALS[i % 3](base, size, lean), size: (0.19 * size) / fine, reach: 0.6 * size,
      min: [base[0] - span, base[1] - size * 0.8, z - span], max: [base[0] + span, base[1] + size * 2.6, z + span],
      skin: () => along(SPINE, at),
      paint: ([x, y, w]) => ({ color: mixed(dark, bright, smoothstep(0, size * 1.7, y - base[1] + noise(x * 2, y * 2, w * 2) * 0.4)), glow: smoothstep(size, size * 1.9, y - base[1]) * 0.25, kind: KIND.CORAL }),
    });
  }
  return s;
}
