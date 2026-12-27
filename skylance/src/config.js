/** Shared tuning values. World units are roughly metres, time is in seconds. */

export const STEP = 1 / 60;

/** The ship flies towards -Z at `z = -distance`; +X is right, +Y is up. */
export const BOUNDS = { x: 15, yMin: 1.6, yMax: 15 };

export const PLAYER = {
  radius: 1.1,
  steerX: 24,
  steerY: 18,
  steerResponse: 7, // 1/s, higher is snappier
  aimYaw: 0.42,
  aimPitch: 0.34,
  maxShield: 100,
  lives: 3,
  invulnerable: 1.6,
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
  shotLife: 1.1,
  chargeTime: 0.55,
  chargeDamage: 8,
  chargeSpeed: 130,
  chargeSplash: 9,
  lockRange: 150,
  lockCone: 0.16,
  bombRadius: 60,
  bombDamage: 30,
  enemyShotSpeed: 52,
  enemyShotDamage: 12,
};

export const SPAWN_AHEAD = 230;
export const DESPAWN_BEHIND = 14;
