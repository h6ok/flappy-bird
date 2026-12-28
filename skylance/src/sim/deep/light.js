/**
 * Light and dark in the deep. The lamps of the old keepers hang along the
 * course, dark. A shot does not break one, it lights it: a wave of light runs
 * out from it and calms every dream it reaches. In the night the ship's own
 * light (`state.glow`) ebbs away, and without light the dark takes the shield.
 */
import { clamp } from '../../core/math.js';
import { damageEnemy, damagePlayer } from '../combat.js';
import { at, emit, say } from '../core.js';
import { ENEMIES } from '../enemies.js';

/** Seconds that the light of the ship lasts in the night. */
const LASTS = 8.5;
/** Metres that the light of a lamp reaches along the course, and how fast. */
const REACH = 76;
const PACE = 150;
const GNAW = { every: 1.5, harm: 18 };

/**
 * A lamp burns: what `from` lights up. Dreams dissolve, those with a hide open.
 * @param {{ x: number, y: number, z: number }} from
 */
export function shine(state, from, id) {
  state.glow = 1;
  state.wave = { ...at(from), downed: 0 };
  emit(state, 'lamp', { id, ...at(from), radius: REACH });
  for (const e of state.enemies) {
    if (!e.dream || e.hp <= 0) continue;
    const range = Math.hypot(e.x - from.x, e.y - from.y, e.z - from.z);
    if (range < REACH) e.calmIn = range / PACE;
  }
}

/** The wave of light arrives at one dream. */
function calm(state, e) {
  const type = ENEMIES[e.type];
  if (type.struck) type.struck(state, e, state.wave);
  else damageEnemy(state, e, 99, 'light');
}

/** The sun goes, or comes back. */
export function setNight(state, on) {
  state.night = on;
  if (!on) state.glow = 1;
}

export function updateLight(state, dt) {
  const before = state.hits;
  for (const e of state.enemies) {
    if (e.calmIn === undefined || e.hp <= 0) continue;
    e.calmIn -= dt;
    if (e.calmIn > 0) continue;
    delete e.calmIn;
    calm(state, e);
    if (state.status !== 'playing') return;
  }
  if (state.wave && state.hits > before) {
    state.wave.downed += state.hits - before;
    const { downed } = state.wave;
    if (downed >= 3) state.stats.maxChain = Math.max(state.stats.maxChain, downed);
    state.score += 100 * downed;
  }
  if (!state.night) {
    state.glow = Math.min(1, state.glow + dt * 0.5);
    return;
  }
  const { invulnerable } = state.player;
  if (invulnerable <= 0) state.glow = clamp(state.glow - dt / (LASTS * state.tuning.warning), 0, 1);
  if (state.glow < 0.35) say(state, 'quill', 'Your light is going out. Find a lamp, quickly!', { once: 'glow', urgent: true });
  if (state.glow > 0) {
    state.gnaw = GNAW.every * 0.6;
    return;
  }
  state.gnaw -= dt;
  if (state.gnaw > 0) return;
  state.gnaw = GNAW.every;
  damagePlayer(state, GNAW.harm, 'dark');
}
