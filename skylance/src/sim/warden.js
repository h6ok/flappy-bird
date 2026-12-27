/**
 * The boss: a drowned lighthouse fortress. Three phases, each with its own weak
 * point (two arm batteries, the lantern, the heart) and telegraphed attacks:
 *
 * 1. batteries: aimed fans and a wall of shots with a marked gap
 * 2. lantern: sweeping light blades, mine volleys and escorts
 * 3. heart: a ramming pass that leaves it overheated, walls, fans and blades
 */
import { clamp, damp, lerp, smoothstep } from '../core/math.js';
import { aimAtPoint, emit, fireFan, say, warn } from './core.js';
import { launchMine, spawnEnemy } from './enemies.js';
import { damagePlayer } from './combat.js';
import { IMPACT, PLAYER } from '../config.js';

const HOVER = { ahead: 53, y: 11 };
/** The sea boils, it breaks the surface, overshoots and settles. */
const RISE = 5.2;
const BOIL = 1.4;
/** After losing a weak point it reels while what is left of that part burns out. */
const STAGGER = 2.4;
const LANE = { x: 8.5, hw: 8.5 };
/** After this long the heat makes every hit count double, so the fight always ends. */
const OVERHEAT = 65;

const ATTACKS = {
  1: ['fan', 'fan', 'wall'],
  2: ['bladeV', 'mines', 'bladeH', 'fan'],
  3: ['ram', 'wall', 'bladeV', 'fan', 'ram', 'bladeH', 'mines'],
};
/** On hard: walls and blades come between everything else. */
const FURIOUS = {
  1: ['fan', 'wall', 'fan', 'wall'],
  2: ['bladeV', 'fan', 'bladeH', 'mines', 'bladeV', 'wall'],
  3: ['ram', 'bladeH', 'wall', 'fan', 'ram', 'bladeV', 'wall', 'mines'],
};
const REST = { 1: 0.9, 2: 1, 3: 0.7 };

const part = (name, x, y, z, radius, hp, open) => ({
  name, x, y, z, radius, hp, maxHp: hp, open, hitFlash: 0, charge: 0,
});
const world = (e, p) => ({ x: e.x + p.x, y: e.y + p.y, z: e.z + p.z });

function setMode(e, mode) {
  e.mode = mode;
  e.modeT = 0;
  e.fired = 0;
  e.aim = null;
}

function enterPhase(state, e, phase) {
  e.bossPhase = phase;
  e.cycle = 0;
  state.enemyShots.length = 0;
  state.beams.length = 0;
  state.warnings.length = 0;
  emit(state, 'bossPhase', { id: e.id, phase, x: e.x, y: e.y, z: e.z });
}

/** Fans from the batteries in turn; from the heart once those are gone. */
function fan(e, state) {
  const [left, right, lantern, heart] = e.parts;
  if (!e.aim) {
    const pod = e.cycle % 2 ? left : right;
    e.aim = e.bossPhase === 3 ? heart : e.bossPhase === 2 ? lantern : pod.hp > 0 ? pod : pod === left ? right : left;
  }
  const source = e.aim;
  if (source.hp <= 0) {
    setMode(e, 'rest');
    return;
  }
  const TELEGRAPH = 0.85;
  source.charge = clamp(e.modeT / TELEGRAPH, 0, 1);
  if (e.fired < 3 && e.modeT > TELEGRAPH + e.fired * 0.42) {
    fireFan(state, world(e, source), e.fired % 2 ? 4 : 3, 5, { heavy: true });
    e.fired += 1;
  }
  if (e.modeT > TELEGRAPH + 1.5) {
    source.charge = 0;
    setMode(e, 'rest');
  }
}

const WALL_WARNING = 1.3;

