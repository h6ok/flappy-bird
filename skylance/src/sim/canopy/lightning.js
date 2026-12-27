/**
 * Lightning that looks for the ship. A lane follows it, locks, and then the
 * strike walks down that lane from far ahead to the ship. It does not care whom
 * it hits: who flies in front of a creature and slips aside in time leads the
 * storm into it. Some hides only open that way.
 */
import { IMPACT, PLAYER } from '../../config.js';
import { clamp, damp, retain } from '../../core/math.js';
import { damageEnemy, damagePlayer } from '../combat.js';
import { at, emit, warn } from '../core.js';
import { ENEMIES } from '../enemies.js';

/** Seconds in which the lane follows the ship, and those that are left once it is locked. */
const AIM = 1.6;
const LOCK = 1.1;
export const HALF = 2.8;
/** Where its feet come down, metres ahead, one after the other; each clears the stretch up to the next. */
const FEET = [76, 44, 12];
const REACH = 17;
const STRIDE = 0.16;
const DAMAGE = 12;
/** To the ship: it comes often, so it hurts less than a blade. */
const HARM = 0.62 * IMPACT.beam;

/**
 * Let the storm take aim.
 * @param {{ aim?: number, x?: number, harm?: number }} [options] `x`: this lane, locked from the start
 */
export function callBolt(state, { aim = AIM, x, harm = 1 } = {}) {
  const lock = LOCK * state.tuning.warning * (state.tuning.fury ? 0.65 : 1);
  const time = x === undefined ? aim * Math.max(0.85, state.tuning.warning) : 0;
  const bolt = { id: state.nextId++, x: clamp(x ?? state.player.x, -13, 13), t: 0, aim: time, lock: x === undefined ? lock : lock + 0.5, harm, foot: 0, locked: false, downed: 0 };
  bolt.warning = warn(state, 'lane', { x: bolt.x, y: 8, hw: HALF, hh: 8, ahead: 40, t: bolt.aim + bolt.lock });
  bolt.warning.follows = x === undefined; // until it locks
  state.bolts.push(bolt);
  return bolt;
}

/** No strike that was on its way comes down any more. */
export function clearSky(state) {
  state.bolts.length = 0;
  retain(state.warnings, (w) => w.follows === undefined);
}

/** What lightning does to one creature: `struck` of its type, or harm. */
export function strikeEnemy(state, e, bolt = null) {
  const type = ENEMIES[e.type];
  if (type.struck) type.struck(state, e, bolt);
  else damageEnemy(state, e, DAMAGE, 'strike');
}

function comeDown(state, bolt, ahead) {
  const { player } = state;
  const { x } = bolt;
  let foot = null;
  const before = state.hits;
  for (const e of [...state.enemies]) {
    const type = ENEMIES[e.type];
    if (e.hp <= 0 || type.ghost) continue;
    const range = player.z - e.z;
    if (range < ahead - REACH || range >= ahead + REACH || Math.abs(e.x - x) > HALF + (type.rod ?? e.radius * 0.7)) continue;
    // Seen from the ship it hits the one in front.
    if (!foot || e.z > foot.z) foot = at(e);
    strikeEnemy(state, e, bolt);
    if (state.status !== 'playing') return;
  }
  bolt.downed += state.hits - before;
  emit(state, 'strike', { id: bolt.foot ? `${bolt.id}-${bolt.foot}` : bolt.id, x: foot ? (foot.x + x) / 2 : x, y: foot?.y ?? 0, z: foot?.z ?? player.z - ahead, radius: 5 });
}

export function updateLightning(state, dt) {
  const { player } = state;
  for (const bolt of state.bolts) {
    bolt.t += dt;
    if (!bolt.locked) {
      if (bolt.t < bolt.aim) {
        bolt.x = damp(bolt.x, clamp(player.x, -13, 13), 6, dt);
        bolt.warning.x = bolt.x;
        continue;
      }
      bolt.locked = true;
      bolt.warning.follows = false;
      emit(state, 'leader', { id: bolt.id, x: bolt.x, y: 0, z: player.z - state.speed * bolt.lock - FEET[0], seconds: bolt.lock });
    }
    while (bolt.foot < FEET.length && bolt.t >= bolt.aim + bolt.lock + bolt.foot * STRIDE) {
      comeDown(state, bolt, FEET[bolt.foot]);
      if (state.status !== 'playing') return;
      bolt.foot += 1;
      if (bolt.foot < FEET.length) continue;
      if (Math.abs(player.x - bolt.x) < HALF + PLAYER.radius * 0.6) damagePlayer(state, HARM * bolt.harm, 'beam');
      if (!state.bolts.length) return; // losing a life clears the sky
      if (bolt.downed >= 3) {
        const bonus = 100 * bolt.downed * bolt.downed;
        state.score += bonus;
        state.stats.maxChain = Math.max(state.stats.maxChain, bolt.downed);
        emit(state, 'chain', { count: bolt.downed, bonus, x: bolt.x, y: 8, z: player.z - 40 });
      }
    }
  }
  retain(state.bolts, (bolt) => bolt.foot < FEET.length);
}

/** Thunderheads along the course: `left` strikes, `every` so many seconds. */
export function updateStorm(state, dt) {
  const { storm } = state;
  if (!storm) return;
  storm.next -= dt;
  if (storm.next > 0 || state.bolts.length) return;
  storm.next = storm.every / Math.sqrt(state.tuning.fireRate);
  storm.left -= 1;
  callBolt(state);
  if (storm.left <= 0) state.storm = null;
}
