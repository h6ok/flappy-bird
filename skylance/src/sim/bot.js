/**
 * Simple pilots for tests and balancing; not used by the game itself.
 * `createPilot` aims at the nearest target and dodges, within human limits: it
 * acts on what it saw a moment ago, overlooks things and holds the stick
 * unsteadily.
 */
import { BOUNDS } from '../config.js';
import { clamp, createRng, damp } from '../core/math.js';
import { noInput } from './game.js';

/** Players of different skill. */
export const PILOTS = {
  novice: { reaction: 0.45, error: 3.2, attention: 0.45 },
  average: { reaction: 0.28, error: 1.7, attention: 0.8 },
  good: { reaction: 0.19, error: 0.8, attention: 0.95 },
};

/**
 * @param {{ reaction?: number, error?: number, attention?: number, dodge?: boolean, seed?: number }} [options]
 *   reaction: seconds from seeing to acting; error: aiming error in metres;
 *   attention: share of shots, warnings and obstacles it notices at all
 */
export function createPilot({ reaction = 0.28, error = 1.7, attention = 0.8, dodge = true, seed = 11 } = {}) {
  const rng = createRng(seed);
  const noticed = new Map(); // by id: whether it caught the pilot's eye
  const plans = []; // decided, but not in the fingers yet: { at, goal, target }
  let thinkIn = 0;
  let clock = 0;
  let goal = { x: 0, y: 7, urgent: false };
  let target = null;
  let [aimX, aimY, driftX, driftY] = [0, 0, 0, 0];
  const input = noInput();

  function notices(thing) {
    if (!noticed.has(thing.id)) noticed.set(thing.id, rng() < attention);
    return noticed.get(thing.id);
  }

  function pickTarget(state) {
    const p = state.player;
    let best = null;
    let bestCost = Infinity;
    for (const e of state.enemies) {
      if (e.hp <= 0 || e.type === 'omen' || e.mode === 'roost') continue;
      const lamp = e.type === 'beacon' && attention > 0.6 && (state.night || state.enemies.length > 4 || state.bossId !== null);
      for (const part of e.parts ?? [null]) {
        if (part && !part.open) continue;
        const x = e.x + (part?.x ?? 0);
        const y = e.y + (part?.y ?? 0);
        const range = p.z - e.z - (part?.z ?? 0);
        if (range < 18 || range > 140 || Math.abs(x) > 40 || y > 30) continue;
        const cost = range * 0.3 + Math.abs(x - p.x) + Math.abs(y - p.y) + (e.type === 'mine' ? 12 : e.type === 'pod' ? 40 : 0) - (lamp ? 40 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = { x, y, range, shield: e.shield > 0 || e.type === 'pod' || (e.type === 'moth' && attention > 0.6) };
        }
      }
    }
    return best;
  }

  /** In the valley a light wakes what sleeps, and lures what hides. */
  function wantsLight(state) {
    const slow = attention < 0.9; // only understands after an attack or two
    for (const e of state.enemies) {
      if (!slow && e.mode === 'roost' && e.stir < 0.6 && state.player.z - e.z < 135) return false;
      if (e.type === 'velvet' && e.mode === 'prowl' && (!slow || e.stoops > 0)) return true;
    }
    return null;
  }

  /** Where to go to be safe, or null. */
  function pickEscape(state) {
    const p = state.player;
    for (const w of state.warnings) {
      if (!notices(w)) continue;
      if (w.kind === 'gap') return { x: w.x, y: w.y };
      if (w.follows) continue; // it still comes along, wherever one goes
      if (w.kind === 'lane') return { x: w.x > 0 ? -9 : 9, y: p.y };
      if (w.kind === 'dash' && Math.hypot(w.x - p.x, w.y - p.y) < 5) return { x: p.x + (p.x > 0 ? -7 : 7), y: p.y };
      if (w.kind === 'beam') return w.hh > w.hw ? { x: w.x > 0 ? -11 : 11, y: p.y } : { x: p.x, y: w.y > 9 ? 4 : 13 };
    }
    if (state.beams.length) return goal.urgent ? { x: goal.x, y: goal.y } : null;
    for (const o of state.obstacles) {
      const range = p.z - o.z;
      if (range < 0 || range > 75 || !notices(o)) continue;
      const dx = p.x - o.x;
      if (Math.abs(dx) > o.hw + 2.5 || Math.abs(p.y - o.y) > o.hh + 2.5) continue;
      if (o.type === 'beam') return { x: p.x, y: o.y > 7 ? o.y - 5 : o.y + 5 };
      const left = o.x - o.hw - 4;
      const right = o.x + o.hw + 4;
      return { x: right > BOUNDS.x || (dx < 0 && left > -BOUNDS.x) ? left : right, y: p.y };
    }
    for (const s of state.enemyShots) {
      const eta = (p.z - s.z) / (s.vz + state.speed);
      if (s.deflected || eta < 0 || eta > 0.9 || !notices(s)) continue;
      const dx = s.x + s.vx * eta - p.x;
      const dy = s.y + s.vy * eta - p.y;
      if (Math.hypot(dx, dy) < 2.6) return { x: p.x + (dx > 0 ? -6 : 6), y: p.y + (dy > 0 ? -3 : 3) };
    }
    for (const e of state.enemies) {
      const range = p.z - e.z;
      if (range > 5 && range < 40 && !e.parts && notices(e) && Math.hypot(e.x - p.x, e.y - p.y) < e.radius + 3) {
        return { x: p.x + (e.x > p.x ? -7 : 7), y: p.y };
      }
    }
    return null;
  }

  /** Lightning is about to strike where the ship is: lead it to what no shot gets through. */
  function pickLead(state) {
    if (attention < 0.6 || !state.warnings.some((w) => w.follows)) return null;
    const p = state.player;
    let best = null;
    const consider = (x, range) => {
      if (range > 10 && range < 95 && Math.abs(x) < 14 && (best === null || Math.abs(x - p.x) < Math.abs(best - p.x))) best = x;
    };
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (e.type === 'eel' && e.mode !== 'limp') consider(e.x, p.z - e.z);
      else if (e.type === 'lantern') consider(e.x, p.z - e.z);
      else if (e.type === 'mantle' || e.type === 'nimbus') {
        const next = e.parts.filter((part) => part.hp > 0);
        const kind = next[0]?.name.replace(/Left|Right|\d/, '');
        for (const part of next) if (part.name.startsWith(kind)) consider(e.x + part.x, 50);
      }
    }
    return best;
  }

  function think(state) {
    const seen = pickTarget(state);
    const escape = dodge ? pickEscape(state) : null;
    const lead = escape ? null : pickLead(state);
    if (lead !== null) return { goal: { x: lead, y: state.player.y, urgent: true }, target: seen };
    if (escape) return { goal: { ...escape, urgent: true }, target: seen };
    if (seen) return { goal: { x: seen.x, y: seen.y, urgent: false }, target: seen };
    const ring = state.items.find((i) => i.z < state.player.z - 8 && i.z > state.player.z - 120);
    return { goal: { x: ring?.x ?? 0, y: ring?.y ?? 7, urgent: false }, target: seen };
  }

  return (state, dt) => {
    const p = state.player;
    clock += dt;
    thinkIn -= dt;
    if (thinkIn <= 0) {
      thinkIn = 0.12 + rng() * 0.06;
      plans.push({ at: clock + reaction * (0.75 + rng() * 0.5), ...think(state) });
      driftX = (rng() - 0.5) * 2 * error;
      driftY = (rng() - 0.5) * 2 * error;
    }
    while (plans.length && plans[0].at <= clock) ({ goal, target } = plans.shift());
    aimX = damp(aimX, driftX, 4, dt);
    aimY = damp(aimY, driftY, 4, dt);
    const aiming = !goal.urgent && target;
    const reachX = aiming ? Math.tan(p.yaw) * target.range : 0;
    const reachY = aiming ? Math.tan(p.pitch) * target.range : 0;
    input.x = clamp((clamp(goal.x, -BOUNDS.x, BOUNDS.x) + aimX * 1.5 - p.x - reachX) * 0.16, -1, 1);
    input.y = clamp((clamp(goal.y, 3, BOUNDS.yMax - 1) + aimY * 1.5 - p.y - reachY) * 0.16, -1, 1);
    // Charge at shields and now and then at groups, otherwise tap.
    const light = wantsLight(state);
    if (light !== null) {
      input.fire = light;
      return input;
    }
    const charging = target && (target.shield || clock % 8 > 6);
    input.fire = charging ? clock % 1.3 < 1.15 : target !== null && clock % 0.36 < 0.12;
    return input;
  };
}

/** Hands off the controls. */
export const idlePilot = () => noInput();