/** Shots across the whole rail except for a gap, which is marked beforehand. */
function wall(e, state) {
  const { player } = state;
  const warning = WALL_WARNING * state.tuning.warning;
  if (!e.aim) {
    e.aim = {
      x: clamp(player.x + (state.rng() < 0.5 ? -1 : 1) * (5 + state.rng() * 5), -10, 10),
      y: clamp(4 + state.rng() * 9, 4, 12.5),
    };
    warn(state, 'gap', { ...e.aim, hw: 4.2, hh: 3.4, ahead: 32, t: warning + 0.7 });
  }
  if (e.fired === 0 && e.modeT > warning) {
    e.fired = 1;
    for (let x = -15; x <= 15; x += 6) {
      for (let y = 2.5; y < 16; y += 4) {
        if (Math.abs(x - e.aim.x) < 4.6 && Math.abs(y - e.aim.y) < 3.8) continue;
        const from = { x: e.x + (x - e.x) * 0.55, y: e.y + (y - e.y) * 0.55, z: e.z + 9 };
        const velocity = aimAtPoint(from, state, x, y);
        state.enemyShots.push({ id: state.nextId++, ...from, ...velocity, life: 5, heavy: true });
      }
    }
    emit(state, 'enemyFire', { x: e.x, y: e.y, z: e.z + 9 });
  }
  if (e.modeT > warning + 1.2) setMode(e, 'rest');
}

const BLADE_WARNING = 1.4;
const BLADE_TIME = 1.7;

/** A blade of light sweeps over the marked two thirds of the rail. */
function blade(e, state, vertical) {
  const lantern = e.parts[2];
  const warning = BLADE_WARNING * state.tuning.warning;
  if (!e.aim) {
    const side = state.rng() < 0.5 ? -1 : 1;
    e.aim = vertical
      ? { from: { x: side * 17, y: 9 }, to: { x: side * -2.5, y: 9 }, hw: 1.3, hh: 14 }
      : side > 0
        ? { from: { x: 0, y: 18 }, to: { x: 0, y: 8.2 }, hw: 30, hh: 0.8 }
        : { from: { x: 0, y: 0 }, to: { x: 0, y: 8.2 }, hw: 30, hh: 0.8 };
    const { from, to, hw, hh } = e.aim;
    warn(state, 'beam', {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      hw: Math.abs(from.x - to.x) / 2 + hw,
      hh: Math.abs(from.y - to.y) / 2 + hh,
      ahead: 26,
      t: warning,
    });
  }
  lantern.charge = clamp(e.modeT / warning, 0, 1);
  const u = (e.modeT - warning) / BLADE_TIME;
  if (u < 0) return;
  if (!e.fired) {
    e.fired = 1;
    const { hw, hh } = e.aim;
    state.beams.push({ id: state.nextId++, kind: vertical ? 'vertical' : 'horizontal', x: 0, y: 0, z: 0, hw, hh, hd: 60, t: BLADE_TIME, from: world(e, lantern) });
    emit(state, 'beam', world(e, lantern));
  }
  const beam = state.beams[0];
  if (u >= 1 || !beam) {
    state.beams.length = 0;
    lantern.charge = 0;
    setMode(e, 'rest');
    return;
  }
  const s = smoothstep(0, 1, u);
  beam.x = lerp(e.aim.from.x, e.aim.to.x, s);
  beam.y = lerp(e.aim.from.y, e.aim.to.y, s);
  beam.z = state.player.z;
  beam.t = (1 - u) * BLADE_TIME;
  Object.assign(beam.from, world(e, lantern));
}

const MINE_XY = [[-10, 5], [9, 11], [0, 7], [-5, 12], [11, 4], [4, 9]];

function mines(e, state) {
  if (e.fired < MINE_XY.length && e.modeT > 0.5 + e.fired * 0.14) {
    const [x, y] = MINE_XY[e.fired];
    launchMine(state, { x: e.x, y: e.y + 8, z: e.z }, { x: x * (e.cycle % 2 ? 1 : -1), y, ahead: 88 + (e.fired % 3) * 9 }, 1, 9);
    e.fired += 1;
  }
  if (e.modeT > 2.2) setMode(e, 'rest');
}

const RAM_WARNING = 1.6;

