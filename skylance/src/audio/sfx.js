/** Every one-shot sound, each built from a few layered oscillators and noise. */
import { clamp, createRng } from '../core/math.js';
import { createVoices } from './graph.js';

/** At most `max` at once and `gap` seconds apart, so busy scenes stay clear. */
const LIMITS = {
  laser: { max: 5, gap: 0.03 },
  enemyFire: { max: 3, gap: 0.07 },
  enemyHit: { max: 4, gap: 0.035 },
  spark: { max: 2, gap: 0.06 },
  deflect: { max: 3, gap: 0.05 },
  shieldHit: { max: 3, gap: 0.05 },
  telegraph: { max: 1, gap: 0.3 },
  explosion: { max: 5, gap: 0.03 },
  cry: { max: 3, gap: 0.09 },
  roar: { max: 2, gap: 0 }, // a cry of pain may turn into a call
  splat: { max: 2, gap: 0.08 },
  spores: { max: 2, gap: 0.08 }, // she throws three clouds at once
  soil: { max: 2, gap: 0.1 },
};

/** Pitch and tone of each speaker's radio babble. */
export const VOICES = {
  mara: { pitch: 330, spread: 5, rate: 0.085, formant: 1500, type: 'triangle' },
  tobi: { pitch: 262, spread: 8, rate: 0.07, formant: 1900, type: 'sawtooth' },
  quill: { pitch: 139, spread: 3, rate: 0.11, formant: 900, type: 'sawtooth' },
  warden: { pitch: 73, spread: 1, rate: 0.13, formant: 600, type: 'square' },
};

