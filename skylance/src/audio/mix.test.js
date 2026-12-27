import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../sim/enemies.js';
import { EVENT_SOUNDS, duckFor, voiceOf } from './mix.js';

const KINDS = ['call', 'threat', 'hurt', 'sink'];
const state = { stage: { boss: 'warden' }, enemies: [{ id: 4, type: 'urchin', radius: 1 }, { id: 5, type: 'whale', radius: 9 }] };

describe('voices of creatures', () => {
  it('every kind of cry has a voice', () => {
    for (const kind of KINDS) {
      const [, options] = EVENT_SOUNDS.cry({ type: 'cry', id: 1, enemy: 'undertow', kind, x: 2, z: -40 }, state);
      expect(options).toMatchObject({ kind, x: 2, z: -40 });
      expect(options.pitch).toBeGreaterThan(20);
    }
  });

  it('gives a creature it does not know a voice by its size', () => {
    const say = (id, enemy) => EVENT_SOUNDS.cry({ type: 'cry', id, enemy, kind: 'call' }, state);
    const [[small, urchin], [large, whale]] = [say(4, 'urchin'), say(5, 'whale')];
    expect([small, large]).toEqual(['cry', 'roar']);
    expect(whale.pitch).toBeLessThan(urchin.pitch);
    expect(whale.seconds).toBeGreaterThan(urchin.seconds);
    expect(say(99, 'unknown')[1].pitch).toBe(voiceOf('unknown').pitch); // it may be gone already
  });

  it('only great creatures push the music aside, and not for every hit', () => {
    expect(duckFor({ type: 'cry', id: 1, enemy: 'undertow', kind: 'call' }, state)).toBeGreaterThan(0);
    expect(duckFor({ type: 'cry', id: 1, enemy: 'undertow', kind: 'hurt' }, state)).toBe(0);
    expect(duckFor({ type: 'cry', id: 1, enemy: 'finling', kind: 'call' }, state)).toBe(0);
  });

  it('soil is no water, and only a machine fires a beam', () => {
    const at = (id, boss) => ({ stage: { id, boss }, enemies: [] });
    expect(EVENT_SOUNDS.breach({ type: 'breach', radius: 5 }, at('valley', 'velvet'))[0]).toBe('soil');
    expect(EVENT_SOUNDS.breach({ type: 'breach', radius: 5 }, at('reef', 'undertow'))[0]).toBe('splash');
    expect(EVENT_SOUNDS.beam({ type: 'beam' }, at('reef', 'undertow'))[0]).toBe('torrent');
    expect(EVENT_SOUNDS.beam({ type: 'beam' }, at('coast', 'warden'))[0]).toBe('beam');
  });

  it('a machine keeps its siren and its explosion', () => {
    expect(ENEMIES.warden.living).toBeFalsy();
    expect(EVENT_SOUNDS.boss({ type: 'boss' }, state)[0]).toBe('siren');
    expect(EVENT_SOUNDS.bossPhase({ type: 'bossPhase', phase: 2 }, state)[0]).toBe('bossPhase');
    expect(EVENT_SOUNDS.enemyDown({ type: 'enemyDown', enemy: 'warden', radius: 5 })[0]).toBe('explosion');
  });
});