/** Draws back, charges down one half of the rail and returns overheated. */
function ram(e, state, dt) {
  const { player } = state;
  const warning = RAM_WARNING * state.tuning.warning;
  if (!e.aim) {
    e.aim = { x: LANE.x * (player.x < 0 ? -1 : 1), hit: false };
    warn(state, 'lane', { x: e.aim.x, y: 8.5, hw: LANE.hw, hh: 9.5, ahead: 30, t: warning });
    say(state, 'mara', 'It is going to ram! Cross to the other side!', { once: 'ram', urgent: true });
  }
  e.telegraph = clamp(e.modeT / warning, 0, 1);
  if (e.modeT < warning) {
    e.x = damp(e.x, e.aim.x, 3, dt);
    e.y = damp(e.y, 9, 3, dt);
    e.ahead = damp(e.ahead, 88, 2.5, dt);
    return;
  }
  if (e.ahead > -40) {
    if (!e.fired) {
      e.fired = 1;
      emit(state, 'bossRam', world(e, e.parts[3]));
    }
    const before = e.ahead;
    e.ahead -= 110 * dt;
    // Swings out and up at the end, so that it clears the camera behind the ship.
    e.x = e.aim.x + Math.sign(e.aim.x) * 7 * smoothstep(30, -8, e.ahead);
    if (e.ahead < 0) e.y += 50 * dt;
    if (before > -8 && e.ahead < 9 && Math.abs(player.x - e.aim.x) < LANE.hw - 1.5 + PLAYER.radius) {
      damagePlayer(state, IMPACT.ram, 'ram');
    }
    return;
  }
  e.telegraph = 0;
  e.ahead = -40;
  setMode(e, 'return');
}

function comeBack(e, dt) {
  const u = clamp(e.modeT / 2.1, 0, 1);
  e.ahead = lerp(-40, HOVER.ahead - 6, smoothstep(0, 1, u));
  e.x = damp(e.x, 0, 3, dt);
  e.y = lerp(44, HOVER.y, smoothstep(0.45, 1, u));
  if (u === 1) setMode(e, 'overheated');
}

function chooseAttack(e, state) {
  const list = (state.tuning.fury ? FURIOUS : ATTACKS)[e.bossPhase];
  e.cycle += 1;
  if (e.bossPhase === 2 && e.cycle % 4 === 1) {
    const group = `escort-${e.id}-${e.cycle}`;
    for (let i = 0; i < 3; i++) {
      spawnEnemy(state, {
        type: 'dart', path: 'cross', x: 0, y: 2 + i, delay: i * 0.45, side: e.cycle % 8 === 1 ? 1 : -1, group, groupSize: 3, reward: 'ring',
      });
    }
  }
  setMode(e, list[(e.cycle - 1) % list.length]);
}

function updateOpenings(e) {
  const [left, right, lantern, heart] = e.parts;
  const fighting = e.mode !== 'rise' && e.mode !== 'stagger' && e.mode !== 'dying';
  left.open = right.open = fighting && e.bossPhase === 1;
  // The lantern's shutters close only while it throws mines.
  lantern.open = fighting && e.bossPhase === 2 && e.mode !== 'mines';
  // The heart shows whenever it is not charging down the rail.
  heart.open = fighting && e.bossPhase === 3 && !['ram', 'return', 'mines'].includes(e.mode);
  for (const p of e.parts) if (p.hp <= 0) p.open = false;
}

