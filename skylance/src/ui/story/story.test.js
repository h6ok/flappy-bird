import { describe, expect, it } from 'vitest';
import { TRACKS } from '../../audio/score.js';
import { STAGES } from '../../sim/stage.js';
import { MOOD_NAMES, figure } from './figures.js';
import { allScenes, scenesOf } from './index.js';
import { PICTURES } from './pictures.js';

const LONGEST = { en: 125, ja: 62 }; // characters that fit the panel on the smallest phone

describe('story', () => {
  it('every stage that can be flown has scenes before and after it', () => {
    for (const { id } of STAGES) for (const when of ['before', 'after']) expect(scenesOf(id, when).length, `${id} ${when}`).toBeGreaterThan(0);
  });

  it('scenes have a name of their own, a picture and music', () => {
    const ids = allScenes().map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id, picture, music } of allScenes()) {
      expect(PICTURES, id).toHaveProperty(picture);
      expect(TRACKS, id).toHaveProperty(music);
    }
  });

  it('every line is written in both languages, fits, and is spoken by somebody present', () => {
    for (const { id, cast, lines } of allScenes()) {
      for (const { speaker, mood, text } of lines) {
        for (const [language, most] of Object.entries(LONGEST)) {
          expect(text[language]?.trim(), id).toBeTruthy();
          expect(text[language].length, text[language]).toBeLessThanOrEqual(most);
        }
        if (!speaker) continue;
        expect(cast, id).toContain(speaker);
        expect(MOOD_NAMES, id).toContain(mood);
      }
    }
  });

  it('every mood changes the face of every figure', () => {
    for (const speaker of ['mara', 'tobi', 'quill']) {
      expect(new Set(MOOD_NAMES.map((mood) => figure(speaker, mood))).size).toBe(MOOD_NAMES.length);
    }
  });
});
