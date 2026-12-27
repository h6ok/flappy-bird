/**
 * Undertow: a sea serpent so old that a reef has grown on its back and died
 * again. 190 metres, nose towards +Z, the body rests straight behind the head
 * along -Z. It comes from where there is no light: nearly black above, pale as a
 * drowned thing below, the ships it met still hanging in its spines.
 * Only its eyes, its lures and its organs glow.
 * Its organs of light are what the lamps along the coast were built to imitate:
 * gill lanterns under the frills, heart lights down the flank, and the throat.
 */
import { clamp, lerp, smoothstep } from '../../src/core/math.js';
import { HEARTS, LENGTH, NECK, SEGMENTS, SPACING, girth as radius } from '../../src/sim/reef/serpent.js';
import { ball, blend, carve, cells, chain, egg, fbm, limb, mirrored, noise, soft } from './field.js';
import { KIND, along, createSculpture } from './sculpt.js';

const TAU = Math.PI * 2;
const mixed = (a, b, t) => a.map((v, i) => lerp(v, b[i], clamp(t, 0, 1)));

const INK = [0.003, 0.008, 0.011];
const ABYSS = [0.006, 0.026, 0.032];
const MURK = [0.026, 0.066, 0.064];
const PALLID = [0.4, 0.42, 0.34];
const VEIN = [0.09, 0.11, 0.16];
const CLOT = [0.045, 0.002, 0.005];
const OXBLOOD = [0.17, 0.006, 0.01];
const GUM = [0.16, 0.022, 0.032];
const HEART = [1, 0.06, 0.42];
const TOOTH = [0.62, 0.6, 0.44];
const BLEACH = [0.5, 0.49, 0.42];
const WOOD = [0.075, 0.05, 0.034];
const RUST = [0.13, 0.05, 0.022];
const MOON = [0.62, 0.85, 1];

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
  // The lower jaw is two blades that part when it opens wide.
  s.bone('jawLeft', [-1.5, -2.2, 1.6], 'jaw');
  s.bone('jawRight', [1.5, -2.2, 1.6], 'jaw');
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
    1.1,
    wide(chain([[0, -0.1, -7, 2.1], [0, 0.6, -3, 2.9], [0, 1.0, 0.6, 2.85], [0, 0.72, 4.6, 1.95], [0, 0.3, 9, 1.05], [0, 0.05, 12.4, 0.5], [0, -0.6, 14.4, 0.1]], 1.5), 0.98),
    egg(0, -0.1, 9.2, 1.75, 0.6, 4.7),
    mirrored(egg(2.75, -0.1, -0.9, 1.3, 2.2, 3.1)),
    // The brow falls towards the nose and hangs far over the eye.
    mirrored(limb([0.55, 1.35, 9.4], [1.95, 2.3, 6.2], 0.3, 0.6)),
    mirrored(limb([1.95, 2.3, 6.2], [3.85, 3.4, 1.4], 0.66, 0.85)),
    mirrored(limb([3.75, 3.5, 1.2], [4.3, 3.9, -2.6], 0.6, 0.2)),
    limb([0, 1.9, 6.5], [0, 4.2, -3.5], 0.3, 0.75),
    // Folds of skin round the eye: from the outer corner along the lower lid to the nose.
    mirrored(chain([[3.3, 1.9, 3.5, 0.5], [3.05, 0.85, 4.3, 0.45], [2.35, 0.5, 5.7, 0.36], [1.5, 0.75, 6.7, 0.3]], 0.3)),
  );
  const jawBody = blend(
    0.9,
    wide(chain([[0, -2.4, -3.5, 1.6], [0, -2.95, 1, 1.5], [0, -2.85, 6, 1.0], [0, -2.35, 13, 0.55]], 1.2), 0.85),
    egg(0, -2.75, 7, 2.0, 0.7, 5.6),
    mirrored(egg(2.4, -2.1, -0.8, 0.85, 1.2, 2.5)),
    mirrored(limb([0.7, -2.9, 11.6], [0.95, -4.3, 12.4], 0.45, 0.08)),
  );
  const lipLine = (x, z) => -1.36 - 0.012 * (z - 4) - Math.max(0, 1.6 - z) * 0.2 + x * x * 0.025 + 0.16 * Math.sin(z * 0.8);
  // A wedge that opens towards the lips and runs back far behind the eyes.
  const gape = (x, y, z) => Math.max(Math.abs(y - lipLine(x, z)) - 0.1 - 0.5 * smoothstep(0.4, 9, z), -2.4 - z);
  const gullet = wide(chain([[0, -1.4, 10, 0.55], [0, -1.5, 5, 1.2], [0, -1.4, 0.5, 1.6], [0, -1.1, -3.4, 1.15]], 0.8), 0.85);
  const EYE = [1.86, 1.36, 4.9];
  const EYELET = [1.4, 0.44, 7.9];
  const sockets = mirrored(blend(0.5, egg(EYE[0] + 0.55, EYE[1] - 0.05, EYE[2] + 0.4, 0.95, 0.5, 0.85), egg(2.9, 1.0, 3.7, 0.5, 0.2, 1.0)));
  const small = mirrored(egg(EYELET[0] + 0.32, EYELET[1], EYELET[2] + 0.1, 0.55, 0.32, 0.62));
  const nostrils = mirrored(limb([0.42, 0.62, 13.0], [0.72, 0.95, 11.6], 0.14, 0.24));
  // Old wounds: three furrows across the face, one through the lip, and sunken cheeks.
  const scars = blend(
    0.05,
    limb([0.2, 2.6, 8.6], [3.6, 2.2, 2.6], 0.2, 0.16), limb([0.6, 2.2, 10.2], [3.4, 1.0, 6.2], 0.16, 0.14), limb([-3.6, 3.4, 2.0], [-1.6, -1.0, 9.6], 0.22, 0.2),
    limb([-0.6, 3.9, -1.2], [-3.9, 1.8, -3.6], 0.2, 0.22),
  );
  const hollows = mirrored(blend(0.4, egg(3.5, -0.2, 2.4, 0.75, 0.7, 1.7), egg(2.75, -0.15, 6.2, 0.6, 0.45, 1.8)));
  const slit = (x, y, z) => Math.max(Math.abs(x) - 0.1, 3 - z, y + 1.2);
  const whole = (x, y, z) => {
    let d = soft(skull(x, y, z), jawBody(x, y, z), 0.45);
    d = carve(d, gape(x, y, z), 0.2);
    d = carve(d, gullet(x, y, z), 0.4);
    d = carve(d, slit(x, y, z), 0.12);
    d = carve(d, hollows(x, y, z), 0.7);
    d = carve(d, scars(x, y, z), 0.2);
    d = carve(d, sockets(x, y, z), 0.3);
    d = carve(d, small(x, y, z), 0.2);
    return carve(d, nostrils(x, y, z), 0.15);
  };
  const bony = (x, y, z) => cells(x * 0.75 + 9, y * 0.75, z * 0.6).edge;
  const plates = (x, y, z) => {
    // Bony plates on top of the head, wrinkles round the mouth.
    const folds = Math.sin(y * 7 + Math.sin(z * 0.8) * 1.4) * smoothstep(-0.2, -2.2, y) * smoothstep(3, -3, z);
    return -smoothstep(0, 0.22, bony(x, y, z)) * 0.13 * smoothstep(0.2, 1.6, y) + folds * 0.05 + fbm(x * 1.6, y * 1.6, z * 1.2, 4) * 0.2;
  };
  s.flesh({
    field: whole, relief: (x, y, z) => whole(x, y, z) + plates(x, y, z), size: 0.27 / fine, reach: 1.9,
    min: [-5.4, -5.4, -9.4], max: [5.4, 5.4, 14.8],
    skin: (p) => {
      const j = smoothstep(0.35, -0.35, p[1] - lipLine(p[0], p[2])) * smoothstep(-4.4, -0.6, p[2]);
      const part = j * smoothstep(1.2, 5, p[2]);
      return [['jaw', j - part], [p[0] < 0 ? 'jawLeft' : 'jawRight', part], ...onSpine(p).map(([name, w]) => [name, w * (1 - j)])];
    },
    paint([x, y, z], n) {
      const inside = smoothstep(0.35, -0.1, Math.min(gullet(x, y, z), gape(x, y, z))) * smoothstep(3.6, 2.2, Math.abs(x));
      const wave = fbm(x * 0.5 + 3, y * 0.6, z * 0.35, 4);
      const veins = smoothstep(0.1, 0.0, Math.abs(noise(x * 1.3 + 4, y * 1.3, z * 0.8)));
      let color = mixed(mixed(PALLID, VEIN, veins * 0.6), MURK, smoothstep(-3.5, -1.9, y + wave * 1.6));
      color = mixed(color, ABYSS, smoothstep(-1.4, 0.8, y + wave * 1.8));
      color = mixed(color, INK, smoothstep(1.0, 2.8, y + wave));
      color = mixed(color, INK, smoothstep(0.1, 0.0, bony(x, y, z)) * smoothstep(0.4, 1.8, y));
      // Scar tissue stays pale; the eyes lie in black pits.
      color = mixed(color, PALLID, smoothstep(0.22, 0.02, scars(x, y, z)) * 0.55);
      const eye = Math.min(Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2]) - 0.7, Math.hypot(Math.abs(x) - EYELET[0], y - EYELET[1], z - EYELET[2]) - 0.35);
      color = mixed(color, INK, smoothstep(1.25, 0.55, eye));
      color = mixed(color, GUM, smoothstep(0.35, 0.05, Math.abs(gape(x, y, z))) * 0.75);
      color = mixed(color, mixed(GUM, CLOT, 0.55), inside);
      const deep = inside * smoothstep(3.5, -2, z);
      color = mixed(color, HEART, deep * 0.8);
      return { color, glow: deep * 0.6, kind: inside > 0.5 ? KIND.WET : KIND.SKIN };
    },
  });

  /** Sacs of light in the colour that says: aim here. */
  function organ(bone, field, min, max, size) {
    s.flesh({
      field, size: size / fine, reach: 0.8, min, max,
      skin: () => [[bone, 1]],
      paint: ([x, y, z]) => ({ color: mixed([0.34, 0.004, 0.1], [0.6, 0.02, 0.22], smoothstep(0.1, 0.6, noise(x * 1.4, y * 1.4, z * 1.4))), glow: 0.9, kind: KIND.ORGAN }),
    });
  }
  // Light wells up in the throat: a sac behind the tongue that swells before a breath.
  const sac = egg(0, -1.35, -0.6, 1.5, 1.05, 1.7);
  organ('throat', (x, y, z) => sac(x, y, z) + noise(x * 1.7, y * 1.7, z * 1.7) * 0.12, [-2.2, -3, -3], [2.2, 0.3, 1.8], 0.3);
  const licking = chain([[0, -2.2, 0.4, 0.6], [0, -2.2, 3.5, 0.42], [0, -2.1, 6.4, 0.24], [0, -1.95, 8.6, 0.06]], 0.1);
  s.flesh({
    field: (x, y, z) => licking(x * 0.7, y * 1.5 + 1.05, z), size: 0.24 / fine, reach: 0.6, min: [-1.6, -3.2, -0.6], max: [1.6, -1, 9.2],
    skin: ([, , z]) => along(['tongue0', 'tongue1', 'tongue2'], (z - 1) / 3),
    paint: ([x, , z]) => ({ color: mixed(CLOT, HEART, smoothstep(3.5, 0, z) * 0.7), glow: smoothstep(3, 0, z) * 0.45, kind: KIND.WET }),
  });

  /* ---------- teeth and thorns ---------- */
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const unit = (v) => v.map((c) => c / Math.hypot(...v));
  /** A curved cone. */
  function spike({ at, to, radius, bend = [0, 0, 0], bone, color = TOOTH, tip = color, rows = 5, columns = 5, glow = 0 }) {
    const axis = to.map((v, k) => v - at[k]);
    const side = unit(cross(axis, Math.abs(axis[1]) > Math.hypot(...axis) * 0.8 ? [1, 0, 0] : [0, 1, 0]));
    const up = unit(cross(side, axis));
    s.sheet({
      rows: grid(rows), columns: grid(columns), closed: true,
      at: (u, v) => {
        const r = radius * (1 - u) ** 0.8;
        return [0, 1, 2].map((k) => at[k] + axis[k] * u + bend[k] * u * u + (side[k] * Math.cos(v * TAU) + up[k] * Math.sin(v * TAU)) * r);
      },
      paint: (u) => ({ color: mixed(mixed(color, CLOT, smoothstep(0.3, 0, u) * 0.75), tip, u), glow: glow * u, thin: 0.35, kind: KIND.WET }),
      skin: () => [[bone, 1]],
    });
  }
  // Needles in several rows, no two alike, the longest reach far over the other lip.
  let chance = 11;
  const dice = () => (chance = (chance * 16807) % 2147483647) / 2147483647;
  for (const side of [-1, 1]) {
    const blade = side < 0 ? 'jawLeft' : 'jawRight';
    for (const [row, count] of [[0, 15], [1, 11], [2, 7]]) {
      for (let i = 0; i < count; i++) {
        const t = (i + dice() * 0.6) / count;
        const z = lerp(13.4, 0.2, t) - row * 0.5;
        const x = side * (0.42 + 1.95 * Math.sin(Math.min(1, t * 1.15 + 0.06) * Math.PI * 0.5)) * (1 - row * 0.2);
        const long = row ? 0.7 + dice() * 1.1 : (dice() < 0.36 ? 2.6 + dice() * 1.7 : 1.0 + dice() * 1.1) * (1 - 0.35 * t);
        if (row || dice() > 0.08) spike({ at: [x * 0.97, -0.45, z], to: [x * 1.06 + (dice() - 0.5) * 0.9, -1.0 - long, z + (dice() - 0.6) * 1.7], bend: [-side * 0.1, 0, -0.22 * long], radius: 0.1 + long * 0.042, bone: 'head' });
        const low = row ? 0.6 + dice() : (dice() < 0.36 ? 2.4 + dice() * 1.9 : 0.9 + dice()) * (1 - 0.35 * t);
        if (row || dice() > 0.08) spike({ at: [x * 0.9 + side * 0.08, -2.4, z - 0.3], to: [x * 1.12 + (dice() - 0.5) * 0.9, -1.75 + low, z + (dice() - 0.5) * 1.7], bend: [side * 0.12, 0, -0.2 * low], radius: 0.1 + low * 0.042, bone: z > 3 ? blade : 'jaw' });
      }
    }
    // Skin at the corner of the mouth, worn to strands; it stretches when the jaw drops.
    s.sheet({
      rows: grid(8), columns: grid(26), flip: side > 0,
      at: (u, v) => {
        const z = lerp(-2.6, 3.4, v);
        return [side * (2.62 - 0.05 * z + 0.12 * Math.sin(u * Math.PI)), lerp(-0.85, -2.1, u) - Math.max(0, 1.6 - z) * 0.2, z - Math.sin(u * Math.PI) * 1.7 * v];
      },
      paint: (u, v) => ({ color: mixed(mixed(GUM, VEIN, noise(u * 4, v * 9, side) * 0.5 + 0.4), PALLID, 0.18), thin: 0.9, kind: KIND.FIN, size: 11 / 255 }),
      skin: (u) => [['head', 1 - u], ['jaw', u]],
      keep: (u, v) => v < 0.35 || Math.abs(u - 0.5) > 0.42 - (1 - v) * 0.25 || Math.sin(v * 95) > 0.1,
    });
  }
  // A web holds the two blades of the jaw together.
  s.sheet({
    rows: grid(12), columns: grid(12),
    at: (u, v) => [lerp(-0.5, 0.5, v), -2.75 - 0.25 * Math.sin(v * Math.PI), lerp(2.4, 11.5, u) - Math.sin(v * Math.PI) * 2.4 * u],
    paint: (u, v) => ({ color: mixed(GUM, VEIN, noise(u * 9, v * 3, 2) * 0.5 + 0.5), thin: 0.9, kind: KIND.FIN, size: 5 / 255 }),
    skin: (u, v) => {
      const out = smoothstep(0, 0.3, u);
      return [['jaw', 1 - out], ['jawLeft', (1 - v) * out], ['jawRight', v * out]];
    },
  });

  // Two horns swept back from the brows, dead coral on them; one broke off long ago.
  const horn = chain([[2.0, 2.8, -0.4, 0.85], [3.1, 4.6, -3.4, 0.68], [3.7, 6.3, -7.2, 0.45], [3.5, 8.2, -10.8, 0.16]], 0.6);
  const twigs = blend(
    0.3,
    chain([[3.1, 4.6, -3.4, 0.5], [4.7, 6.2, -4.0, 0.32], [5.2, 7.7, -4.8, 0.12]], 0.3),
    chain([[3.6, 6.0, -6.6, 0.4], [5.0, 7.4, -7.8, 0.26], [5.4, 9.0, -8.6, 0.1]], 0.3),
    chain([[3.3, 5.2, -4.8, 0.4], [2.4, 6.9, -5.6, 0.24], [2.2, 8.0, -6.6, 0.1]], 0.3),
    chain([[2.4, 3.5, -1.4, 0.45], [3.5, 4.6, -0.8, 0.27], [3.8, 5.6, -0.9, 0.1]], 0.3),
  );
  s.flesh({
    field: (x, y, z) => {
      const d = soft(horn(Math.abs(x), y, z), twigs(Math.abs(x), y, z), 0.4) + noise(x * 2.4, y * 2.4, z * 2.4) * 0.09;
      return x < 0 ? Math.max(d, y - 5.6 - noise(x * 3, z * 3, 1) * 0.5) : d;
    },
    size: 0.26 / fine, reach: 0.7, min: [-6.2, 1.8, -11.6], max: [6.2, 9.6, 1],
    skin: () => [['head', 1]],
    paint: ([x, y, z]) => {
      const t = smoothstep(2.6, 9, y);
      const twig = smoothstep(0.35, -0.05, twigs(Math.abs(x), y, z) - horn(Math.abs(x), y, z));
      return { color: mixed(mixed(INK, WOOD, t), BLEACH, twig * 0.5 * t + smoothstep(0.75, 1, t) * 0.35), kind: KIND.CORAL };
    },
  });

  /* ---------- eyes ---------- */
  for (const side of [-1, 1]) {
    const S = side < 0 ? 'Left' : 'Right';
    for (const [name, at, radius, yaw] of [['eye', [side * EYE[0], EYE[1], EYE[2]], 0.8, 0.62], ['eyelet', [side * EYELET[0], EYELET[1], EYELET[2]], 0.4, 0.6]]) {
      s.bone(name + S, at, 'head', 'eyes');
      s.eye({ at, radius, look: [side * Math.sin(yaw), 0.05, Math.cos(yaw)], on: name + S, color: [0.62, 0.86, 0.1], glow: 1, detail: grid(name === 'eye' ? 14 : 9) });
      for (const [lid, way] of [['Up', 1], ['Low', -1]]) {
        const bone = s.bone(`${name}Lid${lid}${S}`, at, 'head');
        const out = side * yaw;
        s.sheet({
          rows: grid(6), columns: grid(16), flip: way < 0,
          at: (u, v) => {
            const a = lerp(way > 0 ? 0.24 : 0.5, 2.1, u) * way;
            const b = (v - 0.5) * Math.PI;
            const r = radius * 1.09 * (1 + 0.05 * smoothstep(0.25, 0, u));
            let [x, y, z] = [Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r, Math.cos(a) * Math.cos(b) * r];
            // They slant down towards the nose: it glowers.
            const slant = -side * 0.4;
            [x, y] = [x * Math.cos(slant) - y * Math.sin(slant), x * Math.sin(slant) + y * Math.cos(slant)];
            return [at[0] + x * Math.cos(out) + z * Math.sin(out), at[1] + y, at[2] - x * Math.sin(out) + z * Math.cos(out)];
          },
          paint: (u) => ({ color: mixed(mixed(GUM, INK, 0.45), INK, smoothstep(0, 0.22, u)), kind: KIND.SKIN }),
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
    const torn = (v) => 0.42 * smoothstep(0.1, 0.75, noise(v * 13 + side * 5, 2, 7)) + 0.16 * smoothstep(0, 0.6, noise(v * 41, side, 3));
    const place = (v, r) => [root[0] + side * Math.cos(angle(v)) * r, root[1] + Math.sin(angle(v)) * (r + 1.1), root[2] - 0.42 * r + (r / reach(v)) ** 2 * 1.6];
    s.sheet({
      rows: grid(20), columns: grid(54), flip: side > 0,
      at: (u, v) => {
        const point = Math.abs(Math.cos(v * RAYS * Math.PI)); // 1 on a ray
        const p = place(v, reach(v) * u * (1 - (0.24 + torn(v)) * (1 - point ** 3) * smoothstep(0.3, 1, u)));
        p[2] -= Math.sin(v * RAYS * TAU) * 0.08 * u;
        return p;
      },
      paint: (u, v) => {
        const veins = fbm(u * 5, v * 14, side * 3, 3);
        let color = mixed(CLOT, OXBLOOD, smoothstep(0.1, 0.5, u + veins * 0.25));
        color = mixed(color, INK, smoothstep(0.6, 1, u + veins * 0.3) * 0.9);
        color = mixed(color, INK, smoothstep(0.5, 0.9, Math.sin((u + veins * 0.05) * 21)) * smoothstep(0.2, 0.5, u) * 0.75);
        return { color, thin: 1, kind: KIND.FIN, size: RAYS / 255 };
      },
      skin: (u) => along(names, u * 2.6),
      keep: (u, v) => noise(u * 7, v * 26, side * 4 + 1) < 0.5 || u < 0.25, // holes
    });
    for (let i = 0; i <= RAYS; i++) {
      // Each ray runs out into a long thorn.
      const v = i / RAYS;
      spike({ at: place(v, reach(v) * 0.9), to: place(v, reach(v) * (1.2 + 0.22 * noise(i * 3.7, side, 1))), radius: 0.15, bone: names[2], color: INK, tip: BLEACH, rows: 5, columns: 5 });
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
        paint: (u) => ({ color: mixed(mixed(ABYSS, GUM, u * 1.4), MOON, smoothstep(0.85, 0.93, u)), glow: smoothstep(0.86, 0.94, u) * 0.9, thin: 0.5, kind: KIND.WET }),
        skin: (u) => along(bones, u * count),
      });
    }
  }

  // A lure on a long stalk, the one friendly light about it.
  const stalk = (u) => [Math.sin(u * 3) * 0.5, 3.1 + Math.sin(u * 2.75) * 4.4, 2.2 + u * 15.5];
  const lure = Array.from({ length: 5 }, (_, i) => s.bone(`lure${i}`, stalk(i / 5), i ? `lure${i - 1}` : 'head'));
  s.sheet({
    rows: grid(34), columns: grid(7), closed: true,
    at: (u, v) => {
      const c = stalk(u);
      const r = lerp(0.24, 0.06, Math.min(1, u * 1.15)) + 0.5 * Math.sqrt(Math.max(0, 1 - ((u - 0.955) / 0.045) ** 2));
      return [c[0] + Math.cos(v * TAU) * r, c[1] + Math.sin(v * TAU) * r, c[2] + Math.sin(v * TAU) * r * 0.3];
    },
    paint: (u) => ({ color: mixed(mixed(ABYSS, GUM, u), MOON, smoothstep(0.9, 0.93, u)), glow: smoothstep(0.9, 0.93, u), thin: 0.6, kind: KIND.WET }),
    skin: (u) => along(lure, u * 5),
  });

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
      const veins = smoothstep(0.12, 0, Math.abs(noise(x * 3, y * 3, u * 90)));
      let color = mixed(mixed(PALLID, VEIN, veins * 0.6), MURK, smoothstep(-0.8, -0.4, y + wave * 0.35));
      color = mixed(color, ABYSS, smoothstep(-0.35, 0.3, y + wave * 0.5));
      color = mixed(color, INK, smoothstep(0.45, 0.9, y + wave * 0.3));
      // Pale rings where something with suckers held on to it, and long scars.
      const { near } = cells(Math.abs(x) * 1.1 + (x > 0 ? 7 : 0), y * 1.6 + 5, u * 38);
      const zone = smoothstep(-0.55, -0.2, y) * smoothstep(0.95, 0.6, y) * smoothstep(0.05, 0.4, noise(u * 22, x > 0 ? 2 : 6, 4));
      color = mixed(color, PALLID, smoothstep(0.1, 0.05, Math.abs(near - 0.27)) * zone * 0.35);
      color = mixed(color, PALLID, smoothstep(0.06, 0.015, Math.abs(noise(u * 46 + y * 2.5, x > 0 ? 1 : 9, 5))) * zone * 0.4);
      return { color, kind: KIND.SCALES };
    },
    ao: (u, v) => 0.72 + 0.28 * smoothstep(-1, 0.4, Math.cos(v * TAU)),
    skin: (u, v, p) => onSpine(p),
  });

  // A sail runs down the whole back on thorny rays.
  const SAIL_RAYS = 60;
  const sailHeight = (u) => 0.9 + 0.5 * noise(u * 70, 1, 1) + 2.6 * smoothstep(0, 0.1, u) * smoothstep(0.62, 0.2, u) + 1.7 * smoothstep(0.6, 0.86, u) * smoothstep(1, 0.93, u);
  s.sheet({
    rows: grid(5), columns: grid(300),
    at: (h, v) => {
      const u = lerp(0.03, 0.985, v);
      const point = Math.abs(Math.cos(v * SAIL_RAYS * Math.PI));
      const tall = sailHeight(u) * h * (0.4 + 0.75 * point ** 3 + 0.3 * noise(v * 57, 3, 3));
      return [Math.sin(v * SAIL_RAYS * TAU) * 0.05 * h, girth(u)[1] * 1.02 + tall - 0.1, bodyZ(u) - tall * 0.55];
    },
    paint: (h, v) => {
      const veins = fbm(h * 3, v * 90, 5, 2);
      const color = mixed(INK, OXBLOOD, smoothstep(0.1, 0.6, h + veins * 0.3) * 0.7);
      return { color: mixed(color, INK, smoothstep(0.7, 1, h + veins * 0.2)), thin: 1, kind: KIND.FIN, size: SAIL_RAYS / 255 };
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
      at: (u, v) => place(lerp(...angles, v), reach(v) * u * (1 - (0.2 + 0.4 * smoothstep(0, 0.7, noise(v * 11 + root[2], 1, 5))) * (1 - Math.abs(Math.cos(v * rays * Math.PI)) ** 3) * smoothstep(0.3, 1, u))),
      paint: (u, v) => {
        const veins = fbm(u * 5, v * 12, 7, 3);
        let color = mixed(ABYSS, CLOT, smoothstep(0, 0.35, u + veins * 0.2));
        color = mixed(color, OXBLOOD, smoothstep(0.3, 0.7, u + veins * 0.25) * 0.8);
        color = mixed(color, INK, smoothstep(0.75, 1.02, u + veins * 0.2));
        color = mixed(color, INK, smoothstep(0.55, 0.9, Math.sin((u + veins * 0.06) * 19)) * smoothstep(0.2, 0.4, u) * 0.6);
        return { color, thin: 1, kind: KIND.FIN, size: rays / 255 };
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
  for (const [i, at] of HEARTS.map((point) => point - 1).entries()) {
    const z = -NECK - at * SPACING;
    const [rx, ry] = girth(-z / LENGTH);
    const name = s.bone(`heart${i}`, [0, 0, z], `spine${at}`, `heart${i}`);
    const sacs = blend(0.6, egg(rx * 0.9, -ry * 0.1, z, 1.1, 1.7, 2.1), egg(rx * 0.86, -ry * 0.1 + 1.2, z - 1.7, 0.8, 0.9, 1), egg(rx * 0.82, -ry * 0.1 - 1.4, z + 1.5, 0.8, 0.9, 1));
    organ(name, mirrored(sacs), [-rx - 2, -4, z - 3.6], [rx + 2, 4, z + 3.4], 0.36);
  }

  /* ---------- the dead reef on its back ---------- */
  let seed = 7;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const PALETTES = [[INK, BLEACH], [WOOD, BLEACH], [ABYSS, [0.26, 0.29, 0.26]], [INK, [0.33, 0.3, 0.24]]];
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
  /** Snapped off at some height. */
  const broken = (shape, top) => (x, y, z) => Math.max(shape(x, y, z), y - top - noise(x * 1.7, z * 1.7, 2) * 0.6);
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
      field: broken(CORALS[i % 3](base, size, lean), base[1] + size * (0.9 + rng() * 0.8)), size: (0.19 * size) / fine, reach: 0.6 * size,
      min: [base[0] - span, base[1] - size * 0.8, z - span], max: [base[0] + span, base[1] + size * 2.6, z + span],
      skin: () => along(SPINE, at),
      paint: ([x, y, w]) => ({ color: mixed(dark, bright, smoothstep(0, size * 1.7, y - base[1] + noise(x * 2, y * 2, w * 2) * 0.4)), kind: KIND.CORAL }),
    });
  }

  /* ---------- what is left of ships ---------- */
  /** A point on the hide: `at` along the spine, `lean` from the ridge, `up` above the skin. */
  const hide = (at, lean, up = 0) => {
    const z = -NECK - at * SPACING;
    const [rx, ry] = girth(-z / LENGTH);
    return [Math.sin(lean) * (rx + up), Math.cos(lean) * (ry + up), z];
  };
  function timber(at, ends, radius, color = WOOD, bone = Math.floor(at)) {
    s.sheet({
      rows: grid(8), columns: grid(7), closed: true,
      at: (u, v) => {
        const r = radius * (1 - 0.35 * u) * (u > 0.999 ? 0.3 : 1) * (1 + 0.12 * noise(u * 9, v * 5, at));
        return [0, 1, 2].map((k) => lerp(ends[0][k], ends[1][k], u) + [Math.cos(v * TAU) * r, 0, Math.sin(v * TAU) * r][k]);
      },
      paint: (u, v) => ({ color: mixed(color, BLEACH, 0.12 + 0.3 * noise(u * 14, v * 6, at)), kind: KIND.CORAL }),
      skin: () => [[SPINE[bone], 1]],
    });
  }
  const rag = (at, corners) => s.sheet({
    rows: grid(9), columns: grid(9),
    at: (u, v) => [0, 1, 2].map((k) => lerp(lerp(corners[0][k], corners[1][k], v), lerp(corners[2][k], corners[3][k], v), u * (1 - 0.3 * Math.abs(noise(v * 9, at, 1)))) + (k === 0 ? Math.sin(v * 5 + u * 3) * 0.5 * u : 0)),
    paint: (u, v) => ({ color: mixed([0.13, 0.13, 0.11], INK, 0.5 * u + noise(u * 5, v * 5, at) * 0.4), thin: 0.8, kind: KIND.WET }),
    skin: () => [[SPINE[Math.floor(at)], 1]],
    keep: (u, v) => noise(u * 6, v * 6, at) < 0.35,
  });
  for (const [at, lean, tilt, tall] of [[7.4, 0.35, 0.75, 13], [16.5, -0.4, -0.55, 11], [26.4, 0.2, 0.9, 8]]) {
    const foot = hide(at, lean, -1);
    const tip = (h, off = 0) => [foot[0] + Math.sin(tilt) * h * 0.9 - Math.cos(tilt) * off, foot[1] + Math.cos(tilt) * h + Math.sin(tilt) * off, foot[2] - h * 0.42];
    timber(at, [foot, tip(tall)], 0.42);
    timber(at, [tip(tall * 0.72, -3.4), tip(tall * 0.66, 3.9)], 0.2);
    timber(at, [tip(tall * 0.45, 2.2), tip(tall * 0.49, -2.6)], 0.2);
    rag(at, [tip(tall * 0.72, -3.1), tip(tall * 0.67, 2.6), tip(tall * 0.45, -2.2), tip(tall * 0.4, 1.8)]);
  }
  // The ribs of a hull that broke over its back.
  for (let i = 0; i < 6; i++) {
    const at = 10.6 + i * 0.42;
    timber(at, [hide(at, 0.95, -0.5), hide(at + 0.1, 0.8 - i * 0.03, 4.4 - Math.abs(i - 2) * 0.6)], 0.26);
  }
  // An anchor chain wound round it, and the anchor hanging from its flank.
  const LINKS = Math.round(64 * Math.sqrt(fine));
  const wound = (t) => hide(11.8 + t * 5.6, 1.9 + t * 13, 0.32);
  for (let i = 0; i < LINKS; i++) {
    const c = wound(i / LINKS);
    const next = wound((i + 1) / LINKS);
    const f = unit(next.map((v, k) => v - c[k]));
    const out = unit([c[0], c[1], 0]);
    const across = i % 2 ? out : unit(cross(f, out));
    const flat = unit(cross(f, across));
    const half = Math.hypot(...next.map((v, k) => v - c[k])) * 0.72;
    s.sheet({
      rows: grid(10), columns: grid(5), closed: true,
      at: (u, v) => {
        const [a, b] = [u * TAU, v * TAU];
        const ring = 0.36 + Math.cos(b) * 0.13;
        return [0, 1, 2].map((k) => c[k] + f[k] * Math.cos(a) * (ring + half - 0.36) + across[k] * Math.sin(a) * ring + flat[k] * Math.sin(b) * 0.13);
      },
      paint: (u, v) => ({ color: mixed(RUST, INK, noise(u * 5, v * 3, i) * 0.5 + 0.4), kind: KIND.CORAL }),
      skin: (u, v, p) => along(SPINE, spineAt(p[2])),
    });
  }
  const [ax, ay, az] = hide(12, 1.75, 0.6);
  const iron = blend(
    0.12,
    limb([ax, ay + 1.6, az], [ax + 0.3, ay - 3.8, az], 0.26, 0.34),
    limb([ax, ay + 0.9, az - 1.9], [ax, ay + 0.9, az + 1.9], 0.2, 0.2),
    chain([[ax + 0.5, ay - 2.2, az - 2.9, 0.12], [ax + 0.35, ay - 3.4, az - 1.9, 0.3], [ax + 0.3, ay - 4, az, 0.4], [ax + 0.35, ay - 3.4, az + 1.9, 0.3], [ax + 0.5, ay - 2.2, az + 2.9, 0.12]], 0.2),
    egg(ax + 0.45, ay - 2.6, az - 2.7, 0.18, 0.75, 0.55), egg(ax + 0.45, ay - 2.6, az + 2.7, 0.18, 0.75, 0.55),
  );
  s.flesh({
    field: (x, y, z) => iron(x, y, z) + noise(x * 3, y * 3, z * 3) * 0.05, size: 0.17 / fine, reach: 0.5,
    min: [ax - 0.8, ay - 5, az - 3.7], max: [ax + 1.4, ay + 2.2, az + 3.7],
    skin: () => [[SPINE[12], 1]],
    paint: ([x, y, z]) => ({ color: mixed(RUST, INK, noise(x, y, z) * 0.5 + 0.3), kind: KIND.CORAL }),
  });
  return s;
}
