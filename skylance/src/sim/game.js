/**
 * Game rules, free of DOM and three.js. `step` advances the state in place and
 * appends to `state.events`; the view, HUD and audio react to those events.
 */
import { BOUNDS, DESPAWN_BEHIND, PLAYER, SPAWN_AHEAD, WEAPON } from '../config.js';
import { clamp, createRng, damp, segmentDistanceSq, sphereHitsBox } from '../core/math.js';
import { ENEMIES, aimAtPlayer, createEnemy } from './enemies.js';
import { STAGES } from './stage.js';

/** @returns {Input} neutral controls */
export const noInput = () => ({
  x: 0, y: 0, fire: false, boost: false, brake: false, rollLeft: false, rollRight: false, bomb: false,
});

export function createGame({ stage = 0, seed = 1 } = {}) {
  return {
    status: 'title', // title | playing | over | clear
    stage: STAGES[stage],
    rng: createRng(seed),
    time: 0,
    distance: 0,
    speed: PLAYER.cruise,
    score: 0,
    hits: 0,
    lives: PLAYER.lives,
    nextId: 1,
    scriptIndex: 0,
    player: {
      x: 0, y: 7, z: 0, vx: 0, vy: 0, yaw: 0, pitch: 0,
      shield: PLAYER.maxShield,
      energy: 1,
      exhausted: false,
      boosting: false,
      braking: false,
      rollT: 0, // seconds left in a barrel roll
      rollDir: 1,
      invulnerable: 0,
      fireIn: 0,
      burst: 0, // lasers left before a held trigger starts charging
      charge: 0, // 0..1
      lockId: null,
      laserLevel: 1,
      bombs: PLAYER.bombs,
    },
    enemies: [],
    shots: [], // {id, kind: 'laser'|'charge', x, y, z, vx, vy, vz, life, targetId}
    enemyShots: [],
    obstacles: [],
    items: [],
    bossId: null,
    events: [],
    previousInput: noInput(),
  };
}

const emit = (state, type, data) => state.events.push({ type, ...data });
const at = ({ x, y, z }) => ({ x, y, z });

export function startGame(state, options) {
  Object.assign(state, createGame(options));
  state.status = 'playing';
  emit(state, 'start', { stage: state.stage.id });
}

/** Take and clear the events of the last steps. */
export function drainEvents(state) {
  const { events } = state;
  state.events = [];
  return events;
}

export const findEnemy = (state, id) => state.enemies.find((e) => e.id === id && e.hp > 0);

function spawn(state) {
  const { script } = state.stage;
  while (state.scriptIndex < script.length) {
    const entry = script[state.scriptIndex];
    const lead = entry.kind === 'message' ? 0 : SPAWN_AHEAD;
    if (entry.at > state.distance + lead) break;
    state.scriptIndex += 1;
    const id = state.nextId++;
    const z = -entry.at;
    if (entry.kind === 'enemy') state.enemies.push(createEnemy(id, entry, z));
    else if (entry.kind === 'obstacle') state.obstacles.push({ id, ...entry, z });
    else if (entry.kind === 'item') state.items.push({ id, type: entry.type, x: entry.x, y: entry.y, z });
    else emit(state, 'message', { speaker: entry.speaker, text: entry.text });
  }
  if (state.bossId === null && state.distance >= state.stage.length) {
    const boss = createEnemy(state.nextId++, { type: state.stage.boss, x: 0, y: 9 }, state.player.z - 62);
    state.enemies.push(boss);
    state.bossId = boss.id;
    emit(state, 'boss', { id: boss.id, ...at(boss) });
  }
}

function movePlayer(state, input, dt) {
  const p = state.player;
  const pressed = (key) => input[key] && !state.previousInput[key];

  const wantsEnergy = input.boost || input.brake;
  if (!wantsEnergy) p.exhausted = false;
  const usable = wantsEnergy && !p.exhausted && p.energy > 0;
  const wasBoosting = p.boosting;
  p.boosting = usable && input.boost;
  p.braking = usable && !input.boost;
  p.energy = clamp(p.energy + (usable ? -PLAYER.energyUse : PLAYER.energyRecover) * dt, 0, 1);
  if (usable && p.energy === 0) p.exhausted = true;
  if (p.boosting && !wasBoosting) emit(state, 'boost', at(p));

  const targetSpeed = p.boosting ? PLAYER.boost : p.braking ? PLAYER.brake : PLAYER.cruise;
  state.speed = damp(state.speed, targetSpeed, 4, dt);
  state.distance += state.speed * dt;

  if (p.rollT > 0) p.rollT = Math.max(0, p.rollT - dt);
  else if (pressed('rollLeft') || pressed('rollRight')) {
    p.rollT = PLAYER.rollTime;
    p.rollDir = pressed('rollLeft') ? -1 : 1;
    emit(state, 'roll', { dir: p.rollDir });
  }

  const steer = Math.hypot(input.x, input.y);
  const scale = steer > 1 ? 1 / steer : 1;
  p.vx = damp(p.vx, input.x * scale * PLAYER.steerX, PLAYER.steerResponse, dt);
  p.vy = damp(p.vy, input.y * scale * PLAYER.steerY, PLAYER.steerResponse, dt);
  p.x = clamp(p.x + p.vx * dt, -BOUNDS.x, BOUNDS.x);
  p.y = clamp(p.y + p.vy * dt, BOUNDS.yMin, BOUNDS.yMax);
  p.z = -state.distance;
  p.yaw = damp(p.yaw, input.x * scale * PLAYER.aimYaw, 9, dt);
  p.pitch = damp(p.pitch, input.y * scale * PLAYER.aimPitch, 9, dt);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
}

