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

/** Bus levels at full volume, balanced by measuring offline renders. */
export const GAIN = { music: 0.42, sfx: 1.25, ui: 1.4 };
/** Levels of sounds that no event triggers. */
export const UI_LEVELS = { move: 1, confirm: 0.85, back: 1, tick: 1.35, rank: 0.68, danger: 1.33, voice: 1.58, answer: 0.5, alarm: 1.36 };

/** Sliders feel even when loudness follows a curve. */
export const loudness = (volume) => volume ** 1.7;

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
  enemyDown: at('explosion', 0.72, (e) => ({ size: e.radius })),
  partDown: at('explosion', 0.76, () => ({ size: 5 })),
  enemyFire: at('enemyFire', 1.66),
  deflect: at('deflect', 0.57),
  playerHit: at('playerHit', 0.93),
  playerDown: at('playerDown', 0.6),
  item: at('item', 0.95, (e) => ({ item: e.item })),
  boost: at('boost', 0.59),
  roll: at('roll', 0.7),
  boss: at('siren', 0.49),
  bossPhase: (event) => at(event.phase > 1 ? 'bossPhase' : 'alarm', 0.71)(event), // phase 1 only opens the fight
  bossRam: at('bossRam'),
  bossBurst: at('explosion', 0.67, (e) => ({ size: e.radius })),
  mineLaunch: at('mineLaunch', 0.92),
  mineBlast: at('explosion', 0.8, () => ({ size: 3 })),
  shieldHit: at('shieldHit', 1.24),
  shieldDown: at('shieldDown', 0.9),
  warning: at('telegraph', 2.48),
  beam: at('beam', 1.18),
  gate: at('gate', 1.03, (e) => ({ index: e.index })),
  bonus: at('formation', 0.9),
  formation: at('formation', 1.2),
  chain: at('chain', 2.68, (e) => ({ count: e.count })),
};
/** These push the music down for a moment. */
export const DUCKS = { bomb: 1.4, playerHit: 0.35, playerDown: 1.3, boss: 2, chargeBlast: 0.25, bossPhase: 0.8 };
