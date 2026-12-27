/**
 * Player preferences and records. `settings` is a plain object: read it
 * anywhere, any time. Change it with `updateSettings` so it is saved.
 */

const SETTINGS_KEY = 'skylance.settings';
const RECORDS_KEY = 'skylance.records';

export const DIFFICULTIES = ['easy', 'normal', 'hard'];
export const LANGUAGES = ['en', 'ja'];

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

const records = load(RECORDS_KEY);

/** @returns {{ score: number, rank?: string }} best run on a difficulty */
export function bestRun(difficulty) {
  const best = records[difficulty];
  return Number.isFinite(best?.score) ? best : { score: 0 };
}

/** Keep a finished run if it is the best. @returns {boolean} whether it is a new record */
export function recordRun(difficulty, { score, rank }) {
  if (score <= bestRun(difficulty).score) return false;
  records[difficulty] = { score, rank };
  save(RECORDS_KEY, records);
  return true;
}
