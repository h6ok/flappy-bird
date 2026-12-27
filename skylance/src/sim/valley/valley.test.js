import { describe, expect, it } from 'vitest';
import { STEP } from '../../config.js';
import { createPilot, PILOTS } from '../bot.js';
import { damageEnemy } from '../combat.js';
import { spawnEnemy } from '../enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from '../game.js';
import { flock, burrow, roost, web } from './groups.js';

function valley(entries, options) {
  const state = createGame();
  startGame(state, { stage: 'valley', ...options });
  state.stage = { ...state.stage, script: [], length: 1e6 };
  for (const entry of entries) spawnEnemy(state, entry, entry.path === 'roost' || entry.type === 'borer' ? -entry.at : undefined);
  drainEvents(state);
  return state;
}

/** Steps on and collects the events. `steer` gives the input of each step. */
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

describe('moths', () => {
  /** How far apart they are, seen from the ship. */
  const span = ({ enemies }) => Math.max(...enemies.map((e) => e.x)) - Math.min(...enemies.map((e) => e.x));

  it('gather before a light, so that one charged shot takes them all', () => {
    const state = valley(flock(0, 6));
    run(state, 5, undefined, safe);
    const loose = span(state);
    const lit = run(state, 2, () => ({ fire: true }), safe);
    expect(count(lit, 'charged')).toBe(1);
    expect(span(state)).toBeLessThan(Math.min(8, loose));
    const events = run(state, 1.2, undefined, safe);
    expect(events.find((event) => event.type === 'chain')?.count).toBeGreaterThanOrEqual(5);
  });

  it('come for the light if it is held too long, each with a warning', () => {
    const state = valley(flock(0, 6));
    run(state, 4, undefined, safe);
    const events = run(state, 6, () => ({ fire: true }), safe);
    expect(events.filter((event) => event.type === 'warning' && event.kind === 'dash').length).toBeGreaterThan(2);
  });

  it('leave by themselves', () => {
    const state = valley(flock(0, 6));
    run(state, 26, undefined, safe);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('a roost', () => {
  const spots = Array.from({ length: 8 }, (_, i) => [i * 20, i % 2 ? -10 : 10, 7]);
  it('sleeps on while the ship flies dark, and does not count against the rank', () => {
    const state = valley(roost(220, spots));
    const events = run(state, 14);
    expect(count(events, 'warning') + count(events, 'playerHit') + count(events, 'enemyFire')).toBe(0);
    expect(state.stats.enemiesSpawned).toBe(0);
    expect(state.enemies).toHaveLength(0);
  });

  it('wakes to a light and attacks', () => {
    const state = valley(roost(220, spots));
    const events = run(state, 9, () => ({ fire: true }), safe);
    expect(count(events, 'warning')).toBeGreaterThan(1);
  });
});

describe('a borer', () => {
  const hits = (steer) => count(run(valley(burrow(0, 1)), 6, steer), 'playerHit');
  const warned = (state) => state.warnings.length > 0;
  it('bursts out where the ship will be at the speed it hears', () => {
    expect(hits()).toBe(1);
  });
  it('misses a ship that boosts or steers aside', () => {
    expect(hits((state) => ({ boost: warned(state) || state.speed > 60 }))).toBe(0);
    expect(hits((state) => ({ x: warned(state) ? 1 : 0 }))).toBe(0);
  });
  it('can be shot by a ship that brakes', () => {
    const state = valley(burrow(0, 1));
    let seen = 0;
    run(state, 6, (s) => ({ brake: warned(s) || s.speed < 35 }), () => {
      const [e] = state.enemies;
      if (e?.up > 0.9 && e.ahead > 8) seen += STEP;
    });
    expect(seen).toBeGreaterThan(0.25);
  });
});

describe('a pod', () => {
  const burst = (source) => {
    const state = valley([{ kind: 'enemy', type: 'pod', x: 0, y: 7 }]);
    damageEnemy(state, state.enemies[0], 9, source);
    return { shots: state.enemyShots.length, events: drainEvents(state) };
  };
  it('throws seeds when lasers burst it, and none after a charged shot', () => {
    expect(burst('laser').shots).toBeGreaterThan(2);
    expect(burst('charge').shots).toBe(0);
    expect(count(burst('charge').events, 'spores')).toBe(1);
  });
  it('is not what lasers bend towards', () => {
    const state = valley([{ kind: 'enemy', type: 'pod', x: 2, y: 7 }]);
    state.player.y = 7;
    let fired = false;
    run(state, 0.3, () => ({ fire: !fired }), () => { fired = true; });
    expect(state.shots.length).toBeGreaterThan(0);
    expect(state.shots.every((shot) => Math.abs(shot.vx) < 1)).toBe(true);
  });
});

describe('a web', () => {
  const pass = (x, y, cut = false) => {
    const state = valley([web(0, 5, 7)]);
    Object.assign(state.player, { x, y });
    if (cut) damageEnemy(state, state.enemies[0], 99);
    return count(run(state, 5), 'playerHit');
  };
  it('catches a ship beside the hole only, and falls with its owner', () => {
    expect(pass(-6, 7)).toBe(1);
    expect(pass(5, 7)).toBe(0);
    expect(pass(-6, 7, true)).toBe(0);
  });
});

describe('the Stag', () => {
  const meet = () => valley([{ kind: 'enemy', type: 'stag', x: 0, y: 0, path: 'none' }]);

  it('ploughs into the soil and bares its back only if the ship leaves once its horns are down', () => {
    const state = meet();
    const open = new Set();
    let side = 0;
    const events = run(state, 9, (s) => {
      side = s.warnings.some((w) => w.kind === 'beam') ? 1 : side;
      return { x: side };
    }, () => { for (const e of state.enemies) if (e.parts.some((p) => p.open)) open.add(e.mode); });
    expect([...open]).toEqual(['stuck']);
    expect(events.filter((event) => event.source === 'ram')).toHaveLength(0);
    expect(events.filter((event) => event.type === 'breach' && event.radius === 6).length).toBeGreaterThan(0);
  });

  it('hits a ship that stays, and stays armoured', () => {
    const state = meet();
    let open = false;
    const events = run(state, 7, undefined, () => { open ||= state.enemies.some((e) => e.parts?.some((p) => p.open)); });
    expect(events.filter((event) => event.source === 'ram')).toHaveLength(1);
    expect(open).toBe(false);
  });

  it('flies off in the end', () => {
    const state = meet();
    run(state, 60, undefined, safe);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('the Velvet Queen', () => {
  const fight = () => {
    const state = valley([{ type: 'velvet', x: 0, y: 0 }]);
    const [boss] = state.enemies;
    state.bossId = boss.id;
    return { state, boss };
  };
  const lose = (state, boss, names) => { for (const p of boss.parts) if (names.test(p.name)) damageEnemy(state, boss, 1e3, 'laser', p); };

  it('opens the eyes on her wings in pairs', () => {
    const { state, boss } = fight();
    const seen = new Set();
    run(state, 25, undefined, () => {
      safe(state);
      seen.add(boss.parts.filter((p) => p.open).map((p) => p.name).join());
    });
    expect([...seen].sort()).toEqual(['', 'eyeHighLeft,eyeHighRight', 'eyeLowLeft,eyeLowRight']);
  });

  it('comes to a light in the dark with her throat open, and opens later without one', () => {
    const opens = (fire) => {
      const { state, boss } = fight();
      run(state, 7, undefined, safe);
      lose(state, boss, /eye/);
      let at = null;
      run(state, 25, () => ({ fire }), () => {
        safe(state);
        if (at === null && boss.parts[4].open) at = boss.t;
      });
      return at;
    };
    expect(opens(true)).toBeLessThan(opens(false) - 3);
  });

  it('goes through her phases without a jump, and settles instead of dying', () => {
    const { state, boss } = fight();
    const events = [];
    const jumps = [];
    let was = null;
    for (const [seconds, organs] of [[24, /eye/], [22, /throat/], [30, /heart/], [16, null]]) {
      events.push(...run(state, seconds, undefined, () => {
        safe(state);
        const step = was ? Math.hypot(boss.x - was.x, boss.y - was.y, boss.ahead - was.ahead) : 0;
        if (step > 2.2 && boss.mode !== 'return') jumps.push([boss.mode, step]);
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

describe('the valley', () => {
  it('can be played by name, and holds what a stage needs', () => {
    const state = createGame();
    startGame(state, { stage: 'valley' });
    expect(state.stage.id).toBe('valley');
    const { script, length } = state.stage;
    expect(Math.max(...script.map(({ at }) => at))).toBeLessThan(length);
    const lines = script.filter(({ kind }) => kind === 'message');
    expect(lines.filter(({ text }) => text.length > 60)).toEqual([]);
    lines.reduce((last, line) => {
      expect(line.at - last.at, line.text).toBeGreaterThan(100);
      return line;
    });
  });

  it('can be finished', () => {
    const state = createGame();
    startGame(state, { stage: 'valley', seed: 3 });
    const pilot = createPilot({ ...PILOTS.good, seed: 5 });
    for (let t = 0; t < 420 && state.status === 'playing'; t += STEP) step(state, pilot(state, STEP), STEP);
    expect(state.status).toBe('clear');
  });
});
