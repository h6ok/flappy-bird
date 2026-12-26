/** Pure Flappy Bird game logic (no DOM / canvas). */

export const WIDTH = 320;
export const HEIGHT = 480;
export const GROUND_Y = 420;

export const BIRD_X = 72;
export const BIRD_SIZE = 24;
export const GRAVITY = 0.45;
export const FLAP_VELOCITY = -7.2;
export const MAX_FALL = 10;

export const PIPE_WIDTH = 52;
export const PIPE_GAP = 120;
export const PIPE_SPEED = 2.4;
export const PIPE_SPAWN_EVERY = 90; // frames

/**
 * @typedef {{ x: number, y: number, vy: number, alive: boolean }} Bird
 * @typedef {{ x: number, gapY: number, scored: boolean }} Pipe
 * @typedef {{
 *   bird: Bird,
 *   pipes: Pipe[],
 *   score: number,
 *   frame: number,
 *   status: 'ready' | 'playing' | 'over',
 *   rng: () => number,
 * }} GameState
 */

/**
 * @param {() => number} [rng] unit interval RNG for gap placement
 * @returns {GameState}
 */
export function createGame(rng = Math.random) {
  return {
    bird: {
      x: BIRD_X,
      y: HEIGHT / 2 - BIRD_SIZE / 2,
      vy: 0,
      alive: true,
    },
    pipes: [],
    score: 0,
    frame: 0,
    status: 'ready',
    rng,
  };
}

/** @param {GameState} state */
export function flap(state) {
  if (state.status === 'over') return state;
  if (state.status === 'ready') {
    state.status = 'playing';
  }
  state.bird.vy = FLAP_VELOCITY;
  return state;
}

/** @param {GameState} state */
export function reset(state) {
  const next = createGame(state.rng);
  Object.assign(state, next);
  return state;
}

/**
 * @param {number} min
 * @param {number} max
 * @param {() => number} rng
 */
function randomBetween(min, max, rng) {
  return min + rng() * (max - min);
}

/** @param {GameState} state */
function spawnPipe(state) {
  const margin = 40;
  const gapY = randomBetween(margin + PIPE_GAP / 2, GROUND_Y - margin - PIPE_GAP / 2, state.rng);
  state.pipes.push({ x: WIDTH + 10, gapY, scored: false });
}

/**
 * Axis-aligned rect overlap.
 * @param {{x:number,y:number,w:number,h:number}} a
 * @param {{x:number,y:number,w:number,h:number}} b
 */
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** @param {GameState} state */
export function birdRect(state) {
  return {
    x: state.bird.x,
    y: state.bird.y,
    w: BIRD_SIZE,
    h: BIRD_SIZE,
  };
}

/**
 * @param {Pipe} pipe
 * @returns {[{x:number,y:number,w:number,h:number}, {x:number,y:number,w:number,h:number}]}
 */
export function pipeRects(pipe) {
  const topH = pipe.gapY - PIPE_GAP / 2;
  const bottomY = pipe.gapY + PIPE_GAP / 2;
  return [
    { x: pipe.x, y: 0, w: PIPE_WIDTH, h: topH },
    { x: pipe.x, y: bottomY, w: PIPE_WIDTH, h: GROUND_Y - bottomY },
  ];
}

/** @param {GameState} state */
export function hitsObstacle(state) {
  const bird = birdRect(state);
  if (bird.y + bird.h >= GROUND_Y) return true;
  if (bird.y <= 0) return true;
  for (const pipe of state.pipes) {
    for (const rect of pipeRects(pipe)) {
      if (rectsOverlap(bird, rect)) return true;
    }
  }
  return false;
}

/**
 * Advance one frame while playing.
 * @param {GameState} state
 */
export function tick(state) {
  if (state.status !== 'playing') return state;

  state.frame += 1;
  state.bird.vy = Math.min(MAX_FALL, state.bird.vy + GRAVITY);
  state.bird.y += state.bird.vy;

  if (state.frame % PIPE_SPAWN_EVERY === 1) {
    spawnPipe(state);
  }

  for (const pipe of state.pipes) {
    pipe.x -= PIPE_SPEED;
    if (!pipe.scored && pipe.x + PIPE_WIDTH < state.bird.x) {
      pipe.scored = true;
      state.score += 1;
    }
  }
  state.pipes = state.pipes.filter((p) => p.x + PIPE_WIDTH > -10);

  if (hitsObstacle(state)) {
    state.bird.alive = false;
    state.status = 'over';
  }

  return state;
}
