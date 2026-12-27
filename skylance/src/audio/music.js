/** Sequencer and instruments. Schedules notes a little ahead of the clock. */
import { clamp } from '../core/math.js';
import { createVoices } from './graph.js';
import { BAR, TRACKS, chord, melody, midi, voicing } from './score.js';

const LAYERS = ['drums', 'perc', 'bass', 'pad', 'arp', 'lead', 'drone', 'swell', 'glass'];
const BASS_NOTES = { r: 0, s: 1, 5: 7, R: 12 };
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

/** How loud a layer of a reactive track is at a given intensity. */
const LAYER_RESPONSE = {
  drums: (i) => 0.88 + 0.12 * i,
  perc: (i) => clamp((i - 0.25) * 2, 0, 1),
  bass: () => 1,
  pad: () => 1,
  arp: (i) => 0.45 + 0.55 * i,
  lead: (i) => 0.8 + 0.2 * i,
  drone: () => 1,
  swell: () => 1,
  glass: () => 1,
};

/** Flatten a track into one list of notes per sixteenth. */
export function compile(track) {
  const steps = [];
  let loopStep = 0;
  const starts = [];
  track.sections.forEach((section, index) => {
    const from = steps.length;
    starts.push(from);
    if (index === track.loopFrom) loopStep = from;
    const bars = section.chords.length;
    for (let i = 0; i < bars * BAR; i++) steps.push([]);
    const add = (step, layer, play, note) => steps[from + step].push({ layer, play, ...note });

    section.chords.forEach((name, bar) => {
      const start = bar * BAR;
      const low = 33 + ((chord(name).root + 3) % 12); // from A1 up
      const ladder = [...voicing(name, 62), ...voicing(name, 74)];
      if (section.crash && bar === 0) add(start, 'drums', 'crash');
      if (section.pad !== false) add(start, 'pad', 'pad', { notes: voicing(name, 55), length: BAR });
      const held = section.drone?.[bar] ?? '-';
      if (held !== '-') add(start, 'drone', 'drone', { note: midi(held), length: BAR });
      if (section.rests?.includes(bar)) return;
      for (let i = 0; i < BAR; i++) {
        const at = (key) => section[key]?.[i] ?? '.';
        const step = start + i;
        const filling = section.fill && bar === bars - 1 && i >= 8;
        if (at('kick') === 'x') add(step, 'drums', 'kick');
        if (at('heart') === 'x') add(step, 'drums', 'heart');
        if (filling && i % 4 !== 3) add(step, 'drums', 'tom', { note: 52 - i });
        else if (filling || at('snare') !== '.') add(step, 'drums', 'snare', { accent: at('snare') === 'x' ? 1 : 0.4 });
        if (at('hat') !== '.') add(step, 'drums', 'hat', { accent: at('hat') === 'x' ? 1 : 0.55 });
        if (at('perc') === 'x') add(step, 'perc', 'shaker', { accent: i % 4 === 0 ? 1 : 0.7 });
        const bass = BASS_NOTES[at('bass')];
        if (bass !== undefined) add(step, 'bass', 'bass', { note: low + bass, length: section.bass[i + 1] === '.' ? 2 : 1 });
        const rung = Number.parseInt(at('arp'), 10);
        if (rung >= 0) add(step, 'arp', 'pluck', { note: ladder[rung % ladder.length], accent: i % 4 === 0 ? 1 : 0.7 });
      }
    });
    for (const line of ['lead', 'swell', 'glass']) for (const n of melody(section[line] ?? [])) add(n.step, line, line, { note: n.midi, length: n.length, double: section.double });
  });
  const parts = track.parts?.map((section, i) => ({ from: starts[section], to: starts[track.parts[i + 1]] ?? steps.length }));
  return { steps, loopStep, loops: track.loopFrom !== null, parts };
}

/** Keep a place inside its part, or take it to the part that is wanted once a bar is over. */
export function turn(place, parts) {
  if (place.wanted !== place.part && place.index % BAR === 0) {
    place.part = place.wanted;
    place.index = parts[place.part].from;
  }
  const { from, to } = parts[place.part];
  if (place.index >= to) place.index = from + ((place.index - from) % (to - from));
}

