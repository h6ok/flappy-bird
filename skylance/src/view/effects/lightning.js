/**
 * Strikes of lightning. `leader { id, x, y, z, seconds }` announces one: a glow
 * gathers above and at the foot, and a thin thread of light feels its way down.
 * `strike { id, x, y, z, radius }` lets it hit; the same `id` keeps the path.
 * `top` is the height it comes from. A strike works without a leader, too.
 */
import { drawArc, jitter } from './arcs.js';
import { BEAM } from './beams.js';
import { COLOR, LOOK } from './styles.js';
import { prefersReducedMotion, random, smoothstep } from './timing.js';

const SLOTS = 4;
const POINTS = 12;
const FORKS = 3;
const AFTERGLOW = 0.55; // seconds
/** Brightness of a strike that comes too soon after the last flash: a thread, not a flash. */
const TOO_SOON = 0.3;
/** Metres above the foot that a strike comes from, unless the event says so. */
const HEIGHT = 30;

export function createLightning(particles, beams, flashes, { sparks }) {
  const { spawn } = particles;
  const slots = Array.from({ length: SLOTS }, () => ({
    id: null, busy: false, age: 0, seconds: 0, since: -1, ring: 0, x: 0, y: 0, z: 0, top: 0, radius: 0, seed: 0, dim: 1, path: new Float32Array(POINTS * 3),
  }));
  let count = 0;

  /** @returns the slot, the oldest one if all are in use */
  function open({ id, x, y = 0, z, top = y + HEIGHT, seconds = 0.9 }) {
    let slot = slots[0];
    for (const s of slots) {
      if (!s.busy) { slot = s; break; }
      if (s.age > slot.age) slot = s;
    }
    Object.assign(slot, { id, busy: true, age: 0, seconds, since: -1, ring: 0, x, y, z, top, seed: ++count * 17.3 });
    for (let i = 0; i < POINTS; i++) {
      const t = i / (POINTS - 1); // 0 above, 1 at the foot
      const loose = Math.sin(Math.min(1, (1 - t) * 1.4) * Math.PI * 0.5);
      slot.path[i * 3] = x + loose * (jitter(slot.seed + i) * 1.7 + jitter(slot.seed + 50) * 7 * (1 - t));
      slot.path[i * 3 + 1] = top + (y - top) * t;
      slot.path[i * 3 + 2] = z + loose * jitter(slot.seed + i + 30) * 1.4;
    }
    return slot;
  }

  /** The path from above down to the share `reach` of it. */
  function drawPath({ path }, reach, width, color, strength) {
    const end = reach * (POINTS - 1);
    for (let i = 0; i < end; i++) {
      const to = Math.min(i + 1, end);
      const n = Math.min(Math.floor(to), POINTS - 2);
      const f = to - n;
      const a = i * 3;
      const b = n * 3;
      const at = (k) => path[b + k] + (path[b + 3 + k] - path[b + k]) * f;
      beams.add(BEAM.GLOW, path[a], path[a + 1], path[a + 2], width, at(0), at(1), at(2), width, color, strength);
    }
  }

  function drawForks({ path, seed, top, y }, width, strength) {
    const length = (top - y) * 0.2;
    for (let f = 0; f < FORKS; f++) {
      const from = (2 + f * 3) * 3;
      const side = jitter(seed + f * 9) > 0 ? 1 : -1;
      const reach = length * (1 + 0.5 * jitter(seed + f * 4));
      drawArc(beams, path[from], path[from + 1], path[from + 2], path[from] + side * reach, path[from + 1] - reach, path[from + 2], seed + f * 11, width, strength, COLOR.bolt);
    }
  }

  function announce(s, dt) {
    const k = Math.min(1, s.age / s.seconds);
    const { path, x, y, z } = s;
    beams.glow(path[0], path[1], path[2], 3 + k * 4, COLOR.volt, 0.3 + k * 0.5);
    beams.glow(x, y + 0.4, z, 0.9 + k * 1.8, COLOR.volt, 0.5 + k * 0.5);
    drawPath(s, k ** 0.7 * 0.9, 0.3, COLOR.volt, 0.2 + k * 0.2);
    drawPath(s, k ** 0.7 * 0.9, 0.11, COLOR.bolt, 0.6 + k * 0.4);
    // Threads that reach up to meet it.
    const rise = smoothstep(0.45, 1, k) * 3.4;
    if (rise > 0.1) for (let i = 0; i < 2; i++) drawArc(beams, x, y + 0.2, z, x + jitter(s.seed + i) * 1.6, y + rise, z, s.seed + i * 5 + Math.floor(s.age * 9), 0.05, 0.7);
    // Rings that come faster and faster mark the spot.
    s.ring -= dt;
    if (s.ring <= 0) {
      s.ring = 0.34 - k * 0.2;
      spawn(LOOK.ripple, x, y + 0.5, z, 0, 0, 0, 0.8 + k * 0.6, 0.9, COLOR.volt);
    }
    if (Math.random() < dt * 40) {
      const a = random(0, Math.PI * 2);
      const r = random(2, 4.5);
      spawn(LOOK.charge, x + Math.cos(a) * r, y + 0.4 + Math.abs(Math.sin(a)) * r, z, -Math.cos(a) * r * 2, -Math.abs(Math.sin(a)) * r * 2, 0, random(0.7, 1.3));
    }
  }

  return {
    leader(event) {
      open(event);
    },
    strike(event, surface) {
      const slot = slots.find((s) => s.busy && s.since < 0 && s.id === event.id) ?? open(event);
      const { x, y, z } = slot;
      const radius = event.radius ?? 3;
      slot.since = 0;
      const middle = (slot.top + y) / 2;
      const bright = flashes.flash(0.9, x, middle, z);
      slot.dim = bright ? 1 : TOO_SOON;
      // Too soon for another flash: sparks and water alone show where it hits.
      if (bright) spawn(LOOK.glow, x, y + 0.5, z, 0, 0, 0, radius * (prefersReducedMotion() ? 1.2 : 2.6), 1, COLOR.volt);
      if (bright) spawn(LOOK.shock, x, y + 0.5, z, 0, 0, 0, radius, 1, COLOR.volt);
      spawn(surface.wave, x, Math.max(0.15, y), z, 0, 0, 0, radius * 1.6, 1.4);
      sparks(LOOK.arc, 26, radius * 7, x, y + 0.5, z, 0, 2, COLOR.volt);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        spawn(surface.mist, x + Math.cos(a) * radius * 0.4, Math.max(0.5, y), z + Math.sin(a) * radius * 0.4, Math.cos(a) * radius * 1.6, random(1, 4), Math.sin(a) * radius * 1.6, radius * random(0.35, 0.6));
      }
    },
    update(dt) {
      for (const s of slots) {
        if (!s.busy) continue;
        s.age += dt;
        if (s.since < 0) {
          if (s.age > s.seconds + 0.5) s.busy = false; // called off
          else announce(s, dt);
          continue;
        }
        s.since += dt;
        // One pulse that dies away: no flicker, however often it strikes.
        const k = Math.max(0, 1 - s.since / AFTERGLOW);
        if (k === 0) s.busy = false;
        const glow = prefersReducedMotion() ? 0.35 : 1;
        drawPath(s, 1, 0.55 + 0.5 * k, COLOR.volt, k * k * 0.42 * glow * s.dim);
        drawPath(s, 1, 0.1 + 0.14 * k, COLOR.bolt, k * s.dim);
        drawForks(s, 0.05 + 0.06 * k, k * k * s.dim);
      }
    },
    clear() {
      for (const s of slots) s.busy = false;
    },
  };
}
