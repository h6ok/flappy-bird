import { describe, expect, it } from 'vitest';
import { BOUNDS, PLAYER, STEP, WEAPON } from '../config.js';
import { createPilot, idlePilot } from './bot.js';
import { damageEnemy } from './combat.js';
import { createEnemy, launchMine, spawnEnemy } from './enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from './game.js';
import { STAGES } from './stage.js';

function playing() {
  const state = createGame();
  startGame(state);
  state.stage = { ...state.stage, script: [] };
  drainEvents(state);
  return state;
}

function run(state, seconds, input = {}) {
  const events = [];
  for (let t = 0; t < seconds; t += STEP) {
    step(state, { ...noInput(), ...input }, STEP);
    events.push(...drainEvents(state));
  }
  return events.map((e) => e.type);
}

function addEnemy(state, type, ahead, extra) {
  const enemy = createEnemy(state.nextId++, { type, x: state.player.x, y: state.player.y }, state.player.z - ahead);
  Object.assign(enemy, extra);
  state.enemies.push(enemy);
  return enemy;
}

describe('flight', () => {
  it('stays inside the bounds', () => {
    const state = playing();
    run(state, 3, { x: 1, y: 1 });
    expect(state.player.x).toBe(BOUNDS.x);
    expect(state.player.y).toBe(BOUNDS.yMax);
  });

  it('boost is faster, brake is slower, and both use energy', () => {
    const [boost, brake, cruise] = [{ boost: true }, { brake: true }, {}].map((input) => {
      const state = playing();
      run(state, 1, input);
      return state;
    });
    expect(boost.distance).toBeGreaterThan(cruise.distance);
    expect(brake.distance).toBeLessThan(cruise.distance);
    expect(boost.player.energy).toBeLessThan(1);
    expect(brake.player.energy).toBeLessThan(1);
  });

  it('an exhausted boost needs a release before it works again', () => {
    const state = playing();
    run(state, 4, { boost: true });
    expect(state.player.boosting).toBe(false);
    run(state, 0.5);
    run(state, 0.1, { boost: true });
    expect(state.player.boosting).toBe(true);
  });
});

describe('weapons', () => {
  it('lasers destroy a target ahead', () => {
    const state = playing();
    addEnemy(state, 'turret', 60);
    run(state, 0.02, { fire: true });
    expect(state.shots.length).toBeGreaterThan(0);
    const target = addEnemy(state, 'dart', 40);
    run(state, 0.5);
    expect(target.hp).toBeLessThanOrEqual(0);
    expect(state.hits).toBe(1);
  });

  it('a held shot charges, locks on and homes in', () => {
    const state = playing();
    const target = addEnemy(state, 'turret', 130, { x: 13 });
    const held = run(state, 1.1, { fire: true });
    expect(held).toContain('lock');
    const released = run(state, 1.2);
    expect(released).toContain('chargeBlast');
    expect(target.hp).toBeLessThanOrEqual(0);
  });

  it('a bomb clears nearby enemies and shots and is limited', () => {
    const state = playing();
    addEnemy(state, 'turret', 40);
    addEnemy(state, 'gunship', 60);
    run(state, STEP, { bomb: true });
    expect(state.hits).toBe(2);
    expect(state.player.bombs).toBe(PLAYER.bombs - 1);
  });
});