/** Unit vector the guns point along. */
export function aimDirection({ yaw, pitch }) {
  const c = Math.cos(pitch);
  return { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
}

function findLock(state) {
  const p = state.player;
  const aim = aimDirection(p);
  let best = null;
  let bestAngle = WEAPON.lockCone;
  for (const e of state.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const dz = e.z - p.z;
    const range = Math.hypot(dx, dy, dz);
    if (e.hp <= 0 || dz > 0 || range > WEAPON.lockRange) continue;
    const angle = Math.acos(clamp((dx * aim.x + dy * aim.y + dz * aim.z) / range, -1, 1));
    if (angle - e.radius / range < bestAngle) {
      best = e;
      bestAngle = angle;
    }
  }
  return best;
}

function shoot(state, kind, offsetX, speed, targetId = null) {
  const p = state.player;
  const aim = aimDirection(p);
  state.shots.push({
    id: state.nextId++,
    kind,
    x: p.x + offsetX, y: p.y, z: p.z - 2,
    vx: aim.x * speed, vy: aim.y * speed, vz: aim.z * speed - state.speed,
    life: kind === 'charge' ? 2.2 : WEAPON.shotLife,
    targetId,
  });
}

function fireWeapons(state, input, dt) {
  const p = state.player;
  p.fireIn = Math.max(0, p.fireIn - dt);

  if (input.fire) {
    if (!state.previousInput.fire || (p.charge === 0 && p.fireIn === 0 && p.burst > 0)) {
      if (!state.previousInput.fire) p.burst = 3;
      p.burst -= 1;
      p.fireIn = WEAPON.laserInterval;
      if (p.laserLevel === 1) shoot(state, 'laser', 0, WEAPON.laserSpeed);
      else {
        shoot(state, 'laser', -1.1, WEAPON.laserSpeed);
        shoot(state, 'laser', 1.1, WEAPON.laserSpeed);
      }
      emit(state, 'laser', { level: p.laserLevel, ...at(p) });
    } else if (p.burst <= 0) {
      const before = p.charge;
      p.charge = Math.min(1, p.charge + dt / WEAPON.chargeTime);
      if (before < 1 && p.charge === 1) emit(state, 'charged');
    }
    if (p.charge === 1 && !findEnemy(state, p.lockId)) {
      const lock = findLock(state);
      p.lockId = lock?.id ?? null;
      if (lock) emit(state, 'lock', { id: lock.id, ...at(lock) });
    }
  } else {
    if (p.charge === 1) {
      shoot(state, 'charge', 0, WEAPON.chargeSpeed, p.lockId);
      emit(state, 'chargeShot', { targetId: p.lockId, ...at(p) });
    }
    p.charge = 0;
    p.lockId = null;
  }

  if (input.bomb && !state.previousInput.bomb && p.bombs > 0) {
    p.bombs -= 1;
    const centre = { x: p.x, y: p.y, z: p.z - 45 };
    emit(state, 'bomb', { ...centre, radius: WEAPON.bombRadius });
    state.enemyShots.length = 0;
    damageArea(state, centre, WEAPON.bombRadius, WEAPON.bombDamage);
  }
}

function damageEnemy(state, e, amount) {
  if (e.hp <= 0) return;
  e.hp -= amount;
  e.hitFlash = 0.12;
  if (e.hp > 0) {
    emit(state, 'enemyHit', { id: e.id, enemy: e.type, ...at(e) });
    return;
  }
  const type = ENEMIES[e.type];
  state.score += type.score;
  state.hits += 1;
  emit(state, 'enemyDown', { id: e.id, enemy: e.type, radius: e.radius, score: type.score, ...at(e) });
  if (e.id === state.bossId) {
    state.status = 'clear';
    state.enemyShots.length = 0;
    emit(state, 'clear', { score: state.score, hits: state.hits });
  }
}

function damageArea(state, centre, radius, amount) {
  for (const e of state.enemies) {
    if (Math.hypot(e.x - centre.x, e.y - centre.y, e.z - centre.z) < radius + e.radius) {
      damageEnemy(state, e, amount);
    }
  }
}

function damagePlayer(state, amount, source) {
  const p = state.player;
  if (p.invulnerable > 0 || state.status !== 'playing') return;
  p.shield = Math.max(0, p.shield - amount);
  p.invulnerable = PLAYER.invulnerable;
  emit(state, 'playerHit', { amount, source, ...at(p) });
  if (p.shield > 0) return;
  state.lives -= 1;
  emit(state, 'playerDown', { lives: state.lives, ...at(p) });
  if (state.lives <= 0) {
    state.status = 'over';
    emit(state, 'over', { score: state.score, hits: state.hits });
    return;
  }
  p.shield = PLAYER.maxShield;
  p.laserLevel = 1;
  p.invulnerable = 3;
}

function moveShots(state, dt) {
  for (const s of state.shots) {
    const from = at(s);
    const target = s.targetId === null ? null : findEnemy(state, s.targetId);
    if (target) {
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const dz = target.z - s.z;
      const k = (WEAPON.chargeSpeed + state.speed) / (Math.hypot(dx, dy, dz) || 1);
      s.vx = damp(s.vx, dx * k, 12, dt);
      s.vy = damp(s.vy, dy * k, 12, dt);
      s.vz = damp(s.vz, dz * k, 12, dt);
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.life -= dt;
    if (s.y < 0) s.life = 0;

    const reach = s.kind === 'charge' ? 1.2 : 0.5;
    const enemy = state.enemies.find(
      (e) => e.hp > 0 && segmentDistanceSq(from, s, e) < (e.radius + reach) ** 2,
    );
    const wall = !enemy && state.obstacles.some((o) => sphereHitsBox(s, 0.3, o));
    if (!enemy && !wall) continue;
    s.life = 0;
    if (s.kind === 'charge') {
      emit(state, 'chargeBlast', { radius: WEAPON.chargeSplash, ...at(s) });
      damageArea(state, s, WEAPON.chargeSplash, WEAPON.chargeDamage);
    } else if (enemy) damageEnemy(state, enemy, WEAPON.laserDamage * state.player.laserLevel);
    else emit(state, 'spark', at(s));
  }
  state.shots = state.shots.filter((s) => s.life > 0);

  const p = state.player;
  for (const s of state.enemyShots) {
    const from = at(s);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.life -= dt;
    if (s.deflected || segmentDistanceSq(from, s, p) > (PLAYER.radius + 0.4) ** 2) continue;
    if (p.rollT > 0) {
      s.deflected = true;
      s.vx = (s.x - p.x || 0.5) * 40;
      s.vy = (s.y - p.y || 0.5) * 40;
      s.vz = -90;
      s.life = 0.6;
      emit(state, 'deflect', at(s));
    } else {
      s.life = 0;
      damagePlayer(state, WEAPON.enemyShotDamage, 'shot');
    }
  }
  state.enemyShots = state.enemyShots.filter((s) => s.life > 0 && s.z < p.z + DESPAWN_BEHIND);
}

function moveEnemies(state, dt) {
  const p = state.player;
  for (const e of state.enemies) {
    const type = ENEMIES[e.type];
    e.t += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    type.update?.(e, state, dt);
    e.fireIn -= dt;
    const range = p.z - e.z;
    if (type.fireEvery && e.fireIn <= 0 && range > 22 && range < 140) {
      e.fireIn = type.fireEvery;
      state.enemyShots.push({ id: state.nextId++, ...at(e), ...aimAtPlayer(e, state), life: 5 });
      emit(state, 'enemyFire', at(e));
    }
    if (e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < e.radius + PLAYER.radius) {
      damagePlayer(state, 25, 'enemy');
      if (e.id !== state.bossId) damageEnemy(state, e, 5);
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0 && e.z < p.z + DESPAWN_BEHIND && e.y < 60);
}

const ITEM_EFFECTS = {
  ring: (p) => { p.shield = Math.min(PLAYER.maxShield, p.shield + 30); },
  bomb: (p) => { p.bombs = Math.min(9, p.bombs + 1); },
  laser: (p) => { p.laserLevel = Math.min(2, p.laserLevel + 1); },
};

function collideWorld(state) {
  const p = state.player;
  if (state.obstacles.some((o) => sphereHitsBox(p, PLAYER.radius * 0.8, o))) damagePlayer(state, 20, 'obstacle');
  state.items = state.items.filter((item) => {
    if (Math.hypot(item.x - p.x, item.y - p.y, item.z - p.z) < 3) {
      ITEM_EFFECTS[item.type](p);
      emit(state, 'item', { item: item.type, ...at(item) });
      return false;
    }
    return item.z < p.z + DESPAWN_BEHIND;
  });
  state.obstacles = state.obstacles.filter((o) => o.z < p.z + DESPAWN_BEHIND + o.hd);
}

/**
 * Advance the game by `dt` seconds.
 * @param {object} state
 * @param {ReturnType<typeof noInput>} input
 */
export function step(state, input, dt) {
  if (state.status === 'playing') {
    state.time += dt;
    movePlayer(state, input, dt);
    spawn(state);
    moveEnemies(state, dt);
    fireWeapons(state, input, dt);
    moveShots(state, dt);
    collideWorld(state);
  } else if (state.status === 'clear') {
    // Fly on while the result is shown.
    state.distance += state.speed * dt;
    movePlayer(state, noInput(), 0);
  }
  Object.assign(state.previousInput, input);
}
