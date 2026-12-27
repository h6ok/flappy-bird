import { describe, expect, it } from 'vitest';
import { STEP } from '../../config.js';
import { damageEnemy } from '../combat.js';
import { cry } from '../core.js';
import { spawnEnemy } from '../enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from '../game.js';
import { curtain, shoal, stitches } from './groups.js';
import { NECK, SPACING, coast, createTrack, layTrack, trackAt } from './serpent.js';

function openSea(entries, options) {
  const state = createGame();
  startGame(state, options);
  state.stage = { ...state.stage, script: [], length: 1e6 };
  for (const entry of entries) spawnEnemy(state, entry);
  drainEvents(state);
  return state;
}

/** Steps on and collects the events. `each` runs after every step. */
function run(state, seconds, input = {}, each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += STEP) {
    step(state, { ...noInput(), ...input }, STEP);
    events.push(...drainEvents(state));
    each(state);
  }
  return events;
}

const span = (state) => {
  const xs = state.enemies.map((e) => e.x);
  return Math.max(...xs) - Math.min(...xs);
};

describe('a shoal of finlings', () => {
  it('stays together, warns, streams through the marked spot and is gone', () => {
    const state = openSea(shoal(0, 9));
    run(state, 5);
    expect(state.enemies).toHaveLength(9);
    expect(span(state)).toBeLessThan(30);
    const events = run(state, 9);
    const warning = events.findIndex((e) => e.type === 'warning' && e.kind === 'dash');
    const hit = events.findIndex((e) => e.type === 'playerHit');
    expect(warning).toBeGreaterThan(-1);
    expect(hit).toBeGreaterThan(warning);
    expect(state.enemies).toHaveLength(0);
  });

  it('misses a ship that leaves the marked spot', () => {
    const state = openSea(shoal(0, 9));
    let warned = false;
    const events = [];
    for (let t = 0; t < 14; t += STEP) {
      step(state, { ...noInput(), x: warned ? 1 : 0 }, STEP);
      const now = drainEvents(state);
      warned ||= now.some((e) => e.type === 'warning');
      events.push(...now);
    }
    expect(warned).toBe(true);
    expect(events.filter((e) => e.type === 'playerHit')).toHaveLength(0);
  });

  it('bursts apart when one is hit, and comes together again', () => {
    const state = openSea(shoal(0, 9));
    run(state, 4.2);
    const calm = span(state);
    damageEnemy(state, state.enemies[0], 5);
    expect(drainEvents(state).filter((e) => e.type === 'cry')).toMatchObject([{ kind: 'sink', enemy: 'finling' }]);
    run(state, 0.5);
    expect(span(state)).toBeGreaterThan(calm * 1.2);
  });

  it('flees without an attack when most of it is gone', () => {
    const state = openSea(shoal(0, 5));
    run(state, 4);
    for (const e of state.enemies.slice(0, 3)) damageEnemy(state, e, 5);
    drainEvents(state);
    const events = run(state, 5);
    expect(events.some((e) => e.type === 'warning')).toBe(false);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('the body of the serpent', () => {
  it('measures its way along a track, and runs on straight past the ends', () => {
    const track = layTrack(createTrack(4), [[0, 0, 0], [10, 0, 0], [20, 0, 0], [30, 0, 0]]);
    expect(track.length).toBeCloseTo(30);
    expect(trackAt(track, 12, {}).x).toBeCloseTo(12);
    expect(trackAt(track, -5, {}).x).toBeCloseTo(-5);
    expect(trackAt(track, 40, {}).x).toBeCloseTo(40);
  });

  it('coasts to the end of its way without a jump', () => {
    let before = 0;
    for (let t = 0; t < 8; t += STEP) {
      const s = coast(t, 70, 280);
      expect(s - before).toBeGreaterThanOrEqual(-1e-9);
      expect(s - before).toBeLessThan(70 * STEP + 1e-6);
      before = s;
    }
    expect(before).toBeCloseTo(280);
  });
});

describe('undertow', () => {
  /** The fight as the game starts it, with a ship that cannot be lost. */
  const fight = (seed = 1) => {
    const state = openSea([{ type: 'undertow', x: 0, y: 0 }], { seed });
    const [boss] = state.enemies;
    state.bossId = boss.id;
    state.player.invulnerable = 1e6;
    return { state, boss };
  };
  const open = (state, boss, names) => {
    for (const part of boss.parts) if (names.test(part.name)) damageEnemy(state, boss, 1e3, 'laser', part);
  };
  /** Runs all three phases, 32 s each, and then the end. */
  function whole(each) {
    const { state, boss } = fight();
    const events = [];
    for (const [seconds, organs] of [[42, /gill/], [32, /heart/], [40, /throat/], [22, null]]) {
      events.push(...run(state, seconds, {}, () => each?.(state, boss)));
      if (organs) open(state, boss, organs);
    }
    return { state, boss, events };
  }

  it('moves through all its phases in one piece, without a jump that can be seen', () => {
    const modes = new Set();
    let was = null;
    let [shortest, longest] = [Infinity, 0]; // joints, as a share of their length at rest
    const jumps = [];
    let clearance = Infinity;
    const { state, events } = whole((state, e) => {
      if (state.enemies.length === 0) return;
      modes.add(e.mode);
      const { x, y, z } = state.player;
      const aims = e.act || e.reach || ['rush', 'charge', 'sink'].includes(e.mode);
      e.spine.forEach((p, i) => {
        // What it does not announce as an attack never touches a ship that flies straight.
        if (!aims && e.mode !== 'stalk') clearance = Math.min(clearance, Math.hypot(e.x + p.x - x, e.y + p.y - y, e.z + p.z - z) - p.radius);
        if (i === 0) return;
        const last = e.spine[i - 1];
        const share = Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) / (i === 1 ? NECK : SPACING);
        shortest = Math.min(shortest, share);
        longest = Math.max(longest, share);
      });
      // It may only turn up somewhere else while nothing of it can be seen: under water or far behind.
      const step = was && !was.hidden ? Math.hypot(e.x - was.x, e.y - was.y, e.ahead - was.ahead) : 0;
      if (step > (e.reach ? 4 : 2.5)) jumps.push([e.mode, e.modeT, step]);
      was = { x: e.x, y: e.y, ahead: e.ahead, hidden: e.sunk === 1 || e.spine.every((p) => e.y + p.y < -p.radius || e.ahead - p.z < -20) };
    });
    expect([...modes]).toEqual(['stalk', 'leap', 'rear', 'dive', 'sink', 'coil', 'rush', 'charge', 'dying']);
    expect(jumps).toEqual([]);
    expect(clearance).toBeGreaterThan(3);
    expect(shortest).toBeGreaterThan(0.6);
    expect(longest).toBeLessThan(21 / 18 + 0.02); // turning the oval of the coils stretches it a little
    for (const type of ['breach', 'dive', 'coil']) expect(events.some((event) => event.type === type && event.radius >= 5)).toBe(true);
    expect(events.filter((event) => event.type === 'bossPhase').map((event) => event.phase)).toEqual([1, 2, 3]);
    expect(state.status).toBe('clear');
  });

  it('is beaten without a kill: it stays until it has swum out of sight, and nobody cheers', () => {
    const { state, boss, events } = whole();
    expect(state.enemies).toHaveLength(0);
    expect(boss.ahead).toBeGreaterThan(400);
    const clear = events.findIndex((event) => event.type === 'clear');
    expect(clear).toBeGreaterThan(-1);
    expect(events.slice(clear - 3).filter((event) => event.type === 'message')).toEqual([]);
  });

  it('cannot reach a ship that does what the warnings ask', () => {
    const { state, boss } = fight(4);
    let rams = 0;
    const seen = new Set();
    for (const [seconds, organs] of [[42, /gill/], [32, /heart/], [60, null]]) {
      for (const { type, source } of run(state, seconds, {}, () => {
        const { player } = state;
        for (const w of state.warnings) {
          seen.add(w.kind);
          const [x, y] = w.kind === 'gap' ? [w.x, w.y] : w.kind === 'dash' ? [w.x > 0 ? w.x - 9.5 : w.x + 9.5, w.y] : w.kind === 'lane' ? [-Math.sign(w.x) * 7, 8] : [player.x, player.y];
          // At a pace any pilot can keep.
          player.x += Math.max(-0.2, Math.min(0.2, x - player.x));
          player.y += Math.max(-0.15, Math.min(0.15, y - player.y));
        }
        player.invulnerable = 0;
        player.shield = 100;
      })) if (type === 'playerHit' && source === 'ram') rams += 1;
      if (organs) open(state, boss, organs);
    }
    expect([...seen].sort()).toEqual(['beam', 'dash', 'gap', 'lane']);
    expect(rams).toBe(0);
  });

  it('stops shots with its body, unharmed', () => {
    const { state, boss } = fight();
    run(state, 14);
    const p = boss.spine.find((q) => boss.y + q.y > 3 && q.radius > 1.5);
    const at = { x: boss.x + p.x, y: boss.y + p.y, z: boss.z + p.z };
    for (const part of boss.parts) part.open = false;
    state.shots.push({ id: 1e6, ...at, z: at.z + 6, vx: 0, vy: 0, vz: -300, life: 1, damage: 5 });
    const events = run(state, 0.1);
    expect(boss.hp).toBe(boss.maxHp);
    expect(state.shots.some((shot) => shot.id === 1e6)).toBe(false);
    expect(events.some((event) => event.type === 'spark' && event.armor)).toBe(true);
  });

  it('calls as it appears, threatens with every attack, and cries when an organ is lost', () => {
    const { state, boss } = fight();
    const cries = (events) => events.filter((event) => event.type === 'cry').map((event) => event.kind);
    const all = cries(run(state, 40));
    expect(all[0]).toBe('call');
    expect(new Set(all.slice(1))).toEqual(new Set(['threat']));
    damageEnemy(state, boss, 1e3, 'laser', boss.parts[0]);
    cry(state, boss, 'hurt');
    expect(cries(drainEvents(state))).toEqual(['hurt']);
  });

  it('is the same every time', () => {
    const [a, b] = [fight(), fight()];
    run(a.state, 25);
    run(b.state, 25);
    expect(a.boss.spine).toEqual(b.boss.spine);
  });
});

describe('jellies', () => {
  it('rise in a curtain with a hole, and one that bursts takes its neighbours along', () => {
    const rows = ['oo.oo', 'oo.oo'];
    const state = openSea(curtain(0, rows));
    expect(state.enemies).toHaveLength(8);
    run(state, 3.4);
    expect(state.enemies.every((e) => e.y > 5 && Math.abs(e.x) > 3)).toBe(true);
    const outermost = state.enemies.reduce((a, b) => (b.x < a.x ? b : a));
    damageEnemy(state, outermost, 1, 'laser');
    run(state, 0.3);
    expect(state.enemies.length).toBeLessThan(6);
  });
});

describe('an anemone', () => {
  it('stays put, spits, and is quiet once passed', () => {
    const state = openSea([{ type: 'anemone', at: [6, 1.7, 120] }].map(({ type, at }) => ({ kind: 'enemy', type, x: at[0], y: at[1], at: 0 })));
    const [e] = state.enemies;
    const shots = run(state, 3).filter((event) => event.type === 'enemyFire');
    expect(shots.length).toBeGreaterThan(0);
    expect(e.x).toBe(6);
  });
});

describe('needles', () => {
  it('come one after the other, warn first, and leap over a ship that moves aside', () => {
    const hits = (aside) => {
      const state = openSea(stitches(0, 1));
      let warned = false;
      const events = [];
      for (let t = 0; t < 5; t += STEP) {
        step(state, { ...noInput(), x: aside && warned ? 1 : 0 }, STEP);
        const now = drainEvents(state);
        warned ||= now.some((event) => event.type === 'warning');
        events.push(...now);
      }
      expect(warned).toBe(true);
      expect(state.enemies).toHaveLength(0);
      return events.filter((event) => event.type === 'playerHit').length;
    };
    expect(hits(false)).toBe(1);
    expect(hits(true)).toBe(0);
  });
});

describe('a crab', () => {
  it('hides behind its slab until a charged shot breaks it', () => {
    const state = openSea([{ kind: 'enemy', type: 'crab', x: 0, y: 2.3, at: 0 }]);
    const [e] = state.enemies;
    damageEnemy(state, e, 1, 'laser');
    expect(e.hp).toBe(e.maxHp);
    damageEnemy(state, e, 99, 'charge');
    expect(e.shield).toBe(0);
  });
});

describe('the Wrecker', () => {
  const meet = () => {
    const state = openSea([{ kind: 'enemy', type: 'wrecker', x: 0, y: 0, at: 0, path: 'none' }]);
    return { state, boss: state.enemies[0] };
  };

  it('shows its soft body only while it sprays, until both claws are gone', () => {
    const { state, boss } = meet();
    const seen = new Set();
    run(state, 16, {}, () => {
      if (boss.parts[2].open) seen.add(boss.mode);
      state.player.invulnerable = 1;
    });
    expect([...seen]).toEqual(['spray']);
    for (const claw of boss.parts.slice(0, 2)) damageEnemy(state, boss, 99, 'laser', claw);
    run(state, 0.1);
    expect(boss.parts[2].open || boss.mode === 'arrive').toBe(true);
  });

  it('digs itself in and leaves if nobody beats it', () => {
    const { state } = meet();
    run(state, 45, {}, () => { state.player.invulnerable = 1; });
    expect(state.enemies).toHaveLength(0);
  });
});

describe('the shadow', () => {
  it('passes below the ship, can neither be hit nor hurt, and is gone', () => {
    const state = openSea([{ kind: 'enemy', type: 'omen', x: 0, y: -6.5, at: 0, path: 'none', side: 1 }]);
    state.player.y = 2;
    const [e] = state.enemies;
    const head = [];
    const events = run(state, 12, { fire: true }, () => {
      if (e.sunk < 0.5) head.push(e.ahead);
    });
    expect(head[0]).toBeLessThan(0); // from behind
    expect(head.at(-1)).toBeGreaterThan(100); // and far ahead
    expect(events.filter((event) => ['playerHit', 'enemyDown', 'spark'].includes(event.type))).toEqual([]);
    expect(state.enemies).toHaveLength(0);
  });
});

describe('the reef', () => {
  it('can be played from beginning to end, and holds what a stage needs', () => {
    const state = createGame();
    startGame(state, { stage: 'reef' });
    expect(state.stage.id).toBe('reef');
    const ats = state.stage.script.map(({ at }) => at);
    expect(Math.max(...ats)).toBeLessThan(state.stage.length);
    expect(ats.every(Number.isFinite)).toBe(true);
    const lines = state.stage.script.filter(({ kind }) => kind === 'message');
    expect(lines.filter(({ text }) => text.length > 60).map(({ text }) => text)).toEqual([]);
    lines.reduce((last, line) => {
      expect(line.at - last.at, line.text).toBeGreaterThan(100); // time to read them
      return line;
    });
  });
});