describe('gun feel', () => {
  it('one tap delivers a whole burst', () => {
    const state = playing();
    const events = [...run(state, STEP, { fire: true }), ...run(state, 0.6)];
    expect(events.filter((e) => e === 'laser')).toHaveLength(WEAPON.burst);
  });

  it('quick tapping gives a steady stream and never charges', () => {
    const state = playing();
    let lasers = 0;
    for (let i = 0; i < 8; i++) {
      lasers += [...run(state, 0.1, { fire: true }), ...run(state, 0.15)].filter((e) => e === 'laser').length;
    }
    expect(lasers).toBeGreaterThan(14);
    expect(state.player.charge).toBe(0);
  });

  it('bends lasers to a target near the reticle, but not to one well off it', () => {
    const hitsAt = (x) => {
      const state = playing();
      const target = addEnemy(state, 'gunship', 90, { x, baseX: x, radius: 1 });
      run(state, STEP, { fire: true });
      const { vx } = state.shots[0];
      expect(target.hp).toBeGreaterThan(0);
      return vx;
    };
    expect(hitsAt(5)).toBeGreaterThan(5);
    expect(hitsAt(25)).toBe(0);
  });

  it('lets go of a lock once the target is behind the ship', () => {
    const state = playing();
    const target = addEnemy(state, 'turret', 150, { x: 14 });
    run(state, 1, { fire: true });
    expect(state.player.lockId).toBe(target.id);
    expect(state.player.lockPoint.z).toBeCloseTo(target.z);
    target.z = state.player.z + 5;
    run(state, STEP, { fire: true });
    expect(state.player.lockId).toBe(null);
  });
});

describe('enemy rules', () => {
  it('a shield bearer shrugs off lasers and falls to a charge shot', () => {
    const state = playing();
    const target = addEnemy(state, 'aegis', 90);
    const events = [...run(state, STEP, { fire: true }), ...run(state, 0.7)];
    expect(events).toContain('shieldHit');
    expect(target.hp).toBe(target.maxHp);
    run(state, 1, { fire: true });
    expect(run(state, 1)).toContain('shieldDown');
    expect(target.hp).toBeLessThanOrEqual(0);
  });

  it('wiping out a formation pays a bonus and drops its reward', () => {
    const state = playing();
    for (const x of [-4, 0, 4]) {
      const e = spawnEnemy(state, { type: 'dart', x, y: 7, group: 'g', groupSize: 3, reward: 'bomb' }, state.player.z - 50);
      e.fireIn = 99;
    }
    const events = run(state, STEP, { bomb: true });
    expect(events).toContain('formation');
    expect(state.items.map((i) => i.type)).toEqual(['bomb']);
    expect(state.stats.formations).toBe(1);
  });

  it('a charge blast that catches several pays a chain bonus', () => {
    const state = playing();
    for (const x of [-3, 0, 3]) addEnemy(state, 'turret', 100, { x });
    run(state, 1.1, { fire: true });
    state.enemies.forEach((e) => { e.hp = 3; });
    const before = state.score;
    expect(run(state, 1.2)).toContain('chain');
    expect(state.stats.maxChain).toBeGreaterThanOrEqual(2);
    expect(state.score).toBeGreaterThan(before + 400);
  });

  it('mines set each other off', () => {
    const state = playing();
    for (const ahead of [60, 66, 72]) addEnemy(state, 'mine', ahead, { baseY: 7 });
    const events = [...run(state, STEP, { fire: true }), ...run(state, 0.5)];
    expect(events.filter((e) => e === 'mineBlast')).toHaveLength(3);
  });

  it('mines caught in a bomb all make small fireballs, as the bomb has its own', () => {
    const state = playing();
    const mines = [60, 66].map((ahead) => addEnemy(state, 'mine', ahead, { baseY: 7 }));
    for (const mine of mines) damageEnemy(state, mine, 1, 'bomb');
    const sizes = drainEvents(state).filter((e) => e.type === 'enemyDown').map((e) => e.radius);
    expect(sizes).toEqual(mines.map((mine) => mine.radius / 2));
  });

  it('only the first mine of a chain makes a full fireball', () => {
    const state = playing();
    const [first] = [60, 66, 72].map((ahead) => addEnemy(state, 'mine', ahead, { baseY: 7 }));
    damageEnemy(state, first, 1);
    const sizes = drainEvents(state).filter((e) => e.type === 'enemyDown').map((e) => e.radius);
    expect(sizes).toEqual([first.radius, first.radius / 2, first.radius / 2]);
  });

  it('a thrown mine lands where it was aimed at and then waits', () => {
    const state = playing();
    const mine = launchMine(state, { x: 0, y: 10, z: state.player.z - 60 }, { x: 9, y: 5, ahead: 90 }, 0.5);
    run(state, 0.6);
    const { z } = mine;
    expect(mine.x).toBe(9);
    run(state, 0.3);
    expect(mine.z).toBe(z);
  });

  it('a rammer passes harmlessly from behind and marks its line before the dash', () => {
    const state = playing();
    spawnEnemy(state, { type: 'interceptor', x: -11, y: -2 });
    const early = run(state, 1.6);
    expect(early).toContain('warning');
    expect(early).not.toContain('playerHit');
    let warned = null;
    for (let t = 0; t < 4 && warned === null; t += STEP) {
      step(state, noInput(), STEP);
      if (state.warnings.some((w) => w.kind === 'dash')) warned = state.warnings.find((w) => w.kind === 'dash');
    }
    expect(warned.t).toBeGreaterThan(0.7);
    expect(run(state, 3, { x: 1 })).not.toContain('playerHit');
  });

  it('threading every hoop pays the bonus, missing one does not', () => {
    const fly = (offset) => {
      const state = playing();
      for (const index of [0, 1]) {
        state.gates.push({ id: 90 + index, x: index * offset, y: 7, z: state.player.z - 30 - index * 30, r: 4.4, index, count: 2, course: 'c', state: 'open' });
      }
      return run(state, 2);
    };
    expect(fly(0)).toContain('bonus');
    const missed = fly(12);
    expect(missed).toContain('gateMiss');
    expect(missed).not.toContain('bonus');
  });
});

