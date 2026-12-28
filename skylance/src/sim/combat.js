/** Damage, kills, bonuses and drops. */
import { BOUNDS, PLAYER, WEAPON } from '../config.js';
import { clamp, retain } from '../core/math.js';
import { at, cry, emit, say } from './core.js';
import { ENEMIES } from './enemies.js';
import { rankOf } from './results.js';

/** World position of a part of a large machine. */
export function partPosition(e, part, out = {}) {
  out.x = e.x + part.x;
  out.y = e.y + part.y;
  out.z = e.z + part.z;
  return out;
}

export function dropItem(state, type, from) {
  state.items.push({
    id: state.nextId++,
    type,
    x: clamp(from.x, -BOUNDS.x + 4, BOUNDS.x - 4),
    y: clamp(from.y, 4, BOUNDS.yMax - 3),
    // Far enough ahead to be able to steer to it.
    z: Math.min(from.z, state.player.z - 45),
  });
}

function award(state, bonus) {
  state.score += bonus;
  return bonus;
}

function countFormation(state, e) {
  const group = state.groups[e.group];
  if (!group) return;
  group.down += 1;
  if (group.down < group.total) return;
  state.stats.formations += 1;
  const bonus = award(state, 300 + 100 * group.total);
  emit(state, 'formation', { bonus, count: group.total, ...at(e) });
  // Help a struggling pilot: a wiped formation always yields a repair ring.
  const reward = state.player.shield < 45 ? 'ring' : group.reward;
  if (reward) dropItem(state, reward, e);
  if (state.stats.formations === 1) say(state, 'tobi', 'Whole flight down! Show-off.');
  else if (state.stats.formations === 6) {
    const { living } = ENEMIES[e.type];
    if (living === 'storm') say(state, 'quill', 'Six flocks. The clouds will keep their distance.');
    else if (living === 'insect') say(state, 'quill', 'Six swarms. The valley will whisper about you.');
    else if (living) say(state, 'quill', 'Six shoals. Even the fish will talk about you.');
    else say(state, 'quill', 'Six flights. They will write reports about you.');
  }
}

/**
 * A mine set off by another blast adds a smaller fireball to it: several full
 * ones at once would hide whatever is behind them. That counts for every mine
 * a bomb reaches too, as the bomb has a large blast of its own.
 */
const CHAINED_SIZE = 0.5;

function kill(state, e, source) {
  const type = ENEMIES[e.type];
  e.hp = Math.min(e.hp, 0);
  state.score += type.score;
  state.hits += 1;
  const chained = e.type === 'mine' && (source === 'mine' || source === 'bomb');
  emit(state, 'enemyDown', { id: e.id, enemy: e.type, radius: (type.lastBlast ?? e.radius) * (chained ? CHAINED_SIZE : 1), score: type.score, ...at(e) });
  if (type.living) cry(state, e, 'sink');
  if (e.type === 'mine') detonate(state, e);
  if (e.drop) dropItem(state, e.drop, e);
  countFormation(state, e);
  type.onDown?.(state, e, source);
  if (e.id === state.bossId) clearStage(state, e);
}

const MINE_BLAST = { radius: 9, damage: 4 };

/** A mine takes its neighbours with it, other mines included. */
function detonate(state, mine) {
  emit(state, 'mineBlast', { id: mine.id, radius: MINE_BLAST.radius, ...at(mine) });
  damageArea(state, mine, MINE_BLAST.radius, MINE_BLAST.damage, 'mine');
}

function clearStage(state, boss) {
  state.status = 'clear';
  state.enemyShots.length = 0;
  state.warnings.length = 0;
  state.beams.length = 0;
  state.bolts.length = 0;
  state.player.lockId = null;
  boss.mode = 'dying';
  boss.modeT = 0;
  const { beaten } = ENEMIES[boss.type];
  for (const e of state.enemies) {
    if (e === boss || e.hp <= 0) continue;
    e.hp = 0;
    emit(state, 'enemyDown', { id: e.id, enemy: e.type, radius: e.radius, score: 0, ...at(e) });
  }
  retain(state.enemies, (e) => e === boss);
  if (beaten) emit(state, 'message', { ...beaten });
  emit(state, 'clear', { score: state.score, hits: state.hits, stats: state.stats, rank: rankOf(state) });
}

function damagePart(state, e, part, amount) {
  if (part.hp <= 0) return;
  const dealt = Math.min(amount * (e.damageTaken ?? 1), part.hp);
  part.hp -= dealt;
  part.hitFlash = 0.12;
  e.hp -= dealt;
  const where = partPosition(e, part);
  if (part.hp <= 0) {
    part.open = false;
    award(state, 500);
    // A lamp does not break, it burns: see deep/light.js.
    if (ENEMIES[e.type].living !== 'lamp' && e.type !== 'sleeper') emit(state, 'partDown', { id: e.id, enemy: e.type, part: part.name, radius: part.radius, score: 500, ...where });
  }
  if (e.hp <= 0) kill(state, e);
  else {
    emit(state, 'enemyHit', { id: e.id, enemy: e.type, part: part.name, ...where });
    if (part.hp <= 0) {
      if (ENEMIES[e.type].living) cry(state, e, 'hurt');
      ENEMIES[e.type].onPartDown?.(state, e, part);
    }
  }
}

