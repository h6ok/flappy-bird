import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { EEL } from './canopy/eel.js';
import { LANTERN } from './canopy/lantern.js';
import { MANTLE } from './canopy/mantle.js';
import { NIMBUS } from './canopy/nimbus.js';
import { RAY } from './canopy/ray.js';
import { SHRIKE } from './canopy/shrike.js';
import { BEACON } from './deep/beacon.js';
import { RIDGE } from './deep/ridge.js';
import { SLEEPER } from './deep/sleeper.js';
import { emit, fireFan, fireShot, say, warn } from './core.js';
import { HARROW } from './harrow.js';
import { pathDuration, samplePath } from './paths.js';
import { ANEMONE } from './reef/anemone.js';
import { CRAB } from './reef/crab.js';
import { FINLING } from './reef/finling.js';
import { JELLY } from './reef/jelly.js';
import { NEEDLE } from './reef/needle.js';
import { OMEN } from './reef/omen.js';
import { UNDERTOW } from './reef/undertow.js';
import { WRECKER } from './reef/wrecker.js';
import { BORER } from './valley/borer.js';
import { MOTH } from './valley/moth.js';
import { POD } from './valley/pod.js';
import { SPINNER } from './valley/spinner.js';
import { STAG } from './valley/stag.js';
import { VELVET } from './valley/velvet.js';
import { WARDEN } from './warden.js';

export { aimAtPlayer } from './core.js';

const sample = { x: 0, y: 0, ahead: 0 };

/** Place an enemy on a named path; its `x`/`y` in the script are offsets in the formation. */
function followPath(e, state, name = e.path) {
  const t = Math.max(0, e.t - e.delay);
  samplePath(name, t, sample);
  e.x = sample.x * e.side + e.baseX;
  e.y = Math.max(1.5, sample.y + e.baseY);
  e.z = state.player.z - sample.ahead;
  if (t >= pathDuration(name)) e.done = true;
}

const OVERTAKE_TIME = 3.1;
const AIM_TIME = 1.1;
const DASH_WARNING = 0.85;

/** Comes past from behind, turns, lines up and rams the spot where the ship was. */
function interceptor(e, state, dt) {
  const { player } = state;
  if (e.t < OVERTAKE_TIME) {
    followPath(e, state, 'overtake');
    e.harmless = e.t < 1.7;
    e.ahead = player.z - e.z;
    return;
  }
  const t = e.t - OVERTAKE_TIME;
  if (t < AIM_TIME) {
    e.x = damp(e.x, player.x + e.baseX * 0.5, 3.5, dt);
    e.y = damp(e.y, player.y + e.baseY * 0.5, 3.5, dt);
    e.ahead = damp(e.ahead, 84, 3, dt);
  } else if (t < AIM_TIME + DASH_WARNING) {
    if (!e.dash) {
      e.dash = { x: player.x + e.baseX * 0.5, y: player.y + e.baseY * 0.5 };
      warn(state, 'dash', { ...e.dash, hw: 2.4, hh: 2.4, ahead: 30, t: DASH_WARNING });
    }
    e.telegraph = (t - AIM_TIME) / DASH_WARNING;
    e.x = damp(e.x, e.dash.x, 8, dt);
    e.y = damp(e.y, e.dash.y, 8, dt);
    e.ahead += 9 * dt; // draws back before the leap
  } else {
    e.telegraph = 1;
    e.ahead -= 105 * dt;
    if (e.ahead < 0) e.y += 80 * dt; // clears the camera
    if (e.ahead < -14) e.done = true;
  }
  e.z = player.z - e.ahead;
}

/**
 * Enemy behaviours. `update` moves the enemy in place (default: follow its
 * path); `t` is its age. Before a shot, `telegraph` rises to 1 over the last
 * `telegraph` seconds. A machine as boss has `beaten`, the line that ends the stage; a boss may
 * leave in its own way with `updateBeaten`; `lastBlast` is the radius of its
 * `enemyDown` if that is not its own. A `ghost` can neither be aimed at nor hit; what is `touchy`
 * better stays unhit, so lasers do not bend towards it. Downing a `bystander` helps the rank, letting
 * it be does not harm it: `true`, or the name of the path on which it is one. `fire` defaults to one aimed shot.
 * `struck` replaces the harm lightning does (canopy/lightning.js), `rod` is how far beside its lane it still hits.
 * @typedef {{ hp: number, radius: number, score: number, fireEvery?: number, telegraph?: number, shield?: number,
 *   beaten?: { speaker: string, text: string }, lastBlast?: number, ghost?: boolean, touchy?: boolean, bystander?: boolean | string,
 *   struck?: (state: object, enemy: object, bolt: object | null) => void, rod?: number,
 *   updateBeaten?: (enemy: object, state: object, dt: number) => void,
 *   update?: (enemy: object, state: object, dt: number) => void,
 *   fire?: (enemy: object, state: object) => void }} EnemyType
 * @type {Record<string, EnemyType>}
 */