describe('boss', () => {
  function bossFight(options) {
    const state = createGame();
    startGame(state, options);
    state.stage = { ...state.stage, script: [], length: 10 };
    run(state, 0.5);
    const boss = state.enemies.find((e) => e.id === state.bossId);
    return { state, boss };
  }
  const sum = (boss) => boss.parts.reduce((total, part) => total + part.hp, 0);

  it.each(['easy', 'normal', 'hard'])('its bar is the sum of its parts (%s)', (difficulty) => {
    const { boss } = bossFight({ difficulty });
    expect(boss.maxHp).toBe(sum(boss));
  });

  it('goes through three phases as its parts fall', () => {
    const { state, boss } = bossFight();
    const phases = [];
    const destroy = (...names) => {
      for (const part of boss.parts) if (names.includes(part.name)) part.maxHp = part.hp = 1;
      boss.hp = sum(boss);
    };
    const fight = () => {
      state.player.bombs = 1;
      state.player.invulnerable = 9;
      step(state, { ...noInput(), bomb: true }, STEP);
      for (let i = 0; i < 60 * 5; i++) step(state, noInput(), STEP);
      phases.push(...drainEvents(state).filter((e) => e.type === 'bossPhase').map((e) => e.phase));
    };
    run(state, 6);
    destroy('batteryLeft', 'batteryRight');
    fight();
    destroy('lantern');
    for (let i = 0; i < 4 && boss.bossPhase === 2; i++) fight();
    expect(phases).toEqual([2, 3]);
    destroy('heart');
    for (let i = 0; i < 4 && state.status === 'playing'; i++) fight();
    expect(state.status).toBe('clear');
  });

  it('no shot hangs in the air once the run has ended', () => {
    const shot = (state, extra) => ({
      ...{ id: state.nextId++, x: 30, y: 20, z: state.player.z - 60, vx: 0, vy: 0, vz: 0 },
      ...{ life: 9, damage: 20, radius: 0.5, targetId: null, targetPart: null, kind: 'laser' },
      ...extra,
    });
    const endings = {
      clear(state) {
        const boss = addEnemy(state, 'dart', 40, { hp: 1 });
        state.bossId = boss.id;
        state.shots.unshift(shot(state, { x: boss.x, y: boss.y, z: boss.z }));
      },
      over(state) {
        state.lives = 1;
        Object.assign(state.player, { shield: 1, invulnerable: 0 });
        state.enemyShots.push(shot(state, { x: state.player.x, y: state.player.y, z: state.player.z }));
      },
    };
    for (const [ending, cause] of Object.entries(endings)) {
      const state = playing();
      state.shots.push(shot(state));
      state.enemyShots.push(shot(state));
      cause(state);
      run(state, STEP);
      expect(state.status).toBe(ending);
      expect(state.shots).toEqual([]);
      expect(state.enemyShots).toEqual([]);
    }
  });

  it('closed armour only makes sparks', () => {
    const { state, boss } = bossFight();
    state.player.y = boss.y = 7;
    const { hp } = boss;
    const events = [...run(state, STEP, { fire: true }), ...run(state, 0.5)];
    expect(boss.hp).toBe(hp);
    expect(events).not.toContain('enemyHit');
  });

  it('every attack leaves a place to be safe', () => {
    // A pilot that only follows the marks survives a long fight without shooting.
    const { state } = bossFight();
    const pilot = createPilot({ reaction: 0.15, error: 0.5, attention: 1 });
    for (let phase = 1; phase <= 3; phase++) {
      const boss = state.enemies.find((e) => e.id === state.bossId);
      boss.bossPhase = phase;
      let hits = 0;
      for (let i = 0; i < 60 * 40; i++) {
        step(state, { ...pilot(state, STEP), fire: false }, STEP);
        hits += drainEvents(state).filter((e) => e.type === 'playerHit' && ['beam', 'ram'].includes(e.source)).length;
      }
      expect(hits).toBe(0);
    }
  });
});

