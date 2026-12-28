/** What the two giants of the storm have in common. Each attack returns true once it is over. */
import { clamp, smoothstep } from '../../core/math.js';
import { aimAtPoint, emit, fireShot, warn } from '../core.js';
import { gust } from './wind.js';

export const later = (state, seconds) => seconds * state.tuning.warning;

export function setMode(e, mode) {
  Object.assign(e, { mode, modeT: 0, fired: 0, spot: null });
}

/** `n` fans of ball lightning. */
export function sparks(e, state, from, n = 3, { kind, more = 0 } = { kind: 'spark' }) {
  const wait = later(state, 0.8);
  e.telegraph = clamp(e.modeT / wait, 0, 1);
  if (e.fired < n && e.modeT > wait + e.fired * 0.48) {
    const count = 2 + (e.fired % 2) + 2 * state.tuning.volley + more;
    for (let i = 0; i < count; i++) fireShot(state, from, { offsetX: (i - (count - 1) / 2) * (state.tuning.volley ? 4.4 : 5.4), spread: 0.8, heavy: true, kind });
    emit(state, 'enemyFire', { enemy: e.type, ...from });
    e.fired += 1;
  }
  return e.modeT > wait + n * 0.48 + 0.4;
}

/** A wall of ball lightning, open in one marked place. `blow`: the wind pushes the other way. */
export function wall(e, state, from, blow = false, { kind } = { kind: 'spark' }) {
  const wait = later(state, 1.45);
  e.telegraph = clamp(e.modeT / wait, 0, 1);
  if (!e.spot) {
    const { x } = state.player;
    const side = x > 0 ? -1 : 1;
    e.spot = { x: clamp(x + side * (5 + state.rng() * 5), -10, 10), y: 4 + state.rng() * 7.5 };
    warn(state, 'gap', { ...e.spot, hw: 4.4, hh: 3.6, ahead: 32, t: wait + 0.8 });
    if (blow) gust(state, -side * 0.75, 0, wait + 0.5);
  }
  if (!e.fired && e.modeT > wait) {
    e.fired = 1;
    for (let x = -15; x <= 15; x += 6) for (let y = 2.5; y < 16; y += 4) {
      if (Math.abs(x - e.spot.x) < 4.8 && Math.abs(y - e.spot.y) < 4) continue;
      state.enemyShots.push({ id: state.nextId++, x: from.x + (x - from.x) * 0.25, y: from.y + (y - from.y) * 0.25, z: from.z, ...aimAtPoint(from, state, x, y), life: 5, heavy: true, ...(kind && { kind }) });
    }
    emit(state, 'enemyFire', { enemy: e.type, ...from });
  }
  return e.modeT > wait + 1.4;
}

/** One blade of light, `upright` where the ship is, or across the course, high or low. */
export function blade(e, state, from, upright, look = {}) {
  const wait = later(state, 1.25);
  const TIME = 0.5;
  e.telegraph = clamp(e.modeT / wait, 0, 1);
  if (!e.spot) {
    e.spot = upright ? { x: clamp(state.player.x, -12, 12), y: 8, hw: 3.2, hh: 9 } : { x: 0, y: state.player.y > 8.3 ? 14.4 : 2, hw: 26, hh: 4.8 };
    warn(state, 'beam', { ...e.spot, ahead: 30, t: wait });
  }
  if (!e.fired && e.modeT > wait) {
    e.fired = 1;
    state.beams.push({ id: state.nextId++, kind: upright ? 'vertical' : 'horizontal', ...e.spot, z: state.player.z, hd: 60, t: TIME, from, ...look });
    emit(state, 'beam', { x: e.spot.x, y: e.spot.y, z: state.player.z });
  }
  const [beam] = state.beams;
  if (beam) {
    beam.t = wait + TIME - e.modeT;
    beam.z = state.player.z;
    if (beam.t <= 0) state.beams.length = 0;
  }
  return e.modeT > wait + 1.1;
}

/** The parts that lightning has split open close again after a while. */
export function healParts(e, dt) {
  for (const p of e.parts) {
    p.openFor = Math.max(0, p.openFor - dt);
    p.open = p.hp > 0 && p.openFor > 0;
    p.charge = p.open ? 0.4 + 0.6 * smoothstep(1.2, 0, p.openFor) : 0;
  }
}
