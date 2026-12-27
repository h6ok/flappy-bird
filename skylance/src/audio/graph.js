/**
 * The mixing desk: buses, shared effects and a limiter. Works with both live
 * and offline contexts, so levels can be measured in a test.
 *
 *   music -> duck -> tone -> hush -+
 *   sfx -------------- muffle -----+-> limiter -> soft ceiling -> out
 *   ui ----------------------------+
 */
import { createRng } from '../core/math.js';

/** Linear up to the knee, then bends so the output never passes 0.97. */
function ceilingCurve() {
  const curve = new Float32Array(2049);
  const knee = 0.8;
  const room = 0.17;
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 1024 - 1) * 2;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < knee ? a : knee + room * Math.tanh((a - knee) / room));
  }
  return curve;
}

function noiseBuffer(ctx, seconds) {
  const rng = createRng(77);
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
  return buffer;
}

/** A short stereo room made of decaying noise. */
function roomImpulse(ctx) {
  const rng = createRng(1234);
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      smooth += (rng() * 2 - 1 - smooth) * 0.45;
      data[i] = smooth * (1 - i / length) ** 3;
    }
  }
  return buffer;
}

export function createGraph(ctx) {
  const gain = (value, to) => {
    const node = ctx.createGain();
    node.gain.value = value;
    if (to) node.connect(to);
    return node;
  };

  const ceiling = ctx.createWaveShaper();
  ceiling.curve = ceilingCurve();
  ceiling.connect(ctx.destination);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.14;
  limiter.connect(gain(0.5, ceiling)); // the curve covers -2..2, so halve going in

  const musicTone = ctx.createBiquadFilter();
  musicTone.type = 'lowpass';
  musicTone.frequency.value = 18000;
  musicTone.Q.value = 0.3;
  const hush = gain(1, limiter);
  musicTone.connect(hush);
  const duck = gain(1, musicTone);
  const music = gain(1, duck);
  const muffle = gain(1, limiter);
  const sfx = gain(1, muffle);
  const ui = gain(1, limiter);

  // One set of returns per bus, so an effect follows the volume of its source.
  const impulse = roomImpulse(ctx);
  const sends = (bus, wet, echo) => {
    const space = ctx.createConvolver();
    space.buffer = impulse;
    space.connect(gain(wet, bus));
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.25;
    const damping = ctx.createBiquadFilter();
    damping.type = 'lowpass';
    damping.frequency.value = 3200;
    delay.connect(damping);
    damping.connect(gain(0.34, delay));
    damping.connect(gain(echo, bus));
    return { space, echo: delay, setEcho: (time) => { delay.delayTime.value = time; } };
  };

  return {
    ctx, gain, music, sfx, ui, duck, musicTone, hush, muffle,
    musicSends: sends(music, 0.55, 0.4),
    sfxSends: sends(sfx, 0.7, 0.35),
    noise: noiseBuffer(ctx, 2),
  };
}

/** Small building blocks shared by the instruments and the sound effects. */
export function createVoices({ ctx, noise }) {
  return {
    /** Gain node that rises to `peak`, holds and decays to silence. */
    envelope(out, t, peak, attack, hold, release) {
      const g = ctx.createGain();
      g.gain.value = 0; // a source can start a sample early
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setValueAtTime(peak, t + attack + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
      g.connect(out);
      return g;
    },
    osc(type, frequency, t, end, to, detune = 0) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(frequency, t);
      o.detune.value = detune;
      o.connect(to);
      o.start(t);
      o.stop(end);
      return o;
    },
    filter(type, frequency, to, q = 0.7) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = frequency;
      f.Q.value = q;
      f.connect(to);
      return f;
    },
    hiss(t, end, to) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      source.connect(to);
      source.start(t, (t * 0.37) % 1.2);
      source.stop(end);
      return source;
    },
  };
}
