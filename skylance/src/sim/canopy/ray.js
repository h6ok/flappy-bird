/**
 * Rays: broad, slow, heavy. They glide in from one side, bank, and take a long
 * look; then each passes close over the ship, and the wake of its wings throws
 * the ship aside.
 */
import { clamp, damp, lerp, smoothstep } from '../../core/math.js';
import { cry, fireShot, warn } from '../core.js';
import { gust } from './wind.js';

const GLIDE = 5.2;
const PASS = 1.7;

export const RAY = {
  hp: 7,
  radius: 3.4,
  score: 450,
  living: 'storm',
  keep: true,
  fireEvery: 2.6,
  telegraph: 0.8,
  fire(e, state) {
    for (const s of [-1, 1]) fireShot(state, { x: e.x + s * 3, y: e.y - 0.5, z: e.z + 2 }, { offsetX: s * 2.4, spread: 0.8, kind: 'spark' });
  },
  create(e) {
    Object.assign(e, { ahead: 118, bank: 0, dive: 0, mode: 'glide', aim: null, passed: false });
    e.x = 70 * e.side;
    e.y = 17;
  },
  update(e, state, dt) {
    const { player } = state;
    const t = e.t - e.delay;
    const before = e.x;
    if (t < GLIDE) {
      const u = clamp(t / GLIDE, 0, 1);
      e.harmless = true;
      const x = e.side * (lerp(62, -20, smoothstep(0, 1, u)) + Math.sin(u * 5) * 6);
      e.x = t < 0 ? 70 * e.side : damp(e.x, x, 5, dt);
      e.y = damp(e.y, 11 + e.baseY + Math.sin(t * 1.2 + e.phase) * 2.5, 2, dt);
      e.ahead = damp(e.ahead, 72 + e.phase * 9, 1.4, dt);
    } else {
      const wait = 1.25 * state.tuning.warning;
      const s = t - GLIDE;
      if (!e.aim) {
        const { x, y } = player;
        e.mode = 'pass';
        e.aim = { x, y, x0: e.x, y0: e.y, ahead0: e.ahead };
        warn(state, 'dash', { x, y, hw: 4.4, hh: 2.2, ahead: 28, t: wait + PASS * 0.7 });
        cry(state, e, 'threat');
      }
      e.telegraph = clamp(s / wait, 0, 1);
      e.fireIn = Math.max(e.fireIn, 1);
      if (s < wait) {
        e.x = damp(e.x, lerp(e.aim.x0, e.aim.x, 0.7), 3, dt);
        e.y = damp(e.y, 14, 2.5, dt);
        e.ahead = damp(e.ahead, 74, 2, dt);
        Object.assign(e.aim, { sx: e.x, sy: e.y, sa: e.ahead });
      } else {
        const u = (s - wait) / PASS;
        e.harmless = false;
        e.dive = smoothstep(0, 0.25, u);
        e.x = lerp(e.aim.sx, e.aim.x, smoothstep(0, 1, u));
        // Down to the ship and up over the lens.
        e.y = lerp(e.aim.sy, e.aim.y, smoothstep(0, 0.9, u)) + Math.max(0, u - 0.94) * 90;
        e.ahead = lerp(e.aim.sa, 0, u * (0.55 + 0.45 * u));
        if (!e.passed && u > 0.9) {
          e.passed = true;
          gust(state, player.x >= e.x ? 0.95 : -0.95, 0, 0.8);
        }
        if (e.ahead < -14 || u > 1.5) e.done = true;
      }
    }
    e.bank = damp(e.bank, dt > 0 ? clamp((e.x - before) / dt / 26, -1, 1) : 0, 4, dt);
    e.z = player.z - e.ahead;
  },
};
