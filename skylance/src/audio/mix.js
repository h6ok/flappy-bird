/**
 * The balance of the game: how loud each bus is and what every event plays.
 *
 * Levels were set from K-weighted 100 ms loudness of offline renders at the
 * default volumes, relative to the median of the stage music:
 *   constant fire and hits, menu movement  -10 to -7
 *   radio, locks, gates, warnings           -7 to -2
 *   pick-ups, moves, ordinary explosions    -3 to +2
 *   charge blasts, boss events, being hit   +2 to +4
 *   smart bomb, losing a lancer             +6
 */
import { ENEMIES } from '../sim/enemies.js';

/** Bus levels at full volume, balanced by measuring offline renders. */
export const GAIN = { music: 0.42, sfx: 1.25, ui: 1.4 };
/** Levels of sounds that no event triggers. */
export const UI_LEVELS = { move: 1, confirm: 0.85, back: 1, tick: 1.35, rank: 0.68, danger: 1.33, voice: 1.58, answer: 0.5, alarm: 1.36 };

/** Sliders feel even when loudness follows a curve. */
export const loudness = (volume) => volume ** 1.7;

/**
 * Voices of creatures: the pitch they speak at, how long a call lasts, and how loud.
 * `rasp` is how often a second an insect draws one part of itself over another.
 */
const VOICES = {
  undertow: { pitch: 46, seconds: 3.4, level: 0.62 },
  finling: { pitch: 640, seconds: 0.42, level: 0.55 },
  needle: { pitch: 880, seconds: 0.26, level: 0.5 }, // a thin whistle, gone at once
  jelly: { pitch: 990, seconds: 0.8, level: 0.4 }, // rings on like a glass
  anemone: { pitch: 175, seconds: 0.6, level: 0.5 },
  crab: { pitch: 125, seconds: 0.5, level: 0.5 },
  wrecker: { pitch: 62, seconds: 2.3, level: 0.6 }, // timber and shell
  moth: { pitch: 720, seconds: 0.5, level: 0.56, rasp: 38 }, // dry wings
  borer: { pitch: 118, seconds: 0.8, level: 0.62, rasp: 17 }, // heard through the soil
  pod: { pitch: 230, seconds: 0.45, level: 0.4 },
  spinner: { pitch: 1040, seconds: 0.7, level: 0.42, rasp: 13 }, // ticks, one leg after the other
  stag: { pitch: 78, seconds: 1.7, level: 0.55, rasp: 24 },
  velvet: { pitch: 55, seconds: 3.1, level: 0.58, rasp: 31 }, // a sigh, and the shiver of her wings
};
const LARGE = 110; // Hz: whoever speaks lower may push the music aside

/** Any other creature speaks as its size lets it. */
export function voiceOf(type, radius = 2.5) {
  if (VOICES[type]) return VOICES[type];
  const size = radius / 6;
  return { pitch: Math.min(1100, 50 / size ** 2.4), seconds: Math.min(3.4, Math.max(0.25, 3.2 * size ** 1.7)), level: 0.55 + 0.06 * Math.min(1, size) };
}
const voice = (event, state) => voiceOf(event.enemy, state?.enemies.find((e) => e.id === event.id)?.radius);
const inSoil = (state) => state?.stage.id === 'valley';
const bulk = ({ radius = 6 }) => Math.min(1, Math.max(0.3, radius / 6));
export const isCreature = (type) => Boolean(ENEMIES[type]?.living);

const at = (sound, level = 1, extra) => (event) => [sound, { level, x: event.x, z: event.z, ...extra?.(event) }];

/** Events that map straight to one sound. */
export const EVENT_SOUNDS = {
  start: at('start'),
  laser: at('laser', 1.01, (e) => ({ power: e.level })),
  charged: at('charged', 0.93),
  lock: at('lock', 1.33),
  chargeShot: at('chargeShot', 0.67),
  chargeBlast: at('chargeBlast', 0.67),
  bomb: at('bomb', 0.44),
  spark: at('spark', 1.2, (e) => ({ armor: e.armor })),
  enemyHit: at('enemyHit', 2.13),
  enemyDown: (event) => at(isCreature(event.enemy) ? 'dissolve' : 'explosion', 0.72, (e) => ({ size: e.radius }))(event),
  partDown: (event) => at(isCreature(event.enemy) ? 'dissolve' : 'explosion', 0.76, () => ({ size: 5 }))(event),
  cry(event, state) {
    const { level, ...throat } = voice(event, state);
    return at(throat.pitch < LARGE ? 'roar' : 'cry', level, () => ({ kind: event.kind, ...throat }))(event);
  },
  breach: (event, state) => at(inSoil(state) ? 'soil' : 'splash', 0.4 * bulk(event))(event),
  dive: (event, state) => at(inSoil(state) ? 'soil' : 'splash', 0.33 * bulk(event), () => ({ under: true }))(event),
  spores: at('spores', 0.7, (e) => ({ size: e.radius })),
  silk: at('silk', 1.05, (e) => ({ size: e.radius })),
  splat: at('splat', 0.7),
  ink: at('splash', 0.2, () => ({ under: true })),
  coil: at('coil', 0.2, (e) => ({ seconds: e.seconds })),
  enemyFire: at('enemyFire', 1.66),
  deflect: at('deflect', 0.57),
  playerHit: at('playerHit', 0.93),
  playerDown: at('playerDown', 0.6),
  item: at('item', 0.95, (e) => ({ item: e.item })),
  boost: at('boost', 0.59),
  roll: at('roll', 0.7),
  // A creature announces itself; no siren and no fanfare speaks for it.
  boss: (event, state) => (isCreature(state?.stage.boss) ? null : at('siren', 0.49)(event)),
  bossPhase: (event, state) => (isCreature(state?.stage.boss) ? null : at(event.phase > 1 ? 'bossPhase' : 'alarm', 0.71)(event)), // phase 1 only opens the fight
  bossRam: at('bossRam'),
  bossBurst: (event) => at(event.living ? 'dissolve' : 'explosion', 0.67, (e) => ({ size: e.radius }))(event),
  mineLaunch: at('mineLaunch', 0.92),
  mineBlast: at('explosion', 0.8, () => ({ size: 3 })),
  shieldHit: at('shieldHit', 1.24),
  shieldDown: at('shieldDown', 0.9),
  warning: at('telegraph', 2.48),
  beam: (event, state) => (isCreature(state?.stage.boss) ? at('torrent', 1.05) : at('beam', 1.18))(event),
  gate: at('gate', 1.03, (e) => ({ index: e.index })),
  bonus: at('formation', 0.9),
  formation: at('formation', 1.2),
  chain: at('chain', 2.68, (e) => ({ count: e.count })),
};
/** These push the music down for a moment. */
const DUCKS = { bomb: 1.4, playerHit: 0.35, playerDown: 1.3, boss: 2, chargeBlast: 0.25, bossPhase: 0.8 };
/** Seconds the music holds back for this event; a great call gets silence around it. */
export function duckFor(event, state) {
  if (event.type === 'cry') return voice(event, state).pitch < LARGE && event.kind !== 'hurt' ? 2.6 : 0;
  return DUCKS[event.type] ?? 0;
}
