import { describe, expect, it } from 'vitest';
import { compile, turn } from './music.js';
import { STAGES } from '../sim/stage.js';
import { BAR, STAGE_MUSIC, TRACKS, chord, melody, midi, voicing } from './score.js';

const LINES = ['lead', 'swell', 'glass'];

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
        for (const line of ['lead', 'swell', 'glass', 'drone']) if (section[line]) expect(section[line], line).toHaveLength(section.chords.length);
        for (const bar of LINES.flatMap((line) => section[line] ?? [])) {
          expect(bar.split(' ').reduce((sum, note) => sum + Number(note.split(':')[1]), 0), bar).toBe(BAR);
        }
        for (const part of ['kick', 'snare', 'hat', 'perc', 'bass', 'arp', 'heart']) {
          if (section[part]) expect(section[part], part).toHaveLength(BAR);
        }
      }
    });

    it(`${name}: long melody notes belong to the chord or resolve by step`, () => {
      for (const { chords, ...section } of track.sections) {
        for (const note of LINES.flatMap((line) => melody(section[line] ?? []))) {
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

  it.each(['undertow', 'velvet', 'nimbus'])('a boss of flesh (%s) has a part for its shadow and for each phase, one after the other', (name) => {
    const { steps, parts } = compile(TRACKS[name]);
    expect(parts).toHaveLength(4);
    expect(parts[0].from).toBe(0);
    expect(parts.at(-1).to).toBe(steps.length);
    parts.slice(1).forEach(({ from }, i) => expect(from).toBe(parts[i].to));
  });

  it('a part repeats until another is wanted, which begins with the next bar', () => {
    const parts = [{ from: 0, to: 32 }, { from: 32, to: 96 }, { from: 96, to: 128 }];
    const turned = (place) => (turn(place, parts), place);
    expect(turned({ index: 32, part: 0, wanted: 0 })).toMatchObject({ index: 0, part: 0 });
    expect(turned({ index: 21, part: 0, wanted: 2 })).toMatchObject({ index: 21, part: 0 });
    expect(turned({ index: 32, part: 0, wanted: 2 })).toMatchObject({ index: 96, part: 2 });
    expect(turned({ index: 131, part: 2, wanted: 2 })).toMatchObject({ index: 99, part: 2 }); // after a stall
  });

  it('nothing moves in a bar of rest but what is held', () => {
    const { steps } = compile(TRACKS.undertow);
    expect(new Set(steps.slice(BAR, BAR * 2).flat().map(({ play }) => play))).toEqual(new Set(['drone']));
  });

  it('knows the music of every stage', () => {
    for (const { id } of STAGES) expect(STAGE_MUSIC).toHaveProperty(id);
    for (const names of Object.values(STAGE_MUSIC)) for (const name of Object.values(names)) expect(TRACKS).toHaveProperty(name);
  });
});