export const ENEMIES = {
  dart: {
    hp: 1,
    radius: 2.3,
    score: 100,
    fireEvery: 2.8,
    telegraph: 0.35,
    update(e, state, dt) {
      if (e.path) {
        followPath(e, state);
        return;
      }
      e.z += 14 * dt;
      e.y = e.baseY + Math.sin(e.t * 2 + e.phase) * 0.8;
    },
  },
  weaver: {
    hp: 2,
    radius: 2,
    score: 200,
    fireEvery: 2.6,
    telegraph: 0.4,
    update(e, state, dt) {
      if (e.path) followPath(e, state);
      else {
        e.z += 6 * dt;
        e.x = e.baseX;
        e.y = e.baseY;
      }
      e.x += Math.sin(e.t * 2.4 + e.phase) * (e.path ? 3 : 5);
      e.y = Math.max(1.8, e.y + Math.cos(e.t * 1.7 + e.phase) * 2.2);
    },
  },
  turret: {
    hp: 3,
    radius: 2.1,
    score: 150,
    fireEvery: 1.7,
    telegraph: 0.6,
    fire: (e, state) => fireFan(state, { x: e.x, y: e.y + 1.2, z: e.z + 1.5 }, 2, 2.6, { spread: 1.2 }),
  },
  skiff: {
    hp: 4,
    radius: 2.4,
    score: 250,
    fireEvery: 2.1,
    telegraph: 0.6,
    update(e, _state, dt) {
      e.z -= 14 * dt; // running from the ship, so it stays in view for longer
      e.x = e.baseX + Math.sin(e.t * 0.9 + e.phase) * 5;
      e.y = 1.3;
    },
    fire: (e, state) => fireFan(state, { x: e.x, y: e.y + 1.4, z: e.z }, 2, 4, { spread: 1 }),
  },
  gunship: {
    hp: 14,
    radius: 3.4,
    score: 800,
    fireEvery: 1.9,
    telegraph: 0.8,
    update(e, state, dt) {
      if (e.path) {
        followPath(e, state);
        return;
      }
      const holdZ = state.player.z - 55;
      if (e.t < 9 && e.z > holdZ) e.z = holdZ;
      if (e.t >= 9) e.y += 10 * dt;
      e.x = e.baseX + Math.sin(e.t * 0.8) * 4;
    },
    fire: (e, state) => fireFan(state, { x: e.x, y: e.y - 0.8, z: e.z + 3 }, 3, 4.6, { spread: 0.4 }),
  },
  /** Its front shield swallows lasers; a charge shot, mine or bomb breaks it. */
  aegis: {
    hp: 4,
    radius: 2.8,
    shield: 4,
    score: 400,
    fireEvery: 2.8,
    telegraph: 0.7,
    fire: (e, state) => fireShot(state, e, { spread: 0.6, heavy: true }),
  },
  interceptor: { hp: 3, radius: 2.2, score: 350, update: interceptor, keep: true },
  /** Crosses far out and seeds the rail with mines. */
  layer: {
    hp: 8,
    radius: 3.2,
    score: 500,
    update(e, state, dt) {
      followPath(e, state);
      e.dropIn = (e.dropIn ?? 2.5 + e.delay) - dt;
      e.telegraph = clamp(1 - e.dropIn / 0.4, 0, 1);
      if (e.dropIn > 0 || Math.abs(e.x) > 17) return;
      e.dropIn = 0.75;
      e.drops = (e.drops ?? 0) + 1;
      launchMine(state, e, { x: clamp(e.x, -13, 13), y: [5, 10, 7.5][e.drops % 3], ahead: state.player.z - e.z - 6 });
    },
  },
  /** Hangs in the air. Its blast also hurts whatever flies next to it. */
  mine: {
    hp: 1,
    radius: 1.8,
    score: 50,
    bystander: true,
    update(e, state) {
      const f = e.flight;
      if (f && e.t < f.time) {
        const u = smoothstep(0, 1, e.t / f.time);
        e.x = lerp(f.x0, f.x, u);
        e.y = lerp(f.y0, f.y, u) + Math.sin(u * Math.PI) * f.arc;
        e.z = state.player.z - lerp(f.ahead0, f.ahead, u);
        return;
      }
      if (f) {
        e.baseY = f.y;
        e.flight = null;
      }
      e.y = e.baseY + Math.sin(e.t * 1.8 + e.phase) * 0.35;
    },
  },
  harrow: HARROW,
  warden: WARDEN,
  // Creatures of the reef. `living` ones dissolve into light instead of exploding.
  finling: FINLING,
  anemone: ANEMONE,
  jelly: JELLY,
  crab: CRAB,
  needle: NEEDLE,
  wrecker: WRECKER,
  omen: OMEN,
  undertow: UNDERTOW,
  // Creatures of the valley.
  moth: MOTH,
  borer: BORER,
  pod: POD,
  spinner: SPINNER,
  stag: STAG,
  velvet: VELVET,
  // Creatures of the storm. `struck` is what lightning does to them.
  shrike: SHRIKE,
  lantern: LANTERN,
  ray: RAY,
  eel: EEL,
  mantle: MANTLE,
  nimbus: NIMBUS,
  // The deep. Dreams are creatures of the other stages with `dream` in their entry.
  beacon: BEACON,
  ridge: RIDGE,
  sleeper: SLEEPER,
};

