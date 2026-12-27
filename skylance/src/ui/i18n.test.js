import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { ENEMIES, createEnemy } from '../sim/enemies.js';
import { STAGES } from '../sim/stage.js';
import { ALL_LINES, bossLines } from './boss-radio.js';
import { isGreat } from './bosses.js';
import { radioLine, t } from './i18n.js';
import { PLACES } from './places.js';
import { settings } from './settings.js';
import en from './text/en.js';
import ja from './text/ja.js';

const flatten = (node, path = '') => Object.entries(node).flatMap(([key, value]) =>
  (typeof value === 'object' ? flatten(value, `${path}${key}.`) : [[path + key, value]]));
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

/** Every line the rules can put on the radio, read from their source, and what the crew says to creatures. */
function radioLines() {
  const directory = new URL('../sim/', import.meta.url);
  const source = readdirSync(directory, { recursive: true }).filter((name) => name.endsWith('.js') && !name.endsWith('.test.js'))
    .map((name) => readFileSync(new URL(name, directory), 'utf8')).join('\n');
  const text = String.raw`(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")`;
  const patterns = [String.raw`\bsay\(\s*\w+,\s*'\w+',\s*${text}`, String.raw`\bmessage\(\s*\d+,\s*'\w+',\s*${text}`, String.raw`speaker: '\w+',\s*text: ${text}`];
  const spoken = patterns.flatMap((pattern) => [...source.matchAll(new RegExp(pattern, 'g'))].map(([, a, b]) => (a ?? b).replace(/\\(.)/g, '$1')));
  return [...spoken, ...ALL_LINES.map(([, line]) => line)];
}

afterEach(() => { settings.language = 'en'; });

describe('translations', () => {
  it('both languages have the same texts and placeholders', () => {
    const { radio: _en, ...english } = en;
    const { radio: _ja, ...japanese } = ja;
    const translated = new Map(flatten(japanese));
    expect([...translated.keys()].sort()).toEqual(flatten(english).map(([key]) => key).sort());
    for (const [key, text] of flatten(english)) expect(placeholders(translated.get(key)), key).toEqual(placeholders(text));
  });

  it('every radio line of the rules is translated, and no translation is left over', () => {
    const lines = radioLines();
    expect(lines.length).toBeGreaterThan(30);
    expect(lines.filter((line) => !ja.radio[line])).toEqual([]);
    expect(Object.keys(ja.radio).filter((line) => !lines.includes(line))).toEqual([]);
  });

  it('every stage has its texts, every large enemy its name, and the place after the last stage its announcement', () => {
    for (const { id } of STAGES) for (const key of [`stage.${id}`, `objective.${id}`, `banner.rising.${id}`]) expect(t(key)).not.toBe(key);
    const large = Object.keys(ENEMIES).filter((type) => isGreat(createEnemy(1, { type, x: 0, y: 0 }, 0)));
    expect(large).toContain('warden');
    for (const type of large) for (const key of [`boss.${type}`, `boss.${type}Title`]) expect(t(key)).not.toBe(key);
    const next = PLACES[STAGES.length]?.id;
    if (next) for (const key of [`stage.${next}`, `campaign.announced.${next}`]) expect(t(key)).not.toBe(key);
  });

  it('the crew has words for every moment with a creature, and none for a machine', () => {
    for (const event of [{ type: 'boss' }, { type: 'bossPhase', phase: 1 }, { type: 'bossPhase', phase: 2 }, { type: 'bossPhase', phase: 3 }, { type: 'clear' }]) {
      for (const creature of ['undertow', 'velvet', 'nimbus']) expect(bossLines(creature, event).length).toBeGreaterThan(0);
      expect(bossLines('warden', event)).toEqual([]);
    }
  });

  it('follows the chosen language and falls back to what it was given', () => {
    expect(t('hud.chain', { count: 4 })).toBe('Chain ×4');
    settings.language = 'ja';
    expect(t('hud.chain', { count: 4 })).toBe('連鎖 ×4');
    expect(radioLine('Shield critical. Find a repair ring.')).toMatch(/シールド/);
    expect(radioLine('Something new.')).toBe('Something new.');
    expect(t('no.such.text')).toBe('no.such.text');
  });
});