/** Each instrument plays one note: `(out, time, note, secondsPerStep)`. */
function createInstruments(graph) {
  const { ctx, musicSends } = graph;
  const { envelope, osc, filter, hiss } = createVoices(graph);
  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5.4;
  const vibratoDepth = graph.gain(9);
  vibrato.connect(vibratoDepth);
  vibrato.start();

  return {
    kick(out, t) {
      const o = osc('sine', 165, t, t + 0.26, envelope(out, t, 0.85, 0.002, 0.03, 0.2));
      o.frequency.exponentialRampToValueAtTime(47, t + 0.09);
      hiss(t, t + 0.02, filter('highpass', 2500, envelope(out, t, 0.16, 0.001, 0, 0.014)));
    },
    snare(out, t, { accent }) {
      const body = envelope(out, t, 0.62 * accent, 0.001, 0.015, 0.15);
      hiss(t, t + 0.2, filter('bandpass', 2300, body, 0.6));
      if (accent === 1) body.connect(musicSends.space);
      const o = osc('triangle', 240, t, t + 0.12, envelope(out, t, 0.3 * accent, 0.001, 0.01, 0.09));
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    },
    tom(out, t, { note }) {
      const o = osc('sine', hz(note) * 1.6, t, t + 0.24, envelope(out, t, 0.42, 0.002, 0.02, 0.19));
      o.frequency.exponentialRampToValueAtTime(hz(note) * 0.8, t + 0.14);
    },
    hat(out, t, { accent }) {
      hiss(t, t + 0.06, filter('highpass', 7800, envelope(out, t, 0.17 * accent, 0.001, 0.003, 0.035)));
    },
    shaker(out, t, { accent }) {
      hiss(t, t + 0.08, filter('bandpass', 5200, envelope(out, t, 0.17 * accent, 0.012, 0.004, 0.045), 1.2));
    },
    crash(out, t) {
      hiss(t, t + 1.5, filter('highpass', 4200, envelope(out, t, 0.2, 0.002, 0.05, 1.3)));
    },
    bass(out, t, { note, length }, step) {
      const end = t + step * length * 0.92;
      const g = envelope(out, t, 0.34, 0.004, Math.max(0.01, end - t - 0.05), 0.05);
      const tone = filter('lowpass', 420, g, 4);
      tone.frequency.setValueAtTime(1500, t);
      tone.frequency.exponentialRampToValueAtTime(330, t + 0.14);
      osc('sawtooth', hz(note), t, end + 0.02, tone);
      osc('square', hz(note - 12), t, end + 0.02, filter('lowpass', 300, graph.gain(0.45, g)));
    },
    pad(out, t, { notes, length }, step) {
      const end = t + step * length;
      const g = envelope(out, t, 0.05, 0.14, Math.max(0.05, end - t - 0.24), 0.3);
      const tone = filter('lowpass', 1500, g);
      tone.frequency.setValueAtTime(900, t);
      tone.frequency.linearRampToValueAtTime(1900, end);
      for (const note of notes) for (const detune of [-9, 8]) osc('sawtooth', hz(note), t, end + 0.2, tone, detune);
    },
    pluck(out, t, { note, accent }) {
      const tone = filter('lowpass', 1200, envelope(out, t, 0.085 * accent, 0.002, 0.02, 0.17), 2);
      tone.frequency.setValueAtTime(4200, t);
      tone.frequency.exponentialRampToValueAtTime(900, t + 0.14);
      osc('square', hz(note), t, t + 0.22, tone);
    },
    lead(out, t, { note, length, double }, step) {
      const end = t + step * length * 0.94;
      const tone = filter('lowpass', 3400, envelope(out, t, 0.135, 0.012, Math.max(0.02, end - t - 0.07), 0.12), 1.2);
      tone.frequency.setValueAtTime(5200, t);
      tone.frequency.exponentialRampToValueAtTime(2700, t + 0.25);
      const voices = [
        osc('sawtooth', hz(note), t, end + 0.1, tone, -6),
        osc('sawtooth', hz(note), t, end + 0.1, tone, 7),
        osc('square', hz(note - 12), t, end + 0.1, graph.gain(0.5, tone)),
      ];
      if (double) voices.push(osc('triangle', hz(note + 12), t, end + 0.1, graph.gain(0.8, tone)));
      for (const v of voices) vibratoDepth.connect(v.detune);
    },
    /** Two chambers of a heart, far away. */
    heart(out, t) {
      for (const [later, peak] of [[0, 0.62], [0.27, 0.4]]) {
        const o = osc('sine', 74, t + later, t + later + 0.4, envelope(out, t + later, peak, 0.012, 0.03, 0.3));
        o.frequency.exponentialRampToValueAtTime(40, t + later + 0.16);
        // The knock that small speakers can play.
        osc('triangle', 118, t + later, t + later + 0.14, envelope(out, t + later, peak * 0.22, 0.006, 0.01, 0.1));
      }
    },
    /** One low note that beats against itself, with a breath of water over it. */
    drone(out, t, { note, length }, step) {
      const end = t + step * length;
      const g = envelope(out, t, 0.2, step * 4, Math.max(0.1, end - t - step * 4), 1.2);
      const f = hz(note);
      osc('sine', f, t, end + 1.2, g);
      osc('sine', f * 2 + 0.7, t, end + 1.2, graph.gain(0.55, g));
      const tone = filter('lowpass', 150, graph.gain(0.5, g), 3);
      tone.frequency.setValueAtTime(150, t);
      tone.frequency.linearRampToValueAtTime(330, t + (end - t) * 0.55);
      tone.frequency.linearRampToValueAtTime(150, end + 1);
      for (const detune of [-11, 9]) osc('sawtooth', f * 2, t, end + 1.2, tone, detune);
      hiss(t, end + 1.2, filter('bandpass', 420, graph.gain(0.09, g), 0.6));
    },
    /** Bowed: comes out of nothing, leans in and sinks back. */
    swell(out, t, { note, length }, step) {
      const seconds = step * length;
      const g = envelope(out, t, 0.085, seconds * 0.55, seconds * 0.1, seconds * 0.45 + 0.4);
      const tone = filter('lowpass', 500, g, 2.2);
      tone.frequency.setValueAtTime(420, t);
      tone.frequency.linearRampToValueAtTime(1500, t + seconds * 0.6);
      tone.frequency.linearRampToValueAtTime(360, t + seconds * 1.1 + 0.4);
      for (const detune of [-13, 0, 12]) {
        const o = osc('sawtooth', hz(note) * 0.985, t, t + seconds * 1.1 + 0.45, tone, detune);
        o.frequency.linearRampToValueAtTime(hz(note), t + Math.min(0.5, seconds * 0.3)); // slides into its pitch
      }
    },
    glass(out, t, { note, length }, step) {
      const ring = Math.max(1.1, Math.min(3.2, step * length * 1.4));
      for (const [ratio, peak, seconds] of [[1, 0.15, 1], [2.004, 0.05, 0.7], [2.76, 0.035, 0.45], [5.4, 0.014, 0.18]]) {
        osc('sine', hz(note) * ratio, t, t + ring * seconds + 0.02, envelope(out, t, peak, 0.004, 0.01, ring * seconds));
      }
    },
  };
}