for (const type of Object.values(ENEMIES)) type.update ??= (e, state) => e.path && followPath(e, state);

export function createEnemy(id, entry, z) {
  const type = ENEMIES[entry.type];
  const enemy = {
    id,
    type: entry.type,
    x: entry.x,
    y: entry.y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    baseX: entry.x,
    baseY: entry.y,
    phase: entry.phase ?? 0,
    t: 0,
    hp: type.hp,
    maxHp: type.hp,
    radius: type.radius,
    fireIn: 0.8 + (entry.phase ?? 0) * 0.4,
    hitFlash: 0,
    telegraph: 0,
    shield: type.shield ?? 0,
    maxShield: type.shield ?? 0,
    shieldFlash: 0,
    path: entry.path ?? null,
    side: entry.side ?? 1,
    delay: entry.delay ?? 0,
    group: entry.group ?? null,
    drop: entry.drop ?? null,
    keep: Boolean(type.keep || entry.path), // leaves on its own, even from behind the ship
    done: false,
    harmless: false,
    dream: entry.dream ?? false,
    size: entry.size ?? 1,
    eye: entry.eye ?? false,
  };
  type.create?.(enemy);
  return enemy;
}

const isBystander = ({ bystander = false }, { path }) => bystander === true || (bystander !== false && bystander === path);

/** Add an enemy during play, e.g. an escort that a boss calls in. */
export function spawnEnemy(state, entry, z = state.player.z - 150) {
  const enemy = createEnemy(state.nextId++, entry, z);
  if (enemy.parts) toughen(enemy, state.tuning.bossHp);
  state.enemies.push(enemy);
  // A dream stands up to more shots; it wants light.
  if (entry.dream && !enemy.parts) enemy.hp = enemy.maxHp = enemy.hp * 2;
  if (!entry.brood && !isBystander(ENEMIES[entry.type], entry)) state.stats.enemiesSpawned += 1;
  if (entry.group) {
    const group = (state.groups[entry.group] ??= { total: entry.groupSize, down: 0, reward: entry.reward ?? null });
    group.total = entry.groupSize;
  }
  if (entry.path === 'overtake' || entry.type === 'interceptor') announceRear(state, enemy);
  return enemy;
}

/** Scale a machine's parts; its own hp is always their sum. */
function toughen(e, factor) {
  e.hp = 0;
  for (const part of e.parts) {
    part.maxHp = Math.round(part.maxHp * factor);
    part.hp = part.maxHp;
    e.hp += part.hp;
  }
  e.maxHp = e.hp;
}

function announceRear(state, e) {
  if (e.delay > 0) return;
  warn(state, 'rear', { x: 11 * e.side + e.baseX, y: 9 + e.baseY, hw: 3, hh: 3, ahead: 0, t: 1.1 });
  if (e.type === 'interceptor') say(state, 'mara', 'Rammer behind you! Break off its line!', { once: 'rammer' });
  else say(state, 'mara', 'Contacts on your six, coming past!', { once: 'rear' });
}

/** Throw a mine from `from` to a place `to.ahead` metres in front of the ship. */
export function launchMine(state, from, to, time = 0.9, arc = 0) {
  const mine = spawnEnemy(state, { type: 'mine', x: to.x, y: to.y, phase: (state.nextId % 7) * 0.9 }, from.z);
  mine.flight = { x0: from.x, y0: from.y, ahead0: state.player.z - from.z, x: to.x, y: to.y, ahead: to.ahead, time, arc };
  mine.x = from.x;
  mine.y = from.y;
  emit(state, 'mineLaunch', { x: from.x, y: from.y, z: from.z });
  return mine;
}
