import { beforeEach, describe, expect, it, vi } from 'vitest';

const stored = new Map();
const storage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
const load = () => {
  vi.resetModules();
  return import('./settings.js');
};

beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', storage);
});

describe('settings', () => {
  it('saves only valid changes and restores them', async () => {
    const first = await load();
    first.updateSettings({ music: 0.3, difficulty: 'hard', sfx: 7, touchSide: 'up', nonsense: true });
    expect(first.settings).toMatchObject({ music: 0.3, difficulty: 'hard', sfx: 0.8, touchSide: 'left' });
    expect(first.settings).not.toHaveProperty('nonsense');
    expect((await load()).settings).toMatchObject({ music: 0.3, difficulty: 'hard' });
  });

  it('survives damaged or blocked storage', async () => {
    stored.set('skylance.settings', '{oops');
    expect((await load()).settings.music).toBe(0.7);
    const fail = () => { throw new Error('blocked'); };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    const blocked = await load();
    blocked.updateSettings({ music: 0 });
    expect(blocked.settings.music).toBe(0);
  });

  it('keeps the best run per difficulty', async () => {
    const { bestRun, recordRun } = await load();
    expect(recordRun('normal', { score: 500, rank: 'B' })).toBe(true);
    expect(recordRun('normal', { score: 400, rank: 'A' })).toBe(false);
    expect(bestRun('normal')).toEqual({ score: 500, rank: 'B' });
    expect(bestRun('hard').score).toBe(0);
    expect(recordRun('hard', { score: 0, rank: 'D' })).toBe(false);
  });
});
