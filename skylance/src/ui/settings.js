/**
 * Player preferences and records. `settings` is a plain object: read it
 * anywhere, any time. Change it with `updateSettings` so it is saved.
 */

const SETTINGS_KEY = 'skylance.settings';
const RECORDS_KEY = 'skylance.records';
const JOURNEY_KEY = 'skylance.journey';

export const DIFFICULTIES = ['easy', 'normal', 'hard'];
export const LANGUAGES = ['en', 'ja'];
const RANKS = ['S', 'A', 'B', 'C', 'D']; // best first

const reducedMotionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

/** The first browser language we speak. */
const browserLanguage = (globalThis.navigator?.languages ?? [])
  .map((tag) => tag.slice(0, 2).toLowerCase())
  .find((language) => LANGUAGES.includes(language)) ?? 'en';

const DEFAULTS = {
  language: browserLanguage, // en | ja
  music: 0.7, // 0..1
  sfx: 0.8, // 0..1
  invertY: false,
  reducedMotion: reducedMotionQuery?.matches ?? false, // no shake, flashes or heavy motion
  rumble: true, // gamepad rumble and phone vibration
  mouse: true, // a click in flight steers with the mouse
  difficulty: 'normal', // easy | normal | hard
  touchSide: 'left', // side of the touch stick; the buttons go opposite
};

const isVolume = (v) => typeof v === 'number' && v >= 0 && v <= 1;
const VALID = {
  music: isVolume,
  sfx: isVolume,
  difficulty: (v) => DIFFICULTIES.includes(v),
  language: (v) => LANGUAGES.includes(v),
  touchSide: (v) => v === 'left' || v === 'right',
};
const isValid = (key, value) => (VALID[key] ? VALID[key](value) : typeof value === 'boolean');

/** Storage can be missing, full or blocked; the game goes on without it. */
function load(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Keeps working for this visit only.
  }
}

// Only what the player changed is stored, so new defaults and the system's
// motion preference still apply.
const chosen = Object.fromEntries(
  Object.entries(load(SETTINGS_KEY)).filter(([key, value]) => key in DEFAULTS && isValid(key, value)),
);
export const settings = { ...DEFAULTS, ...chosen };

reducedMotionQuery?.addEventListener?.('change', ({ matches }) => {
  if (!('reducedMotion' in chosen)) settings.reducedMotion = matches;
});

export function updateSettings(changes) {
  for (const [key, value] of Object.entries(changes)) {
    if (key in DEFAULTS && isValid(key, value)) chosen[key] = settings[key] = value;
  }
  save(SETTINGS_KEY, chosen);
}

/** Best results by stage and difficulty. Before the campaign there was only the coast, stored without its name. */
const records = load(RECORDS_KEY);
for (const difficulty of DIFFICULTIES) {
  const old = records[difficulty];
  if (!old) continue;
  delete records[difficulty];
  // A lost mission always ranks D, so anything better proves that the coast was cleared.
  if (Number.isFinite(old.score)) keepBest('coast', difficulty, { ...old, cleared: old.rank !== undefined && old.rank !== 'D' });
}

/** Keeps the best of each: score and rank may come from different runs. @returns {boolean} whether the score is a record */
function keepBest(stage, difficulty, { score, rank, cleared }) {
  const best = bestRun(stage, difficulty);
  const record = score > best.score;
  records[stage] = {
    ...records[stage],
    [difficulty]: {
      score: Math.max(score, best.score),
      rank: best.rank && (!rank || RANKS.indexOf(best.rank) < RANKS.indexOf(rank)) ? best.rank : rank,
      cleared: Boolean(cleared || best.cleared),
    },
  };
  return record;
}

/** @returns {{ score: number, rank?: string, cleared?: boolean }} the best a player reached in a stage */
export function bestRun(stage, difficulty) {
  const best = records[stage]?.[difficulty];
  return Number.isFinite(best?.score) ? best : { score: 0 };
}

/** Keep what is best of a finished run. @returns {boolean} whether its score is a new record */
export function recordRun(stage, difficulty, run) {
  if (!run.score && !run.cleared) return false;
  const record = keepBest(stage, difficulty, run);
  save(RECORDS_KEY, records);
  return record;
}

export const isCleared = (stage) => DIFFICULTIES.some((difficulty) => bestRun(stage, difficulty).cleared);
/** The first stage is always open, each other one once the stage before it is cleared. @param {string[]} stages ids in play order */
export const isOpen = (stages, stage) => {
  const index = stages.indexOf(stage);
  return index === 0 || (index > 0 && isCleared(stages[index - 1]));
};
/** Where the player goes on: the first open stage that is not cleared yet, or the one flown last. */
export function nextStage(stages) {
  const open = stages.filter((stage) => isOpen(stages, stage));
  return open.find((stage) => !isCleared(stage)) ?? (open.includes(journey.last) ? journey.last : open.at(-1));
}

/** What the player has been through: scenes of the story that were shown, and the stage flown last. */
const journey = load(JOURNEY_KEY);
if (!Array.isArray(journey.seen)) journey.seen = [];
export const wasSeen = (scene) => journey.seen.includes(scene);
export function markSeen(scene) {
  if (!wasSeen(scene)) journey.seen.push(scene);
  save(JOURNEY_KEY, journey);
}
export function markFlown(stage) {
  journey.last = stage;
  save(JOURNEY_KEY, journey);
}
