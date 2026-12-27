import { describe, expect, it } from 'vitest';
import { compile } from './music.js';
import { BAR, TRACKS, chord, melody, midi, voicing } from './score.js';

describe('score', () => {
  it('reads note and chord names', () => {
    expect(midi('A4')).toBe(69);
    expect(midi('C#5')).toBe(73);
    expect(chord('Dm')).toEqual({ root: 2, tones: [2, 5, 9] });
    expect(voicing('Bb', 60)).toEqual([62, 65, 70]);
  });

  for (const [name, track] of Object.entries(TRACKS)) {
    it(`${name}: melodies fill their bars and patterns fit one bar`, () => {
      for (const section of track.sections) {
        if (section.lead) expect(section.lead).toHaveLength(section.chords.length);
        for (const bar of section.lead ?? []) {
          expect(bar.split(' ').reduce((sum, note) => sum + Number(note.split(':')[1]), 0), bar).toBe(BAR);
        }
        for (const part of ['kick', 'snare', 'hat', 'perc', 'bass', 'arp']) {
          if (section[part]) expect(section[part], part).toHaveLength(BAR);
        }
      }
    });

    it(`${name}: long melody notes belong to the chord or resolve by step`, () => {
      for (const { chords, lead } of track.sections) {
        for (const note of melody(lead ?? [])) {
          if (note.length < 8) continue;
          const { tones } = chord(chords[Math.floor(note.step / BAR)]);
          const distance = Math.min(...tones.map((t) => Math.min((note.midi - t + 120) % 12, (t - note.midi + 120) % 12)));
          expect(distance).toBeLessThanOrEqual(2);
        }
      }
    });
  }

  it('compiles to one slot per sixteenth and knows where to loop', () => {
    const { steps, loopStep, loops } = compile(TRACKS.stage);
    const bars = TRACKS.stage.sections.reduce((sum, s) => sum + s.chords.length, 0);
    expect(steps).toHaveLength(bars * BAR);
    expect(loopStep).toBe(TRACKS.stage.sections[0].chords.length * BAR);
    expect(loops).toBe(true);
    expect(compile(TRACKS.over).loops).toBe(false);
  });
});
