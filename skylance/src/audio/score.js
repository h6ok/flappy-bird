/**
 * The original SKYLANCE score, as data. Everything grows out of one rising
 * figure, D-E-F-A, which opens the stage theme, returns in the boss theme's
 * second half and is answered in F major on the title screen.
 *
 * Melodies are written one bar per string as `note:sixteenths`, `-` is a rest.
 * Patterns are one character per sixteenth.
 *
 * Creatures live in another sound: `drone` holds one low note a bar, `swell` is
 * bowed and slow, `glass` rings and dies away, `heart` beats. Their bars may be
 * silent: `rests` lists the bars of a section in which every pattern stops.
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
 * @typedef {{ chords: string[], pad?: boolean, rests?: number[], drone?: string[], swell?: string[], glass?: string[], heart?: string, lead?: string[], double?: boolean, kick?: string, snare?: string,
 *   hat?: string, perc?: string, bass?: string, arp?: string, fill?: boolean, crash?: boolean }} Section
 * `parts` lists the section each part begins with; a part repeats until `cue` calls the next.
 * @type {Record<string, { bpm: number, parts?: number[], reactive?: boolean, sections: Section[], loopFrom: number | null, mix: Record<string, number> }>}
 */
/** What plays in flight, against the boss and after it, by stage. */
export const STAGE_MUSIC = {
  coast: { playing: 'stage', boss: 'boss', clear: 'clear' },
  reef: { playing: 'reef', boss: 'undertow', clear: 'story' },
  valley: { playing: 'valley', boss: 'velvet', clear: 'story' },
  canopy: { playing: 'canopy', boss: 'nimbus', clear: 'rain' },
};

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

  // Wonder first: glass over a slow swell. Towards the ship graves the lights go out and the sea is heard.
  reef: {
    bpm: 104,
    reactive: true,
    loopFrom: 1,
    mix: { drums: 0.62, perc: 0.5, bass: 0.8, pad: 1.55, arp: 0.72, lead: 0.55, drone: 0.7, swell: 0.95, glass: 1.2 },
    sections: [
      { chords: ['Dm', 'Dm', 'Bb', 'Bb'], glass: ['D5:6 E5:6 F5:4', 'A5:16', '-:4 F5:6 D5:6', 'Bb4:16'], drone: ['D2', 'D2', 'Bb1', 'Bb1'] },
      {
        chords: ['Dm', 'Bb', 'Gm', 'C', 'Dm', 'Bb', 'Gm', 'A'],
        glass: ['D5:6 E5:6 F5:4', 'A5:10 F5:6', 'G5:6 A5:6 Bb5:4', 'G5:12 E5:4', 'D5:6 E5:6 F5:4', 'D6:10 A5:6', 'Bb5:6 A5:6 G5:4', 'E5:16'],
        kick: 'x.........x.....', hat: '....o.......o...', perc: '..x...x...x...x.', bass: 'r.....r...r.....', arp: '0..2..4..2..1..3', drone: ['D2', 'Bb1', 'G1', 'C2', 'D2', 'Bb1', 'G1', 'A1'],
      },
      {
        chords: ['Gm', 'Dm', 'Eb', 'Bb', 'Gm', 'Dm', 'Eb', 'A'],
        swell: ['D4:10 Bb3:6', 'A3:16', 'G3:8 Bb3:8', 'D4:12 -:4', 'G4:10 D4:6', 'F4:12 D4:4', 'Eb4:16', 'C#4:12 -:4'],
        kick: 'x..x......x.....', snare: '........o.......', hat: '..o...o...o...o.', perc: 'x..x..x..x..x.x.', bass: 'r..r....r..r..5.', arp: '4..3..2..1..0..1',
      },
      // The ship graves: hardly anything, and not every bar.
      {
        chords: ['Dm', 'Dm', 'Eb', 'Dm', 'Dm', 'Dm', 'Eb', 'A'], pad: false, rests: [1, 3, 5],
        drone: ['D1', 'D1', 'Eb1', 'D1', 'D1', 'D1', 'Eb1', 'A1'],
        glass: ['A5:4 -:12', '-:16', '-:8 Bb5:8', '-:16', 'D6:4 -:12', '-:16', '-:6 Ab5:10', '-:16'],
        swell: ['-:16', 'D3:12 -:4', '-:16', 'F3:10 -:6', '-:16', 'D3:12 -:4', 'Eb3:16', 'E3:12 -:4'],
        kick: 'x...............', perc: '....x.......x...', bass: 'r...............',
      },
      {
        chords: ['Dm', 'Bb', 'Gm', 'C', 'Bb', 'Dm', 'Gm', 'A'],
        glass: ['D5:6 E5:6 F5:4', 'A5:10 F5:6', 'G5:6 A5:6 Bb5:4', 'G5:16', 'F5:6 A5:6 D6:4', 'A5:16', 'Bb5:6 A5:6 G5:4', 'C#5:16'],
        swell: ['D4:16', 'D4:16', 'Bb3:16', 'E4:16', 'F4:16', 'D4:16', 'D4:16', 'E4:16'],
        kick: 'x..x..x...x..x..', snare: '........o......o', hat: '..o...o...o...o.', perc: '..x..x..x..x..x.', bass: 'r..r..r...r..r5.', arp: '0..2..4..2..1..3',
      },
    ],
  },

  /**
   * Undertow. First only a shadow, and almost silence; then the gills, the
   * coils, the throat. It grows by coming closer, not by getting louder: each
   * part keeps a bar in which nothing moves but the drone.
   * Its motif is the rising figure of the Lancers gone wrong: D-Eb-F-Ab.
   */
  undertow: {
    bpm: 92,
    loopFrom: 0,
    parts: [0, 1, 3, 5],
    mix: { drums: 0.95, perc: 0.7, bass: 0.95, pad: 0.75, arp: 0.6, lead: 0.5, drone: 0.62, swell: 1, glass: 0.7 },
    sections: [
      { chords: ['Dm', 'Dm', 'Dm', 'Eb'], pad: false, rests: [1, 3], drone: ['D1', 'D1', '-', 'Eb1'], heart: 'x...............', glass: ['-:16', '-:16', '-:10 Ab5:6', '-:16'] },

      {
        chords: ['Dm', 'Dm', 'Eb', 'Dm'], pad: false, rests: [3], drone: ['D1', 'D1', 'Eb1', 'D1'],
        swell: ['D3:8 Eb3:8', 'F3:4 Ab3:12', 'G3:8 Eb3:8', 'D3:12 -:4'],
        heart: 'x.......x.......', bass: 'r.....r...s.....', perc: '....x.......x...',
      },
      {
        chords: ['Gm', 'Dm', 'Eb', 'A'], pad: false, rests: [3], drone: ['G1', 'D1', 'Eb1', 'A1'],
        swell: ['Bb3:16', 'Ab3:4 F3:12', 'G3:8 Bb3:8', 'C#4:16'], glass: ['-:16', '-:8 Ab5:8', '-:16', '-:4 A5:12'],
        heart: 'x.......x.......', kick: 'x.........x.....', bass: 'r..r..r...s.....', perc: '....x...x...x...',
      },

      // Round and round.
      {
        chords: ['Dm', 'Eb', 'Dm', 'Eb'], pad: false, drone: ['D1', 'Eb1', 'D1', 'Eb1'],
        swell: ['D3:8 Eb3:8', 'F3:8 Ab3:8', 'D4:8 Ab3:8', 'G3:8 Eb3:8'],
        kick: 'x.....x...x.....', perc: 'x..x..x..x..x..x', bass: 'r..r..r..r..s.r.', arp: '0.1.2.1.0.1.2.1.', heart: '........x.......',
      },
      {
        chords: ['Gm', 'Eb', 'Dm', 'A'], rests: [3], drone: ['G1', 'Eb1', 'D1', 'A1'],
        swell: ['G3:8 Bb3:8', 'Eb4:16', 'F4:8 Ab4:8', 'A4:12 -:4'], glass: ['-:16', '-:16', '-:16', 'E6:16'],
        kick: 'x..x..x...x..x..', snare: '........x.......', perc: 'x..x..x..x..x..x', bass: 'r..r..r..r..s.r.', arp: '0.1.2.3.2.1.2.1.',
      },

      {
        chords: ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Gm', 'Eb', 'A'], rests: [7], drone: ['D1', 'D1', 'Eb1', 'Eb1', 'D1', 'G1', 'Eb1', 'A1'],
        swell: ['D3:16', 'D3:8 Ab3:8', 'G3:16', 'Eb3:8 Bb3:8', 'D4:16', 'D4:8 G4:8', 'Bb4:8 G4:8', 'A4:16'],
        lead: ['D4:3 Eb4:3 F4:4 Ab4:6', 'A4:10 -:6', 'Eb4:3 F4:3 G4:4 Bb4:6', 'A4:4 G4:12', 'D5:3 Eb5:3 F5:4 Ab5:6', 'G5:10 -:6', 'Eb5:3 F5:3 G5:4 Bb5:6', 'A5:8 -:8'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x...', perc: 'x.xx.xx.x.xx.xx.', bass: 'r.rr..r.r.rr..s.', arp: '0.0.1.0.0.2.0.1.', heart: '',
      },
      // It holds its breath, and so does everybody else.
      { chords: ['Dm', 'Dm'], pad: false, rests: [1], drone: ['D1', 'Eb1'], heart: 'x...x...x...x...', glass: ['-:8 Ab5:8', '-:16'] },
    ],
  },

  /**
   * The valley, timed to a cruise through it: 96 beats a minute are 2.5 s a bar.
   * A music box in the mist, a trot when the ground wakes, then the roost, where
   * nobody dares to play (from bar 24, a minute in), the beetle, and all at once.
   * Its tune is a lullaby that falls where the theme of the Lancers rises: A-F-E-D.
   */
  valley: {
    bpm: 96,
    reactive: true,
    loopFrom: 1,
    mix: { drums: 0.72, perc: 0.62, bass: 0.85, pad: 1.35, arp: 0.7, lead: 0.5, drone: 0.7, swell: 0.9, glass: 1.1 },
    sections: [
      { chords: ['Dm', 'Dm', 'Gm', 'A'], glass: ['A5:6 F5:4 E5:6', 'D5:16', '-:4 Bb5:6 G5:6', 'E5:16'], drone: ['D2', 'D2', 'G1', 'A1'] },
      {
        chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'],
        glass: ['A5:6 F5:4 E5:6', 'D5:12 -:4', 'Bb5:6 G5:4 F5:6', 'E5:12 -:4', 'A5:6 F5:4 E5:6', 'D6:10 Bb5:6', 'G5:6 A5:4 Bb5:6', 'C#6:16'],
        kick: 'x.......x.......', hat: '......o.......o.', perc: '..x..x....x..x..', bass: 'r.....r.....5...', arp: '0...2...1...3...', drone: ['D2', 'Bb1', 'G1', 'A1', 'D2', 'Bb1', 'G1', 'A1'],
      },
      // The furrows move.
      {
        chords: ['Gm', 'Gm', 'Dm', 'Dm', 'Eb', 'Eb', 'A', 'A', 'Gm', 'Dm', 'Eb', 'A'],
        swell: ['D4:10 Bb3:6', 'G3:16', 'F4:10 D4:6', 'A3:16', 'G4:10 Eb4:6', 'Bb3:16', 'E4:12 F4:4', 'C#4:16', 'Bb4:10 G4:6', 'F4:10 D4:6', 'Eb4:16', 'C#4:12 -:4'],
        kick: 'x..x..x...x..x..', snare: '........o.....o.', hat: '..o...o...o...o.', perc: 'x..x..x..x..x..x', bass: 'r..r..r.r..r..5.', arp: '4..2..1..4..2..1',
      },
      // The roost: a held note, a wing that stirs, and long bars of nothing.
      {
        chords: ['Dm', 'Dm', 'Eb', 'Dm', 'Dm', 'Dm', 'Gm', 'A'], pad: false, rests: [0, 1, 2, 4, 5, 7],
        drone: ['D1', 'D1', 'Eb1', 'D1', 'D1', 'D1', 'G1', 'A1'],
        glass: ['-:16', '-:10 A5:6', '-:16', 'F5:4 -:12', '-:16', '-:12 Eb6:4', '-:16', '-:16'],
        perc: 'xx.x............', heart: 'x...............',
      },
      // Horns.
      {
        chords: ['Dm', 'Dm', 'Eb', 'Dm', 'Dm', 'Gm', 'Eb', 'A'],
        swell: ['D3:8 A3:8', 'Ab3:16', 'G3:8 Bb3:8', 'A3:16', 'D4:8 A3:8', 'Bb3:16', 'Eb4:8 G4:8', 'E4:16'], drone: ['D1', 'D1', 'Eb1', 'D1', 'D1', 'G1', 'Eb1', 'A1'],
        kick: 'x..xx...x..xx...', snare: '....x.......x...', hat: '..o...o...o...o.', perc: 'x.xx.xx.x.xx.xx.', bass: 'r..rr...r..rs...', arp: '0.0.1...0.0.2...', crash: true, fill: true,
      },
      // The whole valley is up.
      {
        chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'],
        lead: ['A5:3 F5:3 E5:2 D5:8', 'F5:3 D5:3 Bb4:10', 'Bb5:3 G5:3 F5:2 E5:8', 'E5:4 G5:4 C#5:8', 'A5:3 F5:3 E5:2 D5:8', 'D6:3 Bb5:3 A5:2 F5:8', 'G5:4 A5:4 Bb5:8', 'A5:12 -:4'],
        glass: ['-:8 A5:8', '-:16', '-:8 Bb5:8', '-:16', '-:8 D6:8', '-:16', '-:8 D6:8', 'C#6:16'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.oo', perc: '..x..x..x..x..x.', bass: 'r.rr..r.r.rr..5.', arp: '0.2.4.2.1.3.4.3.', crash: true, fill: true,
      },
    ],
  },

  /**
   * The Velvet Queen, in the lullaby of the valley. Eyes in the mist; her face;
   * the dark, where only a music box is left and one waits for her; and then the
   * lullaby whole, as loud as a mother can sing it.
   */
  velvet: {
    bpm: 88,
    loopFrom: 0,
    parts: [0, 1, 3, 5],
    mix: { drums: 0.95, perc: 0.7, bass: 0.95, pad: 0.8, arp: 0.6, lead: 0.5, drone: 0.66, swell: 1, glass: 0.9 },
    sections: [
      { chords: ['Dm', 'Dm', 'Eb', 'Dm'], pad: false, rests: [0, 1, 2, 3], drone: ['D1', '-', 'Eb1', 'D1'], glass: ['-:16', '-:8 A5:3 F5:5', '-:16', '-:16'] },

      {
        chords: ['Dm', 'Gm', 'Eb', 'Dm'], pad: false, rests: [3], drone: ['D1', 'G1', 'Eb1', 'D1'],
        swell: ['A3:6 F3:4 E3:6', 'D3:8 Bb3:8', 'Bb3:6 G3:4 Eb3:6', 'D3:12 -:4'], glass: ['-:16', '-:16', '-:16', '-:8 Ab5:8'],
        kick: 'x.....x...x.....', perc: '....x.......x.x.', bass: 'r.....r...r.s...', heart: '........x.......',
      },
      {
        chords: ['Dm', 'Bb', 'Eb', 'A'], rests: [3], drone: ['D1', 'Bb1', 'Eb1', 'A1'],
        swell: ['A4:6 F4:4 E4:6', 'D4:8 F4:8', 'G4:6 Bb4:4 G4:6', 'E4:12 -:4'],
        kick: 'x..x..x...x..x..', snare: '........x.......', perc: 'x..x..x..x..x..x', bass: 'r..r..r...r.s.r.', arp: '0..1..2..1..0..1',
      },

      // Dark. The box plays the tune one note at a time, as if it had to remember.
      {
        chords: ['Dm', 'Dm', 'Eb', 'Dm'], pad: false, rests: [1, 3], drone: ['D1', 'D1', 'Eb1', 'D1'],
        glass: ['A5:8 F5:8', '-:16', '-:4 E5:12', 'D5:8 -:8'], heart: 'x...x...........',
      },
      {
        chords: ['Gm', 'Eb', 'Dm', 'A'], pad: false, rests: [1, 3], drone: ['G1', 'Eb1', 'D1', 'A1'],
        glass: ['Bb5:8 G5:8', '-:12 Ab5:4', 'A5:8 F5:8', '-:8 C#6:8'], swell: ['-:16', 'Eb3:16', '-:16', 'E3:12 -:4'], heart: 'x...x...........', perc: '..........xx.x..',
      },

      {
        chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Eb', 'A'], rests: [7], drone: ['D1', 'Bb1', 'G1', 'A1', 'D1', 'Bb1', 'Eb1', 'A1'],
        lead: ['A4:6 F4:4 E4:6', 'D4:8 F4:8', 'Bb4:6 G4:4 F4:6', 'E4:16', 'A5:6 F5:4 E5:6', 'D5:8 F5:8', 'G5:6 Bb5:4 G5:6', 'A5:8 -:8'],
        swell: ['D4:16', 'Bb3:16', 'D4:16', 'C#4:16', 'F4:16', 'D4:16', 'Bb4:16', 'A4:16'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: '..o...o...o...o.', perc: 'x.xx.xx.x.xx.xx.', bass: 'r..r..r.r..r..5.', arp: '0.2.1.3.2.4.3.1.',
      },
      { chords: ['Dm', 'Eb'], pad: false, rests: [1], drone: ['D1', 'Eb1'], heart: 'x...x...x...x...', glass: ['A5:6 F5:4 Eb5:6', '-:16'] },
    ],
  },

  /**
   * The storm, timed to a cruise through it: 120 beats a minute are 2 s a bar.
   * Everything climbs, and so does the tune, always from D. Rain and wings; the
   * first strikes, with room around them; eels; then the wind between the
   * islands (from bar 28), where the theme of the Lancers opens out, because Mara
   * flies again; the Mantle, which lies on it all; flight; and the eye, in which
   * only stars are left.
   */
  canopy: {
    bpm: 120,
    reactive: true,
    loopFrom: 1,
    mix: { drums: 0.78, perc: 0.66, bass: 0.9, pad: 1.25, arp: 0.78, lead: 0.62, drone: 0.66, swell: 0.95, glass: 0.95 },
    sections: [
      { chords: ['Dm', 'Dm', 'Bb', 'C'], drone: ['D2', 'D2', 'Bb1', 'C2'], glass: ['-:16', '-:8 A5:8', '-:8 D6:8', '-:4 E6:12'], arp: '0.1.2.3.4.3.2.1.' },
      {
        chords: ['Dm', 'F', 'Gm', 'Bb', 'Dm', 'F', 'C', 'A'],
        swell: ['D4:6 F4:10', 'A4:6 F4:10', 'G4:6 Bb4:10', 'D5:12 -:4', 'D4:6 F4:10', 'A4:6 C5:10', 'E4:6 G4:10', 'C#5:12 -:4'],
        kick: 'x.....x.....x...', hat: '..o...o...o...o.', perc: 'x..x..x.x..x..x.', bass: 'r.....r...r.5...', arp: '0123.1234.2343..', drone: ['D2', 'F2', 'G1', 'Bb1', 'D2', 'F2', 'C2', 'A1'],
      },
      // It takes aim: every fourth bar stands still.
      {
        chords: ['Dm', 'Eb', 'Dm', 'A', 'Gm', 'Eb', 'Bb', 'A'], rests: [3, 7], drone: ['D1', 'Eb1', 'D1', 'A1', 'G1', 'Eb1', 'Bb1', 'A1'],
        glass: ['A5:3 D6:3 A5:10', 'Bb5:3 Eb6:3 Bb5:10', 'A5:3 D6:3 F6:10', '-:16', 'D6:3 G5:3 D6:10', 'Bb5:3 Eb6:3 G6:10', 'F6:3 D6:3 Bb5:10', '-:16'],
        kick: 'x..x....x..x....', snare: '........x.......', hat: 'o.o.o.o.o.o.o.o.', perc: '..x.xx....x.xx..', bass: 'r..r..r.r..r..s.', arp: '0.0.1.0.2.0.1.0.', crash: true,
      },
      // Bodies in the cloud.
      {
        chords: ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Dm', 'Gm', 'A'],
        swell: ['D3:6 A3:10', 'Ab3:10 F3:6', 'Eb3:6 Bb3:10', 'G3:16', 'D4:6 A3:10', 'Ab3:10 F3:6', 'G3:6 D4:10', 'C#4:12 E4:4'],
        kick: 'x..x..x...x..x..', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.o.', perc: 'x.xx..x.x.xx..x.', bass: 'r.rr..r.r..r.sr.', arp: '0..1..0..2..0.1.', crash: true, fill: true,
      },
      // Between the islands, with the wind behind her.
      {
        chords: ['Bb', 'F', 'C', 'Dm', 'Bb', 'F', 'Gm', 'A'],
        lead: ['D5:3 E5:3 F5:4 Bb5:6', 'A5:10 F5:6', 'E5:3 F5:3 G5:4 C6:6', 'A5:12 -:4', 'D5:3 E5:3 F5:4 D6:6', 'C6:10 A5:6', 'Bb5:3 A5:3 G5:4 Bb5:6', 'A5:12 -:4'],
        swell: ['F4:16', 'C5:16', 'G4:16', 'F4:16', 'F4:16', 'A4:16', 'D4:16', 'C#4:16'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x..o', hat: 'x.o.x.o.x.o.x.oo', perc: '..x..x..x..x..x.', bass: 'r.r..rr.r..r5.R.', arp: '0123432101234321', crash: true, fill: true,
      },
      // The lid. Wide steps, a long way down.
      {
        chords: ['Dm', 'Dm', 'Bb', 'Bb', 'Eb', 'Eb', 'A', 'A', 'Dm', 'Dm', 'Gm', 'Gm', 'Eb', 'Eb', 'A', 'A'], pad: false,
        drone: ['D1', 'D1', 'Bb1', 'Bb1', 'Eb1', 'Eb1', 'A1', 'A1', 'D1', 'D1', 'G1', 'G1', 'Eb1', 'Eb1', 'A1', 'A1'],
        swell: ['D3:16', 'F3:8 E3:8', 'D3:16', 'Bb3:8 F3:8', 'G3:16', 'Bb3:8 G3:8', 'A3:16', 'C#4:16', 'D4:16', 'F4:8 E4:8', 'D4:16', 'Bb3:8 G3:8', 'Eb4:16', 'G4:8 Bb4:8', 'A4:16', 'E4:8 C#4:8'],
        kick: 'x.....x.x.....x.', snare: '........x.......', hat: '..o...o...o...o.', perc: 'x..x....x..x.x..', bass: 'r...r.r...r.s.r.', arp: '0...1...0...2...', crash: true, fill: true,
      },
      // The whole sky is on the move.
      {
        chords: ['Dm', 'F', 'Gm', 'Bb', 'C', 'Eb', 'Gm', 'A', 'Bb', 'A'],
        lead: ['D5:4 F5:4 A5:8', 'F5:4 A5:4 C6:8', 'G5:4 Bb5:4 D6:8', 'Bb5:4 D6:4 F6:8', 'G5:4 C6:4 E6:8', 'G5:4 Bb5:4 Eb6:8', 'D6:4 Bb5:4 G5:8', 'E5:4 A5:4 C#6:8', 'D6:6 C6:2 Bb5:8', 'A5:12 -:4'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x.oo', hat: 'x.o.x.o.x.o.x.oo', perc: 'x.xx.xx.x.xx.xx.', bass: 'r.rr.rr.r.rr.r5.', arp: '0123123423401234', crash: true, fill: true,
      },
      // The eye.
      { chords: ['Dm', 'Dm', 'Bb', 'Gm', 'Dm', 'Dm'], pad: false, rests: [0, 1, 2, 3, 4, 5], drone: ['D2', 'D2', 'Bb1', 'G1', 'D1', '-'], glass: ['-:8 A5:8', 'D6:16', '-:8 F6:8', '-:4 D6:12', 'A5:16', '-:16'] },
    ],
  },

  /**
   * Nimbus. Its figure is a sigh, Bb-A, that always starts again: something that
   * cannot put down what it carries. Something above; the arms, each strike with
   * silence behind it; inside the bell, where the music breathes with it and has
   * no drums but its heart; then face to face.
   */
  nimbus: {
    bpm: 84,
    loopFrom: 0,
    parts: [0, 1, 3, 5],
    mix: { drums: 0.92, perc: 0.7, bass: 0.95, pad: 0.85, arp: 0.62, lead: 0.5, drone: 0.66, swell: 1, glass: 0.85 },
    sections: [
      { chords: ['Dm', 'Dm', 'Gm', 'Dm'], pad: false, rests: [0, 1, 2, 3], drone: ['D1', 'D1', 'G1', 'D1'], swell: ['-:16', '-:4 Bb3:4 A3:8', '-:16', '-:4 Bb3:4 A3:8'] },

      {
        chords: ['Dm', 'Eb', 'Gm', 'Dm'], pad: false, rests: [3], drone: ['D1', 'Eb1', 'G1', 'D1'],
        swell: ['Bb3:4 A3:12', 'Bb3:4 G3:12', 'D4:4 Bb3:12', 'A3:12 -:4'], glass: ['-:8 D6:3 A5:5', '-:16', '-:8 G6:3 D6:5', '-:16'],
        kick: 'x..x....x.......', perc: 'x.x...x.x.x...x.', hat: 'o...o...o...o...', bass: 'r..r....r.....s.', heart: '........x.......',
      },
      {
        chords: ['Dm', 'Bb', 'Eb', 'A'], rests: [3], drone: ['D1', 'Bb1', 'Eb1', 'A1'],
        swell: ['Bb4:4 A4:12', 'Bb4:4 F4:12', 'C5:4 Bb4:12', 'A4:12 -:4'], glass: ['-:8 A5:3 D6:5', '-:16', '-:8 Bb5:3 Eb6:5', '-:16'],
        kick: 'x..x..x.x..x....', snare: '........x.......', perc: 'x.x.x.x.x.x.x.x.', hat: 'o...o...o...o...', bass: 'r..r..r.r..r..s.', arp: '0..0..1.0..0..2.',
      },

      // Inside it. In and out.
      {
        chords: ['Bb', 'Gm', 'Eb', 'Dm'], drone: ['Bb1', 'G1', 'Eb1', 'D1'],
        swell: ['F4:16', 'D4:16', 'G4:16', 'F4:16'], glass: ['-:4 Bb5:4 A5:8', '-:16', '-:4 Bb5:4 G5:8', '-:16'], heart: 'x.......x.......', perc: '......x.......x.',
      },
      {
        chords: ['Bb', 'Gm', 'Eb', 'A'], drone: ['Bb1', 'G1', 'Eb1', 'A1'],
        swell: ['Bb4:16', 'G4:16', 'Bb4:16', 'C#5:16'], glass: ['-:4 D6:4 C6:8', '-:12 Bb5:4', '-:4 D6:4 Bb5:8', '-:16'], heart: 'x.......x.......', perc: '..x...x...x...x.', bass: 'r...............',
      },

      {
        chords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Eb', 'Gm', 'A'], rests: [7], drone: ['D1', 'Bb1', 'G1', 'A1', 'D1', 'Eb1', 'G1', 'A1'],
        lead: ['Bb4:4 A4:4 D5:8', 'Bb4:4 A4:4 F5:8', 'Bb4:4 A4:4 G5:8', 'F5:4 E5:12', 'Bb5:4 A5:4 F5:8', 'Bb5:4 G5:4 Eb5:8', 'D6:4 Bb5:4 G5:8', 'Bb5:4 A5:8 -:4'],
        swell: ['D4:16', 'F4:16', 'G4:16', 'C#4:16', 'F4:16', 'G4:16', 'Bb4:16', 'A4:16'],
        kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.', perc: 'x.xx.xx.x.xx.xx.', bass: 'r.rr..r.r.rr..5.', arp: '0.1.2.3.4.3.2.1.', fill: true,
      },
      { chords: ['Gm', 'Dm'], pad: false, rests: [1], drone: ['G1', 'D1'], heart: 'x...x...x...x...', glass: ['Bb5:4 A5:12', '-:16'] },
    ],
  },

  // It rains itself out: drops, first single ones, and the sigh of Nimbus comes to rest, C-A, in F.
  rain: {
    bpm: 72,
    loopFrom: 1,
    mix: { drums: 0.4, perc: 0.5, bass: 0.7, pad: 1.55, arp: 0.95, lead: 0.5, swell: 0.7, glass: 1.05 },
    sections: [
      { chords: ['F', 'Dm', 'Bb', 'C'], arp: '4.....2....3....', glass: ['-:8 C6:8', '-:4 A5:12', '-:8 F6:8', '-:4 G5:12'] },
      {
        chords: ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Bb', 'C'],
        glass: ['C6:4 A5:12', 'D6:4 A5:12', 'D6:4 Bb5:4 F5:8', 'G5:16', 'C6:4 A5:12', 'F6:4 D6:12', 'D6:4 C6:4 Bb5:8', 'C6:16'],
        arp: '4..2..3..1.4..0.', bass: 'r...............', swell: ['-:16', '-:16', '-:16', '-:16', 'F4:16', 'A4:16', 'F4:16', 'E4:16'],
      },
      {
        chords: ['Bb', 'F', 'Gm', 'Dm', 'Bb', 'F', 'C', 'F'],
        swell: ['D4:4 E4:4 F4:8', 'A4:16', 'Bb4:8 G4:8', 'F4:16', 'D4:4 E4:4 F4:8', 'C5:16', 'G4:8 E4:8', 'F4:16'], glass: ['-:16', '-:8 C6:4 A5:4', '-:16', '-:8 D6:4 A5:4', '-:16', '-:8 F6:4 C6:4', '-:16', '-:4 A5:12'],
        arp: '2...4..1...3..2.', bass: 'r.......r.......',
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