describe('damage', () => {
  const incoming = (state) =>
    state.enemyShots.push({ id: 99, x: state.player.x, y: state.player.y, z: state.player.z - 8, vx: 0, vy: 0, vz: 50, life: 3 });

  it('enemy shots reduce the shield once per hit window', () => {
    const state = playing();
    incoming(state);
    incoming(state);
    const events = run(state, 0.3);
    expect(events.filter((e) => e === 'playerHit')).toHaveLength(1);
    expect(state.player.shield).toBeLessThan(PLAYER.maxShield);
  });

  it('a barrel roll deflects them', () => {
    const state = playing();
    incoming(state);
    expect(run(state, 0.3, { rollLeft: true })).toContain('deflect');
    expect(state.player.shield).toBe(PLAYER.maxShield);
  });

  it('losing a life clears the sky and gives time to recover', () => {
    const state = playing();
    state.player.shield = 1;
    incoming(state);
    for (let i = 0; i < 6; i++) state.enemyShots.push({ id: 200 + i, x: 0, y: 7, z: state.player.z - 60, vx: 0, vy: 0, vz: 30, life: 5 });
    addEnemy(state, 'mine', 80);
    expect(run(state, 0.25)).toContain('playerDown');
    expect(state.lives).toBe(PLAYER.lives - 1);
    expect(state.enemyShots).toHaveLength(0);
    expect(state.enemies).toHaveLength(0);
    expect(state.player.invulnerable).toBeGreaterThan(2);
  });

  it('scales with the difficulty', () => {
    const [easy, normal, hard] = ['easy', 'normal', 'hard'].map((difficulty) => {
      const state = createGame();
      startGame(state, { difficulty });
      state.stage = { ...state.stage, script: [] };
      incoming(state);
      run(state, 0.3);
      return state.stats.damageTaken;
    });
    expect(easy).toBeLessThan(normal);
    expect(normal).toBeLessThan(hard);
  });

  it('ends the game after the last life', () => {
    const state = playing();
    state.lives = 1;
    state.player.shield = 1;
    incoming(state);
    expect(run(state, 0.3)).toContain('over');
    expect(state.status).toBe('over');
  });
});

