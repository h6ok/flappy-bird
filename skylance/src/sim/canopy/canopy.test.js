import { describe, expect, it } from 'vitest';
import { STEP } from '../../config.js';
import { createPilot, PILOTS } from '../bot.js';
import { damageEnemy } from '../combat.js';
import { spawnEnemy } from '../enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from '../game.js';
import { eel, exodus, glide, wheel } from './groups.js';
import { callBolt } from './lightning.js';
import { gust } from './wind.js';

function canopy(entries = [], options) {
  const state = createGame();
  startGame(state, { stage: 'canopy', ...options });
  state.stage = { ...state.stage, script: [], length: 1e6 };
  for (const entry of entries) spawnEnemy(state, entry, entry.z);
  drainEvents(state);
  return state;
}
function run(state, seconds, steer = () => ({}), each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += STEP) {
    step(state, { ...noInput(), ...steer(state) }, STEP);
    events.push(...drainEvents(state));
    each(state);
  }
  return events;
}
const count = (events, type) => events.filter((event) => event.type === type).length;
const safe = (state) => { state.player.invulnerable = 1; };
const lose = (state, boss, names) => { for (const p of boss.parts) if (names.test(p.name)) damageEnemy(state, boss, 1e3, 'laser', p); };
/** Stay under `x` while the lane follows, then leave. */
const lead = (x) => (state) => {
  const [bolt] = state.bolts;
  const goal = bolt?.locked ? bolt.x + (bolt.x > 0 ? -8 : 8) : x();
  return { x: Math.max(-1, Math.min(1, (goal - state.player.x) * 0.4)) };
};

describe('lightning', () => {
  it('follows the ship, then strikes the lane where it was', () => {
    const state = canopy();
    callBolt(state);
    const events = run(state, 1.5, () => ({ x: 1 }));
    expect(state.bolts[0].x).toBeGreaterThan(8);
    expect(count(events, 'leader')).toBe(0);
    const { x } = state.bolts[0];
    const rest = run(state, 2.2, () => ({ x: -1 }));
    expect(count(rest, 'leader')).toBe(1);
    expect(count(rest, 'strike')).toBe(3);
    expect(count(rest, 'playerHit')).toBe(0);
    expect(rest.find((event) => event.type === 'strike').x).toBeCloseTo(x, 0);
  });

  it('hits a ship that stays', () => {
    const state = canopy();
    callBolt(state);
    expect(count(run(state, 3.5), 'playerHit')).toBe(1);
  });

  it('jumps from lantern to lantern, and pays for a chain', () => {
    const spots = [[-1, 60], [3, 72], [9, 84]].map(([x, ahead]) => ({ type: 'lantern', x, y: 9, z: -ahead - 115 }));
    const state = canopy([...spots, { type: 'lantern', x: -13, y: 9, z: -300 }]);
    callBolt(state);
    const events = run(state, 3.4, undefined, safe);
    expect(count(events, 'enemyDown')).toBe(3);
    expect(state.enemies).toHaveLength(1);
  });

  it('is gone with the ship it was looking for', () => {
    const state = canopy();
    callBolt(state);
    state.player.shield = 1;
    callBolt(state, { x: 0 });
    run(state, 3, undefined, (s) => { if (s.lives < 3) expect(s.bolts).toHaveLength(0); });
    expect(state.lives).toBe(2);
  });
});

describe('wind', () => {
  it('moves a ship that lets it, and can be steered against', () => {
    const drift = (x) => {
      const state = canopy();
      gust(state, 1, 0, 1);
      run(state, 1, () => ({ x }));
      return state.player.x;
    };
    expect(drift(0)).toBeGreaterThan(4);
    expect(drift(-1)).toBeLessThan(-4);
  });
});