export function createMusic(graph) {
  const { ctx } = graph;
  const instruments = createInstruments(graph);
  const songs = Object.fromEntries(Object.entries(TRACKS).map(([name, track]) => [name, compile(track)]));
  const playing = []; // the current track is last, fading ones come before it
  let current = null;
  let intensity = 0;
  const level = ({ mix, reactive }, layer) => (mix[layer] ?? 0) * (reactive ? LAYER_RESPONSE[layer](intensity) : 1);

  return {
    get current() {
      return current;
    },
    /** Cross-fade to a track, or to silence when `name` is null. */
    play(name, { at = ctx.currentTime + 0.05, fade = 0.7, gap = 0 } = {}) {
      if (name === current) return;
      current = name;
      for (const p of playing) {
        if (p.end !== Infinity) continue;
        p.end = at + fade;
        p.out.gain.setValueAtTime(1, at);
        p.out.gain.linearRampToValueAtTime(0, p.end);
      }
      if (!name) return;
      const track = TRACKS[name];
      const step = 60 / track.bpm / 4;
      const out = graph.gain(1, graph.music);
      const layers = Object.fromEntries(LAYERS.map((layer) => [layer, graph.gain(level(track, layer), out)]));
      for (const [layer, amount] of [['lead', 0.55], ['arp', 0.5], ['glass', 0.6]]) layers[layer].connect(graph.gain(amount, graph.musicSends.echo));
      for (const [layer, amount] of [['lead', 0.5], ['pad', 0.8], ['swell', 0.9], ['glass', 0.8]]) layers[layer].connect(graph.gain(amount, graph.musicSends.space));
      graph.musicSends.setEcho(step * 3);
      playing.push({ track, song: songs[name], out, layers, step, index: 0, next: at + gap, end: Infinity, part: 0, wanted: 0 });
    },
    /** Go to another part of the current track at the next bar line. */
    cue(part) {
      const p = playing.at(-1);
      if (p?.end === Infinity && p.song.parts?.[part]) p.wanted = part;
    },
    /** 0 calm to 1 frantic. */
    setIntensity(value, at = ctx.currentTime) {
      if (Math.abs(value - intensity) < 0.08) return;
      intensity = value;
      for (const { track, layers } of playing) {
        if (track.reactive) for (const layer of LAYERS) layers[layer].gain.setTargetAtTime(level(track, layer), at, 0.5);
      }
    },
    /** Schedule every note that starts before `until`. */
    advance(until) {
      for (let i = playing.length - 1; i >= 0; i--) {
        const p = playing[i];
        const { steps, loopStep, loops, parts } = p.song;
        // After a stall, rejoin the clock instead of rushing through old notes.
        const late = Math.ceil((ctx.currentTime - p.next) / p.step);
        if (late > 1) {
          p.next += late * p.step;
          p.index += late;
        }
        while (p.next < Math.min(until, p.end)) {
          if (parts) turn(p, parts);
          else if (p.index >= steps.length) {
            if (!loops) break;
            p.index = loopStep + ((p.index - steps.length) % (steps.length - loopStep));
          }
          for (const note of steps[p.index]) instruments[note.play](p.layers[note.layer], p.next, note, p.step);
          p.index += 1;
          p.next += p.step;
        }
        if (ctx.currentTime > p.end + 0.5) {
          p.out.disconnect();
          playing.splice(i, 1);
        }
      }
    },
  };
}
