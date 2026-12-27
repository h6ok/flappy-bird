/** Helpers shared by the rule modules: events, radio, enemy fire, telegraphs. */
import { WEAPON } from '../config.js';
import { clamp, retain } from '../core/math.js';

export const emit = (state, type, data) => state.events.push({ type, ...data });
export const at = ({ x, y, z }) => ({ x, y, z });
export const findEnemy = (state, id) => state.enemies.find((e) => e.id === id && e.hp > 0);

const RADIO_GAP = 3.1;

/**
 * Queue a radio line, so that lines never talk over each other. A line that
 * could not be sent within `ttl` seconds is dropped as stale.
 * @param {{ once?: string, urgent?: boolean, ttl?: number }} [options]
 */
export function say(state, speaker, text, { once, urgent = false, ttl = 3 } = {}) {
  if (once) {
    if (state.said[once]) return;
    state.said[once] = true;
  }
  const line = { speaker, text, until: state.time + ttl };
  if (urgent) {
    state.radio.unshift(line);
    state.radioIn = Math.min(state.radioIn, 0.8);
  } else state.radio.push(line);
}

export function updateRadio(state, dt) {
  state.radioIn = Math.max(0, state.radioIn - dt);
  retain(state.radio, (line) => line.until >= state.time);
  if (state.radioIn > 0 || !state.radio.length) return;
  const { speaker, text } = state.radio.shift();
  state.radioIn = RADIO_GAP;
  emit(state, 'message', { speaker, text });
}

/** Seconds between two cries of pain of one creature. */
const HURT_GAP = 1;

/**
 * Let a creature be heard.
 * @param {'call'|'threat'|'hurt'|'sink'} kind it appears or changes phase, begins an attack, is in pain, or goes
 */
export function cry(state, e, kind) {
  if (kind === 'hurt') {
    if (state.time < (e.hurtAgain ?? 0)) return;
    e.hurtAgain = state.time + HURT_GAP;
  }
  emit(state, 'cry', { id: e.id, enemy: e.type, kind, ...at(e) });
}

const shotSpeed = (state) => WEAPON.enemyShotSpeed * state.tuning.shotSpeed;

const MOST_LEAD = 5; // metres

/** Velocity of a shot that is at x, y when it reaches the ship on the rail. */
export function aimAtPoint(from, state, x, y) {
  const { player, speed } = state;
  const v = shotSpeed(state);
  const eta = Math.hypot(player.x - from.x, player.y - from.y, player.z - from.z) / (v + speed);
  const dx = x - from.x;
  const dy = y - from.y;
  const dz = player.z - speed * eta - from.z;
  const k = v / (Math.hypot(dx, dy, dz) || 1);
  return { vx: dx * k, vy: dy * k, vz: dz * k };
}

/** The same for the ship itself, a little ahead of where it is steering. */
export function aimAtPlayer(from, state, offsetX = 0, offsetY = 0) {
  const { player, speed, tuning } = state;
  const eta = Math.hypot(player.x - from.x, player.y - from.y, player.z - from.z) / (shotSpeed(state) + speed);
  const lead = (v) => clamp(v * tuning.lead * Math.min(eta, 0.8), -MOST_LEAD, MOST_LEAD);
  return aimAtPoint(from, state, player.x + lead(player.vx) + offsetX, player.y + lead(player.vy) + offsetY);
}

/** One shot that arrives `offsetX`/`offsetY` metres beside the ship. `heavy` marks boss fire, `kind: 'spat'` a glob, `'silk'` a thread. */
export function fireShot(state, from, { offsetX = 0, offsetY = 0, spread = 0, heavy = false, kind } = {}) {
  const jitter = () => (state.rng() - 0.5) * 2 * spread * state.tuning.spread;
  state.enemyShots.push({
    id: state.nextId++,
    ...at(from),
    ...aimAtPlayer(from, state, offsetX + jitter(), offsetY + jitter()),
    life: 5,
    heavy,
    ...(kind && { kind }),
  });
}

/** `count` shots that arrive side by side, `gap` metres apart; more of them on hard. */
export function fireFan(state, from, shots, gap, options = {}) {
  const count = shots + state.tuning.volley;
  for (let i = 0; i < count; i++) {
    fireShot(state, from, { ...options, offsetX: (i - (count - 1) / 2) * gap + (options.offsetX ?? 0) });
  }
  emit(state, 'enemyFire', at(from));
}

/**
 * Announce an attack. The box is where it will hit, `ahead` metres in front of
 * the ship; it disappears when the attack starts after `t` seconds.
 */
export function warn(state, kind, { x, y, hw, hh, ahead = 30, t }) {
  const warning = { id: state.nextId++, kind, x, y, z: state.player.z - ahead, hw, hh, ahead, t, duration: t };
  state.warnings.push(warning);
  emit(state, 'warning', { kind, ...at(warning) });
  return warning;
}
