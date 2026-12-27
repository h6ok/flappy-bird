import { describe, expect, it } from 'vitest';
import { BOUNDS, PLAYER, STEP } from '../config.js';
import { createEnemy } from './enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from './game.js';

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
    const target = addEnemy(state, 'turret', 130, { x: 6 });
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
    for (let i = 0; i < 60 * 90 && state.bossId === null; i++) {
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

  it('is deterministic', () => {
    const [a, b] = [0, 0].map(() => {
      const state = createGame({ seed: 7 });
      startGame(state, { seed: 7 });
      run(state, 12, { x: 0.3, fire: true });
      return JSON.stringify([state.player, state.enemies, state.score]);
    });
    expect(a).toBe(b);
  });
});
