import { describe, expect, it } from 'vitest';
import { incomingShots, wallAhead } from './threats.js';

const state = (changes) => ({ speed: 40, player: { x: 0, y: 7, z: 0, vx: 0, vy: 0 }, enemyShots: [], obstacles: [], ...changes });
const shot = (changes) => ({ x: 0, y: 7, z: -40, vx: 0, vy: 0, vz: 20, ...changes });

describe('threats', () => {
  it('warns of shots that will hit soon, nearest first', () => {
    const found = incomingShots(state({ enemyShots: [shot(), shot({ z: -20 })] }));
    expect(found.map((s) => s.z)).toEqual([-20, -40]);
  });

  it('ignores shots that miss, are far away, have passed or were deflected', () => {
    const enemyShots = [shot({ x: 9 }), shot({ z: -200 }), shot({ z: 5 }), shot({ deflected: true }), shot({ vz: -90 })];
    expect(incomingShots(state({ enemyShots }))).toEqual([]);
  });

  it('sees only walls on the flight path', () => {
    const wall = { x: 0, y: 10, z: -30, hw: 3, hh: 10, hd: 3 };
    expect(wallAhead(state({ obstacles: [wall] }))).toBe(true);
    expect(wallAhead(state({ obstacles: [{ ...wall, x: 12 }] }))).toBe(false);
    expect(wallAhead(state({ obstacles: [{ ...wall, z: -200 }] }))).toBe(false);
  });
});
