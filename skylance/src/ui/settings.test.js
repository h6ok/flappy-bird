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

  it('keeps the best score and the best rank per stage and difficulty', async () => {
    const { bestRun, recordRun } = await load();
    expect(recordRun('coast', 'normal', { score: 500, rank: 'B', cleared: true })).toBe(true);
    expect(recordRun('coast', 'normal', { score: 400, rank: 'A', cleared: true })).toBe(false);
    expect(recordRun('coast', 'normal', { score: 450, rank: 'D', cleared: false })).toBe(false);
    expect(recordRun('coast', 'normal', { score: 300, cleared: true })).toBe(false); // no rank keeps the old one
    expect(bestRun('coast', 'normal')).toEqual({ score: 500, rank: 'A', cleared: true });
    expect(bestRun('coast', 'hard').score).toBe(0);
    expect(bestRun('reef', 'normal').score).toBe(0);
    expect(recordRun('coast', 'hard', { score: 0, rank: 'D', cleared: false })).toBe(false);
    expect((await load()).bestRun('coast', 'normal')).toEqual({ score: 500, rank: 'A', cleared: true });
  });

  it('counts records from before the campaign for the coast, once', async () => {
    stored.set('skylance.records', JSON.stringify({ normal: { score: 900, rank: 'B' }, hard: { score: 50, rank: 'D' }, easy: 'junk' }));
    const first = await load();
    expect(first.bestRun('coast', 'normal')).toEqual({ score: 900, rank: 'B', cleared: true });
    expect(first.bestRun('coast', 'hard')).toEqual({ score: 50, rank: 'D', cleared: false });
    first.recordRun('coast', 'normal', { score: 1000, rank: 'C', cleared: true });
    expect(Object.keys(JSON.parse(stored.get('skylance.records')))).toEqual(['coast']);
    // An older version still open in another tab writes the old form again.
    stored.set('skylance.records', JSON.stringify({ coast: { normal: { score: 1000, rank: 'B', cleared: true } }, normal: { score: 700, rank: 'A' } }));
    expect((await load()).bestRun('coast', 'normal')).toEqual({ score: 1000, rank: 'A', cleared: true });
  });

  it('opens a stage once the one before it is cleared on any difficulty', async () => {
    const stages = ['coast', 'reef', 'valley'];
    const { recordRun, isOpen, nextStage, markFlown } = await load();
    const open = () => stages.filter((stage) => isOpen(stages, stage));
    expect([open(), nextStage(stages)]).toEqual([['coast'], 'coast']);
    recordRun('coast', 'normal', { score: 10, rank: 'D', cleared: false });
    expect(open()).toEqual(['coast']);
    recordRun('coast', 'easy', { score: 5, rank: 'D', cleared: true });
    expect([open(), nextStage(stages)]).toEqual([['coast', 'reef'], 'reef']);
    expect(isOpen(stages, 'canopy')).toBe(false);
    for (const stage of stages) recordRun(stage, 'easy', { score: 5, rank: 'C', cleared: true });
    expect(nextStage(stages)).toBe('valley');
    markFlown('coast');
    expect((await load()).nextStage(stages)).toBe('coast');
  });

  it('remembers which scenes were shown', async () => {
    const { markSeen, wasSeen } = await load();
    expect(wasSeen('coast-before')).toBe(false);
    markSeen('coast-before');
    expect((await load()).wasSeen('coast-before')).toBe(true);
  });
});
