import { describe, expect, it } from 'vitest';
import {
  BIRD_SIZE,
  GROUND_Y,
  PIPE_GAP,
  PIPE_WIDTH,
  WIDTH,
  createGame,
  flap,
  hitsObstacle,
  pipeRects,
  rectsOverlap,
  reset,
  tick,
} from './game.js';

function fixedRng(values) {
  let i = 0;
  return () => values[i++ % values.length];
}

describe('rectsOverlap', () => {
  it('detects overlap', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
  });

  it('detects separation', () => {
    expect(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 })).toBe(false);
  });
});

describe('createGame / flap / reset', () => {
  it('starts ready with zero score', () => {
    const g = createGame(() => 0.5);
    expect(g.status).toBe('ready');
    expect(g.score).toBe(0);
    expect(g.bird.alive).toBe(true);
  });

  it('flap starts the game and lifts the bird', () => {
    const g = createGame(() => 0.5);
    const y0 = g.bird.y;
    flap(g);
    expect(g.status).toBe('playing');
    expect(g.bird.vy).toBeLessThan(0);
    tick(g);
    expect(g.bird.y).toBeLessThan(y0);
  });

  it('reset restores ready state', () => {
    const g = createGame(() => 0.5);
    flap(g);
    for (let i = 0; i < 5; i++) tick(g);
    reset(g);
    expect(g.status).toBe('ready');
    expect(g.score).toBe(0);
    expect(g.pipes).toHaveLength(0);
  });
});

describe('pipes and scoring', () => {
  it('spawns a pipe and scores when the bird passes it', () => {
    const g = createGame(fixedRng([0.5]));
    flap(g);
    // First playing tick spawns (frame becomes 1).
    tick(g);
    expect(g.pipes.length).toBeGreaterThanOrEqual(1);

    const pipe = g.pipes[0];
    // Place bird through the gap and move pipe past the bird.
    g.bird.y = pipe.gapY - BIRD_SIZE / 2;
    g.bird.vy = 0;
    pipe.x = g.bird.x - PIPE_WIDTH - 1;
    tick(g);
    expect(g.score).toBe(1);
    expect(pipe.scored).toBe(true);
  });

  it('pipeRects leave a gap of PIPE_GAP', () => {
    const [top, bottom] = pipeRects({ x: 100, gapY: 200, scored: false });
    expect(bottom.y - (top.y + top.h)).toBe(PIPE_GAP);
    expect(top.w).toBe(PIPE_WIDTH);
    expect(bottom.w).toBe(PIPE_WIDTH);
  });
});

describe('collisions', () => {
  it('dies on ground', () => {
    const g = createGame(() => 0.5);
    flap(g);
    g.bird.y = GROUND_Y - BIRD_SIZE + 1;
    g.bird.vy = 1;
    tick(g);
    expect(g.status).toBe('over');
    expect(g.bird.alive).toBe(false);
  });

  it('dies on ceiling', () => {
    const g = createGame(() => 0.5);
    flap(g);
    g.bird.y = -1;
    g.bird.vy = -1;
    expect(hitsObstacle(g)).toBe(true);
    tick(g);
    expect(g.status).toBe('over');
  });

  it('dies when hitting a pipe body', () => {
    const g = createGame(() => 0.5);
    flap(g);
    g.pipes.push({ x: g.bird.x, gapY: 80, scored: false });
    // Bird sits in the top pipe region.
    g.bird.y = 10;
    g.bird.vy = 0;
    expect(hitsObstacle(g)).toBe(true);
  });

  it('survives inside the gap', () => {
    const g = createGame(() => 0.5);
    flap(g);
    g.pipes.push({ x: g.bird.x, gapY: 200, scored: false });
    g.bird.y = 200 - BIRD_SIZE / 2;
    g.bird.vy = 0;
    expect(hitsObstacle(g)).toBe(false);
  });
});

describe('tick idle states', () => {
  it('does not advance while ready or over', () => {
    const g = createGame(() => 0.5);
    const y = g.bird.y;
    tick(g);
    expect(g.bird.y).toBe(y);
    expect(g.frame).toBe(0);

    flap(g);
    g.status = 'over';
    const frame = g.frame;
    tick(g);
    expect(g.frame).toBe(frame);
  });

  it('keeps world width constant', () => {
    expect(WIDTH).toBe(320);
  });
});
