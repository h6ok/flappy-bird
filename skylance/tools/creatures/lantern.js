/** Lantern: a hollow bell on the wind, ribs round a thread of trapped lightning. Its folds look like a face that sleeps. */
import { lerp, smoothstep } from '../../src/core/math.js';
import { fbm, noise } from './field.js';
import { TAU, mixed, tube } from './kit.js';
import { KIND, along, createSculpture } from './sculpt.js';

const SMOKE = [0.1, 0.11, 0.17];
const ASH = [0.34, 0.33, 0.4];
const INK = [0.006, 0.006, 0.012];
const SPARK = [0.72, 0.78, 1];
const RIBS = 7;

export default function sculpt(fine = 1) {
  const s = createSculpture();
  const grid = (n) => Math.max(3, Math.round(n * fine));
  s.bone('bell', [0, 0, 0]);
  const hem = Array.from({ length: RIBS }, (_, k) => s.bone(`hem${k}`, [Math.sin((k / RIBS) * TAU) * 1.2, -0.9, Math.cos((k / RIBS) * TAU) * 1.2], 'bell'));
  const around = (v) => { const t = v * RIBS; const i = Math.floor(t); const f = smoothstep(0, 1, t - i); return [[hem[i % RIBS], 1 - f], [hem[(i + 1) % RIBS], f]]; };
  // Tall like a skull, drawn in under the brow, open below.
  const shape = (u) => [Math.sin(Math.min(1, u * 1.9) * Math.PI * 0.5) * lerp(1.75, 1.15, smoothstep(0.45, 0.85, u)) + 0.3 * smoothstep(0.88, 1, u), lerp(2, -1.5, u ** 0.85)];
  const hollow = (u, v) => { // two sockets and a gap between them, turned to the ship
    const a = (((v + 0.5) % 1) - 0.5) * TAU;
    const eye = Math.hypot((Math.abs(a) - 0.42) / 0.27, (u - 0.52 + 0.12 * Math.abs(a)) / 0.1);
    const nose = Math.hypot(a / 0.12, (u - 0.68) / 0.07);
    return smoothstep(1.15, 0.75, Math.min(eye, nose));
  };
  const point = (u, v, inner) => {
    const [r0, y] = shape(u);
    const a = v * TAU;
    const rib = Math.abs(Math.cos(v * RIBS * Math.PI)) ** 5;
    const r = r0 * (1 - 0.1 * (1 - rib) * smoothstep(0.1, 0.4, u)) * (1 - 0.16 * hollow(u, v)) - inner * 0.12 + 0.05 * noise(u * 6, Math.sin(a) * 3, Math.cos(a) * 3);
    const torn = smoothstep(0.86, 1, u) * (0.45 * noise(v * 40, 1, 2) - 0.2);
    return [Math.sin(a) * r, y + torn, Math.cos(a) * r];
  };
  for (const inner of [0, 1]) s.sheet({
    rows: grid(26), columns: grid(70), closed: true, flip: inner > 0, at: (u, v) => point(u, v, inner),
    paint: (u, v) => {
      const a = v * TAU;
      const rib = Math.abs(Math.cos(v * RIBS * Math.PI)) ** 9;
      const veil = fbm(u * 5, Math.sin(a) * 2.5, Math.cos(a) * 2.5, 3);
      const dark = hollow(u, v);
      const seam = smoothstep(0.04, 0.005, Math.abs(fbm(u * 3 + 5, Math.sin(a) * 2, Math.cos(a) * 2, 3))) * (1 - dark);
      let color = mixed(mixed(SMOKE, ASH, 0.3 + veil + 0.5 * rib), INK, dark);
      color = mixed(color, SPARK, seam * 0.7);
      return { color, glow: Math.max(seam * 0.45, 0.1 * (1 - dark)), thin: 0.9 * (1 - dark * 0.8), kind: KIND.FIN, size: RIBS / 255 };
    },
    skin: (u, v) => { const k = smoothstep(0.6, 1, u); return [['bell', 1 - k], ...around(v).map(([n, w]) => [n, w * k])]; },
  });
  // The charge: a crooked thread that hangs through the bell and out below it.
  s.bone('spark', [0, 0.4, 0], 'bell', 'spark');
  for (let k = 0; k < 4; k++) tube(s, {
    rows: grid(20), columns: 4, spot: (u) => [0.4 * noise(u * 7, k, 1) + 0.15 * Math.sin(k * 2 + u * 4), 1.6 - u * (k ? 2.6 : 3.8), 0.4 * noise(u * 7, k, 5)],
    radius: (u) => (k ? 0.045 : 0.085) * (1 - 0.6 * u), paint: () => ({ color: SPARK, glow: 0.95, kind: KIND.WET }), skin: () => [['spark', 1]],
  });
  for (let k = 0; k < RIBS; k++) {
    const a = ((k + 0.5) / RIBS) * TAU;
    const long = 3.4 + 2.2 * Math.abs(Math.sin(k * 2.7));
    const names = [0, 1, 2].map((i) => s.bone(`rag${k}_${i}`, [Math.sin(a) * 1.3, -1.3 - i * long * 0.36, Math.cos(a) * 1.3], i ? `rag${k}_${i - 1}` : hem[k]));
    s.sheet({
      rows: grid(22), columns: 3,
      at: (u, v) => { const w = (0.22 * (1 - u) + 0.03) * (v - 0.5) * 2 * (0.7 + 0.5 * Math.abs(Math.sin(u * 19 + k))); return [Math.sin(a) * 1.3 + Math.cos(a) * w, -1.25 - u * long, Math.cos(a) * 1.3 - Math.sin(a) * w + 0.1 * Math.sin(u * 9 + k)]; },
      paint: (u) => ({ color: mixed(ASH, INK, u), glow: 0.3 * smoothstep(0.9, 1, u), thin: 0.8, kind: KIND.WET }), skin: (u) => along(names, u * 2.7),
    });
  }
  return s;
}