export const WARDEN = {
  hp: 226,
  radius: 8,
  score: 10000,
  beaten: { speaker: 'tobi', text: 'Light\'s out, big guy! Lancer, you beauty!' },
  keep: true,
  create(e) {
    e.parts = [
      part('batteryLeft', -13, -1, 4, 3, 46, false),
      part('batteryRight', 13, -1, 4, 3, 46, false),
      part('lantern', 0, 8.6, 1.5, 3.3, 50, false),
      part('heart', 0, 0, 7, 3.2, 84, false),
    ];
    e.bossPhase = 1;
    e.cycle = 0;
    e.damageTaken = 1;
    e.ahead = 66;
    e.y = -17;
    setMode(e, 'rise');
  },
  update(e, state, dt) {
    const { player } = state;
    const { fireRate } = state.tuning;
    e.modeT += dt;
    if (e.damageTaken === 1 && e.t > OVERHEAT) {
      e.damageTaken = 2;
      say(state, 'quill', 'It is cooking itself. Every shot counts double now.', { urgent: true });
    }
    const hovering = !['rise', 'ram', 'return', 'stagger'].includes(e.mode);
    if (hovering) {
      e.ahead = damp(e.ahead, HOVER.ahead, 2, dt);
      e.x = damp(e.x, Math.sin(e.t * 0.55) * 5, 2, dt);
      e.y = damp(e.y, HOVER.y + Math.sin(e.t * 0.9) * 1.2, 2, dt);
    }
    if (e.mode === 'rise') {
      const u = smoothstep(BOIL, RISE - 1.1, e.modeT);
      e.y = lerp(-17, HOVER.y + 3, u) - 3 * smoothstep(RISE - 1.3, RISE, e.modeT);
      e.x = 0;
      if (e.modeT >= RISE) {
        emit(state, 'bossPhase', { id: e.id, phase: 1, x: e.x, y: e.y, z: e.z });
        say(state, 'quill', 'Batteries on both arms. Take them off.', { urgent: true });
        setMode(e, 'rest');
      }
    } else if (e.mode === 'stagger') {
      e.ahead = damp(e.ahead, HOVER.ahead + 12, 2, dt);
      e.y = damp(e.y, HOVER.y - 3, 3, dt);
      e.x = damp(e.x, 0, 2, dt);
      if (e.fired < 5 && e.modeT > e.fired * 0.32) {
        e.fired += 1;
        const { x, y, z } = world(e, e.wound);
        emit(state, 'bossBurst', { x: x + (state.rng() - 0.5) * 9, y: y + (state.rng() - 0.5) * 7, z: z + 3, radius: 2.5 + state.rng() * 3 });
      }
      if (e.modeT > STAGGER) setMode(e, 'rest');
    } else if (e.mode === 'rest') {
      if (e.modeT > REST[e.bossPhase] / fireRate) chooseAttack(e, state);
    } else if (e.mode === 'overheated') {
      if (e.modeT > 2.6) setMode(e, 'rest');
    } else if (e.mode === 'fan') fan(e, state);
    else if (e.mode === 'wall') wall(e, state);
    else if (e.mode === 'bladeV') blade(e, state, true);
    else if (e.mode === 'bladeH') blade(e, state, false);
    else if (e.mode === 'mines') mines(e, state);
    else if (e.mode === 'ram') ram(e, state, dt);
    else if (e.mode === 'return') comeBack(e, dt);
    updateOpenings(e);
    e.z = player.z - e.ahead;
  },
  onPartDown(state, e, down) {
    down.charge = 0;
    e.wound = down;
    const [left, right, lantern] = e.parts;
    if (e.bossPhase === 1 && left.hp <= 0 && right.hp <= 0) {
      enterPhase(state, e, 2);
      setMode(e, 'stagger');
      say(state, 'warden', 'ARMS LOST. LANTERN LIT.', { urgent: true });
      say(state, 'mara', 'The lantern sweeps the marked zone. Stay out of it.', { ttl: 9 });
    } else if (e.bossPhase === 2 && lantern.hp <= 0) {
      enterPhase(state, e, 3);
      setMode(e, 'stagger');
      say(state, 'warden', 'DARK. ALL HANDS TO THE HEART.', { urgent: true });
      say(state, 'tobi', 'There is its heart! Hit the glowy bit!', { ttl: 9 });
    } else if (e.bossPhase === 1) say(state, 'tobi', 'One arm off! Same again, please!', { once: 'arm' });
  },
  onPlayerDown(_state, e) {
    for (const p of e.parts) p.charge = 0;
    if (!['rise', 'stagger', 'return'].includes(e.mode)) setMode(e, 'overheated');
  },
};