export function createSfx(graph) {
  const { ctx, noise } = graph;
  const { envelope, osc, filter, hiss } = createVoices(graph);
  const active = new Map();
  const rng = createRng(9);

  /** Route a sound: quieter when far, panned, with a send to the room. */
  function channel({ pan = 0, level = 1, space = 0.15, bus = graph.sfx }) {
    const out = graph.gain(level);
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -0.85, 0.85);
    out.connect(panner).connect(bus);
    if (space && bus === graph.sfx) panner.connect(graph.gain(space, graph.sfxSends.space));
    return out;
  }

  const sweep = (type, out, t, from, to, seconds, peak, attack = 0.002) => {
    const o = osc(type, from, t, t + attack + seconds + 0.02, envelope(out, t, peak, attack, 0, seconds));
    o.frequency.exponentialRampToValueAtTime(to, t + attack + seconds);
    return o;
  };
  const wind = (type, out, t, from, to, seconds, peak, { attack = 0.002, q = 0.8 } = {}) => {
    const f = filter(type, from, envelope(out, t, peak, attack, 0, seconds), q);
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + seconds);
    hiss(t, t + attack + seconds + 0.02, f);
  };
  const notes = (out, t, list, step, seconds, peak, type = 'triangle') => {
    list.forEach((frequency, i) => {
      sweep(type, out, t + i * step, frequency, frequency, seconds, peak);
      sweep('sine', out, t + i * step, frequency * 2, frequency * 2, seconds * 0.6, peak * 0.4);
    });
  };

  /** `size` is roughly the radius of what blew up, in metres. */
  function explosion(out, t, size) {
    const s = clamp(size / 3, 0.4, 2.4);
    const length = 0.28 + s * 0.32;
    wind('highpass', out, t, 3000, 1200, 0.05, 0.4);
    wind('lowpass', out, t, 2600 + 900 / s, 110, length, 0.75);
    sweep('sine', out, t, 190 / Math.sqrt(s), 34, length * 0.8, 0.8);
    sweep('triangle', out, t, 420 / s, 50, 0.13, 0.4);
    if (s > 0.9) wind('bandpass', out, t + 0.09, 900, 160, length * 1.1, 0.4, { attack: 0.05 });
  }

  /**
   * One breath through a throat. `bend` and `open` are its pitch, relative to
   * `pitch`, and its opening in Hz at the start, the height and the end.
   */
  function breath(out, t, { pitch, seconds, bend, open, peak, attack = 0.35, growl = 0, split = 1.5, air = 0.12 }) {
    const top = t + seconds * attack;
    const end = t + seconds;
    let body = envelope(out, t, peak, seconds * attack, seconds * 0.1, seconds * (0.9 - attack));
    if (growl) {
      const rattle = graph.gain(0.62, body);
      const lfo = osc('triangle', growl, t, end, graph.gain(0.38, rattle.gain));
      lfo.frequency.linearRampToValueAtTime(growl * 1.7, end);
      body = rattle;
    }
    const throat = filter('lowpass', open[0], body, 5);
    throat.frequency.setValueAtTime(open[0], t);
    throat.frequency.linearRampToValueAtTime(open[1], top);
    throat.frequency.linearRampToValueAtTime(open[2], end);
    for (const [ratio, amount, detune] of [[1, 0.42, -9], [1, 0.42, 10], [split, 0.2, 3], [2.02, 0.16, 0]]) {
      const o = osc('sawtooth', pitch * ratio * bend[0], t, end + 0.05, graph.gain(amount, throat), detune);
      o.frequency.exponentialRampToValueAtTime(pitch * ratio * bend[1], top);
      o.frequency.exponentialRampToValueAtTime(pitch * ratio * bend[2], end);
    }
    wind('bandpass', out, t, open[0] * 1.4, open[1] * 1.4, seconds * 0.8, peak * air, { attack: seconds * attack * 0.6, q: 1.4 });
  }

  /** An insect rubs one edge of itself over another: a dry comb, faster the more it wants. */
  function chirr(out, t, { kind, pitch, seconds, rasp }) {
    const long = seconds * { call: 1.3, threat: 0.8, hurt: 0.4, sink: 1.5 }[kind];
    const begin = t + (kind === 'call' && pitch < 110 ? 0.7 : 0);
    const [from, to] = { call: [0.7, 1.1], threat: [0.6, 1.7], hurt: [2.2, 1.2], sink: [1, 0.25] }[kind];
    const teeth = graph.gain(0, envelope(out, begin, 0.2, long * 0.3, long * 0.2, long * 0.5));
    // A slanted tooth: gate the hiss with a saw, which never opens it below zero.
    const comb = osc('sawtooth', rasp * from, begin, begin + long + 0.05, graph.gain(0.5, teeth.gain));
    comb.frequency.linearRampToValueAtTime(rasp * to, begin + long);
    teeth.gain.setValueAtTime(0.5, begin);
    const shell = clamp(pitch * 5, 900, 4600);
    for (const [ratio, q] of [[1, 5], [1.62, 7]]) hiss(begin, begin + long + 0.05, filter('bandpass', shell * ratio, teeth, q));
  }

  /**
   * What a creature says. Large ones are felt first: a swell too low to be a
   * tone, then the voice, then its echo off the sea floor.
   */
  function cry(out, t, { kind, pitch, seconds, rasp }) {
    const large = pitch < 110;
    const wide = large ? 1 : 0.7;
    const at = (hz) => clamp(hz * wide + pitch * (large ? 3 : 2.2), 90, 7000);
    const say = (later, options) => breath(out, t + later, { pitch, seconds, ...options });
    if (rasp) chirr(out, t, { kind, pitch, seconds, rasp });
    if (kind === 'call') {
      if (!large) { // two notes, the second an answer to the first
        say(0, { seconds: seconds * 0.45, bend: [0.8, 1.25, 1], open: [at(200), at(1400), at(400)], peak: 0.34, attack: 0.2 });
        say(seconds * 0.5, { seconds: seconds * 0.6, bend: [1.1, 1.5, 0.9], open: [at(200), at(1700), at(300)], peak: 0.26, attack: 0.2 });
        return;
      }
      const o = osc('sine', pitch * 0.8, t, t + 2.6, envelope(out, t, 0.2, 1.1, 0.2, 1.2));
      o.frequency.linearRampToValueAtTime(pitch * 1.1, t + 1.5);
      say(0.95, { bend: [0.86, 1.5, 0.78], open: [150, 640, 130], peak: 0.27, split: 1.49 });
      say(0.95 + seconds * 0.82, { bend: [0.84, 1.42, 0.7], open: [120, 330, 100], peak: 0.1, split: 1.49 });
    } else if (kind === 'threat') { // draws breath, then a growl that grows until the attack
      wind('bandpass', out, t, at(160), at(900), seconds * 0.22, 0.13, { attack: seconds * 0.1, q: 1.2 });
      say(seconds * 0.12, { seconds: seconds * 0.62, bend: [0.72, 0.8, 1.06], open: [at(60), at(240), at(760)], peak: large ? 0.44 : 0.25, attack: 0.68, growl: large ? 11 : 27, split: 1.06 });
    } else if (kind === 'hurt') {
      say(0, { seconds: seconds * 0.42, bend: [1.2, 2.3, 1.05], open: [at(500), at(1500), at(180)], peak: large ? 0.36 : 0.24, attack: 0.1, growl: large ? 23 : 0, split: 1.41 });
    } else { // sink: it lets go, and what was a discord comes to rest on a fifth
      say(0, { seconds: seconds * 1.15, bend: [1.3, 1.12, 0.62], open: [at(300), at(520), at(20)], peak: large ? 0.3 : 0.15, attack: 0.16, split: 1.5, air: 0.3 });
      notes(out, t + seconds * 0.3, [1, 1.5, 2].map((k) => clamp(pitch * 8, 280, 900) * k), seconds * 0.16, Math.max(0.5, seconds * 0.5), large ? 0.035 : 0.018, 'sine');
    }
  }

  const SOUNDS = {
    cry,
    roar: cry,
    /** Tons of water, thrown up or closing over a back. */
    splash(out, t, { under }) {
      wind('lowpass', out, t, under ? 1500 : 3400, 130, under ? 1.7 : 2.3, 0.6, { attack: under ? 0.16 : 0.07 });
      sweep('sine', out, t, 96, 31, 0.9, 0.5, 0.03);
      if (under) for (let i = 0; i < 6; i++) sweep('sine', out, t + 0.5 + i * 0.16 + rng() * 0.09, 190 + rng() * 160, 430, 0.16, 0.07);
      else wind('highpass', out, t + 0.45, 5200, 2400, 1.5, 0.11, { attack: 0.3 }); // the spray comes down
    },
    /** Earth and stones: a thump without a tail, and what falls back. */
    soil(out, t, { under }) {
      wind('lowpass', out, t, under ? 420 : 900, 90, under ? 0.9 : 1.1, 0.7, { attack: under ? 0.1 : 0.02 });
      sweep('sine', out, t, 74, 30, 0.7, 0.6, 0.015);
      for (let i = 0; i < (under ? 5 : 11); i++) wind('bandpass', out, t + 0.12 + i * 0.07 + rng() * 0.06, 380 + rng() * 1500, 260, 0.05, 0.5, { q: 2.4 });
    },
    /** A soft burst, and then only dust: air that falls, with glints in it. */
    spores(out, t, { size = 4 }) {
      const s = clamp(size / 9, 0.35, 1.5);
      sweep('sine', out, t, 150, 48, 0.2 + s * 0.2, 0.5, 0.012);
      wind('bandpass', out, t, 1300, 420, 0.5 + s * 0.7, 0.34, { attack: 0.05, q: 0.7 });
      wind('highpass', out, t + 0.1, 5200, 3600, 0.6 + s * 0.8, 0.05, { attack: 0.25 });
      for (let i = 0; i < 4; i++) sweep('sine', out, t + 0.14 + i * 0.12 + rng() * 0.08, 1500 + rng() * 1600, 1200, 0.24, 0.028, 0.03);
    },
    /** Threads part one after the other, each a string that was under strain. */
    silk(out, t, { size = 4 }) {
      const count = size > 6 ? 9 : 4;
      wind('bandpass', out, t, 2200, 5200, 0.12 + count * 0.03, 0.2, { attack: 0.02, q: 1.6 });
      for (let i = 0; i < count; i++) {
        const f = 1900 * 0.86 ** i * (0.96 + rng() * 0.08);
        sweep('triangle', out, t + i * 0.034 + rng() * 0.012, f, f * 0.52, 0.16, 0.17);
      }
    },
    /** Undertow's breath: a throat held open for as long as the torrent lasts, and the water torn along with it. */
    torrent(out, t) {
      breath(out, t, { pitch: 52, seconds: 2.1, bend: [0.8, 1.32, 0.84], open: [260, 1150, 180], peak: 0.4, attack: 0.2, growl: 19, split: 1.41, air: 0.1 });
      wind('bandpass', out, t, 520, 1900, 1.75, 0.5, { attack: 0.16, q: 0.6 });
      wind('lowpass', out, t, 240, 90, 1.8, 0.55, { attack: 0.08 });
    },
    splat(out, t) {
      wind('lowpass', out, t, 1500, 260, 0.2, 0.5, { attack: 0.008, q: 2 });
      sweep('sine', out, t, 260, 85, 0.13, 0.4, 0.006);
      sweep('sine', out, t + 0.07, 340, 620, 0.06, 0.12, 0.01);
    },
    /** A body going past, on and on: water dragged along it, and its ribs. */
    coil(out, t, { seconds = 9 }) {
      const g = envelope(out, t, 0.3, seconds * 0.35, seconds * 0.2, seconds * 0.45);
      const water = filter('bandpass', 160, g, 1.1);
      water.frequency.setValueAtTime(160, t);
      water.frequency.linearRampToValueAtTime(420, t + seconds * 0.5);
      water.frequency.linearRampToValueAtTime(130, t + seconds);
      hiss(t, t + seconds, water);
      const ribs = graph.gain(0.5, g);
      osc('sine', 3.1, t, t + seconds, graph.gain(0.5, ribs.gain));
      osc('triangle', 41, t, t + seconds, ribs);
      osc('triangle', 43.4, t, t + seconds, ribs);
    },
    /** A creature is no machine: its light goes out in bubbles and glass. */
    dissolve(out, t, { size = 2 }) {
      const s = clamp(size / 3, 0.4, 2);
      wind('bandpass', out, t, 500, 1900, 0.3 + s * 0.25, 0.34, { attack: 0.04, q: 1 });
      sweep('sine', out, t, 210, 620, 0.16 + s * 0.08, 0.3, 0.01);
      for (let i = 0; i < 3 + Math.round(s * 3); i++) {
        const f = 700 * (1 + rng() * 2.4);
        sweep('sine', out, t + 0.04 + i * 0.055 + rng() * 0.03, f, f * 1.3, 0.1 + rng() * 0.2, 0.1);
      }
    },
    laser(out, t, { power = 1 }) {
      const bend = 1 + (rng() - 0.5) * 0.05;
      const tone = filter('lowpass', 5200, out);
      sweep('sawtooth', tone, t, 1650 * bend, 260, 0.1, 0.2);
      sweep('square', tone, t, 830 * bend, 150, 0.08, 0.1);
      wind('highpass', out, t, 6000, 2500, 0.025, 0.12);
      if (power > 1) {
        sweep('sawtooth', tone, t, 2480 * bend, 420, 0.12, 0.13);
        sweep('triangle', out, t, 420, 90, 0.1, 0.28);
      }
    },
    charged(out, t) {
      notes(out, t, [880, 1318.5], 0.05, 0.16, 0.2);
    },
    lock(out, t) {
      for (const [i, f] of [1568, 1568, 2093].entries()) sweep('square', filter('lowpass', 4200, out), t + i * 0.06, f, f, 0.045, 0.13);
    },
    chargeShot(out, t) {
      sweep('sawtooth', filter('lowpass', 3600, out), t, 1100, 90, 0.34, 0.34);
      sweep('sine', out, t, 330, 60, 0.3, 0.55);
      wind('bandpass', out, t, 3200, 420, 0.32, 0.4);
    },
    chargeBlast(out, t) {
      explosion(out, t, 4.4);
      notes(out, t + 0.02, [1174.7, 1568, 2349.3], 0.035, 0.22, 0.09);
    },
    enemyHit(out, t) {
      sweep('square', filter('bandpass', 2400, out, 1.5), t, 980 + rng() * 160, 520, 0.05, 0.34);
      wind('bandpass', out, t, 4200, 2600, 0.035, 0.3, { q: 2 });
    },
    spark(out, t, { armor }) {
      if (armor) sweep('triangle', out, t, 2900 + rng() * 500, 2300, 0.09, 0.2); // glances off
      wind('bandpass', out, t, 5200, 2400, 0.06, 0.25, { q: 2 });
    },
    explosion(out, t, { size = 2 }) {
      explosion(out, t, size);
    },
    enemyFire(out, t) {
      sweep('triangle', out, t, 620, 210, 0.16, 0.24);
      sweep('sawtooth', filter('lowpass', 1500, out), t, 300, 130, 0.14, 0.12);
    },
    bomb(out, t) {
      wind('highpass', out, t, 900, 5000, 0.22, 0.3, { attack: 0.02 });
      sweep('sine', out, t, 130, 27, 1.9, 1);
      wind('lowpass', out, t + 0.03, 4200, 70, 1.9, 0.85);
      sweep('sawtooth', filter('lowpass', 700, out), t, 220, 30, 0.8, 0.4);
      for (let i = 0; i < 5; i++) wind('bandpass', out, t + 0.25 + i * 0.17 + rng() * 0.08, 700 + rng() * 900, 160, 0.2, 0.3);
    },
    roll(out, t) {
      const f = filter('bandpass', 420, envelope(out, t, 0.5, 0.12, 0.05, 0.3), 1.4);
      f.frequency.setValueAtTime(420, t);
      f.frequency.exponentialRampToValueAtTime(2700, t + 0.2);
      f.frequency.exponentialRampToValueAtTime(480, t + 0.46);
      hiss(t, t + 0.5, f);
      sweep('sine', out, t, 240, 620, 0.24, 0.1, 0.05);
    },
    deflect(out, t) {
      const g = envelope(out, t, 0.3, 0.001, 0.01, 0.4);
      const carrier = osc('sine', 1760 + rng() * 200, t, t + 0.45, g);
      const depth = graph.gain(1400, carrier.frequency);
      depth.gain.setValueAtTime(1400, t);
      depth.gain.exponentialRampToValueAtTime(20, t + 0.3);
      osc('sine', 2490, t, t + 0.45, depth);
      wind('highpass', out, t, 7000, 4000, 0.05, 0.2);
    },
    playerHit(out, t) {
      wind('lowpass', out, t, 3600, 160, 0.34, 0.8);
      sweep('sawtooth', filter('lowpass', 1700, out), t, 310, 46, 0.32, 0.55);
      sweep('sine', out, t, 150, 38, 0.36, 0.8);
      for (const i of [0, 1]) sweep('square', filter('lowpass', 2600, out), t + 0.1 + i * 0.1, 740, 520, 0.07, 0.13);
    },
    playerDown(out, t) {
      explosion(out, t, 7);
      sweep('sawtooth', filter('lowpass', 1500, out), t + 0.05, 520, 40, 1.3, 0.35);
      explosion(out, t + 0.32, 4);
    },
    item(out, t, { item }) {
      const list = {
        ring: [587.3, 880, 1174.7, 1760],
        bomb: [392, 587.3, 784],
        laser: [659.3, 987.8, 1318.5, 1975.5],
      }[item] ?? [659.3, 987.8, 1318.5];
      notes(out, t, list, 0.055, 0.26, 0.2);
    },
    boost(out, t) {
      wind('bandpass', out, t, 300, 3400, 0.5, 0.5, { attack: 0.06 });
      sweep('sawtooth', filter('lowpass', 900, out), t, 70, 260, 0.45, 0.3, 0.04);
      sweep('sine', out, t, 110, 45, 0.3, 0.55);
    },
    start(out, t) {
      wind('bandpass', out, t, 220, 4200, 1.1, 0.4, { attack: 0.35 });
      notes(out, t + 0.05, [293.7, 440, 587.3, 880], 0.09, 0.45, 0.13);
    },
    siren(out, t) {
      for (let i = 0; i < 3; i++) {
        const at = t + i * 0.78;
        const g = envelope(out, at, 0.3, 0.03, 0.42, 0.2);
        const tone = filter('lowpass', 2300, g);
        for (const detune of [-8, 8]) {
          const o = osc('sawtooth', 311, at, at + 0.68, tone, detune);
          o.frequency.exponentialRampToValueAtTime(622, at + 0.32);
          o.frequency.exponentialRampToValueAtTime(415, at + 0.64);
        }
      }
      sweep('sine', out, t, 58, 36, 2.2, 0.6, 0.02);
    },
    bossPhase(out, t) {
      explosion(out, t, 6);
      sweep('sawtooth', filter('lowpass', 1600, out), t + 0.1, 880, 110, 0.7, 0.26);
      for (const i of [0, 1, 2]) sweep('square', filter('lowpass', 2000, out), t + 0.6 + i * 0.13, 466, 466, 0.08, 0.17);
    },
    chain(out, t, { count = 2 }) {
      const base = 659.3 * 2 ** (Math.min(count, 14) / 12);
      notes(out, t, [base, base * 1.5], 0.05, 0.14, 0.13);
    },
    formation(out, t) {
      notes(out, t, [587.3, 698.5, 880, 1174.7, 1396.9], 0.05, 0.34, 0.16);
    },
    /** Each hoop of a course rings one step higher. */
    gate(out, t, { index = 0 }) {
      const base = 587.3 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(index, 7)] / 12);
      notes(out, t, [base, base * 1.5], 0.06, 0.3, 0.17);
    },
    shieldHit(out, t) {
      sweep('sine', out, t, 1150, 760, 0.13, 0.26);
      sweep('sine', out, t, 1720, 1140, 0.09, 0.12);
    },
    shieldDown(out, t) {
      wind('highpass', out, t, 6500, 2200, 0.4, 0.3);
      sweep('sine', out, t, 1500, 180, 0.35, 0.34);
    },
    mineLaunch(out, t) {
      sweep('sine', out, t, 210, 480, 0.18, 0.4, 0.01);
      wind('bandpass', out, t, 700, 1600, 0.16, 0.22);
    },
    telegraph(out, t) {
      for (const i of [0, 1, 2]) sweep('square', filter('lowpass', 2600, out), t + i * 0.1, 622, 622, 0.05, 0.15);
    },
    beam(out, t) {
      const g = envelope(out, t, 0.12, 0.06, 0.7, 0.35);
      const tone = filter('lowpass', 1700, g, 2);
      for (const f of [98, 98.9, 147.4]) osc('sawtooth', f, t, t + 1.15, tone);
      wind('bandpass', out, t, 2800, 1300, 0.9, 0.18, { attack: 0.05 });
    },
    bossRam(out, t) {
      sweep('sawtooth', filter('lowpass', 900, out), t, 52, 210, 1.2, 0.4, 0.1);
      wind('lowpass', out, t, 220, 2200, 1.2, 0.55, { attack: 0.3 });
    },
    alarm(out, t) {
      for (const i of [0, 1]) sweep('square', filter('lowpass', 2100, out), t + i * 0.13, 932, 880, 0.09, 0.17);
    },
    danger(out, t) {
      sweep('square', filter('lowpass', 3000, out), t, 1245, 1245, 0.06, 0.24);
    },
    /** Radio babble: pitched syllables in the speaker's own register. */
    voice(out, t, { speaker, seconds = 1.2 }) {
      const v = VOICES[speaker] ?? VOICES.mara;
      wind('highpass', out, t, 3000, 3000, 0.05, 0.16);
      const syllables = Math.min(26, Math.floor(seconds / v.rate));
      for (let i = 0; i < syllables; i++) {
        if (rng() < 0.16) continue;
        const at = t + 0.06 + i * v.rate;
        const f = v.pitch * 2 ** (Math.round((rng() - 0.5) * v.spread) / 12);
        const tone = filter('bandpass', v.formant * (0.8 + rng() * 0.5), out, 1.6);
        sweep(v.type, tone, at, f, f * (0.92 + rng() * 0.16), v.rate * 0.72, 0.3, 0.008);
      }
      wind('highpass', out, t + 0.06 + syllables * v.rate, 3400, 3400, 0.04, 0.12);
    },
    /** A call from the deep: a voice far too large, rising and sinking, and its echo off the sea floor. */
    answer(out, t) {
      for (const [later, level, pitch] of [[0, 1, 1], [2.3, 0.34, 0.98]]) {
        const at = t + 0.15 + later;
        const body = envelope(out, at, 0.5 * level, 0.9, 0.7, 2.2);
        const throat = filter('lowpass', 240, body, 5);
        throat.frequency.setValueAtTime(170, at);
        throat.frequency.linearRampToValueAtTime(620, at + 1.3);
        throat.frequency.linearRampToValueAtTime(150, at + 3.6);
        for (const [ratio, detune] of [[1, -8], [1, 9], [1.5, 4], [2.02, 0]]) {
          const o = osc('sawtooth', 52 * ratio * pitch, at, at + 3.9, graph.gain(ratio === 1 ? 0.5 : 0.22, throat), detune);
          o.frequency.linearRampToValueAtTime(83 * ratio * pitch, at + 1.25);
          o.frequency.exponentialRampToValueAtTime(41 * ratio * pitch, at + 3.6);
        }
        wind('bandpass', out, at, 260, 700, 2.8, 0.1 * level, { attack: 0.8, q: 1.5 });
      }
    },
    move(out, t) {
      sweep('triangle', out, t, 1175, 1175, 0.05, 0.34);
    },
    confirm(out, t) {
      notes(out, t, [880, 1318.5, 1760], 0.045, 0.16, 0.17);
    },
    back(out, t) {
      notes(out, t, [880, 587.3], 0.055, 0.12, 0.15);
    },
    /** Climbs while a figure counts up. */
    tick(out, t, { step = 0 }) {
      const f = 1175 * 2 ** ((step % 24) / 24);
      sweep('square', filter('lowpass', 3800, out), t, f, f, 0.025, 0.2);
    },
    /** The medal lands. Better ranks ring with more and higher notes. */
    rank(out, t, { rank = 'B' }) {
      const chords = {
        S: [698.5, 880, 1046.5, 1396.9, 1760, 2093], A: [698.5, 880, 1046.5, 1396.9], B: [698.5, 880, 1046.5], C: [587.3, 880], D: [293.7, 349.2],
      };
      explosion(out, t, 1.6);
      notes(out, t + 0.03, chords[rank], rank === 'S' ? 0.07 : 0.02, 0.6, 0.14);
    },
  };

  /** Rough lengths, used for voice counting only. */
  const LENGTH = { laser: 0.12, enemyFire: 0.16, enemyHit: 0.06, spark: 0.06, deflect: 0.4, shieldHit: 0.15, telegraph: 0.3, explosion: 0.6, cry: 0.5, roar: 2.6, splat: 0.3, spores: 0.6, soil: 0.8 };

  return {
    /**
     * @param {keyof typeof SOUNDS} name
     * @param {{ at?: number, pan?: number, level?: number, bus?: AudioNode }} [options] plus the sound's own values
     */
    play(name, { at = ctx.currentTime, ...options } = {}) {
      const limit = LIMITS[name];
      if (limit) {
        const ends = (active.get(name) ?? []).filter((v) => v.end > at);
        if (ends.length >= limit.max || (ends.length && at - ends.at(-1).start < limit.gap)) return;
        ends.push({ start: at, end: at + LENGTH[name] });
        active.set(name, ends);
      }
      SOUNDS[name](channel(options), at, options);
    },

    /** Sustained engine, boost and charge sounds; call `update` every frame. */
    createLoops() {
      const engine = graph.gain(0, graph.sfx);
      const engineTone = filter('lowpass', 260, engine, 1.2);
      const now = ctx.currentTime;
      const oscillators = [['sawtooth', 55], ['sawtooth', 55.6], ['square', 27.5]].map(([type, f]) => osc(type, f, now, now + 1e6, engineTone));
      const airGain = graph.gain(0, graph.sfx);
      const air = filter('bandpass', 700, airGain, 0.6);
      const airSource = ctx.createBufferSource();
      airSource.buffer = noise;
      airSource.loop = true;
      airSource.connect(air);
      airSource.start();
      const charge = graph.gain(0, graph.sfx);
      const chargeTone = filter('lowpass', 2400, charge, 3);
      const chargeOscillators = [1, 1.005, 2.01].map((ratio) => ({ ratio, o: osc('sawtooth', 110 * ratio, now, now + 1e6, chargeTone) }));
      const tremolo = ctx.createOscillator();
      tremolo.frequency.value = 17;
      const tremoloDepth = graph.gain(0, charge.gain);
      tremolo.connect(tremoloDepth);
      tremolo.start();

      const to = (param, value, t, ease = 0.08) => param.setTargetAtTime(value, t, ease);
      return {
        /** @param {{ on: boolean, speed: number, boosting: boolean, charge: number }} flight */
        update({ on, speed, boosting, charge: level }, t = ctx.currentTime) {
          const s = clamp(speed / 78, 0, 1.2);
          to(engine.gain, on ? 0.012 + s * 0.018 : 0, t, 0.15);
          to(engineTone.frequency, 170 + s * 420, t);
          oscillators.forEach((o, i) => to(o.frequency, (i === 2 ? 27.5 : 55 + i * 0.6) * (0.75 + s * 0.85), t));
          to(airGain.gain, on ? 0.006 + s * s * 0.03 + (boosting ? 0.05 : 0) : 0, t, 0.12);
          to(air.frequency, 420 + s * 1300, t);
          const charging = on && level > 0.02;
          to(charge.gain, charging ? 0.012 + level * 0.022 : 0, t, 0.03);
          to(tremoloDepth.gain, charging && level >= 1 ? 0.014 : 0, t, 0.03);
          to(chargeTone.frequency, 700 + level * 2400, t);
          for (const { ratio, o } of chargeOscillators) to(o.frequency, (110 + level * level * 330) * ratio, t, 0.03);
        },
      };
    },
  };
}
