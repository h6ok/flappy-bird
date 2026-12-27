/** What moves in front of a story picture: birds, dust, sparks, spores, plankton, rain and the beam of a lamp. */
import { createRng } from '../../core/math.js';

const TAU = Math.PI * 2;

/** Each kind: how many, how one starts (positions 0..1), and how it is drawn at time `t`. */
const KINDS = {
  gulls: {
    count: 9,
    make: (rng) => ({ x: rng(), y: 0.12 + rng() * 0.3, size: 0.007 + rng() * 0.012, speed: 0.012 + rng() * 0.014, beat: 5 + rng() * 3, phase: rng() * TAU }),
    draw(ctx, p, t, { w, h, u }) {
      const x = ((p.x + t * p.speed) % 1.2 - 0.1) * w;
      const y = (p.y + Math.sin(t * 0.6 + p.phase) * 0.012) * h;
      const s = p.size * u;
      // Beats a few times, then glides.
      const flap = Math.sin(t * p.beat + p.phase) * Math.max(0.15, Math.sin(t * 0.7 + p.phase));
      ctx.strokeStyle = 'rgb(48 36 66 / 0.85)';
      ctx.lineWidth = Math.max(1, s * 0.17);
      ctx.beginPath();
      ctx.moveTo(x - s * 1.5, y - s * flap);
      ctx.quadraticCurveTo(x - s * 0.7, y - s * (0.45 + flap * 0.4), x, y);
      ctx.quadraticCurveTo(x + s * 0.7, y - s * (0.45 + flap * 0.4), x + s * 1.5, y - s * flap);
      ctx.stroke();
    },
  },
  motes: {
    count: 46,
    make: (rng) => ({ x: rng(), y: rng(), size: 0.0012 + rng() ** 3 * 0.004, speed: 0.006 + rng() * 0.012, phase: rng() * TAU }),
    draw: (ctx, p, t, view) => dot(ctx, p.x + Math.sin(t * 0.25 + p.phase) * 0.03, 1 - ((1 - p.y + t * p.speed) % 1), p, t, view, '255 220 165'),
  },
  embers: {
    count: 40,
    make: (rng) => ({ x: 0.5 + (rng() - 0.4) * 0.5, y: rng(), size: 0.0012 + rng() ** 2 * 0.003, speed: 0.03 + rng() * 0.05, phase: rng() * TAU }),
    draw: (ctx, p, t, view) => dot(ctx, p.x + Math.sin(t * 0.7 + p.phase) * 0.02 + t * 0.002 % 0.1, 0.62 - ((p.y + t * p.speed) % 0.62), p, t, view, '255 150 90'),
  },
  spores: {
    count: 64,
    make: (rng) => ({ x: rng(), y: rng(), size: 0.0012 + rng() ** 3 * 0.005, speed: 0.008 + rng() * 0.014, phase: rng() * TAU }),
    draw: (ctx, p, t, view) => dot(ctx, p.x + Math.sin(t * 0.35 + p.phase) * 0.03, (p.y + t * p.speed) % 1, p, t, view, '232 226 130'),
  },
  plankton: {
    count: 70,
    make: (rng) => ({ x: rng(), y: rng(), size: 0.001 + rng() ** 3 * 0.005, speed: 0.004 + rng() * 0.01, phase: rng() * TAU }),
    draw: (ctx, p, t, view) => dot(ctx, p.x + Math.sin(t * 0.3 + p.phase) * 0.02, 1 - ((1 - p.y + t * p.speed) % 1), p, t, view, '140 245 225'),
  },
  rain: {
    count: 90,
    make: (rng) => ({ x: rng(), y: rng(), size: 0.018 + rng() ** 2 * 0.05, speed: 0.9 + rng() * 0.7 }),
    draw(ctx, p, t, { w, h, u }) {
      const long = p.size * u;
      const y = ((p.y + t * p.speed) % 1.1) * h;
      const x = (((p.x - t * p.speed * 0.06) % 1) + 1) % 1 * w;
      ctx.strokeStyle = `rgb(196 214 255 / ${0.1 + p.size * 3.4})`;
      ctx.lineWidth = Math.max(0.7, long * 0.03);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + long * 0.13, y - long);
      ctx.stroke();
    },
  },
};

function dot(ctx, x, y, { size, phase }, t, { w, h, u }, colour) {
  const r = size * u * 2.4;
  const px = x * w;
  const py = y * h;
  const g = ctx.createRadialGradient(px, py, 0, px, py, r);
  g.addColorStop(0, `rgb(${colour} / ${0.55 + 0.4 * Math.sin(t * 1.3 + phase)})`);
  g.addColorStop(1, `rgb(${colour} / 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(px - r, py - r, r * 2, r * 2);
}

/** The beam sweeps round: seen from the side it stretches, swings over and shrinks. */
function sweep(ctx, { x, y, length, colour }, t) {
  const turn = t * 0.42;
  for (const half of [0, Math.PI]) {
    const reach = Math.cos(turn + half);
    const towards = Math.sin(turn + half); // 1 when it points at us
    const wide = length * (0.05 + 0.05 * Math.abs(towards));
    const end = x + reach * length;
    const g = ctx.createLinearGradient(x, y, end || x + 1, y);
    const strength = 0.5 * Math.abs(reach) ** 0.6;
    g.addColorStop(0, `rgb(${colour} / ${strength})`);
    g.addColorStop(1, `rgb(${colour} / 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - length * 0.006);
    ctx.lineTo(end, y - wide - towards * length * 0.02);
    ctx.lineTo(end, y + wide - towards * length * 0.02);
    ctx.lineTo(x, y + length * 0.006);
    ctx.fill();
  }
}

/** @returns {(t: number) => void} draws the air at time `t` */
export function createAir(canvas, { air, beam }, view) {
  const ctx = canvas.getContext('2d');
  const { count, make, draw } = KINDS[air];
  const rng = createRng(17);
  const swarm = Array.from({ length: count }, () => make(rng));
  const light = beam?.(view);
  return (t) => {
    ctx.clearRect(0, 0, view.w, view.h);
    ctx.globalCompositeOperation = light || air !== 'gulls' ? 'lighter' : 'source-over';
    if (light) sweep(ctx, light, t);
    if (air === 'gulls') ctx.globalCompositeOperation = 'source-over';
    for (const p of swarm) draw(ctx, p, t, view);
  };
}