describe('shrikes', () => {
  it('come down on the marked spot, with room between the blades', () => {
    const hits = (place) => {
      const state = canopy(wheel(0, 10));
      return count(run(state, 7, (s) => place(s)), 'playerHit');
    };
    expect(hits(() => ({}))).toBeGreaterThan(0);
    // Turning with them, a quarter ahead of a blade.
    expect(hits((s) => {
      const { mill } = s.groups['0-shrike'] ?? {};
      if (!mill?.hub) return {};
      const angle = mill.angle + Math.PI / 2;
      const [x, y] = [mill.hub.x + Math.cos(angle) * 6, mill.hub.y + Math.sin(angle) * 6];
      return { x: (x - s.player.x) * 0.5, y: (y - s.player.y) * 0.5 };
    })).toBe(0);
  });

  it('that flee do no harm and do not count', () => {
    const state = canopy(exodus(0, 14));
    const events = run(state, 8);
    expect(count(events, 'playerHit') + count(events, 'enemyFire')).toBe(0);
    expect(state.stats.enemiesSpawned).toBe(0);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('a ray', () => {
  it('throws the ship aside with its wake', () => {
    const state = canopy(glide(0, 1));
    const events = run(state, 9, undefined, safe);
    expect(count(events, 'gust')).toBe(1);
    expect(Math.abs(state.player.x)).toBeGreaterThan(3);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('a storm eel', () => {
  it('is only open to shots after lightning', () => {
    const state = canopy([eel(0, 1)]);
    const [e] = state.enemies;
    let open = 0;
    run(state, 4, undefined, () => { safe(state); if (e.parts[0].open) open += 1; });
    expect(open).toBe(0);
    callBolt(state);
    const events = run(state, 4, lead(() => e.x), () => { safe(state); if (e.parts[0].open) open += 1; });
    expect(count(events, 'strike')).toBe(3);
    expect(open).toBeGreaterThan(20);
    lose(state, e, /gills/);
    expect(e.hp).toBeLessThanOrEqual(0);
  });
});

describe('the Mantle', () => {
  it('splits only where the strike comes down', () => {
    const at = (offset) => {
      const state = canopy([{ type: 'mantle', x: 0, y: 0, path: 'none' }]);
      const [e] = state.enemies;
      const split = new Set();
      run(state, 14, lead(() => e.x + offset), () => { safe(state); for (const p of e.parts) if (p.open) split.add(p.name); });
      return [...split];
    };
    expect(at(-9)).toEqual(['ventLeft']);
    expect(at(9)).toEqual(['ventRight']);
  });
  it('climbs away in the end', () => {
    const state = canopy([{ type: 'mantle', x: 0, y: 0, path: 'none' }]);
    run(state, 95, () => ({ x: 1 }), safe);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('Nimbus', () => {
  const fight = () => {
    const state = canopy([{ type: 'nimbus', x: 0, y: 0 }]);
    const [boss] = state.enemies;
    state.bossId = boss.id;
    return { state, boss };
  };

  it('has as much strength as its parts', () => {
    const { boss } = fight();
    expect(boss.hp).toBe(boss.parts.reduce((sum, p) => sum + p.hp, 0));
  });

  it('opens an arm to a strike that is led into it, and at last without one', () => {
    const opens = (steer) => {
      const { state, boss } = fight();
      let at = null;
      run(state, 34, steer(boss), () => { safe(state); if (at === null && boss.parts.some((p) => p.open)) at = boss.t; });
      return at;
    };
    const led = opens((boss) => lead(() => boss.x + 4.2));
    const alone = opens(() => () => ({}));
    expect(led).toBeLessThan(13);
    expect(alone).toBeGreaterThan(led);
  });

  it('goes through its phases without a jump, and leaves instead of dying', () => {
    const { state, boss } = fight();
    const events = [];
    const jumps = [];
    let was = null;
    for (const [seconds, organs] of [[24, /knot/], [22, /lamp/], [30, /heart/], [16, null]]) {
      events.push(...run(state, seconds, undefined, () => {
        safe(state);
        const far = was ? Math.hypot(boss.x - was.x, boss.y - was.y, boss.ahead - was.ahead) : 0;
        if (far > 1.5) jumps.push([boss.mode, far]);
        was = { x: boss.x, y: boss.y, ahead: boss.ahead };
      }));
      if (organs) lose(state, boss, organs);
    }
    expect(jumps).toEqual([]);
    expect(events.filter((event) => event.type === 'bossPhase').map((event) => event.phase)).toEqual([1, 2, 3]);
    expect(state.status).toBe('clear');
    expect(boss.calm).toBe(1);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('the storm', () => {
  it('can be played by name, and holds what a stage needs', () => {
    const state = createGame();
    startGame(state, { stage: 'canopy' });
    expect(state.stage.id).toBe('canopy');
    const { script, length } = state.stage;
    expect(Math.max(...script.map(({ at }) => at))).toBeLessThan(length);
    const lines = script.filter(({ kind }) => kind === 'message');
    expect(lines.filter(({ text }) => text.length > 60)).toEqual([]);
    lines.reduce((last, line) => {
      expect(line.at - last.at, line.text).toBeGreaterThan(100);
      return line;
    });
  });

  it('can be finished, and leaves neither lightning nor wind to the next game', () => {
    const state = createGame();
    startGame(state, { stage: 'canopy', seed: 3 });
    const pilot = createPilot({ ...PILOTS.good, seed: 5 });
    for (let t = 0; t < 420 && state.status === 'playing'; t += STEP) step(state, pilot(state, STEP), STEP);
    expect(state.status).toBe('clear');
    startGame(state, { stage: 'coast' });
    expect([state.bolts.length, state.storm, state.wind.x, state.wind.left]).toEqual([0, null, 0, 0]);
  });
});
