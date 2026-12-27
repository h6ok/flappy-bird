/**
 * The original SKYLANCE score, as data. Everything grows out of one rising
 * figure, D-E-F-A, which opens the stage theme, returns in the boss theme's
 * second half and is answered in F major on the title screen.
 *
 * Melodies are written one bar per string as `note:sixteenths`, `-` is a rest.
 * Patterns are one character per sixteenth.
 */

const PITCH = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
export const BAR = 16;

export function midi(name) {
  const [, pitch, octave] = /^([A-G][#b]?)(\d)$/.exec(name);
  return PITCH[pitch] + (Number(octave) + 1) * 12;
}

const QUALITIES = { '': [0, 4, 7], m: [0, 3, 7] };

/** Chord name to its root and its tones, as pitch classes 0-11. */
export function chord(name) {
  const [, root, quality] = /^([A-G][#b]?)(m)?$/.exec(name);
  return { root: PITCH[root], tones: QUALITIES[quality ?? ''].map((i) => (PITCH[root] + i) % 12) };
}

/** Chord tones inside [low, low + 12), so voices move as little as possible. */
export function voicing(name, low) {
  return chord(name).tones.map((pc) => low + (((pc - low) % 12) + 12) % 12).sort((a, b) => a - b);
}

/** @returns {{ step: number, midi: number, length: number }[]} */
export function melody(bars) {
  return bars.flatMap((bar, i) => {
    let step = i * BAR;
    return bar.split(' ').flatMap((token) => {
      const [name, length] = token.split(':');
      const start = step;
      step += Number(length);
      return name === '-' ? [] : [{ step: start, midi: midi(name), length: Number(length) }];
    });
  });
}

const STAGE_A = [
  'D5:3 E5:3 F5:6 A5:4', 'Bb5:3 A5:3 F5:4 D5:6', 'C5:3 F5:3 A5:6 G5:4', 'E5:6 G5:2 C5:4 -:4',
  'G5:3 A5:3 Bb5:6 D6:4', 'D6:3 C6:3 Bb5:4 F5:6', 'E5:3 G5:3 C6:6 Bb5:4', 'A5:8 C#5:4 E5:4',
];
const STAGE_B = [
  'F5:4 D5:2 F5:2 Bb5:6 A5:2', 'G5:6 E5:2 G5:4 C6:4', 'C6:3 A5:3 E5:4 A5:6', 'F5:3 G5:3 A5:10',
  'Bb5:4 A5:2 Bb5:2 D6:6 C6:2', 'C6:3 Bb5:3 G5:4 E5:6', 'F5:4 A5:4 C6:4 F6:4', 'E6:6 C#6:2 A5:8',
];
const CHORDS_A = ['Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'C', 'A'];
const CHORDS_B = ['Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'F', 'A'];

const DRIVE = { kick: 'x...x...x...x.x.', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.oo', bass: 'r.rRr.r.r.rR5.R.' };
const HALF = { kick: 'x.....x...x.....', snare: '........x.......', hat: '..o...o...o...o.', bass: 'r.....r...r.5.R.' };

/**
 * `reactive` tracks bring layers forward with the action.
 * @typedef {{ chords: string[], lead?: string[], double?: boolean, kick?: string, snare?: string,
 *   hat?: string, perc?: string, bass?: string, arp?: string, fill?: boolean, crash?: boolean }} Section
 * @type {Record<string, { bpm: number, reactive?: boolean, sections: Section[], loopFrom: number | null, mix: Record<string, number> }>}
 */
export const TRACKS = {
  title: {
    bpm: 96,
    loopFrom: 0,
    mix: { drums: 0.8, bass: 1.1, pad: 1.82, arp: 1.42, lead: 1.1 },
    sections: [
      { chords: ['F', 'C', 'Dm', 'Bb'], arp: '0.1.2.3.4.3.2.1.', bass: 'r.......r.....5.' },
      {
        chords: ['F', 'C', 'Dm', 'Bb', 'F', 'C', 'Bb', 'C'],
        lead: [
          'C5:3 D5:3 F5:10', 'G5:6 E5:2 C5:8', 'A4:3 D5:3 F5:6 A5:4', 'Bb5:6 A5:2 F5:8',
          'C6:6 A5:2 F5:8', 'G5:4 E5:4 G5:8', 'F5:3 G5:3 D5:6 F5:4', 'G5:12 -:4',
        ],
        arp: '0.1.2.3.4.3.2.1.', bass: 'r.......r.....5.', kick: 'x.........x.....', hat: '....o.......o...',
      },
      { chords: ['Gm', 'Am', 'Bb', 'C'], arp: '4.3.2.1.0.1.2.3.', bass: 'r.......r.....5.', hat: '....o.......o...' },
    ],
  },

  stage: {
    bpm: 148,
    reactive: true,
    loopFrom: 1,
    mix: { drums: 1, perc: 0.9, bass: 1, pad: 0.8, arp: 0.8, lead: 1 },
    sections: [
      { chords: ['Dm', 'Bb', 'C', 'A'], ...DRIVE, snare: '', arp: '0123432101234321', fill: true },
      { chords: CHORDS_A, lead: STAGE_A, ...DRIVE, perc: '..x..x..x..x..x.', arp: '0123432101234321', crash: true, fill: true },
      { chords: CHORDS_B, lead: STAGE_B, ...DRIVE, kick: 'x..x..x.x..x..x.', perc: '..x..x..x..x..x.', arp: '0213243102132431', crash: true, fill: true },
      { chords: CHORDS_A, lead: STAGE_A, double: true, ...DRIVE, perc: 'x.xxx.xxx.xxx.xx', arp: '0123432101234321', crash: true, fill: true },
      { chords: ['Gm', 'Dm', 'Bb', 'A'], ...HALF, arp: '0.2.4.2.1.3.4.3.', crash: true, fill: true },
      { chords: CHORDS_B, lead: STAGE_B, double: true, ...DRIVE, perc: '..x..x..x..x..x.', arp: '0213243102132431', crash: true, fill: true },
    ],
  },

  boss: {
    bpm: 164,
    reactive: true,
    loopFrom: 1,
    mix: { drums: 1.05, perc: 0.9, bass: 1.1, pad: 0.8, arp: 0.7, lead: 0.95 },
    sections: [
      { chords: ['Dm', 'Eb'], kick: 'x...x...x...x...', bass: 'r.r.r.r.r.r.r.r.', fill: true },
      {
        chords: ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Dm', 'Gm', 'A'],
        lead: [
          'D5:2 -:2 Ab5:4 G5:4 F5:4', 'F5:2 -:2 D5:8 C#5:4', 'Eb5:2 -:2 Bb5:4 G5:4 Eb5:4', 'G5:6 F5:2 Eb5:8',
          'D5:2 -:2 A5:4 D6:8', 'C6:3 A5:3 F5:4 D5:6', 'Bb5:4 D6:4 G6:4 F6:4', 'E6:6 F6:2 C#6:8',
        ],
        kick: 'x..xx..xx..xx.x.', snare: '....x.......x...', hat: 'xoxoxoxoxoxoxoxo', perc: 'x..x..x.x..x..x.',
        bass: 'r.rRr.sr.rrRr.R5', arp: '0.0.3.0.2.0.3.1.', crash: true, fill: true,
      },
      {
        chords: ['Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A', 'A'],
        lead: [
          'D5:3 E5:3 F5:6 Bb5:4', 'G5:3 C6:3 E6:6 D6:4', 'F6:6 E6:2 D6:8', 'A5:3 D6:3 F6:4 E6:6',
          'D6:4 C6:2 Bb5:2 F5:8', 'E5:3 G5:3 C6:4 G5:6', 'A5:4 C#6:4 E6:4 G6:4', 'F6:4 E6:4 C#6:8',
        ],
        double: true, ...DRIVE, hat: 'xoxoxoxoxoxoxoxo', perc: '..x..x..x..x..x.', arp: '0123432101234321', crash: true, fill: true,
      },
    ],
  },

  // The rising figure again, slow and in single notes, under the story.
  story: {
    bpm: 76,
    loopFrom: 0,
    mix: { drums: 0.5, bass: 0.8, pad: 1.7, arp: 1, lead: 0.62 },
    sections: [
      { chords: ['Dm', 'Bb', 'F', 'C'], arp: '0...2...3...2...' },
      {
        chords: ['Dm', 'Bb', 'F', 'C', 'Gm', 'Bb', 'F', 'A'],
        lead: ['D5:4 E5:4 F5:8', '-:4 A5:4 F5:8', 'C5:4 F5:4 A5:8', 'G5:12 -:4', 'Bb4:4 D5:4 G5:8', '-:4 F5:4 D5:8', 'C5:4 A4:4 F4:8', 'E5:12 -:4'],
        arp: '0...2...3...2...', bass: 'r...............',
      },
    ],
  },

  // Something is awake down there: two chords a semitone apart, and a slow pulse.
  deep: {
    bpm: 58,
    loopFrom: 0,
    mix: { drums: 0.55, bass: 1.25, pad: 1.8, arp: 0.7, lead: 0.5 },
    sections: [
      { chords: ['Dm', 'Eb', 'Dm', 'Gm'], bass: 'r...............', kick: 'x..x............' },
      {
        chords: ['Dm', 'Eb', 'Gm', 'A'],
        lead: ['D4:6 E4:2 F4:8', 'G4:6 F4:2 Eb4:8', 'D4:4 Bb3:4 G3:8', 'C#4:16'],
        bass: 'r.......r.......', kick: 'x..x............', arp: '4.......3.......',
      },
    ],
  },

  clear: {
    bpm: 132,
    loopFrom: 1,
    mix: { drums: 0.8, bass: 0.9, pad: 1.1, arp: 0.8, lead: 1 },
    sections: [
      {
        chords: ['F', 'Bb', 'C', 'F'],
        lead: ['C5:2 F5:2 A5:2 C6:4 A5:2 C6:4', 'D6:6 Bb5:2 F5:4 D6:4', 'E6:4 D6:2 E6:2 G6:8', 'F6:12 -:4'],
        double: true, kick: 'x...x...x...x...', snare: '....x..x....x.xx', hat: 'x.x.x.x.x.x.x.x.', bass: 'r..r..r.r..r..r.', arp: '0123432101234321', crash: true,
      },
      // Settles into a gentle loop under the result screen.
      { chords: ['Bb', 'C', 'F', 'Dm', 'Bb', 'C', 'F', 'F'], arp: '0.1.2.3.4.3.2.1.', bass: 'r.......r.....5.', kick: 'x.......x.......', hat: '....o.......o...' },
    ],
  },

  over: {
    bpm: 84,
    loopFrom: null,
    mix: { drums: 0.7, bass: 0.9, pad: 1.2, arp: 0.6, lead: 0.9 },
    sections: [
      { chords: ['Gm', 'A', 'Dm', 'Dm'], lead: ['Bb4:6 A4:2 G4:8', 'A4:4 F4:4 E4:4 C#4:4', 'D4:16', '-:16'], bass: 'r...............', kick: 'x...............' },
    ],
  },
};
