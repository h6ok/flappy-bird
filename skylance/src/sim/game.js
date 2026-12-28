/**
 * Game rules, free of DOM and three.js. `step` advances the state in place and
 * appends to `state.events`; the view, HUD and audio react to those events.
 */
import { BOUNDS, DESPAWN_BEHIND, DIFFICULTY, IMPACT, PLAYER, SPAWN_AHEAD, WEAPON } from '../config.js';
import { clamp, createRng, damp, lerp, retain, segmentDistanceSq, sphereHitsBox } from '../core/math.js';
import { chargeBlast, damageArea, damageEnemy, damagePlayer, dropItem, partPosition } from './combat.js';
import { updateLightning, updateStorm } from './canopy/lightning.js';
import { setNight, updateLight } from './deep/light.js';
import { gust, updateWind } from './canopy/wind.js';
import { at, emit, findEnemy, fireShot, say, updateRadio } from './core.js';
import { ENEMIES, spawnEnemy } from './enemies.js';
import { stageById } from './stage.js';

export { findEnemy } from './core.js';

/** @returns {Input} neutral controls */
export const noInput = () => ({
  x: 0, y: 0, fire: false, boost: false, brake: false, rollLeft: false, rollRight: false, bomb: false,
});

/** @param {{ stage?: string, seed?: number, difficulty?: keyof typeof DIFFICULTY }} [options] `stage` is the id of a stage */
export function createGame({ stage, seed = 1, difficulty = 'normal' } = {}) {
  return {
    status: 'title', // title | playing | over | clear
    stage: stageById(stage),
    difficulty,
    tuning: DIFFICULTY[difficulty] ?? DIFFICULTY.normal,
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
      lockPart: null, // name of the locked part, for machines with parts
      lockPoint: null, // {x, y, z} the lock is on, follows the target
      laserLevel: 1,
      bombs: PLAYER.bombs,
    },
    enemies: [],
    shots: [], // {id, kind: 'laser'|'charge', x, y, z, vx, vy, vz, life, targetId}
    enemyShots: [], // {id, x, y, z, vx, vy, vz, life, heavy, deflected}
    obstacles: [],
    items: [],
    gates: [], // optional hoops {id, x, y, z, r, index, count, course, state: 'open'|'passed'|'missed'}
    warnings: [], // telegraphs {id, kind, x, y, z, hw, hh, t, duration}
    beams: [], // live light blades {id, kind, x, y, z, hw, hh, hd, t, from}
    bolts: [], // strikes on their way, see canopy/lightning.js
    storm: null, // lightning along the course {left, every, next}
    wind: { x: 0, y: 0, toX: 0, toY: 0, left: 0 }, // m/s that push the ship
    night: false, // the light of the ship ebbs away, see deep/light.js
    glow: 1, // that light, 1..0
    gnaw: 0, // seconds until the dark bites
    wave: null, // of the lamp lit last {x, y, z, downed}
    bossId: null,
    stats: {
      shotsFired: 0, shotsHit: 0, damageTaken: 0, maxChain: 0, itemsCollected: 0, formations: 0, enemiesSpawned: 0, gates: 0,
    },
    groups: {}, // formations {total, down, reward}
    courses: {}, // gates threaded per course
    radio: [], // queued radio lines
    radioIn: 0,
    said: {},
    lowShieldAgain: 0,
    pending: [], // script entries that wait for the ship to reach them
    fireGate: 0, // seconds until another small craft may shoot
    events: [],
    previousInput: noInput(),
  };
}

export function startGame(state, options) {
  Object.assign(state, createGame(options));
  state.status = 'playing';
  emit(state, 'start', { stage: state.stage.id, difficulty: state.difficulty });
}

/** Take and clear the events of the last steps. */
export function drainEvents(state) {
  const { events } = state;
  state.events = [];
  return events;
}

/** Script entries that are neither things nor words: what the sky does. */
const WEATHER = {
  weather: (state, { rain, ceiling, seconds }) => emit(state, 'weather', { rain, ceiling, seconds }),
  gust: (state, { x, y, seconds }) => gust(state, x, y, seconds),
  night: (state, { on }) => setNight(state, on),
  storm: (state, { count, every }) => { state.storm = { left: count, every, next: 0 }; },
};

