import { describe, expect, it } from 'vitest';
import { STEP } from '../../config.js';
import { damageEnemy } from '../combat.js';
import { cry } from '../core.js';
import { spawnEnemy } from '../enemies.js';
import { createGame, drainEvents, noInput, startGame, step } from '../game.js';
import { shoal } from './finling.js';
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
  const swim = () => openSea([{ type: 'undertow', x: 0, y: 0 }]);

  it('leaps, rears up, dives and coils, in one piece and clear of a ship that flies straight', () => {
    const state = swim();
    const [e] = state.enemies;
    const modes = new Set();
    let was = null;
    // Extremes over all points and steps.
    let clearance = Infinity;
    let [shortest, longest] = [Infinity, 0]; // joints, as a share of their length at rest
    let seenJumping = 0;
    const events = run(state, 45, {}, () => {
      modes.add(e.mode);
      const { x, y, z } = state.player;
      e.spine.forEach((p, i) => {
        clearance = Math.min(clearance, Math.hypot(e.x + p.x - x, e.y + p.y - y, e.z + p.z - z) - p.radius);
        if (i === 0) return;
        const last = e.spine[i - 1];
        const share = Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) / (i === 1 ? NECK : SPACING);
        shortest = Math.min(shortest, share);
        longest = Math.max(longest, share);
      });
      // It may only turn up somewhere else while nothing of it can be seen: under water or far behind.
      if (was && !was.hidden && Math.hypot(e.x - was.x, e.y - was.y, e.ahead - was.ahead) > 2.5) seenJumping += 1;
      was = { x: e.x, y: e.y, ahead: e.ahead, hidden: e.spine.every((p) => e.y + p.y < -p.radius || e.ahead - p.z < -20) };
    });
    expect([...modes]).toEqual(['leap', 'rear', 'dive', 'coil', 'sweep']);
    expect(seenJumping).toBe(0);
    expect(clearance).toBeGreaterThan(3);
    expect(shortest).toBeGreaterThan(0.6);
    expect(longest).toBeLessThan(21 / 18 + 0.02); // turning the oval of the coils stretches it a little
    for (const type of ['breach', 'dive', 'coil']) expect(events.some((event) => event.type === type && event.radius >= 5)).toBe(true);
  });

  it('calls once as it appears, cries when an organ is lost, and not too often', () => {
    const state = swim();
    const [e] = state.enemies;
    const cries = (events) => events.filter((event) => event.type === 'cry').map((event) => event.kind);
    expect(cries(run(state, 45))).toEqual(['call']);
    damageEnemy(state, e, 1e3, 'laser', e.parts[0]);
    cry(state, e, 'hurt');
    expect(cries(drainEvents(state))).toEqual(['hurt']);
    for (const part of e.parts) damageEnemy(state, e, 1e3, 'laser', part);
    expect(cries(drainEvents(state))).toEqual(['sink']);
  });

  it('is the same every time', () => {
    const [a, b] = [swim(), swim()];
    run(a, 25);
    run(b, 25);
    expect(a.enemies[0].spine).toEqual(b.enemies[0].spine);
  });
});
