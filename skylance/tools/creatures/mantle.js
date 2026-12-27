/**
 * The Mantle: thirty-eight metres from tip to tip, older than the lamps. It is met
 * from below, so its face is there: a maw across the whole head, cold eyes in
 * rows, and under shells of horn the places that lightning opens.
 * It is sculpted lying flat; the game holds it with its nose lifted by PITCH.
 */
import { lerp, smoothstep } from '../../src/core/math.js';
import { ball, blend, cells, egg, fbm, limb, mirrored, noise } from './field.js';
import { lids, mixed, petals, thorn } from './kit.js';
import { edges, manta, whip } from './manta.js';
import { KIND, createSculpture } from './sculpt.js';

const PITCH = 0.5;
const SLATE = [0.02, 0.024, 0.034];
const STORM = [0.085, 0.095, 0.12];
const BELLY = [0.24, 0.22, 0.21];
const SCAR = [0.4, 0.34, 0.31];
const INK = [0.005, 0.005, 0.009];
const HORN = [0.05, 0.043, 0.042];
const BONE = [0.55, 0.48, 0.36];
const GUM = [0.2, 0.02, 0.035];
const HEART = [1, 0.06, 0.42];
const HALF = 19;
const LONG = 25;
/** From where the rules have it to where it rests while it lies flat. */
const flat = ([x, y, z]) => [x, y * Math.cos(PITCH) - z * Math.sin(PITCH), y * Math.sin(PITCH) + z * Math.cos(PITCH)];
/** Eyes: x, y, radius. Four on each side of the mouth. */
const SOCKETS = [[4.9, -2.0, 0.72], [6.5, -1.9, 0.5], [3.3, -1.7, 0.42], [7.5, -2.5, 0.34]];

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  const maw = flat([0, -2.6, 6.5]);
  const vents = { Left: flat([-9, -1.6, 3]), Right: flat([9, -1.6, 3]) };
  // The mouth: a slot that sinks at both ends.
  const line = (x) => -3.55 - 0.05 * x * x;
  const grin = (x, y, z) => Math.max(Math.abs(y - line(x)) - 1.2 * (1 - (x / 5.4) ** 2), Math.abs(x) - 5.2, 5.5 - z);
  const extra = blend(1.3, egg(0, -1.6, 2.5, 6.6, 3.3, 8.2), egg(0, -4, 5.6, 5, 2.4, 4.4),
    mirrored(limb([5, -1.2, 8.5], [8.6, 0.2, 12.6], 1.5, 0.8)), mirrored(limb([8.6, 0.2, 12.6], [10.2, -2.6, 18.6], 0.8, 0.06)),
    // Brows over the eyes, cheekbones under them.
    mirrored(limb([3.4, -1.3, 9.9], [8.8, -1.2, 3.5], 0.6, 0.9)), mirrored(limb([5.4, -4.4, 6.5], [8.6, -2.9, 3.2], 0.5, 0.6)));
  const EYES = SOCKETS.map(([x, y, r]) => {
    let z = 16;
    while (extra(x, y, z) > 0 && z > 0) z -= 0.05;
    return [x, y, z - r * 0.25, r];
  });
  const hollow = [...EYES.map(([x, y, z, r]) => ball(x, y, z, r * 1.25))];
  const pits = [vents.Right].map(([x, y, z]) => ball(x, y - 0.4, z, 2.2))[0];
  const cut = (x, y, z) => Math.min(grin(x, y, z), pits(Math.abs(x), y, z), ...hollow.map((h) => h(Math.abs(x), y, z)));
  const slits = (x, z) => Math.max(...[0, 1, 2, 3, 4].map((i) => smoothstep(0.34, 0.08, Math.abs(z + 1.2 + i * 1.25 + 0.3 * Math.abs(Math.abs(x) - 4))))) * smoothstep(2.2, 2.8, Math.abs(x)) * smoothstep(6.4, 5.6, Math.abs(x));
  manta(s, {
    half: HALF, long: LONG, thick: 2.5, size: 0.42 / fine, relief: 0.24, extra, cut,
    paint: ([x, y, z], n, a) => {
      const wave = fbm(x * 0.35, y * 0.4, z * 0.35, 4);
      const under = smoothstep(0.15, -0.3, n[1]);
      const crack = cells(x * 0.4, 0, z * 0.4);
      const plate = smoothstep(0.02, 0.12, crack.edge);
      let color = mixed(mixed(HORN, STORM, plate * (0.4 + wave)), mixed(BELLY, SLATE, smoothstep(0.1, 0.62, a + wave * 0.7)), under);
      // Long pale scars, as from claws much larger than itself.
      const claw = Math.max(0, ...[0, 1, 2].map((i) => smoothstep(0.24, 0.05, Math.abs(z - 0.55 * x + 3.6 + i * 1.6 + 0.5 * noise(x * 0.5, i, 1))) * smoothstep(-15, -12, x) * smoothstep(0.5, -3, x)));
      color = mixed(color, SCAR, claw * under * 0.8);
      const veins = smoothstep(0.09, 0.025, cells(x * 0.19 + wave * 0.6, 3, z * 0.15).edge) * smoothstep(0.2, 0.45, a);
      color = mixed(color, [0.55, 0.65, 1], veins * 0.4);
      const gill = slits(x, z) * under;
      const gullet = smoothstep(0.35, -0.05, grin(x, y, z));
      color = mixed(mixed(color, INK, gill), mixed(GUM, INK, smoothstep(8, 6, z)), gullet);
      return { color, glow: Math.max(veins * 0.45 * (1 - gullet), gill * smoothstep(0.7, 1, gill) * 0.1), thin: smoothstep(0.4, 1, a) * 0.5, kind: gullet > 0.5 ? KIND.WET : KIND.SKIN };
    },
  });
  // Teeth like stalactites, in two rows, none like the other.
  for (let i = 0; i < 34; i++) {
    const x = lerp(-4.8, 4.7, (i >> 1) / 16) + (i % 2 ? 0.28 : 0);
    const open = 1.2 * (1 - (x / 5.4) ** 2);
    const up = i % 2 ? 1 : -1;
    // How far forward the lips reach at this x.
    const z = 5.6 + 4.1 * Math.sqrt(Math.max(0, 1 - (x / 6.6) ** 2)) - 0.45;
    const long = open * (0.9 + 1.3 * Math.abs(Math.sin(i * 2.3)) ** 2);
    thorn(s, { at: [x, line(x) + up * (open + 0.25), z], to: [x + 0.25 * Math.sin(i * 4.1), line(x) + up * (open - long), z + 0.35], bend: [0, 0, 0.12], radius: 0.24, bone: 'body', color: BONE, tip: [0.72, 0.68, 0.55], rows: grid(4), columns: grid(6), kind: KIND.WET });
  }
  for (const [side, S] of [[-1, 'Left'], [1, 'Right']]) {
    EYES.forEach(([x, y, z, r], i) => {
      const at = [side * x, y, z];
      const yaw = side * (0.35 + 0.1 * i);
      s.bone(`eye${S}${i}`, at, 'body', 'eyes');
      s.eye({ at, radius: r, look: [Math.sin(yaw), -0.25, Math.cos(yaw)], on: `eye${S}${i}`, color: [0.78, 0.7, 0.35], glow: 0.8, detail: grid(12) });
      lids(s, { eye: `eye${S}${i}`, at, radius: r, yaw, parent: 'body', color: SLATE, rows: grid(6), columns: grid(14), open: 0.45 });
    });
    for (let i = 0; i < 13; i++) { // hooks along the wings
      const a = 0.42 + i * 0.043;
      const z = edges(a, LONG)[0];
      thorn(s, { at: [side * a * HALF, 0, z - 0.4], to: [side * (a * HALF + 0.5), -0.2, z + 1.5 * (1.1 - a)], bend: [side * 0.12, -0.12, 0], radius: 0.28, bone: `wing${S}${a < 0.51 ? 1 : a < 0.72 ? 2 : 3}`, color: HORN, tip: BONE, rows: grid(5), columns: grid(6) });
    }
    organ(s, `vent${S}`, vents[S], 2.1, 5, fine);
  }
  organ(s, 'maw', [maw[0], maw[1] - 0.9, maw[2] - 2.6], 2.4, 6, fine);
  for (let i = 0; i < 40; i++) { // what has grown on it in all those years
    const a = i * 2.39996;
    const [x, z] = [Math.cos(a) * (4 + (i % 9) * 1.15), -3.5 + Math.sin(a) * (3 + (i % 5))];
    thorn(s, { at: [x, 1.2, z], to: [x * 1.04, 3.1 + (i % 4) * 0.5, z - 0.9], radius: 0.42, bone: 'body', color: HORN, tip: [0.12, 0.11, 0.1], rows: 3 });
  }
  const tail = whip(s, { from: [0, -0.4, -9.4], long: 34, radius: 1.05, joints: 8, color: SLATE, tip: HORN, rows: grid(80), columns: grid(12) });
  for (let i = 0; i < 26; i++) thorn(s, { at: [0, 0.35 - i * 0.02, -10.5 - i * 1.15], to: [0, 1.9 - i * 0.045, -12 - i * 1.15], radius: 0.3 - i * 0.007, bone: tail[Math.min(7, Math.round((i * 1.15 + 1) / 4.25))], color: HORN, tip: BONE });
  return s;
}

function organ(s, name, at, r, n, fine) {
  const dir = [0, -Math.cos(PITCH + 0.35), Math.sin(PITCH + 0.35)];
  s.bone(name, at, 'body', name);
  s.flesh({
    field: (x, y, z) => ball(...at, r * 0.86)(x, y, z) + noise(x * 1.5, y * 1.5, z * 1.5) * 0.16, size: 0.28 / fine, reach: 0.6,
    min: at.map((c) => c - r - 0.4), max: at.map((c) => c + r + 0.4), skin: () => [[name, 1]], paint: () => ({ color: HEART, glow: 0.95, kind: KIND.ORGAN }),
  });
  petals(s, { name, at, radius: r, dir, n, parent: 'body', color: HORN, tip: [0.2, 0.17, 0.14], rows: Math.max(4, Math.round(9 * fine)), columns: Math.max(4, Math.round(8 * fine)) });
}