describe('stage', () => {
  it('spawns the script, then the boss, and clears when it falls', () => {
    const state = createGame();
    startGame(state);
    const events = [];
    for (let i = 0; i < 60 * 150 && state.bossId === null; i++) {
      state.player.invulnerable = 1;
      step(state, noInput(), STEP);
      events.push(...drainEvents(state).map((e) => e.type));
    }
    expect(state.scriptIndex).toBe(state.stage.script.length);
    expect(events).toContain('boss');
    const boss = state.enemies.find((e) => e.id === state.bossId);
    boss.hp = 1;
    state.player.bombs = 1;
    state.player.invulnerable = 1;
    step(state, { ...noInput(), bomb: true }, STEP);
    expect(state.status).toBe('clear');
  });

  /** Fly the whole stage with a pilot and collect what happened. */
  function fly(pilot, options, seconds = 300) {
    const state = createGame();
    startGame(state, options);
    const events = [];
    let bossAt = 0;
    let quiet = 0;
    let longestQuiet = 0;
    for (let t = 0; t < seconds && state.status === 'playing'; t += STEP) {
      step(state, pilot(state, STEP), STEP);
      if (state.bossId !== null && !bossAt) bossAt = state.time;
      events.push(...drainEvents(state));
      const p = state.player;
      const near = (o, range) => p.z - o.z > 0 && p.z - o.z < range;
      const busy = state.enemies.some((e) => near(e, 150) && Math.abs(e.x) < 90) || [...state.obstacles, ...state.gates].some((o) => near(o, 130));
      quiet = busy ? 0 : quiet + STEP;
      longestQuiet = Math.max(longestQuiet, quiet);
    }
    return { state, events, bossTime: state.time - bossAt, longestQuiet };
  }

  it.each([3, 8, 21])('an average pilot clears it on normal in 2.5 to 3.5 minutes (seed %i)', (seed) => {
    const { state, bossTime, longestQuiet } = fly(createPilot({ seed }), { seed });
    expect(state.status).toBe('clear');
    expect(state.time).toBeGreaterThan(150);
    expect(state.time).toBeLessThan(225);
    expect(bossTime).toBeGreaterThan(38);
    expect(bossTime).toBeLessThan(100);
    expect(longestQuiet).toBeLessThan(4);
  }, 20000);

  it('flying straight without firing survives the first 30 seconds', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { events } = fly(idlePilot, { seed }, 30);
      expect(events.some((e) => e.type === 'playerDown')).toBe(false);
    }
  });

  it('the optional hoops can all be threaded', () => {
    const { events, state } = fly((game) => {
      const p = game.player;
      p.invulnerable = 1;
      const gate = game.gates.find((g) => g.state === 'open') ?? { x: 0, y: 8 };
      return { ...noInput(), x: Math.max(-1, Math.min(1, (gate.x - p.x) * 0.3)), y: Math.max(-1, Math.min(1, (gate.y - p.y) * 0.3)) };
    }, {}, 60);
    expect(state.stats.gates).toBe(7);
    expect(events.some((e) => e.type === 'bonus')).toBe(true);
  });

  it('keeps radio lines short, apart and from known speakers', () => {
    const { events } = fly(createPilot(), { seed: 3 });
    const lines = events.filter((e) => e.type === 'message');
    expect(lines.length).toBeGreaterThan(15);
    for (const { speaker, text } of lines) {
      expect(['mara', 'tobi', 'quill', 'warden']).toContain(speaker);
      expect(text.length).toBeLessThanOrEqual(60);
    }
  });

  it('is deterministic', () => {
    const [a, b] = [0, 1].map(() => {
      const { state, events } = fly(createPilot({ seed: 5 }), { seed: 7 });
      return JSON.stringify([state.player, state.enemies, state.score, state.stats, events.length]);
    });
    expect(a).toBe(b);
  }, 20000);
});

describe('stages', () => {
  it('starts the stage that is asked for, and the first one for an unknown id', () => {
    for (const { id } of STAGES) expect(createGame({ stage: id }).stage.id).toBe(id);
    expect(createGame({ stage: 'nowhere' }).stage).toBe(STAGES[0]);
    expect(new Set(STAGES.map(({ id }) => id)).size).toBe(STAGES.length);
  });
});