/**
 * @param {'laser'|'charge'|'bomb'|'mine'|'ram'|'strike'|'light'} source shields only yield to heavy hits
 * @param {object} [part] the part that was hit, for machines with parts
 */
export function damageEnemy(state, e, amount, source = 'laser', part = null) {
  if (e.hp <= 0) return;
  if (e.parts) {
    if (part) damagePart(state, e, part, amount);
    return;
  }
  if (e.shield > 0) {
    if (source === 'laser') {
      e.shieldFlash = 0.18;
      emit(state, 'shieldHit', { id: e.id, enemy: e.type, ...at(e) });
      say(state, 'tobi', 'Lasers bounce off! Hold fire, then let go!', { once: 'shield' });
      return;
    }
    amount -= e.shield;
    e.shield = 0;
    emit(state, 'shieldDown', { id: e.id, enemy: e.type, ...at(e) });
    if (amount <= 0) return;
  }
  e.hp -= amount;
  e.hitFlash = 0.12;
  if (e.hp <= 0) kill(state, e, source);
  else emit(state, 'enemyHit', { id: e.id, enemy: e.type, ...at(e) });
}

export function damageArea(state, centre, radius, amount, source) {
  // The list may grow or be cleared while kills trigger further blasts.
  for (const e of [...state.enemies]) {
    if (e.hp <= 0 || ENEMIES[e.type].ghost) continue;
    if (!e.parts) {
      if (Math.hypot(e.x - centre.x, e.y - centre.y, e.z - centre.z) < radius + e.radius) damageEnemy(state, e, amount, source);
      continue;
    }
    let reached = false;
    for (const part of e.parts) {
      const where = partPosition(e, part);
      if (part.hp <= 0 || Math.hypot(where.x - centre.x, where.y - centre.y, where.z - centre.z) > radius + part.radius) continue;
      if (!part.open) continue;
      reached = true;
      damageEnemy(state, e, source === 'bomb' ? WEAPON.bombBossDamage : amount, source, part);
    }
    // A bomb always counts for something, even on closed armour.
    if (source === 'bomb' && !reached && Math.hypot(e.x - centre.x, e.y - centre.y, e.z - centre.z) < radius + e.radius) {
      const part = e.parts.find((candidate) => candidate.hp > 0);
      damageEnemy(state, e, WEAPON.bombBossDamage / 2, source, part);
    }
  }
}

/** The blast of a charge shot, with a bonus for catching several at once. */
export function chargeBlast(state, where) {
  emit(state, 'chargeBlast', { radius: WEAPON.chargeSplash, ...at(where) });
  const before = state.hits;
  damageArea(state, where, WEAPON.chargeSplash, WEAPON.chargeDamage, 'charge');
  const count = state.hits - before;
  state.stats.maxChain = Math.max(state.stats.maxChain, count);
  if (count < 2) return;
  const bonus = award(state, 100 * count * count);
  emit(state, 'chain', { count, bonus, ...at(where) });
  if (count >= 3) say(state, 'tobi', 'Three birds, one very green stone!', { once: 'chain' });
}

export function damagePlayer(state, amount, source) {
  const p = state.player;
  if (p.invulnerable > 0 || state.status !== 'playing') return;
  const dealt = Math.min(p.shield, amount * state.tuning.damage);
  p.shield -= dealt;
  p.invulnerable = PLAYER.invulnerable;
  state.stats.damageTaken += dealt;
  emit(state, 'playerHit', { amount: dealt, source, ...at(p) });
  if (p.shield > 0) {
    if (source === 'shot') say(state, 'quill', 'A barrel roll turns their shots away. Use it.', { once: 'hit' });
    if (source === 'obstacle') say(state, 'tobi', 'The scenery bites back! Mind the stone.', { once: 'bump' });
    if (p.shield <= 30 && state.time >= state.lowShieldAgain) {
      state.lowShieldAgain = state.time + 25;
      say(state, 'mara', 'Shield critical. Find a repair ring.', { urgent: true });
    }
    return;
  }
  state.lives -= 1;
  emit(state, 'playerDown', { lives: state.lives, ...at(p) });
  if (state.lives <= 0) {
    state.status = 'over';
    emit(state, 'over', { score: state.score, hits: state.hits, stats: state.stats, rank: rankOf(state) });
    return;
  }
  respawn(state);
}

/** Carry on in place with a clear sky: no shot, mine or beam from before the loss may hit again. */
function respawn(state) {
  const p = state.player;
  p.shield = PLAYER.maxShield;
  p.laserLevel = 1;
  p.bombs = Math.max(p.bombs, 1);
  p.invulnerable = PLAYER.respawnShield;
  p.energy = 1;
  state.enemyShots.length = 0;
  state.beams.length = 0;
  state.warnings.length = 0;
  state.bolts.length = 0;
  state.glow = 1;
  for (const e of state.enemies) {
    if (e.type === 'mine' && p.z - e.z < 160) e.hp = 0;
    e.fireIn = Math.max(e.fireIn, PLAYER.respawnShield);
    ENEMIES[e.type].onPlayerDown?.(state, e);
  }
  if (state.lives === 1) say(state, 'mara', 'Last airframe, Lancer. Make it count.', { urgent: true });
  else say(state, 'mara', 'Spare airframe is live. You are back in.', { urgent: true });
}
