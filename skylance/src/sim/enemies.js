import { WEAPON } from '../config.js';

/**
 * Enemy behaviours. `update` moves the enemy in place; `t` is its age.
 * @typedef {{ hp: number, radius: number, score: number, fireEvery?: number,
 *   update?: (enemy: object, state: object, dt: number) => void }} EnemyType
 * @type {Record<string, EnemyType>}
 */
export const ENEMIES = {
  dart: {
    hp: 1,
    radius: 1.5,
    score: 100,
    fireEvery: 2.6,
    update(e, _state, dt) {
      e.z += 14 * dt;
      e.y = e.baseY + Math.sin(e.t * 2 + e.phase) * 0.8;
    },
  },
  weaver: {
    hp: 2,
    radius: 1.5,
    score: 200,
    fireEvery: 2.2,
    update(e, _state, dt) {
      e.z += 6 * dt;
      e.x = e.baseX + Math.sin(e.t * 2.4 + e.phase) * 5;
      e.y = e.baseY + Math.cos(e.t * 1.7 + e.phase) * 2.5;
    },
  },
  turret: { hp: 3, radius: 1.8, score: 150, fireEvery: 1.5 },
  gunship: {
    hp: 14,
    radius: 3,
    score: 800,
    fireEvery: 0.9,
    update(e, state, dt) {
      const holdZ = state.player.z - 55;
      if (e.t < 9 && e.z > holdZ) e.z = holdZ;
      if (e.t >= 9) e.y += 10 * dt;
      e.x = e.baseX + Math.sin(e.t * 0.8) * 4;
    },
  },
  warden: {
    hp: 160,
    radius: 6,
    score: 10000,
    fireEvery: 0.55,
    update(e, state) {
      e.z = state.player.z - 62;
      e.x = Math.sin(e.t * 0.6) * 9;
      e.y = 9 + Math.sin(e.t * 0.9) * 3;
    },
  },
};

export function createEnemy(id, entry, z) {
  const type = ENEMIES[entry.type];
  return {
    id,
    type: entry.type,
    x: entry.x,
    y: entry.y,
    z,
    baseX: entry.x,
    baseY: entry.y,
    phase: entry.phase ?? 0,
    t: 0,
    hp: type.hp,
    maxHp: type.hp,
    radius: type.radius,
    fireIn: 0.8 + (entry.phase ?? 0) * 0.4,
    hitFlash: 0,
  };
}

/** Aimed shot that leads the ship, which keeps moving along the rail. */
export function aimAtPlayer(from, state) {
  const { player, speed } = state;
  const eta = Math.hypot(player.x - from.x, player.y - from.y, player.z - from.z) / (WEAPON.enemyShotSpeed + speed);
  const dx = player.x - from.x;
  const dy = player.y - from.y;
  const dz = player.z - speed * eta - from.z;
  const length = Math.hypot(dx, dy, dz) || 1;
  const k = WEAPON.enemyShotSpeed / length;
  return { vx: dx * k, vy: dy * k, vz: dz * k };
}
