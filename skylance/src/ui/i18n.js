/**
 * Texts of the interface in the chosen language. `t('hud.score')` looks a text
 * up; markup can carry `data-t` (text) and `data-t-label` (aria-label) keys.
 */
import { settings } from './settings.js';
import en from './text/en.js';
import ja from './text/ja.js';

const TEXTS = { en, ja };
/** Each language by its own name, whatever is chosen now. */
export const LANGUAGE_NAMES = { en: 'English', ja: '日本語' };

const find = (texts, key) => key.split('.').reduce((node, part) => node?.[part], texts);

export function t(key, values = {}) {
  const text = find(TEXTS[settings.language], key) ?? find(en, key) ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

/** Texts that come as a list. */
t.list = (key) => find(TEXTS[settings.language], key) ?? find(en, key) ?? [];

/** The rules speak English; a line without a translation stays as it is. */
export function radioLine(text) {
  return TEXTS[settings.language].radio[text] ?? text;
}

/** Fill in every `data-t` and `data-t-label` below `root`. */
export function localize(root) {
  for (const e of root.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of root.querySelectorAll('[data-t-label]')) e.setAttribute('aria-label', t(e.dataset.tLabel));
}