/** Whether an entry starts when the ship reaches it, instead of waiting ahead on the rail. */
const startsAtShip = (entry) =>
  entry.kind === 'message' || entry.kind in WEATHER || Boolean(entry.path) || entry.type === 'interceptor' || entry.type === 'harrow';

function spawnEntry(state, entry) {
  const z = -entry.at;
  if (entry.kind === 'enemy') spawnEnemy(state, entry, z);
  else if (entry.kind === 'obstacle') state.obstacles.push({ id: state.nextId++, ...entry, z });
  else if (entry.kind === 'item') state.items.push({ id: state.nextId++, type: entry.type, x: entry.x, y: entry.y, z });
  else if (entry.kind === 'gate') {
    const { x, y, r, index, count, course } = entry;
    state.gates.push({ id: state.nextId++, x, y, z, r, index, count, course, state: 'open' });
  } else if (entry.kind in WEATHER) WEATHER[entry.kind](state, entry);
  else say(state, entry.speaker, entry.text, { ttl: 5 });
}

function spawn(state) {
  const { script } = state.stage;
  // Entries are sorted by `at`, but those that start at the ship come up
  // later than fixed things further on, so they wait in `pending`.
  while (state.scriptIndex < script.length && script[state.scriptIndex].at <= state.distance + SPAWN_AHEAD) {
    const entry = script[state.scriptIndex++];
    if (startsAtShip(entry)) state.pending.push(entry);
    else spawnEntry(state, entry);
  }
  while (state.pending.length && state.pending[0].at <= state.distance) spawnEntry(state, state.pending.shift());
  if (state.bossId === null && state.distance >= state.stage.length) {
    state.pending.length = 0;
    state.storm = null;
    setNight(state, false);
    const boss = spawnEnemy(state, { type: state.stage.boss, x: 0, y: 9 }, state.player.z - 66);
    state.bossId = boss.id;
    emit(state, 'boss', { id: boss.id, ...at(boss) });
    const { bossCall } = state.stage;
    if (bossCall) say(state, bossCall.speaker, bossCall.text, { urgent: true });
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
  p.x = clamp(p.x + (p.vx + state.wind.x) * dt, -BOUNDS.x, BOUNDS.x);
  p.y = clamp(p.y + (p.vy + state.wind.y) * dt, BOUNDS.yMin, BOUNDS.yMax);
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

/**
 * The target closest to the aim line within `cone`, as { enemy, part, x, y, z }.
 * Of a machine with parts only the open ones count. `touchy`: whether touchy ones do.
 */
function findTarget(state, cone, maxRange, touchy = true) {
  const p = state.player;
  const aim = aimDirection(p);
  let best = null;
  let bestAngle = cone;
  const consider = (enemy, part, x, y, z, radius) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const dz = z - p.z;
    const range = Math.hypot(dx, dy, dz);
    if (dz > -4 || range > maxRange) return;
    const angle = Math.acos(clamp((dx * aim.x + dy * aim.y + dz * aim.z) / range, -1, 1));
    if (angle - radius / range >= bestAngle) return;
    best = { enemy, part, x, y, z };
    bestAngle = angle;
  };
  for (const e of state.enemies) {
    if (e.hp <= 0 || ENEMIES[e.type].ghost || (!touchy && ENEMIES[e.type].touchy)) continue;
    if (!e.parts) consider(e, null, e.x, e.y, e.z, e.radius);
    else for (const part of e.parts) if (part.open) consider(e, part, e.x + part.x, e.y + part.y, e.z + part.z, part.radius);
  }
  return best;
}

/** Bend `aim` gently towards a target near the reticle, leading its movement. */
function assistedAim(state, speed) {
  const p = state.player;
  const aim = aimDirection(p);
  const target = findTarget(state, WEAPON.assistCone, WEAPON.assistRange, false);
  if (!target) return aim;
  const { enemy } = target;
  const time = Math.hypot(target.x - p.x, target.y - p.y, target.z - p.z) / speed;
  const dx = target.x + enemy.vx * time - p.x;
  const dy = target.y + enemy.vy * time - p.y;
  const dz = target.z + (enemy.vz + state.speed) * time - p.z;
  const length = Math.hypot(dx, dy, dz) || 1;
  const k = WEAPON.assistStrength;
  const x = aim.x + (dx / length - aim.x) * k;
  const y = aim.y + (dy / length - aim.y) * k;
  const z = aim.z + (dz / length - aim.z) * k;
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
}

function shoot(state, kind, offsetX, speed, aim, target = null) {
  const p = state.player;
  state.stats.shotsFired += 1;
  state.shots.push({
    id: state.nextId++,
    kind,
    x: p.x + offsetX, y: p.y, z: p.z - 2,
    vx: aim.x * speed, vy: aim.y * speed, vz: aim.z * speed - state.speed,
    life: kind === 'charge' ? 2.2 : WEAPON.shotLife,
    targetId: target?.id ?? null,
    targetPart: target?.part ?? null,
  });
}

/** Follow the locked target; let go when it is gone, closed or passed by. */
function updateLock(state) {
  const p = state.player;
  const e = p.lockId === null ? null : findEnemy(state, p.lockId);
  const part = e?.parts?.find((candidate) => candidate.name === p.lockPart);
  if (e && e.z < p.z - 4 && (!e.parts || part?.open)) {
    p.lockPoint = part ? partPosition(e, part, p.lockPoint ?? {}) : Object.assign(p.lockPoint ?? {}, at(e));
  } else {
    p.lockId = null;
    p.lockPart = null;
    p.lockPoint = null;
  }
}

function fireLasers(state) {
  const p = state.player;
  p.burst -= 1;
  p.fireIn = WEAPON.laserInterval;
  const aim = assistedAim(state, WEAPON.laserSpeed);
  if (p.laserLevel === 1) shoot(state, 'laser', 0, WEAPON.laserSpeed, aim);
  else {
    shoot(state, 'laser', -1.1, WEAPON.laserSpeed, aim);
    shoot(state, 'laser', 1.1, WEAPON.laserSpeed, aim);
  }
  emit(state, 'laser', { level: p.laserLevel, ...at(p) });
}

function fireWeapons(state, input, dt) {
  const p = state.player;
  p.fireIn = Math.max(0, p.fireIn - dt);

  // A pull always delivers its whole burst, so tapping gives a steady stream.
  const pulled = input.fire && !state.previousInput.fire;
  if (pulled) p.burst = Math.max(p.burst, 0) + WEAPON.burst;
  if (p.burst > WEAPON.burst + 1) p.burst = WEAPON.burst + 1;
  if (p.burst > 0 && p.fireIn === 0) fireLasers(state);

  updateLock(state);
  if (input.fire) {
    if (p.burst <= 0 && !pulled) {
      const before = p.charge;
      p.charge = Math.min(1, p.charge + dt / WEAPON.chargeTime);
      if (before < 1 && p.charge === 1) emit(state, 'charged');
    }
    if (p.charge === 1 && p.lockId === null) {
      const lock = findTarget(state, WEAPON.lockCone, WEAPON.lockRange);
      if (lock) {
        p.lockId = lock.enemy.id;
        p.lockPart = lock.part?.name ?? null;
        updateLock(state);
        emit(state, 'lock', { id: lock.enemy.id, x: lock.x, y: lock.y, z: lock.z });
      }
    }
  } else {
    if (p.charge === 1) {
      shoot(state, 'charge', 0, WEAPON.chargeSpeed, aimDirection(p), p.lockId === null ? null : { id: p.lockId, part: p.lockPart });
      emit(state, 'chargeShot', { targetId: p.lockId, ...at(p) });
    }
    p.charge = 0;
    p.lockId = null;
    p.lockPart = null;
    p.lockPoint = null;
  }

  if (input.bomb && !state.previousInput.bomb && p.bombs > 0) {
    p.bombs -= 1;
    const centre = { x: p.x, y: p.y, z: p.z - 45 };
    emit(state, 'bomb', { ...centre, radius: WEAPON.bombRadius });
    state.enemyShots.length = 0;
    damageArea(state, centre, WEAPON.bombRadius, WEAPON.bombDamage, 'bomb');
  }
}

/** What a shot hits on its way from `from`: {enemy, part} with a null part for closed armour. */
function findHit(state, from, s, reach) {
  for (const e of state.enemies) {
    if (e.hp <= 0 || ENEMIES[e.type].ghost) continue;
    if (!e.parts) {
      if (segmentDistanceSq(from, s, e) < (e.radius + reach) ** 2) return { enemy: e, part: null };
      continue;
    }
    for (const part of e.parts) {
      if (part.open && segmentDistanceSq(from, s, partPosition(e, part, partAt)) < (part.radius + reach) ** 2) return { enemy: e, part };
    }
    if (e.spine ? hitsBody(from, s, e, reach) : segmentDistanceSq(from, s, e) < (e.radius * 0.8 + reach) ** 2) return { enemy: e, part: null };
  }
  return null;
}
const partAt = {};

/** Whether a shot strikes a long body. Its points lie closer together than it is thick. */
function hitsBody(from, to, e, reach) {
  for (const p of e.spine) {
    if (p.radius > 0.8 && segmentDistanceSq(from, to, partPosition(e, p, partAt)) < (p.radius + reach) ** 2) return true;
  }
  return false;
}

function steerShot(state, s, dt) {
  const target = findEnemy(state, s.targetId);
  if (!target) return;
  const part = target.parts?.find((candidate) => candidate.name === s.targetPart);
  const dx = target.x + (part?.x ?? 0) - s.x;
  const dy = target.y + (part?.y ?? 0) - s.y;
  const dz = target.z + (part?.z ?? 0) - s.z;
  const k = (WEAPON.chargeSpeed + state.speed) / (Math.hypot(dx, dy, dz) || 1);
  s.vx = damp(s.vx, dx * k, 12, dt);
  s.vy = damp(s.vy, dy * k, 12, dt);
  s.vz = damp(s.vz, dz * k, 12, dt);
}

function moveShots(state, dt) {
  for (const s of state.shots) {
    const from = at(s);
    if (s.targetId !== null) steerShot(state, s, dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.life -= dt;
    if (s.y < 0) s.life = 0;

    const hit = findHit(state, from, s, s.kind === 'charge' ? 1.2 : 0.5);
    const wall = !hit && state.obstacles.some((o) => sphereHitsBox(s, 0.3, o));
    if (!hit && !wall) continue;
    s.life = 0;
    const armor = Boolean(hit?.enemy.parts && !hit.part);
    if (hit && !armor) state.stats.shotsHit += 1;
    if (s.kind === 'charge') chargeBlast(state, s);
    else if (wall || armor) emit(state, 'spark', { armor, ...at(s) });
    else damageEnemy(state, hit.enemy, WEAPON.laserDamage, 'laser', hit.part);
    if (state.status !== 'playing') return;
  }
  retain(state.shots, (s) => s.life > 0);

  const p = state.player;
  for (const s of state.enemyShots) {
    const from = at(s);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.life -= dt;
    if (s.kind === 'spat' && s.y < 0.2) {
      s.life = 0;
      emit(state, 'splat', { ...at(s), radius: 1.2 });
      continue;
    }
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
      if (s.kind === 'spat') emit(state, 'splat', { ...at(s), radius: 1.2 });
      damagePlayer(state, WEAPON.enemyShotDamage, 'shot');
    }
  }
  retain(state.enemyShots, (s) => s.life > 0 && s.z < p.z + DESPAWN_BEHIND);
}

/** Small craft take turns: never more than one new volley per this many seconds. */
const FIRE_GATE = 0.32;
/** On hard, small craft follow every shot with another one, this many seconds later. */
const ECHO = 0.22;
/** Up to this distance the aim of small craft is poor. */
const WARM_UP = 1300;

function fireControl(state, e, type, dt) {
  const { player, tuning } = state;
  const rate = tuning.fireRate * lerp(0.7, 1.35, Math.min(1, state.distance / state.stage.length));
  e.fireIn -= dt * rate;
  const range = player.z - e.z;
  if (e.echo > 0) {
    e.echo -= dt;
    if (e.echo <= 0 && range > 32) {
      fireShot(state, e, { spread: 1.4 });
      emit(state, 'enemyFire', { enemy: e.type, ...at(e) });
    }
  }
  const ready = range > 32 && range < 135 && Math.abs(e.x) < 34 && e.y < 24;
  if (!ready) {
    e.telegraph = 0;
    e.fireIn = Math.max(e.fireIn, type.telegraph);
    return;
  }
  e.telegraph = clamp(1 - e.fireIn / type.telegraph, 0, 1);
  if (e.fireIn > 0 || state.fireGate > 0) return;
  e.fireIn = type.fireEvery;
  e.telegraph = 0;
  state.fireGate = FIRE_GATE / rate;
  if (type.fire) type.fire(e, state);
  else {
    fireShot(state, e, { spread: state.distance < WARM_UP ? 3.4 : 1.4 });
    e.echo = tuning.volley ? ECHO : 0;
  }
  emit(state, 'enemyFire', { enemy: e.type, ...at(e) });
}

function moveEnemies(state, dt) {
  const p = state.player;
  state.fireGate = Math.max(0, state.fireGate - dt);
  for (const e of state.enemies) {
    const type = ENEMIES[e.type];
    const { x, y, z } = e;
    e.t += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    e.shieldFlash = Math.max(0, e.shieldFlash - dt);
    if (e.parts) for (const part of e.parts) part.hitFlash = Math.max(0, part.hitFlash - dt);
    type.update(e, state, dt);
    e.vx = (e.x - x) / dt;
    e.vy = (e.y - y) / dt;
    e.vz = (e.z - z) / dt;
    if (type.fireEvery && state.status === 'playing') fireControl(state, e, type, dt);
    if (e.hp > 0 && !e.harmless && !e.parts && Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < e.radius * 0.7 + PLAYER.radius) {
      damagePlayer(state, e.type === 'mine' ? IMPACT.mine : IMPACT.enemy, e.type === 'mine' ? 'mine' : 'enemy');
      damageEnemy(state, e, 5, 'ram');
    }
  }
  retain(state.enemies, (e) => e.hp > 0 && !e.done && (e.keep || (e.z < p.z + DESPAWN_BEHIND && e.y < 60)));
}

const ITEM_EFFECTS = {
  ring: (p) => { p.shield = Math.min(PLAYER.maxShield, p.shield + 30); },
  bomb: (p) => { p.bombs = Math.min(9, p.bombs + 1); },
  laser: (p) => { p.laserLevel = Math.min(2, p.laserLevel + 1); },
};

function passGates(state) {
  const p = state.player;
  for (const gate of state.gates) {
    if (gate.state !== 'open' || gate.z < p.z) continue;
    const { index, count, course } = gate;
    if (Math.hypot(gate.x - p.x, gate.y - p.y) > gate.r + 0.5) {
      gate.state = 'missed';
      emit(state, 'gateMiss', { index, count, ...at(gate) });
      say(state, 'tobi', 'Missed a hoop. I saw nothing.', { once: `miss-${course}` });
      continue;
    }
    gate.state = 'passed';
    state.stats.gates += 1;
    state.score += 100;
    const passed = (state.courses[course] ?? 0) + 1;
    state.courses[course] = passed;
    emit(state, 'gate', { index, count, passed, bonus: 100, ...at(gate) });
    if (passed < count) continue;
    state.score += 3000;
    emit(state, 'bonus', { kind: 'gates', count, bonus: 3000, ...at(gate) });
    dropItem(state, 'laser', { x: 0, y: 8, z: p.z - 90 });
    dropItem(state, 'bomb', { x: 0, y: 11, z: p.z - 105 });
    say(state, 'mara', 'Every hoop. The old crew would salute you.', { urgent: true });
  }
  retain(state.gates, (gate) => gate.z < p.z + DESPAWN_BEHIND);
}

function updateHazards(state, dt) {
  const p = state.player;
  for (const w of state.warnings) {
    w.t -= dt;
    w.z = p.z - w.ahead;
  }
  retain(state.warnings, (w) => w.t > 0);
  for (const b of state.beams) {
    if (Math.abs(p.x - b.x) < b.hw + PLAYER.radius * 0.6 && Math.abs(p.y - b.y) < b.hh + PLAYER.radius * 0.6) {
      damagePlayer(state, b.harm ?? IMPACT.beam, 'beam');
      break; // losing a life clears the beams
    }
  }
}

function collideWorld(state) {
  const p = state.player;
  if (state.obstacles.some((o) => sphereHitsBox(p, PLAYER.radius * 0.8, o))) damagePlayer(state, IMPACT.obstacle, 'obstacle');
  retain(state.items, (item) => {
    if (Math.hypot(item.x - p.x, item.y - p.y, item.z - p.z) < 3.4) {
      if (item.type === 'laser' && p.laserLevel === 2) state.score += 500;
      ITEM_EFFECTS[item.type](p);
      state.stats.itemsCollected += 1;
      emit(state, 'item', { item: item.type, ...at(item) });
      return false;
    }
    return item.z < p.z + DESPAWN_BEHIND;
  });
  retain(state.obstacles, (o) => o.z < p.z + DESPAWN_BEHIND + o.hd);
}

/** Seconds from the last hit until the beaten boss's core goes; until then it only strains. */
export const CORE_BLAST = 1.72;

/** The beaten boss burns, bursts, then drops out of the sky and goes under. */
function sinkBoss(state, dt) {
  const boss = state.enemies.find((e) => e.id === state.bossId);
  if (!boss) return;
  const before = boss.modeT;
  boss.modeT += dt;
  const { updateBeaten } = ENEMIES[boss.type];
  if (updateBeaten) {
    updateBeaten(boss, state, dt);
    if (boss.done) state.enemies.length = 0;
    return;
  }
  const falling = Math.max(0, boss.modeT - CORE_BLAST);
  boss.ahead += (3 + falling * 7) * dt;
  boss.y += (falling ? -falling * 5 : 0.9) * dt;
  boss.z = state.player.z - boss.ahead;
  // Secondary explosions, all over it at first, then from what still shows above the water.
  if (boss.modeT < 5 && Math.floor(before * 5) !== Math.floor(boss.modeT * 5)) {
    const spot = (span) => (state.rng() - 0.5) * span;
    emit(state, 'bossBurst', { x: boss.x + spot(24), y: Math.max(1, boss.y + spot(16)), z: boss.z + 6, radius: 3 + state.rng() * 4 });
  }
  if (boss.y < -30) state.enemies.length = 0;
}

/**
 * Advance the game by `dt` seconds.
 * @param {object} state
 * @param {ReturnType<typeof noInput>} input
 */
export function step(state, input, dt) {
  if (state.status === 'playing') {
    state.time += dt;
    updateWind(state, dt);
    movePlayer(state, input, dt);
    spawn(state);
    updateStorm(state, dt);
    moveEnemies(state, dt);
    updateLightning(state, dt);
    updateLight(state, dt);
    fireWeapons(state, input, dt);
    moveShots(state, dt);
    passGates(state);
    updateHazards(state, dt);
    collideWorld(state);
    updateRadio(state, dt);
    if (state.status !== 'playing') {
      // Nothing moves shots any more, so they would hang in the air during the ending.
      state.shots.length = 0;
      state.enemyShots.length = 0;
    }
  } else if (state.status === 'clear') {
    // Fly on while the result is shown.
    state.distance += state.speed * dt;
    movePlayer(state, noInput(), 0);
    sinkBoss(state, dt);
  }
  Object.assign(state.previousInput, input);
}
