/** Shared tuning values. World units are roughly metres, time is in seconds. */

export const STEP = 1 / 60;

/** The ship flies towards -Z at `z = -distance`; +X is right, +Y is up. */
export const BOUNDS = { x: 15, yMin: 1.6, yMax: 15 };

export const PLAYER = {
  radius: 0.8, // much smaller than the drawn wings: near misses are on the player's side
  steerX: 26,
  steerY: 19,
  steerResponse: 9, // 1/s, higher is snappier
  aimYaw: 0.42,
  aimPitch: 0.34,
  maxShield: 100,
  lives: 3,
  invulnerable: 1.6,
  respawnShield: 3, // seconds of invulnerability after losing a life
  cruise: 42,
  boost: 78,
  brake: 24,
  energyUse: 0.55, // of 1, per second
  energyRecover: 0.4,
  rollTime: 0.55,
  bombs: 3,
};

export const WEAPON = {
  laserSpeed: 230,
  laserInterval: 0.11,
  laserDamage: 1,
  burst: 3, // lasers per trigger pull; charging starts after them
  assistCone: 0.065, // rad around the aim line in which lasers bend towards a target
  assistStrength: 0.65, // 0 = none, 1 = perfect aim
  assistRange: 170,
  shotLife: 1.1,
  chargeTime: 0.55,
  chargeDamage: 8,
  chargeSpeed: 130,
  chargeSplash: 9,
  lockRange: 150,
  lockCone: 0.16,
  bombRadius: 60,
  bombDamage: 30,
  bombBossDamage: 14, // to each open part of a machine with parts
  enemyShotSpeed: 36,
  enemyShotDamage: 22,
};

/** Contact damage by what was hit. */
export const IMPACT = { enemy: 26, mine: 22, obstacle: 26, beam: 30, ram: 40 };

/**
 * Chosen with `startGame(state, { difficulty })`. The first five are
 * multipliers. `lead` is how far shots are aimed ahead of a moving ship (0..1),
 * `volley` adds shots to every salvo, `warning` scales the time that
 * announced attacks give, and `fury` lets the machines use their nastier
 * attack orders.
 */
export const DIFFICULTY = {
  easy: { damage: 0.5, fireRate: 0.75, shotSpeed: 0.85, spread: 1.4, bossHp: 0.8, lead: 0, volley: 0, warning: 1.25, fury: false },
  normal: { damage: 1, fireRate: 1.25, shotSpeed: 1, spread: 1, bossHp: 1, lead: 0.35, volley: 0, warning: 1, fury: false },
  hard: { damage: 1.05, fireRate: 1.6, shotSpeed: 1.25, spread: 0.6, bossHp: 1.15, lead: 0.7, volley: 1, warning: 0.8, fury: true },
};

/** Metres ahead of the ship at which the interface draws its two aim markers. The camera keeps them in the picture. */
export const MARKERS = [26, 62];

export const SPAWN_AHEAD = 230;
export const DESPAWN_BEHIND = 14;
