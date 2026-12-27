/**
 * Simple pilots for tests and balancing; not used by the game itself.
 * `createPilot` aims at the nearest target and dodges, with human-like delays.
 */
import { BOUNDS } from '../config.js';
import { clamp, createRng } from '../core/math.js';
import { noInput } from './game.js';

/**
 * @param {{ reaction?: number, error?: number, dodge?: boolean, seed?: number }} [options]
 *   reaction: seconds between decisions; error: aiming error in metres
 */
export function createPilot({ reaction = 0.2, error = 1.6, dodge = true, seed = 11 } = {}) {
  const rng = createRng(seed);
  let thinkIn = 0;
  let wobbleX = 0;
  let wobbleY = 0;
  let goal = { x: 0, y: 7, urgent: false };
  let target = null;
  let clock = 0;
  const input = noInput();

  function pickTarget(state) {
    const p = state.player;
    let best = null;
    let bestCost = Infinity;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      for (const part of e.parts ?? [null]) {
        if (part && !part.open) continue;
        const x = e.x + (part?.x ?? 0);
        const y = e.y + (part?.y ?? 0);
        const range = p.z - e.z - (part?.z ?? 0);
        if (range < 18 || range > 140 || Math.abs(x) > 40 || y > 30) continue;
        const cost = range * 0.3 + Math.abs(x - p.x) + Math.abs(y - p.y) + (e.type === 'mine' ? 12 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { x, y, range, shield: e.shield > 0 };
        }
      }
    }
    return best;
  }

  /** Where to go to be safe, or null. */
  function pickEscape(state) {
    const p = state.player;
    for (const w of state.warnings) {
      if (w.kind === 'gap') return { x: w.x, y: w.y };
      if (w.kind === 'lane') return { x: w.x > 0 ? -9 : 9, y: p.y };
      if (w.kind === 'dash' && Math.hypot(w.x - p.x, w.y - p.y) < 5) return { x: p.x + (p.x > 0 ? -7 : 7), y: p.y };
      if (w.kind === 'beam') return w.hh > w.hw ? { x: w.x > 0 ? -11 : 11, y: p.y } : { x: p.x, y: w.y > 9 ? 4 : 13 };
    }
    if (state.beams.length) return { x: goal.x, y: goal.y };
    for (const o of state.obstacles) {
      const range = p.z - o.z;
      if (range < 0 || range > 75) continue;
      const dx = p.x - o.x;
      if (Math.abs(dx) > o.hw + 2.5 || Math.abs(p.y - o.y) > o.hh + 2.5) continue;
      if (o.type === 'beam') return { x: p.x, y: o.y > 7 ? o.y - 5 : o.y + 5 };
      const left = o.x - o.hw - 4;
      const right = o.x + o.hw + 4;
      return { x: right > BOUNDS.x || (dx < 0 && left > -BOUNDS.x) ? left : right, y: p.y };
    }
    for (const s of state.enemyShots) {
      const eta = (p.z - s.z) / (s.vz + state.speed);
      if (s.deflected || eta < 0 || eta > 0.8) continue;
      const dx = s.x + s.vx * eta - p.x;
      const dy = s.y + s.vy * eta - p.y;
      if (Math.hypot(dx, dy) < 2.6) return { x: p.x + (dx > 0 ? -6 : 6), y: p.y + (dy > 0 ? -3 : 3) };
    }
    for (const e of state.enemies) {
      const range = p.z - e.z;
      if (range > 5 && range < 32 && !e.parts && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 3) {
        return { x: p.x + (e.x > p.x ? -7 : 7), y: p.y };
      }
    }
    return null;
  }

  return (state, dt) => {
    const p = state.player;
    clock += dt;
    thinkIn -= dt;
    if (thinkIn <= 0) {
      thinkIn = reaction * (0.7 + rng() * 0.6);
      wobbleX = (rng() - 0.5) * 2 * error;
      wobbleY = (rng() - 0.5) * 2 * error;
      target = pickTarget(state);
      const escape = dodge ? pickEscape(state) : null;
      if (escape) goal = { ...escape, urgent: true };
      else if (target) goal = { x: target.x, y: target.y, urgent: false };
      else {
        const ring = state.items.find((i) => i.z < p.z - 8 && i.z > p.z - 120);
        goal = { x: ring?.x ?? 0, y: ring?.y ?? 7, urgent: false };
      }
    }
    const aiming = !goal.urgent && target;
    const reachX = aiming ? Math.tan(p.yaw) * target.range : 0;
    const reachY = aiming ? Math.tan(p.pitch) * target.range : 0;
    input.x = clamp((clamp(goal.x, -BOUNDS.x, BOUNDS.x) + wobbleX - p.x - reachX) * 0.16, -1, 1);
    input.y = clamp((clamp(goal.y, 3, BOUNDS.yMax - 1) + wobbleY - p.y - reachY) * 0.16, -1, 1);
    // Charge at shields and now and then at groups, otherwise tap.
    const charging = target && (target.shield || clock % 8 > 6);
    input.fire = charging ? clock % 1.3 < 1.15 : target !== null && clock % 0.36 < 0.12;
    return input;
  };
}

/** Hands off the controls. */
export const idlePilot = () => noInput();
