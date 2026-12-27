/** The great lens of a lamp, twice as tall as a man: rings of glass in a cage of brass. */
import { gradient, shape } from './paint.js';

const TAU = Math.PI * 2;

/** `x`, `y` is its centre, `s` a hundredth of its height and more. */
export function lens(ctx, x, y, s, { brass, cracked = false }) {
  const half = (t) => 66 * Math.sin(Math.acos(Math.min(1, Math.abs(t) * 0.86))) ** 0.8; // half width at a height -1..1
  const outline = Array.from({ length: 33 }, (_, i) => -1 + i / 16);
  ctx.beginPath();
  outline.forEach((t) => ctx.lineTo(x - half(t) * s, y + t * 98 * s));
  outline.toReversed().forEach((t) => ctx.lineTo(x + half(t) * s, y + t * 98 * s));
  ctx.closePath();
  ctx.fillStyle = gradient(ctx, x - 66 * s, y - 60 * s, x + 66 * s, y + 60 * s, [[0, 'rgb(255 214 160 / 0.66)'], [0.3, 'rgb(110 130 180 / 0.6)'], [0.7, 'rgb(40 66 120 / 0.72)'], [1, 'rgb(70 190 190 / 0.5)']]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Prisms above and below, rings around the bull's eye.
  for (let i = 0; i < 26; i++) {
    const t = -1 + i / 12.5;
    if (Math.abs(t) < 0.42) continue;
    const py = y + t * 98 * s;
    const bend = -t * 15 * s;
    ctx.lineWidth = 3 * s;
    for (const [shift, tone] of [[0, 'rgb(8 14 44 / 0.55)'], [2, 'rgb(226 240 255 / 0.5)'], [3.4, 'rgb(255 196 130 / 0.35)']]) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = (shift ? 1.1 : 3) * s;
      ctx.beginPath();
      ctx.moveTo(x - 70 * s, py + shift * s);
      ctx.quadraticCurveTo(x, py + bend + shift * s, x + 70 * s, py + shift * s);
      ctx.stroke();
    }
  }
  for (let r = 40; r > 8; r -= 6.4) {
    ctx.fillStyle = r % 2 < 1 ? 'rgb(20 34 84 / 0.4)' : 'rgb(150 190 225 / 0.2)';
    ctx.beginPath();
    ctx.arc(x, y, r * s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgb(232 244 255 / 0.7)';
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.arc(x, y, r * s, 2.5, 4.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgb(110 240 225 / 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r * s, -0.6, 1.3);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgb(6 10 34 / 0.7)';
  ctx.beginPath();
  ctx.arc(x, y, 9 * s, 0, TAU);
  ctx.fill();
  if (cracked) {
    // A crack.
    ctx.strokeStyle = 'rgb(240 250 255 / 0.85)';
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    for (const [a, b] of [[58, -52], [38, -34], [43, -20], [24, -8], [30, 8], [16, 24]]) ctx.lineTo(x + a * s, y + b * s);
    ctx.moveTo(x + 38 * s, y - 34 * s);
    ctx.lineTo(x + 20 * s, y - 40 * s);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = brass;
  ctx.lineWidth = 4.4 * s;
  for (const [side, squeeze] of [[-1, 1], [1, 1], [-1, 0.5], [1, 0.5]]) {
    ctx.beginPath();
    outline.forEach((t) => {
      if (squeeze < 1 && Math.abs(t) < 0.42) ctx.moveTo(x + side * half(t) * squeeze * s, y + t * 98 * s);
      else ctx.lineTo(x + side * half(t) * squeeze * s, y + t * 98 * s);
    });
    ctx.stroke();
  }
  for (const t of [-0.42, 0.42]) {
    ctx.beginPath();
    ctx.moveTo(x - half(t) * s, y + t * 98 * s);
    ctx.lineTo(x + half(t) * s, y + t * 98 * s);
    ctx.stroke();
  }
  shape(ctx, [[x - 40 * s, y - 92 * s], [x + 40 * s, y - 92 * s], [x + 22 * s, y - 112 * s], [x, y - 120 * s], [x - 22 * s, y - 112 * s]], brass);
}
